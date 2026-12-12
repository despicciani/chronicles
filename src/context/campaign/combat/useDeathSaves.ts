import {eventId} from '../../../utils/eventId';
import { rescuePlan,rescueStatus,resolveRescue } from '../../../shared/rescue';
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

  const assistDeathSave=useCallback((helperId:string,targetId:string)=>{
    const c=campaignRef.current,role=roleRef.current;
    const helper=c.characters.find(h=>h.id===helperId);
    const plan=rescuePlan(c,helperId,targetId,role);
    if(!helper||!plan){
      const target=c.characters.find(h=>h.id===targetId);
      const reason=helper&&target&&rescueStatus(c,helper,target,role);
      showTacticalAlert(reason&&!reason.allowed?reason.reason:'Socorro indisponível.');
      return;
    }
    openManualRoll({
      rescue:plan,difficulty:10,title:'Socorrer '+plan.targetName,formula:plan.formula,
      displayFormula:plan.formula,previewDice:buildPreviewDiceForFormula('1d20','normal'),
      rollerName:helper.name,rollerColor:helper.playerColor||helper.tokenColor,diceSkin:helper.diceSkin||'emerald',
      allowAdvantageToggle:false,advantageMode:'normal',
      onExecute:()=>{
        const socket=socketRef.current;
        const stale=()=>showTacticalAlert('A situação mudou. Esta tentativa não gastou uma ação.');
        if(socket){
          if(!socket.connected){showTacticalAlert('Aguarde a reconexão para prestar socorro.');return;}
          socket.timeout(5000).emit('rescue:roll',{helperId,targetId,key:plan.key},(error:Error|null,ok:boolean)=>{
            if(error)showTacticalAlert('Confira o resultado na Crônica antes de repetir o socorro.');
            else if(!ok)stale();
          });
          return;
        }
        const result=resolveRescue(campaignRef.current,plan,role,eventId('rescue'),1+Math.floor(Math.random()*20));
        if(!result){stale();return;}
        updateCampaign(()=>result.campaign);
        sendRoll(result.log);
        if(result.log.rescued){
          soundEngine.playSfxPreset('heal');
          const token=c.maps.find(m=>m.id===c.activeMapId)?.tokens.find(t=>t.type==='character'&&t.referenceId===targetId);
          if(token)triggerSlashVfx(token.id,'heal');
        }
      }
    });
  },[campaignRef,roleRef,socketRef,openManualRoll,showTacticalAlert,updateCampaign,sendRoll,triggerSlashVfx]);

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
