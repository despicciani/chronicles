import {ATTACK_RANGE_OPTIONS} from '../shared/rulesEngine';
import {attackRange,linkedRange} from '../shared/attackRange';
import type {CampaignState,MonsterAttack} from '../shared/types';

export function AttackRangeField({range,disabled,change,linked,attack,name}:{
  range?:string;disabled:boolean;change:(value:string)=>void;
  linked?:CampaignState['compendium'];attack?:MonsterAttack;name?:string;
}){
  const source=linked&&attack?linkedRange(attack,linked):undefined;
  const actual=source||range||'';
  const inferred=attackRange(actual,name||attack?.name);
  return <label className="flex items-center gap-2 text-xs col-span-full">
    <span>{source?'Alcance em Regras':'Alcance'}</span>
    <select className="rpg-input py-1 min-w-0 flex-1" disabled={disabled||!!source}
      title={source?'Altere o alcance na habilidade ou arma vinculada em Regras':'Alcance do ataque'}
      value={actual} onChange={event=>change(event.target.value)}>
      {!actual&&<option value="">Automático · {inferred.meters.toLocaleString('pt-BR')} m</option>}
      {actual&&!(ATTACK_RANGE_OPTIONS as readonly string[]).includes(actual)&&<option value={actual}>{actual}</option>}
      {ATTACK_RANGE_OPTIONS.map(value=><option key={value}>{value}</option>)}
    </select>
  </label>;
}
