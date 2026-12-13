import type { SurfaceElement, WaveCell } from './surfaceWave';
import type { AoETemplate, MapToken } from './types';

export interface ScenePoint { x: number; y: number; tokenId?: string }
export function tokenCenter(t: MapToken): ScenePoint {
  return { x: t.x + (t.size || 1) / 2, y: t.y + (t.size || 1) / 2, tokenId: t.id };
}

type AreaWave = {
  kind: 'area'; shape: AoETemplate['shape']; radius: number; angle: number;
  frost: boolean; targets: ScenePoint[]
};
type Concentration = { kind: 'held' | 'broken' | 'expired'; targets: ScenePoint[] };
export type SceneEffect = { id: string; mapId: string; origin: ScenePoint; color: string } &
  (AreaWave | Concentration | {kind:'surface'; element:SurfaceElement; cells:WaveCell[]; targets:[]});

export function showSceneEffect(effect: SceneEffect) {
  window.dispatchEvent(new CustomEvent('chronicles:scene-effect', { detail: effect }));
}
