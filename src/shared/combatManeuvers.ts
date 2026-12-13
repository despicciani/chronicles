import {computeDarknessLitCells} from './mapLighting';
import { getConditionVisualTransform, areTokensAllied, consumeCombatantEconomy, evaluateLineOfSightAndCover, getToken3DDistance, validateTeleportDestination } from './rulesEngine';
import type { CampaignState, ConditionDef, MapToken, TacticalMap } from './types';

export const jumpRangeMeters = 3;

export function helpRecipients(c:CampaignState,map:TacticalMap,helper:MapToken,gm:boolean){
  const meters=c.settings.gridSquareMeters||1.5;
  const viewer=helper.type==='character'?helper.referenceId:helper.controlledByCharacterId;
  const fog=!gm&&map.fogEnabled?new Set(map.revealedCells||[]):null;
  const lit=!gm&&map.darknessEnabled?computeDarknessLitCells(map,meters,c,'player',viewer):null;
  const size=(t:MapToken)=>{
    const h=t.type==='character'?c.characters.find(ch=>ch.id===t.referenceId):undefined;
    return getConditionVisualTransform(h?.activeConditionIds||t.activeConditionIds,c).size??t.size??1;
  };
  const from={...helper,size:size(helper)};
  return map.tokens.flatMap(token=>{
    if(token.id===helper.id||!areTokensAllied(helper,token,c.npcs))return [];
    if(!gm&&token.isHidden&&(!viewer||!token.visibleToCharacterIds?.includes(viewer)))return [];
    const hero=token.type==='character'?c.characters.find(ch=>ch.id===token.referenceId):undefined;
    if((hero?.hp??token.hp)<=0||hero&&helper.type==='character'&&hero.id===helper.referenceId)return [];
    const to={...token,size:size(token)};
    if(!gm&&!(viewer&&token.controlledByCharacterId===viewer)&&![fog,lit].every(cells=>{
      if(!cells)return true;
      for(let x=0;x<to.size;x++)for(let y=0;y<to.size;y++){
        if(cells.has((Math.floor(to.x)+x)+','+(Math.floor(to.y)+y)))return true;
      }
      return false;
    }))return [];
    const distance=getToken3DDistance(from,to,meters);
    if(distance.squares3D>1||evaluateLineOfSightAndCover(map,from,to,false).blockedByWall)return [];
    return [{token,distance:distance.meters3D,hero}];
  }).sort((a,b)=>a.distance-b.distance);
}

export function findHelpRecipient(c:CampaignState,map:TacticalMap,helper:MapToken,gm:boolean){
  return helpRecipients(c,map,helper,gm)[0]?.token;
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
