import type { CampaignState, CombatState } from './types';

const idleCombat = (): CombatState => ({ active: false, round: 1, currentTurnIndex: 0, combatants: [] });

export function combatOnMap(campaign: CampaignState, mapId?: string) {
  return !mapId || mapId === campaign.activeMapId ? campaign.combat : idleCombat();
}

function retainMapCombatants(combat: CombatState, tokens: CampaignState['maps'][number]['tokens']) {
  if (!combat.active || !combat.combatants.length) return combat;
  const present = new Set(tokens.map(t => t.id));
  const combatants = combat.combatants.filter(c => !c.tokenId || present.has(c.tokenId));
  if (combatants.length === combat.combatants.length) return combat;
  if (!combatants.length) return idleCombat();
  const order = [...combat.combatants.slice(combat.currentTurnIndex), ...combat.combatants.slice(0, combat.currentTurnIndex)];
  const acting = order.find(c => combatants.includes(c))!;
  return { ...combat, combatants, currentTurnIndex: combatants.indexOf(acting) };
}

/** The GM's active map owns the running encounter. Other encounters resume when revisited. */
export function switchCombatMap(previous: CampaignState, next: CampaignState): CampaignState {
  if (previous.id !== next.id) return next;
  const sameMap = previous.activeMapId === next.activeMapId;
  const source = next.maps.find(m => m.id === previous.activeMapId);
  const original = sameMap ? next.combat : previous.combat;
  const encounter = source && source.tokens !== previous.maps.find(m => m.id === source.id)?.tokens
    ? retainMapCombatants(original, source.tokens) : original;
  let paused = next.pausedMapCombats;
  for (const [id, saved] of Object.entries(paused || {})) {
    const map = next.maps.find(m => m.id === id);
    if (id !== next.activeMapId && map && map.tokens === previous.maps.find(m => m.id === id)?.tokens) continue;
    const cleaned = map && retainMapCombatants(saved, map.tokens);
    if (cleaned === saved) continue;
    paused = { ...paused };
    if (cleaned?.active) paused[id] = cleaned;
    else delete paused[id];
  }
  if (sameMap) return encounter === original && paused === next.pausedMapCombats
    ? next : { ...next, combat: encounter, pausedMapCombats: paused };
  paused = { ...paused };
  if (source && encounter.active) paused[source.id] = encounter;
  else delete paused[previous.activeMapId];
  // A client may already have consumed the destination snapshot before the server reconciles it.
  const destination = next.maps.find(m => m.id === next.activeMapId);
  const saved = paused[next.activeMapId] ?? previous.pausedMapCombats?.[next.activeMapId];
  const combat = saved && destination ? retainMapCombatants(saved, destination.tokens) : idleCombat();
  delete paused[next.activeMapId];
  return { ...next, pausedMapCombats: paused, combat };
}

/** A snapshot sent before a spawn cannot know about the new token or its initiative entry. */
export interface CombatPatchBase {
  turnStep?:{direction:1|-1;round:number;id:string;openingId?:string};
  combatLogAdded?: string[];
  combatLogCleared?: string[];
  vitalityRevision?: number;
  editedNpcManaIds?: string[];
  compendiumChanged?: boolean;
  previousCompendium?: CampaignState['compendium'];
  questChanged?: boolean;
  treasuryChanged?: boolean;
  previousTreasuryNotes?: CampaignState['groupTreasury']['items'];
  previousQuests?: CampaignState['questLog'];
  sheets?: import('./sheetPatch').SheetPatch;
  mapId: string;
  tokenIds: string[];
  combatantIds: string[];
}

export function preserveNewCombatants(current: CampaignState, next: CampaignState, base?: CombatPatchBase) {
  if (!base || !current.combat.active || !next.combat.active || current.activeMapId !== next.activeMapId ||
      base.mapId !== next.activeMapId || !Array.isArray(base.combatantIds) || !Array.isArray(base.tokenIds)) return next;
  const seen = new Set([...base.combatantIds, ...next.combat.combatants.map(c => c.id)]);
  const missing = current.combat.combatants.filter(c => !seen.has(c.id));
  if (!missing.length) return next;
  const combatants = [...next.combat.combatants];
  for (const cb of missing) {
    const i = current.combat.combatants.indexOf(cb);
    const following = current.combat.combatants.slice(i + 1).find(c => combatants.some(existing => existing.id === c.id));
    combatants.splice(following ? combatants.findIndex(c => c.id === following.id) : combatants.length, 0, cb);
  }
  const active = next.combat.combatants[next.combat.currentTurnIndex]?.id;
  const map = current.maps.find(m => m.id === current.activeMapId);
  const missingTokenIds = new Set(missing.map(c => c.tokenId));
  return { ...next, combat: { ...next.combat, combatants, currentTurnIndex: Math.max(0, combatants.findIndex(c => c.id === active)) },
    maps: next.maps.map(m => m.id !== map?.id ? m : { ...m, tokens: [...m.tokens, ...map.tokens.filter(t =>
      missingTokenIds.has(t.id) && !base.tokenIds.includes(t.id) && !m.tokens.some(existing => existing.id === t.id))] }) };
}

/** Opening a map for the GM follows the same visibility rules from the atlas, radar and reaction panel. */
export function visitCombatMap(c:CampaignState,mapId:string):CampaignState{
  if(mapId===c.activeMapId||!c.maps.some(m=>m.id===mapId))return c;
  const follow=(c.settings.mapViewMode||'follow-gm')==='follow-gm';
  return {...c,activeMapId:mapId,settings:{...c.settings,
    playerVisibleMapId:follow?mapId:(c.settings.playerVisibleMapId||c.activeMapId)}};
}
