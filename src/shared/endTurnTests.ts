import type {CampaignState, TacticalSavePrompt} from './types';
import {eventId} from '../utils/eventId';

export function endTurnTests(ids:string[],rules:CampaignState['compendium']){
  const checks=[...new Set(ids)].flatMap(id=>{
    const condition=rules.conditions.find(c=>c.id===id);
    const save=condition?.endOfTurnSave;
    if(!condition || !save?.skillId)return [];
    const skill=rules.skills.find(s=>s.id===save.skillId);
    return [{
      name:condition.name, title:'Resistir: '+condition.icon+' '+condition.name,
      saveSkillId:save.skillId,saveLabel:skill?.name||'Salvaguarda',dc:save.dc||12,
      removeConditionOnPassId:id,
    }];
  });
  const steps=checks.map(c=>({id:eventId('end-save'),name:c.name,dc:c.dc}));
  return checks.map(({name,...params},index)=>({
    ...params,conditionSeries:steps.length>1?{index,steps}:undefined,
  }));
}

export function seriesResults(prompt:TacticalSavePrompt,log:CampaignState['combatLog']){
  const series=prompt.conditionSeries;
  if(!series)return [];
  return series.steps.map((step,i)=>{
    const active=i===series.index;
    const result=active?prompt.targets[0]:i<series.index
      ?log?.find(row=>row.id==='save-log-'+step.id)?.saveResults?.[0]:undefined;
    const verdict:'ended'|'kept'|'choice'|'skipped'|'current'|'next'=result?.status==='passed'?'ended':result?.status==='failed'
      ?result.applied?'kept':'choice':i<series.index?'skipped':active?'current':'next';
    return {...step,active,verdict,total:result?.total};
  });
}

// Use the same cleanup for an automatic NPC roll, a manual die or the GM rolling a group.
export function clearSavedCondition(state:CampaignState,condition:string,targets:{tokenId:string;characterId?:string}[]){
  const tokens=new Set(targets.map(t=>t.tokenId));
  const heroes=new Set(targets.map(t=>t.characterId).filter(Boolean));
  const strip=(ids:string[])=>ids.filter(id=>id!==condition);
  return {
    ...state,
    characters:state.characters.map(h=>heroes.has(h.id)?{...h,activeConditionIds:strip(h.activeConditionIds)}:h),
    maps:state.maps.map(m=>!m.tokens.some(t=>tokens.has(t.id))?m:{...m,tokens:m.tokens.map(t=>
      tokens.has(t.id)?{...t,activeConditionIds:strip(t.activeConditionIds||[])}:t)}),
    combat:!state.combat.active?state.combat:{...state.combat,combatants:state.combat.combatants.map(cb=>
      (cb.tokenId&&tokens.has(cb.tokenId)) || (cb.type==='character'&&heroes.has(cb.referenceId))
        ? {...cb,effects:cb.effects.filter(e=>e.conditionId!==condition)}:cb)},
  };
}
