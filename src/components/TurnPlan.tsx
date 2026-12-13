import { ArrowLeft, Bookmark, ChevronDown, Flag, Trash2, X } from 'lucide-react';
import type {ReactNode} from 'react';
import {WeaponTrainingWarning} from './WeaponTrainingWarning';
import type {CampaignState, Character, Combatant} from '../shared/types';
import {planCost,previewTurn,type PlannedStep} from '../shared/turnPlan';

type Choice=PlannedStep & {
  key:string;
  title:string;
  icon:ReactNode;
  disabled:boolean;
  selected:boolean;
  reason?:string;
  costLabel?:string;
  facts?:{hint:string};
  subtitle:string;
  imageUrl?:string;
  untrained?:boolean;
  description?:string;
  tooltip:string;
  onClick:()=>void;
};

// Shortcuts reflect what is available now, independent of the hypothetical order in the planner.
export function PlanShortcuts({hero,campaign,slots,keys,resolve,edit,fold}:{
  hero:Character;campaign:CampaignState;
  slots:Choice[];keys:string[];resolve:(url:string)=>string;edit:()=>void;fold:()=>void;
}){
  return <nav className="v-plan-rail" aria-label="Atalhos do plano">
    <button type="button" aria-label="Editar plano" title="Editar plano · A" onClick={edit}><Flag/></button>
    {keys.map(key=>{
      const s=slots.find(slot=>slot.key===key);
      if(!s)return <button type="button" key={key} onClick={edit} className="v-plan-pick">
        <span>Indisponível<small>Editar plano</small></span></button>;
      const cost=s.costLabel||s.subtitle;
      const missing=s.disabled && s.amount && !s.blocked
        ? planCost(hero,campaign,s.resource||'mp',s.amount).warning : undefined;
      const detail=missing||s.reason||(s.weapon && s.costLabel ? cost+' · '+s.subtitle : cost);
      return <button type="button" className="v-plan-pick" key={key} disabled={s.disabled}
        aria-label={s.title+' · '+detail+(s.untrained?' · Desvantagem por falta de proficiência':'')}
        data-skill-name={s.title} data-skill-facts={s.facts?.hint} data-skill-cost={cost} data-skill-detail={s.description||s.tooltip}
        data-skill-reason={s.reason} onClick={s.onClick}>
        {s.imageUrl?<img src={resolve(s.imageUrl)} alt=""/>:s.icon}
        <span>{s.title}<small>{detail}</small></span>
        {s.untrained&&<WeaponTrainingWarning iconOnly/>}
      </button>;
    })}
    <button type="button" aria-label="Recolher plano" title="Recolher plano" onClick={fold}><ChevronDown/></button>
  </nav>;
}

export function TurnPlan({slots,keys,hero,campaign,current,change,close}:{
  slots:Choice[]; keys:string[]; hero:Character; campaign:CampaignState;
  current?:Combatant; change:(keys:string[])=>void;close:()=>void;
}) {
  const turn=!!current;
  const entries=keys.map(key=>slots.find(s=>s.key===key));
  const {totals,warnings}=previewTurn(entries,hero,campaign,hero.hp>0?current:undefined);
  return <section className="v-plan" data-turn={turn} aria-label="Plano pessoal">
    <header><Bookmark/>{turn?'Seu turno':'Plano pessoal'}<span>{keys.length}/3</span>
      {keys.length>0&&<button title="Limpar plano" onClick={()=>change([])}><Trash2/>Limpar</button>}
    </header>
    {!keys.length?<p>Marque até três opções com a bandeira. Só você vê o plano. Nada é gasto até usar a ação.</p>:<>
      <ol>{entries.map((s,i)=><li key={keys[i]} data-conflict={!!warnings[i]}>
        <button type="button" disabled={!s||s.disabled} aria-label={s?.title||'Indisponível'}
          title={s?.reason||s?.costLabel||s?.subtitle} onClick={()=>{if(s&&!s.disabled){close();s.onClick();}}}>
          {s?.icon}<span>{s?.title||'Indisponível'}<small>{s?.selected?'Cancelar mira':s?.reason||s?.costLabel||s?.subtitle}</small>
            {warnings[i]&&<em><Flag aria-hidden/> {warnings[i]}</em>}</span>
        </button>
        <div>
          {i>0&&<button aria-label={'Mover para antes · '+s?.title} onClick={()=>{
            const next=keys.slice();[next[i],next[i-1]]=[next[i-1],next[i]];change(next);
          }}><ArrowLeft/></button>}
          <button aria-label={'Retirar do plano · '+s?.title} onClick={()=>change(keys.filter((_,idx)=>idx!==i))}><X/></button>
        </div>
      </li>)}</ol>
      <footer>{[...totals].map(([id,amount])=>{
        const {label,available,warning,title}=planCost(hero,campaign,id,amount);
        return <strong key={id} data-missing={!!warning} title={title}>
          {label&&<>{amount} / {available} {label}</>}{warning&&label?' · ':''}{warning}
        </strong>;
      })}<span role="status">{warnings.some(Boolean)?'Nesta ordem · conflito de custos':turn?'Previsão · sem reserva':'Custos · fora do turno'}</span></footer>
    </>}
  </section>;
}
