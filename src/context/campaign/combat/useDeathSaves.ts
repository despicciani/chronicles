import { deathSaveCheck } from '../../../shared/deathSaveCheck';
import { useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  applyBg3ReviveActionPenalty, buildPreviewDiceForFormula, computeCharacterStats,
  consumeCombatantEconomy, evaluateFormula, evaluateLineOfSightAndCover,
  getCombatantActionsRemaining, getToken3DDistance, isTokenIncapacitated, resolveViewedMapId,
  syncCampaignDerivedCharacterStats,
} from '../../../shared/rulesEngine';
import type { RollAdvantageMode } from '../../../shared/rulesEngine';
import type { CampaignState, Character, Combatant, MapToken } from '../../../shared/types';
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

      const prevDs = char.deathSaves || { successes: 0, failures: 0 };
      if (prevDs.dead || (prevDs.failures || 0) >= 3) {
        showTacticalAlert(`${char.name} já morreu! Apenas o Mestre pode revivê-lo.`);
        return;
      }
      if (prevDs.stabilized || (prevDs.successes || 0) >= 3) {
        showTacticalAlert(`${char.name} já está estabilizado (3 sucessos) e não corre risco imediato.`);
        return;
      }

      // D&D 5e / BG3 Combat Turn Rule: in combat, players can ONLY roll 1 Death Save per turn, on their own turn, spending Standard Action!
      if (camp.combat.active && resolveViewedMapId(camp, roleRef.current, char.id) === camp.activeMapId) {
        const charCb = camp.combat.combatants.find(
          (cb) => cb.type === 'character' && cb.referenceId === char.id
        );
        const activeTurnCb = camp.combat.combatants[camp.combat.currentTurnIndex];
        if (roleRef.current !== 'gm') {
          if (!charCb) {
            showTacticalAlert(
              `${char.name} não está na fila de iniciativa deste combate.`
            );
            return;
          }
          if (activeTurnCb && activeTurnCb.id !== charCb.id) {
            showTacticalAlert(
              `Aguarde seu turno na iniciativa (${activeTurnCb.name} está agindo) para rolar o Teste contra a Morte.`
            );
            return;
          }
          if (charCb.deathSaveRolledThisTurn) {
            showTacticalAlert(
              `${char.name} já rolou seu Teste contra a Morte neste turno! Encerre o turno.`
            );
            return;
          }
        }
      }

      const stats = computeCharacterStats(char, camp);
      const opened = deathSaveCheck(camp, char);
      const hasAid = Boolean(prevDs.assistedBy);
      const deathMode: RollAdvantageMode = hasAid ? 'advantage' : 'normal';

      openManualRoll({
        difficulty: 10,
        title: hasAid ? `Teste contra a Morte (Ajuda: ${prevDs.assistedBy})` : 'Teste contra a Morte',
        subtitle: camp.combat.active
          ? 'Gasta sua Ação Padrão do turno • 10+ Sucesso • 20 Natural = 1 PV • 1 Natural = 2 falhas'
          : `10+ Sucesso • 3 sucessos: ${camp.settings.stabilizeOnThirdSave ? 'estabiliza com 0 PV' : 'recupera 1 PV'} • 20 natural: 1 PV • 1 natural: 2 falhas`,
        formula: '1d20',
        displayFormula: hasAid ? '2d20 (Vantagem)' : '1d20',
        previewDice: buildPreviewDiceForFormula('1d20', deathMode),
        rollerName: char.name,
        rollerColor: char.playerColor || char.tokenColor,
        diceSkin: char.diceSkin || 'blood',
        allowAdvantageToggle: false,
        advantageMode: deathMode,
        onExecute: async (chosenMode) => {
          const liveCamp = campaignRef.current;
          const liveChar = liveCamp.characters.find((c) => c.id === char.id);
          if (!liveChar || liveChar.hp > 0) return;

          if (liveCamp.combat.active && roleRef.current !== 'gm' && resolveViewedMapId(liveCamp, roleRef.current, liveChar.id) === liveCamp.activeMapId) {
            const liveCharCb = liveCamp.combat.combatants.find(
              (cb) => cb.type === 'character' && cb.referenceId === liveChar.id
            );
            const liveActiveTurnCb = liveCamp.combat.combatants[liveCamp.combat.currentTurnIndex];
            if (!liveCharCb) {
              showTacticalAlert(`${liveChar.name} não está na fila de iniciativa.`);
              return;
            }
            if (liveActiveTurnCb && liveActiveTurnCb.id !== liveCharCb.id) {
              showTacticalAlert(
                `Aguarde seu turno na iniciativa (${liveActiveTurnCb.name} está agindo) para rolar o Teste contra a Morte.`
              );
              return;
            }
            if (liveCharCb.deathSaveRolledThisTurn) {
              showTacticalAlert(
                `${liveChar.name} já rolou seu Teste contra a Morte neste turno! Encerre o turno.`
              );
              return;
            }
          }

          const check = deathSaveCheck(liveCamp, liveChar);
          if (check.key !== opened.key || check.actor?.deathSaveRolledThisTurn) { showTacticalAlert('O teste contra a morte já foi resolvido ou o turno mudou.'); return; }
          const liveDs = liveChar.deathSaves || { successes: 0, failures: 0 };
          if (liveDs.dead || liveDs.stabilized || liveDs.successes >= 3 || liveDs.failures >= 3) return;
          const liveStats = computeCharacterStats(liveChar, liveCamp);
          const res = evaluateFormula('1d20', liveStats, liveChar, {
            advantageMode: chosenMode,
          });
          const nat = res.d20Natural ?? res.total;

          let nextSucc = liveDs.successes || 0;
          let nextFail = liveDs.failures || 0;
          let nextHp = liveChar.hp;
          let nextStabilized = false;
          let nextDead = false;
          let msg = '';

          if (nat === 20) {
            nextHp = 1;
            nextSucc = 0;
            nextFail = 0;
            msg = '20 NATURAL! Renasceu imediatamente com 1 PV (Ação Padrão gasta — BG3)!';
          } else if (nat === 1) {
            nextFail = Math.min(3, nextFail + 2);
            nextDead = nextFail >= 3;
            msg = nextDead
              ? '1 NATURAL! Duas falhas — O herói sucumbiu nos Portões da Morte (3/3 Falhas)!'
              : `1 NATURAL! Duas falhas nos Portões da Morte (${nextFail}/3).`;
          } else if (nat >= 10) {
            nextSucc = Math.min(3, nextSucc + 1);
            if (nextSucc >= 3 && liveCamp.settings.stabilizeOnThirdSave) {
              nextHp = 0;
              nextStabilized = true;
              nextFail = 0;
              msg = '3º sucesso! O herói está estabilizado com 0 PV.';
            } else if (nextSucc >= 3) {
              nextHp = 1;
              nextSucc = 0;
              nextFail = 0;
              nextStabilized = false;
              msg = '3º Sucesso contra a Morte! O herói venceu os Portões da Morte e renasceu com 1 PV (Ação Padrão gasta)!';
            } else {
              msg = `Sucesso contra a Morte (${nextSucc}/3).`;
            }
          } else {
            nextFail = Math.min(3, nextFail + 1);
            nextDead = nextFail >= 3;
            msg = nextDead
              ? `3ª Falha (${nat}) — O personagem MORREU!`
              : `Falha contra a Morte (${nextFail}/3).`;
          }

          const nextDeathPayload: Character['deathSaves'] = {
            successes: nextSucc,
            failures: nextFail,
            stabilized: nextStabilized,
            dead: nextDead,
            assistedBy: undefined,
          };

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
              characterId: liveChar.id, hp: nextHp, deathSaves: nextDeathPayload,
              expected: opened.key, consumeAction: Boolean(check.actor), applyRevivePenalty: revivedNow,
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

          sendRoll({
            rollerName: liveChar.name,
            rollerRole: roleRef.current,
            rollerColor: liveChar.playerColor || liveChar.tokenColor,
            diceSkin: liveChar.diceSkin || 'blood',
            title: hasAid ? `Teste contra a Morte (Ajuda: ${prevDs.assistedBy})` : 'Teste contra a Morte',
            formula: hasAid ? '2d20 (Vantagem)' : '1d20',
            individualRolls: res.individualRolls,
            rolledDice: res.rolledDice,
            d20Natural: nat,
            total: nat,
            difficulty: 10,
            checkPassed: nat >= 10,
            isCrit: nat === 20,
            isFumble: nat === 1 || nextDead,
            isSecret: false,
            details: msg,
          });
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

      if (helper.hp <= 0) {
        showTacticalAlert(`${helper.name} está caído (0 PV) e não pode socorrer aliados!`);
        return;
      }
      if (target.hp > 0) {
        showTacticalAlert(`${target.name} não precisa de Teste contra a Morte.`);
        return;
      }
      if (target.deathSaves?.dead || (target.deathSaves?.failures || 0) >= 3) {
        showTacticalAlert(`${target.name} já morreu! Apenas o Mestre pode revivê-lo.`);
        return;
      }

      // Search ALL maps for helper & target (supports split-party token-map mode!)
      let helperMap: CampaignState['maps'][number] | undefined;
      let helperTok: MapToken | undefined;
      let targetMap: CampaignState['maps'][number] | undefined;
      let targetTok: MapToken | undefined;
      const viewedId = resolveViewedMapId(camp, roleRef.current, helper.id);
      helperMap = camp.maps.find(m => m.id === viewedId && m.tokens.some(t => t.referenceId === helper.id && t.type === 'character'))
        ?? camp.maps.find(m => m.tokens.some(t => t.referenceId === helper.id && t.type === 'character'));
      helperTok = helperMap?.tokens.find(t => t.referenceId === helper.id && t.type === 'character');
      targetMap = helperMap?.tokens.some(t => t.referenceId === target.id && t.type === 'character') ? helperMap
        : camp.maps.find(m => m.tokens.some(t => t.referenceId === target.id && t.type === 'character'));
      targetTok = targetMap?.tokens.find(t => t.referenceId === target.id && t.type === 'character');
      if (
        isTokenIncapacitated(
          helperTok || ({ activeConditionIds: helper.activeConditionIds } as MapToken),
          helper,
          camp.compendium.conditions
        )
      ) {
        showTacticalAlert(`${helper.name} está incapacitado e não pode prestar socorro!`);
        return;
      }

      const sqMeters = camp.settings.gridSquareMeters || 1.5;

      if (!helperTok || !targetTok) {
        showTacticalAlert('Coloque os dois heróis no mesmo mapa para prestar socorro.');
        return;
      }
      if (helperMap && targetMap && helperMap.id !== targetMap.id) {
        showTacticalAlert(`${helper.name} e ${target.name} estão em mapas diferentes!`);
        return;
      }
      const dist3D = getToken3DDistance(helperTok, targetTok, sqMeters);
      if (dist3D.squares3D > 1) {
        showTacticalAlert(
          `Aproxime-se de ${target.name} (${dist3D.meters3D}m — máximo ${sqMeters}m) para prestar socorro!`
        );
        return;
      }
      if (
        helperMap &&
        evaluateLineOfSightAndCover(helperMap, helperTok, targetTok, false).blockedByWall
      ) {
        showTacticalAlert(`Uma parede ou porta fechada bloqueia o acesso até ${target.name}!`);
        return;
      }

      if (camp.combat.active && helperMap?.id === camp.activeMapId) {
        const helperCb = camp.combat.combatants.find(
          (cb) => cb.type === 'character' && cb.referenceId === helper.id
        );
        const activeTurn = camp.combat.combatants[camp.combat.currentTurnIndex];
        if (roleRef.current !== 'gm') {
          if (!helperCb) {
            showTacticalAlert(`${helper.name} não está na fila de iniciativa deste combate.`);
            return;
          }
          if (activeTurn && activeTurn.id !== helperCb.id) {
            showTacticalAlert(
              `Aguarde seu turno (${activeTurn.name} está agindo) para socorrer ${target.name}.`
            );
            return;
          }
        }
        if (helperCb && helperCb.actionAvailable === false) {
          showTacticalAlert(`${helper.name} já gastou a Ação Padrão neste turno!`);
          return;
        }
      }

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
            if (prev.combat.active && cb.type === 'character' && cb.referenceId === helper.id) {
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
