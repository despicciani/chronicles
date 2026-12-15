const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const prefix='chronicle_player_private_notes_v1:';

// Chromium must never open the live experimental database. Use a private
// snapshot, serving an empty local document without contacting either room.
async function readVigilNotes(appData){
  const {session,WebContentsView}=require('electron');
  const source=path.join(appData,'Chronicles Vigilia','Local Storage','leveldb');
  let entries;
  try{entries=await fs.readdir(source,{withFileTypes:true});}
  catch(e){if(e.code==='ENOENT')return [];throw e;}
  const files=entries.filter(e=>e.isFile()&&/^(CURRENT|MANIFEST-\d+|\d+\.(ldb|log|sst))$/.test(e.name));
  if(!files.length)return [];
  const stamp=createHash('sha256');
  const snapshot=[];
  for(const file of files){
    const bytes=await fs.readFile(path.join(source,file.name));
    stamp.update(file.name).update(bytes);
    snapshot.push([file.name,bytes]);
  }
  const cache=path.join(appData,'Chronicles','VigiliaNoteSnapshot',stamp.digest('hex'));
  const dir=path.join(cache,'Local Storage','leveldb');
  try{await fs.access(path.join(cache,'ready'));}
  catch{
    await fs.mkdir(dir,{recursive:true});
    for(const [name,data] of snapshot)await fs.writeFile(path.join(dir,name),data);
    await fs.writeFile(path.join(cache,'ready'),'');
  }
  const sandbox=session.fromPath(cache,{cache:false});
  sandbox.protocol.handle('http',()=>new Response('<!doctype html><title>Arquivo</title>',{headers:{'content-type':'text/html'}}));
  const view=new WebContentsView({webPreferences:{session:sandbox,sandbox:true,nodeIntegration:false,contextIsolation:true}});
  try{
    await view.webContents.loadURL('http://localhost:31371/');
    const rows=await view.webContents.executeJavaScript(`(()=>{
      const mirror='chronicles.notebook.copy.';
      const keys=Object.keys(localStorage).map(k=>k.startsWith(mirror)?k.slice(mirror.length):k)
        .filter(k=>k.startsWith('${prefix}'));
      return [...new Set(keys)].map(k=>[k,localStorage.getItem(k),localStorage.getItem(mirror+k)]);
    })()`);
    return rows.map(([key,raw,backup])=>{
      const valid=s=>{try{return Array.isArray(JSON.parse(s))}catch{return false}};
      const data=valid(raw)||!valid(backup)?raw:backup;
      const id=createHash('sha256').update(key+'\n'+data).digest('hex').slice(0,24);
      return {key:prefix+'Vigília:'+key.slice(prefix.length)+':'+id,data};
    });
  }finally{view.webContents.close();sandbox.protocol.unhandle('http');}
}
module.exports={readVigilNotes};
