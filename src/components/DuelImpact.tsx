import {Dices,Feather,Heart,HeartPulse,Shield,ShieldCheck,ScrollText,MinusCircle} from 'lucide-react';
import type {duelImpact} from '../shared/duelImpact';
import {DamageShares} from './DamageShares';
import './duel-impact.css';

const icons={roll:Dices,dodge:Feather,ward:Shield,affinity:ShieldCheck,revision:ScrollText,overflow:MinusCircle};

export function DuelImpact({impact}:{impact:ReturnType<typeof duelImpact>}){
  const {steps,heal,hp,ward,immune,rolled}=impact;
  const tone=hp===undefined?'neutral':heal?'heal':hp<0?'hit':'guard';
  const Mark=hp===undefined?Dices:heal?HeartPulse:hp===0?ShieldCheck:Heart;
  const title=hp===undefined?'Total rolado':hp===0?(heal?'Sem cura efetiva':immune?'Imune':ward?'Dano absorvido':'Sem perda de PV'):
    hp>0?'Cura efetiva':'Dano aos PV';
  return <section className="duel-impact" data-tone={tone} aria-label="Resultado do golpe" role="status">
    <dl>{steps.map(({kind,label,value})=>{
      const Icon=icons[kind];
      return <div data-step={kind} key={kind}>
        {kind==='affinity'&&impact.shares&&<dt className="duel-parts"><DamageShares shares={impact.shares}/></dt>}
        <dt><Icon aria-hidden/>{label}</dt><dd>{value<0?'−'+Math.abs(value):value}</dd>
      </div>;
    })}</dl>
    <div className="duel-net"><Mark aria-hidden/><span>{title}</span>
      <strong>{hp===undefined?rolled??'—':(hp>0?'+':hp<0?'−':'')+Math.abs(hp)+' PV'}</strong>
    </div>
  </section>;
}
