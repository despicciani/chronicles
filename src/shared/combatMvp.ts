import type { CombatMvpSummary, CombatState } from './types';

export type CombatStats = Record<string, CombatMvpSummary['participants'][number]>;

export function buildCombatMvpSummary(combat: CombatState, stats: CombatStats): CombatMvpSummary {
  const rounds = Math.max(1, combat.round || 1);
  const enemiesDefeated = combat.combatants.filter(
    (cb) => cb.type === 'monster' && cb.hp <= 0
  ).length;

  const participants = Object.values(stats).sort(
    (a, b) => b.damage - a.damage || b.healing - a.healing
  );
  const totalDamageDealt = participants.reduce((acc, p) => acc + p.damage, 0);
  const totalHealingDone = participants.reduce((acc, p) => acc + p.healing, 0);

  const topDmgEntry = [...participants].sort((a, b) => b.damage - a.damage)[0];
  const topHealEntry = [...participants].sort((a, b) => b.healing - a.healing)[0];
  const topCritEntry = [...participants].sort((a, b) => b.crits - a.crits)[0];

  return {
    id: `mvp-${Date.now()}`,
    rounds,
    totalDamageDealt,
    totalHealingDone,
    enemiesDefeated,
    topDamageDealer:
      topDmgEntry && topDmgEntry.damage > 0
        ? { name: topDmgEntry.name, color: topDmgEntry.color, value: topDmgEntry.damage }
        : undefined,
    topHealer:
      topHealEntry && topHealEntry.healing > 0
        ? { name: topHealEntry.name, color: topHealEntry.color, value: topHealEntry.healing }
        : undefined,
    topCrits:
      topCritEntry && topCritEntry.crits > 0
        ? { name: topCritEntry.name, color: topCritEntry.color, value: topCritEntry.crits }
        : undefined,
    participants,
  };
}
