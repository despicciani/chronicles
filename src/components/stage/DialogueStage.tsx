import {useState,type CSSProperties} from 'react';
import {ChevronDown,ChevronUp,Feather,Send,X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {sides,stageSource} from '../../shared/spotlight';
import type {RpSpotlightEntry,RpSpotlightTone} from '../../shared/types';
import {TokenPortrait} from '../TokenPortrait';
import './dialogue.css';
import {CueBook} from './CueBook';

const tones:Record<RpSpotlightTone,[string,string]>={
  normal:['Natural','#e6c18a'],whisper:['Sussurro','#b8b6ed'],serious:['Sério','#9fcbdf'],
  epic:['Épico','#f6c264'],intense:['Intenso','#ef9582']
};

export function DialogueStage(){
  const {rpSpotlight,myPlayerId,campaign,role}=useCampaignFields('rpSpotlight','myPlayerId','campaign','role');
  if(!rpSpotlight.left&&!rpSpotlight.right)return null;
  return <section className="v-dialogue" aria-label="Em cena">
    {sides.map(side=>{
      const entry=rpSpotlight[side];
      return entry&&<Speaker key={JSON.stringify([campaign.id,myPlayerId,role,side,entry.characterId,entry.tokenId,entry.mapId])} entry={entry}/>;
    })}
  </section>;
}

function Speaker({entry:e}:{entry:RpSpotlightEntry}){
  const {role,myPlayerId,myCharacter,campaign,tokenSpeeches,clearRpSpotlight,enterRpSpotlight,resolveAssetUrl}=
    useCampaignFields('role','myPlayerId','myCharacter','campaign','tokenSpeeches','clearRpSpotlight','enterRpSpotlight','resolveAssetUrl');
  const [page,setPage]=useState<HTMLDivElement|null>(null);
  const [book,setBook]=useState(false);
  const [fold,setFold]=useState(false);
  const [editing,setEditing]=useState(false);
  const [draft,setDraft]=useState('');
  const [tone,setTone]=useState(e.tone);
  const {hero,token,map}=stageSource(campaign,e);
  const mine=role==='gm'||!!myCharacter&&myCharacter.id===e.characterId;
  const live=token&&Object.values(tokenSpeeches).find(line=>line.mapId===map?.id&&line.tokenId===token.id&&line.text);
  const portrait=hero?.portraitUrl||e.portraitUrl;
  const [label,accent]=tones[e.tone];
  const color=e.tone==='normal'?hero?.playerColor||e.color||accent:accent;
  function speak(){
    if(!draft.trim()||!mine)return;
    enterRpSpotlight({...e,dialogue:draft.trim(),tone});
    setDraft('');setEditing(false);
  }
  return <article className="v-speaker" data-side={e.slot} data-tone={e.tone}
    data-live={!!live} data-fold={fold} style={{'--ink':color} as CSSProperties}
    onKeyDown={event=>{
      event.stopPropagation();
      if(event.key==='Escape')book?setBook(false):editing?setEditing(false):setFold(true);
    }}>
    {!fold&&<div className="v-effigy">
      {portrait?<img src={resolveAssetUrl(portrait)} alt=""/>:<TokenPortrait name={e.speakerName} playerColor={color}
        frameStyle={hero?.tokenFrameStyle||e.frameStyle||'gold'} sizePx={65}/>}
      <svg viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true">
        <path d="M4 127V52Q4 16 50 3Q96 16 96 52V127Z M8 123V52Q8 20 50 7Q92 20 92 52V123Z"/>
        <path d="M4 95 10 114 29 127M96 95 90 114 71 127M42 7 50 16 58 7"/>
        <path fill="currentColor" d="m50 2 4 5-4 5-4-5Z"/>
      </svg>
    </div>}
    <div className="v-script">
      <header>
        <strong>{e.speakerName}</strong>
        {mine&&<CueBook storageKey={'chronicles.cues.'+JSON.stringify([campaign.id,myPlayerId,role,e.characterId||null,e.characterId?null:map?.id,e.characterId?null:e.tokenId])}
          page={page} entry={e} tones={tones} hidden={fold} open={book} live={!!live}
          toggle={()=>{setEditing(false);setBook(!book);}}/>}
        {mine&&!fold&&<button title="Continuar diálogo" aria-pressed={editing} onClick={()=>{setBook(false);setTone(e.tone);setEditing(!editing);}}><Feather/></button>}
        <button title={fold?'Expandir retrato':'Recolher só para mim'} onClick={()=>setFold(!fold)}>{fold?<ChevronUp/>:<ChevronDown/>}</button>
        {mine&&!fold&&<button title="Tirar de cena para todos" onClick={()=>clearRpSpotlight(e.slot)}><X/></button>}
      </header>
      {!fold&&<>
        <div className="v-rubric">
          {e.subtitle&&<span>{e.subtitle}</span>}
          {live?<b>Falando{live.waiting?' · +'+live.waiting:''}</b>:e.tone!=='normal'&&<b>{label}</b>}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <p key={live?.id||e.id}>{live?.text||e.dialogue||<em>Em silêncio</em>}</p>
        </div>
        {mine&&<div ref={setPage}/>}
        {mine&&editing&&<div className="v-answer">
          <textarea autoFocus rows={2} maxLength={500} aria-label={'Próxima fala de '+e.speakerName}
            placeholder="Próxima fala para a mesa…" value={draft} onChange={evt=>setDraft(evt.target.value)}
            onKeyDown={evt=>{
              if(evt.key==='Enter'&&!evt.shiftKey&&!evt.nativeEvent.isComposing){evt.preventDefault();speak();}
            }}/>
          <footer>
            <select aria-label="Tom da fala" value={tone} onChange={evt=>setTone(evt.target.value as RpSpotlightTone)}>
              {Object.entries(tones).map(([id,[name]])=><option key={id} value={id}>{name}</option>)}
            </select>
            <small>{draft.length}/500</small>
            <button disabled={!draft.trim()} onClick={speak}><Send/>Falar</button>
          </footer>
          <small>{live?'Esta fala ficará em cena após o balão.':'Todos na mesa podem ler. Shift + Enter pula linha.'}</small>
        </div>}
      </>}
    </div>
  </article>;
}
