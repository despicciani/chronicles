import { useEffect, useRef, useState } from 'react';
import {RouteStops} from './MapRoute';
import {signalLifetime} from '../../shared/mapSignals';
import { Check,ArrowUp, Undo2, Eye, Footprints, MapPin, TriangleAlert, Users, X } from 'lucide-react';
import './signal-bank.css';
import type { MapPing } from '../../context/campaign/types';

const signals = {
  danger: {label:'Perigo',color:'#ff927a',Icon:TriangleAlert},
  inspect: {label:'Investigar',color:'#92d9fe',Icon:Eye},
  rally: {label:'Reagrupar',color:'#99efc0',Icon:Users},
  route: {label:'Por aqui',color:'#fcd28e',Icon:Footprints},
};
export type SignalPoint={mapId:string;x:number;y:number;left:number;top:number;color:string};
type Kind=keyof typeof signals;
export function SignalMenu({point,send,close,route}:{point:SignalPoint;route?:()=>void;send:(kind?:Kind)=>void;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal();},[]);
  return <dialog ref={ref} data-modal-overlay="true" className="v-signals" aria-label="Sinais do grupo"
    style={{left:Math.max(12,Math.min(innerWidth-282,point.left-135)),top:Math.max(12,Math.min(innerHeight-(route?305:248),point.top-118))}}
    onCancel={close} onKeyDown={e=>{
      e.stopPropagation();
      const kind=(Object.keys(signals) as Kind[])[Number(e.key)-1];
      if(kind)send(kind);else if(e.key==='5')route?.();
    }} onClick={e=>{if(e.currentTarget===e.target)close();}}>
    <section>
      <div className="v-line"><MapPin/>Sinalizar · {point.x+1}, {point.y+1}<button aria-label="Fechar" onClick={close}><X/></button></div>
      <div className="v-compass">{(Object.keys(signals) as Kind[]).map((kind,i)=>{
        const {Icon,label,color}=signals[kind];
        return <button data-signal={kind} key={kind} onClick={()=>send(kind)} style={{color}}><Icon/>{label}<kbd>{i+1}</kbd></button>;
      })}</div>
      <button className="v-simple" onClick={()=>send()}>Marcar ponto <kbd>Shift + clique</kbd></button>
      {route&&<button className="route-start" onClick={route}><Footprints size={15}/>Traçar rota <kbd>5</kbd></button>}
    </section>
  </dialog>;
}
function Answers({ping}:{ping:MapPing}){
  if(!ping.answers?.length)return null;
  return <small className="signal-answers" title={ping.answers.join(', ')}>
    <Check size={12}/> {ping.answers.slice(0,2).join(', ')}{ping.answers.length>2?' +'+(ping.answers.length-2):''}
  </small>;
}
export function SignalBadge({ping,cell,confirm}:{ping:MapPing;cell:number;confirm?:(id:string)=>void}) {
  const sig=ping.signal&&signals[ping.signal];
  if(!sig)return null;
  const position={left:(ping.x+.5)*cell,top:(ping.y+.5)*cell,color:sig.color,animationDuration:signalLifetime+'ms'};
  return <>
    <i aria-hidden="true" className="signal-point" style={position}/>
    <div className="v-beacon" data-signal={ping.signal} role="status" style={position}>
    <i className="signal-sand" aria-hidden="true"/>
    <sig.Icon/><span>{sig.label}<small>{ping.sender}</small><Answers ping={ping}/></span>
    {ping.canConfirm&&confirm&&<button type="button" className="signal-confirm" aria-pressed={!!ping.confirmed}
      aria-label={ping.confirmed?'Sinal confirmado':'Confirmar sinal de '+ping.sender}
      title={ping.confirmed?'Confirmação enviada':'Avisar '+ping.sender+' que você viu o sinal'}
      onMouseDown={e=>e.stopPropagation()} onMouseUp={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}
      onClick={e=>{e.stopPropagation();if(!ping.confirmed)confirm(ping.id)}}>
      <Check size={14}/>{ping.confirmed?'Visto':'Entendi'}
    </button>}
  </div></>;
}
type LocatorProps={
  pings:MapPing[];cell:number;scale:number;pan:{x:number;y:number};width:number;height:number;
  focus:(destination:{x:number;y:number})=>void;back?:()=>void;
};
export function SignalLocators({pings,cell,scale,pan,width,height,focus,back}:LocatorProps) {
  const trail=pings.find(p=>p.route);
  const [screen,resize]=useState(()=>({w:innerWidth,h:innerHeight}));
  useEffect(()=>{
    const refresh=()=>resize({w:innerWidth,h:innerHeight});
    window.addEventListener('resize',refresh);
    return ()=>window.removeEventListener('resize',refresh);
  },[]);
  const seen=new Set<string>();
  const anchors=pings.slice().reverse().flatMap(ping=>ping.route?.length
    ? [{ping:{...ping,...ping.route[0]},endpoint:'Início da trilha'},{ping,endpoint:'Fim da trilha'}]
    : [{ping,endpoint:''}]);
  const markers=anchors.flatMap(({ping,endpoint})=>{
    const destination={x:width/2-(ping.x+.5)*cell,y:height/2-(ping.y+.5)*cell};
    const dx=pan.x-destination.x,dy=pan.y-destination.y;
    if(Math.abs(dx)<=Math.max(40,screen.w/2-110)&&Math.abs(dy)<=Math.max(40,screen.h/2-145))return [];
    const key=JSON.stringify([ping.x,ping.y,ping.sender,endpoint||ping.signal]);
    if(seen.has(key))return [];
    seen.add(key);
    const sig=ping.signal&&signals[ping.signal];
    const label=endpoint||sig?.label||'Sinal';
    const title=label+' · '+ping.sender+' · '+(ping.x+1)+', '+(ping.y+1);
    const Icon=sig?.Icon||MapPin;
    return [{key,dx,dy,destination,ping,Icon,label,title,color:sig?.color||'#efcf91'}];
  });
  markers.sort((a,b)=>Number(b.ping.signal==='danger')-Number(a.ping.signal==='danger'));
  return <>
    {back&&<button type="button" className="signal-return" onClick={back} title="Voltar à posição anterior no mapa">
      <Undo2 size={15}/> Voltar à vista anterior
    </button>}
    {(['left','right'] as const).map(side=>{
      const items=markers.filter(({dx})=>side===(dx<0?'left':'right'));
      if(!items.length&&!(trail&&side==='left'))return null;
      return <div key={side} className="signal-bank" data-side={side} role="group" aria-label={'Sinais à '+(side==='left'?'esquerda':'direita')}>
        {side==='left'&&trail?.route&&<RouteStops key={trail.id} points={trail.route} scale={scale}
          visit={p=>focus({x:width/2-(p.x+.5)*cell,y:height/2-(p.y+.5)*cell})}/>}
        {items.map(({key,dx,dy,destination,ping,Icon,label,title,color})=>
          <button key={key} type="button" className="v-locator" data-signal={ping.signal} title={title} aria-label={'Centralizar · '+title}
            onClick={()=>focus(destination)} style={{color}}>
            <Icon/><span>{label}<small>{ping.sender}</small><Answers ping={ping}/></span>
            <ArrowUp style={{transform:'rotate('+(Math.atan2(dy,dx)+Math.PI/2)+'rad)'}}/>
          </button>)}
      </div>;
    })}
  </>;
}
