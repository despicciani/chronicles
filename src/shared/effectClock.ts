import {expireTokenConditions} from './flight';
import type { ActiveCombatEffect, CampaignState, Combatant, ConditionDef } from './types';

// Old campaigns may only record the condition name on the clock.
export function normalizeTimers(state:CampaignState,effects:ActiveCombatEffect[]){
  return effects.map(effect=>{
    if(effect.conditionId)return effect;
    const name=effect.label.trim().toLowerCase();
    const matches=state.compendium.conditions.filter(c=>c.name.trim().toLowerCase()===name);
    return matches.length===1?{...effect,conditionId:matches[0].id}:effect;
  });
}

export function advanceTimers(effects:ActiveCombatEffect[]) {
  const kept=effects.filter(e=>e.remainingRounds>1).map(e=>({...e,remainingRounds:e.remainingRounds-1}));
  const protectedIds=new Set(kept.map(e=>e.conditionId).filter(Boolean));
  const ended=effects.filter(e=>e.remainingRounds<=1 && (!e.conditionId || !protectedIds.has(e.conditionId)));
  return {kept,ended};
}

export type ClockRow={
  cb:Combatant;
  effect?:ActiveCombatEffect;
  condition?:ConditionDef;
  label:string;
  order:number;
};

function activeIds(state:CampaignState, cb:Combatant) {
  if(cb.type==='character') return state.characters.find(h=>h.id===cb.referenceId)?.activeConditionIds || [];
  return state.maps.find(m=>m.id===state.activeMapId)?.tokens.find(t=>t.id===cb.tokenId)?.activeConditionIds || [];
}

export function clockRows(state:CampaignState,visible:Combatant[]) {
  const {combat,compendium}=state;
  const defs=new Map(compendium.conditions.map(c=>[c.id,c]));

  const rows:ClockRow[]=[];
  for(const cb of visible){
    const active=new Set(activeIds(state,cb));
    const timed=new Set<string>();
    const offset=combat.combatants.findIndex(c=>c.id===cb.id)-combat.currentTurnIndex;
    const order=offset>0?offset:offset+combat.combatants.length;
    for(const effect of normalizeTimers(state,cb.effects)){
      const condition=effect.conditionId?defs.get(effect.conditionId):undefined;
      const id=effect.conditionId||condition?.id;
      if(id&&!active.has(id))continue;
      if(id)timed.add(id);
      rows.push({cb,effect,condition,label:condition?.name||effect.label,order});
    }
    for(const id of active){
      const condition=defs.get(id);
      if(condition&&!timed.has(id))rows.push({cb,condition,label:condition.name,order});
    }
  }
  return rows.sort((a,b)=>(a.effect?.remainingRounds??Infinity)-(b.effect?.remainingRounds??Infinity)||a.order-b.order);
}

// Changing a clock never applies a condition or resurrects an expired effect.
export function setTimer(state:CampaignState,row:ClockRow,rounds:number|null,newId:string):CampaignState {
  const cb=state.combat.combatants.find(c=>c.id===row.cb.id);
  if(!state.combat.active || !cb || (rounds!==null&&(!Number.isSafeInteger(rounds)||rounds<1)))return state;
  const live=clockRows(state,[cb]).find(r=>row.effect
    ? r.effect?.id===row.effect.id && r.effect.remainingRounds===row.effect.remainingRounds
    : !r.effect && r.condition?.id===row.condition?.id);
  if(!live)return state;
  let effects=cb.effects;
  if(rounds===null){
    if(!live.condition || !live.effect)return state;
    effects=effects.filter(e=>e.id!==live.effect!.id);
  }else if(live.effect){
    effects=effects.map(e=>e.id===live.effect!.id?{...e,remainingRounds:rounds}:e);
  }else{
    effects=[...effects,{id:newId,label:live.label,conditionId:live.condition!.id,remainingRounds:rounds}];
  }
  return {...state,combat:{...state.combat,combatants:state.combat.combatants.map(c=>c===cb?{...c,effects}:c)}};
}

// End just the selected source. Another timer can sustain the same condition.
export function endClockRow(state:CampaignState,row:ClockRow):CampaignState{
  const cb=state.combat.combatants.find(c=>c.id===row.cb.id&&c.tokenId===row.cb.tokenId&&c.referenceId===row.cb.referenceId);
  if(!state.combat.active||!cb)return state;
  const live=clockRows(state,[cb]).find(r=>r.effect?.id===row.effect?.id&&
    r.effect?.remainingRounds===row.effect?.remainingRounds&&r.condition?.id===row.condition?.id&&r.label===row.label);
  if(!live)return state;
  const effects=live.effect?cb.effects.filter(e=>e.id!==live.effect!.id):cb.effects;
  const id=live.condition?.id??live.effect?.conditionId;
  const strip=id&&!normalizeTimers(state,effects).some(e=>e.conditionId===id);
  const hero=cb.type==='character'?state.characters.find(h=>h.id===cb.referenceId):undefined;
  return {...state,
    combat:{...state.combat,combatants:state.combat.combatants.map(c=>c===cb?{...c,effects}:c)},
    characters:strip&&hero?state.characters.map(h=>h===hero?
      {...h,activeConditionIds:h.activeConditionIds.filter(x=>x!==id)}:h):state.characters,
    maps:strip&&id?state.maps.map(m=>({...m,tokens:m.tokens.map(t=>{
      const linked=hero&&t.type==='character'&&t.referenceId===hero.id;
      if(!linked&&(m.id!==state.activeMapId||!cb.tokenId||cb.tokenId!==t.id))return t;
      return expireTokenConditions(t,[id],state.compendium.conditions,hero?.activeConditionIds??t.activeConditionIds);
    })})):state.maps};
}
