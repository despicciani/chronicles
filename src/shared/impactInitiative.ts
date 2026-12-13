import type {CampaignState,CombatState,ConditionDef} from './types';
import {applyBg3ReviveActionPenalty} from './rulesEngine';

type Hit={
  mapId?:string; tokenId:string; characterId?:string; delta:number;
  revive:boolean; condition?:ConditionDef; duration?:number; eventId?:string; breakFocus?:boolean;
};

// A delayed hit belongs to its original encounter, even while that map is paused.
export function impactInitiative(state:CampaignState,hit:Hit){
  const mapId=hit.mapId??state.activeMapId;
  const apply=(combat:CombatState):CombatState=>{
    if(!combat.active)return combat;
    const combatants=combat.combatants.map((cb,index)=>{
      const matches=hit.characterId?cb.type==='character'&&cb.referenceId===hit.characterId:cb.tokenId===hit.tokenId;
      if(!matches)return cb;
      const hp=Math.max(0,Math.min(cb.maxHp,cb.hp+hit.delta));
      const cond=hit.condition;
      const effects=cond?[...cb.effects.filter(e=>e.conditionId!==cond.id),{
        id:'eff-'+crypto.randomUUID(),label:cond.name,conditionId:cond.id,
        remainingRounds:hit.duration||3,sourceName:'Combate',sourceEventId:hit.eventId,
      }]:cb.effects;
      const next={...cb,hp,effects,...(hit.breakFocus?{concentratingSpell:null}:{})};
      return hit.revive&&cb.hp<=0&&hp>0?applyBg3ReviveActionPenalty(next,index===combat.currentTurnIndex):next;
    });
    return {...combat,combatants};
  };
  if(mapId===state.activeMapId)return {combat:apply(state.combat)};
  const paused=state.pausedMapCombats?.[mapId];
  return paused?{pausedMapCombats:{...state.pausedMapCombats,[mapId]:apply(paused)}}:{};
}
