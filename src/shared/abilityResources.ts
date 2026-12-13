import { getCharacterCustomResourceState } from './rulesEngine';
import type { CampaignState, Character } from './types';

export function getAbilityUsesRemaining(
  char: Character,
  ability: { id: string; maxUsesPerRest?: number } | undefined
): number | null {
  if (!ability?.maxUsesPerRest || ability.maxUsesPerRest <= 0) return null;
  const current = char.abilityUsesRemaining?.[ability.id];
  return typeof current === 'number' ? Math.max(0, current) : ability.maxUsesPerRest;
}

export function checkAbilityUsesRemaining(
  char: Character,
  ability: { id: string; name: string; maxUsesPerRest?: number; restType?: 'curto' | 'longo' } | undefined
): { ok: true } | { ok: false; error: string } {
  const rem = getAbilityUsesRemaining(char, ability);
  if (rem === null) return { ok: true };
  if (rem <= 0) {
    const restLabel = ability?.restType === 'curto' ? 'Descanso Curto' : 'Descanso Longo';
    return {
      ok: false,
      error: `"${ability?.name}" sem usos restantes (0/${ability?.maxUsesPerRest})! Recarregue com um ${restLabel}.`,
    };
  }
  return { ok: true };
}

export function decrementAbilityUse(
  c: Character,
  ability: { id: string; maxUsesPerRest?: number } | undefined
): Record<string, number> {
  if (!ability?.maxUsesPerRest || ability.maxUsesPerRest <= 0) {
    return c.abilityUsesRemaining || {};
  }
  const current = getAbilityUsesRemaining(c, ability) ?? ability.maxUsesPerRest;
  return {
    ...(c.abilityUsesRemaining || {}),
    [ability.id]: Math.max(0, current - 1),
  };
}

export function deductChargedInventoryItem(
  c: Character,
  inventoryEntryId: string | undefined,
  compendiumItems: CampaignState['compendium']['items']
): Character['inventory'] {
  if (!inventoryEntryId) return c.inventory;
  const inv = c.inventory.find((x) => x.id === inventoryEntryId);
  if (!inv) return c.inventory;
  const itemDef = compendiumItems.find((i) => i.id === inv.itemId);
  const maxChg = Math.max(0, Math.floor(itemDef?.maxCharges ?? 0));
  if (!itemDef || maxChg <= 0) return c.inventory;
  const curChg = typeof inv.chargesRemaining === 'number' ? inv.chargesRemaining : maxChg;
  const nextChg = Math.max(0, curChg - 1);
  const isConsumable = itemDef.rechargeType === 'consumable';
  return c.inventory
    .map((entry) => {
      if (entry.id !== inventoryEntryId) return entry;
      if (isConsumable && nextChg <= 0) {
        const nextQty = (entry.quantity ?? 1) - 1;
        if (nextQty <= 0) return null;
        return { ...entry, quantity: nextQty, chargesRemaining: maxChg };
      }
      return { ...entry, chargesRemaining: nextChg };
    })
    .filter(Boolean) as Character['inventory'];
}

export function checkCharacterResource(
  char: Character,
  costMp: number | undefined,
  costResourceId: string | undefined,
  campaign: CampaignState
): { ok: true } | { ok: false; error: string } {
  if (!costMp || costMp <= 0) return { ok: true };
  const resId = costResourceId || 'mp';
  if (resId === 'hp') {
    if (char.hp <= costMp) {
      return { ok: false, error: `Vida (PV) insuficiente para conjurar (${char.hp}/${costMp} PV).` };
    }
    return { ok: true };
  }
  if (resId === 'mp') {
    if (char.mp < costMp) {
      return {
        ok: false,
        error: `${campaign.settings.resourceName} insuficiente (${char.mp}/${costMp} ${campaign.settings.resourceShort}).`,
      };
    }
    return { ok: true };
  }
  const resDef = (campaign.compendium.customResources || []).find((r) => r.id === resId);
  if (!resDef) return { ok: false, error: 'O recurso desta habilidade foi excluído. Peça ao mestre para ajustar o custo.' };
  const st = getCharacterCustomResourceState(char, resDef);
  if (st.current < costMp) {
    return {
      ok: false,
      error: `${resDef.name} insuficiente (${st.current}/${costMp} ${resDef.shortName}).`,
    };
  }
  return { ok: true };
}

export function deductCharacterResource(
  c: Character,
  costMp: number | undefined,
  costResourceId: string | undefined,
  customResources: CampaignState['compendium']['customResources']
): Pick<Character, 'hp' | 'mp' | 'customResourceValues'> {
  let nextHp = c.hp;
  let nextMp = c.mp;
  let nextCustomRes = c.customResourceValues;
  if (costMp && costMp > 0) {
    const resId = costResourceId || 'mp';
    if (resId === 'hp') {
      nextHp = Math.max(1, c.hp - costMp);
    } else if (resId === 'mp') {
      nextMp = Math.max(0, c.mp - costMp);
    } else {
      const resDef = (customResources || []).find((r) => r.id === resId);
      if (resDef) {
        const st = getCharacterCustomResourceState(c, resDef);
        nextCustomRes = {
          ...(c.customResourceValues || {}),
          [resDef.id]: {
            ...(c.customResourceValues?.[resDef.id] || {}),
            current: Math.max(0, st.current - costMp),
          },
        };
      }
    }
  }
  return { hp: nextHp, mp: nextMp, customResourceValues: nextCustomRes };
}
