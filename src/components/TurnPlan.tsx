import { ArrowLeft, Bookmark, Flag, Trash2, X } from 'lucide-react';
import type {ReactNode} from 'react';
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
  subtitle:string;
  onClick:()=>void;
};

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
