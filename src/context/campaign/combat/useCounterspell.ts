import { checkCharacterResource, checkAbilityUsesRemaining, deductCharacterResource, decrementAbilityUse } from '../../../shared/abilityResources';
import { counterspellBlock,grantsCounterspell } from '../../../shared/counterspell';
import { useCallback, useRef } from 'react';
import type { MutableRefObject } from 'react';
import {
  buildPreviewDiceForFormula, computeCharacterStats, evaluateFormula,
  evaluateLineOfSightAndCover, getToken3DDistance, isTokenHostileTo, isTokenIncapacitated,
} from '../../../shared/rulesEngine';
import type { CampaignState, CounterspellPrompt, DiceSkin, MapToken } from '../../../shared/types';
import { soundEngine } from '../../../utils/soundEngine';
import type { CombatActions, CombatSession } from './types';

type Dependencies = CombatSession & Pick<CombatActions,
  'updateCampaign' | 'openManualRoll' | 'sendRoll' | 'pushCombatLog'
> & {
  counterspellPromptRef: MutableRefObject<CounterspellPrompt | null>;
  scheduleTableAction?: (action: () => void, delay: number) => number;
  pendingCounterspellActionRef: MutableRefObject<(() => void) | null>;
  setCounterspellPrompt: (prompt: CounterspellPrompt | null) => void;
  clearInterruptedCombatPrompts: (duelId?: string) => void;
};

interface CounterspellCast {
  paidEffect?: CounterspellPrompt['paidEffect'];
  duelId?: string;
  casterToken: MapToken;
  casterName: string;
  casterColor: string;
  spellName: string;
  costMp: number;
  activeMap: CampaignState['maps'][number];
  onProceedIfNotCountered?: () => void;
}

export type CheckAndTriggerCounterspell = (cast: CounterspellCast) => boolean;

export function useCounterspell({
  campaignRef,
  roleRef,
  socketRef,
  updateCampaign,
  openManualRoll,
  sendRoll,
  pushCombatLog,
  counterspellPromptRef,
  pendingCounterspellActionRef,
  scheduleTableAction = (action, delay) => window.setTimeout(action, delay),
  setCounterspellPrompt,
  clearInterruptedCombatPrompts,
}: Dependencies) {
  const originalPaidEffect = useRef<{id:string; run:()=>void} | null>(null);
  const finishOriginalCast = (id:string) => {
    const pending = originalPaidEffect.current;
    if (pending?.id !== id) return false;
    originalPaidEffect.current = null;
    pending.run();
    return true;
  };
  const emitCounterspellPrompt = useCallback((prompt: CounterspellPrompt | null) => {
    counterspellPromptRef.current = prompt;
    setCounterspellPrompt(prompt);
    if (socketRef.current?.connected) {
      socketRef.current.emit('counterspell:prompt', prompt);
    }
  }, [counterspellPromptRef, setCounterspellPrompt, socketRef]);

  const checkAndTriggerCounterspell = useCallback<CheckAndTriggerCounterspell>(
    (params) => {
      const { casterToken, casterName, casterColor, spellName, costMp, activeMap, onProceedIfNotCountered } = params;
      const caster = campaignRef.current.characters.find(c => casterToken.type === 'character' && c.id === casterToken.referenceId);
      const ability = caster?.customAbilities.find(a => a.name === spellName) || campaignRef.current.compendium.abilities.find(a => a.name === spellName);
      if (ability ? grantsCounterspell(ability) : /contram[aá]gica|counterspell/i.test(spellName)) return false;
      const curr = campaignRef.current;
      const sqM = curr.settings.gridSquareMeters || 1.5;
      const reactors: CounterspellPrompt['reactors'] = [];

      for (const tok of activeMap.tokens) {
        if (tok.id === casterToken.id || tok.hp <= 0 || tok.isHidden) continue;
        if (!isTokenHostileTo(tok, casterToken, curr.npcs)) continue;
        if (getToken3DDistance(tok, casterToken, sqM).meters3D > 18.05) continue;
        if (evaluateLineOfSightAndCover(activeMap, tok, casterToken, false).blockedByWall) continue;
        if (tok.type !== 'character' || !tok.referenceId) continue;
        const ch = curr.characters.find((c) => c.id === tok.referenceId);
        if (!ch || ch.hp <= 0) continue;
        if (isTokenIncapacitated(tok, ch, curr.compendium.conditions)) continue;
        const cb = curr.combat.active
          ? curr.combat.combatants.find((c) => c.tokenId === tok.id)
          : undefined;
        if (cb && cb.reactionAvailable === false) continue;

        const csAb =
          ch.knownAbilityIds
            .map((id) => curr.compendium.abilities.find((a) => a.id === id))
            .find((ab) => ab && grantsCounterspell(ab)) ||
          ch.customAbilities.find(grantsCounterspell);
        const csMpCost = csAb ? Math.max(0, csAb.costMp ?? 3) : 3;
        if (!csAb || !checkCharacterResource(ch, csMpCost, csAb.costResourceId, curr).ok || !checkAbilityUsesRemaining(ch, csAb).ok) continue;

        const st = computeCharacterStats(ch, curr);
        const spellMod = Math.max(
          st.attributes['int']?.mod ?? 0,
          st.attributes['sab']?.mod ?? 0,
          st.attributes['car']?.mod ?? 0
        );
        reactors.push({
          tokenId: tok.id,
          characterId: ch.id,
          name: ch.name,
          color: ch.playerColor || ch.tokenColor,
          mpCost: csMpCost, abilityId: csAb.id, costResourceId: csAb.costResourceId,
          spellcastingMod: spellMod,
        });
      }

      if (reactors.length === 0) return false;
      pendingCounterspellActionRef.current = params.paidEffect && socketRef.current?.connected ? null : onProceedIfNotCountered || null;
      const estimatedLevel =
        costMp <= 2 ? 1 : costMp <= 3 ? 2 : costMp <= 4 ? 3 : Math.min(9, Math.ceil(costMp / 2) + 1);
      const id = crypto.randomUUID?.() || 'cs-' + Date.now() + '-' + Math.random().toString(36).slice(2);
      originalPaidEffect.current = params.paidEffect && params.paidEffect.kind!=='duel' && onProceedIfNotCountered ? {id,run:onProceedIfNotCountered} : null;
      emitCounterspellPrompt({
        id,
        casterName,
        casterTokenId: casterToken.id,
        duelId: params.duelId, paidEffect:params.paidEffect,
        casterColor,
        spellName,
        spellLevel: estimatedLevel,
        reactors,
        resolved: null,
      });
      return true;
    },
    [campaignRef, emitCounterspellPrompt, pendingCounterspellActionRef]
  );

  const claimDecision = useCallback((id: string, tokenId: string | null, resolve: () => void) => {
    const prompt=counterspellPromptRef.current;
    if(!prompt||prompt.id!==id||prompt.resolved)return;
    if(tokenId){
      const entry=prompt.reactors.find(r=>r.tokenId===tokenId);
      if(!entry||counterspellBlock(campaignRef.current,prompt,entry))return;
    }
    const socket = socketRef.current;
    if (socket?.connected) socket.emit('counterspell:claim', id, tokenId, (granted: boolean) => {
      if (granted && counterspellPromptRef.current?.id === id) resolve();
    });
    else if (counterspellPromptRef.current?.id === id && !counterspellPromptRef.current.resolved) resolve();
  }, [socketRef, counterspellPromptRef,campaignRef]);

  const triggerCounterspellReaction = useCallback(
    (reactorTokenId: string) => {
      const prompt = counterspellPromptRef.current;
      if (!prompt || prompt.resolved) return;
      const reactor = prompt.reactors.find((r) => r.tokenId === reactorTokenId);
      if (!reactor || counterspellBlock(campaignRef.current,prompt,reactor)) return;
      const curr = campaignRef.current;
      const ch = reactor.characterId
        ? curr.characters.find((c) => c.id === reactor.characterId)
        : undefined;

      const ability = ch?.customAbilities.find(a => a.id === reactor.abilityId) || curr.compendium.abilities.find(a => a.id === reactor.abilityId);
      const spendCounterspellResources = () => {
        updateCampaign((prev) => ({
          ...prev,
          characters: prev.characters.map((c) =>
            ch && c.id === ch.id ? { ...c, ...deductCharacterResource(c, reactor.mpCost, reactor.costResourceId, prev.compendium.customResources), abilityUsesRemaining: decrementAbilityUse(c, ability) } : c
          ),
          combat: prev.combat.active
            ? {
                ...prev.combat,
                combatants: prev.combat.combatants.map((cb) =>
                  cb.tokenId === reactor.tokenId ||
                  (ch && cb.type === 'character' && cb.referenceId === ch.id)
                    ? { ...cb, reactionAvailable: false }
                    : cb
                ),
              }
            : prev.combat,
        }));
      };

      // D&D 5e: Spells of 3rd level or lower are countered automatically! 4th+ requires ability check DC 10 + spellLevel
      if (prompt.spellLevel <= 3) {
        claimDecision(prompt.id, reactor.tokenId, () => {
          spendCounterspellResources();
          pendingCounterspellActionRef.current = null;
          soundEngine.playSfxPreset('shield');
          clearInterruptedCombatPrompts(prompt.duelId);
          const summary = `${reactor.name} usou Contramágica e ANULOU "${prompt.spellName}" (Nível ${prompt.spellLevel}) automaticamente!`;
          pushCombatLog({
            category: 'spell',
            actorName: reactor.name,
            actorKind: 'hero',
            actorColor: reactor.color,
            summary,
          });
          emitCounterspellPrompt({
            ...prompt,
            resolved: { countered: true, reactorName: reactor.name, summary },
          });
        });
        return;
      }

      const dc = 10 + prompt.spellLevel;
      const formula = `1d20 ${reactor.spellcastingMod >= 0 ? `+ ${reactor.spellcastingMod}` : `- ${Math.abs(reactor.spellcastingMod)}`}`;
      openManualRoll({
        counterspell:{promptId:prompt.id,tokenId:reactor.tokenId},
        difficulty: dc,
        title: `Contramágica vs ${prompt.spellName}`,
        subtitle: `Magia de nível ${prompt.spellLevel}`,
        formula,
        displayFormula: formula,
        previewDice: buildPreviewDiceForFormula(formula, 'normal'),
        rollerName: reactor.name,
        rollerColor: reactor.color,
        diceSkin: (ch?.diceSkin || 'arcane') as DiceSkin,
        allowAdvantageToggle: true,
        advantageMode: 'normal',
        onExecute: (chosenMode) => claimDecision(prompt.id, reactor.tokenId, () => {
          spendCounterspellResources();
          const res = evaluateFormula(formula, undefined, ch, { advantageMode: chosenMode });
          const countered = res.isCrit || (!res.isFumble && res.total >= dc);
          const pendingProceed = pendingCounterspellActionRef.current;
          pendingCounterspellActionRef.current = null;
          if (countered) clearInterruptedCombatPrompts(prompt.duelId);
          soundEngine.playSfxPreset(countered ? 'shield' : 'magic');
          const summary = countered
            ? `${reactor.name} rolou ${res.total} (CD ${dc}) e ANULOU "${prompt.spellName}"!`
            : `${reactor.name} rolou ${res.total} (CD ${dc}) e NÃO conseguiu anular "${prompt.spellName}".`;
          sendRoll({
            rollerName: reactor.name,
            rollerRole: roleRef.current,
            rollerColor: reactor.color,
            diceSkin: (ch?.diceSkin || 'arcane') as DiceSkin,
            title: `Contramágica vs ${prompt.spellName}`,
            formula: res.resolvedFormula,
            individualRolls: res.individualRolls,
            rolledDice: res.rolledDice,
            rollerCharacterId:ch?.id,
            d20Natural: res.d20Natural,
            total: res.total,
            difficulty: dc,
            checkPassed: countered,
            isCrit: res.isCrit,
            isFumble: res.isFumble,
            isSecret: false,
            details: summary,
          });
          pushCombatLog({
            category: 'spell',
            actorName: reactor.name,
            actorKind: 'hero',
            actorColor: reactor.color,
            summary,
          });
          emitCounterspellPrompt({
            ...prompt,
            resolved: { countered, reactorName: reactor.name, summary },
          });
          if (!countered && pendingProceed) {
            scheduleTableAction(() => pendingProceed(), 120);
          }
        }),
      });
    },
    [claimDecision, campaignRef, clearInterruptedCombatPrompts, counterspellPromptRef, emitCounterspellPrompt,
      openManualRoll, pendingCounterspellActionRef, pushCombatLog, roleRef, sendRoll, updateCampaign]
  );

  const dismissCounterspellPrompt = useCallback((pass?:{promptId:string;tokenId?:string}) => {
    const prompt=counterspellPromptRef.current;
    if(!prompt || (pass && prompt.id!==pass.promptId))return;
    const socket=socketRef.current;
    const clear=()=>{
      counterspellPromptRef.current=null;
      setCounterspellPrompt(null);
      if(socket?.connected && roleRef.current==='gm')socket.emit('counterspell:finish',prompt.id);
    };
    if(prompt.resolved){clear();return;}
    const token=pass?.tokenId;
    if(socket && !socket.connected)return;
    if(token!==undefined){
      if(roleRef.current!=='gm'||!prompt.reactors.some(r=>r.tokenId===token))return;
      if(socket){socket.emit('counterspell:pass',prompt.id,token);return;}
      if(prompt.reactors.length>1){
        emitCounterspellPrompt({...prompt,reactors:prompt.reactors.filter(r=>r.tokenId!==token)});
        return;
      }
    }
    if(socket && roleRef.current!=='gm'){
      socket.emit('counterspell:pass',prompt.id);
      return;
    }
    claimDecision(prompt.id,null,()=>{
      const resume=pendingCounterspellActionRef.current;
      pendingCounterspellActionRef.current=null;
      clear();
      if(resume)scheduleTableAction(resume,60);
    });
  },[claimDecision,counterspellPromptRef,emitCounterspellPrompt,pendingCounterspellActionRef,roleRef,setCounterspellPrompt,socketRef]);

  return {
    finishOriginalCast, checkAndTriggerCounterspell,
    triggerCounterspellReaction,
    dismissCounterspellPrompt,
  };
}
