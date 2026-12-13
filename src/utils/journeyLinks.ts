import type {Memory} from '../shared/interlude';
import {searchText} from './searchText';

// Archive order is authoritative, even when two scenes share a title or timestamp.
export function journeyLinks(archive:Memory[],entry:Memory) {
  const previous=archive.find(m=>m.id!==entry.id && m.nextId===entry.id);
  const next=archive.find(m=>m.id!==entry.id && m.id===entry.nextId);
  const same=(field:'place'|'speaker')=>{
    const name=searchText(entry[field]||'').replace(/\s+/g,' ');
    return name?archive.filter(m=>m.id!==entry.id && searchText(m[field]||'').replace(/\s+/g,' ')===name):[];
  };
  return {previous,next,speaker:same('speaker'),place:same('place')};
}
