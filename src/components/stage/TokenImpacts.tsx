import {Heart, Shield, ShieldCheck, Skull, Sparkle} from 'lucide-react';
import {impactLabel} from '../../shared/impact';
import type {FloatingCombatVfx} from '../../context/campaign/types';
import './token-impacts.css';

function tone(hit:FloatingCombatVfx){
  if(hit.state==='dead'||hit.state==='empty')return 'quiet';
  if(hit.isHeal)return 'heal';
  return hit.absorbed||hit.state==='immune'||hit.state==='resisted'?'guard':'hit';
}

function FloatingValue({hit}:{hit:FloatingCombatVfx}){
  const ward=hit.state==='absorbed';
  const amount=ward?hit.absorbed||0:hit.amount;
  const Icon=ward?Shield:hit.state==='dead'||hit.state==='down'?Skull:hit.isHeal?Heart:ShieldCheck;
  const tint=amount&&!ward&&!hit.isHeal?'hit':tone(hit);
  return <div className="v-impact-lane">
    <div className="v-impact-value" data-tone={tint}>
      {hit.conditionName&&<small className="v-impact-source">{hit.conditionName}</small>}
      <strong data-number={amount>0}>
        {(!amount||ward||hit.state==='down')&&<Icon aria-hidden/>}
        {amount>0?<>{ward&&<span className="sr-only">Absorvido </span>}<span className="v-impact-figure"><span className="v-impact-sign">{hit.isHeal?'+':'−'}</span>{amount}</span><span className="sr-only">{ward?' PV temporários':' PV'}</span></>:impactLabel(hit)}
      </strong>
      {amount>0&&<svg aria-hidden className="v-impact-filigree" viewBox="0 0 64 8">
        <path d="M0 4 26 3.4 29 4 26 4.6Z M64 4 38 3.4 35 4 38 4.6Z"/>
        <path d="M32 0 34.5 4 32 8 29.5 4Z"/>
      </svg>}
      {!ward&&!!hit.absorbed&&<small className="v-impact-ward"><Shield aria-hidden/>−{hit.absorbed}<span className="sr-only"> PV temporários</span></small>}
      {hit.state==='recovered'&&<small>De pé</small>}
      {hit.note&&<small>{hit.note}</small>}
    </div>
  </div>;
}

export function TokenImpacts({hits,temp,size}:{hits:FloatingCombatVfx[];temp:number;size:number}){
  const last=hits.at(-1);
  if(!last&&!temp)return null;
  const fontSize=Math.max(21,Math.min(30,size*.48));
  const visible=hits.slice(-2);
  return <>
    {temp>0&&<span className="v-temp" aria-label={temp+' PV temporários'}><Shield/>{temp}</span>}
    {last&&<div className="v-contact" data-tone={tone(last)} key={last.id}>
      {tone(last)==='guard'?<svg viewBox="0 0 60 60">
        <path d="M30 3 53 12 50 35Q46 49 30 57 14 49 10 35L7 12Z" strokeWidth="2" fill="currentColor" fillOpacity=".24"/>
        <path d="M30 8 48 15 45 33Q42 44 30 51 18 44 15 33L12 15Z M30 10V49" fill="none" strokeWidth="1"/>
      </svg>:<i/>}
      {tone(last)==='heal'&&[0,1,2,3,4].map(i=><b key={i} style={{left:(i%2?94:0)+Math.sin(i)*8+'%',animationDelay:(i*117%310)+'ms'}}><Sparkle fill="currentColor"/></b>)}
    </div>}
    {last&&<div className="v-impact-list" style={{fontSize}}>
      {visible.map(hit=><FloatingValue key={hit.id} hit={hit}/>)}
    </div>}
  </>;
}
