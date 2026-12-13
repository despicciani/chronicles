import React,{useState} from 'react';
import {DoorOpen,DoorClosed,LockKeyhole,KeyRound,Footprints,Dices,Eye} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {doorOptions,doorNames,type DoorState,type DoorResult} from '../shared/door';
import type {GmMapMarker,TacticalMap} from '../shared/types';
import {soundEngine} from '../utils/soundEngine';
import './map-door.css';

const icons={open:DoorOpen,closed:DoorClosed,locked:LockKeyhole};
export function DoorGlyph({state}:{state:DoorState}){
  const open=state==='open';
  return <g className="door-glyph" data-state={state}>
    <path d="M2 22V10a10 10 0 0 1 20 0v12Z" fill="#191416" stroke="#d7b576"/>
    <path d="M4 21V10a8 8 0 0 1 16 0v11Z" fill={open?'#f4d18a':'#473020'}/>
    {open&&<path d="M5 19l5-8 2 4 2-6 6 10v2H5Z" fill="#567969"/>}
    <g className="door-leaf">
      <path d="M4 21V10a8 8 0 0 1 16 0v11Z" fill="#553422" stroke="#ca9860" strokeWidth=".8"/>
      <path d="M8 4v17M12 2v19M16 4v17" stroke="#241919"/>
      <path d="M4 8h15M4 18h15" stroke="#b9804b" strokeWidth="1.7"/>
      <path d="M4 8h6M4 18h6" stroke="#eacc93" strokeWidth=".9"/>
      {state==='locked'?<g key="lock" className="door-lock">
        <rect x="7" y="11" width="10" height="7" rx="1.6" fill="#ffdb89" stroke="#462114"/>
        <path d="M9 11V9a3 3 0 0 1 6 0v2" stroke="#f0c472" strokeWidth="2"/>
        <path d="M12 13v3" stroke="#482411" strokeWidth="2"/>
      </g>:<circle cx="16" cy="13" r="1.6" fill="#f2cc8c"/>}
    </g>
    <path d="M1 22h22M2 10h2m16 0h2M12 0v2" stroke="#e0c69a" strokeWidth="1.4"/>
  </g>;
}

export function MapDoor({map,door,changeDc}:{map:TacticalMap;door:GmMapMarker;changeDc?:(dc:number)=>void}){
  const {campaign,role,myCharacter,interactDoor}=useCampaignFields('campaign','role','myCharacter','interactDoor');
  const gm=role==='gm';
  const {state,bonus,dc,reach,occupied,reason}=doorOptions(campaign,map,door,gm?undefined:myCharacter?.id);
  const [draft,setDraft]=useState<string>();
  const [waiting,setWaiting]=useState(false);
  const [result,setResult]=useState<DoorResult>();
  const attempt=async(to:DoorState)=>{
    if(waiting)return;
    setWaiting(true);
    setResult(undefined);
    const outcome=await interactDoor({id:door.id,mapId:map.id,from:state,to,dc,revision:door.doorRevision??0});
    setResult(outcome);
    setWaiting(false);
    if(!outcome.error){
      if(outcome.roll)soundEngine.playSfxPreset('dice');
      if(outcome.opened)soundEngine.playSfxPreset('door');
    }
  };
  const roll=result?.roll;
  const signed=(n:number)=>n<0?'−'+Math.abs(n):'+'+n;
  return <section className="door-desk" data-state={state} aria-label={'Porta · '+door.title}>
    <header>
      <svg viewBox="0 0 24 24" width="40" height="40" fill="none" aria-hidden="true"><DoorGlyph state={state}/></svg>
      <div><strong>{doorNames[state]}</strong>
        <small>{state==='open'?(occupied?'Passagem ocupada':'Passagem livre'):'Bloqueia passagem, luz e visão'}</small></div>
    </header>
    {gm?<><div className="door-choices">
      {(['open','closed','locked'] as const).map(s=>{
        const Icon=icons[s];
        return <button key={s} type="button" data-door={s} disabled={waiting||s===state||occupied}
          aria-pressed={s===state} onClick={()=>attempt(s)}><Icon size={16}/>{doorNames[s]}</button>
      })}
    </div>
    {state==='locked'&&<label>Ladinagem · CD
      <input type="number" min="1" max="35" value={draft??dc}
        onChange={e=>setDraft(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape'){e.stopPropagation();setDraft(undefined)}}}
        onBlur={()=>{if(draft)changeDc?.(Math.min(35,Math.max(1,Math.round(Number(draft)||1))));setDraft(undefined)}}/>
    </label>}
    {occupied&&<p>Libere a passagem antes de fechar.</p>}
    {!door.revealed&&<p><Eye size={13}/> Abrir revela a porta para a mesa.</p>}</>:<>
      {reach&&<p><Footprints size={13}/>{reach.meters.toLocaleString('pt-BR')} m · {reach.squares<=1?'Ao alcance':'Fora de alcance'}</p>}
      {state==='locked'&&<div className="door-test"><span>Ladinagem<br/><b>1d20 {signed(bonus)}</b></span>
        <span>CD <b>{dc}</b></span><span>{campaign.combat.active?'1 ação':'Livre'}<br/><b>{Math.max(0,Math.min(20,21+bonus-dc))*5}%</b></span></div>}
      {reason&&<p>{reason}</p>}
      <button className="door-act" type="button" disabled={waiting||!!reason} onClick={()=>attempt(state==='open'?'closed':'open')}>
        {state==='locked'?<KeyRound size={16}/>:state==='open'?<DoorClosed size={16}/>:<DoorOpen size={16}/>}
        {waiting?'Aguardando…':state==='locked'?'Tentar arrombar':state==='open'?'Fechar porta':'Abrir porta'}
      </button>
    </>}
    {result?.error&&<p role="alert">{result.error}</p>}
    {roll&&<output className="door-roll" data-pass={roll.passed}>
      <Dices size={19}/><span>{roll.passed?'Destrancada':'Tentativa falhou'}<br/>{roll.die} {signed(roll.bonus)} = {roll.die+roll.bonus} · CD {roll.dc}</span>
    </output>}
  </section>
}
