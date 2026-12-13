import {eventId} from '../utils/eventId';

export type Note={id:string;title:string;content:string;updatedAt:number};
export function newNote(title='Sessão Atual',content=''):Note{
  return {id:eventId('note'),title,content,updatedAt:Date.now()};
}

const format='chronicles.private-notes.v1';
export function backupNotes(notes:Note[]){
  return JSON.stringify({format,notes:notes.map(({title,content,updatedAt})=>({title,content,updatedAt}))},null,2);
}

export function parseNotes(raw:string,backup=false):Note[]{
  const value=JSON.parse(raw);
  const list=backup?value?.format===format&&value.notes:value;
  if(!Array.isArray(list))throw Error('Formato de caderno desconhecido');
  const used=new Set<string>();
  return list.map(row=>{
    if(!row||typeof row.content!=='string'||typeof row.title!=='string')throw Error('Aba ilegível');
    const id=!backup&&typeof row.id==='string'&&row.id&&!used.has(row.id)?row.id:eventId('note');
    used.add(id);
    return {id,title:row.title,content:row.content,updatedAt:Number.isFinite(row.updatedAt)?row.updatedAt:0};
  });
}

export function additions(current:Note[],incoming:Note[]){
  const signature=({title,content}:Note)=>JSON.stringify([title,content]);
  const seen=new Set(current.map(signature));
  return incoming.filter(item=>{
    const key=signature(item);
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
}

const fold=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function findNotes(notes:Note[],query:string){
  const terms=fold(query).trim().split(/\s+/);
  return notes.flatMap(note=>{
    const body=fold(note.content),all=fold(note.title)+' '+body;
    if(!terms.every(term=>all.includes(term)))return [];
    const at=terms.map(term=>body.indexOf(term)).find(index=>index>=0)??0;
    const start=Math.max(0,at-32);
    return [{note,preview:(start?'…':'')+note.content.slice(start,start+115).trim()}];
  });
}
