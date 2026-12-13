import {clockRows} from './effectClock';
import {expireTokenConditions} from './flight';
import type {CampaignState} from './types';

export function closingEffects(state:CampaignState){
  const groups=new Map<string,{key:string;hero?:string;token?:string;name:string;id:string;label:string;rounds:number}>();
  for(const {cb,effect,condition,label} of clockRows(state,state.combat.combatants)){
    const id=effect?.conditionId??condition?.id;
    if(!effect||!id)continue;
    const hero=cb.type==='character'?cb.referenceId:undefined;
    if(!hero&&!cb.tokenId)continue;
    const key=JSON.stringify([hero,hero?null:cb.tokenId,id]);
    const rounds=Math.max(groups.get(key)?.rounds??0,effect.remainingRounds);
    groups.set(key,{key,hero,token:cb.tokenId,name:cb.name,id,label,rounds});
  }
  return [...groups.values()];
}

export function closeEncounter(state:CampaignState,expire:string[]=[]):CampaignState{
  if(!state.combat.active)return state;
  const selected=closingEffects(state).filter(row=>expire.includes(row.key));
  const combat={requestReport:true,active:false,round:1,currentTurnIndex:0,combatants:[]};
  if(!selected.length)return {...state,combat};
  const characters=state.characters.map(ch=>{
    const removed=selected.filter(r=>r.hero===ch.id);
    return removed.length?{...ch,activeConditionIds:ch.activeConditionIds.filter(id=>!removed.some(r=>r.id===id))}:ch;
  });
  const maps=state.maps.map(map=>({...map,tokens:map.tokens.map(t=>{
    const ids=selected.filter(r=>r.hero?t.type==='character'&&t.referenceId===r.hero:
      map.id===state.activeMapId&&t.type!=='character'&&t.id===r.token).map(r=>r.id);
    if(!ids.length)return t;
    const hero=t.type==='character'?state.characters.find(ch=>ch.id===t.referenceId):undefined;
    return expireTokenConditions(t,ids,state.compendium.conditions,hero?.activeConditionIds??t.activeConditionIds);
  })}));
  return {...state,combat,characters,maps};
}
