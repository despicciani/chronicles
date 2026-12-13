import {useSpeechDraft} from './useSpeechDraft';
import {useRef,useState,type CSSProperties} from 'react';
import {ChevronDown,ChevronUp,Feather,Send,Undo2,Trash2,X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {sides,stageSource} from '../../shared/spotlight';
import type {RpSpotlightEntry,RpSpotlightTone} from '../../shared/types';
import {VeiledPortrait} from './VeiledPortrait';
import {SpokenLines} from './SpokenLines';
import {Flame,CloudMoon,Sun,Shield,Feather as Quill} from 'lucide-react';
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
  const {role,isConnected,myPlayerId,myCharacter,campaign,tokenSpeeches,clearRpSpotlight,enterRpSpotlight,resolveAssetUrl}=
    useCampaignFields('role','isConnected','myPlayerId','myCharacter','campaign','tokenSpeeches','clearRpSpotlight','enterRpSpotlight','resolveAssetUrl');
  const [page,setPage]=useState<HTMLDivElement|null>(null);
  const [book,setBook]=useState(false);
  const [fold,setFold]=useState(false);
  const [editing,setEditing]=useState(false);
  const {hero,token,map}=stageSource(campaign,e);
  const storageKey='chronicles.cues.'+JSON.stringify([campaign.id,myPlayerId,role,e.characterId||null,e.characterId?null:e.mapId||map?.id,e.characterId?null:e.tokenId]);
  const {draft,setDraft,tone,setTone,restored,error,confirm,discard,undo}=useSpeechDraft(storageKey+'.reply',e.tone);
  const [sending,setSending]=useState(false);
  const [failed,setFailed]=useState(false);
  const lock=useRef(false);
  const mine=role==='gm'||!!myCharacter&&myCharacter.id===e.characterId;
  const live=token&&Object.values(tokenSpeeches).find(line=>line.mapId===map?.id&&line.tokenId===token.id&&line.text);
  const portrait=hero?.portraitUrl||e.portraitUrl;
  const src=portrait?resolveAssetUrl(portrait):'';
  const [broken,setBroken]=useState('');
  const face=src&&src!==broken?<img src={src} alt="" onError={()=>setBroken(src)}/>:<VeiledPortrait/>;
  const Sigil={intense:Flame,whisper:CloudMoon,epic:Sun,serious:Shield,normal:Quill}[e.tone];
  const [label,accent]=tones[e.tone];
  const color=e.tone==='normal'?hero?.playerColor||e.color||accent:accent;
  function speak(){
    if(!draft.trim()||!mine||lock.current||!isConnected)return;
    lock.current=true;setSending(true);setFailed(false);
    enterRpSpotlight({...e,dialogue:draft.trim(),tone},ok=>{
      lock.current=false;setSending(false);setFailed(!ok);
      if(ok){confirm();setEditing(false);}
    });
  }
  return <article className="v-speaker" data-side={e.slot} data-tone={e.tone}
    data-live={!!live} data-fold={fold} style={{'--ink':color} as CSSProperties}
    onKeyDown={event=>{
      event.stopPropagation();
      if(event.key==='Escape')book?setBook(false):editing?setEditing(false):setFold(true);
    }}>
    {!fold&&<div className="v-effigy">
      <div className="stage-face">{face}</div>
      <div className="stage-dust" aria-hidden="true"><i/><i/><i/><i/><i/></div>
      <svg viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true">
        <path d="M4 127V52Q4 16 50 3Q96 16 96 52V127Z M8 123V52Q8 20 50 7Q92 20 92 52V123Z"/>
        <path d="M4 95 10 114 29 127M96 95 90 114 71 127M42 7 50 16 58 7"/>
        <path fill="currentColor" d="m50 2 4 5-4 5-4-5Z"/>
      </svg>
    </div>}
    <div className="v-script">
      <header>
        <span aria-hidden="true" className="stage-mini">{face}</span>
        <strong>{e.speakerName}</strong>
        {mine&&<CueBook storageKey={storageKey}
          page={page} entry={e} tones={tones} hidden={fold} open={book} live={!!live}
          toggle={()=>{setEditing(false);setBook(!book);}}/>}
        {mine&&!fold&&<button className="reply-toggle" title="Continuar diálogo" aria-pressed={editing} onClick={()=>{setBook(false);if(!draft)setTone(e.tone);setEditing(!editing);}}><Feather/>{draft&&<i/>}</button>}
        <button title={fold?'Expandir retrato':'Recolher só para mim'} onClick={()=>setFold(!fold)}>{fold?<ChevronUp/>:<ChevronDown/>}</button>
        {mine&&!fold&&<button title="Tirar de cena para todos" onClick={()=>clearRpSpotlight(e.slot)}><X/></button>}
      </header>
      {!fold&&<>
        <div className="v-rubric">
          {e.subtitle&&<span>{e.subtitle}</span>}
          <Sigil size={13} aria-hidden="true"/>
          {live?<b>Falando{live.waiting?' · +'+live.waiting:''}</b>:<b>{label}</b>}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div className="stage-rule" aria-hidden="true" key={'line-'+(live?.id||e.id)}><i/></div>
          <p key={live?.id||e.id}>{live?.text||e.dialogue||<em>Em silêncio</em>}</p>
        </div>
      </>}
      <SpokenLines key={e.speakerName} entry={e} fold={fold} live={live?.text?{id:live.id,text:live.text}:undefined}/>
      {!fold&&<>
        {mine&&<div ref={setPage}/>}
        {mine&&editing&&<div className="v-answer">
          <textarea autoFocus disabled={sending} rows={2} maxLength={500} aria-label={'Próxima fala de '+e.speakerName}
            placeholder="Próxima fala para a mesa…" value={draft} onChange={evt=>{setFailed(false);setDraft(evt.target.value);}}
            onKeyDown={evt=>{
              if(evt.key==='Enter'&&!evt.shiftKey&&!evt.nativeEvent.isComposing){evt.preventDefault();if(!evt.repeat)speak();}
            }}/>
          <footer>
            <select disabled={sending} aria-label="Tom da fala" value={tone} onChange={evt=>setTone(evt.target.value as RpSpotlightTone)}>
              {Object.entries(tones).map(([id,[name]])=><option key={id} value={id}>{name}</option>)}
            </select>
            <small>{draft.length}/500</small>
            <button disabled={sending||!isConnected||!draft.trim()} onClick={speak}><Send/>{sending?'Enviando…':'Falar'}</button>
          </footer>
          <div className="draft-status">
            <small role="status">{error?'Não foi possível salvar neste computador.':failed?'Sem confirmação. Confira o retrato antes de reenviar.':
              !isConnected?'Sem conexão. Aguarde para falar.':restored?'Rascunho recuperado':draft?'Rascunho salvo aqui':''}</small>
            {draft&&!sending&&<button title="Descartar rascunho" onClick={()=>{discard();setFailed(false);}}><Trash2/></button>}
            {undo&&<button title="Recuperar rascunho" onClick={undo}><Undo2/>Desfazer</button>}
          </div>
          <small>{live?'Esta fala ficará em cena após o balão.':'Todos na mesa podem ler. Shift + Enter pula linha.'}</small>
        </div>}
      </>}
    </div>
  </article>;
}
