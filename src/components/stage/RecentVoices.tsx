import {useLayoutEffect,useEffect,useRef,useState} from 'react';
import {useVoiceBookmarks} from '../FieldBook';
import {BookMarked,BookmarkPlus,MessagesSquare,MapPin,Search,X} from 'lucide-react';
import {searchText} from '../../utils/searchText';
import type {MapToken,TokenSpeechEvent} from '../../shared/types';
import {recentSpeech,voiceHistoryLimit} from '../../shared/speech';
import './recent-voices.css';

type Row=Pick<TokenSpeechEvent,'id'|'tokenId'|'speakerName'|'text'|'createdAt'> & {source:string};
type Props={
  place:string;
  lines:TokenSpeechEvent[];
  resolve:(id:string)=>{token:MapToken;masked:boolean}|undefined;
  visit:(token:MapToken)=>void;
};
const identity=(t:MapToken)=>JSON.stringify([t.type,t.referenceId]);
const time=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit'});

export function RecentVoices({lines,resolve,visit,place}:Props){
  const [rows,setRows]=useState<Row[]>([]);
  const [open,toggle]=useState(false);
  const bookmarks=useVoiceBookmarks(open);
  const [query,find]=useState('');
  const [confirm,ask]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const seen=useRef(new Set<string>());
  // Record each displayed sentence once. A waiting line stays private until its bubble opens.
  useEffect(()=>{
    if(!lines.length)return;
    const fresh:Row[]=[];
    const active=new Set<string>();
    for(const {id,text,tokenId,speakerName,createdAt} of lines){
      if(!text)continue;
      active.add(id);
      if(seen.current.has(id))continue;
      const who=resolve(tokenId);
      if(who)fresh.unshift({id,text,tokenId,speakerName,createdAt,source:identity(who.token)});
    }
    // Keep all live ids even during large bursts, plus a short tail for temporary concealment.
    const tail=[...seen.current].filter(id=>!active.has(id)).slice(-voiceHistoryLimit);
    seen.current=new Set([...tail,...active]);
    if(fresh.length)setRows(old=>recentSpeech(old,fresh));
  },[lines,resolve]);
  useLayoutEffect(()=>{
    const panel=root.current?.querySelector('section');
    if(!panel)return;
    function align(){
      if(!panel)return;
      panel.style.transform='none';
      const bounds=panel.getBoundingClientRect();
      const x=Math.max(10-bounds.left,Math.min(0,innerWidth-10-bounds.right));
      const y=Math.max(0,10-bounds.top);
      panel.style.transform='translate('+x+'px,'+y+'px)';
    }
    const observer=new ResizeObserver(align);
    observer.observe(panel);align();
    window.addEventListener('resize',align);
    return ()=>{observer.disconnect();window.removeEventListener('resize',align)};
  },[open]);
  function close(){toggle(false);find('');ask(false)}
  useEffect(()=>{
    if(!open)return;
    function outside(e:PointerEvent){if(!root.current?.contains(e.target as Node))close()}
    function escape(e:KeyboardEvent){
      if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();root.current?.querySelector('button')?.focus()}
    }
    document.addEventListener('pointerdown',outside,true);
    window.addEventListener('keydown',escape,true);
    return ()=>{document.removeEventListener('pointerdown',outside,true);window.removeEventListener('keydown',escape,true)};
  },[open]);
  const lookup=new Map<string,ReturnType<Props['resolve']>>();
  const visible=rows.flatMap(row=>{
    if(!lookup.has(row.tokenId))lookup.set(row.tokenId,resolve(row.tokenId));
    const who=lookup.get(row.tokenId);
    if(!who||row.source!==identity(who.token))return [];
    return [{...row,bookmark:'voice-'+row.id,token:who.token,speakerName:who.masked?'???':row.speakerName}];
  });
  if(!visible.length&&!open)return null;
  const needle=searchText(query);
  const matches=visible.filter(r=>searchText(r.speakerName+' '+r.text).includes(needle));
  return <div className="voice-recall" ref={root}>
    <button type="button" aria-expanded={open} title="Falas recentes neste mapa" onClick={()=>open?close():toggle(true)}>
      <MessagesSquare size={15}/></button>
    {open&&<section aria-label="Falas recentes" onKeyDown={e=>e.stopPropagation()}>
      <header><MessagesSquare size={16}/>Falas recentes<button title="Fechar falas" onClick={close}><X size={15}/></button></header>
      <label><Search size={14}/><input autoFocus type="search" placeholder="Buscar personagem ou fala" aria-label="Buscar personagem ou fala" value={query} onChange={e=>find(e.target.value)}/></label>
      <ol>{matches.map(line=><li key={line.id}>
        <div><strong>{line.speakerName}</strong><time>{time.format(line.createdAt)}</time>
          <button title={'Localizar '+line.speakerName} onClick={()=>{visit(line.token);close()}}><MapPin size={14}/></button>
          {bookmarks.stored.has(line.bookmark)?
            <button className="recall-saved" title="Abrir em Minhas pistas" onClick={()=>{
              close();window.dispatchEvent(new CustomEvent('vigilia:inspect-clue',{detail:line.bookmark}));
            }}><BookMarked size={15}/></button>:
            <button title="Guardar fala nas minhas pistas" onClick={()=>bookmarks.keep(line.bookmark,line.speakerName,line.text||'',place,line.createdAt)}>
              <BookmarkPlus size={15}/>
            </button>}
        </div>
        <p>{line.text}</p>
      </li>)}</ol>
      {!matches.length&&<p role="status">{needle?'Nenhuma fala encontrada.':'Nenhuma fala visível.'}</p>}
      {bookmarks.error&&<p role="alert">{bookmarks.error}</p>}
      <footer>{confirm?<><button onClick={()=>ask(false)}>Cancelar</button>
        <button onClick={()=>{setRows([]);close()}}>Limpar só para mim</button></>:<>
        <span>Últimas {voiceHistoryLimit} falas · Só neste mapa</span><button disabled={!rows.length} onClick={()=>ask(true)}>Limpar</button></>}</footer>
    </section>}
  </div>;
}
