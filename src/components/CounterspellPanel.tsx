import {useEffect,useState} from 'react';
import {CornerDownRight,Dices,Hourglass,ShieldCheck,ShieldX,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {counterspellBlock} from '../shared/counterspell';
import {maskHiddenNameForRole,maskHiddenNamesInText} from '../shared/rulesEngine';
import {planCost} from '../shared/turnPlan';
import {TokenPortrait} from './TokenPortrait';
import './counterspell.css';

export function CounterspellPanel(){
  const {campaign,connectedPlayers,role,myCharacter,counterspellPrompt:p,triggerCounterspellReaction,
    dismissCounterspellPrompt,pendingManualRoll,activeDuel}=useCampaignFields(
    'campaign','connectedPlayers','role','myCharacter','counterspellPrompt','triggerCounterspellReaction',
    'dismissCounterspellPrompt','pendingManualRoll','activeDuel');
  const [seen,setSeen]=useState<string>();
  useEffect(()=>{
    if(!p?.resolved)return;
    const timer=window.setTimeout(()=>setSeen(p.id),5200);
    return ()=>window.clearTimeout(timer);
  },[p?.id,p?.resolved]);
  if(!p||pendingManualRoll)return null;
  const gm=role==='gm';
  const caster=maskHiddenNameForRole(p.casterName,role,campaign,p.casterTokenId);
  const spell=maskHiddenNamesInText(p.spellName,role,campaign);
  if(p.resolved){
    if(seen===p.id)return null;
    const Icon=p.resolved.countered?ShieldCheck:ShieldX;
    return <aside className="cs-notice" data-countered={p.resolved.countered} role="status">
      <Icon/><span>{maskHiddenNamesInText(p.resolved.summary,role,campaign)}</span>
      <button type="button" aria-label="Fechar resultado" onClick={()=>setSeen(p.id)}><X/></button>
    </aside>;
  }
  const choices=p.reactors.filter(r=>gm||!!myCharacter && r.characterId===myCharacter.id);
  if(!choices.length){
    const ownCast=myCharacter && campaign.maps.some(m=>m.tokens.some(t=>
      t.id===p.casterTokenId && t.type==='character' && t.referenceId===myCharacter.id));
    if(!ownCast && (!activeDuel||activeDuel.id!==p.duelId))return null;
    return <aside className="cs-notice" role="status"><Hourglass/><span>{spell} · Aguardando Contramágica</span></aside>;
  }
  const automatic=p.spellLevel<=3;
  return <div className="cs-veil" data-modal-overlay="true">
    <section className="cs-dialog" data-gm={gm} role="dialog" aria-modal="true" aria-label="Contramágica">
      <header>
        <svg aria-hidden viewBox="0 0 72 72" fill="none" stroke="currentColor">
          <circle cx="36" cy="36" r="29" strokeDasharray="1 3"/>
          <path d="M36 2 44 21 65 17 51 36 65 55 44 51 36 70 28 51 7 55 21 36 7 17 28 21Z"/>
          <path d="M36 13 54 23 51 43 36 59 21 43 18 23Z" fill="#221c31" strokeWidth="1.6"/>
          <path d="M36 19 40 32 50 35 40 38 36 51 32 38 22 35 32 32Z" fill="#e4d7ff"/>
        </svg>
        <div><small>Contramágica · Reação</small>
          <h2>{spell}</h2><span>{caster} · {p.spellLevel}º círculo estimado</span>
        </div>
      </header>
      <div className="cs-rule">{automatic?<><ShieldCheck/>Anulação automática</>:<><Dices/>Teste de conjuração <b>CD {10+p.spellLevel}</b></>}</div>
      {gm&&choices.length>1&&<div className="cs-count" role="status">{choices.length} reações pendentes</div>}
      <div className="cs-options">
        {choices.map(r=>{
          const hero=campaign.characters.find(h=>h.id===r.characterId);
          const blocked=counterspellBlock(campaign,p,r);
          const cost=hero&&planCost(hero,campaign,r.costResourceId||'mp',r.mpCost);
          const name=maskHiddenNameForRole(r.name,role,campaign,r.tokenId);
          const reason=cost?.warning||blocked;
          const player=gm&&connectedPlayers.find(u=>u.role==='player'&&!u.inLobby && u.characterId===r.characterId);
          const controller=player?player.playerName||'Na mesa':hero?.ownerPlayerId?'Jogador offline':'Mestre';
          return <div className="cs-choice" key={r.tokenId}>
            <button type="button" disabled={!!blocked} title={blocked}
            onClick={()=>triggerCounterspellReaction(r.tokenId)}>
            <TokenPortrait name={name} playerColor={r.color} sizePx={36} frameStyle={hero?.tokenFrameStyle} imageUrl={hero?.portraitUrl}/>
            <span><strong>{name}</strong>
              {gm&&<small className="cs-controller" data-away={!!hero?.ownerPlayerId&&!player}>{controller}</small>}
              <small>{r.mpCost? r.mpCost+' '+(cost?.label||'')+' · Saldo '+(cost?.available??'—'):'Sem custo adicional'} · Reação</small></span>
            <b>{reason||(automatic?'Anular':'Rolar 1d20 '+(r.spellcastingMod<0?'− ':'+ ')+Math.abs(r.spellcastingMod))}</b>
            </button>
            {gm&&choices.length>1&&<button className="cs-skip" type="button" aria-label={'Passar apenas a reação de '+name}
              onClick={event=>{if(event.detail<2)dismissCounterspellPrompt({promptId:p.id,tokenId:r.tokenId})}}>
              <CornerDownRight size={16}/>Passar
            </button>}
          </div>;
        })}
      </div>
      <footer><button type="button" onClick={()=>dismissCounterspellPrompt({promptId:p.id})}>
        {gm?(choices.length>1?'Passar todas as reações':'Deixar a magia passar'):p.reactors.length>choices.length?'Passar minha reação':'Deixar a magia passar'}
      </button>{!automatic&&<small>O custo é pago ao rolar, mesmo em caso de falha.</small>}</footer>
    </section>
  </div>;
}
