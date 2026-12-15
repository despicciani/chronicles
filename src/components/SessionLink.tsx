import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {BookOpen, X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';

function Beacon(){
  return <svg className="v-rejoin-beacon" viewBox="0 0 320 88" aria-hidden="true">
    <defs>
      <linearGradient id="beacon-light"><stop stopColor="#ffe1a0" stopOpacity=".8"/><stop offset="1" stopColor="#d09a55" stopOpacity="0"/></linearGradient>
    </defs>
    <g fill="none" stroke="currentColor">
      <path opacity=".45" d="M21 68h77l9-5 10 2 9-6 9 1 12-6M173 54l17 8 9-2 10 5 11-2 7 5h72M78 74h63m40 0h62M123 80h74"/>
      <path d="M132 70l9-6 8-1 5-35h12l5 35 8 1 9 6zM152 28h16M154 26v-8h12v8M150 17l10-8 10 8zM160 5v4M152 48l16-11M151 56l18-11"/>
      <path stroke="#fff1bf" strokeWidth="3" d="M160 20v5"/>
    </g>
    <path className="v-beam" fill="url(#beacon-light)" d="M166 21L305 2v42L166 24z"/>
    <g transform="translate(320 0) scale(-1 1)"><path className="v-beam" fill="url(#beacon-light)" d="M166 21L305 2v42L166 24z"/></g>
  </svg>;
}

function Rejoining({since,attempt,syncing,joining,leave}:{joining?:boolean;since:number;attempt:number;syncing:boolean;leave:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [now,setNow]=useState(Date.now);
  const [confirm,setConfirm]=useState(false);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    const tick=window.setInterval(()=>setNow(Date.now()),1000);
    return ()=>{window.clearInterval(tick);dialog.close();};
  },[]);
  return <dialog className="v-rejoin" ref={ref} data-modal-overlay="true" aria-labelledby="link-title"
    onCancel={e=>{e.preventDefault();setConfirm(false);}} onKeyDown={e=>e.stopPropagation()}>
    <Beacon/>
    <h2 id="link-title" aria-live="polite">{joining?'Entrando na mesa':confirm?'Voltar ao menu?':syncing?'Sincronizando a mesa':'Reconectando à mesa'}</h2>
    <p>{joining?'Aguardando a confirmação da ficha pelo servidor da mesa.':confirm?'Você precisará entrar na sala novamente.':'Os comandos ficam em pausa até a mesa confirmar a sua volta.'}</p>
    <small>{Math.max(0,Math.floor((now-since)/1000))} s · {attempt ? 'Tentativa ' + attempt : joining ? 'Sincronizando' : 'Conexão interrompida'}</small>
    {joining ? <button onClick={leave}>Cancelar entrada</button> : confirm ? <><button onClick={()=>setConfirm(false)}>Continuar tentando</button> <button onClick={leave}>Sair da mesa</button></>
      : <button onClick={()=>setConfirm(true)}>Voltar ao menu</button>}
  </dialog>;
}

export function SessionLink({onChronicle}:{onChronicle:()=>void}){
  const {recovery,leaveLink,dismissRecovery}=useCampaignFields('recovery','leaveLink','dismissRecovery');
  const dismiss=useRef(dismissRecovery);
  dismiss.current=dismissRecovery;
  useEffect(()=>{
    if(recovery?.phase!=='back')return;
    const timer=window.setTimeout(()=>dismiss.current(),recovery.changes.length?16000:5000);
    return ()=>window.clearTimeout(timer);
  },[recovery]);
  if(!recovery)return null;
  if(recovery.phase!=='back')return <Rejoining since={recovery.since} attempt={recovery.attempt}
    joining={recovery.joining} syncing={recovery.phase==='syncing'} leave={leaveLink}/>;
  return <aside className="v-rejoined" role="status">
    <button className="v-link-close" aria-label="Dispensar resumo" onClick={dismissRecovery}><X size={16}/></button>
    <strong>De volta à mesa</strong>
    <div>{recovery.location}</div>
    {!!recovery.changes.length && <><p>{recovery.changes.join('  ·  ')}</p>
      <button onClick={()=>{dismissRecovery();onChronicle();}}><BookOpen size={15}/> Abrir Crônica</button></>}
  </aside>;
}
