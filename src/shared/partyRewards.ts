import { computeLevelForXp, getAttributePointsGainedAtLevel } from './rulesEngine';
import type { CampaignState, Character, CombatLogEntry } from './types';

export function eligibleForPartyReward(hero: Character) {
  return !hero.deathSaves?.dead && (hero.deathSaves?.failures ?? 0) < 3;
}

export function availableAttributePoints(hero: Character, campaign: CampaignState) {
  if (typeof hero.unspentAttributePoints === 'number') return Math.max(0, hero.unspentAttributePoints);
  const spent = campaign.compendium.attributes.reduce((sum, a) => sum + (hero.attributes[a.id] ?? 10) - 10, 0);
  return Math.max(0, (campaign.settings.attributePointBudget ?? 15) - spent);
}

/** Points already invested before a level reduction are credited against future grants. */
export function levelAttributeBalance(hero: Character, campaign: CampaignState, change: number) {
  const balance = availableAttributePoints(hero, campaign) - (hero.prepaidAttributePoints || 0) + change;
  return { unspentAttributePoints: Math.max(0, balance), prepaidAttributePoints: Math.max(0, -balance) };
}

export function applyXp(state: CampaignState, ids: Set<string>, amount: number) {
  const logs: CombatLogEntry[] = [];
  const leveled: string[] = [];
  const timestamp = new Date().toISOString();
  const characters = state.characters.map(hero => {
    if (!ids.has(hero.id) || !amount) return hero;
    const xp = Math.max(0, (hero.xp ?? 0) + amount);
    const level = Math.max(hero.level, computeLevelForXp(xp, state.settings.xpThresholds));
    const actor = { timestamp, actorName: hero.name, actorKind: 'hero' as const, actorColor: hero.playerColor || hero.tokenColor };
    logs.push({ ...actor, id: 'clog-xp-' + timestamp + hero.id, category: 'xp',
      summary: `recebeu ${amount > 0 ? '+' : ''}${amount} XP (Total: ${xp} XP)` });
    if (level === hero.level) return { ...hero, xp };
    let gained = 0;
    for (let lv = hero.level + 1; lv <= level; lv++) gained += getAttributePointsGainedAtLevel(lv, state.settings);
    const balance = levelAttributeBalance(hero, state, gained);
    gained = Math.max(0, balance.unspentAttributePoints - availableAttributePoints(hero, state));
    leveled.push(`${hero.name} → Nv ${level}`);
    logs.push({ ...actor, id: 'clog-lv-' + timestamp + hero.id, category: 'levelup',
      summary: `subiu automaticamente para o Nível ${level}!${gained ? ' (+' + gained + ' pts atributo)' : ''}` });
    return { ...hero, xp, level, ...balance };
  });
  return { state: { ...state, characters, combatLog: [...(state.combatLog || []), ...logs].slice(-120) }, leveled };
}

export function completeQuest(state: CampaignState, id: string) {
  const quest = state.questLog?.find(q => q.id === id);
  if (!quest || (quest.status === 'completed' && quest.rewardsDelivered)) return state;
  const recipients = new Set(state.characters.filter(eligibleForPartyReward).map(c => c.id));
  const xp = quest.rewardsDelivered ? 0 : Math.max(0, Math.round(quest.rewardXp || 0));
  const gold = quest.rewardsDelivered ? 0 : Math.max(0, quest.rewardGold || 0);
  const next = xp ? applyXp(state, recipients, xp).state : state;
  if (!recipients.size && quest.status === 'completed') return state;
  const log: CombatLogEntry = {id: 'quest-' + id + '-' + Date.now(), timestamp: new Date().toISOString(), category:'xp', actorName:'Crônica', actorKind:'system',
    summary: recipients.size || (!xp && !gold) ? 'Missão concluída: ' + quest.title + (xp || gold ? ' (+' + xp + ' XP • +' + gold + ' PO por herói)' : '') : 'Missão concluída: ' + quest.title + ' · recompensa pendente.'};
  return { ...next, combatLog:[...(next.combatLog || []),log].slice(-120), characters: gold ? next.characters.map(c => recipients.has(c.id) ? { ...c, gold: (c.gold || 0) + gold } : c) : next.characters,
    questLog: (state.questLog || []).map(q => q.id === id ? { ...q, status: 'completed' as const, rewardsDelivered: Boolean(quest.rewardsDelivered || (!xp && !gold) || recipients.size),
      objectives: q.objectives.map(o => ({ ...o, completed: true })) } : q) };
}
