// Run with node after build:exe. Copy ONLY the packaged Electron entry points to
// an isolated app, substituting a random port and hiding the smoke-test window.
const asar=require('@electron/asar');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
async function run(){
  const resources=path.resolve('release/win-unpacked/resources');
  const pkg=path.join(resources,'app.asar');
  const version=JSON.parse(asar.extractFile(pkg,'package.json')).version;
  assert.equal(version,require('../package.json').version);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vigilia-desktop-'));
  const socket=net.createServer().listen(0,'127.0.0.1');
  await once(socket,'listening');
  const port=socket.address().port;
  await new Promise(resolve=>socket.close(resolve));
  try{
    await fs.writeFile(path.join(dir,'package.json'),JSON.stringify({name:'vigilia-boot-test',version,main:'boot.cjs'}));
    for(const file of ['backend.cjs','main.cjs','close-session.cjs','legacy-library.cjs','legacy-preload.cjs','legacy-notes.cjs']){
      let source=asar.extractFile(pkg,'electron/'+file).toString();
      if(file==='main.cjs'){
        assert.match(source,/const SERVER_PORT = 3001;/);
        source=source.replace('const SERVER_PORT = 3001;','const SERVER_PORT = '+port+';')
          .replace('show: true','show: false').replace('mainWindow.show();','').replace('mainWindow.focus();','');
      }
      await fs.writeFile(path.join(dir,file),source);
    }
    await fs.writeFile(path.join(dir,'boot.cjs'),`
      const {app,dialog}=require('electron');
      const fs=require('node:fs');
      app.disableHardwareAcceleration();
      app.setPath('appData',__dirname);
      app.setPath('userData',__dirname);
      Object.defineProperty(app,'isPackaged',{value:true});
      Object.defineProperty(process,'resourcesPath',{value:${JSON.stringify(resources)}});
      process.env.DISCOVERY_UDP_PORT='0';
      function fail(...args){console.error(...args);app.exit(1);}
      dialog.showMessageBox=dialog.showErrorBox=fail;
      setTimeout(()=>fail('Window not ready'),90000);
      app.on('browser-window-created',(_,w)=>{
        w.webContents.setAudioMuted(true);
        w.webContents.on('did-finish-load',async()=>{
          const wait=()=>new Promise(r=>setTimeout(r,150));
          for(let i=0;i<130;i++){
            const text=await w.webContents.executeJavaScript('document.body.innerText');
            if(/Mestrar/i.test(text)&&/Jogar/i.test(text)){
              fs.writeFileSync('opened.txt',w.webContents.getURL());
              w.close();
              return;
            }
            await wait();
          }
          fail('Missing menu');
        });
      });
      require('./main.cjs');
    `);
    const child=spawn(require('electron'),[dir],{cwd:dir,windowsHide:true,stdio:'inherit'});
    const [code]=await once(child,'close');
    assert.equal(code,0);
    assert.equal(await fs.readFile(path.join(dir,'opened.txt'),'utf8'),'http://localhost:'+port+'/');
    const data=path.join(dir,'Chronicles','data');
    const id=(await fs.readFile(path.join(data,'active-campaign.txt'),'utf8')).trim();
    const campaign=JSON.parse(await fs.readFile(path.join(data,'campaigns',id+'.json'),'utf8'));
    assert.equal(campaign.id,id);
    assert.equal(await require('../electron/backend.cjs').waitForFree(port),true);
    console.log('PASS',version,'Electron menu, local backend, campaign on disk, graceful close and port release');
  }finally{
    await fs.rm(dir,{recursive:true,force:true,maxRetries:4});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
