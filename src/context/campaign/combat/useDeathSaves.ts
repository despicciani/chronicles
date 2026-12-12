import { rescueStatus } from '../../../shared/rescue';
import { deathSaveCheck,deathRoll } from '../../../shared/deathSaveCheck';
import { useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  applyBg3ReviveActionPenalty, buildPreviewDiceForFormula, computeCharacterStats,
  consumeCombatantEconomy, evaluateFormula,
  getCombatantActionsRemaining,
  syncCampaignDerivedCharacterStats,
} from '../../../shared/rulesEngine';
import type { RollAdvantageMode } from '../../../shared/rulesEngine';
import type { CampaignState, Character, Combatant } from '../../../shared/types';
import { soundEngine } from '../../../utils/soundEngine';
import type { CombatActions, CombatSession } from './types';

type Dependencies = CombatSession & Pick<CombatActions,
  'showTacticalAlert' | 'openManualRoll' | 'updateCampaign' | 'triggerSlashVfx' | 'sendRoll'
> & { setCampaign: Dispatch<SetStateAction<CampaignState>> };

export function useDeathSaves({
  campaignRef,
  roleRef,
  socketRef,
  setCampaign,
  updateCampaign,
  openManualRoll,
  sendRoll,
  showTacticalAlert,
  triggerSlashVfx,
}: Dependencies) {
  const rollDeathSave = useCallback(
    (characterId: string) => {
      const camp = campaignRef.current;
      const char = camp.characters.find((c) => c.id === characterId);
      if (!char || char.hp > 0) return;

      const prevDs=char.deathSaves||{successes:0,failures:0};
      const opened=deathSaveCheck(camp,char,roleRef.current==='gm');
      if(opened.blocked){showTacticalAlert(opened.blocked);return;}
      const hasAid = Boolean(prevDs.assistedBy);
      const deathMode: RollAdvantageMode = hasAid ? 'advantage' : 'normal';

      openManualRoll({
        difficulty: 10,
        title: hasAid ? `Teste contra a Morte (Ajuda: ${prevDs.assistedBy})` : 'Teste contra a Morte',
        deathCheck:{characterId:char.id,key:opened.key,helper:prevDs.assistedBy,successes:opened.successes,failures:opened.failures,
          stabilize:!!camp.settings.stabilizeOnThirdSave},
        subtitle:opened.actor?(opened.actor.actionAvailable===false?'Uma vez por turno · Ação já gasta':'Uma vez por turno · Consome a ação padrão'):undefined,
        formula: '1d20',
        displayFormula: hasAid ? '2d20 (Vantagem)' : '1d20',
        previewDice: buildPreviewDiceForFormula('1d20', deathMode),
        rollerName: char.name,
        rollerColor: char.playerColor || char.tokenColor,
        diceSkin: char.diceSkin || 'blood',
        allowAdvantageToggle: false,
        advantageMode: deathMode,
        onExecute: async () => {
          const liveCamp=campaignRef.current;
          const liveChar=liveCamp.characters.find(c=>c.id===char.id);
          if(!liveChar)return;
          const check=deathSaveCheck(liveCamp,liveChar,roleRef.current==='gm');
          if(check.key!==opened.key||check.blocked)return;
          const faces=evaluateFormula('1d20',undefined,liveChar,{advantageMode:deathMode}).rolledDice.map(d=>d.value);
          const rolled=deathRoll(liveCamp,liveChar,roleRef.current,faces);
          if(!rolled)return;
          const {hp:nextHp,deathSaves:nextDeathPayload}=rolled;
          const nextStabilized=nextDeathPayload.stabilized;
          const revivedNow = nextHp > 0;
          const applyLocalDeathSave = (prev: CampaignState): CampaignState => {
            const activeTurnCb = prev.combat.active
              ? prev.combat.combatants[prev.combat.currentTurnIndex]
              : undefined;
            return {
              ...prev,
              characters: prev.characters.map((c) =>
                c.id !== liveChar.id
                  ? c
                  : {
                      ...c,
                      hp: nextHp,
                      activeConditionIds:
                        nextHp > 0
                          ? c.activeConditionIds.filter((id) => id !== 'cond-inconsciente')
                          : c.activeConditionIds,
                      deathSaves: nextDeathPayload,
                    }
              ),
              maps:
                nextHp > 0
                  ? prev.maps.map((m) => ({
                      ...m,
                      tokens: m.tokens.map((t) =>
                        t.type === 'character' && t.referenceId === liveChar.id
                          ? {
                              ...t,
                              hp: nextHp,
                              activeConditionIds: (t.activeConditionIds || []).filter(
                                (id) => id !== 'cond-inconsciente'
                              ),
                            }
                          : t
                      ),
                    }))
                  : prev.maps,
              combat: prev.combat.active
                ? {
                    ...prev.combat,
                    combatants: prev.combat.combatants.map((cb) => {
                      if (!(cb.type === 'character' && cb.referenceId === liveChar.id)) return cb;
                      let nextCb: Combatant = {
                        ...consumeCombatantEconomy({ ...cb, hp: nextHp }, 'Padrão'),
                        actionsRemaining: 0,
                        actionAvailable: false,
                        deathSaveRolledThisTurn: true,
                      };
                      if (revivedNow) {
                        const isActiveTurn = Boolean(activeTurnCb && activeTurnCb.id === cb.id);
                        nextCb = applyBg3ReviveActionPenalty(nextCb, isActiveTurn);
                      }
                      return nextCb;
                    }),
                  }
                : prev.combat,
            };
          };

          const socket = socketRef.current;
          if (socket) {
            if (!socket.connected) { showTacticalAlert('Aguarde a reconexão para rolar.'); return; }
            const accepted = await new Promise<boolean>(resolve => socket.timeout(5000).emit('character:deathSave', {
              characterId:liveChar.id,expected:opened.key,faces,
            }, (error: Error | null, ok: boolean) => resolve(!error && ok)));
            if (!accepted) { showTacticalAlert('O teste não foi confirmado. Confira a ficha antes de rolar novamente.'); return; }
          } else {
            updateCampaign(applyLocalDeathSave);
          }

          const activeMap = liveCamp.maps.find((m) => m.id === liveCamp.activeMapId);
          const charTok = activeMap?.tokens.find(
            (t) => t.type === 'character' && t.referenceId === liveChar.id
          );
          if (nextHp > 0 || nextStabilized) {
            soundEngine.playSfxPreset('heal');
            if (charTok) triggerSlashVfx(charTok.id, 'heal');
          }

          if(!socket)sendRoll(rolled.log);
        },
      });
    },
    [campaignRef, openManualRoll, roleRef, sendRoll, setCampaign, showTacticalAlert,
      socketRef, triggerSlashVfx, updateCampaign]
  );

  const setDeathSaveManual = useCallback(
    (
      characterId: string,
      patch: Partial<Character['deathSaves']> & { hp?: number }
    ) => {
      if (roleRef.current !== 'gm') return;
      const camp = campaignRef.current;
      const char = camp.characters.find((c) => c.id === characterId);
      if (!char) return;
      const prevDs = char.deathSaves || { successes: 0, failures: 0 };
      const nextSucc = Math.max(0, Math.min(3, patch.successes ?? prevDs.successes ?? 0));
      const nextFail = Math.max(0, Math.min(3, patch.failures ?? prevDs.failures ?? 0));
      const nextDead = patch.dead !== undefined ? patch.dead : nextFail >= 3;
      const nextStabilized =
        patch.stabilized !== undefined ? patch.stabilized : !nextDead && nextSucc >= 3;
      const nextHp = patch.hp !== undefined ? Math.max(0, patch.hp) : char.hp;

      const nextDeathPayload: Character['deathSaves'] = {
        successes: nextHp > 0 ? 0 : nextSucc,
        failures: nextHp > 0 ? 0 : nextFail,
        stabilized: nextHp > 0 ? false : nextStabilized,
        dead: nextHp > 0 ? false : nextDead,
        assistedBy: patch.assistedBy !== undefined ? patch.assistedBy : prevDs.assistedBy,
      };

      const applyManualPatch = (prev: CampaignState): CampaignState => ({
        ...prev,
        characters: prev.characters.map((c) =>
          c.id !== char.id
            ? c
            : {
                ...c,
                hp: nextHp,
                activeConditionIds:
                  nextHp > 0
                    ? c.activeConditionIds.filter((id) => id !== 'cond-inconsciente')
                    : c.activeConditionIds,
                deathSaves: nextDeathPayload,
              }
        ),
        maps: prev.maps.map((m) => ({
          ...m,
          tokens: m.tokens.map((t) =>
            t.type === 'character' && t.referenceId === char.id
              ? {
                  ...t,
                  hp: nextHp,
                  activeConditionIds:
                    nextHp > 0
                      ? (t.activeConditionIds || []).filter((id) => id !== 'cond-inconsciente')
                      : t.activeConditionIds || [],
                }
              : t
          ),
        })),
        combat: {
          ...prev.combat,
          combatants: prev.combat.combatants.map((cb) =>
            cb.type === 'character' && cb.referenceId === char.id ? { ...cb, hp: nextHp } : cb
          ),
        },
      });

      if (socketRef.current?.connected) {
        setCampaign((prev) => {
          const next = syncCampaignDerivedCharacterStats(applyManualPatch(prev), prev);
          campaignRef.current = next;
          return next;
        });
        socketRef.current.emit('character:deathSave', {
          characterId: char.id,
          hp: nextHp,
          deathSaves: nextDeathPayload,
        });
      } else {
        updateCampaign(applyManualPatch);
      }
    },
    [campaignRef, roleRef, setCampaign, socketRef, updateCampaign]
  );

  const assistDeathSave = useCallback(
    (helperCharacterId: string, targetCharacterId: string) => {
      if (helperCharacterId === targetCharacterId) {
        showTacticalAlert('Você não pode prestar socorro a si mesmo!');
        return;
      }
      const camp = campaignRef.current;
      const helper = camp.characters.find((c) => c.id === helperCharacterId);
      const target = camp.characters.find((c) => c.id === targetCharacterId);
      if (!helper || !target) return;

      const status = rescueStatus(camp,helper,target,roleRef.current);
      if (!status.allowed) {
        showTacticalAlert(status.reason);
        return;
      }
      const targetTok=status.target;
      const helperStats = computeCharacterStats(helper, camp);
      const medSkill = camp.compendium.skills.find(
        (s) => s.id === 'per-medicina' || s.name.toLowerCase().includes('medicina')
      );
      const medBonus =
        (medSkill ? helperStats.skills[medSkill.id]?.total : undefined) ??
        helperStats.attributes['sab']?.mod ??
        0;

      const res = evaluateFormula(`1d20 + ${medBonus}`, helperStats, helper);
      const isCritWake = res.d20Natural === 20;
      const stabilizedNow = !isCritWake && !res.isFumble && res.total >= 10;
      const revivedWithOneHp = isCritWake || stabilizedNow;

      updateCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) => {
          if (c.id !== target.id) return c;
          if (revivedWithOneHp) {
            return {
              ...c,
              hp: 1,
              activeConditionIds: c.activeConditionIds.filter((cid) => cid !== 'cond-inconsciente'),
              deathSaves: {
                successes: 0,
                failures: 0,
                stabilized: false,
                dead: false,
                assistedBy: undefined,
              },
            };
          }
          return {
            ...c,
            deathSaves: {
              ...(c.deathSaves || { successes: 0, failures: 0 }),
              assistedBy: helper.name,
            },
          };
        }),
        maps: revivedWithOneHp
          ? prev.maps.map((m) => ({
              ...m,
              tokens: m.tokens.map((t) =>
                t.type === 'character' && t.referenceId === target.id
                  ? {
                      ...t,
                      hp: 1,
                      activeConditionIds: (t.activeConditionIds || []).filter(
                        (cid) => cid !== 'cond-inconsciente'
                      ),
                    }
                  : t
              ),
            }))
          : prev.maps,
        combat: {
          ...prev.combat,
          combatants: prev.combat.combatants.map((cb) => {
            if (revivedWithOneHp && cb.type === 'character' && cb.referenceId === target.id) {
              const baseRevived = { ...cb, hp: 1 };
              if (prev.combat.active) {
                const activeTurnCb = prev.combat.combatants[prev.combat.currentTurnIndex];
                return applyBg3ReviveActionPenalty(
                  baseRevived,
                  Boolean(activeTurnCb && activeTurnCb.id === cb.id)
                );
              }
              return baseRevived;
            }
            if (status.inCombat && prev.combat.active && cb.type === 'character' && cb.referenceId === helper.id) {
              return consumeCombatantEconomy(cb, 'Padrão');
            }
            return cb;
          }),
        },
      }));

      if (revivedWithOneHp) {
        soundEngine.playSfxPreset('heal');
        if (targetTok) triggerSlashVfx(targetTok.id, 'heal');
      }

      sendRoll({
        rollerName: helper.name,
        rollerRole: roleRef.current,
        rollerColor: helper.playerColor || helper.tokenColor,
        diceSkin: helper.diceSkin || 'emerald',
        title: `Socorro (Medicina) → ${target.name}`,
        formula: res.resolvedFormula,
        individualRolls: res.individualRolls,
        rolledDice: res.rolledDice,
        d20Natural: res.d20Natural,
        total: res.total,
        difficulty: 10,
        checkPassed: revivedWithOneHp,
        isCrit: isCritWake,
        isFumble: res.isFumble,
        isSecret: false,
        details: isCritWake
          ? `20 NATURAL! ${helper.name} reanimou ${target.name} com 1 PV!`
          : stabilizedNow
            ? `SUCESSO (${res.total} vs CD 10)! ${helper.name} socorreu ${target.name}, que renasceu com 1 PV!`
            : `Medicina ${res.total} vs CD 10 — ${target.name} ainda sangra, mas recebe VANTAGEM (2d20) no próximo Teste contra a Morte graças a ${helper.name}!`,
      });
    },
    [campaignRef, roleRef, sendRoll, showTacticalAlert, triggerSlashVfx, updateCampaign]
  );

  const gmResolveDeathSave = useCallback(
    (
      characterId: string,
      mode: 'stabilize' | 'save-full' | 'revive-1' | 'revive-full'
    ) => {
      if (roleRef.current !== 'gm') return;
      const camp = campaignRef.current;
      const char = camp.characters.find((c) => c.id === characterId);
      if (!char) return;
      const stats = computeCharacterStats(char, camp);

      const nextHp =
        mode === 'stabilize' && camp.settings.stabilizeOnThirdSave ? 0 : mode === 'stabilize' || mode === 'revive-1'
          ? 1
          : stats.maxHp;

      const nextDeathSaves = {
        successes: nextHp === 0 ? 3 : 0,
        failures: 0,
        stabilized: nextHp === 0,
        dead: false,
        assistedBy: undefined,
      };

      // GM Revive/Save restores full turn with NO BG3 revive penalty
      const applyGmRevive = (prev: CampaignState): CampaignState => {
        const activeTurnCb = prev.combat.active
          ? prev.combat.combatants[prev.combat.currentTurnIndex]
          : undefined;
        return {
          ...prev,
          characters: prev.characters.map((c) =>
            c.id === char.id
              ? {
                  ...c,
                  hp: nextHp,
                  activeConditionIds:
                    nextHp > 0
                      ? c.activeConditionIds.filter((id) => id !== 'cond-inconsciente')
                      : c.activeConditionIds,
                  deathSaves: nextDeathSaves,
                }
              : c
          ),
          maps: prev.maps.map((m) => ({
            ...m,
            tokens: m.tokens.map((t) =>
              t.type === 'character' && t.referenceId === char.id
                ? {
                    ...t,
                    hp: nextHp,
                    maxHp: stats.maxHp,
                    activeConditionIds:
                      nextHp > 0
                        ? (t.activeConditionIds || []).filter((id) => id !== 'cond-inconsciente')
                        : t.activeConditionIds || [],
                  }
                : t
            ),
          })),
          combat: {
            ...prev.combat,
            combatants: prev.combat.combatants.map((cb) => {
              if (!(cb.type === 'character' && cb.referenceId === char.id)) return cb;
              const isActiveTurn = Boolean(activeTurnCb && activeTurnCb.id === cb.id);
              return {
                ...cb,
                hp: nextHp,
                maxHp: stats.maxHp,
                revivedLostActionPending: false,
                ...(isActiveTurn && nextHp > 0
                  ? {
                      actionsRemaining: Math.max(1, getCombatantActionsRemaining(cb)),
                      actionAvailable: true,
                    }
                  : {}),
              };
            }),
          },
        };
      };

      if (socketRef.current?.connected) {
        setCampaign((prev) => {
          const next = syncCampaignDerivedCharacterStats(applyGmRevive(prev), prev);
          campaignRef.current = next;
          return next;
        });
        socketRef.current.emit('character:deathSave', {
          characterId: char.id,
          hp: nextHp,
          deathSaves: nextDeathSaves,
          clearRevivePenalty: true,
        });
      } else {
        updateCampaign(applyGmRevive);
      }

      const activeMap = camp.maps.find((m) => m.id === camp.activeMapId);
      const charTok = activeMap?.tokens.find(
        (t) => t.type === 'character' && t.referenceId === char.id
      );
      soundEngine.playSfxPreset('heal');
      if (charTok) triggerSlashVfx(charTok.id, 'heal');

      const detailByMode: Record<typeof mode, string> = {
        stabilize: nextHp > 0 ? `O Mestre recuperou ${char.name} com 1 PV (regra do terceiro sucesso).` : `O Mestre estabilizou ${char.name} nos Portões da Morte (3/3 sucessos).`,
        'save-full': `O Mestre salvou totalmente ${char.name} do Teste contra a Morte (PV ${stats.maxHp}/${stats.maxHp}).`,
        'revive-1': `O Mestre reviveu ${char.name} dentre os mortos com 1 PV!`,
        'revive-full': `O Mestre ressuscitou ${char.name} com vitalidade plena (${stats.maxHp}/${stats.maxHp} PV)!`,
      };

      sendRoll({
        rollerName: 'Mestre',
        rollerRole: 'gm',
        rollerColor: '#e0b84c',
        diceSkin: 'gold',
        title: mode.startsWith('revive') ? `Ressurreição: ${char.name}` : `Salvação: ${char.name}`,
        formula: mode === 'stabilize' ? 'Estabilizado' : `${nextHp} PV`,
        individualRolls: [],
        total: nextHp,
        isCrit: false,
        isFumble: false,
        isSecret: false,
        details: detailByMode[mode],
      });
    },
    [campaignRef, roleRef, sendRoll, setCampaign, socketRef, triggerSlashVfx, updateCampaign]
  );

  return {
    rollDeathSave,
    setDeathSaveManual,
    assistDeathSave,
    gmResolveDeathSave,
  };
}
