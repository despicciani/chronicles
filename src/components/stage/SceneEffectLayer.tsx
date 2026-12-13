import {coneHalfAngle} from '../../shared/areaGeometry';
import { useEffect, useRef, useState } from 'react';
import type { Character, MapToken, TacticalMap } from '../../shared/types';
import { tokenCenter, type SceneEffect } from '../../shared/sceneEffects';
import { useCampaignFields } from '../../context/campaign/useCampaign';

type Wave = Extract<SceneEffect, { kind: 'area' }>;
function Area({ e, t, visible }: { e: Wave; t: number; visible: (id?: string) => boolean }) {
  const r = e.radius;
  const cube = e.shape === 'cube', line = e.shape === 'line', cone = e.shape === 'cone';
  const reach = cube ? r / Math.SQRT2 : line ? Math.hypot(r, .5) : r;
  const progress = Math.min(1, t / .73);
  const front = reach * progress;
  const angle = coneHalfAngle;
  const corner = r * Math.cos(angle), side = r * Math.sin(angle);
  const clip = 'wave-' + e.id;
  return <g>
    <g transform={`rotate(${line || cone ? e.angle : 0})`}>
      <defs><clipPath id={clip}>{line ? <rect width={r} y={-.5} height={1} /> :
        cube ? <rect x={-r / 2} y={-r / 2} width={r} height={r} /> :
          cone ? <path d={`M0 0L${corner} ${-side}A${r} ${r} 0 0 1 ${corner} ${side}Z`} /> :
            <circle r={r} />}</clipPath></defs>
      <g clipPath={`url(#${clip})`} opacity={Math.min(1, (1 - t) * 4)}>
        <circle r={front} fill={e.color} fillOpacity={.17} stroke={e.color} strokeWidth={.13} />
        <circle r={Math.max(0, front - .11)} fill="none" stroke="#fff4d6" strokeWidth={.026} />
        {Array.from({ length: cone ? 11 : 35 }, (_, i) => {
          const a = cone ? -angle + 2 * angle * i / 10 : i * 2.39996;
          const d = front - .18 - (i % 4) * .07;
          if (d < 0) return null;
          return <g key={i} transform={`translate(${Math.cos(a) * d} ${Math.sin(a) * d}) rotate(${a * 180 / Math.PI})`}>
            {e.frost ? <path d="M-.28 0H.12M-.18 -.09L-.08 0l-.12 .1M-.07 -.07L.01 0" fill="none" stroke="#defaff" strokeWidth={.026} /> :
              <ellipse rx={.087} ry={.033} fill={e.color} />}
          </g>;
        })}
      </g>
    </g>
    {e.targets.filter(p => visible(p.tokenId)).map(p => {
      const dx = p.x - e.origin.x, dy = p.y - e.origin.y;
      const since = t - .73 * Math.min(1, Math.hypot(dx, dy) / reach);
      if (since < 0 || since > .27) return null;
      return <circle key={p.tokenId} cx={dx} cy={dy} r={.36 + since} fill="none" stroke={e.color} strokeWidth={.065} opacity={1 - since / .27} />;
    })}
  </g>;
}

import { SurfaceWave } from './SurfaceWave';

function Mark({ e, t, visible }: { e: Exclude<SceneEffect,{kind:'surface'}>; t: number; visible: (id?: string) => boolean }) {
  if (!visible(e.origin.tokenId)) return null;
  if (e.kind === 'area') return <Area e={e} t={t} visible={visible} />;
  const broken = e.kind === 'broken', held = e.kind === 'held';
  return <g fill="none" stroke={e.color} strokeWidth={.05} opacity={Math.min(1, (1 - t) * 2)}>
    <circle r={.43 + (broken ? .55 * t : held ? .1 * Math.sin(t * Math.PI * 3) : -.18 * t)} strokeDasharray={broken ? '.27 .14' : undefined} />
    {e.targets.filter(p => visible(p.tokenId)).map(p => {
      const dx = p.x - e.origin.x, dy = p.y - e.origin.y;
      const bend = held ? -.28 + Math.sin(t * 20) * (1 - t) * .48 : -.28;
      const path = `M0 0Q${dx / 2} ${dy / 2 + bend} ${dx} ${dy}`;
      return <path key={p.tokenId} d={path} pathLength={1} strokeLinecap="round"
        strokeDasharray={broken ? `${.5 * (1 - t)} ${t} ${.5 * (1 - t)} 1` : undefined} />;
    })}
  </g>;
}

export function SceneEffectLayer({ map, heroes, cellPx, canSee, canSeeCell }: {
  map: TacticalMap; heroes: Character[]; cellPx: number; canSee: (t: MapToken) => boolean; canSeeCell?: (key: string) => boolean;
}) {
  const { activeCutIn } = useCampaignFields('activeCutIn');
  const cutIn = useRef(activeCutIn);
  cutIn.current = activeCutIn;
  const [frames, setFrames] = useState<{ e: SceneEffect; t: number }[]>([]);
  const previous = useRef(new Map<string, { spell: string; effect: SceneEffect }>());
  useEffect(() => {
    let raf = 0;
    let running: { e: SceneEffect; start: number }[] = [];
    function tick(now: number) {
      raf = 0;
      const drawn: { e: SceneEffect; t: number }[] = [];
      running = running.filter(item => {
        if ((item.e.kind === 'area' || item.e.kind === 'surface') && cutIn.current?.mapId === map.id) { item.start = now; return true; }
        const t = Math.max(0, (now - item.start) / (item.e.kind === 'surface' ? 1150 : 960));
        if (t >= 1) return false;
        drawn.push({ e: item.e, t }); return true;
      });
      setFrames(drawn);
      if (running.length) raf = requestAnimationFrame(tick);
    }
    function receive(event: Event) {
      const e = (event as CustomEvent<SceneEffect>).detail;
      if (e.mapId !== map.id || running.some(item => item.e.id === e.id)) return;
      if (e.kind === 'expired' && running.some(item => item.e.kind === 'broken' && item.e.origin.tokenId === e.origin.tokenId)) return;
      if (e.kind === 'broken') running = running.filter(item => item.e.kind !== 'expired' || item.e.origin.tokenId !== e.origin.tokenId);
      running.push({ e, start: performance.now() });
      if (!raf) raf = requestAnimationFrame(tick);
    }
    window.addEventListener('chronicles:scene-effect', receive);
    return () => { window.removeEventListener('chronicles:scene-effect', receive); cancelAnimationFrame(raf) };
  }, [map.id]);
  useEffect(() => {
    const next = new Map<string, { spell: string; effect: SceneEffect }>();
    for (const tok of map.tokens) {
      if (tok.type !== 'character') continue;
      const hero = heroes.find(h => h.id === tok.referenceId);
      if (!hero?.concentratingSpell) continue;
      const ids = new Set(hero.activeTrackedEffects?.filter(e => e.isConcentration).flatMap(e => e.targetTokenIds));
      next.set(tok.id, {
        spell: hero.concentratingSpell, effect: {
          id: 'fade-' + tok.id, kind: 'expired', mapId: map.id,
          color: hero.playerColor || '#e8c266', origin: tokenCenter(tok),
          targets: map.tokens.filter(t => t.id !== tok.id && ids.has(t.id)).map(tokenCenter)
        }
      });
    }
    for (const [id, old] of previous.current) {
      if (next.get(id)?.spell === old.spell) continue;
      const caster = map.tokens.find(t => t.id === id);
      if (caster) window.dispatchEvent(new CustomEvent('chronicles:scene-effect', {
        detail: {
          ...old.effect,
          kind: caster.hp <= 0 ? 'broken' : 'expired'
        }
      }));
    }
    previous.current = next;
  }, [map, heroes]);

  const visible = (id?: string) => { if (!id) return true; const tok = map.tokens.find(t => t.id === id); return !!tok && canSee(tok) };
  const renderMarks = (items: typeof frames) => items.map(({ e, t }) =>
    e.kind === 'surface' ? <SurfaceWave key={e.id} cells={e.cells} element={e.element} t={t} visible={canSeeCell}/> :
    <g key={e.id} transform={`translate(${e.origin.x} ${e.origin.y})`}><Mark e={e} t={t} visible={visible} /></g>);
  return <svg aria-hidden="true" className="absolute inset-0 pointer-events-none z-35" width={map.gridWidth * cellPx} height={map.gridHeight * cellPx} viewBox={`0 0 ${map.gridWidth} ${map.gridHeight}`}>
    {renderMarks(frames)}
  </svg>;
}
