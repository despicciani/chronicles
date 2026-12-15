import {eventId} from '../utils/eventId';
import {parseNotes} from './notebook';

type Disk=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export const mirrorPrefix='chronicles.notebook.copy.';
const mirror=(key:string)=>mirrorPrefix+key;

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
    const previous=disk.getItem(backup)!;
    disk.removeItem(backup);
    try{disk.setItem(key,json);}
    catch(retryError){
      try{if(disk.getItem(backup)===null)disk.setItem(backup,previous);}catch{/* Keep the primary intact. */}
      throw retryError;
    }
  }
  try{disk.setItem(backup,json);}
  catch{
    // Do not offer an obsolete copy containing deleted pages.
    try{disk.removeItem(backup);}catch{/* Storage may have become inaccessible. */}
  }
}

export function restoreNotebook(disk:Disk,key:string,expected:string|null,copy:string){
  if(disk.getItem(key)!==expected||readCopy(disk,key)!==copy)return false;
  if(expected!==null){
    try{parseNotes(expected);return false;}catch{/* Only replace a damaged notebook. */}
    disk.setItem('chronicles.notebook.damaged.'+eventId('copy')+'.'+key,expected);
  }
  if(disk.getItem(key)!==expected)return false;
  disk.setItem(key,copy);
  return true;
}
