import type { Character, SavedHeroEntry } from '../shared/types';

const LOCAL_HERO_VAULT_KEY = 'chronicle_hero_vault_v1';

export function readLocalHeroVault(): SavedHeroEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_HERO_VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalHeroVault(list: SavedHeroEntry[]): void {
  try {
    localStorage.setItem(LOCAL_HERO_VAULT_KEY, JSON.stringify(list));
  } catch {
    // ignore quota limits
  }
}

export function mergeSavedHeroLists(...lists: SavedHeroEntry[][]): SavedHeroEntry[] {
  const byId = new Map<string, SavedHeroEntry>();
  for (const list of lists) {
    for (const entry of list || []) {
      if (!entry?.id || !entry?.character?.name) continue;
      const existing = byId.get(entry.id);
      if (
        !existing ||
        new Date(entry.updatedAt || 0).getTime() >= new Date(existing.updatedAt || 0).getTime()
      ) {
        byId.set(entry.id, entry);
      }
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
  );
}

export function triggerHeroJsonDownload(char: Character): void {
  const blob = new Blob([JSON.stringify(char, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${char.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'heroi'}.hero.json`;
  a.click();
  URL.revokeObjectURL(url);
}
