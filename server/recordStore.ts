import {createSessionStats} from '../src/shared/sessionStats';
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import type {RecordingReply} from '../src/shared/recording';

// Self contained so the packaged server and the development build use the same worker.
function databaseThread(createStats:typeof createSessionStats){
  const {parentPort:port,workerData:root}=require('node:worker_threads');
  const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
  const {DatabaseSync}=require('node:sqlite');
  let current='',db:any,append:any;
  port.on('message',({id,folder,kind,session,row}:any)=>{
    try{
      const dir=path.join(root,folder);
      if(current!==dir){
        db?.close();
        current='';
        fs.mkdirSync(dir,{recursive:true});
        db=new DatabaseSync(path.join(dir,'dataset.sqlite'));
        db.exec(`PRAGMA secure_delete=ON;
          CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY,value TEXT NOT NULL);
          CREATE TABLE IF NOT EXISTS titles(session TEXT,id TEXT,title TEXT,PRIMARY KEY(session,id)) WITHOUT ROWID;
          CREATE TABLE IF NOT EXISTS events(session TEXT,seq INTEGER,at INTEGER,kind TEXT,json TEXT NOT NULL,
            PRIMARY KEY(session,seq)) WITHOUT ROWID;`);
        db.prepare("INSERT OR IGNORE INTO config VALUES ('salt',?)").run(crypto.randomBytes(32).toString('hex'));
        append=db.prepare('INSERT INTO events VALUES (?,?,?,?,?)');
        current=dir;
      }
      let result:any={};
      if(kind==='open') result.salt=db.prepare("SELECT value FROM config WHERE key='salt'").get().value;
      if(kind==='append'){
        const json=JSON.stringify(row.event);
        if(row.labels){
          const put=db.prepare("INSERT OR REPLACE INTO titles VALUES (?,?,?)");
          for(const [key,name] of Object.entries(row.labels))put.run(row.event.session,key,name);
        }
        if(Buffer.byteLength(json)>16*1024*1024)throw Error('frame');
        append.run(row.event.session,row.event.seq,row.event.at,row.event.kind,json);
      }
      if(kind==='campaignStats'){
        const all=createStats(),labels:Record<string,string>={};
        result.history=[];
        const records=db.prepare('SELECT json FROM events WHERE session=? ORDER BY seq');
        for(const s of db.prepare('SELECT session,min(at) started FROM events GROUP BY session ORDER BY started,session').iterate()){
          const current=createStats();
          for(const t of db.prepare('SELECT id,title FROM titles WHERE session=?').iterate(s.session))labels[t.id]=t.title;
          all.boundary();
          for(const r of records.iterate(s.session)){
            const event=JSON.parse(r.json);
            current.add(event);all.add(event);
          }
          const {heroes,skills,complete}=current.finish(labels);
          result.history.push({...s,heroes,skills,complete});
        }
        result.stats=all.finish(labels);
        result.stats.complete=result.history.every((h:{complete:boolean})=>h.complete);
        if(!result.stats.events)result.error='Nenhuma sessão registrada.';
      }
      if(kind==='stats'){
        const stats=createStats(),labels:Record<string,string>={};
        for(const t of db.prepare('SELECT id,title FROM titles WHERE session=?').iterate(session))labels[t.id]=t.title;
        for(const r of db.prepare('SELECT json FROM events WHERE session=? ORDER BY seq').iterate(session))stats.add(JSON.parse(r.json));
        result.stats=stats.finish(labels);
        if(!result.stats.events)result.error='Sessão não encontrada.';
      }
      if(kind==='list'){
        const groups=db.prepare(`SELECT session,kind,count(*) AS n,min(at) AS first,max(at) AS last,
          sum(length(CAST(json AS BLOB))) AS bytes FROM events GROUP BY session,kind ORDER BY first DESC`).all();
        const reports=new Map();
        for(const g of groups){
          const r=reports.get(g.session)??{session:g.session,started:g.first,last:g.last,events:0,bytes:0,counts:{},complete:false};
          r.started=Math.min(r.started,g.first);r.last=Math.max(r.last,g.last);
          r.events+=g.n;r.bytes+=g.bytes;r.counts[g.kind]=g.n;
          if(g.kind==='end')r.complete=true;
          reports.set(g.session,r);
        }
        result.reports=[...reports.values()].sort((a,b)=>b.started-a.started);
      }
      if(kind==='delete'){
        if(!session)throw Error('session');
        db.prepare('DELETE FROM titles WHERE session=?').run(session);
        db.prepare('DELETE FROM events WHERE session=?').run(session);
      }
      if(kind==='export'){
        const list=db.prepare('SELECT session FROM events WHERE (? IS NULL OR session=?) GROUP BY session ORDER BY min(at)').all(session??null,session??null);
        if(!list.length)throw Error('empty');
        const name=path.join(dir,'Chronicles-'+Date.now()+'-'+crypto.randomUUID().slice(0,6)+'.jsonl');
        const temp=name+'.part';
        let count=0;
        const q=db.prepare('SELECT json FROM events WHERE session=? ORDER BY seq');
        try{
          const fd=fs.openSync(temp,'wx');
          try{
            for(const s of list)for(const record of q.iterate(s.session)){
              fs.writeFileSync(fd,record.json+'\n'); count++;
            }
            fs.fsyncSync(fd);
          }finally{fs.closeSync(fd);}
          fs.renameSync(temp,name);
        }catch(e){if(fs.existsSync(temp))fs.unlinkSync(temp);throw e;}
        result={path:name,exported:count};
      }
      port.postMessage({id,result});
    }catch{port.postMessage({id,error:true});}
  });
}
export class RecordStore{
  private worker?:Worker;
  private pending=new Map<number,{resolve:(v:any)=>void;reject:()=>void}>();
  private next=0;
  constructor(private root:string){}
  request(campaign:string,kind:string,session?:string,row?:unknown):Promise<RecordingReply & {salt?:string}>{
    return new Promise((resolve,reject)=>{
      if(this.pending.size>=512)return reject(Error('queue'));
      if(!this.worker){
        const worker=new Worker('('+databaseThread.toString()+')('+createSessionStats.toString()+')',{eval:true,workerData:this.root});
        this.worker=worker;
        worker.on('message',({id,error,result})=>{
          const task=this.pending.get(id);
          this.pending.delete(id);
          if(error)task?.reject();else task?.resolve(result);
          if(!this.pending.size)worker.unref();
        });
        const failed=()=>{
          if(this.worker!==worker)return;
          this.worker=undefined;
          for(const task of this.pending.values())task.reject();
          this.pending.clear();
        };
        worker.on('error',failed);
        worker.on('exit',failed);
      }
      const id=++this.next;
      const folder=createHash('sha256').update(campaign).digest('hex').slice(0,24);
      this.worker.ref();
      this.pending.set(id,{resolve,reject});
      try{this.worker.postMessage({id,folder,kind,session,row});}
      catch(e){this.pending.delete(id);reject(e);}
    });
  }
}
