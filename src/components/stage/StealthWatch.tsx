import {useEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {Eye,EyeOff,Moon,Castle,Sun,BrickWall} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import type {TacticalMap,MapToken} from '../../shared/types';
import {hidePreview,hidingPlace} from '../../shared/stealth';
import {getCombatantActionsRemaining,getCombatantBonusActionsRemaining} from '../../shared/rulesEngine';
import {TokenPortrait} from '../TokenPortrait';
import './stealth-watch.css';

export function StealthWatch({map,token,reveal,layer,locate,cell}:{
  map:TacticalMap;token:MapToken;reveal:()=>void;cell:number;
  layer:RefObject<HTMLDivElement|null>;locate:(other:MapToken,size:number)=>void;
}){
  const [trace,setTrace]=useState<string>();
  const menu=useRef<HTMLElement>(null);
  useEffect(()=>{
    const details=menu.current?.closest('details');
    const clear=()=>setTrace(undefined);
    details?.addEventListener('toggle',clear);
    return ()=>details?.removeEventListener('toggle',clear);
  },[token.id,token.stealthTotal!=null]);
  const {campaign:c,role,performCombatManeuver}=useCampaignFields('campaign','role','performCombatManeuver');
  const {cb,cost}=useMemo(()=>hidePreview(c,map,token),[c,map,token]);
  const place=useMemo(()=>hidingPlace(c,map,token),[c,map,token]);
  const active=token.stealthTotal!=null;
  if(!active&&(!cb||!c.combat.active))return null;
  const {cover,shadow,observers,reason}=place;
  const wait=role!=='gm'&&cb!==c.combat.combatants[c.combat.currentTurnIndex];
  const used=cb&&(cost==='Bônus'?getCombatantBonusActionsRemaining(cb):getCombatantActionsRemaining(cb))<1;
  const hint=wait?'Aguarde seu turno.':used?'Ação já usada.':reason;
  const Terrain=cover?Castle:shadow?Moon:Sun;
  const focus=role==='gm'&&observers.find(o=>o.other.id===trace);
  return <section className="v-stealth" ref={menu}>
    {focus&&layer.current&&createPortal(
      <ObserverTrace key={focus.other.id} from={token} sight={focus} cell={cell}/>,layer.current)}
    <header>
      <svg viewBox="0 0 54 54" width="48" height="48" aria-hidden>
        <circle cx="27" cy="27" r="21" fill="#09171e" stroke="#766249"/>
        <circle cx="27" cy="27" r="24" fill="none" stroke="#bf995c" strokeDasharray="1 5.28"/>
        <path d="M7 27Q27 4 47 27Q27 50 7 27Z" fill="#153138" stroke="currentColor"/>
        <g><circle cx="27" cy="27" r="8" fill="#71bdb2"/><path d="M27 19Q21 27 27 35Q33 27 27 19" fill="#061019"/><circle cx="30" cy="24" r="2" fill="white"/></g>
        <path d="M27 0L30 6L27 12L24 6ZM27 42L30 48L27 54L24 48Z" fill="currentColor"/>
      </svg>
      <div><strong>Furtividade</strong><small><Terrain size={13}/>{cover&&shadow?'Abrigo escuro':cover?'Cobertura':shadow?'Na sombra':'Sem cobertura'}</small></div>
      {active&&<b key={token.stealthTotal}>{token.stealthTotal}</b>}
    </header>
    {role==='gm'&&observers.length>0&&<div className="vw-list">
      {observers.map(({other,otherSize,pp,adjacent,blocked,detected},i)=>{
        const Icon=blocked?BrickWall:active&&!detected?EyeOff:Eye;
        return <button type="button" key={other.id} title={'Localizar '+other.name+' só na sua tela'}
          onPointerEnter={()=>setTrace(other.id)} onPointerLeave={()=>setTrace(undefined)}
          onFocus={()=>setTrace(other.id)} onBlur={()=>setTrace(undefined)}
          onClick={()=>locate(other,otherSize)} style={{animationDelay:Math.min(i,6)*45+'ms'}}>
          <TokenPortrait name={other.name} imageUrl={other.imageUrl} playerColor={other.color} sizePx={28}/>
          <span className="vw-identity"><strong>{other.name}</strong><small>PP {pp}{adjacent?' · Perto':''}</small></span>
          <span data-alert={!blocked&&(active?detected:adjacent)}><Icon size={14}/>{blocked?'Parede':!active?'À vista':detected?'Percebeu':'Não viu'}</span>
        </button>;
      })}
    </div>}
    <p>{active?'Vantagem contra quem tiver Percepção Passiva abaixo de '+token.stealthTotal+'.':hint||'Supere a Percepção Passiva dos inimigos.'}</p>
    <button type="button" disabled={!active&&!!hint} onClick={active?reveal:()=>performCombatManeuver('hide',token.id)}>
      {active?<><Eye size={15}/> Revelar</>:<><EyeOff size={15}/> Esconder-se · {cost}</>}
    </button>
  </section>;
}

type Sight=ReturnType<typeof hidingPlace>['observers'][number];
function ObserverTrace({from,sight,cell}:{from:MapToken;sight:Sight;cell:number}){
  const {other,size,otherSize,blocked,detected}=sight;
  const x=(other.x+otherSize/2)*cell,y=(other.y+otherSize/2)*cell;
  const dx=(from.x+size/2)*cell-x,dy=(from.y+size/2)*cell-y;
  const range=Math.hypot(dx,dy);
  const rad=cell*otherSize*.54;
  const unseen=from.stealthTotal!=null&&!detected;
  const hue=blocked?'#c1b9a6':detected?'#ffac82':unseen?'#96e4d7':'#efce89';
  return <svg className="v-watch-trace" width="100%" height="100%" aria-hidden style={{color:hue}}>
    <g transform={'translate('+x+' '+y+')'}>
      <g transform={'rotate('+Math.atan2(dy,dx)*180/Math.PI+')'}>
        {!blocked&&range>rad+cell*size/2&&<>
          <line x1={rad} x2={range-cell*size/2} stroke="#090e16" strokeWidth="4" opacity=".7"/>
          <line x1={rad} x2={range-cell*size/2} stroke="currentColor" strokeWidth="2" strokeDasharray="7 7"/>
        </>}
      </g>
      <circle r={rad} fill="none" stroke="#070c10" strokeWidth="4"/>
      <circle r={rad} fill="none" stroke="currentColor" strokeWidth="2"/>
      {[45,135,225,315].map(a=><path key={a} transform={'rotate('+a+') translate('+rad+' 0)'} d="M-4 0L4 -5L13 0L4 5Z" fill="currentColor" stroke="#12191d"/>)}
      <g transform={'translate(0 '+(rad+15)+')'}>
        <path d="M-18 0Q0 -18 18 0Q0 18 -18 0Z" fill="#091519" stroke="currentColor" strokeWidth="1.6"/>
        {blocked?<path d="M-6 0H6M0 -6V0M-4 0V5M4 0V5" stroke="currentColor" strokeWidth="2"/>:<circle r="4" fill="currentColor"/>}
        {unseen&&!blocked&&<><path d="M-10 -9L10 9" stroke="#091519" strokeWidth="6"/><path d="M-10 -9L10 9" stroke="currentColor" strokeWidth="2"/></>}
      </g>
    </g>
  </svg>;
}

export function VeilBreak({hidden}:{hidden:boolean}){
  const wasHidden=useRef(hidden);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    const show=wasHidden.current&&!hidden;
    wasHidden.current=hidden;
    if(!show){setVisible(false);return;}
    setVisible(true);
    const timer=window.setTimeout(()=>setVisible(false),900);
    return ()=>window.clearTimeout(timer);
  },[hidden]);
  if(hidden||!visible)return null;
  return <span className="v-veil-break" title="Fim da furtividade">
    <Eye size={14}/> Revelado
  </span>;
}
