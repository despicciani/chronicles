import {AlarmClockOff, Search, CircleX, Check, Hourglass, Minus, Plus, X} from 'lucide-react';
import {useId,useRef,useState,useImperativeHandle,type Ref} from 'react';
import {createPortal} from 'react-dom';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {clockRows,endClockRow, setTimer, type ClockRow} from '../shared/effectClock';
import {searchText} from '../utils/searchText';
import './effectClock.css';
import type {CampaignState,Combatant} from '../shared/types';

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

export type ClockHandle={show:(id?:string)=>void};
export function EffectStrip({campaign,cb,name,onOpen}:{campaign:CampaignState;cb:Combatant;name:string;onOpen:()=>void}){
  const rows=clockRows(campaign,[cb]);
  if(!rows.length)return null;
  const first=rows[0],n=first.effect?.remainingRounds;
  return <button type="button" className="effect-strip" data-urgent={n===1} aria-haspopup="dialog"
    aria-label={'Consultar efeitos de '+name} title={rows.map(r=>r.label+(r.effect?' · '+r.effect.remainingRounds+'r':'')).join(' · ')}
    onClick={e=>{e.stopPropagation();onOpen()}}>
    <i>{first.condition?.icon||<Hourglass size={12}/>}</i><span>{first.label}</span>
    {n!==undefined&&<b>{n}r</b>}{rows.length>1&&<small>+{rows.length-1}</small>}
  </button>;
}

export function EffectClock({visible,displayName,control}:{control:Ref<ClockHandle>;visible:Combatant[];displayName:(cb:Combatant)=>string}){
  const {campaign,role,updateCampaign,myCharacter}=useCampaignFields('campaign','role','updateCampaign','myCharacter');
  const [mine,filter]=useState(false);
  const [open,setOpen]=useState(false);
  const [focus,choose]=useState('');
  const [query,search]=useState('');
  const [urgent,limit]=useState(false);
  const [ending,confirm]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  const title=useId();
  const rows=clockRows(campaign,visible);
  const soon=rows.filter(r=>r.effect?.remainingRounds===1).length;
  const term=searchText(query);
  const owned=(cb:Combatant)=>!!myCharacter&&(cb.referenceId===myCharacter.id||cb.controlledByCharacterId===myCharacter.id);
  const list=rows.filter(r=>(!focus||r.cb.id===focus)&&(!mine||owned(r.cb))&&(!urgent||r.effect?.remainingRounds===1)
    &&(!term||searchText(displayName(r.cb)+' '+r.label).includes(term)));
  function reset(){filter(false);limit(false);choose('');search('');confirm('')}
  function show(id=''){reset();choose(id);setOpen(true);dialog.current?.showModal()}
  useImperativeHandle(control,()=>({show}));
  const selected=visible.find(c=>c.id===focus);
  if(!rows.length&&!open)return null;
  const gm=role==='gm';
  return <>
    <button type="button" className="clock-trigger" data-urgent={!!soon} aria-haspopup="dialog"
      title={'Duração dos efeitos · '+soon+' com uma rodada restante'} onClick={()=>show()}>
      <Hourglass size={15}/>{soon>0&&<b>{soon}</b>}
    </button>
    {createPortal(<dialog ref={dialog} aria-labelledby={title} className="effect-clock"
      onClose={()=>{if(!dialog.current?.open)setOpen(false)}} onKeyDown={e=>e.stopPropagation()}
      onClick={e=>{e.stopPropagation();if(e.target===dialog.current)dialog.current.close()}}>
      {open&&<section>
        <header>
          <Hourglass size={20}/>
          <h2 id={title}>Duração dos efeitos</h2>
          <button type="button" title="Fechar" onClick={()=>dialog.current?.close()}><X size={17}/></button>
        </header>
        <div className="clock-info">
          <span>A contagem diminui no início do turno de cada alvo.</span>
          {myCharacter&&!gm&&<button type="button" aria-pressed={mine} onClick={()=>{filter(!mine);choose('');confirm('')}}>Só os meus</button>}
        </div>
        <div className="clock-tools">
          <label><Search size={14}/><input type="search" placeholder="Nome ou condição" aria-label="Buscar efeito" value={query}
            onChange={e=>{search(e.target.value);confirm('')}}/></label>
          <button type="button" aria-pressed={urgent} onClick={()=>{limit(!urgent);confirm('')}}>Última rodada</button>
          {focus&&<button type="button" className="clock-target" onClick={()=>{choose('');confirm('')}}>{selected?displayName(selected):'Fora de combate'} <X size={13}/></button>}
        </div>
        <ol key={JSON.stringify([mine,focus,query,urgent])}>
        {!list.length&&<li>Nenhum efeito encontrado. <button type="button" onClick={reset}>Ver todos</button></li>}
        {list.map(row=>{
          const {cb,condition,effect,label}=row;
          const tick=condition?.tickEffect;
          const save=condition?.endOfTurnSave;
          const n=effect?.remainingRounds;
          const details=gm||condition?.publicToPlayers||owned(cb);
          const first=n===1;
          const shared=condition&&effect&&rows.some(other=>other.cb===cb&&other.condition===condition&&other.effect!==effect);
          const duration=first?'Até o próximo turno':n?n+' rodadas':'Sem contagem';
          const key=JSON.stringify([cb.id,effect?.id,condition?.id,n,label]);
          return <li key={key} data-urgent={first} data-clock-id={cb.id}>
            <div>
              {!focus&&<span>{displayName(cb)}</span>}
              <strong>{condition?.icon} {label}</strong>
              {details&&condition?.description&&<p>{condition.description}</p>}
              {details&&tick?.formula.trim()&&<small>{tick.trigger==='start'?'Início':'Fim'} · {tick.mode==='heal'?'Cura':'Dano'} {tick.formula}</small>}
              {details&&save?.skillId&&<small>Fim · {campaign.compendium.skills.find(s=>s.id===save.skillId)?.name||'Salvaguarda'} CD {save.dc||12}</small>}
            </div>
            <div>
              <b>{duration}</b>
              {gm&&ending===key?<div className="clock-confirm">
                <small>{shared?'Encerrar só esta contagem?':'Encerrar este efeito?'}</small>
                <button type="button" onClick={()=>confirm('')}>Voltar</button>
                <button type="button" className="clock-end" onClick={()=>{confirm('');updateCampaign(prev=>endClockRow(prev,row))}}>Encerrar</button>
              </div>:gm&&<><Duration row={row} apply={rounds=>{
                const id='clock-'+crypto.randomUUID();
                updateCampaign(prev=>setTimer(prev,row,rounds,id));
              }}/>
                <button type="button" className="clock-end" aria-label={'Encerrar '+label+' de '+displayName(cb)} onClick={()=>confirm(key)}><CircleX size={13}/>Encerrar</button></>}
            </div>
          </li>;
        })}
        </ol>
        {gm&&<footer><Check size={14}/> Salvar duração <AlarmClockOff size={14}/> Manter sem contagem</footer>}
      </section>}
    </dialog>,document.body)}
  </>;
}
