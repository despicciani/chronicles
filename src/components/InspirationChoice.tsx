import {Dices,Star} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {getHeroInspirationPoints} from '../shared/rulesEngine';
import type {TacticalSavePrompt,TacticalSaveTargetEntry} from '../shared/types';
import './inspirationChoice.css';

export function InspirationChoice({prompt:p,target:t}:{prompt:TacticalSavePrompt;target:TacticalSaveTargetEntry}){
  const {campaign,rerollSaveWithInspiration,acceptFailedSaveTarget}=useCampaignFields(
    'campaign','rerollSaveWithInspiration','acceptFailedSaveTarget');
  const hero=campaign.characters.find(c=>c.id===t.characterId);
  const points=getHeroInspirationPoints(hero);
  if(!points)return null;
  const condition=campaign.compendium.conditions.find(c=>c.id===(p.applyConditionId||p.removeConditionOnPassId));
  const consequence=p.kind==='concentration'?'Perde a concentração':
    p.kind==='condition-save'?'Mantém '+(condition?.name||'a condição'):
    [t.damageToApply>0?t.damageToApply+' de dano base':'',p.applyConditionId?(condition?.name||'Aplica condição'):''].filter(Boolean).join(' · ');
  return <section className="inspire-choice" aria-label="Inspiração heroica">
    <div><strong>Inspiração</strong>
      <span aria-label={points+' de 3 pontos'}>{[0,1,2].map(i=><Star key={i} size={15} aria-hidden
        fill={i<points?'currentColor':'none'} data-spend={i===points-1}/>)}</span>
      <small>Ao repetir · {points} → {points-1}</small>
    </div>
    {consequence&&<p>Se aceitar · {consequence}</p>}
    <footer>
      <button type="button" onClick={()=>acceptFailedSaveTarget(t.tokenId)}>Aceitar falha</button>
      <button type="button" className="rpg-btn-primary" onClick={()=>rerollSaveWithInspiration(t.tokenId)}>
        <Dices size={15}/> Rolar de novo</button>
    </footer>
  </section>;
}
