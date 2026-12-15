// Run after build:server. Fault injection affects only this disposable profile.
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:wait}=require('node:timers/promises');
const assert=require('node:assert/strict');
const {io}=require('socket.io-client');
const version=require('../package.json').version;
async function verify(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vigilia-vault-'));
  const vault=path.join(dir,'characters');
  const reservation=net.createServer().listen(0,'127.0.0.1');
  await once(reservation,'listening');
  const port=reservation.address().port;
  await new Promise(resolve=>reservation.close(resolve));
  const url='http://127.0.0.1:'+port;
  const post=(route,body)=>fetch(url+'/api/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const start=()=>spawn(process.execPath,['dist-server/server.cjs'],{windowsHide:true,stdio:'ignore',
    env:{...process.env,PORT:String(port),CHRONICLES_DATA_DIR:dir,DISCOVERY_UDP_PORT:'0'}});
  let child=start(),done=once(child,'close');
  let socket;
  try{
    const probe=await require('../electron/backend.cjs').waitForReady({port,version,child,instance:undefined});
    assert.equal(probe.kind,'chronicles');
    let failed=false;
    socket=io(url,{auth:{version},transports:['websocket'],reconnection:false});
    let vaultOnly=false;
    socket.on('storage:failed',(flag,only)=>{failed=flag;vaultOnly=only;});
    await once(socket,'connect');
    const file=path.join(dir,'campaigns',probe.data.campaignId+'.json');
    const data=JSON.parse(await fs.readFile(file,'utf8'));
    const [a,b]=data.characters;
    const target=h=>path.join(vault,(h.vaultId||h.id)+'.json');
    const read=async h=>JSON.parse(await fs.readFile(target(h),'utf8')).character;
    await fs.rename(target(a),target(a)+'.held');
    await fs.mkdir(target(a));
    a.name='Primeira estrela';b.name='Outra estrela';
    const save=async()=>assert.equal((await post('campaign/update',data)).status,200);
    await save();
    await wait(150);
    assert.equal(JSON.parse(await fs.readFile(file,'utf8')).characters[0].name,a.name);
    assert.equal(failed,true,'cofre pendente precisa avisar o mestre');
    assert.equal(vaultOnly,true);
    assert.equal((await read(b)).name,b.name,'uma ficha bloqueada não pode impedir a seguinte');
    assert.equal((await post('internal-shutdown')).status,503);
    const remove=()=>fetch(url+'/api/characters/saved/'+encodeURIComponent(a.vaultId||a.id),{method:'DELETE'});
    assert.equal((await remove()).status,500,'exclusão bloqueada');
    a.name='Última estrela';
    await save();
    await fs.rmdir(target(a));
    await fs.rename(target(a)+'.held',target(a));
    assert.equal(await socket.timeout(15000).emitWithAck('storage:retry'),true);
    assert.equal(failed,false);
    assert.equal((await read(a)).name,a.name);
    assert.equal((await remove()).status,200);
    socket.close();
    assert.equal((await post('internal-shutdown')).status,200);
    await done;
    child=start();done=once(child,'close');
    assert.equal((await require('../electron/backend.cjs').waitForReady({port,version,child})).kind,'chronicles');
    a.name='Canção';
    await save();
    await assert.rejects(fs.stat(target(a)),{code:'ENOENT'});
    assert.equal((await post('characters/save',{character:a})).status,200);
    assert.equal((await read(a)).name,a.name);
    const other={...a,id:'outside',vaultId:'outside',name:'Outra campanha'};
    assert.equal((await post('characters/save',{character:other,originCampaignId:'another'})).status,200);
    const list=async headers=>(await (await fetch(url+'/api/characters/saved',{headers})).json()).characters;
    assert.ok((await list({})).some(h=>h.id==='outside'));
    assert.ok(!(await list({'cf-ray':'guest'})).some(h=>h.id==='outside'));
    const guest=io(url,{auth:{version},extraHeaders:{'cf-connecting-ip':'192.0.2.12'},transports:['websocket'],reconnection:false});
    try{
      const [entries]=await once(guest,'characters:saved-updated');
      assert.ok(entries.some(h=>h.character.name===a.name));
      assert.ok(!entries.some(h=>h.id==='outside'));
    }finally{guest.close();}
    assert.equal((await post('internal-shutdown')).status,200);
    await done;
    console.log('PASS gravação parcial, aviso, bloqueio de saída, nova tentativa, exclusão e recriação');
  }finally{
    socket?.close();
    if(child.exitCode===null)child.kill();
    await done;
    await fs.rm(dir,{recursive:true,force:true,maxRetries:4});
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
