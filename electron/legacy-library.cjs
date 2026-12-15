const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash, randomUUID} = require('node:crypto');

async function existing(file) {
  try {return await fs.lstat(file)}
  catch (err) {if (err.code !== 'ENOENT') throw err}
}
async function directory(parent, name, create = false) {
  const dir = path.join(parent,name);
  if(create)await fs.mkdir(dir,{recursive:true});
  const stat = await existing(dir);
  if(!stat)return;
  if(!stat.isDirectory() || stat.isSymbolicLink())throw Error('Invalid directory');
  return dir;
}

function library(appData){
  const source=()=>directory(appData,'Chronicles Vigilia').then(root=>root&&directory(root,'data'));
  const destination=async()=>directory(await directory(appData,'Chronicles',true),'data',true);
  const hash=raw=>createHash('sha256').update(raw).digest('hex').slice(0,32);
  const idFor=key=>'legacy-'+key;
  // Keys identify the exact reviewed snapshot. Never accept a renderer-supplied path.
  async function inspect(dir,filename){
    const file=path.join(dir,filename);
    const stat=await fs.lstat(file);
    if(!stat.isFile()||stat.isSymbolicLink())throw Error('Invalid file');
    const raw=await fs.readFile(file,'utf8');
    const campaign=JSON.parse(raw.replace(/^\uFEFF/,''));
    if(!campaign?.compendium || typeof campaign.name!=='string'||!campaign.name.trim()||
      !Array.isArray(campaign.characters)||!Array.isArray(campaign.maps)||!campaign.maps.length||
      !campaign.maps.some(m=>m.id===campaign.activeMapId)||campaign.maps.some(m=>!Array.isArray(m.tokens)))throw Error('Invalid campaign');

    const media=new Set();
    function scan(value){
      if(typeof value==='string'&&value.startsWith('/uploads/'))media.add(value);
      else if(value&&typeof value==='object')Object.values(value).forEach(scan);
    }
    scan(campaign);
    const assets=new Map();
    const uploads=await directory(path.dirname(dir),'uploads');
    for(const url of media){
      const name=url.slice(9);
      if(!uploads||!/^[a-zA-Z0-9_-]{1,100}\.(png|jpe?g|webp|gif|mp3|ogg|wav|m4a)$/i.test(name))continue;
      const from=path.join(uploads,name);
      const info=await existing(from);
      if(info?.isFile()&&!info.isSymbolicLink())assets.set(url,from);
    }
    const key=hash(raw+'\n'+JSON.stringify([...assets.keys()]));
    return {campaign,assets,media,summary:{key,name:campaign.name,gm:campaign.gmName||'Mestre',
      maps:campaign.maps.length,heroes:campaign.characters.length,files:assets.size,
      missing:media.size-assets.size,modified:stat.mtimeMs}};
  }
  async function scan(key){
    const root=await source();
    const dir=root&&await directory(root,'campaigns');
    const list=[];
    let invalid=0;
    const files=dir?(await fs.readdir(dir)).filter(f=>f.endsWith('.json')):[];
    const folder=files.length?dir:root;
    if(!files.length&&root&&await existing(path.join(root,'campaign-state.json')))files.push('campaign-state.json');
    const target=await directory(await destination(),'campaigns',true);
    for(const filename of files){
      let data;
      try{data=await inspect(folder,filename)}catch{invalid++;continue}
      const id=idFor(data.summary.key);
      const output=path.join(target,id+'.json');
      const exists=await existing(output);
      if(exists)data.summary.copied=id;
      if(key===data.summary.key)return {...data,output,id};
      list.push(data.summary);
    }
    if(key)throw Error('Snapshot changed');
    return {list:list.sort((a,b)=>b.modified-a.modified),invalid};
  }
  const pending=new Map();
  async function copy(key){
    const {campaign,assets,media,summary,output,id}=await scan(key);
    if(summary.copied)return {id};

    const uploads=await directory(await destination(),'uploads',true);
    const created=[];
    const replacements=new Map([...media].map(url=>[url,'']));
    const temp=output+'.'+randomUUID()+'.partial';
    try{
      for(const [url,src] of assets){
        const name='legacy-'+randomUUID()+path.extname(src).toLowerCase();
        const dest=path.join(uploads,name);
        await fs.copyFile(src,dest,fs.constants.COPYFILE_EXCL);
        created.push(dest);
        replacements.set(url,'/uploads/'+name);
      }
      campaign.id=id;
      campaign.name+=' · Cópia';
      campaign.updatedAt=new Date().toISOString();
      // Keep in-campaign hero IDs stable. The vault and player installations are independent.
      for(const hero of campaign.characters){
        hero.vaultId='hero-'+randomUUID();
        delete hero.ownerPlayerId;
        delete hero.lastSyncedAt;
      }
      const json=JSON.stringify(campaign,(_,v)=>replacements.get(v)??v,2);
      await fs.writeFile(temp,json,{flag:'wx'});
      // A complete file appears atomically, without replacing an existing campaign.
      await fs.link(temp,output);
      return {id};
    }catch(err){
      await Promise.allSettled(created.map(file=>fs.unlink(file)));
      throw err;
    }finally{await fs.unlink(temp).catch(()=>{})}
  }
  return {
    list:()=>scan(),
    copy(key){
      if(typeof key!=='string'||!/^[a-f0-9]{32}$/.test(key))return Promise.reject(Error('Invalid selection'));
      if(!pending.has(key))pending.set(key,copy(key).finally(()=>pending.delete(key)));
      return pending.get(key);
    }
  };
}

function installLibrary(ipcMain,win,origin,appData){
  const archive=library(appData);
  let snapshot;
  archive.notes=()=>snapshot??=(require('./legacy-notes.cjs').readVigilNotes(appData));
  for(const method of ['list','copy','notes']){
    const channel='chronicles:legacy-'+method;
    ipcMain.handle(channel,async(event,key)=>{
      if(event.sender!==win.webContents || event.senderFrame!==win.webContents.mainFrame ||
        new URL(event.senderFrame.url).origin!==origin)return {error:'Disponível somente no aplicativo local.'};
      try{return await archive[method](key)}
      catch{return {error:'Não foi possível ler ou copiar a mesa. Confira o espaço em disco e atualize a lista.'}}
    });
    win.once('closed',()=>ipcMain.removeHandler(channel));
  }
}
module.exports={library,installLibrary};
