import type { WallCellShape } from './types';

export function rotateWallShape(shape: WallCellShape): WallCellShape {
  switch (shape) {
    case 'half-top':
      return 'half-right';
    case 'half-right':
      return 'half-bottom';
    case 'half-bottom':
      return 'half-left';
    case 'half-left':
      return 'half-top';
    case 'edge-top':
      return 'edge-right';
    case 'edge-right':
      return 'edge-bottom';
    case 'edge-bottom':
      return 'edge-left';
    case 'edge-left':
      return 'edge-top';
    case 'bar-h':
      return 'bar-v';
    case 'bar-v':
      return 'bar-h';
    case 'diag-tl':
      return 'diag-tr';
    case 'diag-tr':
      return 'diag-br';
    case 'diag-br':
      return 'diag-bl';
    case 'diag-bl':
      return 'diag-tl';
    default:
      return shape;
  }
}

export function getWallSvgGeometry(
  shape: WallCellShape,
  x: number,
  y: number,
  s: number
):
  | { kind: 'rect'; rx: number; ry: number; rw: number; rh: number }
  | { kind: 'polygon'; points: string } {
  switch (shape) {
    case 'half-top':
      return { kind: 'rect', rx: x, ry: y, rw: s, rh: s * 0.5 };
    case 'half-bottom':
      return { kind: 'rect', rx: x, ry: y + s * 0.5, rw: s, rh: s * 0.5 };
    case 'half-left':
      return { kind: 'rect', rx: x, ry: y, rw: s * 0.5, rh: s };
    case 'half-right':
      return { kind: 'rect', rx: x + s * 0.5, ry: y, rw: s * 0.5, rh: s };
    case 'edge-top':
      return { kind: 'rect', rx: x, ry: y, rw: s, rh: s * 0.28 };
    case 'edge-bottom':
      return { kind: 'rect', rx: x, ry: y + s * 0.72, rw: s, rh: s * 0.28 };
    case 'edge-left':
      return { kind: 'rect', rx: x, ry: y, rw: s * 0.28, rh: s };
    case 'edge-right':
      return { kind: 'rect', rx: x + s * 0.72, ry: y, rw: s * 0.28, rh: s };
    case 'bar-h':
      return { kind: 'rect', rx: x, ry: y + s * 0.36, rw: s, rh: s * 0.28 };
    case 'bar-v':
      return { kind: 'rect', rx: x + s * 0.36, ry: y, rw: s * 0.28, rh: s };
    case 'diag-tl':
      return { kind: 'polygon', points: `${x},${y} ${x + s},${y} ${x},${y + s}` };
    case 'diag-tr':
      return { kind: 'polygon', points: `${x},${y} ${x + s},${y} ${x + s},${y + s}` };
    case 'diag-bl':
      return { kind: 'polygon', points: `${x},${y} ${x + s},${y + s} ${x},${y + s}` };
    case 'diag-br':
      return { kind: 'polygon', points: `${x + s},${y} ${x + s},${y + s} ${x},${y + s}` };
    case 'pillar': {
      const m = s * 0.2;
      const c = s * 0.12;
      const x1 = x + m;
      const x2 = x + s - m;
      const y1 = y + m;
      const y2 = y + s - m;
      return {
        kind: 'polygon',
        points: `${x1 + c},${y1} ${x2 - c},${y1} ${x2},${y1 + c} ${x2},${y2 - c} ${x2 - c},${y2} ${x1 + c},${y2} ${x1},${y2 - c} ${x1},${y1 + c}`,
      };
    }
    case 'full':
    default:
      return { kind: 'rect', rx: x, ry: y, rw: s, rh: s };
  }
}
