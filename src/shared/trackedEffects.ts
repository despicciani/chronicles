import type { ActiveTrackedAbilityEffect, CampaignState, Character } from './types';

export function normalizeAbilityKey(name: string): string {
  return name.trim().toLowerCase();
}

/** A cast can register its targets before impact. Only detach a condition that was actually lost. */
export function reconcileConcentration(state: CampaignState, previous?: CampaignState): CampaignState {
  if (!previous || previous.id !== state.id || !state.characters.some(c => c.activeTrackedEffects?.some(e => e.isConcentration && e.conditionId))) return state;
  const tokens = new Map(state.maps.flatMap(m => m.tokens).map(t => [t.id, t]));
  const oldTokens = new Map(previous.maps.flatMap(m => m.tokens).map(t => [t.id, t]));
  const heroes = new Map(state.characters.map(c => [c.id, c]));
  const oldHeroes = new Map(previous.characters.map(c => [c.id, c]));
  const ended = new Map<string, string>();
  const characters = state.characters.map(c => {
    if (!c.activeTrackedEffects?.length) return c;
    let changed = false;
    const effects = c.activeTrackedEffects.flatMap(effect => {
      const cond = effect.conditionId;
      if (!effect.isConcentration || !cond) return [effect];
      const lostHero = (id: string) => oldHeroes.get(id)?.activeConditionIds.includes(cond) && !heroes.get(id)?.activeConditionIds.includes(cond);
      const targetCharacterIds = effect.targetCharacterIds.filter(id => !lostHero(id));
      const targetTokenIds = effect.targetTokenIds.filter(id => {
        const token = tokens.get(id) ?? oldTokens.get(id);
        if (token?.type === 'character' && token.referenceId && heroes.has(token.referenceId)) return !lostHero(token.referenceId);
        return !oldTokens.get(id)?.activeConditionIds?.includes(cond) || tokens.get(id)?.activeConditionIds?.includes(cond);
      });
      if (targetTokenIds.length === effect.targetTokenIds.length && targetCharacterIds.length === effect.targetCharacterIds.length) return [effect];
      changed = true;
      if (!targetTokenIds.length && !targetCharacterIds.length) {
        if (c.concentratingSpell && normalizeAbilityKey(c.concentratingSpell) === effect.abilityKey) ended.set(c.id, effect.abilityKey);
        return [];
      }
      const names = [...targetTokenIds.map(id => tokens.get(id)?.name), ...targetCharacterIds.map(id => heroes.get(id)?.name)];
      return [{ ...effect, targetCharacterIds, targetTokenIds, targetNames: [...new Set(names.filter((name): name is string => Boolean(name)))] }];
    });
    return changed ? { ...c, activeTrackedEffects: effects, ...(ended.has(c.id) ? { concentratingSpell: null } : {}) } : c;
  });
  const syncCombat = (combat: CampaignState['combat']) => ({ ...combat, combatants: combat.combatants.map(cb =>
    cb.type === 'character' && cb.referenceId && cb.concentratingSpell && ended.get(cb.referenceId) === normalizeAbilityKey(cb.concentratingSpell)
      ? { ...cb, concentratingSpell: null } : cb) });
  return { ...state, characters, ...(ended.size ? { combat: syncCombat(state.combat),
    pausedMapCombats: state.pausedMapCombats && Object.fromEntries(Object.entries(state.pausedMapCombats).map(([id, combat]) => [id, syncCombat(combat)])) } : {}) };
}

export function removeTrackedEffectsFromState(
  prev: CampaignState,
  casterCharId: string,
  effectsToRemove: ActiveTrackedAbilityEffect[]
): CampaignState {
  if (effectsToRemove.length === 0) return prev;
  const removeKeys = new Set(effectsToRemove.map((e) => e.abilityKey));

  const condRemovalsByChar = new Map<string, Set<string>>();
  const condRemovalsByToken = new Map<string, Set<string>>();
  effectsToRemove.forEach((eff) => {
    if (!eff.conditionId) return;
    eff.targetCharacterIds.forEach((cid) => {
      if (!condRemovalsByChar.has(cid)) condRemovalsByChar.set(cid, new Set());
      condRemovalsByChar.get(cid)!.add(eff.conditionId!);
    });
    eff.targetTokenIds.forEach((tid) => {
      if (!condRemovalsByToken.has(tid)) condRemovalsByToken.set(tid, new Set());
      condRemovalsByToken.get(tid)!.add(eff.conditionId!);
    });
  });

  // A shared condition lasts until the last effect sustaining it on that target ends.
  const tokens = prev.maps.flatMap(map => map.tokens);
  for (const caster of prev.characters) {
    for (const effect of caster.activeTrackedEffects || []) {
      if (!effect.conditionId || (caster.id === casterCharId && removeKeys.has(effect.abilityKey))) continue;
      const heroIds = new Set(effect.targetCharacterIds);
      const tokenIds = new Set(effect.targetTokenIds);
      for (const token of tokens) {
        if (token.type === 'character' && token.referenceId && tokenIds.has(token.id)) heroIds.add(token.referenceId);
      }
      for (const id of heroIds) condRemovalsByChar.get(id)?.delete(effect.conditionId);
      for (const token of tokens) {
        if (tokenIds.has(token.id) || (token.type === 'character' && token.referenceId && heroIds.has(token.referenceId))) {
          condRemovalsByToken.get(token.id)?.delete(effect.conditionId);
        }
      }
    }
  }
  return {
    ...prev,
    characters: prev.characters.map((c) => {
      let next = c;
      const toRem = condRemovalsByChar.get(c.id);
      if (toRem && toRem.size > 0) {
        next = {
          ...next,
          activeConditionIds: next.activeConditionIds.filter((id) => !toRem.has(id)),
        };
      }
      if (c.id === casterCharId && c.activeTrackedEffects?.length) {
        next = {
          ...next,
          activeTrackedEffects: c.activeTrackedEffects.filter(
            (e) => !removeKeys.has(e.abilityKey)
          ),
        };
      }
      return next;
    }),
    maps: prev.maps.map((m) => {
      let changed = false;
      const nextTokens = m.tokens.map((t) => {
        const toRem = condRemovalsByToken.get(t.id);
        if (!toRem || toRem.size === 0) return t;
        changed = true;
        return {
          ...t,
          activeConditionIds: (t.activeConditionIds || []).filter((id) => !toRem.has(id)),
        };
      });
      return changed ? { ...m, tokens: nextTokens } : m;
    }),
    combat: prev.combat.active
      ? {
          ...prev.combat,
          combatants: prev.combat.combatants.map((cb) => {
            const toRemTok = cb.tokenId ? condRemovalsByToken.get(cb.tokenId) : undefined;
            const toRemChar = cb.referenceId ? condRemovalsByChar.get(cb.referenceId) : undefined;
            if ((!toRemTok || toRemTok.size === 0) && (!toRemChar || toRemChar.size === 0)) {
              return cb;
            }
            return {
              ...cb,
              effects: cb.effects.filter(
                (ef) =>
                  !(
                    ef.conditionId &&
                    ((toRemTok && toRemTok.has(ef.conditionId)) ||
                      (toRemChar && toRemChar.has(ef.conditionId)))
                  )
              ),
            };
          }),
        }
      : prev.combat,
  };
}

export function upsertTrackedEffectOnCharacter(
  c: Character,
  entry: ActiveTrackedAbilityEffect
): Character {
  const existing = c.activeTrackedEffects || [];
  const filtered = existing.filter((e) => e.abilityKey !== entry.abilityKey);
  return {
    ...c,
    activeTrackedEffects: [...filtered, entry],
  };
}
