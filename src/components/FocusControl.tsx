import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Diamond, Link2, Unlink, Sparkles } from 'lucide-react';
import {castChange,castReview,type CastStamp,type SpellSwitch} from '../shared/castReview';
import type { Character } from '../shared/types';
import { focusChanges } from '../shared/focusChanges';
import { useCampaignFields } from '../context/campaign/useCampaign';

export function FocusControl({hero, sheet=false}:{hero:Character;sheet?:boolean}) {
  const {campaign,role,setCharacterConcentration}=useCampaignFields('campaign','role','setCharacterConcentration');
  const [decision,setDecision]=useState<{id:string;from:string;to:string|null}>();
  const spell=hero.concentratingSpell;
  const editing=sheet && role==='gm';
  const open=!!decision && decision.from===spell && decision.id===hero.id;
  useEffect(()=>{if(!open)setDecision(undefined)},[open]);
  if(!spell && !editing) return null;
  const choose=(to:string|null)=>{
    if(!spell) setCharacterConcentration(hero.id,to);
    else if(spell!==to) setDecision({id:hero.id,from:spell,to});
  };
  return <>
    {editing ? <select className="focus-trigger" aria-label="Concentração" value={spell||''}
      onChange={e=>choose(e.target.value||null)}>
      <option value="">Sem concentração</option>
      {[...new Set([...(hero.knownAbilityIds||[]).map(id=>campaign.compendium.abilities.find(a=>a.id===id)?.name),
        ...(hero.customAbilities||[]).map(a=>a.name),spell])].filter(Boolean).map(name=>
          <option key={name} value={name!}>{name}</option>)}
    </select> : <button type="button" className="focus-trigger" data-sheet={sheet}
      aria-haspopup="dialog" aria-expanded={open} onClick={()=>choose(null)}
      title={'Revisar concentração em '+spell}>
      <Sparkles size={15}/><span>{spell}</span>
    </button>}
    {open && <FocusReview decision={decision} finish={ok=>{
      setDecision(undefined);
      if(ok)setCharacterConcentration(hero.id,decision.to);
    }}/>}
  </>;
}

type Decision={id:string;from:string;to:string|null};
export function FocusReview({decision,finish,castStamp}:{
  decision: Decision|SpellSwitch; finish:(ok:boolean)=>void; castStamp?:CastStamp;
}) {
  const {campaign,role,activeSavePrompt}=useCampaignFields('campaign','role','activeSavePrompt');
  const hero=campaign.characters.find(c=>c.id===decision.id);
  const dialog=useRef<HTMLDialogElement>(null);
  const title=useId();
  const spell=hero?.concentratingSpell;
  const pending=activeSavePrompt?.kind==='concentration' && activeSavePrompt.targets.some(
    t=>t.characterId===decision.id && !t.applied);
  const open=!!hero && spell===decision.from;
  useEffect(()=>{
    if(!open) {finish(false);return}
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[open]);
  if(!open || !hero)return null;
  const rows=focusChanges(campaign,hero,decision.to,role==='gm');
  const cast='action' in decision ? castReview(campaign,hero,role,decision) : undefined;
  const stale=cast && castStamp && castChange(castStamp,cast.stamp);
  return createPortal(<dialog ref={dialog} className="focus-review" aria-labelledby={title}
      onCancel={()=>finish(false)} onClick={e=>{e.stopPropagation();if(e.target===dialog.current)finish(false)}}
      onKeyDown={e=>e.stopPropagation()}>
      <section>
        <header><Diamond size={13}/>Concentração · {hero.name}</header>
        <h2 id={title}>{spell}</h2>
        <p>{decision.to?'Substituir por '+decision.to+'?':'Encerrar a concentração nesta magia?'}</p>
        {rows.length>0 && <ul>{rows.map(({name,condition,kept},i)=>
          <li key={i} data-kept={kept}>
            {kept?<Link2 size={16}/>:<Unlink size={16}/>}
            <strong>{name}</strong><span>{condition} · {kept?'continua':'termina'}</span>
          </li>)}</ul>}
        {rows.some(r=>r.kept)&&<p>Uma segunda fonte mantém a condição em verde.</p>}
        {cast && <div className="cast-cost"><strong>{cast.costLabel}</strong><span>{cast.cost}</span></div>}
        {stale && <p role="alert">{stale} Escolha a magia novamente.</p>}
        {pending && <p role="alert">Resolva o teste de concentração pendente primeiro.</p>}
        <footer>
          <button type="button" onClick={()=>finish(false)}>{cast?'Cancelar':'Manter'}</button>
          <button type="button" disabled={pending || !!stale} onClick={()=>{
            finish(true);
          }}>{cast?'Confirmar troca':decision.to?'Substituir':'Encerrar'}</button>
        </footer>
      </section>
    </dialog>,document.body);
}

export function SpellReviewHost(){
  const {spellReview}=useCampaignFields('spellReview');
  return spellReview ? <FocusReview decision={spellReview.cast} castStamp={spellReview.stamp} finish={spellReview.finish}/> : null;
}
