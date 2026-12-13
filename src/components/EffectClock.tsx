import {AlarmClockOff, Check, Hourglass, Minus, Plus, X} from 'lucide-react';
import {useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {clockRows, setTimer, type ClockRow} from '../shared/effectClock';
import type {Combatant} from '../shared/types';

function Duration({row,apply}:{row:ClockRow;apply:(rounds:number|null)=>void}){
  const initial=row.effect?.remainingRounds;
  const [value,set]=useState(String(initial??1));
  const rounds=Number(value);
  const valid=Number.isSafeInteger(rounds)&&rounds>0;
  const changed=initial!==rounds;
  return <form onSubmit={e=>{e.preventDefault();if(valid&&changed)apply(rounds)}}>
    <button type="button" title="Menos uma rodada" disabled={!valid||rounds<=1} onClick={()=>set(String(rounds-1))}><Minus size={13}/></button>
    <input aria-label={'Rodadas de '+row.label} inputMode="numeric" value={value} onFocus={e=>e.target.select()}
      onChange={e=>{if(/^\d{0,6}$/.test(e.target.value))set(e.target.value)}}/>
    <button type="button" title="Mais uma rodada" disabled={rounds>=999999} onClick={()=>set(String(rounds+1))}><Plus size={13}/></button>
    <button type="submit" disabled={!valid||!changed} title={initial?'Salvar duração':'Iniciar contagem'}><Check size={15}/></button>
    {row.condition && initial && <button type="button" title="Retirar contagem e manter a condição" onClick={()=>apply(null)}><AlarmClockOff size={14}/></button>}
  </form>;
}

export function EffectClock({visible,displayName}:{visible:Combatant[];displayName:(cb:Combatant)=>string}){
  const {campaign,role,updateCampaign,myCharacter}=useCampaignFields('campaign','role','updateCampaign','myCharacter');
  const [mine,filter]=useState(false);
  const [open,setOpen]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const title=useId();
  const rows=clockRows(campaign,visible);
  const soon=rows.filter(r=>r.effect?.remainingRounds===1).length;
  const list=mine&&myCharacter?rows.filter(r=>r.cb.referenceId===myCharacter.id||r.cb.controlledByCharacterId===myCharacter.id):rows;
  if(!rows.length&&!open)return null;
  const gm=role==='gm';
  return <>
    <button type="button" className="clock-trigger" data-urgent={!!soon} aria-haspopup="dialog"
      title={'Duração dos efeitos · '+soon+' com uma rodada restante'} onClick={()=>{setOpen(true);dialog.current?.showModal()}}>
      <Hourglass size={15}/>{soon>0&&<b>{soon}</b>}
    </button>
    {createPortal(<dialog ref={dialog} aria-labelledby={title} className="effect-clock"
      onClose={()=>setOpen(false)} onKeyDown={e=>e.stopPropagation()}
      onClick={e=>{e.stopPropagation();if(e.target===dialog.current)dialog.current.close()}}>
      {open&&<section>
        <header>
          <Hourglass size={20}/>
          <h2 id={title}>Duração dos efeitos</h2>
          <button type="button" title="Fechar" onClick={()=>dialog.current?.close()}><X size={17}/></button>
        </header>
        <div className="clock-info">
          <span>A contagem diminui no início do turno de cada alvo.</span>
          {myCharacter&&!gm&&<button type="button" aria-pressed={mine} onClick={()=>filter(!mine)}>Só os meus</button>}
        </div>
        <ol>
        {!list.length&&<li>Nenhum efeito ativo.</li>}
        {list.map(row=>{
          const {cb,condition,effect,label}=row;
          const tick=condition?.tickEffect;
          const save=condition?.endOfTurnSave;
          const n=effect?.remainingRounds;
          const details=gm||condition?.publicToPlayers||cb.referenceId===myCharacter?.id&&!!myCharacter;
          const first=n===1;
          const duration=first?'Até o próximo turno':n?n+' rodadas':'Sem contagem';
          return <li key={JSON.stringify([cb.id,effect?.id,condition?.id,n])} data-urgent={first} data-clock-id={cb.id}>
            <div>
              <strong>{displayName(cb)}</strong>
              <span>{label}</span>
              {details&&tick?.formula.trim()&&<small>{tick.trigger==='start'?'Início':'Fim'} · {tick.mode==='heal'?'Cura':'Dano'} {tick.formula}</small>}
              {details&&save?.skillId&&<small>Fim · {campaign.compendium.skills.find(s=>s.id===save.skillId)?.name||'Salvaguarda'} CD {save.dc||12}</small>}
            </div>
            <div>
              <b>{duration}</b>
              {gm&&<Duration row={row} apply={rounds=>{
                const id='clock-'+crypto.randomUUID();
                updateCampaign(prev=>setTimer(prev,row,rounds,id));
              }}/>}
            </div>
          </li>;
        })}
        </ol>
        {gm&&<footer><Check size={14}/> Salvar duração <AlarmClockOff size={14}/> Manter sem contagem</footer>}
      </section>}
    </dialog>,document.body)}
  </>;
}
