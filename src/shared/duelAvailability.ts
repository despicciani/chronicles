import type { CampaignState, CombatDuelState } from './types';
import { checkCharacterResource, checkAbilityUsesRemaining } from './abilityResources';
import { itemCharges, getToken3DDistance, evaluateLineOfSightAndCover, parseAttackRangeSquares, getCombatantActionsRemaining, getCombatantBonusActionsRemaining, isTokenIncapacitated } from './rulesEngine';
import {rangedAttack} from './attackRange';
import { npcManaError } from './npcMana';
import { combatOnMap } from './mapCombat';
import { weaponAccess } from './weaponRules';

export function duelParticipantsChanged(c: CampaignState, d: CombatDuelState): boolean {
  const map = c.maps.find(m => m.id === (d.cost?.mapId ?? c.activeMapId));
  const target = map?.tokens.find(t => t.id === d.defenderTokenId);
  const attacker = map?.tokens.find(t => t.id === d.attackerTokenId);
  const expected = d.participants;
  if (!target || (d.attackerTokenId && !attacker)) return true;
  if (!expected) return Boolean(d.defenderCharacterId && target.referenceId !== d.defenderCharacterId);
  if (target.type !== expected.defender.type || target.referenceId !== expected.defender.referenceId) return true;
  return Boolean(expected.attacker && (attacker?.type !== expected.attacker.type ||
    attacker.referenceId !== expected.attacker.referenceId));
}

export function duelUnavailable(c: CampaignState, d: CombatDuelState): string | undefined {
  if (duelParticipantsChanged(c,d)) return 'O alvo ou atacante saiu do mapa ou foi substituído.';
  if (d.deferredCostCommitted) return;
  if(d.phase==='ready-attack' && !(d.rawAttackFormula||d.attackFormula)?.trim())return 'Ataque sem fórmula de acerto. Revise a habilidade.';
  const combat=combatOnMap(c,d.cost?.mapId);
  const turn = combat.active ? combat.round + '/' + combat.combatants[combat.currentTurnIndex]?.id : 'idle';
  if (d.cost?.openedTurn && turn !== d.cost.openedTurn) return 'O turno mudou. Selecione o ataque novamente.';
  const map = c.maps.find(m => m.id === (d.cost?.mapId || c.activeMapId));
  const token = map?.tokens.find(t => t.id === d.attackerTokenId);
  if (!map?.tokens.some(t => t.id === d.defenderTokenId) || (d.attackerTokenId && !token)) return 'O alvo ou atacante saiu do mapa.';
  const target = map.tokens.find(t => t.id === d.defenderTokenId);
  if (token && target && token.id !== target.id) {
    const scale = c.settings.gridSquareMeters || 1.5;
    if (d.actionCost !== 'Reação' && getToken3DDistance(token,target,scale).squares3D > parseAttackRangeSquares(d.range,d.actionTitle,scale)) return 'O alvo saiu do alcance.';
    const ranged=d.rangedStrike??rangedAttack(d.range,d.actionTitle,getToken3DDistance(token,target,scale).squares3D,!!d.opportunityId);
    if (evaluateLineOfSightAndCover(map,token,target,ranged).blockedByWall) return 'A linha de visão está bloqueada.';
  }
  const hero = c.characters.find(h => h.id === d.attackerCharacterId);
  if (token && isTokenIncapacitated(token, hero, c.compendium.conditions)) return 'Atacante incapacitado.';
  if (token?.type === 'npc' && !d.npcManaPaid) {
    const error = npcManaError(c.npcs.find(n => n.id === token.referenceId), d.costMp ?? 0);
    if (error) return error;
  }
  if (hero) {
    const res = checkCharacterResource(hero, d.costMp, d.costResourceId, c);
    if (!res.ok) return res.error;
    if (d.chargedInventoryEntryId) {
      const item = hero.inventory.find(i => i.id === d.chargedInventoryEntryId);
      const def=item&&c.compendium.items.find(i=>i.id===item.itemId);
      if (!item || item.quantity<=0 || !def?.grantedAbilityId || (d.cost?.abilityId&&def.grantedAbilityId!==d.cost.abilityId))
        return 'A técnica do item mudou ou saiu da mochila.';
      const charge=itemCharges(def,item);
      if(charge.maxCharges>0&&charge.chargesRemaining<=0)return 'Item sem cargas disponíveis.';
    }
    const ability = c.compendium.abilities.find(a => a.id === d.cost?.abilityId);
    if ((d.cost?.abilityId && !ability) ||
        (d.cost?.personalAbilityId && !hero.customAbilities.some(a=>a.id===d.cost?.personalAbilityId)))
      return 'A habilidade foi removida. Selecione outra técnica.';
    const uses = checkAbilityUsesRemaining(hero, ability);
    if (!uses.ok) return uses.error;
    if (d.weaponItemId && weaponAccess(hero, d.weaponItemId, c.compendium).blocked) return 'Arma indisponível.';
  }
  const cb = combat.active && combat.combatants.find(b => b.id === d.cost?.combatantId || b.tokenId === d.attackerTokenId);
  if (combat.active && d.cost?.combatantId && !cb) return 'O atacante saiu da iniciativa.';
  if (!cb || d.isLegendaryAction) return;
  if (d.isReadyReactionTrigger || d.actionCost === 'Reação') return cb.reactionAvailable === false ? 'Reação indisponível.' : undefined;
  if (d.actionCost === 'Padrão' && getCombatantActionsRemaining(cb) <= 0 && !(d.isWeaponAttack && cb.extraAttacksRemaining)) return 'Ação indisponível.';
  if (d.actionCost === 'Bônus' && getCombatantBonusActionsRemaining(cb) <= 0) return 'Ação bônus indisponível.';
  if (d.actionCost === 'Movimento' && (cb.remainingMoveMeters ?? cb.speedMeters ?? 0) <= 0) return 'Movimento esgotado.';
}
