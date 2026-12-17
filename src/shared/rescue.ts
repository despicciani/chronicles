import type {CampaignState,Character,UserRole,MapToken,CombatLogEntry,RollLogEntry} from './types';
import {resolveViewedMapId,isTokenIncapacitated,evaluateLineOfSightAndCover,getToken3DDistance,
  getCombatantActionsRemaining,applyBg3ReviveActionPenalty,computeCharacterStats,consumeCombatantEconomy,
  formatSigned} from './rulesEngine';
import {deathSaveCheck} from './deathSaveCheck';

type Rescue = {allowed:false;reason:string}|{allowed:true;target:MapToken;actor:MapToken;mapId:string;inCombat:boolean;distance:number};
export type RescuePlan={helperId:string;targetId:string;key:string;inCombat:boolean;distance:number;bonus:number;chance:number;
  targetName:string;failures:number;successes:number;formula:string};

export function needsAid(target:Character){
  const s=target.deathSaves;
  return target.hp<=0&&!s?.dead&&!s?.stabilized&&(s?.successes||0)<3&&(s?.failures||0)<3;
}

export function rescueStatus(camp:CampaignState,helper:Character,target:Character,role:UserRole):Rescue {
  const no=(reason:string):Rescue=>({allowed:false,reason});
  if(helper.id===target.id)return no('Escolha outro herói.');
  if(helper.hp<=0)return no('Você está caído.');
  if(target.hp>0)return no('O aliado já recuperou PV.');
  if(target.deathSaves?.dead || (target.deathSaves?.failures||0)>=3)return no('O aliado morreu.');
  if(!needsAid(target))return no('O aliado está estabilizado.');
  const viewed=resolveViewedMapId(camp,role,helper.id);
  const has=(id:string)=>(t:MapToken)=>t.type==='character'&&t.referenceId===id;
  const map=camp.maps.find(m=>m.id===viewed);
  const actor=map?.tokens.find(has(helper.id));
  const ally=map?.tokens.find(has(target.id));
  if(!actor||!map)return no('Coloque os dois heróis no mesmo mapa.');
  if(!ally)return no('Coloque os dois heróis no mesmo mapa.');
  if(role!=='gm'&&ally.isHidden&&!ally.visibleToCharacterIds?.includes(helper.id))return no('Aliado fora de vista');
  if(isTokenIncapacitated(actor,helper,camp.compendium.conditions))return no('Você está incapacitado.');
  const distance=getToken3DDistance(actor,ally,camp.settings.gridSquareMeters||1.5);
  if(distance.squares3D>1)return no('Aproxime-se · '+distance.squares3D+' casas de distância');
  if(evaluateLineOfSightAndCover(map,actor,ally,false).blockedByWall)return no('Parede ou porta bloqueando');
  const inCombat=camp.combat.active&&map.id===camp.activeMapId;
  if(inCombat){
    const fighter=camp.combat.combatants.find(c=>c.type==='character'&&c.referenceId===helper.id);
    const current=camp.combat.combatants[camp.combat.currentTurnIndex];
    if(role!=='gm'&&!fighter)return no('Fora da iniciativa');
    if(role!=='gm'&&current?.id!==fighter?.id)return no('Aguarde seu turno');
    if(fighter&&getCombatantActionsRemaining(fighter)<1)return no('Ação já usada');
  }
  return {allowed:true,target:ally,actor,mapId:map.id,inCombat,distance:distance.squares3D};
}

export function aidSuccess(face:number,bonus:number){
  return face===20||(face!==1&&face+bonus>=10);
}

export function medicineBonus(c:CampaignState,helper:Character){
  const stats=computeCharacterStats(helper,c);
  const skill=c.compendium.skills.find(s=>s.id==='per-medicina'||s.name.toLowerCase().includes('medicina'));
  return (skill?stats.skills[skill.id]?.total:undefined)??stats.attributes.sab?.mod??0;
}

export function medicineChance(bonus:number){
  let chance=0;
  for(let face=1;face<=20;face++)if(aidSuccess(face,bonus))chance+=5;
  return chance;
}

export function rescuePlan(c:CampaignState,helperId:string,targetId:string,role:UserRole):RescuePlan|undefined{
  const helper=c.characters.find(h=>h.id===helperId),target=c.characters.find(h=>h.id===targetId);
  if(!helper||!target)return;
  const status=rescueStatus(c,helper,target,role);
  if(!status.allowed)return;
  const bonus=medicineBonus(c,helper);
  const {actor,mapId,inCombat,distance}=status;
  const {key:state,successes,failures}=deathSaveCheck(c,target);
  const key=JSON.stringify([state,mapId,helperId,actor.id,status.target.id,bonus,distance,inCombat,
    inCombat&&c.combat.round,inCombat&&c.combat.combatants[c.combat.currentTurnIndex]?.id]);
  const chance=medicineChance(bonus);
  return {key,helperId,targetId,inCombat,distance,bonus,chance,targetName:target.name,successes,failures,
    formula:'1d20'+(bonus?formatSigned(bonus):'')};
}

export function resolveRescue(c:CampaignState,request:Pick<RescuePlan,'helperId'|'targetId'|'key'>,
    role:UserRole,id:string,face:number){
  const {helperId,targetId}=request;
  const plan=rescuePlan(c,helperId,targetId,role);
  if(!plan||plan.key!==request.key||!Number.isInteger(face)||face<1||face>20)return;
  const helper=c.characters.find(h=>h.id===helperId)!,target=c.characters.find(h=>h.id===targetId)!;
  const success=aidSuccess(face,plan.bonus);
  const total=face+plan.bonus;
  const awake=(ids:string[]=[])=>ids.filter(i=>i!=='cond-inconsciente');
  const matches=(t:{type:string;referenceId?:string})=>t.type==='character'&&t.referenceId===targetId;
  const summary=success?'reanimou '+target.name+' com 1 PV.':'deu vantagem a '+target.name+' no próximo teste contra a morte.';
  const entry:CombatLogEntry={id:'aid-'+id,actorName:helper.name,actorColor:helper.playerColor,actorKind:'hero',
    timestamp:new Date().toISOString(),category:success?'revive':'condition',targetName:target.name,targetKind:'hero',
    recovery:success?{characterId:targetId,healerName:helper.name}:undefined,summary,detail:'Medicina · '+total+' contra CD 10'};
  const campaign:CampaignState={...c,
    combatLog:[...(c.combatLog||[]).slice(-119),entry],
    characters:c.characters.map(h=>h.id!==targetId?h:success?
      {...h,hp:1,activeConditionIds:awake(h.activeConditionIds),deathSaves:{successes:0,failures:0}}:
      {...h,deathSaves:{...h.deathSaves,assistedBy:helper.name,assistanceId:id}}),
    maps:success?c.maps.map(m=>({...m,tokens:m.tokens.map(t=>matches(t)?
      {...t,hp:1,activeConditionIds:awake(t.activeConditionIds)}:t)})):c.maps,
    combat:!plan.inCombat?c.combat:{...c.combat,combatants:c.combat.combatants.map((b,i)=>{
      if(success&&matches(b))return applyBg3ReviveActionPenalty({...b,hp:1},i===c.combat.currentTurnIndex);
      if(b.type==='character'&&b.referenceId===helperId)return consumeCombatantEconomy(b,'Padrão');
      return b;
    })}};
  const log:Omit<RollLogEntry,'id'|'timestamp'>={rollerCharacterId:helper.id,rollerName:helper.name,rollerRole:role,rollerColor:helper.playerColor||helper.tokenColor,
    diceSkin:helper.diceSkin||'emerald',title:'Socorro (Medicina) → '+target.name,formula:plan.formula,
    rolledDice:[{value:face,sides:20}],individualRolls:['1d20: '+face],total,d20Natural:face,difficulty:10,
    checkPassed:success,isCrit:face===20,isFumble:face===1,isSecret:false,rescued:success,details:helper.name+' '+summary};
  return {campaign,log,tokenId:c.maps.find(m=>m.id===resolveViewedMapId(c,role,helperId))?.tokens.find(matches)?.id};
}
