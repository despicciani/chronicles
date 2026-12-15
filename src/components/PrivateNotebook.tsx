import {useEffect,useRef,useState} from 'react';
import {BookOpen,Clock3,Download,Feather,History,Lock,Plus,Search,Trash2,Undo2,Upload,X} from 'lucide-react';
import {additions,backupNotes,findNotes,parseNotes,type Note} from '../shared/notebook';
import type {useNotebook} from './useNotebook';
import './notebook.css';

type Props={notebook:ReturnType<typeof useNotebook>;name:string;archive:()=>void;close:()=>void};
export function PrivateNotebook({notebook:{key,book,store},name,archive,close}:Props){
  const [query,search]=useState('');
  const [message,notify]=useState('');
  const [incoming,preview]=useState<Note[]>([]);
  const [confirm,ask]=useState<Note>();
  const body=useRef<HTMLTextAreaElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const current=useRef<HTMLButtonElement>(null);
  const file=useRef<HTMLInputElement>(null);
  const labels=new Map<string,string>();
  const counts=new Map<string,number>();
  for(const note of book.notes){
    const title=note.title.trim()||'Sem título';
    const number=(counts.get(title)??0)+1;
    counts.set(title,number);
    labels.set(note.id,number>1?title+' · '+number:title);
  }
  const active=book.notes.find(n=>n.id===book.active);
  const results=query.trim()?findNotes(book.notes,query):[];
  const extra=incoming.length?additions(book.notes,incoming):[];
  useEffect(()=>{current.current?.scrollIntoView({block:'nearest',inline:'nearest'});ask(undefined);},[book.active,query]);
  function exportFile(){
    try{
      const original=book.problem==='unreadable'?localStorage.getItem(key):null;
      const data=original??(book.problem==='unreadable'?(book.copy?backupNotes(parseNotes(book.copy)):null):backupNotes(book.notes));
      if(data===null)throw Error();
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
      link.download=(original!==null?'Original-':'Caderno-')+name.replace(/[^\p{L}\d-]+/gu,'-')+'.json';
      link.click();window.setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    }catch{notify('Não foi possível criar a cópia.');}
  }
  async function inspect(source:File){
    notify('');preview([]);
    try{
      if(source.size>32*1024*1024){notify('O arquivo excede 32 MB.');return;}
      const notes=parseNotes(await source.text(),true);
      if(!notes.length){notify('Este arquivo não contém abas.');return;}
      preview(notes);search('');ask(undefined);
    }catch{notify('Arquivo inválido. Escolha um caderno exportado pelo Chronicles.');}
  }
  function clue(){
    if(!active)return;
    const time=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    store.edit(active.id,{content:active.content+(active.content?'\n':'')+'• ['+time+'] '});
    requestAnimationFrame(()=>{const el=body.current;if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);el.scrollTop=el.scrollHeight;}});
  }
  return <section className="private-book" aria-label="Caderno privado" onKeyDown={e=>{
    e.stopPropagation();
    if(e.key==='Escape'){
      if(confirm)ask(undefined);else if(incoming.length)preview([]);else if(query)search('');else close();
    }else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();input.current?.select();}
  }}>
    <header><BookOpen/><div><strong>Caderno privado</strong><small>{name}</small></div>
      <button onClick={archive} title="Consultar anotações antigas"><History/>Antigas</button>
      <button onClick={close} title="Fechar caderno"><X/></button>
    </header>
    {book.problem&&<div className="book-warning" role="alert">
      {book.problem==='unreadable'?<>{book.copy?'Encontramos uma cópia local do caderno. Você pode restaurá-la ou exportá-la.':'Não foi possível ler o caderno. Nenhuma alteração foi feita.'}<button onClick={store.refresh}>Tentar ler</button>
        {book.copy&&<button onClick={()=>notify(store.restore()?'Caderno recuperado.':'Não foi possível restaurar. Confira o espaço disponível e tente ler novamente.')}><History/>Restaurar cópia local</button>}</>:
        book.problem==='changed'?<>Há outra versão salva. Suas alterações estão na memória.<button onClick={store.merge}>Juntar sem substituir</button></>:
        <>Falha ao salvar. Exporte uma cópia antes de sair.<button onClick={store.retry}>Tentar novamente</button></>}
    </div>}
    {active&&<>
      <div className="book-search"><Search/><input ref={input} value={query} type="search" placeholder="Buscar em todas as abas  ·  Ctrl F"
        aria-label="Buscar em todas as abas" onChange={e=>{search(e.target.value);ask(undefined);preview([]);}}/>
        <button title="Criar nova aba de anotação" onClick={()=>{search('');preview([]);store.create();}}><Plus/>Nova</button></div>
      {query.trim()?<div className="book-results">{results.length===0&&<small>Nenhuma aba encontrada.</small>}
        {results.map(({note,preview:snippet})=><button key={note.id} onClick={()=>{store.select(note.id);search('');}}>
          <b>{labels.get(note.id)}</b><small>{snippet}</small></button>)}</div>:
        <nav aria-label="Abas do caderno">{book.notes.map(note=><button key={note.id} ref={active===note?current:null}
          title={labels.get(note.id)} aria-pressed={active===note} onClick={()=>store.select(note.id)}>{labels.get(note.id)}</button>)}</nav>}
      {!query.trim()&&<>
        <div className="book-title"><Feather/><input value={active.title} aria-label="Título da nota" placeholder="Sem título"
          onChange={e=>store.edit(active.id,{title:e.target.value})}/>
          <button title="Inserir tópico com horário atual" onClick={clue}><Clock3/>Pista</button>
          <button title="Excluir esta aba" onClick={()=>ask(active)}><Trash2/></button></div>
        {confirm===active&&<div className="book-warning">Excluir esta aba?
          <button onClick={()=>{store.remove(active);ask(undefined);}}>Excluir</button><button onClick={()=>ask(undefined)}>Cancelar</button></div>}
        <textarea ref={body} key={active.id} aria-label="Texto da nota" placeholder="Registre pistas, nomes e teorias…"
          value={active.content} onChange={e=>store.edit(active.id,{content:e.target.value})}/>
        <div className="book-meta"><small>{book.notes.length} {book.notes.length===1?'aba':'abas'} · {active.content.length} caracteres</small>
          {book.removed&&<button onClick={store.undo}><Undo2/>Recuperar aba</button>}</div>
      </>}
    </>}
    {!!incoming.length&&<div className="book-import"><strong>{extra.length} {extra.length===1?'nova':'novas'} · {incoming.length-extra.length} {incoming.length-extra.length===1?'repetida':'repetidas'}</strong>
      <small>{extra.map(n=>n.title||'Sem título').join(' · ')||'Todas as abas já estão neste caderno.'}</small>
      <div>{extra.length>0&&<button disabled={!!book.problem} onClick={()=>{store.append(extra);preview([]);}}>Adicionar sem substituir</button>}
      <button onClick={()=>preview([])}>Fechar</button></div></div>}
    {message&&<small role="status">{message}</small>}
    <footer>
      <small><Lock/>{book.problem?'Sem gravação': 'Só neste PC'}</small>
      <button title="Baixar arquivo local com todas as abas" onClick={exportFile}><Download/>{active?'Exportar':'Obter original'}</button>
      <input hidden ref={file} type="file" accept=".json,application/json" onChange={e=>{
        const selected=e.target.files?.[0];e.target.value='';if(selected)void inspect(selected);
      }}/>
      <button disabled={!!book.problem} onClick={()=>file.current?.click()}><Upload/>Importar</button>
    </footer>
  </section>;
}
