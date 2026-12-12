import {createContext,useContext,useLayoutEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {MapPin,Undo2} from 'lucide-react';

type Point={x:number;y:number};
type Controls={heroes:string[];looking?:string;visit:(hero:string)=>void};
const idle:Controls={heroes:[],visit:()=>{}};
const ControlsContext=createContext(idle);
const PublishContext=createContext<(value:Controls)=>void>(()=>{});

export function RescueCameraProvider({children}:{children:ReactNode}){
  const [controls,publish]=useState(idle);
  return <PublishContext.Provider value={publish}><ControlsContext.Provider value={controls}>
    {children}
  </ControlsContext.Provider></PublishContext.Provider>;
}

export function LocateAlly({id,name}:{id:string;name:string}){
  const controls=useContext(ControlsContext);
  if(!controls.heroes.includes(id))return null;
  const looking=controls.looking===id;
  const label=looking?'Voltar à posição anterior no mapa':'Localizar '+name+' no mapa';
  return <button className="aid-locate" type="button" aria-label={label} title={label}
    onClick={()=>controls.visit(id)}>{looking?<><Undo2/>Voltar</>:<MapPin/>}</button>;
}

type Lens={mapId:string;zoom:number;pan:Point;move:(p:Point)=>void;
  grid:RefObject<HTMLElement|null>;viewport:RefObject<HTMLElement|null>;heroes:string[]};
type Visit={mapId:string;zoom:number;origin:Point;destination:Point;hero:string};

export function useRescueCamera(lens:Lens){
  const publish=useContext(PublishContext);
  const [visit,setVisit]=useState<Visit>();
  const latest=useRef(lens);
  const key=JSON.stringify(lens.heroes);
  useLayoutEffect(()=>{latest.current=lens});
  useLayoutEffect(()=>{
    // A manual pan, zoom, map change or another camera command supersedes the visit.
    if(visit&&(visit.mapId!==lens.mapId||visit.zoom!==lens.zoom||visit.destination!==lens.pan)){
      setVisit(undefined);
      return;
    }
    if(visit&&!lens.heroes.includes(visit.hero)){
      lens.move(visit.origin);
      setVisit(undefined);
    }
  },[visit,key,lens.mapId,lens.zoom,lens.pan]);
  useLayoutEffect(()=>{
    function look(hero:string){
      const {grid,viewport,pan,move,mapId,zoom,heroes}=latest.current;
      if(!heroes.includes(hero))return;
      if(visit?.hero===hero){
        move(visit.origin);
        setVisit(undefined);
        return;
      }
      const miniature=grid.current?.querySelector<HTMLElement>('[data-aid-hero="'+CSS.escape(hero)+'"]');
      const frame=grid.current?.parentElement;
      const view=viewport.current?.getBoundingClientRect();
      if(!miniature||!frame||!view)return;
      const bounds=miniature.getBoundingClientRect();
      const matrix=new DOMMatrixReadOnly(getComputedStyle(frame).transform);
      const destination={
        x:Math.round(matrix.m41+(view.left+view.right-bounds.left-bounds.right)/2),
        y:Math.round(matrix.m42+(view.top+view.bottom-bounds.top-bounds.bottom)/2),
      };
      setVisit({mapId,zoom,origin:visit?.origin??pan,destination,hero});
      move(destination);
    }
    publish({heroes:latest.current.heroes,looking:visit?.hero,visit:look});
    return ()=>publish(idle);
  },[key,visit,publish]);
  return visit?.hero;
}
