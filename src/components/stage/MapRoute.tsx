import {useEffect,useRef,useState} from 'react';
import {Footprints,Undo2,X} from 'lucide-react';
import {maxStops,routeLifetime,type Waypoint} from '../../shared/mapRoute';
import './map-route.css';

export function RouteGuide({points,cell,draft=false,blocked=false}:{points:Waypoint[];cell:number;draft?:boolean;blocked?:boolean}){
  const center=(n:number)=>(n+.5)*cell;
  const line=points.map(p=>center(p.x)+','+center(p.y)).join(' ');
  return <svg className="map-route" data-draft={draft} data-blocked={blocked} aria-label={draft?'Prévia da rota':'Rota do mestre'}
    style={{animationDuration:routeLifetime+'ms'}} width="100%" height="100%">
    <polyline points={line} fill="none" stroke="#120d0a" strokeWidth="5" strokeLinejoin="round"/>
    <polyline className="route-flow" points={line} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="7 6" strokeLinecap="round"/>
    {points.map((p,i)=><g key={i} transform={'translate('+center(p.x)+' '+center(p.y)+')'}>
      {i===points.length-1&&<circle r={15} stroke="currentColor" fill="none" opacity=".75"/>}
      <circle r={11} fill="#191410" stroke="currentColor" strokeWidth="1.5"/>
      <text textAnchor="middle" dy=".35em" fill="currentColor">{i+1}</text>
    </g>)}
  </svg>;
}

type Props={points:Waypoint[];blocked:boolean;undo:()=>void;cancel:()=>void;share:()=>Promise<number>;finish:(count:number)=>void};
export function RouteToolbar({points,blocked,undo,cancel,share,finish}:Props){
  const [sending,setSending]=useState(false);
  const [failed,setFailed]=useState(false);
  const toolbar=useRef<HTMLElement>(null);
  const alive=useRef(false);
  const pending=useRef(false);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);
  useEffect(()=>{setFailed(false);toolbar.current?.focus({preventScroll:true});},[points]);
  const ready=points.length>1&&!blocked;
  async function send(){
    if(!ready||pending.current)return;
    pending.current=true;setSending(true);
    const count=await share();
    if(!alive.current)return;
    if(count>=0){finish(count);return;}
    pending.current=false;setSending(false);setFailed(true);
  }
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(!(e.key==='Escape'||e.key==='Backspace'||e.key==='Enter')||e.repeat||
        document.querySelector('dialog[open],[data-modal-overlay=true]')||
        (e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable=true]')))return;
      if(e.key==='Enter'&&e.target instanceof Element&&e.target.closest('button'))return;
      e.preventDefault();e.stopPropagation();
      if(pending.current)return;
      if(e.key==='Escape')cancel();
      else if(e.key==='Enter')void send();
      else undo();
    }
    window.addEventListener('keydown',key,true);
    return ()=>window.removeEventListener('keydown',key,true);
  });
  return <aside ref={toolbar} tabIndex={-1} aria-busy={sending} className="route-tools" aria-label="Traçar rota">
    <div><Footprints size={18}/><strong>Traçar rota</strong><span>{points.length}/{maxStops}</span>
      <button type="button" onClick={cancel} disabled={sending} title="Cancelar rota · Esc"><X size={16}/></button></div>
    <p role="status" data-warning={blocked||failed}>{failed?'Envio não confirmado. Confira sua conexão.':blocked&&points.length===1?'Ponto oculto. Cancele e comece em uma área revelada.':blocked?'A rota cruza a névoa. Desfaça o trecho oculto.':
      points.length===maxStops?'Limite de pontos atingido.':points.length===1?'Clique no mapa para marcar o próximo ponto.':'Prévia privada · Só recebe quem vê todo o trajeto.'}</p>
    <div><button disabled={sending||points.length<2} onClick={undo} title="Remover último ponto · Backspace"><Undo2 size={15}/>Desfazer</button>
      <button disabled={sending||!ready} onClick={send} title="Mostrar a rota por 12 segundos · Enter">{sending?'Enviando…':'Mostrar por 12 s'}</button></div>
  </aside>;
}
