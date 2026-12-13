import type {CampaignState,Character,Combatant,MapToken,ConditionDef} from './types';
import {normalizeTimers} from './effectClock';

export type TokenEffect={id:string;name:string;condition?:ConditionDef;rounds:number[];start?:string;end?:string;save?:string};

export function tokenEffects(c:CampaignState,t:MapToken,hero:Character|null|undefined,cb:Combatant|undefined,details:boolean){
  const ids=new Set(hero?.activeConditionIds??t.activeConditionIds??[]);
  const rows:TokenEffect[]=[];
  for(const id of ids){
    const condition=c.compendium.conditions.find(d=>d.id===id);
    if(!condition)continue;
    const row:TokenEffect={id,name:condition.name,condition,rounds:[]};
    if(details||condition.publicToPlayers){
      const tick=condition.tickEffect;
      if(tick?.formula)row[tick.trigger]=(tick.mode==='heal'?'Cura ':'Dano ')+tick.formula+(tick.damageType?' · '+tick.damageType:'');
      const save=condition.endOfTurnSave;
      if(save?.skillId)row.save=(c.compendium.skills.find(s=>s.id===save.skillId)?.name||'Salvaguarda')+' · CD '+(save.dc||12);
    }else if(condition.endOfTurnSave?.skillId)row.save='Salvaguarda';
    rows.push(row);
  }
  for(const effect of normalizeTimers(c,cb?.effects||[])){
    if(effect.conditionId&&!ids.has(effect.conditionId))continue;
    let row=effect.conditionId?rows.find(r=>r.id===effect.conditionId):undefined;
    if(!row){
      row={id:'timer-'+effect.id,name:effect.label,rounds:[]};
      rows.push(row);
    }
    if(effect.remainingRounds>0)row.rounds.push(effect.remainingRounds);
  }
  for(const row of rows)row.rounds.sort((a,b)=>a-b);
  return rows.sort((a,b)=>(a.rounds[0]??Infinity)-(b.rounds[0]??Infinity));
}
