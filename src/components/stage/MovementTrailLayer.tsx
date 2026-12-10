import type { MovementTrail } from '../../shared/movementTrail';

const meters = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function MovementTrailLayer({ trail, size, cellPx, width, height, budget }: {
  trail: MovementTrail; size: number; cellPx: number; width: number; height: number; budget?: number;
}) {
  const half = size * cellPx / 2;
  const points = trail.cells.map(({ x, y }) => ({ x: x * cellPx + half, y: y * cellPx + half }));
  const first = points[0];
  const last = points[points.length - 1];
  const line = points.map(p => `${p.x},${p.y}`).join(' ');
  const remaining = budget === undefined ? undefined : Math.max(0, budget - trail.meters);
  return <>
    <svg aria-hidden="true" className="absolute inset-0 pointer-events-none z-20" width={width} height={height}>
      <polyline points={line} fill="none" stroke="#19140d" strokeWidth="5" strokeLinejoin="round" />
      <polyline points={line} fill="none" stroke="#efd18a" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
      {trail.difficultSteps.map((difficult, i) => difficult && <path key={i} transform={`translate(${points[i].x} ${points[i].y})`} d="M-5 3l4-6m1 6 4-6" stroke="#f6ab60" strokeWidth="2.5" />)}
      <circle cx={first.x} cy={first.y} r="4" stroke="#e9cd8c" strokeWidth="2" fill="#1a1714" />
      <circle cx={last.x} cy={last.y} r="5" stroke="#1a1714" strokeWidth="2" fill="#f5dfaf" />
    </svg>
    <div className="movement-readout" style={{
      left: Math.min(Math.max(85, last.x), Math.max(85, width - 85)),
      top: last.y - half < 58 ? last.y + half + 4 : last.y - half - 52,
    }}>
      <strong>{meters.format(trail.meters)} m de custo</strong>
      <span>{remaining === undefined ? '' : remaining === 0 ? 'movimento esgotado' : `restam ${meters.format(remaining)} m`}</span>
      {trail.difficultSquares > 0 && <small>Terreno difícil ×2</small>}
    </div>
  </>;
}
