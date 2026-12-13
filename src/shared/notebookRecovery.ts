import {eventId} from '../utils/eventId';
import {parseNotes} from './notebook';

type Disk=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const mirror=(key:string)=>'chronicles.notebook.copy.'+key;

export function readCopy(disk:Disk,key:string){
  try{
    const data=disk.getItem(mirror(key));
    return data&&parseNotes(data).length?data:null;
  }catch{return null;}
}

// The live notebook takes priority when browser storage is almost full.
export function writeNotebook(disk:Disk,key:string,json:string){
  const backup=mirror(key);
  try{disk.setItem(key,json);}
  catch(error){
    if((error as Error)?.name!=='QuotaExceededError'||!disk.getItem(backup))throw error;
    disk.removeItem(backup);
    disk.setItem(key,json);
  }
  try{disk.setItem(backup,json);}
  catch{
    // Do not offer an obsolete copy containing deleted pages.
    try{disk.removeItem(backup);}catch{/* Storage may have become inaccessible. */}
  }
}

export function restoreNotebook(disk:Disk,key:string,expected:string|null,copy:string){
  if(expected===null||disk.getItem(key)!==expected||readCopy(disk,key)!==copy)return false;
  try{parseNotes(expected);return false;}catch{/* Only replace a damaged notebook. */}
  disk.setItem('chronicles.notebook.damaged.'+eventId('copy')+'.'+key,expected);
  if(disk.getItem(key)!==expected)return false;
  disk.setItem(key,copy);
  return true;
}
