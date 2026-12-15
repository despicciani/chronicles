import {useLayoutEffect,useMemo,useState} from 'react';
import {MailOpen,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {ownedLetters,openPost,watchLetters} from '../services/letters';
import type {Character} from '../shared/types';
import {LetterReader,letterBody} from './LetterReader';
import {noticeKey,reconcileNotices,restoreNotices} from '../services/letterNotices';
import './letterArrival.css';

export function LetterArrival({hero,paused}:{hero:Character;paused:boolean}){
  const {campaign,myPlayerId,resolveAssetUrl,activeHandout,pendingManualRoll,activeDuel,activeCutIn,activeReward,
    activeBlackFlash,activeExecution,activeSavePrompt,counterspellPrompt,activeSkillCheck,latestRollForOverlay,tacticalAlert,pendingAttackChoice}=
    useCampaignFields('campaign','myPlayerId','resolveAssetUrl','activeHandout','pendingManualRoll','activeDuel','activeCutIn',
      'activeReward','activeBlackFlash','activeExecution','activeSavePrompt','counterspellPrompt','activeSkillCheck','latestRollForOverlay','tacticalAlert','pendingAttackChoice');
  const items=campaign.compendium.items;
  const mail=useMemo(()=>ownedLetters(hero,items),[hero.inventory,items]);
  // Vigil remounts this component when campaign, player or hero changes.
  const key=noticeKey(campaign.id,myPlayerId,hero.id);
  const [saved,save]=useState(()=>restoreNotices(key));
  const notices=useMemo(()=>reconcileNotices(mail,saved),[mail,saved]);
  const {queue}=notices;
  const [reading,read]=useState<string>();
  useLayoutEffect(()=>{
    if(saved!==notices)save(notices);
    if(reading&&!mail.has(reading))read(undefined);
  },[mail,saved,notices,reading]);
  useLayoutEffect(()=>{
    try{localStorage.setItem(key,JSON.stringify(notices))}catch{/* Keep live notices in memory. */}
  },[key,notices]);

  useLayoutEffect(()=>watchLetters(({heroId,itemId},open)=>{
    if(heroId!==hero.id||!mail.has(itemId))return;
    save(prev=>prev?.queue.includes(itemId)?{...prev,queue:prev.queue.filter(id=>id!==itemId)}:prev);
    if(open)read(itemId);
  }),[mail,hero.id]);

  if(paused||activeHandout||pendingManualRoll||activeDuel||activeCutIn||activeReward||activeBlackFlash||
    activeExecution||activeSavePrompt||counterspellPrompt||activeSkillCheck||latestRollForOverlay)return null;
  const opened=reading&&mail.get(reading);
  if(opened){
    const {item,entryId}=opened;
    return <LetterReader key={item.id} title={item.name}
      bookmark={JSON.stringify([campaign.id,'player',hero.id,entryId,item.id])}
      src={item.imageUrl?resolveAssetUrl(item.imageUrl):undefined}
      text={letterBody(item.letterText,item.description)} close={()=>read(undefined)}/>;
  }
  const next=mail.get(queue[0]);
  if(!next||tacticalAlert||pendingAttackChoice)return null;
  return <aside key={next.item.id} className="post-arrival" aria-label="Correspondência recebida">
    <button type="button" className="post-open" onClick={()=>openPost(hero.id,next.item.id)}>
      <svg viewBox="0 0 66 54" aria-hidden="true">
        <path fill="#b7895c" stroke="#4e3024" d="M3 11h60v39H3z"/>
        <path fill="#e1c397" stroke="#9a703e" d="M3 50l30-25 30 25Z"/>
        <path fill="#fadca8" stroke="#936137" d="M3 11h60L33 34Z"/>
        <g><circle cx="33" cy="32" r="10" stroke="#7c2c1e" strokeWidth="2" fill="#aa3a27"/>
          <path fill="#ffd391" d="m33 25 2 5 4 2-4 2-2 5-2-5-4-2 4-2Z"/></g>
      </svg>
      <span aria-live="polite"><small>{queue.length>1?queue.length+' cartas recebidas':'Carta recebida'}</small>
        <strong>{next.item.name||'Carta'}</strong></span>
      <b><MailOpen size={15}/>Ler</b>
    </button>
    <button type="button" className="post-later" title="Guardar avisos · Ctrl+K → Cartas"
      aria-label="Guardar avisos de cartas" onClick={()=>save({...notices,queue:[]})}><X size={16}/></button>
  </aside>;
}
