import {getAbilityUsesRemaining} from './abilityResources';
import {getCombatantActionsRemaining,getCombatantBonusActionsRemaining,isTokenIncapacitated,normalizeActionEconomyCost,resolveViewedMapId,type InventoryChargedAbility} from './rulesEngine';
import {combatOnMap} from './mapCombat';
import type {CampaignState,Character,UserRole} from './types';

export function itemTechnique(entry:InventoryChargedAbility,hero:Character,c:CampaignState,role:UserRole){
  const {ability,maxCharges,chargesRemaining,rechargeType,quantity}=entry;
  const uses=getAbilityUsesRemaining(hero,ability);
  const cost=normalizeActionEconomyCost(ability.actionType);
  const map=resolveViewedMapId(c,role,hero.id);
  const token=c.maps.find(m=>m.id===map)?.tokens.find(t=>t.type==='character'&&t.referenceId===hero.id);
  const combat=combatOnMap(c,map);
  const cb=combat.active?combat.combatants.find(b=>b.type==='character'&&b.referenceId===hero.id):undefined;
  const offTurn=cb&&combat.combatants[combat.currentTurnIndex]?.id!==cb.id;
  const ready=cost==='Padrão'&&offTurn&&cb.readyAction&&cb.reactionAvailable!==false;
  const empty=maxCharges>0&&chargesRemaining<=0;
  const blocked=hero.hp<=0||(cb&&cb.hp<=0)||(token&&token.hp<=0)?'Herói caído':
    empty?'Sem cargas':uses===0?'Técnica sem usos':
    role==='player'&&token&&isTokenIncapacitated(token,hero,c.compendium.conditions)?'Incapacitado':undefined;
  const reason=blocked||(combat.active&&role==='player'&&!cb&&cost!=='Livre'?'Fora da iniciativa':
    role==='player'&&offTurn&&!ready&&cost!=='Livre'&&cost!=='Reação'?'Fora do seu turno':
    cb&&cost==='Padrão'&&!ready&&getCombatantActionsRemaining(cb)<=0?'Sem ação':
    cb&&cost==='Bônus'&&getCombatantBonusActionsRemaining(cb)<=0?'Sem ação bônus':
    cb&&cost==='Reação'&&cb.reactionAvailable===false?'Sem reação':
    cb&&cost==='Movimento'&&(cb.remainingMoveMeters??cb.speedMeters??0)<=0?'Sem movimento':undefined);
  const recharge=!maxCharges?'':rechargeType==='short-rest'?'Descanso curto ou longo':rechargeType==='long-rest'?'Descanso longo':
    chargesRemaining===1?(quantity>1?'Última carga · abre a próxima unidade':'Última carga · consome o item'):'Consome ao esgotar';
  const label=ready?'Reação preparada':cost==='Padrão'?'Ação':cost==='Bônus'?'Ação bônus':cost;
  const stock=maxCharges?chargesRemaining+'/'+maxCharges+' cargas':'Ilimitado';
  const limit=uses==null?'':uses+'/'+ability.maxUsesPerRest+' usos · descanso '+(ability.restType==='curto'?'curto':'longo');
  return {recharge,label,stock,limit,blocked,reason,cost:ready?'Reação' as const:cost};
}
