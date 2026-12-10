import type { AbilityDef, MonsterAttack, NpcEntry } from './types';

export function creatureAbility(attack: MonsterAttack, abilities: AbilityDef[]) {
  const name = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  return abilities.find(a => a.id === attack.sourceAbilityId) ||
    abilities.find(a => name(a.name) === name(attack.name));
}

export function npcSkillManaCost(ability?: AbilityDef) {
  return !ability?.costResourceId || ability.costResourceId === 'mp' ? Math.max(0, ability?.costMp ?? 0) : 0;
}

export function npcManaError(npc: NpcEntry | undefined, cost: number) {
  if (cost <= 0) return;
  if (!npc) return 'Ficha do NPC indisponível.';
  const { current } = npcMana(npc);
  if (current < cost) return `Mana insuficiente para ${npc.name} (${current}/${cost} PM).`;
}

export function npcMana(npc: NpcEntry) {
  const max = Math.max(0, npc.maxMp ?? 10);
  return { max, current: Math.max(0, Math.min(max, npc.mp ?? max)) };
}
