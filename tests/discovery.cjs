// Run after build:server. All discovery datagrams stay on loopback.
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const dgram=require('node:dgram');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const version=require('../package.json').version;
const {io}=require('socket.io-client');

async function verify(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vigilia-discovery-'));
  const reservation=net.createServer().listen(0,'127.0.0.1');
  await once(reservation,'listening');
  const port=reservation.address().port;
  await new Promise(resolve=>reservation.close(resolve));
  const udp=dgram.createSocket('udp4');
  udp.bind(0,'127.0.0.1');
  await once(udp,'listening');
  const udpPort=udp.address().port;
  udp.close();
  await once(udp,'close');
  const preload=path.join(dir,'loopback.cjs');
  await fs.writeFile(preload,`
    const dgram=require('node:dgram');
    const bind=dgram.Socket.prototype.bind,send=dgram.Socket.prototype.send;
    dgram.Socket.prototype.bind=function(port,callback){return bind.call(this,port,'127.0.0.1',callback);};
    dgram.Socket.prototype.send=function(data,start,length,port,host){
      if(data.toString()==='RPG_DISCOVER')return send.call(this,data,start,length,port,'127.0.0.1');
      const packet=JSON.parse(data);
      // Two adapters of the current table plus another host running a copy.
      for (const [session,p] of [[packet.session,10001],['second',10002],['second',10003],['bad',99999]]) {
        const body=Buffer.from(JSON.stringify({...packet,session,port:p}));
        send.call(this,body,0,body.length,port,host);
      }
      return send.call(this,data,start,length,port,host);
    };
  `);
  const child=spawn(process.execPath,['--require',preload,'dist-server/server.cjs'],{windowsHide:true,stdio:'ignore',
    env:{...process.env,PORT:String(port),CHRONICLES_DATA_DIR:dir,DISCOVERY_UDP_PORT:String(udpPort)}});
  const done=once(child,'close');
  const url='http://127.0.0.1:'+port;
  const rooms=async()=>(await (await fetch(url+'/api/discover-rooms')).json()).rooms;
  let gm;
  try{
    await require('../electron/backend.cjs').waitForReady({port,version,child});
    assert.deepEqual(await rooms(),[]);
    gm=io(url,{auth:{version},transports:['websocket'],timeout:4000,reconnection:false});
    await once(gm,'connect');
    gm.emit('presence:identify',{role:'gm',playerId:'host',inLobby:false});
    await once(gm,'presence:list');
    const list=await rooms();
    assert.equal(list.length,2);
    const local=list.find(room=>room.isLocal), remote=list.find(room=>!room.isLocal);
    assert.equal(local.url,url);
    assert.equal(local.campaignId,remote.campaignId);
    assert.equal(remote.session,'second');
    assert.match(remote.url,/^http:\/\/127\.0\.0\.1:1000[23]$/);
    assert.ok(remote.roomCode.startsWith('RUNA-7F00-0001-'));
    gm.emit('room:gm-leave');
    await once(gm,'room:closed');
    assert.deepEqual(await rooms(),[]);
    console.log('PASS UDP loopback, duplicate adapters, copied campaigns, invalid port and closed rooms');
  }finally{
    gm?.disconnect();
    child.kill();
    await done;
    await fs.rm(dir,{recursive:true,force:true});
  }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
