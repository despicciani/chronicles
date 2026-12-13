import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,ChevronsUp,HandHelping,X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {helpRecipients} from '../../shared/combatManeuvers';
import {maskHiddenNameForRole} from '../../shared/rulesEngine';
import type {MapToken,TacticalMap} from '../../shared/types';
import {TokenPortrait} from '../TokenPortrait';
import './aid-picker.css';

export function useAidPicker(map:TacticalMap|undefined,blocked:boolean){
  const {campaign:c,role,pendingAid:q,cancelAid,confirmAid,showTacticalAlert}=useCampaignFields(
    'campaign','role','pendingAid','cancelAid','confirmAid','showTacticalAlert');
  const helper=q&&map?.id===q.mapId?map.tokens.find(t=>t.id===q.helperId):undefined;
  const allies=useMemo(()=>map&&helper?helpRecipients(c,map,helper,role==='gm'):[],[c,helper,map,role]);
  const [hover,setHover]=useState<string>();
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    setHover(undefined);
    if(!q)return;
    if(!helper||blocked){cancelAid();return;}
    const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!lock.current){e.stopPropagation();cancelAid();}};
    window.addEventListener('keydown',esc,true);
    return ()=>window.removeEventListener('keydown',esc,true);
  },[q,!!helper,blocked,cancelAid]);
  if(!q||!helper||blocked)return null;
  const name=(t:MapToken)=>maskHiddenNameForRole(t.name,role,c,t.id);
  const choose=async(t:MapToken)=>{
    if(lock.current)return;
    if(!allies.some(a=>a.token.id===t.id))return showTacticalAlert('Escolha um aliado destacado.');
    if(t.helpedNextAttack)return showTacticalAlert('Este aliado já tem ajuda.');
    lock.current=true;
    setBusy(true);
    try{
      const error=await confirmAid({...q,allyId:t.id,revision:t.aidRevision??0});
      if(error)showTacticalAlert(error);
      else showTacticalAlert(name(t)+' recebeu vantagem no próximo ataque.');
    }finally{lock.current=false;setBusy(false);}
  };
  const panel=<div className="v-aim-lane">
    <section className="v-aid" aria-label="Escolher aliado" onMouseDown={e=>e.stopPropagation()}>
      <header>
        <div><HandHelping size={23}/></div>
        <div><strong>Ajudar</strong><small>{name(helper)} · 1 ação</small></div>
        <button aria-label="Cancelar ajuda" disabled={busy} onClick={cancelAid}><X size={16}/></button>
      </header>
      <p>{!allies.length?'Aproxime-se de um aliado vivo e à vista.':
        allies.every(a=>a.token.helpedNextAttack)?'Todos os aliados próximos já têm ajuda.':
        'Escolha no mapa ou aqui quem ganha vantagem no próximo ataque.'}</p>
      <div className="v-aid-roster">
        {allies.map(({token:t,distance,hero},i)=>
          <button key={t.id} type="button" disabled={!!t.helpedNextAttack||busy} data-ally={t.id}
            style={{animationDelay:Math.min(i,5)*45+'ms'}} onClick={()=>choose(t)}
            onFocus={()=>setHover(t.id)} onBlur={()=>setHover(undefined)}
            onPointerEnter={()=>setHover(t.id)} onPointerLeave={()=>setHover(undefined)}>
            <TokenPortrait name={name(t)} imageUrl={hero?.portraitUrl||t.imageUrl} playerColor={hero?.playerColor||t.color}
              frameStyle={hero?.tokenFrameStyle||t.frameStyle} sizePx={34}/>
            <span><b>{name(t)}</b><small>{t.helpedNextAttack?'Já tem ajuda':distance.toLocaleString('pt-BR')+' m'}</small></span>
            {t.helpedNextAttack?<Check size={16}/>:<ChevronsUp size={18}/>}
          </button>)}
      </div>
    </section>
  </div>;
  return {panel,choose,cancel:()=>{if(!busy)cancelAid();},ring:(t:MapToken)=>
    allies.some(a=>a.token.id===t.id)&&!t.helpedNextAttack?
      <svg className="v-aid-ring" data-focus={hover===t.id} viewBox="0 0 80 80" aria-hidden>
        <circle cx="40" cy="40" r="34" fill="none" stroke="#0c1e1d" strokeWidth="5"/>
        <circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" strokeWidth="2"/>
        {[0,90,180,270].map(a=><path key={a} transform={'rotate('+a+' 40 40)'} d="M33 1L40 7L47 1L40 4Z" fill="#ffe2a2" stroke="#31291d"/>)}
      </svg>:null};
}

export function AidMark(){
  return <span className="v-aid-mark" title="Ajuda · Vantagem no próximo ataque" aria-label="Vantagem por ajuda">
    <ChevronsUp size={14} strokeWidth={2.6}/>
  </span>;
}
