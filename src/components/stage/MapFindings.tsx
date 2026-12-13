import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUp,ChevronRight,DoorOpen,Eye,EyeOff,Footprints,Gem,KeyRound,Lamp,MapPinned,ScanEye,Search,TriangleAlert,Vault,X} from 'lucide-react';
import {TokenPortrait} from '../TokenPortrait';
import {groupPerception,presentObservers} from '../../shared/spotMarkers';
import {getGridSpanDistance} from '../../shared/rulesEngine';
import type {CampaignState,GmMapMarker,MapToken,TacticalMap} from '../../shared/types';
import {searchText} from '../../utils/searchText';
import {soundEngine} from '../../utils/soundEngine';
import './map-findings.css';

const kinds={
  trap:['Armadilha',TriangleAlert],door:['Porta',DoorOpen],chest:['Baú',Vault],
  secret:['Passagem',KeyRound],light:['Luz',Lamp],item:['Item',Gem],
} as const;
function detail(m:GmMapMarker){
  switch(m.kind){
    case 'trap':return m.trapDisarmed?'Desarmada':m.trapTriggered?'Disparada':'Armada';
    case 'door':return m.doorState==='open'?'Aberta':m.doorState==='locked'?'Trancada':'Fechada';
    case 'light':return m.lightEnabled===false?'Apagada':'Acesa';
    default:return '';
  }
}
type Props={gm:boolean;place:string;hero?:MapToken;meters:number;markers:GmMapMarker[];inspect:(m:GmMapMarker)=>void};
export function MapFindings({gm,place,hero,meters,markers,inspect}:Props){
  const [open,toggle]=useState(false);
  const [filter,choose]=useState('all');
  const [query,search]=useState('');
  const [fresh,mark]=useState<string[]>([]);
  const previous=useRef(new Set(markers.map(m=>m.id)));
  const button=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null);
  const key=JSON.stringify(markers.map(m=>m.id));
  useEffect(()=>{
    const next=new Set(markers.map(m=>m.id));
    const ids=markers.filter(m=>!m.revealed&&!previous.current.has(m.id)).map(m=>m.id);
    previous.current=next;
    if(!gm)mark(old=>[...ids,...old.filter(id=>next.has(id))]);
  },[key,gm]);
  function close(){
    toggle(false);search('');choose('all');mark([]);
  }
  useLayoutEffect(()=>{
    if(!open)return;
    const el=panel.current!,anchor=button.current!;
    const placePanel=()=>{
      const b=anchor.getBoundingClientRect();
      el.style.left=Math.min(innerWidth-el.offsetWidth-10,Math.max(10,b.right-el.offsetWidth))+'px';
      el.style.bottom=Math.max(10,innerHeight-b.top+10)+'px';
      el.style.maxHeight=Math.max(120,b.top-20)+'px';
    };
    function outside(e:PointerEvent){
      if(!el.contains(e.target as Node)&&!anchor.contains(e.target as Node))close();
    }
    function escape(e:KeyboardEvent){
      if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();anchor.focus()}
    }
    placePanel();
    window.addEventListener('resize',placePanel);
    window.addEventListener('keydown',escape,true);
    document.addEventListener('pointerdown',outside,true);
    return ()=>{
      window.removeEventListener('resize',placePanel);
      window.removeEventListener('keydown',escape,true);
      document.removeEventListener('pointerdown',outside,true);
    };
  },[open]);
  if(!markers.length&&!open)return null;
  const title=gm?'Marcas do mapa':'Descobertas';
  const needle=searchText(query);
  const list=markers.map(m=>{
    const distance=hero?getGridSpanDistance(hero.x,hero.y,hero.size,m.x,m.y,1,meters).meters:0;
    return {m,distance,recent:fresh.includes(m.id)};
  }).filter(({m})=>(filter==='all'||(filter==='hidden'?!m.revealed:m.revealed))&&
    searchText([m.title,m.description,kinds[m.kind]?.[0],detail(m)].join(' ')).includes(needle))
    .sort((a,b)=>Number(b.recent)-Number(a.recent)||a.distance-b.distance||a.m.title.localeCompare(b.m.title,'pt-BR'));
  return <>
    <button ref={button} type="button" className="vf-compass" aria-label={title} title={title} aria-expanded={open}
      onClick={()=>open?close():toggle(true)}><MapPinned size={16}/>{!!fresh.length&&<b>{fresh.length}</b>}</button>
    {open&&createPortal(<section className="vf-findings" role="dialog" aria-label={title} ref={panel}
      onMouseDown={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
      <header><svg width="46" height="46" viewBox="-24 -24 48 48" fill="none" aria-hidden="true">
        <circle r="19" stroke="#907957"/><circle r="15" stroke="#a08558" strokeDasharray="1 3"/>
        {[0,90,180,270].map(a=><path key={a} transform={'rotate('+a+')'} d="M-4 -4L0 -23 4 -4 0 0Z" stroke="#d1b679" fill="#433322"/>)}
        <path d="M-14 0Q0-15 14 0Q0 15-14 0Z" stroke="#f5d399" fill="#152327"/>
        <circle r="4.5" fill="#8ec4b9"/><path stroke="#13262c" strokeWidth="2" d="M0-3V3"/>
      </svg><div><small>{place}</small><h3>{title}</h3></div><button aria-label="Fechar lista" onClick={close}><X size={16}/></button></header>
      <label><Search size={15}/><input type="search" autoFocus placeholder="Nome, tipo ou descrição" aria-label="Buscar marcas" value={query} onChange={e=>search(e.target.value)}/></label>
      <nav>{[['all','Tudo'],['hidden',gm?'Ocultas':'Percebidas'],['public','Reveladas']].map(([k,label])=>
        <button key={k} aria-pressed={filter===k} onClick={()=>choose(k)}>{label}</button>)}</nav>
      <ol>{list.map(({m,recent,distance},i)=>{
        const [name,Icon]=kinds[m.kind]??['Marca',MapPinned];
        const angle=hero?Math.atan2(m.y+.5-hero.y-hero.size/2,m.x+.5-hero.x-hero.size/2):0;
        return <li key={m.id} style={{animationDelay:Math.min(i,6)*32+'ms'}}>
          <button type="button" data-find={m.id} onClick={()=>{close();inspect(m)}}>
            <i data-kind={m.kind}><Icon size={18}/></i>
            <span><b>{m.title||name}</b><small>{recent&&<em>Nova</em>}{name}{detail(m)&&' · '+detail(m)}
            {gm&&!m.revealed&&<EyeOff size={12}/>}</small></span>
            {hero?<strong>{distance>0?<ArrowUp size={14} style={{transform:'rotate('+(angle+Math.PI/2)+'rad)'}}/>:<Footprints size={14}/>}
              {distance.toLocaleString('pt-BR',{maximumFractionDigits:1})} m</strong>:<ChevronRight size={15}/>}
          </button></li>;
      })}</ol>
      {!list.length&&<p>{markers.length?'Nenhuma marca com esse filtro.':'Nenhuma marca à vista.'}</p>}
      <footer><Eye size={14}/>{gm?'Abrir na sua câmera':'Localizar e examinar'}<span>{list.length} de {markers.length}</span></footer>
    </section>,document.body)}
  </>;
}

type AudienceProps={campaign:CampaignState;map:TacticalMap;marker:GmMapMarker;edit:(fn:(m:GmMapMarker)=>GmMapMarker)=>void};
export function MarkerAudience({campaign,map,marker:m,edit}:AudienceProps){
  const ids=m.visibleToCharacterIds||[];
  const here=new Set(presentObservers(campaign,map).map(h=>h.id));
  const heroes=[...campaign.characters].sort((a,b)=>Number(here.has(b.id))-Number(here.has(a.id)));
  return <section className="vf-readers">
    <header><Eye size={15}/><strong>{m.revealed?'Ao ocultar, manter para':'Visível para'}</strong>
      <label title="CD de Percepção. Deixe em branco para desativar a descoberta automática.">CD
        <input aria-label="CD de Percepção" type="number" min={0} max={35} placeholder="—" value={m.perceptionDc??''}
          onChange={e=>{const n=Number(e.target.value);edit(p=>({...p,perceptionDc:n>0?n:undefined}))}}/>
      </label>
    </header>
    <div className="vf-heroes">{heroes.map(h=>{
      const present=here.has(h.id),checked=ids.includes(h.id);
      return <button key={h.id} aria-pressed={checked} type="button" title={h.name+(present?'':' · Fora do mapa')}
        onClick={()=>edit(p=>{
          const seen=p.visibleToCharacterIds||[];
          return {...p,visibleToCharacterIds:seen.includes(h.id)?seen.filter(id=>id!==h.id):[...seen,h.id]};
        })}>
        <TokenPortrait name={h.name} playerColor={h.playerColor} sizePx={25} imageUrl={h.portraitUrl} frameStyle={h.tokenFrameStyle}/>
        <span><b>{h.name}</b>{!present&&<small>Fora do mapa</small>}</span>
        {checked&&<Eye size={12}/>}
      </button>;
    })}</div>
    <PerceptionGroup campaign={campaign} map={map} marker={m} key={m.perceptionDc}
      show={ids=>edit(p=>({...p,visibleToCharacterIds:[...new Set([...(p.visibleToCharacterIds||[]),...ids])]}))}/>
  </section>;
}

function PerceptionGroup({campaign,map,marker,show}:{campaign:CampaignState;map:TacticalMap;marker:GmMapMarker;show:(ids:string[])=>void}){
  const [rolls,set]=useState<ReturnType<typeof groupPerception>>();
  const dc=marker.perceptionDc;
  if(!dc||marker.revealed)return null;
  return <div className="vf-test">
    <button type="button" onClick={()=>{
      const results=groupPerception(campaign,map,marker);
      set(results);
      if(results.length)soundEngine.playSfxPreset('dice');
      const ids=results.filter(p=>p.passed).map(p=>p.id);
      if(ids.length)show(ids);
    }} title="Teste secreto para os heróis presentes que ainda não perceberam a marca e têm visão da casa"><ScanEye size={15}/>Testar Percepção · CD {dc}</button>
    {rolls&&<div aria-live="polite">
      {!rolls.length?'Nenhum herói com visão da casa ainda precisa descobrir a marca.':rolls.map(r=>
        <div key={r.id} data-pass={r.passed}><span>{r.name}</span><b>{r.die} {r.bonus<0?'−':'+'} {Math.abs(r.bonus)} = {r.total}</b>{r.passed?'Viu':'Falhou'}</div>)}
    </div>}
  </div>;
}
