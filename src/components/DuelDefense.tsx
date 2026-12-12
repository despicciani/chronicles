import {ArrowRight,Feather,Shield,ShieldCheck} from 'lucide-react';
import type {CampaignState,CombatDuelState} from '../shared/types';
import {defenseOptions,dodgeRange} from '../shared/duelDefense';
import {planCost} from '../shared/turnPlan';
import './duel-defense.css';

type Props={campaign:CampaignState;duel:CombatDuelState;name:string;shield:()=>void;dodge:()=>void;pass:()=>void};
const range=(a:number,b:number)=>a===b?String(a):a+'–'+b;

export function DuelDefense({campaign,duel,name,shield,dodge,pass}:Props){
  const o=defenseOptions(campaign,duel);
  const ability=o.shield;
  const amount=ability?.costMp||0;
  const price=o.hero&&ability&&planCost(o.hero,campaign,ability.costResourceId||'mp',amount);
  const damage=duel.defenderCanUncannyDodge?dodgeRange(campaign,duel):undefined;
  const Guard=o.blocks?ShieldCheck:Shield;
  return <section className="duel-defense" aria-label="Reação defensiva">
    <header><strong>{name}</strong><small>Uma reação</small></header>
    {o.blocked&&<p role="status">{o.blocked}</p>}
    {duel.defenderCanShieldReaction&&<button type="button" data-guard="shield" onClick={shield} disabled={!ability}>
      <Guard/>
      <span>Escudo Arcano
        <small>{!ability?'Indisponível':amount&&price?amount+' '+(price.label||'PM')+' · Saldo '+price.available:'Sem custo adicional'}</small>
      </span>
      <span>CA {duel.defenderDefense} <ArrowRight/> {o.defense}
        <small data-blocks={o.blocks}>{o.blocks?'Bloqueia este golpe':'Ainda acerta'}</small>
      </span>
    </button>}
    {duel.defenderCanUncannyDodge&&<button type="button" data-guard="dodge" onClick={dodge} disabled={!o.dodge}>
      <Feather/>
      <span>Esquiva Sobrenatural<small>{o.dodge?'Metade do dano':'Indisponível'}</small></span>
      <span>{damage?<>{range(damage.min,damage.max)} <ArrowRight/> {range(damage.low,damage.high)}</>:'½ dano'}
        <small>Antes de resistências</small>
      </span>
    </button>}
    <button type="button" data-guard="pass" onClick={pass}>Deixar passar</button>
  </section>;
}
