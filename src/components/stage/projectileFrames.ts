import type { MapProjectileVfx, ProjectileVfxKind } from '../../shared/types';
import { elementalBurst, metalImpact, spellFlight, light } from './combatLight';
import { drawSupportImpact } from './drawSupportImpact';
export interface ActiveAnim {
  proj: MapProjectileVfx;
  startTime: number;
  flightMs: number;
  impactMs: number;
  seed: number;
}

const KIND_PALETTE: Record<
  ProjectileVfxKind,
  { core: string; glow: string; trail: string; accent: string }
> = {
  fireball: { core: '#fff7ed', glow: '#f97316', trail: '#dc2626', accent: '#fde047' },
  lightning: { core: '#f8fafc', glow: '#38bdf8', trail: '#6366f1', accent: '#bae6fd' },
  frost: { core: '#f0fdfa', glow: '#67e8f9', trail: '#0284c7', accent: '#e0f2fe' },
  arcane: { core: '#faf5ff', glow: '#c084fc', trail: '#7c3aed', accent: '#e879f9' },
  heal: { core: '#ecfdf5', glow: '#34d399', trail: '#059669', accent: '#fde68a' },
  blessing: { core: '#fefce8', glow: '#fde047', trail: '#d97706', accent: '#fffbeb' },
  curse: { core: '#fdf2f8', glow: '#a855f7', trail: '#4c1d95', accent: '#ec4899' },
  arrow: { core: '#fef3c7', glow: '#f59e0b', trail: '#b45309', accent: '#ffffff' },
  slash: { core: '#fef2f2', glow: '#f87171', trail: '#dc2626', accent: '#fde047' },
  radiant: { core: '#fffbeb', glow: '#facc15', trail: '#f59e0b', accent: '#ffffff' },
  necrotic: { core: '#e9d5ff', glow: '#7e22ce', trail: '#1e1b4b', accent: '#c084fc' },
  poison: { core: '#ecfccb', glow: '#84cc16', trail: '#15803d', accent: '#4ade80' },
  blood: { core: '#ffe4e6', glow: '#e11d48', trail: '#7f1d1d', accent: '#fb7185' },
  thunder: { core: '#f0f9ff', glow: '#60a5fa', trail: '#1d4ed8', accent: '#e0f2fe' },
};

// Draw in cell units. The tip is the point of contact, so the blade can recoil from it.
function drawPassingBlade(ctx: CanvasRenderingContext2D, tip: number, tilt: number) {
  ctx.save();
  ctx.translate(tip, 0);
  ctx.rotate(tilt);
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#221b20';
  ctx.fillRect(-1.12,-.033,.3,.066);
  ctx.fillStyle='#ddac65';
  ctx.fillRect(-.88,-.133,.05,.266);
  ctx.fillRect(-1.14,-.046,.06,.092);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-0.22, -0.045);
  ctx.lineTo(-0.84, -0.018);
  ctx.lineTo(-0.84, 0.023);
  ctx.lineTo(-0.22, 0.035);
  ctx.closePath();
  ctx.fillStyle = '#859da8';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.84, 0.023);
  ctx.lineTo(-0.22, 0.035);
  ctx.lineTo(0, 0);
  ctx.strokeStyle = '#f0f5ec';
  ctx.lineWidth = 0.022;
  ctx.stroke();
  ctx.restore();
}

function drawGuard(ctx: CanvasRenderingContext2D, opacity: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.moveTo(-0.18, -0.23);
  ctx.lineTo(0, -0.29);
  ctx.lineTo(0.18, -0.23);
  ctx.quadraticCurveTo(0.21, 0.08, 0, 0.28);
  ctx.quadraticCurveTo(-0.21, 0.10, -0.18, -0.23);
  ctx.closePath();
  const steel = ctx.createLinearGradient(-0.18, 0, 0.18, 0);
  steel.addColorStop(0, '#263341');
  steel.addColorStop(0.46, '#647b88');
  steel.addColorStop(0.50, '#374654');
  steel.addColorStop(1, '#17222d');
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.strokeStyle = '#d6be8c';
  ctx.lineWidth = 0.025;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-.14,-.195);ctx.lineTo(0,-.24);ctx.lineTo(.14,-.195);
  ctx.quadraticCurveTo(.15,.07,0,.22);
  ctx.quadraticCurveTo(-.15,.07,-.14,-.195);
  ctx.lineWidth=.011;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0,-.214);ctx.lineTo(.031,-.073);ctx.lineTo(.123,-.05);
  ctx.lineTo(.031,-.022);ctx.lineTo(0,.17);ctx.lineTo(-.031,-.022);
  ctx.lineTo(-.123,-.05);ctx.lineTo(-.031,-.073);
  ctx.closePath();
  ctx.fillStyle = '#ddc391';
  ctx.fill();
  ctx.restore();
}

function drawRuneRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  color: string,
  lineWidth = 2
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([r * 0.28, r * 0.22]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4 cardinal rune ticks
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
    ctx.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12);
    ctx.stroke();
  }
  ctx.restore();
}

export function projectileAnimation(p: MapProjectileVfx, startTime: number): ActiveAnim {
  const isInstant =
    p.kind === 'lightning' ||
    p.kind === 'slash' ||
    p.kind === 'radiant' ||
    p.kind === 'thunder' ||
    p.kind === 'blood';
  return {
    proj: p,
    startTime,
    flightMs: Number.isFinite(p.flightMs) ? Math.max(1, Math.min(1200, p.flightMs!)) : isInstant ? 240 : 410,
    impactMs: p.outcome === 'miss' ? 250 : p.outcome === 'block' ? 440 : p.isCrit ? 760 : 540,
    seed: Array.from(p.id).reduce((hash, ch) => (hash * 31 + ch.charCodeAt(0)) >>> 0, 0) % 997,
  };
}

export function paintProjectile(ctx: CanvasRenderingContext2D, anim: ActiveAnim, elapsed: number, cellPx: number) {
  const { proj: strike, flightMs, impactMs, seed } = anim;
  const proj = elapsed >= flightMs && strike.impactKind && !strike.outcome
    ? { ...strike, kind: strike.impactKind } : strike;
  const pal = KIND_PALETTE[proj.kind] || KIND_PALETTE.arcane;
  const x1 = proj.fromX * cellPx;
  const y1 = proj.fromY * cellPx;
  const incoming = Math.atan2(proj.toY - proj.fromY, proj.toX - proj.fromX);
  const side = seed % 2 ? 1 : -1;
  const targetPx = (proj.targetSize || 1) * cellPx;
  const miss = proj.outcome === 'miss' ? side * targetPx * 0.54 : 0;
  const stop = proj.outcome === 'block' ? targetPx * 0.45 : 0;
  const x2 = proj.toX * cellPx - Math.sin(incoming) * miss - Math.cos(incoming) * stop;
  const y2 = proj.toY * cellPx + Math.cos(incoming) * miss - Math.sin(incoming) * stop;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (proj.outcome === 'block') {
    const contact = Math.max(0, (elapsed - flightMs) / impactMs);
    const raise = Math.min(1, elapsed / (flightMs * 0.55));
    const kick = 0.09 * Math.sin(Math.PI * Math.min(1, contact * 3));
    ctx.save();
    ctx.translate(x2 + Math.cos(incoming) * cellPx * kick, y2 + Math.sin(incoming) * cellPx * kick);
    ctx.scale(cellPx, cellPx);
    drawGuard(ctx, Math.max(0, raise * (1 - contact ** 2)));
    ctx.restore();
  }

  if (proj.kind === 'slash' && proj.outcome) {
    const flight = Math.min(1, Math.max(0, elapsed / flightMs));
    const after = Math.max(0, (elapsed - flightMs) / impactMs);
    const blocked = proj.outcome === 'block';
    const tip = blocked ? -1.05 * (1 - flight ** 2) - 0.32 * Math.sin(after * Math.PI / 2)
      : -1.1 + 1.45 * flight + 0.83 * after;
    ctx.save();
    ctx.translate(x2, y2);
    ctx.rotate(incoming);
    ctx.scale(cellPx, cellPx);
    ctx.globalAlpha = Math.min(1, flight * 6) * (1 - after ** 1.5);
    drawPassingBlade(ctx, tip, blocked ? side * 0.48 * after : 0);
    if (!blocked) {
      ctx.strokeStyle = '#b7cbd4';
      ctx.lineWidth = 0.015;
      for (const offset of [0.09, -0.07]) {
        ctx.beginPath();
        ctx.moveTo(tip - 0.94, offset);
        ctx.lineTo(tip - 0.36 + offset, offset);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (elapsed < flightMs) {
      ctx.restore();
      return;
    }
  }

  if (elapsed < flightMs) {
    const tRaw = Math.max(0, Math.min(1, elapsed / flightMs));
    const t = tRaw * (.86 + .14*tRaw);
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;

    if (proj.kind === 'lightning') {
      // Double-forked branching lightning bolt!
      const segs = Math.max(5,Math.min(40,Math.ceil(Math.hypot(dx,dy)/cellPx*4)));
      const perpX = -Math.sin(angle);
      const perpY = Math.cos(angle);
      const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        const jitter = Math.sin(i * 2.71 + i*i*.84 + Math.floor(elapsed/58) + seed) * cellPx * .095;
        pts.push({ x: x1 + dx * f + perpX * jitter, y: y1 + dy * f + perpY * jitter });
      }
      pts.push({ x: x2, y: y2 });

      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = cellPx*(proj.isCrit ? .081 : .048);
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 22;
      ctx.stroke();

      ctx.strokeStyle = pal.core;
      ctx.lineWidth = cellPx*.023;
      ctx.stroke();

      // Two branching side forks
      [Math.floor(segs*.34), Math.floor(segs*.68)].forEach((bIdx, k) => {
        const base = pts[bIdx];
        if (!base) return;
        const side = k % 2 === 0 ? 1 : -1;
        const bx = base.x + dx * 0.14 + perpX * side * cellPx * 0.55;
        const by = base.y + dy * 0.14 + perpY * side * cellPx * 0.55;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo((base.x+bx)/2 + Math.cos(angle)*cellPx*.10, (base.y+by)/2 + Math.sin(angle)*cellPx*.10);
        ctx.lineTo((base.x+bx)/2 + perpX*side*cellPx*.06, (base.y+by)/2 + perpY*side*cellPx*.06);
        ctx.lineTo(bx, by);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      });
    } else if (proj.kind === 'radiant') {
      // Descending Golden Pillar of Light from the heavens!
      const pillarW = (proj.isCrit ? 0.95 : 0.68) * cellPx * (0.4 + 0.6 * t);
      const topY = Math.max(0, y2 - cellPx * 4.5);
      const pGrad = ctx.createLinearGradient(x2 - pillarW, y2, x2 + pillarW, y2);
      pGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
      pGrad.addColorStop(0.3, 'rgba(250, 204, 21, 0.45)');
      pGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.92)');
      pGrad.addColorStop(0.7, 'rgba(250, 204, 21, 0.45)');
      pGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(x2 - pillarW, topY, pillarW * 2, y2 - topY + cellPx * 0.35);
      drawRuneRing(ctx, x2, y2, cellPx * (0.55 + t * 0.35), t * 2.4, pal.glow, 2.2);
    } else if (proj.kind === 'slash' || proj.kind === 'blood') {
      ctx.translate(x2,y2);
      ctx.rotate(incoming);
      ctx.scale(cellPx,cellPx);
      const tip=-1.1*(1-tRaw**2);
      ctx.globalAlpha=Math.min(1,tRaw*5);
      light(ctx,tip,0,.25,proj.kind==='blood'?'#e52a32':'#ffcf8d',.68);
      for(const d of [-1,1]){
        ctx.fillStyle=proj.kind==='blood'?'#ef3e44':'#ffda93';
        ctx.beginPath();
        ctx.moveTo(tip-.16,d*.075);
        ctx.lineTo(tip-.95,d*.075);
        ctx.lineTo(tip-.34,d*.096);
        ctx.fill();
      }
      drawPassingBlade(ctx,tip,0);
    } else if (proj.kind === 'thunder') {
      // Expanding triple sonic rings from caster toward target
      for (let ring = 0; ring < 3; ring++) {
        const rt = Math.max(0, t - ring * 0.16);
        if (rt <= 0) continue;
        const rx = x1 + dx * rt;
        const ry = y1 + dy * rt;
        ctx.globalAlpha = Math.max(0, 1 - rt * 0.8);
        ctx.beginPath();
        ctx.arc(rx, ry, cellPx * (0.3 + rt * 0.75), 0, Math.PI * 2);
        ctx.strokeStyle = ring === 0 ? pal.core : pal.glow;
        ctx.lineWidth = 3.5 - ring * 0.8;
        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 14;
        ctx.stroke();
      }
    } else if (proj.kind === 'arrow') {
      const flight = tRaw * (0.85 + 0.15 * tRaw);
      ctx.translate(x1+dx*flight,y1+dy*flight);
      ctx.rotate(angle);
      const length = Math.min(38, Math.max(9, cellPx * 0.58));
      ctx.scale(length, length);
      const wake = ctx.createLinearGradient(-1.75, 0, -0.55, 0);
      wake.addColorStop(0, 'transparent');
      wake.addColorStop(1, proj.isCrit ? '#ffdf88' : '#d7ab74');
      ctx.fillStyle = wake;
      ctx.beginPath();
      ctx.moveTo(-1.75, 0);
      ctx.lineTo(-0.55, -0.045);
      ctx.lineTo(-0.55, 0.045);
      ctx.fill();
      ctx.fillStyle = '#dcb781';
      ctx.fillRect(-1, -0.035, 0.85, 0.07);
      ctx.fillStyle = '#eadcc3';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-0.7, 0);
        ctx.lineTo(-0.91, sign * 0.12);
        ctx.lineTo(-1.05, sign * 0.12);
        ctx.lineTo(-0.95, 0);
        ctx.fill();
      }
      ctx.fillStyle = pal.core;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-0.24, -0.1);
      ctx.lineTo(-0.18, 0);
      ctx.lineTo(-0.24, 0.1);
      ctx.fill();
    } else if (proj.kind==='fireball'||proj.kind==='frost') {
      const flight=tRaw*(.8+.2*tRaw);
      ctx.translate(x1+dx*flight,y1+dy*flight);
      ctx.rotate(angle);
      const size=cellPx*(proj.isCrit?1.23:1);
      ctx.scale(size,size);
      spellFlight(ctx,proj.kind==='fireball',elapsed,seed,Math.hypot(dx,dy)*flight/size);
    } else {
      const tailT = Math.max(0, t - 0.38);
      const tx = x1 + dx * tailT;
      const ty = y1 + dy * tailT;
      const trailGrad = ctx.createLinearGradient(tx, ty, cx, cy);
      trailGrad.addColorStop(0, 'rgba(0,0,0,0)');
      trailGrad.addColorStop(0.5, pal.trail);
      trailGrad.addColorStop(1, pal.glow);

      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(cx, cy);
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = cellPx*(proj.isCrit?.14:.08);
      ctx.lineCap = 'round';
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 20;
      ctx.stroke();

      // Spiral / ember trail particles
      const pCount = 6;
      for (let s = 0; s < pCount; s++) {
        const st = Math.max(0, t - s * 0.045);
        const wobble = proj.kind === 'necrotic' || proj.kind === 'heal' ? 11 : 7.5;
        const px = x1 + dx * st + Math.sin(elapsed * 0.035 + s * 2.8 + seed) * wobble;
        const py = y1 + dy * st + Math.cos(elapsed * 0.03 + s * 2.3 + seed) * wobble;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.5, 4.5 - s * 0.45), 0, Math.PI * 2);
        ctx.fillStyle = s % 2 === 0 ? pal.accent : pal.glow;
        ctx.fill();
      }

      // Bright multi-layered core orb
      const orbR = cellPx*(proj.isCrit?.14:.09);
      const orbGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, orbR * 2.4);
      orbGrad.addColorStop(0, pal.core);
      orbGrad.addColorStop(0.4, pal.glow);
      orbGrad.addColorStop(0.75, pal.trail);
      orbGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath();
      ctx.arc(cx, cy, orbR * 2.4, 0, Math.PI * 2);
      ctx.fillStyle = orbGrad;
      ctx.fill();
    }
  } else if (proj.outcome) {
    if (proj.outcome === 'block') {
      const progress = (elapsed - flightMs) / impactMs;
      ctx.translate(x2, y2);
      ctx.rotate(incoming);
      ctx.scale(cellPx,cellPx);
      metalImpact(ctx,progress,seed,true,false);
    }
  } else if (proj.kind === 'heal' || proj.kind === 'blessing' || proj.kind === 'poison') {
    drawSupportImpact(ctx, proj.kind, x2, y2, targetPx, incoming, (elapsed - flightMs) / impactMs, !!proj.isCrit);
  } else if (proj.kind === 'fireball' || proj.kind === 'frost' || proj.kind === 'lightning') {
    ctx.translate(x2,y2);
    const size=cellPx*(proj.isCrit?1.35:1);
    ctx.scale(size,size);
    elementalBurst(ctx,proj.kind,(elapsed-flightMs)/impactMs,seed);
  } else if (proj.kind==='arrow'||proj.kind==='slash'||proj.kind==='blood') {
    ctx.translate(x2,y2);
    ctx.rotate(angle);
    const size=cellPx*(proj.isCrit?1.45:1);
    ctx.scale(size,size);
    metalImpact(ctx,(elapsed-flightMs)/impactMs,seed,false,proj.kind==='arrow');
  } else {
    const t=(elapsed-flightMs)/impactMs;
    const fade=1-t;
    const scale=cellPx*(proj.isCrit?1.36:1);
    const dark=proj.kind==='curse'||proj.kind==='necrotic';
    ctx.translate(x2,y2);
    ctx.scale(scale,scale);
    light(ctx,0,0,.86,pal.glow,fade**2);
    light(ctx,0,0,.39,pal.core,fade**4);
    ctx.globalAlpha=Math.min(1,fade*1.5);
    if(proj.kind==='thunder'){
      for(let i=0;i<3;i++){
        const u=t-i*.12;
        if(u<0)continue;
        ctx.globalAlpha=(1-u)**2;
        ctx.strokeStyle=i===0?pal.core:pal.glow;
        ctx.lineWidth=.047*(1-u);
        ctx.beginPath();
        ctx.ellipse(0,.18,.18+1.12*(1-(1-u)**3),.18+.45*u,0,0,Math.PI*2);
        ctx.stroke();
      }
    }else if(proj.kind==='radiant'){
      for(let i=-3;i<=3;i++){
        const x=i*.147;
        const y=.35-t*(.72+.2*Math.cos(i*4));
        ctx.fillStyle=i%2?pal.accent:pal.core;
        ctx.beginPath();ctx.moveTo(x,y-.85*fade);ctx.lineTo(x+.025,y);
        ctx.lineTo(x,y+.16);ctx.lineTo(x-.025,y);ctx.fill();
      }
    }else{
      const radius=dark?.38+.53*fade**3:.34+.44*(1-fade**3);
      drawRuneRing(ctx,0,0,radius,(dark?-1:1)*t*.78,pal.accent,.017);
      if(dark)ctx.globalCompositeOperation='source-over';
      for(let i=0;i<9;i++){
        ctx.rotate(2.4);
        ctx.fillStyle=i%2?pal.core:pal.glow;
        ctx.beginPath();
        ctx.moveTo(radius-.13,0);ctx.lineTo(radius,.037);
        ctx.lineTo(radius+.17,0);ctx.lineTo(radius,-.037);ctx.fill();
      }
    }
  }

  ctx.restore();
}
