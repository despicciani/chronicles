import {npcMana} from '../shared/npcMana';
import {describeMapChanges} from '../shared/mapPatch';
import { describeSheetChanges } from '../shared/sheetPatch';
import type { Socket } from 'socket.io-client';
import type { CampaignState } from '../shared/types';

/** A disconnected session must wait for its authoritative snapshot before publishing again. */
export function publishCampaignSnapshot(
  state: CampaignState,
  socket: Pick<Socket, 'connected' | 'emit'> | null,
  serverUrl: string,
  request: typeof fetch = fetch,
  previous?: CampaignState,
  turnStep?:1|-1,
  seenSnapshot?:number
): void {
  if (socket?.connected) {
    if (previous) {
      const known = new Set(previous.combatLog?.map(row => row.id));
      const added = state.combatLog?.filter(row => !known.has(row.id)).map(row => row.id) ?? [];
      socket.emit('campaign:patch', state, {
        seenSnapshot,
        ...(turnStep ? {turnStep:{direction:turnStep,round:previous.combat.round,
          id:previous.combat.combatants[previous.combat.currentTurnIndex]?.id,openingId:previous.combat.openingId}} : {}),
        combatBefore: JSON.stringify(previous.combat)===JSON.stringify(state.combat) ? null : previous.combat,
        pausedBefore: previous.activeMapId!==state.activeMapId || previous.pausedMapCombats===state.pausedMapCombats
          ? null : Object.fromEntries(Object.entries(previous.pausedMapCombats??{}).filter(([id,combat])=>
            JSON.stringify(combat)!==JSON.stringify(state.pausedMapCombats?.[id]))),
        settingsBefore: previous.settings===state.settings ? null : previous.settings,
        domainChanged: previous.activeDomain!==state.activeDomain,
        combatLogAdded: added,
        combatLogCleared: state.combatLog?.length === 0 && known.size ? [...known] : undefined,
        vitalityRevision: previous.vitalityRevision ?? 0,
        npcManaBefore: state.npcs.flatMap(n=>{
          const old=previous.npcs.find(p=>p.id===n.id);
          return old && (old.mp!==n.mp || old.maxMp!==n.maxMp) ? [{id:n.id,...npcMana(old)}] : [];
        }),
        compendiumChanged: previous.compendium !== state.compendium,
        previousCompendium: previous.compendium !== state.compendium ? previous.compendium : undefined,
        questChanged: previous.questLog !== state.questLog,
        treasuryChanged: previous.groupTreasury?.items !== state.groupTreasury?.items,
        previousTreasuryNotes: previous.groupTreasury?.items !== state.groupTreasury?.items ? previous.groupTreasury?.items || [] : undefined,
        previousQuests: previous.questLog !== state.questLog ? previous.questLog || [] : undefined,
        maps: describeMapChanges(previous.maps,state.maps),
        sheets: describeSheetChanges(previous.characters, state.characters),
        mapId: previous.activeMapId,
        tokenIds: previous.maps.find(m => m.id === previous.activeMapId)?.tokens.map(t => t.id) ?? [],
        combatantIds: previous.combat.combatants.map(c => c.id),
      });
    } else socket.emit('campaign:patch', state);
    return;
  }
  if (socket) return;
  request(`${serverUrl || ''}/api/campaign/update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state),
  }).catch(() => {});
}
