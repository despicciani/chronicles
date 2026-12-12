import { ArrowLeft, Bookmark, Check, Trash2, X } from 'lucide-react';
import type {ReactNode} from 'react';
import type {CampaignState, Character} from '../shared/types';
import {checkCharacterResource} from '../shared/abilityResources';

type Choice={
  key:string;
  title:string;
  icon:ReactNode;
  disabled:boolean;
  selected:boolean;
  reason?:string;
  costLabel?:string;
  subtitle:string;
  amount?:number;
  resource?:string;
  onClick:()=>void;
};

export function TurnPlan({slots,keys,hero,campaign,turn,change,close}:{
  slots:Choice[]; keys:string[]; hero:Character; campaign:CampaignState;
  turn:boolean; change:(keys:string[])=>void;close:()=>void;
}) {
  const entries=keys.map(key=>slots.find(s=>s.key===key));
  const totals=new Map<string,number>();
  for (const entry of entries) {
    if (!entry?.amount || entry.amount<=0) continue;
    const id=entry.resource||'mp';
    totals.set(id,(totals.get(id)||0)+entry.amount);
  }
  return <section className="v-plan" data-turn={turn} aria-label="Plano pessoal">
    <header><Bookmark/>{turn?'Seu turno':'Plano pessoal'}<span>{keys.length}/3</span>
      {keys.length>0&&<button title="Limpar plano" onClick={()=>change([])}><Trash2/>Limpar</button>}
    </header>
    {!keys.length?<p>Marque até três opções com a bandeira. Só você vê o plano. Nada é gasto até usar a ação.</p>:<>
      <ol>{entries.map((s,i)=><li key={keys[i]}>
        <button type="button" disabled={!s||s.disabled} aria-label={s?.title||'Indisponível'}
          title={s?.reason||s?.costLabel||s?.subtitle} onClick={()=>{if(s&&!s.disabled){close();s.onClick();}}}>
          {s?.icon}<span>{s?.title||'Indisponível'}<small>{s?.selected?'Cancelar mira':s?.reason||s?.costLabel||s?.subtitle}</small></span>
        </button>
        <div>
          {i>0&&<button aria-label={'Mover para antes · '+s?.title} onClick={()=>{
            const next=keys.slice();[next[i],next[i-1]]=[next[i-1],next[i]];change(next);
          }}><ArrowLeft/></button>}
          <button aria-label={'Retirar do plano · '+s?.title} onClick={()=>change(keys.filter((_,idx)=>idx!==i))}><X/></button>
        </div>
      </li>)}</ol>
      <footer>{[...totals].map(([id,amount])=>{
        const label=id==='mp'?campaign.settings.resourceShort:id==='hp'?'PV':campaign.compendium.customResources?.find(r=>r.id===id)?.shortName||id;
        const status=checkCharacterResource(hero,amount,id,campaign);
        return <strong key={id} data-missing={!status.ok} title={status.ok?'Custo total previsto':status.error}>{amount} {label}{status.ok?'':' · insuficiente'}</strong>;
      })}<span><Check/>Uso manual · sem reserva</span></footer>
    </>}
  </section>;
}
