import {createContext,useContext,useLayoutEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {Flag,MapPin,Undo2} from 'lucide-react';

type Point={x:number;y:number};
type Controls={targets:Record<string,string>;looking?:string;visit:(key:string)=>void};
const idle:Controls={targets:{},visit:()=>{}};
const ControlsContext=createContext(idle);
const PublishContext=createContext<(value:Controls)=>void>(()=>{});

export function MapVisitProvider({children}:{children:ReactNode}){
  const [controls,publish]=useState(idle);
  return <PublishContext.Provider value={publish}><ControlsContext.Provider value={controls}>
    {children}
  </ControlsContext.Provider></PublishContext.Provider>;
}

export function LocateAlly({id,name}:{id:string;name:string}){
  const controls=useContext(ControlsContext);
  if(!controls.targets['aid:'+id])return null;
  const looking=controls.looking==='aid:'+id;
  const label=looking?'Voltar à posição anterior no mapa':'Localizar '+name+' no mapa';
  return <button className="aid-locate" type="button" aria-label={label} title={label}
    onClick={()=>controls.visit('aid:'+id)}>{looking?<><Undo2/>Voltar</>:<MapPin/>}</button>;
}

export function LocateTurn({id,name}:{id?:string;name:string}){
  const controls=useContext(ControlsContext);
  const key='turn:'+id;
  if(!id||!controls.targets[key])return <Flag aria-hidden="true"/>;
  const looking=controls.looking===key;
  const label=looking?'Voltar à posição anterior no mapa':'Localizar '+name+' no mapa';
  return <button className="turn-locate" type="button" title={label} aria-label={label}
    aria-pressed={looking} onClick={()=>controls.visit(key)}>
    {looking?<Undo2/>:<MapPin/>}
  </button>;
}

type Lens={setZoom:(zoom:number)=>void;mapId:string;zoom:number;pan:Point;move:(p:Point)=>void;
  grid:RefObject<HTMLElement|null>;viewport:RefObject<HTMLElement|null>;targets:Record<string,string>};
type Visit={originZoom:number;mapId:string;zoom:number;origin:Point;destination:Point;key:string;token:string};

export function useMapVisit(lens:Lens){
  const publish=useContext(PublishContext);
  const [visit,setVisit]=useState<Visit>();
  const latest=useRef(lens);
  function restore(previous:Visit){
    latest.current.setZoom(previous.originZoom);
    latest.current.move(previous.origin);
    setVisit(undefined);
  }
  const key=JSON.stringify(lens.targets);
  useLayoutEffect(()=>{latest.current=lens});
  useLayoutEffect(()=>{
    // A manual pan, zoom, map change or another camera command supersedes the visit.
    if(visit&&(visit.mapId!==lens.mapId||visit.zoom!==lens.zoom||visit.destination!==lens.pan)){
      setVisit(undefined);
      return;
    }
    if(visit&&visit.key!=='signal'&&lens.targets[visit.key]!==visit.token){
      restore(visit);
    }
  },[visit,key,lens.mapId,lens.zoom,lens.pan]);
  useLayoutEffect(()=>{
    function look(id:string){
      const {grid,viewport,pan,move,mapId,zoom,targets}=latest.current;
      const token=targets[id];
      if(!token)return;
      if(visit?.key===id){
        restore(visit);
        return;
      }
      const miniature=grid.current?.querySelector<HTMLElement>('[data-voice-anchor="'+CSS.escape(token)+'"]');
      const frame=grid.current?.parentElement;
      const view=viewport.current?.getBoundingClientRect();
      if(!miniature||!frame||!view)return;
      const bounds=miniature.getBoundingClientRect();
      const matrix=new DOMMatrixReadOnly(getComputedStyle(frame).transform);
      const destination={
        x:Math.round(matrix.m41+(view.left+view.right-bounds.left-bounds.right)/2),
        y:Math.round(matrix.m42+(view.top+view.bottom-bounds.top-bounds.bottom)/2),
      };
      setVisit({mapId,zoom,originZoom:visit?.originZoom??zoom,origin:visit?.origin??pan,destination,key:id,token});
      move(destination);
    }
    publish({targets:latest.current.targets,looking:visit?.key,visit:look});
    return ()=>publish(idle);
  },[key,visit,publish]);
  // A transient signal may expire while the player is reading the map.
  // Keep the initial framing until they return or deliberately move the camera.
  function focusSignal(destination:Point,zoom=lens.zoom){
    lens.setZoom(zoom);
    setVisit({mapId:lens.mapId,zoom,originZoom:visit?.originZoom??lens.zoom,origin:visit?.origin??lens.pan,destination,key:'signal',token:''});
    lens.move(destination);
  }
  const back=visit?.key==='signal'?()=>restore(visit):undefined;
  return {visitingToken:visit?.token||undefined,focusSignal,back};
}
