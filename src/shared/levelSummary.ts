import type {AbilityDef,CampaignState,Character} from './types';
import {techniquesLearnedOnLevelUp} from './classProgression';
import {computeCharacterStats,getXpThresholds,getNextLevelXp} from './rulesEngine';
import {availableAttributePoints} from './partyRewards';

export function abilityFacts(ability:AbilityDef,{settings,compendium}:CampaignState){
  const type=ability.actionType;
  const unit=ability.costResourceId==='hp'?'PV':!ability.costResourceId||ability.costResourceId==='mp'?settings.resourceShort||'PM':
    compendium.customResources?.find(r=>r.id===ability.costResourceId)?.shortName||ability.costResourceId;
  const action=type==='Padrão'?'Ação':type==='Bônus'?'Ação bônus':type;
  return [action,ability.costMp>0&&ability.costMp+' '+unit,ability.requiresConcentration&&'Concentração',
    ability.maxUsesPerRest&&ability.maxUsesPerRest+' por descanso '+(ability.restType||'longo')].filter(Boolean).join(' · ');
}

export function levelSummary(before:Character,hero:Character,campaign:CampaignState){
  const {compendium,settings}=campaign;
  const previous=computeCharacterStats(before,campaign);
  const now=computeCharacterStats(hero,campaign);
  const resource=settings.resourceShort||'PM';
  const changes=([
    ['hp','PV máx.',previous.maxHp,now.maxHp],
    ['mp',resource+' máx.',previous.maxMp,now.maxMp],
    ['prof','Proficiência',previous.proficiencyBonus,now.proficiencyBonus],
  ] as const).filter(([, ,old,value])=>old!==value);
  const points=availableAttributePoints(hero,campaign);
  const xp=hero.xp??0;
  const floor=getXpThresholds(settings.xpThresholds)[hero.level-1]??0;
  const target=getNextLevelXp(hero.level,settings.xpThresholds);
  const fraction=target!==null&&target>floor?Math.max(0,Math.min(1,(xp-floor)/(target-floor))):1;
  const techniques=techniquesLearnedOnLevelUp(before,hero,compendium).map(t=>{
    const ability=compendium.abilities.find(a=>a.id===t.id)!;
    const facts=abilityFacts(ability,campaign);
    return {...t,ability,facts};
  });
  return {from:before.level,level:hero.level,changes,points,techniques,xp,target,fraction};
}
