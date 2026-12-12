import {Heart, Shield, ShieldCheck, Skull, Sparkle} from 'lucide-react';
import {impactLabel} from '../../shared/impact';
import type {FloatingCombatVfx} from '../../context/campaign/types';
import './token-impacts.css';

function tone(hit:FloatingCombatVfx){
  if(hit.state==='dead'||hit.state==='empty')return 'quiet';
  if(hit.isHeal)return 'heal';
  return hit.absorbed||hit.state==='immune'||hit.state==='resisted'?'guard':'hit';
}

export function TokenImpacts({hits,temp}:{hits:FloatingCombatVfx[];temp:number}){
  const last=hits.at(-1);
  if(!last&&!temp)return null;
  const ward = hits.reduce((total,hit)=>total+(hit.absorbed||0),0);
  const visible = hits.filter(hit=>hit.state!=='absorbed').slice(-2);
  return <>
    {temp>0&&<span className="v-temp" aria-label={temp+' PV temporários'}><Shield/>{temp}</span>}
    {last&&<div className="v-contact" data-tone={tone(last)} key={last.id}>
      {tone(last)==='guard'?<svg viewBox="0 0 60 60">
        <path d="M30 3 53 12 50 35Q46 49 30 57 14 49 10 35L7 12Z" strokeWidth="2" fill="currentColor" fillOpacity=".24"/>
        <path d="M30 8 48 15 45 33Q42 44 30 51 18 44 15 33L12 15Z M30 10V49" fill="none" strokeWidth="1"/>
      </svg>:<i/>}
      {tone(last)==='heal'&&[0,1,2,3,4].map(i=><b key={i} style={{left:(i%2?94:0)+Math.sin(i)*8+'%',animationDelay:(i*117%310)+'ms'}}><Sparkle fill="currentColor"/></b>)}
    </div>}
    <div className="v-impact-list">
      {visible.map(v=>{
        const Icon=v.state==='dead'||v.state==='down'?Skull:v.isHeal?Heart:ShieldCheck;
        return <div key={v.id} data-tone={tone(v)} className="v-impact-value">
          <strong data-wounded={!v.isHeal&&v.amount>0} data-number={v.amount>0}>
            {(!v.amount||v.isHeal||v.state==='down')&&<Icon/>}
            {v.amount>0?<>{v.isHeal?'+':'−'}{v.amount}<span className="sr-only"> PV</span></>:impactLabel(v)}
          </strong>
          {v.state==='recovered'&&<small>De pé</small>}
          {v.note&&<small>{v.note}</small>}
        </div>;
      })}
      {ward>0&&<div key={'shield'+ward} data-tone="guard" className="v-impact-value">
        <strong data-number="true"><Shield/><span className="sr-only">Absorvido </span>−{ward}<span className="sr-only"> PV temporários</span></strong>
      </div>}
    </div>
  </>;
}
