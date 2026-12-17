import {createSessionStats,type Titles,type SessionStats} from '../shared/sessionStats';
import {campaignGroups,type Segment} from '../shared/campaignHistory';
import type {HistoryPoint,RecordingReply} from '../shared/recording';
// Local IndexedDB belongs to this installation. It never goes into a campaign patch.
export type CopyInfo={session:string;started:number;events:number;bytes:number;complete:boolean;gap:boolean};
type Row={session:string;stream:string;seq:number;kind:string;at:number;scope:string};
let db:Promise<IDBDatabase>|undefined;
function open(){
  if(!db)db=new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('chronicles-player-records',1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('records',{keyPath:['session','seq']});
      req.result.createObjectStore('sessions',{keyPath:'session'});
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  return db;
}
const range=(id:string)=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
async function transaction<T>(mode:IDBTransactionMode,work:(rows:IDBObjectStore,list:IDBObjectStore,finish:(value:T)=>void)=>void){
  const conn=await open();
  return new Promise<T>((resolve,reject)=>{
    const tx=conn.transaction(['records','sessions'],mode);
    let result:T;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(tx.error);
    work(tx.objectStore('records'),tx.objectStore('sessions'),v=>{result=v;});
  });
}
export async function saveCopy(row:Row,labels?:Titles){
  if(!row||row.scope!=='player'||!Number.isSafeInteger(row.seq)||row.seq<1||!/^[a-f0-9-]{36}$/.test(row.stream))return;
  const json=JSON.stringify(row)+'\n';
  await transaction<void>('readwrite',(rows,list)=>{
    const get=list.get(row.stream);
    get.onsuccess=()=>{
      const old=get.result;
      if(old?.complete||old?.last>=row.seq)return;
      rows.put({session:row.stream,seq:row.seq,json});
      list.put({session:row.stream,labels:labels?{...old?.labels,...labels}:old?.labels,started:old?.started??Date.now(),last:row.seq,events:(old?.events??0)+1,
        bytes:(old?.bytes??0)+new Blob([json]).size,gap:!!old?.gap||row.seq!==(old?.last??0)+1,complete:row.kind==='end'});
    };
  });
  if(row.kind==='end'||row.seq===1)window.dispatchEvent(new Event('chronicles:copies'));
}
export function listCopies(){
  return transaction<CopyInfo[]>('readonly',(_,list,finish)=>{
    const q=list.getAll();
    q.onsuccess=()=>finish((q.result as CopyInfo[]).sort((a,b)=>b.started-a.started));
  });
}
export function removeCopy(id:string){
  return transaction<void>('readwrite',(rows,list)=>{rows.delete(range(id));list.delete(id);});
}
export function copyStats(id:string){
  return transaction<SessionStats>('readonly',(rows,list,finish)=>{
    const stats=createSessionStats(),meta=list.get(id),q=rows.openCursor(range(id));
    q.onsuccess=()=>{
      const cursor=q.result;
      if(!cursor){finish(stats.finish(meta.result?.labels));return;}
      stats.add(JSON.parse(cursor.value.json));cursor.continue();
    };
  });
}
async function segment(id:string){
  return transaction<Segment|undefined>('readonly',(rows,list,finish)=>{
    const meta=list.get(id),q=rows.openCursor(range(id));
    let info:Segment|undefined;
    q.onsuccess=()=>{
      const c=q.result;
      if(!c){finish(info);return;}
      const r=JSON.parse(c.value.json);
      info??={stream:id,session:r.session,started:r.at,links:[],partial:meta.result?.gap||!meta.result?.complete};
      if(r.kind==='start')info.campaign=r.data?.campaign;
      if(r.kind==='snapshot'){
        const d=r.data;
        info.links=Object.keys(d).filter(k=>k.startsWith('hero/'));
        if(d.view?.map)info.links.push('map/'+d.view.map);
        finish(info);return;
      }
      c.continue();
    };
  });
}
export async function copyCampaignStats(id:string,signal:AbortSignal):Promise<RecordingReply>{
  const index:Segment[]=[];
  for(const copy of await listCopies()){
    signal.throwIfAborted();
    const item=await segment(copy.session);
    if(item)index.push(item);
  }
  const groups=campaignGroups(index,id),all=createSessionStats(),history:HistoryPoint[]=[],labels:Titles={};
  for(const group of groups){
    const current=createSessionStats();
    for(const part of group){
      signal.throwIfAborted();
      all.boundary();current.boundary();
      await transaction<void>('readonly',(rows,list,finish)=>{
        const meta=list.get(part.stream),q=rows.openCursor(range(part.stream));
        q.onsuccess=()=>{
          const c=q.result;
          if(signal.aborted||!meta.result){rows.transaction.abort();return;}
          if(!c){Object.assign(labels,meta.result.labels);finish();return;}
          const event=JSON.parse(c.value.json);
          current.add(event);all.add(event);
          c.continue();
        };
      });
    }
    const first=group[0],s=current.finish(labels);
    history.push({session:first.session,started:first.started,heroes:s.heroes,skills:s.skills,complete:s.complete&&!group.some(p=>p.partial)});
  }
  const stats=all.finish(labels);
  stats.complete=history.every(p=>p.complete);
  return {stats,history};
}
export function copyBlob(id:string){
  return transaction<Blob>('readonly',(rows,_,finish)=>{
    const q=rows.openCursor(range(id));
    const parts:BlobPart[]=[];
    q.onsuccess=()=>{
      const cursor=q.result;
      if(!cursor){finish(new Blob(parts,{type:'application/x-ndjson'}));return;}
      parts.push(cursor.value.json);cursor.continue();
    };
  });
}
export async function downloadCopy(id:string){
  const url=URL.createObjectURL(await copyBlob(id));
  const a=document.createElement('a');
  a.href=url;a.download='Chronicles-'+id+'.jsonl';a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}
