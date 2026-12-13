import {useState} from 'react';
import {ArrowDown,ArrowUp,Check,Feather,Flame,Wind,ChevronsDown} from 'lucide-react';
import type {MapToken,TacticalMap} from '../../shared/types';
import {groundSurface,surfaceFormula} from '../../shared/groundSurface';
import './altitude.css';

type Props={token:MapToken;map:TacticalMap;gm:boolean;owner:boolean;flying:boolean;
  visible:(cell:string)=>boolean;change:(meters:number)=>void;drop:()=>void};
const meters=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
export function Altitude(props:Props){
  const [revision,reset]=useState(0);
  const current=props.token.elevationMeters||0;
  if(!props.gm&&(!props.owner||(!props.flying&&!current)))return null;
  return <details className="token-elevation" onToggle={e=>{if(!e.currentTarget.open)reset(n=>n+1)}}>
    <summary><Wind size={14}/>Elevação <b>{current?meters(current)+' m':'Solo'}</b></summary>
    <AltitudeEditor key={JSON.stringify([props.map.id,props.token.id,current,props.flying,revision])} {...props}/>
  </details>;
}
function AltitudeEditor({token,map,gm,flying,visible,change,drop}:Props){
  const current=token.elevationMeters||0;
  const [draft,set]=useState(meters(current));
  const [confirm,ask]=useState(false);
  const limit=gm||flying?120:current;
  const value=Number(draft.trim().replace(',','.'));
  const valid=/^\d{1,3}([,.]\d)?$/.test(draft.trim())&&value<=limit;
  const surface=groundSurface(map,{...token,elevationMeters:0},[token],visible);
  const hazard=surface==='fire'||surface==='acid'?surface:undefined;
  const dice=Math.min(20,Math.floor(current/3));
  const apply=()=>{if(valid&&value!==current)change(value)};
  return <div className="altitude" onKeyDown={e=>{
    if(e.key==='Escape'&&confirm){e.stopPropagation();ask(false)}
  }}>
    <div className="altitude-sky" aria-hidden>
      <svg viewBox="0 0 220 54" preserveAspectRatio="none">
        <circle cx="177" cy="16" r="11" fill="#dfd9bc"/>
        <path fill="#263748" d="M0 37L22 22L38 30L61 9L90 36L118 24L137 39L155 32L190 18L220 43V54H0Z"/>
        <path fill="#51606a" d="M38 30L61 9L78 25L59 15L54 20L55 17Z M167 27L190 18L211 36L188 22L187 25Z"/>
        <path fill="#111a24" d="M0 25L23 31L39 39L56 36L98 49L135 43L154 45L220 30V54H0Z"/>
        <path fill="#0e1218" d="M0 41L36 49L101 51L155 47L194 45L194 28L191 28L197 14L203 28L200 28L200 35H207V22L205 22L211 7L217 22H215V46L220 43V54H0Z"/>
        <path stroke="#e7b779" strokeWidth="2" d="M197 31v4M211 25v4M211 32v4"/>
        <path stroke="#afc3cc" opacity=".6" strokeDasharray="2 3" d="M109 6V49"/>
      </svg>
      <Feather style={{bottom: 2+Math.min(34,Math.sqrt(valid?value:current)*7)+'px'}}/>
      <strong>{valid?meters(value)+' m':'—'}</strong>
    </div>
    <div className="altitude-controls">
      <button type="button" title="Descer 1,5m" disabled={!current||confirm} onClick={()=>change(Math.max(0,current-1.5))}><ArrowDown/>1,5</button>
      <label><input aria-label="Altura em metros" inputMode="decimal" value={draft} disabled={confirm} onChange={e=>set(e.target.value)}
        aria-invalid={!valid} onFocus={e=>e.target.select()} onKeyDown={e=>{
          e.stopPropagation();
          if(e.key==='Enter'){e.preventDefault();apply()}
          if(e.key==='Escape'){e.preventDefault();set(meters(current));e.currentTarget.blur()}
        }}/>m</label>
      <button type="button" aria-label="Aplicar altura" disabled={!valid||value===current||confirm} onClick={apply}><Check/></button>
      <button type="button" title="Subir 1,5m" disabled={current>=limit||confirm} onClick={()=>change(Math.min(limit,current+1.5))}><ArrowUp/>1,5</button>
    </div>
    {!valid&&<small role="alert">De 0 a {meters(limit)} m, com até uma casa decimal.</small>}
    {valid&&value!==current&&!confirm&&<small>{meters(current)} → {meters(value)} m · Enter para aplicar</small>}
    {hazard&&<p><Flame/>{hazard==='fire'?'Fogo':'Ácido'} no solo · {surfaceFormula(hazard,map.surfaceConfig)} no início do turno</p>}
    {confirm?<div className="altitude-fall">
      <strong>Derrubar de {meters(current)} m?</strong>
      <small>Queda de {dice}d6 · Pode ficar caído</small>
      <div><button type="button" onClick={()=>ask(false)}>Voltar</button>
      <button type="button" className="altitude-danger" onClick={()=>{ask(false);drop()}}>Derrubar</button></div>
    </div>:current>0&&<div className="altitude-actions">
      <button type="button" title="Pousar suavemente no solo (0m)" onClick={()=>change(0)}><Feather/>Pousar</button>
      {gm&&dice>0&&<button type="button" className="altitude-danger" onClick={()=>{set(meters(current));ask(true)}}><ChevronsDown/>Derrubar</button>}
    </div>}
  </div>;
}
