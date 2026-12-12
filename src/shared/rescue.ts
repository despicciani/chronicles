import type {CampaignState,Character,UserRole,MapToken} from './types';
import {resolveViewedMapId,isTokenIncapacitated,evaluateLineOfSightAndCover,getToken3DDistance} from './rulesEngine';

type Rescue = {allowed:false;reason:string}|{allowed:true;target:MapToken;inCombat:boolean};

export function rescueStatus(camp:CampaignState,helper:Character,target:Character,role:UserRole):Rescue {
  const no=(reason:string):Rescue=>({allowed:false,reason});
  if(helper.id===target.id)return no('Escolha outro herói.');
  if(helper.hp<=0)return no('Você está caído.');
  if(target.hp>0)return no('O aliado já recuperou PV.');
  if(target.deathSaves?.dead || (target.deathSaves?.failures||0)>=3)return no('O aliado morreu.');
  const viewed=resolveViewedMapId(camp,role,helper.id);
  const has=(id:string)=>(t:MapToken)=>t.type==='character'&&t.referenceId===id;
  const map=camp.maps.find(m=>m.id===viewed&&m.tokens.some(has(helper.id)))||
    camp.maps.find(m=>m.tokens.some(has(helper.id)));
  const actor=map?.tokens.find(has(helper.id));
  const ally=map?.tokens.find(has(target.id));
  if(!actor||!map)return no('Coloque os dois heróis no mesmo mapa para prestar socorro.');
  if(!ally)return no(camp.maps.some(m=>m.tokens.some(has(target.id)))?'Aliados precisam estar no mesmo mapa':'Coloque os dois heróis no mesmo mapa para prestar socorro.');
  if(isTokenIncapacitated(actor,helper,camp.compendium.conditions))return no('Você está incapacitado.');
  const unit=camp.settings.gridSquareMeters||1.5;
  const distance=getToken3DDistance(actor,ally,unit);
  if(distance.squares3D>1)return no('Aproxime-se · '+distance.meters3D+' m de '+unit+' m');
  if(evaluateLineOfSightAndCover(map,actor,ally,false).blockedByWall)return no('Parede ou porta bloqueando');
  const inCombat=camp.combat.active&&map.id===camp.activeMapId;
  if(inCombat){
    const fighter=camp.combat.combatants.find(c=>c.type==='character'&&c.referenceId===helper.id);
    const current=camp.combat.combatants[camp.combat.currentTurnIndex];
    if(role!=='gm'&&!fighter)return no('Fora da iniciativa');
    if(role!=='gm'&&current&&current.id!==fighter?.id)return no('Aguarde seu turno');
    if(fighter?.actionAvailable===false)return no('Ação já usada');
  }
  return {allowed:true,target:ally,inCombat};
}
