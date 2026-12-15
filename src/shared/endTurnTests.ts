import {impactMap} from './impactTarget';
import type {CampaignState, CombatState, TacticalSavePrompt} from './types';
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

// Advancing the round changes the remaining time, not the identity of the spell.
export function conditionInstance(state:CampaignState,tokenId:string,mapId:string|undefined,condition:string){
  const map=impactMap(state,tokenId,mapId);
  const token=map?.tokens.find(t=>t.id===tokenId);
  if(!token||!map)return;
  const hero=token.type==='character'?state.characters.find(h=>h.id===token.referenceId):undefined;
  if(!(hero?.activeConditionIds??token.activeConditionIds)?.includes(condition))return;
  const encounter=map.id===state.activeMapId?state.combat:state.pausedMapCombats?.[map.id];
  const actor=encounter?.combatants.find(cb=>cb.tokenId===tokenId||
    (!cb.tokenId&&hero&&cb.type==='character'&&cb.referenceId===hero.id));
  return JSON.stringify((actor?.effects||[]).filter(e=>e.conditionId===condition)
    .map(e=>e.sourceEventId||e.id).sort());
}

type SavedTarget={tokenId:string;characterId?:string};
// A paused encounter may reuse a token id from another map.
export function clearSavedCondition(state:CampaignState,condition:string,targets:SavedTarget[],mapId=state.activeMapId){
  const map=state.maps.find(m=>m.id===mapId);
  if(!map)return state;
  const valid=targets.filter(t=>map.tokens.some(tok=>tok.id===t.tokenId&&
    (!t.characterId||(tok.type==='character'&&tok.referenceId===t.characterId))));
  if(!valid.length)return state;
  const tokens=new Set(valid.map(t=>t.tokenId));
  const heroes=new Set(valid.map(t=>t.characterId).filter(Boolean));
  const strip=(ids:string[])=>ids.filter(id=>id!==condition);
  const clean=(combat:CombatState)=>({...combat,combatants:combat.combatants.map(cb=>
    (cb.tokenId?tokens.has(cb.tokenId):cb.type==='character'&&heroes.has(cb.referenceId))
      ? {...cb,effects:cb.effects.filter(e=>e.conditionId!==condition)}:cb)});
  const paused=mapId!==state.activeMapId?state.pausedMapCombats?.[mapId]:undefined;
  return {
    ...state,
    characters:state.characters.map(h=>heroes.has(h.id)?{...h,activeConditionIds:strip(h.activeConditionIds)}:h),
    maps:state.maps.map(m=>m!==map?m:{...m,tokens:m.tokens.map(t=>
      tokens.has(t.id)?{...t,activeConditionIds:strip(t.activeConditionIds||[])}:t)}),
    combat:mapId===state.activeMapId?clean(state.combat):state.combat,
    pausedMapCombats:paused?{...state.pausedMapCombats,[mapId]:clean(paused)}:state.pausedMapCombats,
  };
}
