import type {CampaignState,ConditionDef,Character} from './types';
import {computeCharacterStats,evaluateFormula} from './rulesEngine';

export interface TickSource {
  conditionId:string;
  phase:'start'|'end';
  round:number;
}

export function turnTicks(state:CampaignState,ids:string[],phase:TickSource['phase'],round:number,hero?:Character){
  const stats=hero?computeCharacterStats(hero,state):undefined;
  return [...new Set(ids)].flatMap(conditionId=>{
    const rule=state.compendium.conditions.find(c=>c.id===conditionId)?.tickEffect;
    if(rule?.trigger!==phase || !rule.formula.trim())return [];
    const heal=rule.mode==='heal';
    return [{
      source:{conditionId,phase,round},
      amount:Math.max(1,evaluateFormula(rule.formula,stats,hero).total),
      heal,type:heal?'Cura':rule.damageType||'Dano',
    }];
  });
}

export function tickLabel(source:{name:string;phase:TickSource['phase'];round:number}){
  return source.name+' · '+(source.phase==='start'?'Início':'Fim')+' do turno · R'+source.round;
}

// Derive the description from the table's rules, after the HP change has been settled.
export function tickReceipt(conditions:ConditionDef[],source:TickSource|undefined,heal:boolean,
  amount:number,hpDelta:number,absorbed:number,damageCalculation?:string){
  if(!source || !Number.isSafeInteger(source.round) || source.round<1)return;
  const condition=conditions.find(c=>c.id===source.conditionId);
  const rule=condition?.tickEffect;
  if(!rule || !condition || rule.trigger!==source.phase || (rule.mode==='heal')!==heal)return;
  const restored=Math.max(0,hpDelta);
  const lost=Math.max(0,-hpDelta);
  const unused=Math.max(0,amount-restored);
  const summary=heal ? (restored?'recuperou +'+restored+' PV':'já estava com os PV cheios')
    : (lost?'perdeu '+lost+' PV':'não perdeu PV')+(absorbed?' · '+absorbed+(absorbed===1?' absorvido por PV temporário':' absorvidos por PV temporários'):'');
  const prefix=rule.formula.trim()===String(amount)?'':rule.formula+' → ';
  const detail=prefix+(heal?amount+' de cura → '+restored+' PV recuperados'+
    (unused?' · '+unused+' de cura excedente':''):damageCalculation||summary);
  return {turnEffect:{name:condition.name,phase:source.phase,round:source.round},summary,detail};
}
