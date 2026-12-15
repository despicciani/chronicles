import {mergeEditedValue} from './sheetPatch';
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
  /** null means the sender did not edit combat. Absent for legacy snapshots. */
  combatBefore?:CombatState|null;
  domainChanged?:boolean;
  seenSnapshot?:number;
  pausedBefore?:Record<string,CombatState>|null;
  settingsBefore?:CampaignState['settings']|null;
  turnStep?:{direction:1|-1;round:number;id:string;openingId?:string};
  combatLogAdded?: string[];
  combatLogCleared?: string[];
  vitalityRevision?: number;
  editedNpcManaIds?: string[];
  npcManaBefore?:{id:string;current:number;max:number}[];
  compendiumChanged?: boolean;
  previousCompendium?: CampaignState['compendium'];
  questChanged?: boolean;
  treasuryChanged?: boolean;
  previousTreasuryNotes?: CampaignState['groupTreasury']['items'];
  previousQuests?: CampaignState['questLog'];
  maps?: import('./mapPatch').MapPatch;
  sheets?: import('./sheetPatch').SheetPatch;
  mapId: string;
  tokenIds: string[];
  combatantIds: string[];
}

/** Rebase only the fields this client edited, in its own visibility projection.
 * The acting card is an identity, not a position in a potentially reordered list. */
export function mergeCombatEdit(live:CombatState,before:CombatState|null,after:CombatState):CombatState{
  if(before===null)return live;
  if(before.active!==live.active || before.openingId!==live.openingId)return live;
  if(before.active!==after.active || before.openingId!==after.openingId)return after;
  if(JSON.stringify(live)===JSON.stringify(before))return after;
  const merged=mergeEditedValue(live,before,after) as CombatState;
  // Generic keyed arrays append additions. Initiative puts a new card at
  // its rolled rank, even if another client spent resources in the meantime.
  const known=new Set(before.combatants.map(c=>c.id));
  const fresh=after.combatants.filter(c=>!known.has(c.id));
  if(fresh.length){
    const added=new Set(fresh.map(c=>c.id));
    const order=merged.combatants.filter(c=>!added.has(c.id));
    for(const card of fresh){
      const following=after.combatants.slice(after.combatants.indexOf(card)+1)
        .find(c=>known.has(c.id)&&order.some(other=>other.id===c.id));
      const index=following?order.findIndex(c=>c.id===following.id):order.length;
      order.splice(index,0,card);
    }
    merged.combatants=order;
  }
  const original=before.combatants[before.currentTurnIndex]?.id;
  const target=after.combatants[after.currentTurnIndex]?.id;
  const acting=target===original && after.round===before.round
    ?live.combatants[live.currentTurnIndex]?.id:target;
  const idx=merged.combatants.findIndex(c=>c.id===acting);
  return {...merged,currentTurnIndex:idx>=0?idx:Math.min(after.currentTurnIndex,Math.max(0,merged.combatants.length-1))};
}

/** Paused encounters can still take damage or spend reactions. A map
 * switch uses the server's current encounter on each map. */
export function mergePausedCombats(live:CampaignState,next:CampaignState,base:CombatPatchBase){
  const before=base.pausedBefore;
  if(before===undefined)return next.pausedMapCombats;
  const current=live.pausedMapCombats;
  if(!current || before===null || live.activeMapId!==next.activeMapId)return current;
  const result={...current};
  for(const [id,previous] of Object.entries(before)){
    const edit=next.pausedMapCombats?.[id];
    if(!current[id] || !edit)continue;
    result[id]=mergeCombatEdit(current[id],previous,edit);
  }
  return result;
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
