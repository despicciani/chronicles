import {rememberBattle} from '../../../shared/battleArchive';
import {withRewards} from '../../../shared/battleRewards';
import {closeEncounter} from '../../../shared/combatClosure';
import {eventId} from '../../../utils/eventId';
import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import { buildCombatInitiative, type StartCombatOptions } from '../../../shared/combatInitiative';
import { buildCombatMvpSummary, type CombatStats } from '../../../shared/combatMvp';
import type { CombatMvpSummary, InitiativeCeremonyState, OpportunityAttackPrompt } from '../../../shared/types';
import { soundEngine } from '../../../utils/soundEngine';
import type { CombatActions, CombatSession } from './types';

type Dependencies = Pick<CombatSession, 'campaignRef' | 'socketRef'> & Pick<CombatActions,
  'updateCampaign' | 'pushCombatLog' | 'sendRoll'
> & {
  combatStatsRef: MutableRefObject<CombatStats>;
  setOpportunityQueue: (queue: OpportunityAttackPrompt[]) => void;
  setActiveMvpSummary: (summary: CombatMvpSummary | null) => void;
  setInitiativeCeremony: (ceremony: InitiativeCeremonyState | null) => void;
};

export function useCombatLifecycle({
  campaignRef, socketRef, combatStatsRef, updateCampaign, pushCombatLog, sendRoll,
  setOpportunityQueue, setActiveMvpSummary, setInitiativeCeremony,
}: Dependencies) {
  const recordCombatStat = useCallback(
    (
      actorName: string,
      actorColor: string,
      delta: { damage?: number; healing?: number; crits?: number }
    ) => {
      if (!campaignRef.current.combat.active || !actorName) return;
      const key = actorName.trim().toLowerCase();
      const prev = combatStatsRef.current[key] || {
        name: actorName,
        color: actorColor || '#e0b84c',
        damage: 0,
        healing: 0,
        crits: 0,
      };
      combatStatsRef.current[key] = {
        ...prev,
        damage: prev.damage + Math.max(0, delta.damage || 0),
        healing: prev.healing + Math.max(0, delta.healing || 0),
        crits: prev.crits + Math.max(0, delta.crits || 0),
      };
    },
    [campaignRef, combatStatsRef]
  );

  // Closing the register is local. The server announces a new opening only
  // after the campaign update, with no names or dice in the announcement.
  const showInitiativeCeremony = setInitiativeCeremony;

  const startCombatFromMap = useCallback(
    (options?: StartCombatOptions) => {
      const curr = campaignRef.current;
      if (curr.combat.active && !options?.forceReroll) return;
      const initiative = buildCombatInitiative(curr, options?.openingAttacker);
      if (!initiative || initiative.mapId !== curr.activeMapId) return;
      if(!curr.combat.active)combatStatsRef.current = {};
      const { combatants, ceremonyEntries } = initiative;

      const openingId=eventId('opening');
      const first = combatants[0];
      const openingShieldExpires = !curr.combat.active && first.effects.some(e => e.conditionId === 'cond-escudo-arcano');
      if (openingShieldExpires) first.effects = first.effects.filter(e => e.conditionId !== 'cond-escudo-arcano');
      updateCampaign((prev) => ({
        ...prev,
        ...(openingShieldExpires ? {
          characters: prev.characters.map(c => first.type === 'character' && c.id === first.referenceId ? {...c,activeConditionIds:c.activeConditionIds.filter(id => id !== 'cond-escudo-arcano')} : c),
          maps: prev.maps.map(m => ({...m,tokens: m.tokens.map(t => (m.id===prev.activeMapId && t.id === first.tokenId) || (first.type === 'character' && t.type === 'character' && t.referenceId === first.referenceId)
            ? {...t,activeConditionIds:(t.activeConditionIds || []).filter(id => id !== 'cond-escudo-arcano')} : t)}))
        } : {}),
        combat: {
          active: true,
          openingId,
          round: 1,
          currentTurnIndex: 0,
          combatants,
        },
      }));

      if(!socketRef.current?.connected)showInitiativeCeremony({id:openingId,mapId:curr.activeMapId});

      if (options?.reason) {
        pushCombatLog({
          category: 'system',
          actorName: 'Combate',
          actorKind: 'system',
          actorColor: '#e0b84c',
          summary: `Combate iniciado automaticamente (${options.reason})!`,
        });
      }

      sendRoll({
        rollerName: options?.reason ? 'Combate' : 'Mestre',
        rollerRole: 'gm',
        rollerColor: '#e0b84c',
        diceSkin: 'gold',
        title: options?.reason
          ? `Combate Iniciado! (${options.reason})`
          : 'Combate Iniciado! (Ordem de Iniciativa)',
        formula: '1d20 + INI',
        individualRolls: [],
        total: ceremonyEntries[0]?.total ?? 0,
        isSecret: false,
        details: ceremonyEntries.length
          ? 'Ordem pública · '+ceremonyEntries.map(c=>c.name+' ('+c.total+')').join(' → ')
          : 'Iniciativa reservada ao mestre',
      });
    },
    [campaignRef, combatStatsRef, pushCombatLog, sendRoll, showInitiativeCeremony, socketRef, updateCampaign]
  );

  const endCombatWithSummary = useCallback((expire?:string[]) => {
    if(!campaignRef.current.combat.active)return;
    const summary = withRewards(campaignRef.current,buildCombatMvpSummary(campaignRef.current.combat, combatStatsRef.current));

    combatStatsRef.current = {};
    setOpportunityQueue([]);
    if (socketRef.current?.connected) {
      socketRef.current.emit('opportunity:clear');
    }

    const local=!socketRef.current;
    updateCampaign(prev=>{
      const closed=closeEncounter(prev,expire);
      return local?{...closed,battleReports:rememberBattle(summary,prev.battleReports)}:closed;
    });

    if (!socketRef.current?.connected) {
      setActiveMvpSummary(summary);
      soundEngine.playSfxPreset('levelup');
    }
  }, [campaignRef, combatStatsRef, setActiveMvpSummary, setOpportunityQueue, socketRef, updateCampaign]);

  return { recordCombatStat, endCombatWithSummary, startCombatFromMap, showInitiativeCeremony };
}
