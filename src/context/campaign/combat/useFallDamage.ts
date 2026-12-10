import { checkCharacterResource, checkAbilityUsesRemaining, deductCharacterResource, decrementAbilityUse } from '../../../shared/abilityResources';
import { hasFlight } from '../../../shared/flight';
import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import {
  areTokensAllied, buildPreviewDiceForFormula, evaluateFormula, getToken3DDistance,
  isTokenIncapacitated,
} from '../../../shared/rulesEngine';
import type { CampaignState, Character, DiceSkin, FallDamagePrompt, MapToken, UserRole } from '../../../shared/types';
import { soundEngine } from '../../../utils/soundEngine';
import type { CombatActions, CombatSession, FlyingTokenSnapshot } from './types';

type Dependencies = CombatSession & CombatActions & {
  campaign: CampaignState;
  role: UserRole;
  isConnected: boolean;
  fallDamagePromptRef: MutableRefObject<FallDamagePrompt | null>;
  setFallDamagePrompt: (prompt: FallDamagePrompt | null) => void;
  prevFlyingTokensRef: MutableRefObject<FlyingTokenSnapshot>;
};

export function useFallDamage({
  campaign,
  role,
  isConnected,
  campaignRef,
  roleRef,
  socketRef,
  updateCampaign,
  openManualRoll,
  sendRoll,
  pushCombatLog,
  showTacticalAlert,
  triggerSlashVfx,
  applyDamage,
  fallDamagePromptRef,
  setFallDamagePrompt,
  prevFlyingTokensRef,
}: Dependencies) {
  const localQueue = useRef<FallDamagePrompt[]>([]);
  const emitFallDamagePrompt = useCallback((prompt: FallDamagePrompt | null, previousId = fallDamagePromptRef.current?.id) => {
    const socket = socketRef.current;
    if (socket?.connected) { socket.emit('fall:prompt', prompt, previousId); return; }
    if (socket) return;
    if (prompt) localQueue.current.push(prompt);
    else if (localQueue.current[0]?.id === previousId) localQueue.current.shift();
    const next = localQueue.current[0] ?? null;
    fallDamagePromptRef.current = next;
    setFallDamagePrompt(next);
  }, [fallDamagePromptRef, setFallDamagePrompt, socketRef]);

  const claimFall = (id: string, casterId?: string) => {
    const socket = socketRef.current;
    if (!socket) return Promise.resolve(fallDamagePromptRef.current?.id === id);
    if (!socket.connected) return Promise.resolve(false);
    return new Promise<boolean>(resolve => socket.emit('fall:claim', id, casterId, resolve));
  };
  const setTokenElevation = useCallback(
    (mapId: string, tokenId: string, nextElevationMeters: number) => {
      const clamped = Math.max(0, Math.min(120, Math.round(nextElevationMeters * 10) / 10));
      updateCampaign((prev) => ({
        ...prev,
        maps: prev.maps.map((m) =>
          m.id !== mapId
            ? m
            : {
                ...m,
                tokens: m.tokens.map((t) =>
                  t.id === tokenId ? { ...t, elevationMeters: clamped } : t
                ),
              }
        ),
      }));
    },
    [updateCampaign]
  );

  const triggerFallDamageCheck = useCallback(
    (tokenId: string, mapId?: string, reason?: string) => {
      const curr = campaignRef.current;
      const targetMap =
        curr.maps.find((m) => m.id === (mapId || curr.activeMapId)) || curr.maps[0];
      const tok = targetMap?.tokens.find((t) => t.id === tokenId);
      if (!targetMap || !tok) return;
      const heightMeters = Math.max(0, tok.elevationMeters || 0);
      if (heightMeters <= 0) return;

      // Drop token to ground immediately
      updateCampaign((prev) => ({
        ...prev,
        maps: prev.maps.map((m) =>
          m.id !== targetMap.id
            ? m
            : {
                ...m,
                tokens: m.tokens.map((t) =>
                  t.id === tok.id ? { ...t, elevationMeters: 0 } : t
                ),
              }
        ),
      }));

      // D&D 5e: 1d6 bludgeoning per 3m (10 ft), max 20d6
      const diceCount = Math.min(20, Math.floor(heightMeters / 3));
      if (diceCount <= 0) {
        pushCombatLog({
          category: 'system',
          actorName: tok.name,
          actorKind: tok.type === 'character' ? 'hero' : tok.type === 'npc' ? 'npc' : 'monster',
          actorColor: tok.color,
          summary: `pousou de ${heightMeters}m sem sofrer dano de queda.`,
        });
        return;
      }

      // Check if falling hero OR any conscious ally within 18m has Queda Suave (Feather Fall) + Reaction + MP
      const sqM = curr.settings.gridSquareMeters || 1.5;
      const featherCasters: { id: string; name: string }[] = [];
      let canFeatherFall = false;
      let featherFallMpCost = 1;
      for (const candidateTok of targetMap.tokens) {
        if (candidateTok.type !== 'character' || !candidateTok.referenceId) continue;
        if (candidateTok.id !== tok.id && !areTokensAllied(candidateTok, tok, curr.npcs)) continue;
        const dist = getToken3DDistance(candidateTok, tok, sqM).meters3D;
        if (dist > 18.05) continue;
        const candChar = curr.characters.find((c) => c.id === candidateTok.referenceId);
        if (!candChar || candChar.hp <= 0) continue;
        if (isTokenIncapacitated(candidateTok, candChar, curr.compendium.conditions)) continue;
        const candCb = curr.combat.active
          ? curr.combat.combatants.find((cb) => cb.tokenId === candidateTok.id)
          : undefined;
        if (candCb && candCb.reactionAvailable === false) continue;
        const ffAb =
          candChar.knownAbilityIds
            .map((id) => curr.compendium.abilities.find((a) => a.id === id))
            .find((ab) => ab && /queda suave|feather fall/i.test(ab.name)) ||
          candChar.customAbilities.find((ab) => /queda suave|feather fall/i.test(ab.name));
        if (ffAb && checkCharacterResource(candChar, ffAb.costMp ?? 1, ffAb.costResourceId, curr).ok && checkAbilityUsesRemaining(candChar, ffAb).ok) {
          canFeatherFall = true;
          featherFallMpCost = Math.max(0, ffAb.costMp ?? 1);
          featherCasters.push({ id: candChar.id, name: candChar.name });
        }
      }

      emitFallDamagePrompt({
        id: `fall-${tok.id}-${Date.now()}`,
        mapId: targetMap.id,
        tokenId: tok.id,
        characterId: tok.type === 'character' ? tok.referenceId : undefined,
        name: tok.name,
        color: tok.color,
        heightMeters,
        diceCount,
        canFeatherFall, featherCasters,
        featherFallMpCost,
        reason,
      });
    },
    [campaignRef, emitFallDamagePrompt, pushCombatLog, updateCampaign]
  );

  const rollFallDamageNow = useCallback(() => {
    const prompt = fallDamagePromptRef.current;
    if (!prompt) return;
    const formula = `${prompt.diceCount}d6`;
    const char = prompt.characterId
      ? campaignRef.current.characters.find((c) => c.id === prompt.characterId)
      : undefined;
    openManualRoll({
      title: `Dano de Queda (${prompt.heightMeters}m) — ${prompt.name}`,
      subtitle: `${formula} de Contusão + condição Caído (D&D 5e)`,
      formula,
      displayFormula: formula,
      previewDice: buildPreviewDiceForFormula(formula, 'normal'),
      rollerName: prompt.name,
      rollerColor: prompt.color,
      diceSkin: (char?.diceSkin || 'crimson') as DiceSkin,
      allowAdvantageToggle: false,
      advantageMode: 'normal',
      onExecute: async () => {
        if (!await claimFall(prompt.id)) return;
        const res = evaluateFormula(formula);
        const dmg = Math.max(1, res.total);
        const proneCondId = campaignRef.current.compendium.conditions.some(
          (c) => c.id === 'cond-caido'
        )
          ? 'cond-caido'
          : undefined;
        applyDamage(prompt.tokenId, dmg, false, undefined, 'Contusão', proneCondId, undefined, false, { eventId: prompt.id, duelImpactId: prompt.id });
        triggerSlashVfx(prompt.tokenId, 'hit');
        soundEngine.playSfxPreset('impact');
        sendRoll({
          rollerName: prompt.name,
          rollerRole: roleRef.current,
          rollerColor: prompt.color,
          diceSkin: (char?.diceSkin || 'crimson') as DiceSkin,
          title: `Dano de Queda (${prompt.heightMeters}m)`,
          formula: res.resolvedFormula,
          individualRolls: res.individualRolls,
          rolledDice: res.rolledDice,
          total: dmg,
          damageTotal: dmg, applied: true,
          damageType: 'Contusão',
          targetName: prompt.name,
          targetTokenId: prompt.tokenId,
          isSecret: false,
          details: `Queda de ${prompt.heightMeters}m: ${dmg} de Contusão e aterrissou Caído.`,
        });
        emitFallDamagePrompt(null, prompt.id);
      },
    });
  }, [applyDamage, campaignRef, emitFallDamagePrompt, fallDamagePromptRef, openManualRoll, roleRef, sendRoll, triggerSlashVfx]);

  const useFeatherFallReaction = useCallback(async (casterId: string) => {
    const prompt = fallDamagePromptRef.current;
    if (!prompt) return;
    const curr = campaignRef.current;
    const targetMap = curr.maps.find((m) => m.id === prompt.mapId) || curr.maps[0];
    const fallingTok = targetMap?.tokens.find((t) => t.id === prompt.tokenId);
    const sqM = curr.settings.gridSquareMeters || 1.5;

    let casterChar: Character | undefined;
    let casterTokId: string | undefined;
    let ability: { id: string; costResourceId?: string; maxUsesPerRest?: number } | undefined;
    let mpCost = prompt.featherFallMpCost ?? 1;

    if (targetMap && fallingTok) {
      const elevatedFallingTok: MapToken = {
        ...fallingTok,
        elevationMeters: prompt.heightMeters,
      };
      for (const cand of targetMap.tokens) {
        if (cand.type !== 'character' || !cand.referenceId) continue;
        if (cand.id !== fallingTok.id && !areTokensAllied(cand, fallingTok, curr.npcs)) continue;
        if (getToken3DDistance(cand, elevatedFallingTok, sqM).meters3D > 18.05) continue;
        const ch = curr.characters.find((c) => c.id === cand.referenceId);
        if (!ch || ch.hp <= 0) continue;
        if (isTokenIncapacitated(cand, ch, curr.compendium.conditions)) continue;
        const candCb = curr.combat.active
          ? curr.combat.combatants.find((cb) => cb.tokenId === cand.id)
          : undefined;
        if (candCb && candCb.reactionAvailable === false) continue;
        const ffAb =
          ch.knownAbilityIds
            .map((id) => curr.compendium.abilities.find((a) => a.id === id))
            .find((ab) => ab && /queda suave|feather fall/i.test(ab.name)) ||
          ch.customAbilities.find((ab) => /queda suave|feather fall/i.test(ab.name));
        if (ch.id === casterId && ffAb && checkCharacterResource(ch, ffAb.costMp ?? 1, ffAb.costResourceId, curr).ok && checkAbilityUsesRemaining(ch, ffAb).ok) {
          casterChar = ch;
          ability = ffAb;
          casterTokId = cand.id;
          mpCost = Math.max(0, ffAb.costMp ?? 1);
          break;
        }
      }
    }

    if (!casterChar) {
      showTacticalAlert('Nenhum aliado consciente com Reação e PM disponíveis para Queda Suave.');
      return;
    }

    if (!await claimFall(prompt.id, casterId)) return;
    updateCampaign((prev) => ({
      ...prev,
      characters: prev.characters.map((c) =>
        c.id === casterChar!.id ? { ...c, ...deductCharacterResource(c, mpCost, ability?.costResourceId, prev.compendium.customResources), abilityUsesRemaining: decrementAbilityUse(c, ability) } : c
      ),
      combat: prev.combat.active
        ? {
            ...prev.combat,
            combatants: prev.combat.combatants.map((cb) =>
              cb.tokenId === casterTokId ||
              (casterChar && cb.type === 'character' && cb.referenceId === casterChar.id)
                ? { ...cb, reactionAvailable: false }
                : cb
            ),
          }
        : prev.combat,
    }));

    soundEngine.playSfxPreset('magic');
    pushCombatLog({
      category: 'spell',
      actorName: casterChar?.name || prompt.name,
      actorKind: 'hero',
      actorColor: casterChar?.playerColor || prompt.color,
      summary: `usou Reação: Queda Suave! ${prompt.name} pousou suavemente de ${prompt.heightMeters}m sem dano.`,
    });
    emitFallDamagePrompt(null, prompt.id);
  }, [campaignRef, emitFallDamagePrompt, fallDamagePromptRef, pushCombatLog, showTacticalAlert, updateCampaign]);

  const dismissFallDamagePrompt = useCallback(() => {
    emitFallDamagePrompt(null);
  }, [emitFallDamagePrompt]);

  // Watch for elevated tokens losing flight or dropping to 0 HP.
  useEffect(() => {
    const canHostCheck = role === 'gm' || !isConnected;
    const prevMap = prevFlyingTokensRef.current;
    const nextSnapshot: FlyingTokenSnapshot = new Map();

    for (const m of campaign.maps) {
      for (const tok of m.tokens) {
        const linkedChar =
          tok.type === 'character' && tok.referenceId
            ? campaign.characters.find((c) => c.id === tok.referenceId)
            : undefined;
        const condIds = linkedChar ? linkedChar.activeConditionIds : tok.activeConditionIds || [];
        const isFlying = hasFlight(condIds, campaign.compendium.conditions);
        const elevation = tok.elevationMeters || 0;
        const hp = linkedChar ? linkedChar.hp : tok.hp;

        const prevEntry = prevMap.get(tok.id);
        if (canHostCheck && prevEntry && elevation > 0) {
          const lostFlight = prevEntry.flying && !isFlying;
          const droppedToZero = prevEntry.hp > 0 && hp <= 0;
          if (lostFlight || droppedToZero) {
            const reason = droppedToZero ? 'Caiu a 0 PV no ar!' : 'Perdeu a condição Voando no ar!';
            window.setTimeout(() => {
              triggerFallDamageCheck(tok.id, m.id, reason);
            }, 60);
          }
        }
        nextSnapshot.set(tok.id, { mapId: m.id, flying: isFlying, elevation, hp });
      }
    }
    prevFlyingTokensRef.current = nextSnapshot;
  }, [campaign.characters, campaign.compendium.conditions, campaign.maps, fallDamagePromptRef,
    isConnected, prevFlyingTokensRef, role, triggerFallDamageCheck]);

  return {
    setTokenElevation,
    triggerFallDamageCheck,
    rollFallDamageNow,
    useFeatherFallReaction,
    dismissFallDamagePrompt,
  };
}
