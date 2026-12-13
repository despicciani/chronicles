import {Fragment,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronDown,ChevronUp,Feather,LockKeyhole,Mail,Moon,Search,Sun,X,ZoomIn} from 'lucide-react';
import {ClueLens} from './ClueLens';
import {useTableBookmark} from './useTableBookmark';
import {searchText} from '../utils/searchText';
import './letterReader.css';

// Only a fraction of the scroll range is retained in this window. Never store the letter body.
const progress=new Map<string,number>();

// Preserve original UTF-16 offsets when removing accents and variation selectors.
function searchable(body:string){
  const offsets:number[]=[];
  let folded='',cursor=0;
  for(const char of body){
    const value=char.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
    for(let i=0;i<value.length;i++)offsets.push(cursor);
    folded+=value;
    cursor+=char.length;
  }
  offsets.push(cursor);
  return {folded,offsets};
}

export function letterBody(text?:string,description?:string){
  return text?.trim()?text:description||'Pergaminho em branco.';
}

type Props={preview?:boolean;title:string;text:string;src?:string;bookmark:string;close:()=>void};
export function LetterReader({title,text,src,bookmark,close,preview}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const sheet=useRef<HTMLDivElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const [query,find]=useState('');
  const [selected,select]=useState(0);
  const [zoom,inspect]=useState(false);
  const [failed,fail]=useState(false);
  const [theme,changeTheme]=useTableBookmark('letter-paper','vellum' as string);
  const [size,setSize]=useTableBookmark('letter-scale','21' as string);
  const body=text;
  const needle=searchText(query);
  const length=needle.length;
  const source=useMemo(()=>length?searchable(body):null,[body,!!length]);
  const hits=useMemo(()=>{
    const spans:{start:number;end:number}[]=[];
    if(!source||!length)return spans;
    const {folded,offsets}=source;
    for(let i=folded.indexOf(needle);i>=0;i=folded.indexOf(needle,i+length)){
      spans.push({start:offsets[i],end:offsets[i+length]});
    }
    return spans;
  },[source,needle,length]);
  const index=selected<hits.length?selected:0;
  function step(offset:number){
    if(hits.length)select((index+offset+hits.length)%hits.length);
  }
  useLayoutEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  useLayoutEffect(()=>{
    const el=sheet.current!;
    el.scrollTop=(progress.get(bookmark)||0)*Math.max(0,el.scrollHeight-el.clientHeight);
  },[bookmark,size,!!length]);
  useLayoutEffect(()=>{
    if(!length)return;
    const current=sheet.current?.querySelector('mark[data-current=true]');
    current?.scrollIntoView({block:'center'});
  },[hits,index,length]);
  return createPortal(<dialog ref={dialog} className="missive" data-paper={theme} aria-label={title}
    data-modal-overlay="true" data-sub-overlay="true"
    onCancel={e=>{e.preventDefault();close()}}
    onWheel={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}
    onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)close()}}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==='Escape'){
        e.preventDefault();
        if(e.repeat)return;
        if(query){find('');select(0)}else close();
      }
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();search.current?.select()}
    }}>
    <header>
      <i aria-hidden="true"><Feather/></i>
      <div><small><LockKeyhole size={12}/> {preview?'Prévia do mestre':'Leitura privada'}</small><h2>{title}</h2></div>
      <button type="button" aria-label="Fechar carta" onClick={close}><X/></button>
    </header>
    <nav aria-label="Leitura da carta">
      <label><Search/><input ref={search} type="search" placeholder="Buscar na carta" aria-label="Buscar na carta"
        value={query} onChange={e=>{find(e.target.value);select(0)}}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();step(e.shiftKey?-1:1)}}}/>
        {length>0&&<output aria-live="polite">{hits.length?index+1+'/'+hits.length:'Sem resultados'}</output>}
      </label>
      {length>0&&<>
        <button type="button" aria-label="Anterior" disabled={hits.length<2} onClick={()=>step(-1)}><ChevronUp/></button>
        <button type="button" aria-label="Próxima" disabled={hits.length<2} onClick={()=>step(1)}><ChevronDown/></button>
      </>}
      <button type="button" aria-label="Diminuir letra" disabled={+size<=17} onClick={()=>setSize(String(+size-2))}>A−</button>
      <button type="button" aria-label="Aumentar letra" disabled={+size>=29} onClick={()=>setSize(String(+size+2))}>A+</button>
      <button type="button" title="Leitura noturna" aria-label="Leitura noturna" aria-pressed={theme==='night'}
        onClick={()=>changeTheme(theme==='night'?'vellum':'night')}>{theme==='night'?<Sun/>:<Moon/>}</button>
    </nav>
    <div className="missive-page" ref={sheet} tabIndex={0} aria-label="Texto da carta"
      onScroll={e=>{
        const el=e.currentTarget,range=el.scrollHeight-el.clientHeight;
        if(range>0)progress.set(bookmark,el.scrollTop/range);
      }}>
      {src&&(failed?<p role="status">Ilustração indisponível</p>:
        <button className="missive-print" type="button" aria-label="Ampliar ilustração" onClick={()=>inspect(true)}>
          <img alt={title} src={src} onError={()=>fail(true)}/><ZoomIn/>
        </button>)}
      <article style={{fontSize:size+'px'}}>{hits.map(({start,end},i)=><Fragment key={start}>
        {body.slice(i?hits[i-1].end:0,start)}<mark data-current={index===i}>{body.slice(start,end)}</mark>
      </Fragment>)}{body.slice(hits.length?hits[hits.length-1].end:0)}</article>
      <div className="missive-end" aria-hidden="true">✦</div>
    </div>
    <footer><button type="button" onClick={close}><Mail/>{preview?'Voltar à escrita':'Guardar carta'}</button></footer>
    {zoom&&src&&<ClueLens title={title} src={src} close={()=>inspect(false)}/>}
  </dialog>,document.body);
}
