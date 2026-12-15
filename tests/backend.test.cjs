// Run after build:server. Never open a user's data directory or a fixed port.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const http=require('node:http');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {io}=require('socket.io-client');
const backend=require('../electron/backend.cjs');
const version=require('../package.json').version;

async function listen(server){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return server.address().port;
}

test('Uma porta ocupada não é uma mesa, mesmo com HTTP 200 ou resposta interrompida',async t=>{
  let count=0,mode=0;
  const foreign=http.createServer((req,res)=>{
    if(req.method==='POST')count++;
    if(mode===0)res.end('<html>Outra aplicação</html>');
    if(mode===1)res.end('{"ok":true}');
    if(mode===2){res.write('{"ok":');res.destroy();}
    if(mode===3)res.write('aguarde');
  });
  const port=await listen(foreign);
  t.after(()=>foreign.close());
  for(;mode<3;mode++){
    const probe=await backend.inspect(port);
    assert.equal(backend.plan(probe,version,process.cwd(),true),'occupied');
    assert.equal(await backend.shutdown(port,process.pid),false);
  }
  assert.equal((await backend.inspect(port,120)).kind,'timeout');
  assert.equal(count,0);
});

test('Um servidor lento continua no mesmo processo. A identidade precisa bater',async t=>{
  const child={exitCode:null};
  let port;
  const server=http.createServer((req,res)=>res.end(JSON.stringify({ok:true,version,pid:process.pid,
    distDir:process.cwd(),port,clients:0,campaignId:'camp',instance:'right'})));
  port=await listen(server);
  t.after(()=>server.close());
  const options={port,version,child,instance:'right'};
  assert.equal((await backend.waitForReady({...options,instance:'wrong'})).kind,'occupied');
  assert.equal((await backend.waitForReady({...options,version:'other'})).kind,'occupied');
  const ready=await backend.waitForReady(options);
  assert.equal(backend.plan(ready,version,process.cwd(),true),'replace');
  assert.equal(backend.plan(ready,version,process.cwd(),false),'reuse');
  assert.equal(backend.plan({...ready,data:{...ready.data,roomOpen:true}},version,process.cwd(),true),'active');
  assert.equal(await backend.shutdown(port,process.pid+1),false);
  await new Promise(resolve=>server.close(resolve));
  assert.equal((await backend.waitForReady({...options,timeout:100})).kind,'timeout');
  server.listen(port,'127.0.0.1');
  await once(server,'listening');
  assert.equal((await backend.waitForReady(options)).kind,'chronicles');
});

test('Servidor real distingue erro de pasta, recusa troca com jogador e confirma o fechamento',async t=>{
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),'vigilia-backend-'));
  const server=http.createServer();
  const port=await listen(server);
  await new Promise(resolve=>server.close(resolve));
  const problem=path.join(folder,'file');
  await fs.writeFile(problem,'teste');
  const children=[];
  t.after(async()=>{
    for(const {child,done} of children){
      if(child.exitCode===null)child.kill();
      await done;
    }
    await fs.rm(folder,{recursive:true,force:true,maxRetries:3});
  });
  function start(dir,extra=[]){
    const child=spawn(process.execPath,[...extra,'dist-server/server.cjs'],{
      stdio:'ignore',windowsHide:true,env:{...process.env,PORT:String(port),DISCOVERY_UDP_PORT:'0',
        CHRONICLES_INSTANCE:'served',CHRONICLES_DATA_DIR:dir,CHRONICLES_DIST_DIR:path.resolve('dist')}});
    children.push({child,done:once(child,'close')});
    return child;
  }
  const ready=child=>backend.waitForReady({port,child,instance:'served',version});
  const failed=await ready(start(problem));
  assert.deepEqual(failed,{kind:'failed',code:2});
  // Exercise a real launch beyond the old 80 x 150 ms limit when requested.
  const extra=[];
  if(process.env.VIGILIA_TEST_SLOW_BOOT==='1'){
    const preload=path.join(folder,'slow.cjs');
    await fs.writeFile(preload,'Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,13500)');
    extra.push('--require',preload);
  }
  const started=Date.now();
  const child=start(folder,extra);
  const info=await ready(child);
  assert.equal(info.kind,'chronicles');
  assert.equal(info.data.pid,child.pid);
  if(extra.length)assert.ok(Date.now()-started>=13500);
  const url='http://127.0.0.1:'+port;
  const socket=io(url,{auth:{version},transports:['websocket'],reconnection:false});
  t.after(()=>socket.close());
  await once(socket,'connect');
  assert.equal(await backend.shutdown(port,child.pid,true),false);
  const post=headers=>fetch(url+'/api/internal-shutdown',{method:'POST',headers});
  assert.equal((await post({'x-chronicles-idle':'1'})).status,409);
  assert.equal((await post({'x-chronicles-pid':String(child.pid+1)})).status,409);
  assert.equal((await backend.inspect(port)).kind,'chronicles');
  assert.equal(await backend.shutdown(port,child.pid),true);
  assert.equal(await backend.waitForFree(port),true);
  await children[1].done;
  assert.equal(child.exitCode,0);
});
