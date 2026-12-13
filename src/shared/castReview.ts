import type { ActionEconomyCost, CampaignState, Character, PendingAttackChoice } from './types';
import { getCastAreaTargets, resolveViewedMapId } from './rulesEngine';
import { planCost } from './turnPlan';

export type SpellSwitch = {
  id:string;
  from:string;
  to:string;
  action:ActionEconomyCost;
  cost?:number;
  resource?:string;
  target?:string;
  item?:string;
  area?:{choice:PendingAttackChoice;x:number;y:number;radius:number;angle:number};
};

export function castReview(state:CampaignState, hero:Character, role:'gm'|'player', cast:SpellSwitch) {
  const mapId=resolveViewedMapId(state,role,hero.id);
  const map=state.maps.find(m=>m.id===mapId);
  const combat=state.combat;
  const actor=combat.combatants.find(c=>c.type==='character'&&c.referenceId===hero.id);
  const tokens=map?.tokens.filter(t=>(t.type==='character'&&t.referenceId===hero.id) || t.id===cast.target);
  const area=cast.area;
  const hit=map && area && getCastAreaTargets(map,state.npcs,area.choice,area.x,area.y,
    area.radius,area.angle,undefined,undefined,1,state.characters);
  const item=cast.item && hero.inventory.find(entry=>entry.id===cast.item);
  const amount=cast.cost || 0;
  const {available,label}=planCost(hero,state,cast.resource||'mp',amount);
  const costLabel=cast.action==='Padrão'?'Ação':cast.action==='Bônus'?'Ação bônus':cast.action;
  const cost=amount>0 && available!==undefined
    ? amount+' '+label+' · '+available+' → '+(available-amount)
    : amount>0 ? amount+' '+(label||'recursos') : '';
  const stamp={
    turn: JSON.stringify([state.id,role,hero.id,hero.ownerPlayerId,mapId,state.activeMapId,
      combat.active,combat.round,combat.openingId,combat.combatants[combat.currentTurnIndex]?.id]),
    aim: JSON.stringify([tokens?.map(t=>[t.id,t.referenceId,t.x,t.y,t.elevationMeters,t.isHidden,t.hp]),
      hit?.map(t=>t.id).sort(),state.settings.gridSquareMeters]),
    resources: JSON.stringify([hero.concentratingSpell,hero.activeTrackedEffects,hero.activeConditionIds,
      hero.hp,hero.abilityUsesRemaining,available,actor?.id,actor?.actionAvailable,actor?.actionsRemaining,
      actor?.bonusActionAvailable,actor?.bonusActionsRemaining,actor?.reactionAvailable,actor?.readyAction,item]),
  };
  return {stamp,cost,costLabel};
}

export type CastStamp=ReturnType<typeof castReview>['stamp'];
export function castChange(before:CastStamp,after:CastStamp) {
  if(before.turn!==after.turn)return 'O turno ou o mapa mudou.';
  if(before.aim!==after.aim)return 'A mira mudou.';
  if(before.resources!==after.resources)return 'As condições ou os recursos do conjurador mudaram.';
  return '';
}
