import type {AbilityDef,CampaignState,Character,MapToken} from './types';
import {abilityRollPlan} from './abilityRollPlan';
import {creatureAbility} from './npcMana';
import {buildMonsterAttackFromAbility,buildPendingAttackFromMonsterAttack,computeCharacterStats,duelReach,evaluateLineOfSightAndCover,
  evaluateFormula,resolveDamageWithAffinities,resolveFormulaVariablesToRaw,type RollAdvantageMode,validDiceFormula} from './rulesEngine';
import {tacticalSaveDice,tokenSaveBonus} from './tacticalSaves';

import {rangedAttack} from './attackRange';
import {forecast} from './rollForecast';

export type Actor={hero:Character}|{token:MapToken};
export function practiceSheet(c:CampaignState,a:AbilityDef,actor:Actor){
  let ability=a;
  let actionCost:string=a.actionType;
  let origin='Atributos da ficha · sem bônus adicionais de ataque ou dano';
  if('token' in actor){
    const {token}=actor;
    const npc=token.type==='npc';
    const entity=npc?c.npcs.find(x=>x.id===token.referenceId):c.compendium.monsters.find(x=>x.id===token.referenceId);
    if(!entity)return;
    const linked=entity.attacks?.find(x=>creatureAbility(x,c.compendium.abilities)?.id===a.id);
    const bonus=npc?4:Math.max(2,Math.floor(((entity.attributes?.int??10)-10)/2)+2);
    const attack=linked||buildMonsterAttackFromAbility(a,bonus);
    const action=buildPendingAttackFromMonsterAttack({token,attack,campaign:c});
    actionCost=action.actionCost||actionCost;
    origin=linked?'Ataque vinculado · usa os valores salvos na criatura':'Exemplo de novo vínculo · bônus padrão da criatura';
    ability={...a,createsSurface:action.createsSurface,attackFormula:action.attackFormula,damageFormula:action.damageFormula,damageType:action.damageType,
      saveDcFormula:action.saveDcFormula,saveSkillId:action.saveSkillId,halfOnSuccess:action.halfOnSuccess,
      aoeShape:action.aoeShape,aoeSizeMeters:action.aoeSizeMeters,aoeTargetFilter:action.aoeTargetFilter,isTeleport:action.isTeleport,teleportRequiresSight:action.teleportRequiresSight,teleportAoeOrigin:action.teleportAoeOrigin,range:action.range||a.range};
  }
  const plan=abilityRollPlan(ability,c.compendium.skills);
  if(plan.errors.length||plan.passive)return;
  const hero='hero' in actor?actor.hero:undefined;
  const stats=hero?computeCharacterStats(hero,c):undefined;
  const numeric=(s:string)=>resolveFormulaVariablesToRaw(s,stats,hero).replace(/\(-(\d+)\)/g,'-$1');
  const check=plan.steps.find(step=>step.kind==='attack');
  const attack=check?numeric(check.value):undefined;
  const save=plan.useSave?numeric(ability.saveDcFormula?.trim()||'12'):undefined;
  const effect=plan.steps.find(step=>step.kind==='damage'||step.kind==='heal');
  const damage=effect?numeric(effect.value):undefined;
  if(!attack&&!save&&!damage&&!ability.isTeleport)return;
  if([attack,save,damage].some(s=>s!==undefined&&!validDiceFormula(s)))return;
  const aim=ability.aoeShape||ability.isTeleport||/pessoal/i.test(ability.range)?undefined:
    {range:ability.range,actionTitle:ability.name,actionCost};
  const area=ability.aoeShape||ability.isTeleport?{
    isTeleport:ability.isTeleport,teleportAoeOrigin:ability.teleportAoeOrigin,teleportRequiresSight:ability.teleportRequiresSight,
    aoeShape:ability.aoeShape,aoeSizeMeters:ability.aoeSizeMeters,aoeTargetFilter:ability.aoeTargetFilter,
    createsSurface:ability.createsSurface,actionTitle:ability.name,range:ability.range,damageType:ability.damageType,
  }:undefined;
  return {origin,aim,area,attack,saveId:ability.saveSkillId,personal:check?.label==='Teste pessoal',save,damage,
    type:ability.damageType,heal:effect?.kind==='heal',half:ability.halfOnSuccess!==false};
}

type Sheet=NonNullable<ReturnType<typeof practiceSheet>>;
type Sample={dc?:number;check?:ReturnType<typeof evaluateFormula>;damage?:ReturnType<typeof evaluateFormula>};

export function rehearse(sheet:Sheet,armor:number,bonus:number,mode:RollAdvantageMode,shared?:Sample,extraDice:string[]=[]){
  const dc=shared?.dc??(sheet.save?Math.max(5,evaluateFormula(sheet.save).total):undefined);
  const formula=dc!==undefined?'1d20 + '+bonus:sheet.attack;
  const check=shared?.check??(formula?evaluateFormula(formula,undefined,undefined,{advantageMode:mode,extraDiceBonuses:extraDice}):undefined);
  const passed=!!check&&(check.isCrit||(!check.isFumble&&check.total>=(dc??armor)));
  const critical=!!sheet.attack&&!!check?.isCrit&&!sheet.personal;
  const miss=!!sheet.attack&&!sheet.personal&&!passed;
  const damage=shared?.damage??(sheet.damage?evaluateFormula(sheet.damage,undefined,undefined,{isCritDamage:critical}):undefined);
  const raw=damage?Math.max(dc!==undefined?0:1,damage.total):0;
  const total=miss?0:dc!==undefined&&passed?(sheet.half?Math.floor(raw/2):0):raw;
  const verdict=sheet.personal?'Teste pessoal':dc!==undefined?(passed?'Passou':'Falhou'):critical?'Acerto crítico':
    miss?(check?.isFumble?'Falha crítica':'Errou'):check?'Acertou':sheet.heal?'Cura':'Dano direto';
  return {dc,check,damage,total,verdict,miss,passed,critical};
}

export function practiceRange(formula:string){
  const f=forecast(formula,'normal');
  return f&&[f.min,f.max].filter((n,i)=>!i||n!==f.min).join('–');
}

export function practiceSight(map:CampaignState['maps'][number],source:MapToken,target:MapToken,sheet:Sheet,unit:number){
  if(!sheet.aim)return;
  const reach=duelReach(source,target,sheet.aim,unit);
  const ranged=rangedAttack(sheet.aim.range,sheet.aim.actionTitle,reach.distance.squares3D);
  const sight=evaluateLineOfSightAndCover(map,source,target,ranged);
  const self=source.id===target.id||(source.type==='character'&&target.type==='character'&&source.referenceId===target.referenceId);
  const blocked=self&&!sheet.heal?'Não pode atacar a si mesmo':
    !reach.within?'Fora de alcance · '+(reach.missing===1?'falta 1 q':'faltam '+reach.missing+' q'):
    sight.blockedByWall?'Parede ou porta fechada':undefined;
  const cover=!blocked&&sheet.attack?sight.coverAcBonus:0;
  return {blocked,cover,steps:reach.distance.squares3D,vertical:reach.distance.verticalMeters,limit:sheet.aim.actionCost==='Reação'?null:reach.limit,
    origin:[source.x,source.y,source.size],destination:[target.x,target.y,target.size]};
}

export function practiceTarget(c:CampaignState,token:MapToken,sheet:Sheet,sight?:ReturnType<typeof practiceSight>){
  const hero=token.type==='character'?c.characters.find(h=>h.id===token.referenceId):undefined;
  const entity=hero??(token.type==='npc'?c.npcs:token.type==='monster'?c.compendium.monsters:[]).find(e=>e.id===token.referenceId);
  const stats=hero?computeCharacterStats(hero,c):undefined;
  const saveId=sheet.save&&sheet.saveId;
  const extra=saveId?tacticalSaveDice(stats,saveId).map(s=>resolveFormulaVariablesToRaw(s,stats,hero).replace(/\(-(\d+)\)/g,'-$1')):[];
  const affinities={
    immunities:entity?.damageImmunities,resistances:entity?.damageResistances,vulnerabilities:entity?.damageVulnerabilities,
    activeConditionIds:[...(token.activeConditionIds||[]),...(hero?.activeConditionIds||[])],
  };
  return {
    id:token.id,name:token.name,sight,armor:token.defense+(sight?.cover||0),hp:hero?.hp??token.hp,maxHp:Math.max(1,stats?.maxHp??token.maxHp),
    dead:!!hero&&(!!hero.deathSaves?.dead||(hero.deathSaves?.failures??0)>=3),temp:hero?.tempHp??0,
    bonus:saveId?tokenSaveBonus(c,token,saveId,stats):0,extra,
    affinities:{...affinities,compendiumConditions:c.compendium.conditions.filter(cond=>affinities.activeConditionIds.includes(cond.id))},
  };
}

type Target=ReturnType<typeof practiceTarget>;
export function compareTargets(sheet:Sheet,targets:Target[],mode:RollAdvantageMode){
  // Compare the same hit and damage against different defenses. Saves are rolled individually.
  let shared:Sample|undefined;
  return targets.filter(target=>!target.sight?.blocked).map(target=>{
    const roll=rehearse(sheet,target.armor,target.bonus,mode,shared,target.extra);
    shared={check:sheet.save?undefined:roll.check,dc:roll.dc,damage:roll.damage};
    const {finalAmount,modifierLabel}=resolveDamageWithAffinities(roll.total,sheet.heal?undefined:sheet.type,target.affinities);
    const absorbed=sheet.heal?0:Math.min(target.temp,finalAmount);
    const delta=sheet.heal?(target.dead?0:finalAmount):absorbed-finalAmount;
    const after=delta===0?target.hp:Math.max(0,Math.min(target.maxHp,target.hp+delta));
    return {target,roll,after,absorbed,modifierLabel,finalAmount,blockedHeal:sheet.heal&&target.dead};
  });
}
