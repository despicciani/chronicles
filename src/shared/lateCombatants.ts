import { initiativeProfile } from './combatInitiative';
import { compareInitiativeOrder, getConditionExtraEconomy } from './rulesEngine';
import type { CampaignState } from './types';

export interface LateJoinAnnouncement {
  tokenId: string;
  name: string;
  kind: 'hero' | 'monster' | 'npc';
  color: string;
  d20: number;
  bonus: number;
  total: number;
  isHidden: boolean;
}

/** Adds newly spawned tokens without changing the combatant whose turn is in progress. */
export function addLateCombatants(
  prev: CampaignState,
  updated: CampaignState,
  random: () => number = Math.random
): { next: CampaignState; announcements: LateJoinAnnouncement[] } {
  let next = updated;
  const lateJoinAnnouncements: LateJoinAnnouncement[] = [];
  for (const nextMap of updated.maps) {
    const isCurrent = nextMap.id === updated.activeMapId;
    const encounter = isCurrent ? next.combat : next.pausedMapCombats?.[nextMap.id];
    const previousEncounter = nextMap.id === prev.activeMapId ? prev.combat : prev.pausedMapCombats?.[nextMap.id];
    if (!encounter?.active || !previousEncounter?.active) continue;
    const prevMap = prev.maps.find(m => m.id === nextMap.id);
    if (!prevMap || prevMap.tokens === nextMap.tokens) continue;
    const prevTokenIds = new Set(prevMap.tokens.map((t) => t.id));
    const existingCombatants = encounter.combatants;
    const lateTokens = nextMap.tokens.filter((tok) => {
      if (prevTokenIds.has(tok.id)) return false;
      const alreadyIn = existingCombatants.some(
        (cb) =>
          cb.tokenId === tok.id ||
          (tok.type === 'character' && tok.referenceId && cb.referenceId === tok.referenceId)
      );
      return !alreadyIn;
    });

    if (lateTokens.length > 0) {
      const nextCombatants = [...existingCombatants];
      let nextTurnIdx = encounter.currentTurnIndex;

      for (const tok of lateTokens) {
        const { initBonus, speedMeters, tokColor, condIds } = initiativeProfile(tok, next);
        const d20 = Math.floor(random() * 20) + 1;
        const total = d20 + initBonus;
        const extraEcon = getConditionExtraEconomy(condIds, next);
        const maxActs = Math.max(0, 1 + extraEcon.extraActions);
        const maxBon = 1 + extraEcon.extraBonusActions;

        const newCb = {
          id: `comb-${tok.id}`,
          tokenId: tok.id,
          referenceId: tok.referenceId,
          controlledByCharacterId: tok.controlledByCharacterId,
          type: (tok.type === 'character' ? 'character' : 'monster') as
            | 'character'
            | 'monster',
          name: tok.name,
          initiative: total,
          d20Roll: d20,
          initBonus,
          hp: tok.hp,
          maxHp: tok.maxHp,
          defense: tok.defense,
          speedMeters,
          remainingMoveMeters: speedMeters,
          actionsRemaining: maxActs,
          actionAvailable: maxActs > 0,
          bonusActionsRemaining: maxBon,
          bonusActionAvailable: maxBon > 0,
          reactionAvailable: true,
          disengaged: false,
          dodging: false,
          isHidden: tok.isHidden,
          color: tokColor,
          effects: [],
        };

        let insertIdx = nextCombatants.findIndex(
          (cb) => compareInitiativeOrder(newCb, cb) < 0
        );
        if (insertIdx === -1) insertIdx = nextCombatants.length;
        nextCombatants.splice(insertIdx, 0, newCb);
        if (insertIdx <= nextTurnIdx && nextCombatants.length > 1) {
          nextTurnIdx += 1;
        }

        if (isCurrent) lateJoinAnnouncements.push({
          tokenId: tok.id,
          name: tok.name,
          kind: tok.type === 'character' ? 'hero' : tok.type === 'npc' ? 'npc' : 'monster',
          color: tokColor,
          d20,
          bonus: initBonus,
          total,
          isHidden: Boolean(tok.isHidden),
        });
      }

      const joined = { ...encounter, currentTurnIndex: nextTurnIdx, combatants: nextCombatants };
      next = isCurrent ? { ...next, combat: joined }
        : { ...next, pausedMapCombats: { ...next.pausedMapCombats, [nextMap.id]: joined } };
    }
  }
  return { next, announcements: lateJoinAnnouncements };
}
