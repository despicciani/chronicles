import type {CampaignState,Combatant,UserRole} from './types';
import {normalizeTimers,advanceTimers} from './effectClock';
import {groundSurface,surfaceFormula} from './groundSurface';
import {expireTokenConditions} from './flight';
import {computeDarknessLitCells} from './mapLighting';
import {seesInitiative} from './initiativeVisibility';

export type TurnStep={kind:'damage'|'heal'|'save'|'expire'|'rain'|'land';name:string;detail:string};
export type TurnPhase={phase:'start'|'end';cb:Combatant;steps:TurnStep[]};

// Read the rules, never evaluate a roll or create a prompt while hovering.
export function turnPreview(state:CampaignState,role:UserRole,heroId?:string):TurnPhase[]{
  const {combat,compendium}=state;
  const map=state.maps.find(m=>m.id===state.activeMapId);
  const current=combat.combatants[combat.currentTurnIndex];
  if(!combat.active||!map||!current)return [];
  const nextIndex=(combat.currentTurnIndex+1)%combat.combatants.length;
  const next=role!=='gm'&&combat.privateSuccessor?undefined:combat.combatants[nextIndex];
  const round=combat.round+(nextIndex===0?1:0);
  if(next&&combat.revisitedTurns?.includes(round+'/'+next.id))return [];
  const result:TurnPhase[]=[];
  function add(cb:Combatant|undefined,phase:TurnPhase['phase']){
    if(!cb||!map)return;
    const token=map.tokens.find(t=>t.id===cb.tokenId||
      (cb.type==='character'&&cb.referenceId&&t.type==='character'&&t.referenceId===cb.referenceId));
    if(!token||!seesInitiative(cb,token,role,heroId))return;
    const mine=!!heroId&&((cb.type==='character'&&cb.referenceId===heroId)||cb.controlledByCharacterId===heroId);
    if(role!=='gm'&&!mine)return;
    const hero=cb.type==='character'?state.characters.find(h=>h.id===cb.referenceId):undefined;
    const ids=new Set((cb.type==='character'?hero?.activeConditionIds:token.activeConditionIds)??[]);
    const steps:TurnStep[]=[];
    let body=token;
    if(phase==='start'){
      const {ended}=advanceTimers(normalizeTimers(state,cb.effects));
      const removed=ended.flatMap(e=>e.conditionId?[e.conditionId]:[]);
      if(removed.length)body=expireTokenConditions(token,removed,compendium.conditions,[...ids]);
      for(const timer of ended){
        if(timer.conditionId&&!ids.delete(timer.conditionId))continue;
        const name=compendium.conditions.find(d=>d.id===timer.conditionId)?.name||timer.label;
        steps.push({kind:'expire',name,detail:'Encerra'});
      }
      if((token.elevationMeters||0)>0&&!body.elevationMeters){
        steps.push({kind:'land',name:'Pouso',detail:'Sem dano de queda'});
      }
    }
    if(cb.hp>0){
      const saves:TurnStep[]=[];
      for(const id of ids){
        const condition=compendium.conditions.find(d=>d.id===id);
        if(!condition)continue;
        const tick=condition.tickEffect,save=condition.endOfTurnSave;
        if(tick?.trigger===phase&&tick.formula.trim()){
          const detail=tick.mode==='heal'?'Cura '+tick.formula:'Dano '+tick.formula+(tick.damageType?' · '+tick.damageType:'');
          steps.push({kind:tick.mode,name:condition.name,detail});
        }
        if(phase==='end'&&save?.skillId){
          const skill=compendium.skills.find(s=>s.id===save.skillId)?.name||'Salvaguarda';
          saves.push({kind:'save',name:condition.name,detail:skill+' · CD '+(save.dc||12)});
        }
      }
      steps.push(...saves);
      if(phase==='start'){
        const lit=role==='player'&&map.darknessEnabled&&map.elementalSurfaces
          ?computeDarknessLitCells(map,state.settings.gridSquareMeters||1.5,state,role,heroId):null;
        const kind=groundSurface(map,body,[body],key=>role==='gm'||
          ((!map.fogEnabled||!!map.revealedCells?.includes(key))&&(!lit||lit.has(key))));
        if(kind==='fire'||kind==='acid')steps.push({kind:'damage',name:kind==='fire'?'Piso em chamas':'Ácido no chão',detail:'Dano '+surfaceFormula(kind,map.surfaceConfig)});
        const wet=compendium.conditions.find(c=>/molhad/i.test(c.name)||c.id==='cond-molhado')?.id||'cond-molhado';
        if(map.weatherEffectsEnabled&&map.weather==='rain'&&!ids.has(wet))steps.push({kind:'rain',name:'Chuva',detail:'Molhado'});
      }
    }
    if(steps.length)result.push({cb,phase,steps});
  }
  add(current,'end');
  add(next,'start');
  return result;
}
