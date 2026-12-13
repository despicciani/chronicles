import {ChevronDown, Dices} from 'lucide-react';
import type {CombatLogEntry} from '../shared/types';
import {duelImpact} from '../shared/duelImpact';
import './duelReceipt.css';

export function DuelReceipt({row,title}:{row:CombatLogEntry;title:string}){
  const roll=row.duelRoll;
  if(!roll||!row.eventId||!row.eventTargetId)return null;
  const result=duelImpact({...roll,id:row.eventId,defenderTokenId:row.eventTargetId},[row],false);
  const {hp,steps}=result;
  return <details className="duel-receipt">
    <summary>
      <Dices size={15}/><span>{title}</span>
      {roll.multiplier&&<strong>Crítico ×{roll.multiplier}</strong>}
      <ChevronDown size={13}/>
    </summary>
    <div>
      {roll.attack!==undefined&&<div>Acerto {roll.natural!==undefined&&'· d20 '+roll.natural}<b>{roll.attack}</b></div>}
      {roll.critical&&<em>{roll.critical}</em>}
      <div className="receipt-roll">{roll.formula}<b>= {roll.raw}</b></div>
      {!!roll.dice.length&&<ol aria-label="Dados da rolagem">{roll.dice.map((die,i)=>
        <li key={i} data-max={die.value===die.sides}>{die.value}<small>d{die.sides}</small></li>)}</ol>}
      {steps.map(step=><div key={step.kind}>{step.label}<b>{step.value}</b></div>)}
      {hp!==undefined&&<div className="receipt-net">Variação de PV<b>{hp>0?'+':''}{hp} PV</b></div>}
    </div>
  </details>;
}
