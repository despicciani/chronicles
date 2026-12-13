import { useEffect, useState } from 'react';
import { Map as MapIcon, ChevronDown } from 'lucide-react';
import type { MapToken, TacticalMap } from '../../shared/types';

export type RadarCamera = {
  pan:{x:number;y:number}; cell:number; background:string;
  viewport:React.RefObject<HTMLElement|null>;
  visit:(position:{x:number;y:number})=>void;
};
type Dot = {name:string; id:string; token: MapToken; wounded:boolean};

export function RadarChart({camera,map,dots,active}:{
  camera:RadarCamera; map:TacticalMap; dots:Dot[]; active?:string;
}){
  const [size,setSize]=useState({w:0,h:0});
  const [expanded,setExpanded]=useState(true);
  useEffect(()=>{
    const viewport=camera.viewport.current;
    if(!viewport)return;
    const observer=new ResizeObserver(([entry])=>{
      setSize({w:entry.contentRect.width,h:entry.contentRect.height});
    });
    observer.observe(viewport);
    return ()=>observer.disconnect();
  },[camera.viewport]);
  const {gridWidth:w,gridHeight:h}=map;
  if(!(w>0&&h>0&&camera.cell>0))return null;
  // Keep the grid anchored at the map origin. Thin it by whole cells on large maps.
  const step=Math.max(1,Math.ceil(w/32),Math.ceil(h/12));
  const {cell,pan}=camera;
  const focused=dots.find(d=>d.id===active);
  return <div className="radar-chart">
    <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>
      <MapIcon size={14}/>Visão do mapa <small>{focused?focused.name:'Só minha câmera'}</small><ChevronDown size={14}/>
    </button>
    {expanded&&<div className="radar-field">
      <button type="button" className="radar-land" title={`Clique para olhar aqui · Grade a cada ${step} ${step===1?'casa':'casas'} · Losango indica até 50% de PV`}
        aria-label="Centralizar minha câmera no mapa" style={{aspectRatio:w/h,width:'min(100%, '+(104*w/h)+'px)',
          backgroundImage:camera.background?'url('+JSON.stringify(camera.background)+')':undefined}}
        onClick={e=>{
          const box=e.currentTarget.getBoundingClientRect();
          const x=e.detail?(e.clientX-box.left)/box.width:.5;
          const y=e.detail?(e.clientY-box.top)/box.height:.5;
          camera.visit({x:(.5-x)*w*cell,y:(.5-y)*h*cell});
        }}>
        <span className="radar-mesh" style={{backgroundSize:step/w*100+'% '+step/h*100+'%'}}/>
        <span className="radar-window" style={{
          left:(.5-(pan.x+size.w/2)/(w*cell))*100+'%',top:(.5-(pan.y+size.h/2)/(h*cell))*100+'%',
          width:size.w/(w*cell)*100+'%',height:size.h/(h*cell)*100+'%'}}/>
        {dots.map(({token,id,wounded})=>{
          const r=Math.max(1,token.size||1)/2;
          return <i key={id} data-wounded={wounded} data-active={active===id} style={{
            left:'clamp(4px, '+(token.x+r)/w*100+'%, 100% - 4px)',
            top:'clamp(4px, '+(token.y+r)/h*100+'%, 100% - 4px)'}}/>;
        })}
      </button>
    </div>}
  </div>;
}
