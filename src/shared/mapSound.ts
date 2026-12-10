import { getEffectiveTerrainCells, getEffectiveWallMeta, hasContinuousWallLineOfSight } from './rulesEngine';
import type { MapToken, TacticalMap } from './types';

export const mapSoundNames = { chains: 'Correntes', fire: 'Fogueira', water: 'Goteira', steps: 'Passos no chão', doors: 'Pancadas na porta', custom: 'Gravação' };

export interface AudibleSource {
  id: string;
  url: string;
  gain: number;
  pan: number;
  muffled: boolean;
}

export function audibleMapSources(map: TacticalMap, listener: MapToken | undefined, metersPerCell: number): AudibleSource[] {
  if (!listener || !map.soundSources?.length || map.mode !== 'tactical') return [];
  const center = (listener.size || 1) / 2;
  const x = listener.x + center;
  const y = listener.y + center;
  const terrain = getEffectiveTerrainCells(map);
  const walls = getEffectiveWallMeta(map);
  const audible: AudibleSource[] = [];
  for (const source of map.soundSources) {
    const dx = (source.x + 0.5 - x) * metersPerCell;
    const dy = (source.y + 0.5 - y) * metersPerCell;
    const distance = Math.hypot(dx, dy, listener.elevationMeters || 0);
    if (!source.enabled || source.volume <= 0 || !(source.radiusMeters > distance)) continue;
    const url = source.preset === 'custom' ? source.audioUrl : '/audio/map/' + source.preset + '.wav';
    if (!url) continue;
    const muffled = !hasContinuousWallLineOfSight(terrain, walls, x, y, source.x + 0.5, source.y + 0.5);
    const gain = (1 - distance / source.radiusMeters) * source.volume * (muffled ? 0.38 : 1);
    audible.push({ id: map.id + '/' + source.id, url, gain, pan: dx / Math.max(metersPerCell, distance), muffled });
  }
  return audible;
}
