import type {Memory} from '../shared/interlude';
import {searchText} from './searchText';

export type Chapter={mode:'all'|'place'|'speaker'|'choices';group?:string};
export const memoryKey=(name?:string)=>searchText(name||'').replace(/\s+/g,' ');

// Only the public identities recorded in the journal are eligible for the index.
export function memoryGroups(scenes:Memory[],field:'place'|'speaker'){
  const groups=new Map<string,{key:string;label:string;rows:Memory[];cover:Memory}>();
  for(const m of scenes){
    const label=m[field]?.trim();
    const key=memoryKey(label);
    if(!label||!key)continue;
    const group=groups.get(key);
    if(group){
      group.rows.push(m);
      if(field==='speaker'&&!group.cover.portrait&&m.portrait)group.cover=m;
    }else groups.set(key,{key,label,rows:[m],cover:m});
  }
  return Array.from(groups.values()).sort((a,b)=>a.label.localeCompare(b.label,'pt-BR'));
}

export function chapterScenes(scenes:Memory[],{mode,group}:Chapter){
  if(mode==='all')return scenes;
  if(mode==='choices')return scenes.filter(m=>m.options.length>0);
  return scenes.filter(m=>group?memoryKey(m[mode])===group:!!memoryKey(m[mode]));
}

// Archive order is authoritative, even when two scenes share a title or timestamp.
export function journeyLinks(archive:Memory[],entry:Memory) {
  const previous=archive.find(m=>m.id!==entry.id && m.nextId===entry.id);
  const next=archive.find(m=>m.id!==entry.id && m.id===entry.nextId);
  const same=(field:'place'|'speaker')=>{
    const name=memoryKey(entry[field]);
    return name?archive.filter(m=>m.id!==entry.id && memoryKey(m[field])===name):[];
  };
  return {previous,next,speaker:same('speaker'),place:same('place')};
}
