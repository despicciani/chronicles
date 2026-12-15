import {ArrowDown,Dices,Feather,Footprints,Hourglass,Wind,ShieldCheck} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {featherOptions} from '../shared/featherFall';
import {getAbilityUsesRemaining} from '../shared/abilityResources';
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
  const all=featherOptions(campaign,p);
  const offered=all.filter(o=>p.featherCasters?.some(c=>c.id===o.hero.id));
  const options=all.filter(o=>gm||myCharacter?.id===o.hero.id&&(mine||offered.includes(o)))
    .map(o=>({...o,blocked:o.blocked||(!offered.includes(o)?'Indisponível nesta queda':undefined)}))
    .sort((a,b)=>Number(!!a.blocked)-Number(!!b.blocked)||a.distance-b.distance);
  const availableCount=options.filter(o=>!o.blocked).length;
  if(!gm&&(!target||(!mine&&!options.length)))return null;
  const name=!gm&&target?.isHidden?'???':maskHiddenNameForRole(p.name,role,campaign,p.tokenId);
  const dice=p.diceCount;
  const subject=campaign.characters.find(h=>h.id===p.characterId);
  return <aside key={p.id} className="fall-panel" aria-label="Queda">
    <header>
      <TokenPortrait name={name} sizePx={40} frameStyle={name==='???'?'runic':subject?.tokenFrameStyle||target?.frameStyle}
        playerColor={name==='???'?'#888':subject?.playerColor||p.color} imageUrl={name==='???'?undefined:subject?.portraitUrl||target?.imageUrl}/>
      <div role="status"><small>Queda{(p.queueCount||0)>1?' · '+p.queueCount+' na fila':''}</small>
        <strong>{name}</strong></div>
      <b><ArrowDown/>{p.heightMeters.toLocaleString('pt-BR')} m</b>
    </header>
    {!target?<p>O alvo saiu deste mapa.</p>:<>
      {p.reason&&<p>{maskHiddenNamesInText(p.reason,role,campaign)}</p>}
      <div className="fall-risk"><Dices/><div><small>Contusão · {dice}d6</small>
        <strong>{dice}–{dice*6} PV</strong></div>
        {campaign.compendium.conditions.some(c=>c.id==='cond-caido')&&<span>Caído</span>}</div>
      {!!options.length&&<section>
        <h3><Feather/>Queda Suave<small>{gm?availableCount+' de '+options.length+' disponíveis':'Reação'}</small></h3>
        {options.map(({hero,token,ability,cost,blocked,distance,limit,self})=>{
          const {label,available,warning}=planCost(hero,campaign,ability.costResourceId||'mp',cost);
          const uses=getAbilityUsesRemaining(hero,ability);
          const resource=label||(ability.costResourceId&&ability.costResourceId!=='mp'?'un.':'PM');
          const balance=available!==undefined&&cost>0?' · Saldo '+available+(!blocked?' → '+(available-cost):''):'';
          return <button type="button" key={token.id} title={blocked} disabled={!!blocked}
            onClick={()=>useFeatherFallReaction(hero.id)}>
            <TokenPortrait sizePx={32} name={hero.name} imageUrl={hero.portraitUrl||token.imageUrl}
              frameStyle={hero.tokenFrameStyle} playerColor={hero.playerColor}/>
            <span><strong>{hero.name}</strong>
              <small>{self?'Em si mesmo':distance.toLocaleString('pt-BR',{maximumFractionDigits:1})+' m de '+limit.toLocaleString('pt-BR')+' m'}
                {uses!==null?' · '+uses+(uses===1?' uso':' usos'):''}</small>
              <small>{cost?cost+' '+resource+balance:'Sem custo adicional'}</small>
            </span>
            <b>{blocked?(blocked.startsWith('Reação')||blocked.startsWith('Fora')?blocked:warning||blocked):<><ShieldCheck/>{self?'Amortecer':'Amparar'}</>}</b>
          </button>;
        })}
        {availableCount>0&&<small className="fall-note"><Wind/>Usa a reação para pousar sem dano de queda.</small>}
      </section>}
      {mine&&!gm&&offered.some(o=>o.hero.id!==myCharacter?.id&&!o.token.isHidden&&!o.blocked)&&
        <p>Um aliado pode amparar você antes da rolagem.</p>}
      {(gm||mine)&&<button type="button" className="fall-roll" onClick={rollFallDamageNow}>
        <Dices/>Rolar dano de queda · {dice}d6</button>}
    </>}
    {gm&&<button type="button" className="fall-safe" onClick={dismissFallDamagePrompt}>
      <Footprints/>{target?'Pouso seguro · Sem dano':'Descartar queda'}</button>}
    {gm&&!!p.upcoming?.length&&<footer className="fall-queue">
      <strong><Hourglass/>A seguir</strong>
      {p.upcoming.map((q,i)=><div key={i}><span>{q.name}</span><b>{q.heightMeters.toLocaleString('pt-BR')} m · {q.diceCount}d6</b></div>)}
      {(p.queueCount||0)>p.upcoming.length+1&&<small>Mais {(p.queueCount||0)-p.upcoming.length-1} na fila</small>}
    </footer>}
  </aside>;
}
