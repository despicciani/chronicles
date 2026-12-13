import { useEffect, useRef } from 'react';
import { Eye, Footprints, MapPin, TriangleAlert, Users, X } from 'lucide-react';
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
        return <button key={kind} onClick={()=>send(kind)} style={{color}}><Icon/>{label}<kbd>{i+1}</kbd></button>;
      })}</div>
      <button className="v-simple" onClick={()=>send()}>Marcar ponto <kbd>Shift + clique</kbd></button>
      {route&&<button className="route-start" onClick={route}><Footprints size={15}/>Traçar rota <kbd>5</kbd></button>}
    </section>
  </dialog>;
}
export function SignalBadge({ping,cell}:{ping:MapPing;cell:number}) {
  const sig=ping.signal&&signals[ping.signal];
  if(!sig)return null;
  return <div className="v-beacon" role="status" style={{left:(ping.x+.5)*cell,top:(ping.y+.5)*cell,color:sig.color}}>
    <sig.Icon/><span>{sig.label}<small>{ping.sender}</small></span>
  </div>;
}
export function SignalLocator({ping,cell,pan,width,height,focus}:{ping:MapPing;cell:number;pan:{x:number;y:number};width:number;height:number;focus:()=>void}) {
  const dx=(ping.x+.5)*cell-width/2+pan.x;
  const dy=(ping.y+.5)*cell-height/2+pan.y;
  const rx=Math.max(40,innerWidth/2-168),ry=Math.max(40,innerHeight/2-155);
  const scale=Math.max(Math.abs(dx)/rx,Math.abs(dy)/ry);
  if(scale<=1)return null;
  const sig=ping.signal&&signals[ping.signal];
  const Icon=sig?.Icon||MapPin;
  return <button className="v-locator" title="Centralizar neste sinal" onClick={focus}
    style={{left:innerWidth/2+dx/scale,top:innerHeight/2+dy/scale,color:sig?.color||ping.color}}>
    <Icon/>{sig?.label||ping.sender}<b style={{transform:'rotate('+Math.atan2(dy,dx)+'rad)'}}>➤</b>
  </button>;
}
