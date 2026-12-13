import {useState} from 'react';
import {Hourglass, Infinity as Endless, Minus, Plus, Search, X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {clockRows,setTimer,type ClockRow} from '../shared/effectClock';
import {changeCondition,creatureTurn} from '../shared/creatureConditions';
import type {MapToken} from '../shared/types';
import {eventId} from '../utils/eventId';
import './creatureConditions.css';

const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export function CreatureConditions({token}:{token:MapToken}){
  const {campaign,updateCampaign}=useCampaignFields('campaign','updateCampaign');
  const [query,search]=useState('');
  const [duration,select]=useState('');
  const cb=creatureTurn(campaign,token);
  const active=new Set(token.activeConditionIds);
  const defs=campaign.compendium.conditions;
  const choices=defs.filter(c=>!active.has(c.id)&&normalize(c.name).includes(normalize(query)));
  const rows:ClockRow[]=cb?clockRows(campaign,[cb]):[];
  const rounds=cb&&duration?Number(duration):null;
  const invalid=rounds!==null&&(!Number.isSafeInteger(rounds)||rounds<1);

  function apply(id:string,add:boolean){
    const key=eventId('condition');
    updateCampaign(prev=>changeCondition(prev,campaign.activeMapId,token,id,add,add?rounds:null,key));
    if(add)select('');
  }
  function adjust(row:ClockRow,n:number|null){
    const key=eventId('timer');
    updateCampaign(prev=>prev.activeMapId===campaign.activeMapId&&creatureTurn(prev,token)?.id===row.cb.id
      ?setTimer(prev,row,n,key):prev);
  }

  return <section className="creature-conditions">
    {defs.filter(c=>active.has(c.id)).map(c=><div key={c.id} className="cc-active">
      <strong title={c.description}>{c.icon} {c.name}</strong>
      {rows.filter(r=>r.condition?.id===c.id).map(r=>{
        const n=r.effect?.remainingRounds;
        return n===undefined?<button type="button" key={c.id} onClick={()=>adjust(r,1)}>
          <Hourglass size={13}/> Limitar a 1 rodada</button>:
          <div key={r.effect?.id} className="cc-clock">
            <button type="button" disabled={n<=1} aria-label={'Encurtar '+c.name} onClick={()=>adjust(r,n-1)}><Minus size={13}/></button>
            <span>{n} {n===1?'rodada':'rodadas'}</span>
            <button type="button" aria-label={'Estender '+c.name} onClick={()=>adjust(r,n+1)}><Plus size={13}/></button>
            <button type="button" title="Manter a condição sem prazo" aria-label={'Tirar prazo de '+c.name} onClick={()=>adjust(r,null)}><Endless size={15}/></button>
          </div>;
      })}
      <button type="button" className="cc-end" aria-label={'Encerrar '+c.name} onClick={()=>apply(c.id,false)}><X size={13}/> Encerrar</button>
    </div>)}
    <details>
      <summary>Condições deste token <span>{active.size?active.size+' em vigor':'Adicionar'}</span></summary>
      <div className="cc-picker">
        <label><Search size={14}/><input type="search" placeholder="Buscar condição" aria-label="Buscar condição" value={query} onChange={e=>search(e.target.value)}/></label>
        {cb&&<><button type="button" aria-pressed={!duration} onClick={()=>select('')}><Endless size={15}/> Sem prazo</button>
          <label><input type="number" aria-label="Duração em rodadas" min={1} placeholder="—" value={duration} onChange={e=>select(e.target.value)}/> rodadas</label></>}
      </div>
      <p>{!cb?'Na iniciativa, você também pode definir a duração.':invalid?'Informe um número inteiro a partir de 1.':
        'O prazo diminui no início de cada turno desta criatura.'}</p>
      <div className="cc-options">
        {choices.map(c=><button key={c.id} type="button" disabled={invalid} title={c.description} onClick={()=>apply(c.id,true)}>{c.icon} {c.name}</button>)}
        {!choices.length&&<span>Nenhuma outra condição encontrada.</span>}
      </div>
    </details>
  </section>;
}
