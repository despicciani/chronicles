import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Check,CloudRain,Eye,Flame,Lamp,LightbulbOff,Moon,Sun,Sunrise,Wind,X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import type {MapToken,TacticalMap} from '../../shared/types';
import {carriedOptions} from '../../shared/carriedLight';
import {weatherRadius,lightReach} from '../../shared/mapLighting';
import {useAuraClip} from './MapLamp';
import './carried-light.css';

type Props={map:TacticalMap;token:MapToken};
const fmt=(m:number)=>m.toLocaleString('pt-BR',{maximumFractionDigits:2})+' m';

function Pool({map,x,y,radius,cell,personal,torch}:{map:TacticalMap;x:number;y:number;radius:number;cell:number;personal:boolean;torch:boolean}){
  const clipPath=useAuraClip(map,x,y,radius);
  return <div className="vc-pool" data-pool={personal?'personal':torch?'fire':'light'} style={{
    left:(x-radius)*cell,top:(y-radius)*cell,width:2*radius*cell,height:2*radius*cell,clipPath
  }}/>;
}

export function CarriedAura({map,token,size,cell,meters}:Props&{size:number;cell:number;meters:number}){
  const {campaign,role,myCharacter}=useCampaignFields('campaign','role','myCharacter');
  const {shared,personal}=lightReach(campaign,map,token,role==='gm',myCharacter?.id);
  const x=token.x+size/2,y=token.y+size/2;
  const torch=token.lightSource==='torch'||/tocha/i.test(token.lightLabel||'');
  return <>
    {personal>shared&&<Pool map={map} x={x} y={y} cell={cell} radius={personal/Math.max(.5,meters)} personal torch={false}/>}
    {shared>0&&<Pool map={map} x={x} y={y} cell={cell} radius={shared/Math.max(.5,meters)} personal={false} torch={torch}/>}
  </>;
}

export function LightSelector({map,token}:Props){
  const {campaign:c,role,myCharacter,chooseLight}=useCampaignFields('campaign','role','myCharacter','chooseLight');
  const gm=role==='gm';
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const options=carriedOptions(c,token,gm);
  const active=token.lightSource||'none';
  const {shared,personal}=lightReach(c,map,token,gm,myCharacter?.id);
  const passive=lightReach(c,map,{...token,lightSource:'none'},gm,myCharacter?.id);
  const weather=map.weatherEffectsEnabled&&map.weather;
  const max=Math.max(personal,shared,1);
  const selected=options.find(o=>o.id===active);
  const unknown=!selected&&active!=='none';
  async function activate(source:string){
    if(busy||source===active)return;
    setBusy(true);
    const message=await chooseLight({mapId:map.id,tokenId:token.id,revision:token.lightRevision??0,source});
    setError(message);setBusy(false);
  }
  return <section className="vc-light">
    <div className="vc-reach">
      <svg viewBox="-26 -26 52 52" role="img" aria-label="Comparação dos raios">
        <circle r="24" stroke="#92764c" fill="#10161c"/>
        <circle r="21" fill="none" stroke="#d9b479" strokeWidth="2" strokeDasharray=".6 4.9"/>
        {personal>0&&<circle r={19*personal/max} fill="#649acf44" stroke="#a5d1ee"/>}
        {shared>0&&<circle r={19*shared/max} fill="#ffbe5255" stroke="#f7ca7e"/>}
        <path d="M0-6L2-2 6 0 2 2 0 6-2 2-6 0-2-2Z" fill="#f7e6c6"/>
      </svg>
      <div><span><Sun size={14}/>Grupo<b>{shared?fmt(shared):'Sem luz'}</b></span>
        <span><Moon size={14}/>Pessoal<b>{personal?fmt(personal):'Sem visão extra'}</b></span></div>
    </div>
    {weather==='rain'?<p><CloudRain size={14}/> Chuva · metade da luz compartilhada</p>:
      weather==='mist'?<p><Wind size={14}/> Bruma · alcance máximo de 6 m</p>:null}
    {!!passive.personal&&<p><Eye size={14}/>Visão passiva · {fmt(passive.personal)}</p>}
    {!!passive.shared&&<p><Sunrise size={14}/>Luz de condição · {fmt(passive.shared)}</p>}
    {unknown&&<p>{active.startsWith('ability:')||active.startsWith('item:')?'Fonte indisponível na ficha.':'Fonte definida pelo mestre.'}</p>}
    {options.length===1&&active==='none'?<p>Nenhum item ou habilidade de luz disponível.</p>:
      <div className="vc-list">{options.map(o=>{
        const individual=o.mode==='personal-darkvision',off=o.id==='none';
        const Icon=off?LightbulbOff:individual?Moon:/tocha/i.test(o.label)?Flame:Lamp;
        const range=individual&&weather!=='mist'?o.radiusMeters:weatherRadius(map,o.radiusMeters);
        const name=off?'Desligar fonte':o.label.split(/ \([\d.]+m •/)[0];
        return <button type="button" key={o.id} title={o.label} disabled={busy} data-source={o.id} aria-pressed={active===o.id}
          data-personal={individual} onClick={()=>activate(o.id)}>
          <Icon size={16}/><span>{name}{!off&&<small>{individual?'Pessoal':'Grupo'} · {o.id.startsWith('item:')?'Mochila':o.id.startsWith('ability:')?'Grimório':'Mestre'}</small>}</span>
          {!off&&<b>{fmt(range)}</b>}{active===o.id&&<Check size={14}/>}
        </button>;
      })}</div>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}

export function LightShortcut({map,token}:Props){
  const {campaign}=useCampaignFields('campaign');
  const [open,toggle]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const {shared,personal}=lightReach(campaign,map,token,false,token.referenceId);
  const available=map.darknessEnabled||shared||personal||carriedOptions(campaign,token,false).length>1;
  useLayoutEffect(()=>{
    const panel=root.current?.querySelector('aside');
    if(!open||!panel)return;
    function fit(){
      if(!panel)return;
      panel.style.translate='none';
      const r=panel.getBoundingClientRect();
      panel.style.translate=Math.max(8-r.left,Math.min(0,innerWidth-r.right-8))+'px '+Math.max(0,8-r.top)+'px';
    }
    const observer=new ResizeObserver(fit);
    observer.observe(panel);fit();window.addEventListener('resize',fit);
    return ()=>{observer.disconnect();window.removeEventListener('resize',fit)};
  },[open]);
  useEffect(()=>{
    if(!open)return;
    function outside(e:PointerEvent){if(!root.current?.contains(e.target as Node))toggle(false)}
    function esc(e:KeyboardEvent){if(e.key==='Escape'){e.stopPropagation();toggle(false);root.current?.querySelector('button')?.focus()}}
    document.addEventListener('pointerdown',outside,true);window.addEventListener('keydown',esc,true);
    return ()=>{document.removeEventListener('pointerdown',outside,true);window.removeEventListener('keydown',esc,true)};
  },[open]);
  if(!available&&!open)return null;
  const Icon=shared?Flame:personal?Moon:Lamp;
  return <div className="vc-shortcut" ref={root}>
    <button aria-label="Luz do herói" title={'Luz do herói · Grupo '+fmt(shared)+' · Pessoal '+fmt(personal)}
      data-lit={shared?'group':personal?'own':'none'} aria-expanded={open} onClick={()=>toggle(!open)}><Icon size={16}/></button>
    {open&&<aside role="dialog" aria-label="Luz do herói" onMouseDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
      <header><Lamp size={17}/>Luz do herói<button aria-label="Fechar iluminação" onClick={()=>toggle(false)}><X size={15}/></button></header>
      <LightSelector map={map} token={token}/>
    </aside>}
  </div>;
}
