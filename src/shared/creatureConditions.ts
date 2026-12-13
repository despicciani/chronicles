import type {CampaignState,MapToken} from './types';
import {clockRows,setTimer} from './effectClock';

export function creatureTurn(state:CampaignState,token:MapToken){
  if(state.combat.active)return state.combat.combatants.find(c=>c.tokenId===token.id && c.type!=='character');
}

export function changeCondition(state:CampaignState,mapId:string,token:MapToken,id:string,
  add:boolean,rounds:number|null,event:string):CampaignState {
  if(state.activeMapId!==mapId)return state;
  const map=state.maps.find(m=>m.id===mapId);
  const live=map?.tokens.find(t=>t.id===token.id&&t.type===token.type&&t.referenceId===token.referenceId);
  if(!map||!live||live.type==='character'||!state.compendium.conditions.some(d=>d.id===id))return state;
  const ids=live.activeConditionIds??[];
  if(ids.includes(id)===add)return state;
  const cb=creatureTurn(state,live);
  const activeConditionIds=add?[...ids,id]:ids.filter(x=>x!==id);
  const next={...state,maps:state.maps.map(m=>m!==map?m:{...map,tokens:map.tokens.map(t=>t!==live?t:{...t,activeConditionIds})})};
  if(!add && cb){
    const removed=new Set(clockRows(state,[cb]).filter(r=>r.condition?.id===id).map(r=>r.effect?.id));
    return {...next,combat:{...state.combat,combatants:state.combat.combatants.map(c=>c!==cb?c:
      {...c,effects:c.effects.filter(e=>!removed.has(e.id))})}};
  }
  if(!add||rounds===null)return next;
  if(!cb)return state;
  const row=clockRows(next,[cb]).find(r=>r.condition?.id===id);
  if(!row)return state;
  const timed=setTimer(next,row,rounds,event);
  return timed===next?state:timed;
}
