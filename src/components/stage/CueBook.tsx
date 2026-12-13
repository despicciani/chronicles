import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {BookmarkPlus,BookOpen,Check,ChevronUp,LockKeyhole,Pencil,Plus,Send,Trash2,Undo2,X} from 'lucide-react';
import type {RpSpotlightEntry,RpSpotlightTone} from '../../shared/types';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {eventId} from '../../utils/eventId';
import {useSpeechDraft} from './useSpeechDraft';
import './cue-book.css';

type Cue={id:string;text:string;tone:RpSpotlightTone;spoken:boolean};
type Props={storageKey:string;entry:RpSpotlightEntry;tones:Record<RpSpotlightTone,[string,string]>;
  live:boolean;open:boolean;hidden:boolean;toggle:()=>void;page:HTMLDivElement|null};
const limit=32;

function read(key:string,tones:Props['tones']):Cue[]{
  try{
    const rows=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(rows)?rows.filter(row=>typeof row?.id==='string'&&typeof row.text==='string'&&
      row.text.trim()&&row.text.length<=500&&Object.hasOwn(tones,row.tone)).slice(0,limit):[];
  }catch{return [];}
}

export function CueBook({storageKey,entry,tones,live,open,hidden,toggle,page}:Props){
  const {enterRpSpotlight,isConnected}=useCampaignFields('enterRpSpotlight','isConnected');
  const [rows,setRows]=useState(()=>read(storageKey,tones));
  const {draft,setDraft,tone,setTone,editing,edit,restored,error,reset,discard,undo}=
    useSpeechDraft(storageKey+'.book',entry.tone,rows.map(row=>row.id));
  const [removed,remove]=useState<{row:Cue;index:number}>();
  const [skipSpoken,setSkipSpoken]=useState(false);
  const [pending,setPending]=useState('');
  const [failed,setFailed]=useState(false);
  const [volatile,setVolatile]=useState(false);
  const lock=useRef(false);
  const input=useRef<HTMLTextAreaElement>(null);
  const last=useRef(0);
  useEffect(()=>{if(open&&!hidden&&page)page.scrollIntoView({block:'nearest'});},[open,hidden,page]);
  function store(next:Cue[]){
    setRows(next);
    try{
      if(next.length)localStorage.setItem(storageKey,JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setVolatile(false);
    }catch{setVolatile(true);}
  }
  const canKeep=!live&&entry.dialogue.trim()&&!rows.some(row=>row.text===entry.dialogue&&row.tone===entry.tone);
  function keep(){
    if(!canKeep||rows.length>=limit||pending)return;
    store([{id:eventId('cue'),text:entry.dialogue,tone:entry.tone,spoken:true},...rows]);
    setSkipSpoken(false);
  }
  const filtering=skipSpoken&&rows.some(r=>r.spoken)&&rows.some(r=>!r.spoken);
  const lines=editing?[draft.trim()]:draft.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const tooLong=lines.some(line=>line.length>500);
  const tooMany=!editing&&rows.length+lines.length>limit;
  const ready=!!draft.trim()&&!tooLong&&!tooMany&&!pending;
  function save(){
    if(!ready)return;
    if(editing)store(rows.map(row=>row.id===editing?{...row,text:lines[0],tone,spoken:false}:row));
    else store([...rows,...lines.map(text=>({text,id:eventId('cue'),tone,spoken:false}))]);
    reset();input.current?.focus();
  }
  function send(row:Cue){
    if(lock.current||Date.now()-last.current<500||!isConnected||live)return;
    last.current=Date.now();
    lock.current=true;setFailed(false);setPending(row.id);
    enterRpSpotlight({...entry,dialogue:row.text,tone:row.tone},ok=>{
      lock.current=false;setPending('');setFailed(!ok);
      if(ok){
        // Another portrait can reopen this notebook while the receipt is in flight.
        const current=volatile?rows:read(storageKey,tones);
        if(current.some(item=>item.id===row.id&&item.text===row.text&&item.tone===row.tone))
          store(current.map(item=>item.id===row.id?{...item,spoken:true}:item));
      }
    });
  }
  if(hidden)return null;
  return <>
    <button type="button" title="Falas preparadas" aria-pressed={open} onClick={toggle} className="cue-toggle">
      <BookOpen/>{(draft||editing||rows.some(row=>!row.spoken))&&<i/>}
    </button>
    {open&&page&&createPortal(<section className="cue-book" aria-label="Falas preparadas">
      <div className="cue-heading"><LockKeyhole size={13}/> Só neste computador <small>{rows.filter(r=>!r.spoken).length} por falar</small></div>
      {canKeep&&<button type="button" className="cue-keep" onClick={keep} disabled={!!pending||rows.length>=limit}
        title="Guardar no caderno sem repetir na mesa"><BookmarkPlus/>{rows.length>=limit?'Caderno cheio':'Guardar a fala em cena'}</button>}
      {rows.some(r=>r.spoken)&&rows.some(r=>!r.spoken)&&
        <button type="button" className="cue-filter" aria-pressed={filtering} disabled={!!editing}
          onClick={()=>setSkipSpoken(!filtering)}>{filtering?'Mostrar também as ditas':'Ocultar as já ditas'}</button>}
      {!!rows.length&&<ol>{rows.map((row,index)=>filtering&&row.spoken?null:
        <li key={row.id} data-spoken={row.spoken}>
          <div className="cue-text"><small style={{color:tones[row.tone][1]}}>{row.spoken&&<Check size={13}/>}
            {row.spoken?'Dita · ':''}{tones[row.tone][0]}</small>{row.text}</div>
          <div className="cue-actions">
            {index>0&&!filtering&&<button title="Subir fala" disabled={!!pending} onClick={()=>{
              const next=rows.slice();next.splice(index,1);next.splice(index-1,0,row);store(next);
            }}><ChevronUp/></button>}
            <button title="Editar fala" disabled={!!pending||!!draft.trim()||!!editing} onClick={()=>{
              setDraft(row.text);edit(row.id);setTone(row.tone);input.current?.focus();
            }}><Pencil/></button>
            <button title="Remover fala" disabled={!!pending||editing===row.id} onClick={()=>{
              remove({row,index});store(rows.filter(r=>r.id!==row.id));
            }}><Trash2/></button>
            <button className="cue-send" disabled={!!pending||live||!isConnected||editing===row.id}
              title="Falar para todos" onClick={()=>send(row)}><Send/>{pending===row.id?'…':row.spoken?'Repetir':'Falar'}</button>
          </div>
        </li>)}</ol>}
      {removed&&rows.length<limit&&<button className="cue-undo" disabled={!!pending} onClick={()=>{
        const next=rows.slice();next.splice(removed.index,0,removed.row);store(next);remove(undefined);
      }}><Undo2/>Desfazer exclusão</button>}
      <div className="v-answer">
        {(draft||editing||undo||error)&&<div className="draft-status">
          <small>{error?'Rascunho sem cópia local':restored?'Rascunho recuperado':undo?'Rascunho descartado':'Rascunho salvo aqui'}</small>
          {undo?<button title="Recuperar rascunho" onClick={undo}><Undo2/>Desfazer</button>:
            !editing&&draft&&<button title="Descartar rascunho" onClick={discard}><Trash2/></button>}
        </div>}
        <textarea ref={input} rows={2} value={draft} onChange={ev=>setDraft(ev.target.value)}
          placeholder={editing?'Edite a fala…':'Cole uma ou várias falas, uma por linha…'} aria-label="Rascunho privado"
          onKeyDown={ev=>{if(ev.key==='Enter'&&ev.ctrlKey&&!ev.nativeEvent.isComposing){ev.preventDefault();save();}}}/>
        <footer>
          <select aria-label="Tom das falas preparadas" value={tone} onChange={ev=>setTone(ev.target.value as RpSpotlightTone)}>
            {Object.entries(tones).map(([id,[name]])=><option key={id} value={id}>{name}</option>)}
          </select>
          {editing&&<button title="Cancelar edição" onClick={discard}><X/></button>}
          <button disabled={!ready} title="Guardar sem publicar · Ctrl + Enter" onClick={save}><Plus/>{editing?'Salvar':'Guardar'+(lines.length>1?' '+lines.length:'')}</button>
        </footer>
        <small role="status">{tooLong?'Cada fala pode ter até 500 caracteres.':tooMany?'Cabem até 32 falas por personagem.':
          failed?'Envio sem confirmação. Confira o retrato antes de repetir.':!isConnected?'Sem conexão com a mesa.':live?'Aguarde o balão terminar para falar.':
          'Falar e Repetir são públicos, inclusive em Sussurro.'}</small>
        {volatile&&<small role="alert">Sem espaço local. As alterações podem se perder ao sair de cena.</small>}
      </div>
    </section>,page)}
  </>;
}
