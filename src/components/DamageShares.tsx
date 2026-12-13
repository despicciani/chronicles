import {ArrowRight,Flame,Snowflake,Zap,Skull,Sun,Moon,Slash,Wind,Diamond} from 'lucide-react';
import type {DamageShare} from '../shared/damageAffinity';
import './damageShares.css';

const labels={normal:'Normal',resistant:'Resistência',vulnerable:'Vulnerabilidade',immune:'Imunidade'};
function element(type:string){
  const name=type.toLowerCase();
  if(/fogo|chama/.test(name))return Flame;
  if(/gelo|frio/.test(name))return Snowflake;
  if(/raio|elétr|relâmp/.test(name))return Zap;
  if(/veneno|ácido/.test(name))return Skull;
  if(/radiante|luz/.test(name))return Sun;
  if(/necr|sombra/.test(name))return Moon;
  if(/cortante|perfurante/.test(name))return Slash;
  if(/vento|trovão/.test(name))return Wind;
  return Diamond;
}

export function DamageShares({shares}:{shares:DamageShare[]}){
  const peak=Math.max(1,...shares.map(s=>Math.max(s.before,s.after)));
  return <section className="damage-shares" aria-label="Dano por tipo">
    {shares.map(({type,affinity,before,after},i)=>{
      const Icon=element(type);
      return <div key={i} data-rule={affinity}
        title={type+' · '+before+' antes da defesa, '+after+' depois'}>
        <Icon aria-hidden/>
        <span>{type}<small>{labels[affinity]}</small></span>
        <span className="share-track" aria-hidden>
          <i style={{width:before/peak*100+'%'}}/>
          <i style={{width:after/peak*100+'%'}}/>
        </span>
        <span>{before}<span className="sr-only"> antes da defesa, </span><ArrowRight aria-hidden/><strong>{after}</strong><span className="sr-only"> depois</span></span>
      </div>;
    })}
  </section>;
}
