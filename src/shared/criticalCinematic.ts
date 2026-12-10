import type { BlackFlashCinematicEvent, RollLogEntry } from './types';

export function criticalCinematic(roll: RollLogEntry, mapId: string): BlackFlashCinematicEvent | undefined {
  if (roll.criticalShownByDuel) return;
  const natural20 = roll.d20Natural === 20 || roll.hasNatural20InPool;
  if (!roll.isCrit && !natural20) return;
  const badgeLabel = natural20 ? '20 NATURAL'
    : /cr[íi]tico autom[áa]tico/i.test(roll.details || '') ? 'CRÍTICO AUTOMÁTICO'
    : roll.d20Natural !== undefined ? `CRÍTICO • D20 (${roll.d20Natural})` : 'ACERTO CRÍTICO';
  return { id: `bf-${roll.id}`, attackerName: roll.rollerName, attackerColor: roll.rollerColor,
    targetName: roll.targetName, targetTokenId: roll.targetTokenId, damageTotal: roll.damageTotal,
    mapId, badgeLabel, createdAt: Date.now() };
}
