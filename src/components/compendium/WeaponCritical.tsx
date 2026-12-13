import {Dices,RotateCcw} from 'lucide-react';
import type {ItemDef} from '../../shared/types';
import {criticalFaces,criticalFormula,criticalMultiplier,criticalOdds,criticalThreshold,hasCriticalDie} from '../../shared/criticalDice';
import {formatFormulaForDisplay} from '../../shared/rulesEngine';
import './weapon-critical.css';

type Props={item:ItemDef;disabled:boolean;patch:(changes:Partial<ItemDef>)=>void};

export function WeaponCritical({item,disabled,patch}:Props){
  const threshold=criticalThreshold(item.critRange);
  const multiplier=criticalMultiplier(item.critMultiplier);
  const base=item.damageFormula?.trim()||'';
  const critical=criticalFormula(base,multiplier);
  const odds=criticalOdds(threshold);
  const roll=hasCriticalDie(item.attackFormula);
  return <fieldset className="weapon-critical" disabled={disabled}>
    <legend><Dices size={16}/>Acerto crítico</legend>
    <div className="weapon-critical-settings">
      <label>Resultado no d20
        <select className="rpg-input" value={threshold} onChange={e=>patch({critRange:Number(e.target.value)})}>
          {[20,19,18,17,16,15].map(n=><option value={n} key={n}>{criticalFaces(n)}</option>)}
        </select>
      </label>
      <label>Dados de dano
        <select className="rpg-input" value={multiplier} onChange={e=>patch({critMultiplier:Number(e.target.value)})}>
          {[2,3,4].map(n=><option value={n} key={n}>×{n}</option>)}
        </select>
      </label>
      <button type="button" disabled={threshold===20&&multiplier===2} onClick={()=>patch({critRange:20,critMultiplier:2})}>
        <RotateCcw size={13}/>Usar 20 e ×2
      </button>
    </div>
    <div className="weapon-critical-values" aria-live="polite">
      <div><small>Normal</small><b>{base?formatFormulaForDisplay(base):'Sem dano'}</b></div>
      <div><small>Crítico</small><b>{base?formatFormulaForDisplay(critical):'Sem dano'}</b></div>
    </div>
    {roll?<div className="weapon-critical-odds">
      <span>Chance no d20</span>
      {([['Sem vantagem',odds.normal],['Vantagem',odds.advantage],['Desvantagem',odds.disadvantage]] as const)
        .map(([label,value])=><span key={label}>{label} <b>{value.toLocaleString('pt-BR')}%</b></span>)}
    </div>:<p>A fórmula de ataque precisa de 1d20 para ativar a faixa de crítico.</p>}
    <p>{base&&base===critical?'O dano é fixo. O multiplicador só afeta dados.':'Bônus fixos entram uma vez.'} Um ataque já aberto mantém os valores anteriores.</p>
  </fieldset>;
}
