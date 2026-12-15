import {checkAbilityUsesRemaining,checkCharacterResource,deductCharacterResource,decrementAbilityUse} from './abilityResources';
import {attackRange} from './attackRange';
import {resolveViewedMapId,evaluateFormula,areTokensAllied,getToken3DDistance,isTokenIncapacitated} from './rulesEngine';
import type {CampaignState,CombatLogEntry,CombatState,FallDamagePrompt,RollLogEntry,UserRole} from './types';

type Fall=Pick<FallDamagePrompt,'mapId'|'tokenId'|'heightMeters'|'originalTarget'|'characterId'>;

export function fallTarget(c:CampaignState,p:Fall){
  const t=c.maps.find(m=>m.id===p.mapId)?.tokens.find(t=>t.id===p.tokenId);
  if(!t || (p.characterId && (t.type!=='character'||t.referenceId!==p.characterId)))return;
  if(p.originalTarget && (p.originalTarget.type!==t.type || p.originalTarget.referenceId!==t.referenceId))return;
  return t;
}

// A hero can have a miniature on several saved maps. Only the one in play
// determines the fall, even if an older map appears first in the campaign.
export function heroFallOrigin(c:CampaignState,heroId:string){
  const view=resolveViewedMapId(c,'player',heroId);
  const assigned=c.characters.find(h=>h.id===heroId)?.tokenMapId;
  const copies=c.maps.flatMap(map=>map.tokens
    .filter(t=>t.type==='character'&&t.referenceId===heroId)
    .map(token=>({mapId:map.id,token})));
  for(const id of [view,assigned,c.activeMapId]){
    const match=copies.find(copy=>copy.mapId===id);
    if(match)return match;
  }
  return copies[0];
}

export function fallDice(height:number){
  return Number.isFinite(height)?Math.min(20,Math.max(0,Math.floor(height/3))):0;
}

export function fallRoll(c:CampaignState,p:FallDamagePrompt,role:UserRole):Omit<RollLogEntry,'id'|'timestamp'>{
  const res=evaluateFormula(fallDice(p.heightMeters)+'d6');
  const prone=c.compendium.conditions.some(cond=>cond.id==='cond-caido');
  return {
    rollerName:p.name,rollerRole:role,rollerColor:p.color,
    diceSkin:c.characters.find(h=>h.id===p.characterId)?.diceSkin||'blood',
    title:'Dano de Queda ('+p.heightMeters+'m)',formula:res.resolvedFormula,
    individualRolls:res.individualRolls,rolledDice:res.rolledDice,total:res.total,
    damageTotal:res.total,applied:true,damageType:'Contusão',targetName:p.name,targetTokenId:p.tokenId,
    isSecret:false,details:'Queda de '+p.heightMeters+'m: '+res.total+' de Contusão'+(prone?' e aterrissou Caído':'')+'.'
  };
}

// The map already displays the landing position while the reaction is pending.
// Use the original altitude for both ends when the falling hero is the caster.
export function featherOptions(c:CampaignState,p:Fall){
  const map=c.maps.find(m=>m.id===p.mapId);
  const target=fallTarget(c,p);
  if(!map||!target)return [];
  const airborne={...target,elevationMeters:p.heightMeters};
  const combat=map.id===c.activeMapId?c.combat:c.pausedMapCombats?.[map.id];
  return map.tokens.flatMap(token=>{
    if(token.type!=='character'||!token.referenceId)return [];
    const self=token.id===target.id;
    if(!self&&!areTokensAllied(token,target,c.npcs))return [];
    const hero=c.characters.find(h=>h.id===token.referenceId);
    if(!hero)return [];
    const ability=hero.knownAbilityIds.map(id=>c.compendium.abilities.find(a=>a.id===id))
      .find(a=>a&&/queda suave|feather fall/i.test(a.name)) ||
      hero.customAbilities.find(a=>/queda suave|feather fall/i.test(a.name));
    if(!ability)return [];
    const range=ability.range?.trim();
    const limit=/\b(pessoal|self)\b/i.test(range||'')?0:attackRange(range,'ranged').meters;
    const cost=Math.max(0,ability.costMp??1);
    const resource=checkCharacterResource(hero,cost,ability.costResourceId,c);
    const distance=self?0:getToken3DDistance(token,airborne,c.settings.gridSquareMeters||1.5).meters3D;
    const cb=combat?.active?combat.combatants.find(b=>b.tokenId===token.id||(!b.tokenId&&b.type==='character'&&b.referenceId===hero.id)):undefined;
    const blocked=hero.hp<=0||isTokenIncapacitated(token,hero,c.compendium.conditions)?'Sem condições de reagir':
      (!self && !limit)?'Apenas em si mesmo':distance>limit+0.05?'Fora de alcance · '+limit.toLocaleString('pt-BR')+' m':cb?.reactionAvailable===false?'Reação já usada':
      !checkAbilityUsesRemaining(hero,ability).ok?'Sem usos restantes':!resource.ok?resource.error:undefined;
    return [{hero,token,ability,cost,blocked,distance,limit,self}];
  });
}

export function featherChoice(c:CampaignState,p:FallDamagePrompt,id:string){
  if(!p.featherCasters?.some(a=>a.id===id))return;
  return featherOptions(c,p).find(o=>o.hero.id===id&&!o.blocked);
}

export function landWithFeather(c:CampaignState,p:FallDamagePrompt,id:string):CampaignState{
  const choice=featherChoice(c,p,id);
  if(!choice||c.combatLog?.some(e=>e.id==='feather-'+p.id))return c;
  const {hero,token,ability,cost}=choice;
  function spend(combat:CombatState){
    if(!combat.active)return combat;
    return {...combat,combatants:combat.combatants.map(cb=>cb.tokenId===token.id||
      (!cb.tokenId&&cb.type==='character'&&cb.referenceId===hero.id)?{...cb,reactionAvailable:false}:cb)};
  }
  const paused=c.pausedMapCombats?.[p.mapId];
  const entry:CombatLogEntry={id:'feather-'+p.id,timestamp:new Date().toISOString(),eventId:p.id,
    category:'spell',actorKind:'hero',actorName:hero.name,actorColor:hero.playerColor||p.color,
    summary:'usou Queda Suave. '+p.name+' pousou de '+p.heightMeters+' m sem dano.'};
  return {...c,characters:c.characters.map(h=>h.id!==id?h:{...h,
    ...deductCharacterResource(h,cost,ability.costResourceId,c.compendium.customResources),
    abilityUsesRemaining:decrementAbilityUse(h,ability)}),
    combat:p.mapId===c.activeMapId?spend(c.combat):c.combat,
    pausedMapCombats:paused&&p.mapId!==c.activeMapId?{...c.pausedMapCombats,[p.mapId]:spend(paused)}:c.pausedMapCombats,
    combatLog:[...(c.combatLog||[]).slice(-119),entry]};
}

// Only the GM receives the names of creatures waiting behind the current fall.
export function fallQueueView(queue:FallDamagePrompt[],gm:boolean):FallDamagePrompt|null{
  if(!queue.length)return null;
  const {upcoming:_,...current}=queue[0];
  return {...current,queueCount:queue.length,...(gm?{upcoming:queue.slice(1,4).map(
    ({name,heightMeters,diceCount})=>({name,heightMeters,diceCount}))}:{})};
}
