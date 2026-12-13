import {useState} from 'react';
import {AlertTriangle,Check,RotateCcw,Wrench} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {armed,disarmOptions,type TrapResult} from '../shared/traps';
import type {GmMapMarker,TacticalMap} from '../shared/types';
import {soundEngine} from '../utils/soundEngine';
import './map-trap.css';

const saves=[['salv-forca','Vigor Físico (FOR)'],['reflexos','Reflexos (DES)'],['fortitude','Resiliência (CON)'],
  ['salv-inteligencia','Lucidez (INT)'],['vontade','Vontade (SAB)'],['salv-carisma','Presença (CAR)']];
const signed=(n:number)=>(n<0?'−':'+')+' '+Math.abs(n);

export function TrapGlyph({marker:m}:{marker:GmMapMarker}){
  return <g fill="none" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" stroke="currentColor">
    <circle cx="12" cy="12" r="10.5" strokeWidth=".7"/>
    {m.trapDisarmed?<path d="M6 12l4 4 8-9" strokeWidth="2.2"/>:m.trapTriggered?
      <path d="M6 6l4 4m4 4 4 4m0-12-4 4m-4 4-4 4"/>:
      <><path d="M12 3 21 18H3Z" fill="#56271d"/><path d="M12 9v4m0 2.5v.3" strokeWidth="2"/></>}
  </g>;
}

function Mechanism({m}:{m:GmMapMarker}){
  return <svg className="vt-wheel" viewBox="-32 -32 64 64" aria-hidden="true">
    <circle r="29" stroke="#baa272" fill="#131316"/>
    <g className="vt-cog" stroke="#cdaf78">
      {Array.from({length:16},(_,i)=><path key={i} transform={'rotate('+i*22.5+')'} d="M-2 22v4h4v-4" fill="#937548"/>)}
      <circle r="22" strokeWidth="2" fill="#45322a"/>
      <path d="M-21 0H21M0-21V21M-15-15L15 15M15-15L-15 15" strokeWidth="2"/>
    </g>
    <circle r="17" fill="#111318"/>
    <g transform="translate(-16 -16) scale(1.333)"><TrapGlyph marker={m}/></g>
  </svg>;
}

type Props={marker:GmMapMarker;map:TacticalMap;edit?:(patch:Partial<GmMapMarker>)=>void;damageTypes?:readonly string[]};
export function MapTrap({marker:m,map,edit,damageTypes}:Props){
  const {campaign:c,myCharacter,disarmTrap}=useCampaignFields('campaign','myCharacter','disarmTrap');
  const [waiting,wait]=useState(false);
  const [outcome,set]=useState<TrapResult>();
  const {bonus,dc,reason,cb}=disarmOptions(c,map,m,myCharacter?.id||'');
  const chance=Math.max(0,Math.min(20,21+bonus-dc))*5;
  const active=armed(m);
  const save=m.trapSaveSkillId||'reflexos';
  async function attempt(){
    if(reason||waiting)return;
    wait(true);
    const result=await disarmTrap({id:m.id,mapId:map.id,revision:m.trapRevision??0,dc});
    if(result.die)soundEngine.playSfxPreset('dice');
    set(result);wait(false);
  }
  return <section className="vt-trap" data-status={active?'ready':m.trapDisarmed?'safe':'spent'}>
    <header><Mechanism m={m}/><div>
      <b>{active?'Armada':m.trapDisarmed?'Desarmada':'Disparada'}</b>
      <p>{active?edit?'Ao pisar no chão':'Evite esta casa.':'Passagem segura'}</p>
    </div></header>
    {edit?<><div className="vt-config">
      <label>Salvaguarda<select value={save} onChange={e=>edit({trapSaveSkillId:e.target.value})}>
        {saves.map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>CD<input type="number" min={5} defaultValue={m.trapDc??13} onBlur={e=>{
        const value=Math.max(5,Math.floor(+e.target.value)||13);e.target.value=String(value);edit({trapDc:value});
      }}/></label>
      <label>Tipo de dano<select value={m.trapDamageType||'Perfuração'} onChange={e=>edit({trapDamageType:e.target.value})}>
        {damageTypes?.map(d=><option key={d}>{d}</option>)}
      </select></label>
      <label>Dano<input value={m.trapDamageFormula??'2d6'} placeholder="2d6" onChange={e=>edit({trapDamageFormula:e.target.value})}/></label>
    </div>
    <p>Sucesso na salvaguarda reduz o dano à metade.</p>
    <div className="vt-enable">
      <label><input type="checkbox" checked={!!m.disarmDc} onChange={e=>edit({disarmDc:e.target.checked?m.trapDc||13:undefined})}/> Permitir desarme</label>
      {!!m.disarmDc&&<label>CD<input type="number" min={1} defaultValue={m.disarmDc} onBlur={e=>{
        const value=Math.max(1,Math.floor(+e.target.value)||13);e.target.value=String(value);edit({disarmDc:value});
      }}/></label>}
    </div>
    {!!m.disarmDc&&<p>Ladinagem · Falhar dispara a armadilha.</p>}
    {!active&&<button onClick={()=>edit({trapDisarmed:false,trapTriggered:false,revealed:false,visibleToCharacterIds:[]})}><RotateCcw size={14}/>Rearmar e ocultar</button>}
    </>:<>
      {m.description&&<p className="vt-lore">{m.description}</p>}
      {active&&!!m.disarmDc&&<>
        <div className="vt-check"><span>Ladinagem<b>1d20 {signed(bonus)}</b></span><span>CD<b>{dc}</b></span><span>Chance<b>{chance}%</b></span></div>
        <div className="vt-teeth" aria-hidden="true">{Array.from({length:20},(_,i)=><i key={i} data-lit={i*5<chance}/>)}</div>
        <p className="vt-risk"><AlertTriangle size={14}/>Falhar dispara a armadilha.</p>
        {reason&&<p>{reason}</p>}
        <button className="vt-attempt" disabled={waiting||!!reason} onClick={attempt}><Wrench size={14}/>{waiting?'Aguardando…':'Desarmar'+(cb?' · 1 ação':'')}</button>
      </>}
      {outcome?.error&&active&&<p role="alert">{outcome.error}</p>}
      {outcome?.die&&!active&&<output>{outcome.passed&&<Check size={15}/>} {outcome.die} {signed(outcome.bonus!)} = {outcome.die+outcome.bonus!} · CD {dc}</output>}
    </>}
  </section>;
}
