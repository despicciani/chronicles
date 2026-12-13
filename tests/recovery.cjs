// Run after build:server. All saves and simulated failures stay inside this temporary directory.
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:wait}=require('node:timers/promises');
async function boot(dir){
  const sock=net.createServer().listen(0,'127.0.0.1');
  await once(sock,'listening');
  const port=sock.address().port;
  await new Promise(resolve=>sock.close(resolve));
  const child=spawn(process.execPath,['dist-server/server.cjs'],{windowsHide:true,stdio:['ignore','ignore','inherit'],
    env:{...process.env,CHRONICLES_DIST_DIR:path.resolve('dist'),PORT:String(port),DISCOVERY_UDP_PORT:'0',CHRONICLES_DATA_DIR:dir}});
  const done=once(child,'close');
  try{
    for(let i=0;i<120&&child.exitCode===null;i++){
      const res=await fetch('http://127.0.0.1:'+port+'/api/campaigns?version='+require('../package.json').version).catch(()=>null);
      if(res?.ok)return await res.json();
      await wait(100);
    }
    throw Error('Falha na inicialização');
  }finally{child.kill();await done;}
}
async function verify(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vigilia-boot-'));
  try{
    const {activeId}=await boot(dir);
    const file=path.join(dir,'campaigns',activeId+'.json');
    const valid=await fs.readFile(file,'utf8');
    await fs.writeFile(file,'{"id":');
    const next=await boot(dir);
    assert.equal(next.activeId,activeId);
    assert.ok(next.campaigns.find(c=>c.id===activeId)?.recovered);
    assert.equal(await fs.readFile(file,'utf8'),valid);
    await fs.unlink(file+'.previous');
    await fs.writeFile(file,'{}');
    const fallback=await boot(dir);
    assert.notEqual(fallback.activeId,activeId);
    assert.equal(await fs.readFile(file,'utf8'),'{}');
    console.log('PASS inicialização, restauração, aviso e campanha inicial sem sobrescrita');
  }finally{await fs.rm(dir,{recursive:true,force:true});}
}
verify().catch(err=>{console.error(err);process.exitCode=1;});
