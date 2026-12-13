import { areTokensAllied, consumeCombatantEconomy, evaluateLineOfSightAndCover, getToken3DDistance, validateTeleportDestination } from './rulesEngine';
import type { CampaignState, ConditionDef, MapToken, TacticalMap } from './types';

export const jumpRangeMeters = 3;

export function findHelpRecipient(campaign: CampaignState, map: TacticalMap, helper: MapToken, isGm: boolean) {
  const meters = campaign.settings.gridSquareMeters || 1.5;
  let nearest: MapToken | undefined;
  let nearestDistance = Infinity;
  for (const token of map.tokens) {
    if (token.id === helper.id || (!isGm && token.isHidden) || !areTokensAllied(helper, token, campaign.npcs)) continue;
    const hero = token.type === 'character' && campaign.characters.find(c => c.id === token.referenceId);
    if (hero && helper.type === 'character' && hero.id === helper.referenceId) continue;
    if ((hero ? hero.hp : token.hp) <= 0) continue;
    const distance = getToken3DDistance(helper, token, meters).squares3D;
    if (distance > 1 || distance >= nearestDistance || evaluateLineOfSightAndCover(map, helper, token, false).blockedByWall) continue;
    nearest = token;
    nearestDistance = distance;
  }
  return nearest;
}

export function preventsOpportunity(id: string, conditions: ConditionDef[]) {
  return conditions.find(c => c.id === id)?.preventsOpportunityAttacks ?? (id === 'cond-invisivel');
}

export function leavesThreatenedReach(map: TacticalMap, mover: MapToken, enemy: MapToken, cells: {x:number; y:number}[], meters: number) {
  let previous: MapToken | undefined;
  let adjacent = false;
  for (const cell of cells) {
    const current = { ...mover, x: cell.x, y: cell.y };
    const nextAdjacent = getToken3DDistance(current, enemy, meters).squares3D <= 1;
    if (previous && adjacent && !nextAdjacent && !evaluateLineOfSightAndCover(map, previous, enemy, false).blockedByWall) return true;
    previous = current;
    adjacent = nextAdjacent;
  }
  return false;
}

export function checkJump(campaign: CampaignState, mapId: string, tokenId: string, x: number, y: number, isGm: boolean) {
  const map = campaign.maps.find(m => m.id === mapId);
  const token = map?.tokens.find(t => t.id === tokenId);
  const hero = token?.type === 'character' ? campaign.characters.find(c => c.id === token.referenceId) : undefined;
  const combat = campaign.combat;
  const actor = combat.combatants.find(c => c.tokenId === tokenId || (!c.tokenId && hero && c.referenceId === hero.id));
  if (!map || !token || !actor || !combat.active || mapId !== campaign.activeMapId) return { error: 'O salto precisa de um combatente neste mapa.' };
  if (!isGm && actor.id !== combat.combatants[combat.currentTurnIndex]?.id) return { error: 'Aguarde seu turno para saltar.' };
  if (actor.hp <= 0 || (hero?.hp ?? token.hp) <= 0 || actor.bonusActionAvailable === false) return { error: 'O combatente não pode usar a ação bônus agora.' };
  const landing = validateTeleportDestination({ jumping: true, map, casterToken: token, casterChar: hero,
    targetX: x, targetY: y, maxRangeMeters: jumpRangeMeters, sqMeters: campaign.settings.gridSquareMeters || 1.5,
    isGm, compendiumConditions: campaign.compendium.conditions });
  if (!landing.valid) return { error: landing.reason };
  return { map, token, actor, landing };
}

export function resolveJump(campaign: CampaignState, mapId: string, tokenId: string, x: number, y: number, isGm: boolean) {
  const checked = checkJump(campaign, mapId, tokenId, x, y, isGm);
  if (!checked.landing) return {error: checked.error};
  const {map, token, actor, landing} = checked;
  const combat = campaign.combat;
  return { actorKind: token.type === 'character' ? 'hero' as const : token.type === 'npc' ? 'npc' as const : 'monster' as const, distance: landing.distanceMeters, state: { ...campaign,
    maps: campaign.maps.map(m => m !== map ? m : { ...m, tokens: m.tokens.map(t => t !== token ? t : { ...t, x, y }) }),
    combat: { ...combat, combatants: combat.combatants.map(c => c !== actor ? c : consumeCombatantEconomy(c, 'Bônus')) },
  } };
}
