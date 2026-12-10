import type { CampaignState } from '../shared/types';

export function resolveConditionAuraKind(
  condIds: string[],
  campaign: CampaignState
): { kind: Exclude<import('../shared/types').ConditionAuraVfx, 'auto' | 'none'>; color: string } | null {
  for (const cid of condIds) {
    const cond = campaign.compendium.conditions.find((c) => c.id === cid);
    if (!cond) continue;
    if (cond.auraVfx === 'none') continue;
    if (cond.auraVfx && cond.auraVfx !== 'auto') {
      return { kind: cond.auraVfx, color: cond.color || '#f59e0b' };
    }
    const low = cond.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (/demon|furia|sangr|infernal|berserk/.test(low)) return { kind: 'blood', color: '#e11d48' };
    if (/chama|queim|fogo|incendi/.test(low)) return { kind: 'fire', color: '#f97316' };
    if (/abencoad|sagrad|velocid|inspirad|escudo|protegid|heroism/.test(low)) {
      return { kind: 'holy', color: '#facc15' };
    }
    if (/venen|envenen|acid|toxi/.test(low)) return { kind: 'poison', color: '#84cc16' };
    if (/congel|gelo|paralis|petrif|imobil/.test(low)) return { kind: 'frost', color: '#38bdf8' };
    if (/atordoad|eletr|choq/.test(low)) return { kind: 'lightning', color: '#60a5fa' };
    if (/invisiv|amaldic|assust|cego|sombra|trevas|medo/.test(low)) {
      return { kind: 'shadow', color: '#a855f7' };
    }
    if (/arcano|magic|concentr/.test(low)) return { kind: 'arcane', color: '#c084fc' };
  }
  return null;
}
