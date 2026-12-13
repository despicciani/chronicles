import { useLayoutEffect, useRef } from 'react';
import { ShieldAlert, Crosshair, Footprints, Scan, Sparkles } from 'lucide-react';
import type {Landing} from '../../shared/landingPreview';
import {teleportRange} from '../../shared/rulesEngine';
import {jumpRangeMeters} from '../../shared/combatManeuvers';
import {attackRange} from '../../shared/attackRange';
import type { PendingAttackChoice } from '../../shared/types';

export function TargetingGuide({ action, landing, terrain, reaction, placed, angle, squareMeters, targets, relations = [], exposed = [], blocked, resource, icon, onCancel }: {
  terrain?: React.ReactNode; reaction?: React.ReactNode; landing?: Landing; placed: boolean; angle: number; relations?: string[]; exposed?: string[]; blocked?: string; targets: string[]; icon: React.ReactNode; resource: string; action: PendingAttackChoice; squareMeters: number; onCancel: () => void;
}) {
  const details = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const body = details.current;
    if (!body || !landing) return;
    const marker = document.querySelector('[data-landing-point]');
    if (!marker) return;
    const place = () => {
      const point = marker.getBoundingClientRect();
      const slot = body.parentElement!.getBoundingClientRect();
      if (point.right >= slot.left-12 && point.left <= slot.right+12 &&
          point.bottom >= slot.top-14 && point.top <= slot.bottom+14) {
        const offset = Math.min(slot.top-12, slot.bottom-point.top+18);
        body.style.translate = '0 -'+offset+'px';
      } else body.style.removeProperty('translate');
    };
    place();
    window.addEventListener('resize',place);
    return () => {
      window.removeEventListener('resize',place);
      body.style.removeProperty('translate');
    };
  }, [landing]);
  const {meters:range,mode}=attackRange(action.range,action.actionTitle);
  const displayedRange = action.jumpMapId ? jumpRangeMeters : action.isTeleport ? teleportRange(action, squareMeters) : range;
  const Icon = action.jumpMapId ? Footprints : action.isTeleport ? Sparkles : action.aoeShape ? Scan : Crosshair;
  const tally = action.aoeShape ? [
    ['enemy','inimigo','inimigos'], ['ally','aliado','aliados'], ['neutral','outro alvo','outros alvos'],
  ].flatMap(([kind, singular, plural]) => {
    const count = relations.filter(value => value === kind).length;
    return count ? [count + ' ' + (count === 1 ? singular : plural)] : [];
  }).join(' · ') || 'Nenhum alvo visível' : '';
  const landingText = landing?.valid
    ? (landing.jumping ? 'Aterrissar' : 'Teletransportar') + ' · ' + landing.distance?.toLocaleString('pt-BR') + ' m'
    : landing?.reason;
  const hint = landingText || (action.jumpMapId ? 'Clique em uma casa livre para aterrissar.' : action.isTeleport
    ? action.teleportRequiresSight === false ? 'Escolha uma casa livre.' : 'Escolha uma casa livre à vista.'
    : action.aoeShape ? !placed ? 'Aponte no mapa para ver os alvos.' : blocked ? 'Escolha outro ponto.' : (reaction ? 'Área direta · ' + tally : tally + ' · Clique para conjurar.') : 'Clique no alvo no mapa.');
  const rotates = !action.isTeleport && (action.aoeShape === 'cone' || action.aoeShape === 'line');
  return <div className="v-aim-lane"><aside className="targeting-guide" data-kind={action.jumpMapId || action.isTeleport ? 'movement' : action.aoeShape ? 'area' : 'target'}>
    <div className="aim-info-slot"><div ref={details} className="aim-info">
    <div className="prepared-emblem">{icon || <Icon size={23} aria-hidden="true"/>}</div>
    <div role="status"><strong>{action.actionTitle}</strong>
      <div className="prepared-cost"><small>{action.attackFormula&&!action.isTeleport&&!action.aoeShape&&
          (action.opportunityId||mode==='melee'?'Corpo a corpo · ':mode==='mixed'?'Misto · ':'À distância · ')}{displayedRange.toLocaleString('pt-BR')} m</small>
        {tally && <small>{action.aoeShape==='sphere'?'Ø ':action.aoeShape==='cube'?'Lado ':'Comprimento '}{action.aoeSizeMeters || 6} m</small>}
        {action.aoeShape && action.aoeTargetFilter==='exclude-caster' && <small>Ignora o conjurador</small>}
        {action.aoeShape && action.aoeTargetFilter==='exclude-allies' && <small>Ignora conjurador e aliados</small>}
        {action.actionCost && <small>{{'Padrão':'Ação','Bônus':'Ação bônus','Reação':'Reação','Livre':'Livre','Movimento':'Movimento'}[action.actionCost]}</small>}
        {!!action.costMp && <small>{action.costMp} {resource}</small>}
      </div>
      <span className={landing ? 'landing-status' : undefined} data-valid={landing?.valid}>{hint} {action.isTeleport && !action.jumpMapId && !landing && 'Sem ataque de oportunidade.'}</span>
      {terrain}
      {landing?.valid && tally && <span>{action.teleportAoeOrigin === 'arrival' ? 'Na chegada' : 'Na saída'} · {tally}</span>}
      {rotates && <div className="v-aim-angle">
        <b><Scan size={13} aria-hidden="true"/>{angle}°</b>
        <span title="Shift + R gira no sentido inverso"><kbd>R</kbd> 45°</span>
        <span title="Segure Shift e role a roda do mouse"><kbd>Shift</kbd> + roda · 15°</span>
      </div>}
      {reaction}
      {blocked || exposed.length ? <span className="prepared-target area-alert" title={blocked || exposed.join(', ')}><ShieldAlert size={15}/>{blocked || ('Fogo amigo · ' + exposed.slice(0,2).join(', ') + (exposed.length > 2 ? ' +' + (exposed.length-2) : ''))}</span> : targets.length > 0 && <span className="prepared-target" title={targets.join(', ')}><Crosshair size={12}/> {targets.slice(0,2).join(', ')}{targets.length > 2 && ' +' + (targets.length-2)}</span>}
    </div>
    </div></div>
    <button type="button" onClick={onCancel} title="Cancelar mira (Esc)">Cancelar <kbd>Esc</kbd></button>
  </aside></div>;
}
