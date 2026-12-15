import {useMemo,useSyncExternalStore} from 'react';
import {privateNotesPrefix} from '../shared/privateNotes';
import {additions,newNote,parseNotes,type Note} from '../shared/notebook';

import {readCopy,restoreNotebook,writeNotebook} from '../shared/notebookRecovery';

type Problem='unreadable'|'quota'|'changed'|'';
type Book={notes:Note[];active:string;problem:Problem;copy?:string|null;removed?:{note:Note;index:number;starter?:Note}};
const books=new Map<string,ReturnType<typeof notebook>>();

function notebook(key:string){
  let raw:string|null=null;
  const bookmark='chronicles.last-note.'+key;
  const listeners=new Set<()=>void>();
  function load():Book{
    if(!key)return {notes:[],active:'',problem:''};
    try{
      raw=null;
      raw=localStorage.getItem(key);
      if(raw===null){
        const copy=readCopy(localStorage,key);
        if(copy)return {notes:[],active:'',problem:'unreadable',copy};
      }
      const notes=raw===null?[]:parseNotes(raw);
      if(!notes.length)notes.push(newNote());
      let active=notes[0].id;
      try{
        const last=sessionStorage.getItem(bookmark);
        if(last&&notes.some(n=>n.id===last))active=last;
      }catch{/* The notebook works even without a session bookmark. */}
      return {notes,active,problem:''};
    }catch{return {notes:[],active:'',problem:'unreadable',copy:raw!==null?readCopy(localStorage,key):null};}
  }
  let book=load();
  function update(next:Book){
    if(key&&next.active&&next.active!==book.active){
      try{sessionStorage.setItem(bookmark,next.active);}catch{/* Optional bookmark. */}
    }
    book=next;
    listeners.forEach(fn=>fn());
  }
  function refresh(){
    if(book.problem==='quota'||book.problem==='changed')return;
    const next=load();
    if(next.notes.some(n=>n.id===book.active))next.active=book.active;
    update(next);
  }
  function save(next:Book){
    if(book.problem==='unreadable')return;
    try{
      if(localStorage.getItem(key)!==raw){update({...next,problem:'changed'});return;}
      const json=JSON.stringify(next.notes);
      writeNotebook(localStorage,key,json);
      raw=json;update({...next,problem:''});
    }catch{update({...next,problem:'quota'});}
  }
  function append(incoming:Note[]){
    if(book.problem)return;
    const extra=additions(book.notes,incoming);
    if(extra.length)save({...book,notes:[...book.notes,...extra],active:extra[0].id});
    else if(incoming.length){
      const match=book.notes.find(n=>n.title===incoming[0].title&&n.content===incoming[0].content);
      if(match)update({...book,active:match.id});
    }
    return !book.problem;
  }
  function merge(){
    try{
      const stored=localStorage.getItem(key);
      const current=stored===null?[]:parseNotes(stored);
      const extra=additions(current,book.notes).map(n=>({...n,id:newNote().id}));
      const active=book.notes.find(n=>n.id===book.active);
      const notes=[...current,...extra];
      raw=stored;
      save({...book,removed:undefined,notes,active:notes.find(n=>n.title===active?.title&&n.content===active?.content)?.id||notes[0].id});
    }catch{update({...book,problem:'changed'});}
  }
  function storage(e:StorageEvent){if(!e.key||e.key===key)refresh();}
  return {
    get:()=>book,
    subscribe(fn:()=>void){
      if(!listeners.size&&key){
        window.addEventListener('storage',storage);
        try{if(localStorage.getItem(key)!==raw)refresh();}catch{refresh();}
      }
      listeners.add(fn);
      return ()=>{
        listeners.delete(fn);
        if(!listeners.size){
          window.removeEventListener('storage',storage);
          queueMicrotask(()=>{if(!listeners.size&&!book.problem&&!book.removed&&books.get(key)?.get()===book)books.delete(key);});
        }
      };
    },
    restore(){
      if(book.problem!=='unreadable'||!book.copy)return false;
      try{
        const ok=restoreNotebook(localStorage,key,raw,book.copy);
        refresh();
        return ok;
      }catch{return false;}
    },
    refresh,merge,append,retry:()=>save(book),
    select:(active:string)=>update({...book,active}),
    create(){
      const note=newNote('Assunto '+(book.notes.length+1));
      save({...book,active:note.id,notes:[...book.notes,note]});
    },
    edit(id:string,patch:Partial<Pick<Note,'content'|'title'>>){
      save({...book,notes:book.notes.map(n=>n.id===id?{...n,...patch,updatedAt:Date.now()}:n)});
    },
    remove(note:Note){
      const index=book.notes.indexOf(note);
      if(index<0)return;
      const notes=book.notes.filter(n=>n!==note);
      const starter=notes.length?undefined:newNote();
      if(starter)notes.push(starter);
      save({...book,notes,active:notes[Math.min(index,notes.length-1)].id,removed:{note,index,starter}});
    },
    undo(){
      if(!book.removed)return;
      const {note,index,starter}=book.removed;
      const notes=book.notes.filter(n=>n!==starter);
      notes.splice(index,0,note);
      save({...book,notes,active:note.id,removed:undefined});
    }
  };
}

export function useNotebook(campaign:string,hero?:{id:string;vaultId?:string}){
  const key=hero?privateNotesPrefix+campaign+':'+(hero.vaultId||hero.id):'';
  const store=useMemo(()=>{
    if(!books.has(key))books.set(key,notebook(key));
    return books.get(key)!;
  },[key]);
  const book=useSyncExternalStore(store.subscribe,store.get);
  return {key,book,store};
}
