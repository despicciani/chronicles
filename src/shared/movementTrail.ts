import { calculateMovementCostMeters, traceGridLine } from './rulesEngine';
import type { TerrainCellKind } from './types';

type Cell = { x: number; y: number };

/** A small margin lets the two axes cross a diagonal boundary together. */
export function snapDragOffset(dx: number, dy: number): Cell {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  let x = Math.round(ax), y = Math.round(ay);
  if (x !== y && Math.abs(ax - ay) <= 0.22) {
    x = y = Math.round((ax + ay) / 2);
  }
  return { x: x ? Math.sign(dx) * x : 0, y: y ? Math.sign(dy) * y : 0 };
}
export interface MovementTrail {
  cells: Cell[];
  meters: number;
  difficultSquares: number;
  difficultSteps: boolean[];
}

export function startMovementTrail(origin: Cell): MovementTrail {
  return { cells: [{ x: origin.x, y: origin.y }], meters: 0, difficultSquares: 0, difficultSteps: [false] };
}

/** The pointer can cross the two borders of a diagonal a frame apart. */
export function trimDiagonalCorner(trail: MovementTrail, destination: Cell, squareMeters: number,
  canCross: (from: Cell, to: Cell) => boolean): MovementTrail {
  const corner = trail.cells.at(-1)!;
  const from = trail.cells.at(-2);
  if (!from || Math.abs(destination.x - from.x) !== 1 || Math.abs(destination.y - from.y) !== 1 ||
      Math.abs(corner.x - from.x) + Math.abs(corner.y - from.y) !== 1 ||
      Math.abs(corner.x - destination.x) + Math.abs(corner.y - destination.y) !== 1 ||
      !canCross(from, destination)) return trail;
  const difficult = trail.difficultSteps.at(-1);
  return { cells: trail.cells.slice(0, -1), difficultSteps: trail.difficultSteps.slice(0, -1),
    meters: Math.round((trail.meters - squareMeters * (difficult ? 2 : 1)) * 10) / 10,
    difficultSquares: trail.difficultSquares - (difficult ? 1 : 0) };
}

/** Append the affordable part of a collision-resolved segment to the route already walked. */
export function extendMovementTrail(
  trail: MovementTrail, destination: Cell, terrain: Record<string, TerrainCellKind> | undefined,
  squareMeters: number, size: number, budget: number, canStopAt: (cell: Cell) => boolean
): MovementTrail {
  const last = trail.cells[trail.cells.length - 1];
  if (last.x === destination.x && last.y === destination.y) return trail;
  const segment = traceGridLine(last.x, last.y, destination.x, destination.y);
  const difficultSteps: boolean[] = [];
  let meters = trail.meters;
  let difficultSquares = trail.difficultSquares;
  let end = segment.length - 1;
  for (let i = 1; i < segment.length; i++) {
    const cost = calculateMovementCostMeters(segment[i - 1], segment[i], terrain, squareMeters, undefined, size);
    if (meters + cost.meters > budget + 0.001) {
      end = i - 1;
      while (end > 0 && !canStopAt(segment[end])) {
        const refund = calculateMovementCostMeters(segment[end - 1], segment[end], terrain, squareMeters, undefined, size);
        meters -= refund.meters;
        difficultSquares -= refund.difficultSquares;
        end--;
      }
      break;
    }
    difficultSteps.push(cost.difficultSquares > 0);
    meters += cost.meters;
    difficultSquares += cost.difficultSquares;
  }
  if (end === 0) return trail;
  return { difficultSteps: trail.difficultSteps.concat(difficultSteps.slice(0, end)), cells: trail.cells.concat(segment.slice(1, end + 1)), meters: Math.round(meters * 10) / 10, difficultSquares };
}
