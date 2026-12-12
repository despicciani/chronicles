import {ArrowDown,Dices,Feather,Footprints} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {featherOptions} from '../shared/featherFall';
import {planCost} from '../shared/turnPlan';
import {maskHiddenNameForRole,maskHiddenNamesInText} from '../shared/rulesEngine';
import {TokenPortrait} from './TokenPortrait';
import './fall-panel.css';

export function FallPanel(){
  const {campaign,role,myCharacter,fallDamagePrompt:p,rollFallDamageNow,useFeatherFallReaction,
    dismissFallDamagePrompt,pendingManualRoll,activeDuel,counterspellPrompt}=useCampaignFields(
    'campaign','role','myCharacter','fallDamagePrompt','rollFallDamageNow','useFeatherFallReaction',
    'dismissFallDamagePrompt','pendingManualRoll','activeDuel','counterspellPrompt');
  if(!p||pendingManualRoll||activeDuel||(counterspellPrompt&&!counterspellPrompt.resolved))return null;
  const gm=role==='gm';
  const mine=!!myCharacter&&p.characterId===myCharacter.id;
  const map=campaign.maps.find(m=>m.id===p.mapId);
  const target=map?.tokens.find(t=>t.id===p.tokenId);
  const offered=featherOptions(campaign,p).filter(o=>p.featherCasters?.some(c=>c.id===o.hero.id));
  const options=offered.filter(o=>gm||myCharacter?.id===o.hero.id);
  if(!gm&&(!target||(!mine&&!options.length)))return null;
  const name=!gm&&target?.isHidden?'???':maskHiddenNameForRole(p.name,role,campaign,p.tokenId);
  const dice=p.diceCount;
  return <aside key={p.id} className="fall-panel" aria-label="Queda">
    <header>
      <TokenPortrait name={name} sizePx={40} frameStyle={name==='???'?'runic':target?.frameStyle}
        playerColor={name==='???'?'#888':p.color} imageUrl={name==='???'?undefined:target?.imageUrl}/>
      <div role="status"><small>Queda{(p.queueCount||0)>1?' · '+p.queueCount+' na fila':''}</small>
        <strong>{name}</strong></div>
      <b><ArrowDown/>{p.heightMeters.toLocaleString('pt-BR')} m</b>
    </header>
    {!target?<p>O alvo saiu deste mapa.</p>:<>
      {p.reason&&<p>{maskHiddenNamesInText(p.reason,role,campaign)}</p>}
      <div className="fall-risk"><Dices/>{dice}d6 · {dice}–{dice*6} Contusão
        {campaign.compendium.conditions.some(c=>c.id==='cond-caido')&&<span>Caído</span>}</div>
      {!!options.length&&<section>
        <h3><Feather/> Queda Suave <small>Reação</small></h3>
        {options.map(({hero,token,ability,cost,blocked})=>{
          const {label,available,warning}=planCost(hero,campaign,ability.costResourceId||'mp',cost);
          return <button type="button" key={token.id} title={blocked} disabled={!!blocked}
            onClick={()=>useFeatherFallReaction(hero.id)}>
            <span>{hero.name}<small>{cost?cost+' '+(label||'')+' · Saldo '+(available??'—'):'Sem custo adicional'}</small></span>
            <b>{warning||blocked||(hero.id===p.characterId?'Amortecer queda':'Amparar')}</b>
          </button>;
        })}
      </section>}
      {mine&&!gm&&offered.some(o=>o.hero.id!==myCharacter?.id&&!o.token.isHidden&&!o.blocked)&&
        <p>Um aliado pode amparar você antes da rolagem.</p>}
      {(gm||mine)&&<button type="button" className="fall-roll" onClick={rollFallDamageNow}>
        <Dices/>Rolar dano de queda · {dice}d6</button>}
    </>}
    {gm&&<button type="button" className="fall-safe" onClick={dismissFallDamagePrompt}>
      <Footprints/>{target?'Pouso seguro · Sem dano':'Descartar queda'}</button>}
  </aside>;
}
