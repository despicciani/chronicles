import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

// Keep both sides of a replacement on one volume. A failed rename must never truncate the destination.
export async function atomicWriteFile(file:string,body:string){
  await fs.mkdir(path.dirname(file),{recursive:true});
  const pending=file+'.'+randomUUID()+'.tmp';
  try{
    await fs.writeFile(pending,body,'utf8');
    const delays=[40,90,160,240,350,500];
    for(let i=0;;i++){
      try{await fs.rename(pending,file);return;}
      catch(error){
        const code=(error as NodeJS.ErrnoException).code;
        if(i>=delays.length||!['EPERM','EBUSY','EACCES'].includes(code??''))throw error;
        await new Promise(done=>setTimeout(done,delays[i]));
      }
    }
  }finally{
    await fs.unlink(pending).catch(()=>{});
  }
}

async function optional(file:string){
  try{return await fs.readFile(file,'utf8');}
  catch(error){
    if((error as NodeJS.ErrnoException).code==='ENOENT')return null;
    throw error;
  }
}

function usable(raw:string|null,file:string){
  if(!raw)return null;
  try{
    const data=JSON.parse(raw);
    return typeof data?.id==='string'&&data.id.length>0&&
      data.id.replace(/[^a-zA-Z0-9_-]/g,'_')+'.json'===path.basename(file)&&
      typeof data.name==='string'&&Array.isArray(data.maps)&&Array.isArray(data.characters)&&
      !!data.compendium&&typeof data.compendium==='object'&&!Array.isArray(data.compendium)?data.id as string:null;
  }catch{return null;}
}

export async function saveCampaignFile(file:string,body:string){
  const id=usable(body,file);
  if(!id)throw Error('Campanha incompleta. Gravação cancelada.');
  const old=await optional(file);
  if(old===body)return;
  const oldId=usable(old,file);
  if(oldId&&oldId!==id)throw Error('Este arquivo pertence a outra campanha.');
  if(old!==null&&!oldId){
    // Preserve malformed data even if a running session can recreate the campaign.
    await fs.copyFile(file,file+'.'+randomUUID()+'.damaged',fs.constants.COPYFILE_EXCL);
  }
  if(old===null||oldId)await atomicWriteFile(file+'.previous',old??body);
  await atomicWriteFile(file,body);
}

// Only restore existing, damaged campaign files. A removed campaign must stay removed.
export async function recoverCampaignFiles(dir:string){
  const restored=new Set<string>();
  for(const name of await fs.readdir(dir)){
    if(!name.endsWith('.json'))continue;
    const file=path.join(dir,name);
    try{
      const current=await optional(file);
      if(current===null||usable(current,file))continue;
      // Historic saves can lack modern fields. Do not silently downgrade readable legacy data.
      try{
        const parsed=JSON.parse(current);
        if(typeof parsed?.id==='string'&&parsed.id&&typeof parsed.name==='string'&&
            (Array.isArray(parsed.maps)||Array.isArray(parsed.characters)))continue;
      }catch{/* A truncated document is eligible for recovery. */}
      const previous=await optional(file+'.previous');
      if(!previous||!usable(previous,file))continue;
      await fs.copyFile(file,file+'.'+randomUUID()+'.damaged',fs.constants.COPYFILE_EXCL);
      await atomicWriteFile(file,previous);
      restored.add(JSON.parse(previous).id as string);
    }catch(error){console.error('[SERVER] Não foi possível recuperar a campanha',name,error);}
  }
  return restored;
}
