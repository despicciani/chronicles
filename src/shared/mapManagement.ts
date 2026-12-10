import type { CampaignState } from './types';

export function renameMap(state: CampaignState, id: string, name: string): CampaignState {
  const title = name.trim();
  if (!title || !state.maps.some(m => m.id === id && m.name !== title)) return state;
  return { ...state, maps: state.maps.map(m => m.id === id ? { ...m, name: title } : m) };
}

export function removeMap(state: CampaignState, id: string): CampaignState {
  const removed = state.maps.find(m => m.id === id);
  if (!removed || state.maps.length <= 1) return state;
  const maps = state.maps.filter(m => m.id !== id).map(m =>
    m.gmMarkers?.some(marker => marker.targetMapId === id)
      ? { ...m, gmMarkers: m.gmMarkers.map(marker => marker.targetMapId === id
        ? { ...marker, targetMapId: undefined, targetMarkerId: undefined } : marker) } : m);
  const activeMapId = state.activeMapId === id ? maps[0].id : state.activeMapId;
  return {
    ...state, maps, activeMapId,
    settings: state.settings.playerVisibleMapId === id
      ? { ...state.settings, playerVisibleMapId: activeMapId } : state.settings,
    characters: state.characters.map(hero => hero.tokenMapId === id
      ? { ...hero, tokenMapId: maps.find(m => m.tokens.some(t => t.type === 'character' && t.referenceId === hero.id))?.id }
      : hero),
    activeDomain: state.activeDomain?.mapId === id ? null : state.activeDomain,
    activeBoss: removed.tokens.some(t => t.id === state.activeBoss?.tokenId) ? null : state.activeBoss,
  };
}
