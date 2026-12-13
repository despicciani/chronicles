import type {AbilityDef,CampaignState,Character,MapToken} from './types';
import {abilityRollPlan} from './abilityRollPlan';
import {creatureAbility} from './npcMana';
import {buildMonsterAttackFromAbility,buildPendingAttackFromMonsterAttack,computeCharacterStats,
  evaluateFormula,resolveFormulaVariablesToRaw,type RollAdvantageMode,validDiceFormula} from './rulesEngine';
import {forecast} from './rollForecast';

export type Actor={hero:Character}|{token:MapToken};
export function practiceSheet(c:CampaignState,a:AbilityDef,actor:Actor){
  let ability=a;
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
    origin=linked?'Ataque vinculado · usa os valores salvos na criatura':'Exemplo de novo vínculo · bônus padrão da criatura';
    ability={...a,attackFormula:action.attackFormula,damageFormula:action.damageFormula,damageType:action.damageType,
      saveDcFormula:action.saveDcFormula,saveSkillId:action.saveSkillId,halfOnSuccess:action.halfOnSuccess,
      aoeShape:action.aoeShape,isTeleport:action.isTeleport,range:action.range||a.range};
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
  if(!attack&&!save&&!damage)return;
  if([attack,save,damage].some(s=>s!==undefined&&!validDiceFormula(s)))return;
  return {origin,attack,personal:check?.label==='Teste pessoal',save,damage,
    type:ability.damageType,heal:effect?.kind==='heal',half:ability.halfOnSuccess!==false};
}

export function rehearse(sheet:NonNullable<ReturnType<typeof practiceSheet>>,armor:number,bonus:number,mode:RollAdvantageMode){
  const dc=sheet.save?Math.max(5,evaluateFormula(sheet.save).total):undefined;
  const formula=dc!==undefined?'1d20 + '+bonus:sheet.attack;
  const check=formula?evaluateFormula(formula,undefined,undefined,{advantageMode:mode}):undefined;
  const passed=!!check&&(check.isCrit||(!check.isFumble&&check.total>=(dc??armor)));
  const critical=!!sheet.attack&&!!check?.isCrit&&!sheet.personal;
  const miss=!!sheet.attack&&!sheet.personal&&!passed;
  const damage=sheet.damage?evaluateFormula(sheet.damage,undefined,undefined,{isCritDamage:critical}):undefined;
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
