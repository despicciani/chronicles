import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {atomicWriteFile,recoverCampaignFiles,saveCampaignFile} from '../server/campaignFiles';

const sample=(name:string,id='mesa')=>JSON.stringify({name,id,maps:[],characters:[],compendium:{}});
async function fixture(t:TestContext){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vigilia-save-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  return {dir,file:path.join(dir,'mesa.json')};
}

test('Campanha truncada recupera a revisão anterior e guarda os bytes danificados',async t=>{
  const {dir,file}=await fixture(t);
  await saveCampaignFile(file,sample('Primeira'));
  await saveCampaignFile(file,sample('Segunda'));
  await saveCampaignFile(file,sample('Segunda'));
  await fs.writeFile(file,'{"id":');
  assert.deepEqual([...await recoverCampaignFiles(dir)],['mesa']);
  assert.equal(await fs.readFile(file,'utf8'),sample('Primeira'));
  const damaged=(await fs.readdir(dir)).filter(name=>name.endsWith('.damaged'));
  assert.equal(damaged.length,1);
  assert.equal(await fs.readFile(path.join(dir,damaged[0]),'utf8'),'{"id":');
  assert.equal((await recoverCampaignFiles(dir)).size,0);
  await fs.unlink(file);
  assert.equal((await recoverCampaignFiles(dir)).size,0);
  await assert.rejects(fs.access(file));
});

test('Recuperação respeita identidade, arquivos antigos e gravações inválidas',async t=>{
  const {dir,file}=await fixture(t);
  await fs.writeFile(file,'{}');
  await fs.writeFile(file+'.previous',sample('Outra','outra'));
  assert.equal((await recoverCampaignFiles(dir)).size,0);
  await assert.rejects(saveCampaignFile(file,'{}'));
  assert.equal(await fs.readFile(file,'utf8'),'{}');
  await fs.writeFile(file+'.previous',sample('Velha'));
  const legacy=JSON.stringify({id:'mesa',name:'Legado',characters:[]});
  await fs.writeFile(file,legacy);
  assert.equal((await recoverCampaignFiles(dir)).size,0);
  assert.equal(await fs.readFile(file,'utf8'),legacy);
});

test('Falha na substituição não trunca o destino nem deixa temporários',async t=>{
  const {dir,file}=await fixture(t);
  await fs.writeFile(file,'original');
  t.mock.method(fs,'rename',async()=>{throw Object.assign(Error('disco'),{code:'EIO'});});
  await assert.rejects(atomicWriteFile(file,'nova'),/disco/);
  assert.equal(await fs.readFile(file,'utf8'),'original');
  assert.deepEqual(await fs.readdir(dir),['mesa.json']);
});
