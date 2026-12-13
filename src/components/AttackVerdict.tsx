import {Flame, Shield, ShieldCheck, ShieldOff, Skull, Swords} from 'lucide-react';
import type {CombatDuelState} from '../shared/types';
import {criticalMultiplier} from '../shared/criticalDice';
import './attackVerdict.css';

// Only the visible defense can be used to describe the margin.
export function AttackVerdict({duel:d,defense}:{duel:CombatDuelState;defense:number|'??'}){
  const total=d.attackTotal;
  if(total===undefined)return null;
  const hit=d.hitSuccess;
  const critical=hit&&d.isCrit;
  const fumble=!hit&&d.isFumble;
  const shield=d.reactionShieldApplied;
  const gap=typeof defense==='number'?total-defense:undefined;
  const title=critical?'Acerto crítico':fumble?'Erro crítico':shield&&!hit?'Escudo Arcano':hit?'Acertou':'Bloqueado';
  const Icon=critical?Flame:fumble?Skull:shield?(hit?ShieldOff:ShieldCheck):hit?Swords:Shield;
  const tone=critical?'critical':fumble?'fumble':hit?'hit':'block';
  const cause=d.d20Natural===20?'20 natural':d.d20Natural!==undefined&&d.d20Natural>=(d.critRange??20)
    ?d.d20Natural+' natural':d.autoCritOnHit?'Crítico automático':'';
  const reason=critical?[cause,d.damageFormula?'Dados de dano ×'+criticalMultiplier(d.critMultiplier):''].filter(Boolean).join(' · '):
    fumble?(d.d20Natural===1?'1 natural':'Falha no dado'):
    gap===undefined?'Defesa oculta':
    gap===0&&hit?'Empate favorece o ataque':
    gap>0&&hit?gap+' acima da CA':
    gap<0&&!hit?(gap===-1?'Faltou 1 ponto':'Faltaram '+(-gap)+' pontos'):'';
  const note=shield&&hit?'Escudo insuficiente':d.reactionUncannyDodgeApplied?'Esquiva · metade do dano':'';
  return <div role="status" className="attack-verdict" data-tone={tone} key={[d.id,tone,shield,note].join('/')}>
    <div className="verdict-score"><small>Ataque</small><b>{total}</b></div>
    <div className="verdict-cause">
      <div><i/><Icon size={18}/><strong>{title}</strong><i/></div>
      <span>{[reason,note].filter(Boolean).join(' · ')}</span>
    </div>
    <div className="verdict-score"><small>CA</small><b>{defense}</b></div>
  </div>;
}
