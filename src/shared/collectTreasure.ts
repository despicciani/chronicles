import { getGridSpanDistance } from './rulesEngine';
import type { CampaignState } from './types';

export function collectTreasure(prev: CampaignState, mapId: string, markerId: string, heroId: string, gm: boolean): CampaignState {
  const activeMap = prev.maps.find(m => m.id === mapId);
  const marker = activeMap?.gmMarkers?.find(m => m.id === markerId);
  const char = prev.characters.find(h => h.id === heroId);
  if (!activeMap || !marker || !char || char.hp <= 0 || (!gm && !marker.revealed && !marker.visibleToCharacterIds?.includes(heroId))) return prev;
  const token = activeMap.tokens.find(t => t.type === 'character' && t.referenceId === heroId);
  if (!gm && (!token || getGridSpanDistance(token.x, token.y, token.size, marker.x, marker.y, 1, prev.settings.gridSquareMeters || 1.5).squares > 1)) return prev;
  const lootGold = Math.max(0, marker.lootGold || 0);
  const lootItems = marker.lootItems || [];
  if (!lootGold && !lootItems.some(i => i.quantity > 0)) return prev;
  return {
    ...prev,
    lootRevision: (prev.lootRevision || 0) + 1,
    characters: prev.characters.map((c) => {
      if (c.id !== char.id) return c;
      const nextInventory = [...c.inventory];
      for (const loot of lootItems) {
        if (loot.quantity <= 0) continue;
        const existingIdx = nextInventory.findIndex((inv) => inv.itemId === loot.itemId);
        if (existingIdx >= 0) {
          nextInventory[existingIdx] = {
            ...nextInventory[existingIdx],
            quantity: nextInventory[existingIdx].quantity + loot.quantity,
          };
        } else {
          nextInventory.push({
            id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            itemId: loot.itemId,
            quantity: loot.quantity,
            equipped: false,
          });
        }
      }
      return {
        ...c,
        gold: (c.gold || 0) + lootGold,
        inventory: nextInventory,
      };
    }),
    maps: prev.maps.map((m) =>
      m.id !== activeMap.id
        ? m
        : {
            ...m,
            gmMarkers: (m.gmMarkers || []).filter((gm) => gm.id !== markerId),
          }
    ),
  };
}
