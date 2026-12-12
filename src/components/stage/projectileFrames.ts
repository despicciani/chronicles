import type { MapProjectileVfx, ProjectileVfxKind } from '../../shared/types';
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
  ctx.arc(0, -0.035, 0.055, 0, Math.PI * 2);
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

function drawElementalImpact(ctx: CanvasRenderingContext2D, kind: 'fireball' | 'frost' | 'lightning',
  x: number, y: number, cell: number, progress: number, seed: number, critical: boolean) {
  ctx.translate(x, y);
  const size = cell * (critical ? 1.55 : 1);
  ctx.scale(size, size);
  const spread = 1 - (1 - progress) ** 3;
  const fade = 1 - progress;
  const palette = KIND_PALETTE[kind];
  ctx.globalAlpha = fade;
  if (kind === 'fireball') {
    // The front expands first; the hot pockets then separate and rise.
    for (let i = 0; i < 9; i++) {
      const a = seed + i * 2.4;
      const cx = Math.cos(a) * spread * (0.30 + i % 3 * 0.14);
      const cy = Math.sin(a) * spread * 0.45 - progress * progress * (0.3 + i % 4 * 0.14);
      const r = (0.14 + 0.24 * Math.sin(Math.PI * progress) + (i % 3) * 0.035);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      glow.addColorStop(0, progress < 0.3 ? '#fff4c4' : '#ffac38');
      glow.addColorStop(0.38, '#ff6820');
      glow.addColorStop(1, 'rgba(180,42,8,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.fillStyle = '#ffcf75';
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + seed;
      ctx.fillRect(Math.cos(a) * spread * .86, Math.sin(a) * spread * .58 - progress * .84, .025, .06);
    }
  } else if (kind === 'frost') {
    // Faceted splinters scatter outwards, turn in flight and fall.
    for (let i = 0; i < 10; i++) {
      const a = seed + i * Math.PI / 5;
      const travel = spread * (.48 + (i % 3) * .19);
      ctx.save();
      ctx.translate(Math.cos(a) * travel, Math.sin(a) * travel + progress ** 2 * .32);
      ctx.rotate(a + progress * ((i % 3) - 1));
      const tip = (.14 + (i % 4) * .055) * (1 - progress * .4);
      ctx.fillStyle = '#83c9f4';
      ctx.beginPath();
      ctx.moveTo(-tip * .5, 0); ctx.lineTo(0, -.055); ctx.lineTo(tip, 0); ctx.lineTo(0, .04);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e6ffff';
      ctx.beginPath(); ctx.moveTo(-tip * .5, 0); ctx.lineTo(0, -.055); ctx.lineTo(tip, 0); ctx.fill();
      ctx.restore();
    }
  } else {
    // One discharge, then a shorter afterglow along the same broken branches.
    ctx.globalAlpha = fade * (progress < .24 ? 1 : .56);
    ctx.lineJoin = 'bevel';
    for (let i = 0; i < 6; i++) {
      const a = seed + i * Math.PI / 3;
      ctx.save(); ctx.rotate(a);
      const reach = (.45 + (i % 3) * .16) * (.6 + spread * .4);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(reach * .32, -.09); ctx.lineTo(reach * .42, .07);
      ctx.lineTo(reach * .74, -.025); ctx.lineTo(reach, .04);
      ctx.moveTo(reach * .42, .07); ctx.lineTo(reach * .54, .18); ctx.lineTo(reach * .64, .16);
      ctx.lineWidth = .057 * fade; ctx.strokeStyle = palette.glow; ctx.stroke();
      ctx.lineWidth = .018 * fade; ctx.strokeStyle = palette.core; ctx.stroke();
      ctx.restore();
    }
  }
  if (critical) {
    ctx.globalAlpha = fade * .8;
    ctx.strokeStyle = '#f4d58e'; ctx.lineWidth = .025;
    ctx.beginPath(); ctx.arc(0, 0, .12 + spread * .85, 0, Math.PI * 2); ctx.stroke();
  }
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
    const t = 1 - Math.pow(1 - tRaw, 2.2);
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;

    if (proj.kind === 'lightning') {
      // Double-forked branching lightning bolt!
      const segs = 10;
      const perpX = -Math.sin(angle);
      const perpY = Math.cos(angle);
      const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        const jitter = Math.sin(i * 19.7 + elapsed * 0.055 + seed) * 0.72 * cellPx * 0.48;
        pts.push({ x: x1 + dx * f + perpX * jitter, y: y1 + dy * f + perpY * jitter });
      }
      pts.push({ x: x2, y: y2 });

      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = proj.isCrit ? 7 : 4.5;
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 22;
      ctx.stroke();

      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Two branching side forks
      [3, 6].forEach((bIdx, k) => {
        const base = pts[bIdx];
        if (!base) return;
        const side = k % 2 === 0 ? 1 : -1;
        const bx = base.x + dx * 0.14 + perpX * side * cellPx * 0.55;
        const by = base.y + dy * 0.14 + perpY * side * cellPx * 0.55;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo((base.x + bx) / 2 + perpX * side * 8, (base.y + by) / 2);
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
      // Sweep a tapered crescent across the portrait, trailing the leading edge.
      ctx.save();
      ctx.translate(x2, y2);
      ctx.rotate(incoming + side * 0.54);
      ctx.scale(cellPx, cellPx * side);
      const swing = tRaw * tRaw * (3 - 2 * tRaw);
      const head = -0.78 + 1.56 * swing;
      const tail = Math.max(-0.8, head - 0.82 * Math.sin(Math.PI * tRaw) - 0.09);
      const bladeY = (x: number) => proj.kind === 'blood' ? 0.65 * x * x - 0.16 : 0;
      const mid = (tail + head) / 2;
      const controlY = 2 * bladeY(mid) - (bladeY(head) + bladeY(tail)) / 2;
      ctx.beginPath();
      ctx.moveTo(tail, bladeY(tail));
      ctx.quadraticCurveTo(mid, controlY, head, bladeY(head));
      if (proj.kind === 'blood') {
        ctx.quadraticCurveTo(mid, controlY + (proj.isCrit ? 0.26 : 0.18), tail, bladeY(tail));
      } else {
        ctx.lineTo(head - (head - tail) * 0.22, proj.isCrit ? 0.10 : 0.065);
        ctx.lineTo(tail, 0);
      }
      ctx.fillStyle = pal.glow;
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tail, bladeY(tail));
      ctx.quadraticCurveTo(mid, controlY, head, bladeY(head));
      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 0.035;
      ctx.stroke();
      ctx.restore();
      if (proj.kind === 'blood') {
        drawRuneRing(ctx, x2, y2, cellPx * (0.48 + t * 0.28), -t * 3, pal.glow, 1.8);
      }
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
      const arc = Math.min(cellPx * 0.65, Math.hypot(dx, dy) * 0.085);
      const flight = tRaw * (0.85 + 0.15 * tRaw);
      const px = x1 + dx * flight;
      const py = y1 + dy * flight - 4 * arc * flight * (1 - flight);
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(dy - 4 * arc * (1 - 2 * flight), dx));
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
    } else {
      // Fireball / Frost / Arcane / Poison / Necrotic / Heal / Blessing / Curse comet projectile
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
      ctx.lineWidth = proj.kind === 'fireball' ? (proj.isCrit ? 14 : 10) : proj.isCrit ? 11 : 7.5;
      ctx.lineCap = 'round';
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 20;
      ctx.stroke();

      // Spiral / ember trail particles
      const pCount = proj.kind === 'fireball' ? 9 : 6;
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
      const orbR = proj.kind === 'fireball' ? 12.5 : proj.isCrit ? 11 : 8;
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
      ctx.globalAlpha = (1 - progress) ** 2;
      ctx.strokeStyle = '#cce9ff';
      ctx.lineWidth = Math.max(1, cellPx * 0.035);
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const direction = Math.PI + i * 0.51;
        const reach = (0.1 + progress * 0.5) * cellPx;
        ctx.beginPath();
        ctx.moveTo(Math.cos(direction) * reach * 0.45, Math.sin(direction) * reach * 0.45);
        ctx.lineTo(Math.cos(direction) * reach, Math.sin(direction) * reach);
        ctx.stroke();
      }
    }
  } else if (proj.kind === 'heal' || proj.kind === 'blessing' || proj.kind === 'poison') {
    drawSupportImpact(ctx, proj.kind, x2, y2, targetPx, incoming, (elapsed - flightMs) / impactMs, !!proj.isCrit);
  } else if (proj.kind === 'fireball' || proj.kind === 'frost' || proj.kind === 'lightning') {
    drawElementalImpact(ctx, proj.kind, x2, y2, cellPx, (elapsed - flightMs) / impactMs, seed, Boolean(proj.isCrit));
  } else if (!proj.isCrit && (proj.kind === 'arrow' || proj.kind === 'slash')) {
    const progress = (elapsed - flightMs) / impactMs;
    const spread = 1 - (1 - progress) ** 3;
    ctx.translate(x2, y2);
    ctx.rotate(angle);
    ctx.globalAlpha = (1 - progress) ** 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const direction = (i - 3) * 0.38 + 0.12 * Math.sin(seed + i);
      const distance = cellPx * (0.06 + spread * (0.32 + 0.18 * (i % 3)));
      const tail = distance * (0.3 + 0.55 * progress);
      ctx.strokeStyle = i % 2 ? pal.core : pal.accent;
      ctx.lineWidth = Math.max(1, cellPx * 0.04 * (1 - progress));
      ctx.beginPath();
      ctx.moveTo(Math.cos(direction) * tail, Math.sin(direction) * tail);
      ctx.lineTo(Math.cos(direction) * distance, Math.sin(direction) * distance);
      ctx.stroke();
    }
  } else {
    // =====================================================
    // AAA IMPACT CHOREOGRAPHY (Element-specific + Crit Nova!)
    // =====================================================
    const it = Math.max(0, Math.min(1, (elapsed - flightMs) / impactMs));
    const ease = 1 - Math.pow(1 - it, 3);
    const alpha = Math.max(0, 1 - it);
    const baseScale =
      proj.isCrit
        ? 2.05
        : proj.kind === 'thunder'
          ? 1.65
          : proj.kind === 'radiant' || proj.kind === 'necrotic' || proj.kind === 'blood'
            ? 1.4
            : 1.15;
    const maxR = baseScale * cellPx;
    const r = 8 + ease * maxR;

    // Primary Shockwave Ring
    ctx.globalAlpha = alpha * 0.92;
    ctx.beginPath();
    ctx.arc(x2, y2, r, 0, Math.PI * 2);
    ctx.strokeStyle = proj.isCrit ? '#fde047' : pal.glow;
    ctx.lineWidth = Math.max(1.5, (proj.isCrit ? 6.5 : 4) * (1 - it));
    ctx.shadowColor = proj.isCrit ? '#f59e0b' : pal.glow;
    ctx.shadowBlur = proj.isCrit ? 28 : 16;
    ctx.stroke();

    // Secondary delayed ring on Fireball, Thunder, Radiant, or Critical Hits
    if ((proj.isCrit || proj.kind === 'thunder' || proj.kind === 'radiant') && it > 0.12) {
      const it2 = Math.min(1, (it - 0.12) / 0.88);
      ctx.globalAlpha = Math.max(0, 1 - it2) * 0.72;
      ctx.beginPath();
      ctx.arc(x2, y2, 6 + (1 - Math.pow(1 - it2, 3)) * maxR * 0.78, 0, Math.PI * 2);
      ctx.strokeStyle = proj.isCrit ? '#fef08a' : pal.accent;
      ctx.lineWidth = Math.max(1, 3 * (1 - it2));
      ctx.stroke();
    }

    // Rotating Runic Ring for Arcane / Blessing / Radiant / Curse / Necrotic / Blood
    if (
      proj.kind === 'arcane' ||
      proj.kind === 'radiant' ||
      proj.kind === 'curse' ||
      proj.kind === 'necrotic' ||
      proj.kind === 'blood'
    ) {
      ctx.globalAlpha = alpha * 0.85;
      const rotDir = proj.kind === 'curse' || proj.kind === 'necrotic' ? -1 : 1;
      drawRuneRing(ctx, x2, y2, r * 0.68, rotDir * it * 2.8, pal.accent, 1.8);
    }

    // Inner Core Flash
    if (it < 0.5) {
      const flashAlpha = (1 - it / 0.5) * 0.78;
      const fg = ctx.createRadialGradient(x2, y2, 2, x2, y2, r * 0.9);
      fg.addColorStop(0, proj.isCrit ? '#fef9c3' : pal.core);
      fg.addColorStop(0.45, proj.isCrit ? '#f59e0b' : pal.glow);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = flashAlpha;
      ctx.beginPath();
      ctx.arc(x2, y2, r * 0.9, 0, Math.PI * 2);
      ctx.fillStyle = fg;
      ctx.fill();
    }

    // Double golden shockwave ring on Critical Hits
    if (proj.isCrit && it < 0.8) {
      const critR = r * (0.5 + it * 1.15);
      ctx.globalAlpha = (1 - it / 0.8) * 0.85;
      ctx.strokeStyle = '#f4de9e';
      ctx.lineWidth = Math.max(1, 3.2 * (1 - it));
      ctx.beginPath();
      ctx.arc(x2, y2, critR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Velocity-stretched directional ember/spark streaks
    const sparkCount = proj.isCrit ? 26 : 12;
    ctx.globalAlpha = alpha;
    for (let i = 0; i < sparkCount; i++) {
      const a = (i / sparkCount) * Math.PI * 2 + seed * 0.1 + (proj.isCrit ? it * 0.45 : 0);
      const dist = r * (0.45 + ((i * 7) % 5) * 0.15);
      const tailLen = Math.max(4, (proj.isCrit ? 14 : 9) * (1 - it * 0.72));
      const sx = x2 + Math.cos(a) * dist;
      const sy = y2 + Math.sin(a) * dist;
      const tx = sx - Math.cos(a) * tailLen;
      const ty = sy - Math.sin(a) * tailLen;
      ctx.strokeStyle = proj.isCrit && i % 2 === 0 ? '#f7e6bd' : i % 3 === 0 ? pal.accent : pal.glow;
      ctx.lineWidth = Math.max(1.2, (proj.isCrit ? 3.2 : 2.2) * (1 - it * 0.75));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }
  }

  ctx.restore();
}
