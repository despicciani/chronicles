import {Crown,EyeOff,MapPin,SkipForward,Swords,X} from 'lucide-react';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {formatSigned,maskHiddenNameForRole} from '../shared/rulesEngine';
import {seesInitiative} from '../shared/initiativeVisibility';
import {OrnateFrame} from './OrnateFrame';
import {TokenPortrait} from './TokenPortrait';
import './initiative-register.css';

export function InitiativeCeremonyOverlay(){
  const {initiativeCeremony}=useCampaignFields('initiativeCeremony');
  return initiativeCeremony?<Register key={initiativeCeremony.id}/>:null;
}

function Register(){
  const {campaign,role,myCharacter,showInitiativeCeremony}=useCampaignFields('campaign','role','myCharacter','showInitiativeCeremony');
  const [stage,setStage]=useState<'rolling'|'revealed'|'sorted'>(()=>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches?'sorted':'rolling');
  const roster=useRef<HTMLDivElement>(null);
  const dismiss=useRef<HTMLButtonElement>(null);
  const prior=useRef(new Map<string,number>());
  const sorted=stage==='sorted', rolling=stage==='rolling';
  const close=()=>showInitiativeCeremony(null);
  const {combat}=campaign;
  const acting=combat.combatants[combat.currentTurnIndex];
  const seats=useMemo(()=>{
    const tokens=new Map(campaign.maps.find(m=>m.id===campaign.activeMapId)?.tokens.map(t=>[t.id,t]));
    return combat.combatants.flatMap(cb=>{
      const token=cb.tokenId?tokens.get(cb.tokenId):undefined;
      if(!seesInitiative(cb,token,role,myCharacter?.id))return [];
      const hero=cb.type==='character'?campaign.characters.find(h=>h.id===cb.referenceId):undefined;
      return [{cb,name:maskHiddenNameForRole(cb.name,role,campaign,cb.tokenId),
        mine:role==='player'&&!!hero&&hero.id===myCharacter?.id,
        image:hero?.portraitUrl||token?.imageUrl,frame:hero?.tokenFrameStyle||token?.frameStyle}];
    });
  },[campaign,combat,role,myCharacter?.id]);
  const order=sorted?seats:[...seats].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const active=seats.find(s=>s.cb.id===acting?.id);
  const mine=seats.findIndex(s=>s.mine);
  const natural=seats.some(s=>s.cb.d20Roll===1||s.cb.d20Roll===20);

  function sort(){
    roster.current?.querySelectorAll<HTMLElement>('[data-seat]').forEach(row=>prior.current.set(row.dataset.seat!,row.offsetTop));
    setStage('sorted');
  }
  useEffect(()=>{
    if(sorted)return;
    const reveal=setTimeout(()=>setStage('revealed'),950);
    const finish=setTimeout(sort,1550);
    return ()=>{clearTimeout(reveal);clearTimeout(finish)};
  },[sorted]);
  useLayoutEffect(()=>{
    if(!sorted)return;
    const animations:Animation[]=[];
    roster.current?.querySelectorAll<HTMLElement>('[data-seat]').forEach(row=>{
      const start=prior.current.get(row.dataset.seat!);
      if(start!==undefined&&start!==row.offsetTop)animations.push(row.animate(
        [{transform:'translateY('+(start-row.offsetTop)+'px)'},{transform:'none'}],
        {duration:360,easing:'cubic-bezier(.2,.75,.25,1)'}));
    });
    prior.current.clear();
    return ()=>animations.forEach(a=>a.cancel());
  },[sorted]);
  useEffect(()=>{
    const previous=document.activeElement;
    dismiss.current?.focus({preventScroll:true});
    const escape=(e:KeyboardEvent)=>{
      if(e.key==='Tab'){
        const buttons=dismiss.current?.closest('.muster')?.querySelectorAll<HTMLButtonElement>('button');
        if(buttons?.length){
          const first=buttons[0],last=buttons[buttons.length-1];
          if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
          if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
        }
      }
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();showInitiativeCeremony(null)}
    };
    window.addEventListener('keydown',escape,true);
    return ()=>{
      window.removeEventListener('keydown',escape,true);
      if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});
    };
  },[showInitiativeCeremony]);
  function findMe(){
    const list=roster.current, row=list?.querySelector<HTMLElement>('[data-mine=true]');
    if(!list||!row)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollTo({top:row.offsetTop-(list.clientHeight-row.offsetHeight)/2,behavior:reduced?'instant':'smooth'});
    if(!reduced)row.animate([{boxShadow:'inset 0 0 0 1px #acdcd2'},{boxShadow:'inset 0 0 0 1px transparent'}],{duration:950});
  }

  return <div className="muster" data-modal-overlay="true" role="dialog" aria-modal="true" aria-labelledby="initiative-heading">
    <OrnateFrame accentColor="#bc9559" cornerSize={18} className="initiative-register animate-herald-unfurl">
      <button type="button" className="muster-close" aria-label="Fechar no meu dispositivo" title="Fechar · Esc" onClick={close}><X/></button>
      <header>
        <small><Swords/> Combate · Rodada {combat.round}</small>
        <h2 id="initiative-heading">Ordem de iniciativa</h2>
        <p role="status">{rolling?'Rolando iniciativa…':!sorted?'Resultados dos dados':
          active?<>Em turno · <b>{active.name}</b></>:acting?'Em turno · Combatente oculto':'Sem combatentes'}</p>
      </header>
      <div className="initiative-register-list" ref={roster} data-phase={stage}>
        {order.map(({cb,name,mine,image,frame},index)=>{
          const current=sorted&&acting?.id===cb.id;
          const face=cb.d20Roll;
          const following=order[index+1]?.cb;
          const wonTie=sorted&&following?.initiative===cb.initiative&&face&&face!==20&&
            following.d20Roll&&following.d20Roll!==1&&face>following.d20Roll;
          const bonus=cb.initBonus??(cb.initiative-(face??cb.initiative));
          return <div data-seat={cb.id} key={cb.id} data-first={current} data-mine={mine}>
            <span className="muster-place">{current?<Crown aria-label="Em turno"/>:sorted?(index+1)+'º':'·'}</span>
            <TokenPortrait name={name} sizePx={38} imageUrl={image} playerColor={cb.color}
              frameStyle={frame||(cb.type==='character'?'gold':'crimson')}/>
            <div className="muster-name">
              <strong title={name}>{name}</strong>
              <small>{mine&&<b>Você</b>}{cb.isHidden&&<span><EyeOff/> {role==='gm'?'Oculto':'Descoberto'}</span>}
                {!!wonTie&&<span>Desempate pelo d20</span>}{!rolling&&face===20&&<span>20 natural</span>}{!rolling&&face===1&&<span>1 natural</span>}</small>
            </div>
            <div className="muster-roll" data-natural={!rolling?face:undefined}>
              <span className="muster-die" aria-label={rolling?'Rolando d20':'d20 · '+(face??'—')}>
                <svg viewBox="0 0 40 44" aria-hidden><path d="M20 1 39 11V33L20 43 1 33V11Z"/>
                  <path d="M20 1 15 9 1 11 7 28 1 33 12 34 20 43 28 34 39 33 33 28 39 11 25 9Z"/></svg>
                <b>{rolling?'·':face??'—'}</b>
              </span>
              <span>{formatSigned(bonus)}</span><strong>{rolling?'…':cb.initiative}</strong>
            </div>
          </div>;
        })}
        {!seats.length&&<p className="muster-empty">Nenhum combatente à vista.</p>}
      </div>
      {natural&&!rolling&&<p className="muster-rule">No d20, o 20 natural vem antes dos demais e o 1 natural fica por último.</p>}
      <footer>
        {!sorted?<button type="button" className="muster-jump" onClick={sort}><SkipForward/> Ver ordem</button>:
          mine>=0?<button type="button" className="muster-jump" onClick={findMe}><MapPin/> Meu lugar · {mine+1}º</button>:
          <span>{seats.length} {seats.length===1?'participante':'participantes'}</span>}
        <button type="button" ref={dismiss} className="rpg-btn-primary" onClick={close}>Ir para o mapa</button>
      </footer>
    </OrnateFrame>
  </div>;
}
