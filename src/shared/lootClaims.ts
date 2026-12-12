import type { CampaignState, CombatLogEntry } from './types';

export type LootClaim = { chestId: string; kind: 'item' | 'split' | 'gold'; itemId?: string };

export function claimLoot(state: CampaignState, claim: LootClaim, heroId?: string): CampaignState {
  const chest = state.activeLootChest;
  if (!chest?.open || chest.id !== claim.chestId) return state;
  const hero = state.characters.find(c => c.id === heroId);
  let characters = state.characters;
  let updated = { ...chest };
  let summary: string;
  if (claim.kind === 'item') {
    const entry = chest.items.find(i => i.id === claim.itemId);
    if (!hero || !entry || entry.claimedBy || !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0) return state;
    const definition = state.compendium.items.find(i => i.id === entry.itemId);
    const separateCharges = Boolean(definition?.maxCharges && definition.rechargeType !== 'consumable');
    const existing = !definition?.maxCharges && hero.inventory.find(i => i.itemId === entry.itemId && !i.equipped && !i.customNotes && i.chargesRemaining==null);
    const inventory = existing ? hero.inventory.map(i => i !== existing ? i : { ...i, quantity: i.quantity + entry.quantity })
      : [...hero.inventory, ...Array.from({length: separateCharges ? entry.quantity : 1}, (_,i) => ({
          id: 'loot-' + chest.id + '-' + entry.id + '-' + i, itemId: entry.itemId, quantity: separateCharges ? 1 : entry.quantity, equipped: false
        }))];
    characters = characters.map(c => c === hero ? { ...c, inventory } : c);
    updated.items = chest.items.map(i => i === entry ? { ...i, claimedBy: hero.name } : i);
    summary = 'pegou ' + entry.quantity + '× ' + (state.compendium.items.find(i => i.id === entry.itemId)?.name ?? 'item') + ' do ' + chest.title;
  } else {
    if (!chest.gold || chest.goldClaimedBy) return state;
    const recipients = claim.kind === 'split' ? characters.filter(c => !chest.recipientIds || chest.recipientIds.includes(c.id)) : hero ? [hero] : [];
    if (!recipients.length) return state;
    const share = Math.floor(chest.gold / recipients.length);
    characters = characters.map(c => {
      const index = recipients.indexOf(c);
      return index < 0 ? c : { ...c, gold: (c.gold || 0) + share + Number(index < chest.gold % recipients.length) };
    });
    summary = claim.kind === 'split' ? 'dividiu ' + chest.gold + ' PO entre ' + recipients.map(c => c.name).join(', ') : 'recolheu ' + chest.gold + ' PO';
    updated = { ...updated, gold: 0, goldClaimedBy: claim.kind === 'split' ? summary : hero!.name };
  }
  const log: CombatLogEntry = { id: 'loot-' + chest.id + '-' + (claim.itemId || Date.now()), timestamp: new Date().toISOString(),
    category: 'system', actorKind: hero ? 'hero' : 'system', actorName: hero?.name || 'Mestre', summary };
  return { ...state, lootRevision: (state.lootRevision || 0) + 1, characters, activeLootChest: updated, combatLog: [...(state.combatLog || []), log].slice(-120) };
}
