import type {CampaignState,CombatState,CombatDuelState,CombatLogEntry} from './types';
import {computeCharacterStats,formatSigned,isTokenIncapacitated,resolveFormulaVariablesToRaw} from './rulesEngine';
import {decrementAbilityUse,deductCharacterResource} from './abilityResources';
import {findShield} from './tacticalSaves';
import {damageBounds} from './weaponRules';
import {removeTrackedEffectsFromState,upsertTrackedEffectOnCharacter} from './trackedEffects';

export type DefenseChoice='shield'|'dodge'|'pass';
const shieldId='cond-escudo-arcano';

export function defenseOptions(c:CampaignState,d:CombatDuelState){
  const map=c.maps.find(m=>m.tokens.some(t=>t.id===d.defenderTokenId));
  const token=map?.tokens.find(t=>t.id===d.defenderTokenId);
  const hero=token?.type==='character'?c.characters.find(h=>h.id===token.referenceId):undefined;
  const combat=map?.id===c.activeMapId?c.combat:map&&c.pausedMapCombats?.[map.id];
  const cb=combat?.active?combat.combatants.find(b=>b.tokenId===token?.id||
    (!b.tokenId&&b.type==='character'&&b.referenceId===hero?.id)):undefined;
  const blocked=!hero||!token?'Personagem ausente':hero.hp<=0||isTokenIncapacitated(token,hero,c.compendium.conditions)
    ?'Sem condições de reagir':cb?.reactionAvailable===false?'Reação já usada':undefined;
  const condition=c.compendium.conditions.find(a=>a.id===shieldId);
  const bonus=condition?condition.modifiers.filter(m=>m.target==='defense').reduce((n,m)=>n+m.value,0):5;
  const defense=d.defenderDefense+bonus;
  const blocks=!d.isCrit&&(d.attackTotal===undefined||d.attackTotal<defense);
  const healing=d.damageType?.toLowerCase()==='cura';
  const shield=!blocked&&!healing&&!d.isCrit&&!hero?.activeConditionIds.includes(shieldId)&&
    !token?.activeConditionIds?.includes(shieldId)?findShield(hero,c):undefined;
  const cls=hero&&c.compendium.classes.find(k=>k.id===hero.classId);
  const dodge=!!(hero&&!blocked&&!healing&&d.damageFormula&&(
    (hero.level>=5&&cls&&/ladin|rogue/i.test(cls.id+' '+cls.name))||
    [...hero.customAbilities,...c.compendium.abilities.filter(a=>hero.knownAbilityIds.includes(a.id))]
      .some(a=>/esquiva sobrenatural|uncanny dodge/i.test(a.name))));
  return {hero,map,token,blocked,shield,dodge,bonus,defense,blocks,condition};
}

export function dodgeRange(c:CampaignState,d:CombatDuelState){
  const hero=c.characters.find(h=>h.id===d.attackerCharacterId);
  const raw=resolveFormulaVariablesToRaw(d.damageFormula||'',hero&&computeCharacterStats(hero,c),hero);
  const multiplier=d.isCrit?Math.max(2,Math.min(4,Math.floor(d.critMultiplier||2))):1;
  const range=damageBounds(raw.replace(/(\d*)d(\d+)/gi,(_,n,s)=>Number(n||1)*multiplier+'d'+s));
  if(!range)return;
  const half=(v:number)=>Math.max(1,Math.floor(v/2));
  return {...range,low:half(range.min),high:half(range.max)};
}

export function applyDuelEffects(c:CampaignState,d:CombatDuelState):CampaignState{
  const cost=d.cost;
  if(!cost||(!cost.trackedEntry&&!d.requiresConcentration&&!cost.effectsToClear?.length))return c;
  const base=d.attackerCharacterId?removeTrackedEffectsFromState(c,d.attackerCharacterId,cost.effectsToClear):c;
  return {...base,characters:base.characters.map(hero=>{
    if(hero.id!==d.attackerCharacterId)return hero;
    const caster=d.requiresConcentration?{...hero,concentratingSpell:d.actionTitle}:hero;
    return cost.trackedEntry?upsertTrackedEffectOnCharacter(caster,cost.trackedEntry):caster;
  }),combat:d.requiresConcentration?{...base.combat,combatants:base.combat.combatants.map(cb=>
    cb.id===cost.combatantId?{...cb,concentratingSpell:d.actionTitle}:cb)}:base.combat};
}

export function decideDefense(c:CampaignState,d:CombatDuelState,choice:DefenseChoice){
  if(d.phase!=='attack-result'||!d.hitSuccess||d.defenderReactionDismissed||d.reactionShieldApplied||
    d.reactionUncannyDodgeApplied)return;
  const opts=defenseOptions(c,d);
  const {hero,map,shield,bonus,defense,blocks,condition}=opts;
  const next:CombatDuelState={...d,pendingShieldEffects:false,defenderReactionDismissed:true,
    defenderCanShieldReaction:false,defenderCanUncannyDodge:false};
  if(choice==='pass')return {campaign:d.pendingShieldEffects?applyDuelEffects(c,d):c,duel:next};
  if(!hero||!map||opts.blocked)return;
  const cast=choice==='shield';
  if(cast?!d.defenderCanShieldReaction||!shield:choice!=='dodge'||!d.defenderCanUncannyDodge||!opts.dodge)return;
  const label=cast?'Escudo Arcano ('+formatSigned(bonus)+' CA)':'Esquiva Sobrenatural (½ Dano)';
  if(cast){
    next.reactionShieldApplied=true;
    next.defenderDefense=defense;
    next.hitSuccess=!blocks;
  }else next.reactionUncannyDodgeApplied=true;
  next.situationalModifiers=[...(d.situationalModifiers||[]),label];
  const base=d.pendingShieldEffects&&next.hitSuccess?applyDuelEffects(c,d):c;
  const persist=cast&&!!condition;
  const add=(ids:string[]=[])=>ids.includes(shieldId)?ids:[...ids,shieldId];
  function spend(combat:CombatState):CombatState{
    if(!combat.active)return combat;
    return {...combat,combatants:combat.combatants.map(b=>b.tokenId===d.defenderTokenId||
      (!b.tokenId&&b.type==='character'&&b.referenceId===hero!.id)?{...b,reactionAvailable:false,
      effects:persist?[...b.effects.filter(e=>e.conditionId!==shieldId),{id:'shield-'+d.id,label,
        conditionId:shieldId,remainingRounds:1,sourceName:d.defenderName}]:b.effects}:b)};
  }
  const entry:CombatLogEntry={id:'defense-'+d.id,eventId:d.id,timestamp:new Date().toISOString(),
    actorKind:'hero',actorName:d.defenderName,actorColor:d.defenderColor,category:cast?'spell':'condition',
    summary:'usou '+label+(cast?' · CA '+defense+' · '+(blocks?'Bloqueou o golpe':'O golpe ainda acertou'):'')};
  const paused=base.pausedMapCombats?.[map.id];
  const campaign:CampaignState={...base,
    characters:cast&&shield?base.characters.map(h=>h.id!==hero.id?h:{...h,
      ...deductCharacterResource(h,shield.costMp,shield.costResourceId,base.compendium.customResources),
      abilityUsesRemaining:decrementAbilityUse(h,shield),activeConditionIds:persist?add(h.activeConditionIds):h.activeConditionIds}):base.characters,
    maps:persist?base.maps.map(m=>m.id!==map.id?m:{...m,tokens:m.tokens.map(t=>t.id!==d.defenderTokenId?t:
      {...t,activeConditionIds:add(t.activeConditionIds)})}):base.maps,
    combat:map.id===base.activeMapId?spend(base.combat):base.combat,
    pausedMapCombats:paused&&map.id!==base.activeMapId?{...base.pausedMapCombats,[map.id]:spend(paused)}:base.pausedMapCombats,
    combatLog:[...(base.combatLog||[]).slice(-119),entry]};
  return {duel:next,campaign};
}
