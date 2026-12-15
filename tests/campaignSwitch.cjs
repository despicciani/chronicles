// Run after build:server. Uses a temporary profile and never reads the user's campaigns.
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const version=require('../package.json').version;
const {io}=require('socket.io-client');
async function verify(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vigilia-switch-'));
  const reservation=net.createServer().listen(0,'127.0.0.1');
  await once(reservation,'listening');
  const port=reservation.address().port;
  await new Promise(resolve=>reservation.close(resolve));
  const url='http://127.0.0.1:'+port+'/api/';
  const post=(route,body)=>fetch(url+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const remove=id=>fetch(url+'campaigns/'+encodeURIComponent(id),{method:'DELETE'});
  const catalog=async()=>await (await fetch(url+'campaigns?version='+version)).json();
  const child=spawn(process.execPath,['dist-server/server.cjs'],{windowsHide:true,stdio:'ignore',
    env:{...process.env,PORT:String(port),CHRONICLES_DATA_DIR:dir,DISCOVERY_UDP_PORT:'0'}});
  const done=once(child,'close');
  try{
    const probe=await require('../electron/backend.cjs').waitForReady({port,version,child});
    assert.equal(probe.kind,'chronicles');
    const pointer=path.join(dir,'active-campaign.txt');
    const file=id=>path.join(dir,'campaigns',id+'.json');
    const raw=id=>fs.readFile(file(id),'utf8');
    const original=JSON.parse(await raw(probe.data.campaignId));
    original.name='Mesa do grupo';
    original.characters[0].name='Lyra';
    assert.ok((await post('campaign/update',original)).ok);
    const first=await raw(original.id);
    const backup={...original,name:'Mesa importada',characters:original.characters.map(h=>({...h,name:'Outro '+h.name}))};
    const imported=await post('campaign/import',backup);
    assert.equal(imported.status,200);
    const copy=await imported.json();
    assert.notEqual(copy.id,original.id,'o JSON não pode substituir a campanha');
    assert.equal(await raw(original.id),first);
    assert.notEqual(copy.characters[0].vaultId,original.characters[0].vaultId||original.characters[0].id);
    const heroFile=path.join(dir,'characters',(original.characters[0].vaultId||original.characters[0].id)+'.json');
    assert.equal(JSON.parse(await fs.readFile(heroFile,'utf8')).character.name,'Lyra');
    const socket=io(new URL(url).origin,{auth:{version},transports:['websocket'],reconnection:false});
    try{
      await once(socket,'connect',{signal:AbortSignal.timeout(10000)});
      const map=copy.maps.find(m=>m.tokens.length);
      const token=map.tokens[0];
      socket.emit('presence:identify',{role:'gm',playerId:'gm',playerName:'Mestre'});
      const position=async()=>{
        const live=await (await fetch(url+'campaign?version='+version)).json();
        return live.maps.find(m=>m.id===map.id).tokens.find(t=>t.id===token.id).x;
      };
      const x=token.x?0:1;
      const move=async campaignId=>{
        socket.emit('token:move',{campaignId,mapId:map.id,moves:[{id:token.id,x,y:token.y}]});
        await socket.timeout(4000).emitWithAck('storage:retry');
      };
      await move(original.id);
      assert.equal(await position(),token.x,'movimento antigo descartado');
      await move(copy.id);
      assert.equal(await position(),x,'movimento atual aceito');
      socket.emit('room:gm-leave');
    }finally{socket.close();}
    const broken=await post('campaign/import',{...original,maps:[]});
    assert.equal(broken.status,400);
    assert.equal((await catalog()).activeId,copy.id);
    const count=(await catalog()).campaigns.length;
    await fs.rename(pointer,pointer+'.held');await fs.mkdir(pointer);
    for(const action of [()=>post('campaign/import',backup),()=>post('campaign/reset'),()=>remove(copy.id),()=>post('campaigns/load/'+original.id)]){
      assert.equal((await action()).ok,false);
      const current=await catalog();
      assert.equal(current.activeId,copy.id);
      assert.equal(current.campaigns.length,count);
      assert.equal(await raw(original.id),first);
      assert.equal(JSON.parse(await raw(copy.id)).id,copy.id);
    }
    await fs.rmdir(pointer);await fs.rename(pointer+'.held',pointer);
    const reset=await post('campaign/reset');
    assert.equal(reset.status,200);
    const starter=await reset.json();
    assert.notEqual(starter.id,original.id);
    assert.equal(await raw(original.id),first);
    assert.equal(JSON.parse(await fs.readFile(heroFile,'utf8')).character.name,'Lyra');
    assert.equal((await remove(starter.id)).status,200);
    assert.equal((await catalog()).campaigns.length,count);
    assert.equal(await fs.readFile(pointer,'utf8'),(await catalog()).activeId);
    assert.ok((await post('campaigns/load/'+original.id)).ok);
    assert.equal((await remove(copy.id)).status,200);
    assert.equal((await remove(original.id)).status,200);
    const final=await catalog();
    assert.equal(final.campaigns.length,1);
    assert.notEqual(final.activeId,original.id);
    assert.equal(JSON.parse(await fs.readFile(heroFile,'utf8')).character.name,'Lyra');
    console.log('PASS duplicate import, independent heroes, invalid JSON structure, failed switches, reset and active deletion');
  }finally{
    child.kill();await done;
    await fs.rm(dir,{recursive:true,force:true,maxRetries:4});
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
