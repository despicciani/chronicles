import {AlertTriangle,ChevronRight,Crosshair,Flame,Heart,Scan,Shield,Move,Hourglass} from 'lucide-react';
import type {AbilityDef,CampaignState} from '../../shared/types';
import {abilityRollPlan} from '../../shared/abilityRollPlan';
import './abilityRollPreview.css';
import {AbilityRehearsal} from './AbilityRehearsal';

const icons={attack:Crosshair,save:Shield,damage:Flame,heal:Heart,area:Scan,move:Move,effect:Hourglass};

export function AbilityRollPreview({ability:a,book,patch}:{
  ability:AbilityDef;book:CampaignState['compendium'];patch:(next:Partial<AbilityDef>)=>void;
}){
  const {steps,notes,errors,conflict,useSave,passive}=abilityRollPlan(a,book.skills);
  return <section className="roll-plan" aria-label="Prévia da habilidade">
    <div aria-live="polite">
      {passive?'Passiva · sem ativação manual':errors.length?'Revise antes de usar':steps.length?'Como o herói resolve':'Sem rolagem automática'}
      {!errors.length&&!!steps.length&&<ol>{steps.map(({kind,label,value},i)=>{
        const Icon=icons[kind];
        return <li key={kind} data-kind={kind}>
          {i>0&&<ChevronRight size={13} aria-hidden/>}<Icon size={18} aria-hidden/>
          <div><small>{label}</small><strong>{kind==='effect'?book.conditions.find(c=>c.id===a.applyConditionId)?.name||value:kind==='damage'?value+' · '+a.damageType:value}</strong></div>
        </li>;
      })}</ol>}
      {[...errors,...notes].map(n=><p key={n}><AlertTriangle size={14} aria-hidden/>{n}</p>)}
    </div>
    {conflict&&<div className="roll-plan-actions">
      <button type="button" onClick={()=>patch({saveSkillId:'',saveDcFormula:''})}>Remover salvaguarda e CD</button>
      <button type="button" onClick={()=>patch({attackFormula:''})}>Remover acerto e usar salvaguarda</button>
    </div>}
    {useSave&&a.damageType&&a.damageFormula?.trim()&&<label>Se o alvo passar
      <select className="rpg-input" value={a.halfOnSuccess===false?'none':'half'}
        onChange={e=>patch({halfOnSuccess:e.target.value==='half'})}>
        <option value="half">Metade do dano</option><option value="none">Nenhum dano</option>
      </select>
    </label>}
    {!errors.length&&steps.some(s=>['attack','damage','heal','save','move'].includes(s.kind))&&<AbilityRehearsal key={a.id} ability={a}/>}
    {errors.length>0&&<small>Use até 100 dados por fórmula, de 1 a 10.000 faces. Exemplo · 2d6 + FOR</small>}
  </section>;
}
