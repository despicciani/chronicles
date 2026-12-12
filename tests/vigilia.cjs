// Run with electron tests/vigilia.cjs after build and build:server.
const { app, BrowserWindow } = require('electron');

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chronicles-multiplayer-'));
app.setPath('userData', path.join(temp, 'profile'));
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, label) {
  for (let i = 0; i < 120; i++) { if (await fn()) return; await wait(60); }
  throw Error('Timeout: ' + label);
}
let server;
app.whenReady().then(async () => {
  const port = await new Promise(resolve => { const s = net.createServer(); s.listen(0,'127.0.0.1',() => { const port = s.address().port; s.close(()=>resolve(port)); }); });
  const url = 'http://127.0.0.1:' + port;
  server = spawn(process.execPath,[path.resolve('dist-server/server.cjs')],{windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1',CHRONICLES_DIST_DIR:path.resolve('dist'),PORT:String(port), DISCOVERY_UDP_PORT:'0',CHRONICLES_DATA_DIR:path.join(temp,'campaign')}});
  server.stderr.pipe(process.stderr);
  await until(()=>fetch(url+'/api/campaign?version=3.3.4-vigilia.10').then(r=>r.ok).catch(()=>false),'server');

  const w=new BrowserWindow({width:1366,height:820,show:false,webPreferences:{backgroundThrottling:false}});
  w.webContents.setAudioMuted(true);
  const run=code=>w.webContents.executeJavaScript(code);
  async function click(selector) {
    await until(()=>run("Boolean(document.querySelector("+JSON.stringify(selector)+"))"),selector);
    await run("document.querySelector("+JSON.stringify(selector)+").click()");
    await wait(320);
  }
  async function snap(name){
    await wait(800);
    await w.webContents.capturePage(); await run("document.getAnimations().filter(a=>a.effect?.target?.closest('.v-stage')).forEach(a=>a.finish())"); w.webContents.invalidate(); await wait(500); const img=await w.webContents.capturePage();
    fs.writeFileSync(name+'.png',img.toPNG());
    console.log(await run("document.body.innerText.slice(0,180)"));
  }
  fs.mkdirSync('release/previews',{recursive:true});
  await w.loadURL(url);
  await w.webContents.insertCSS('.v-live,.v-ballot i {animation:none!important}');
  await click('button[data-role=master]');
  await until(()=>run("!!document.querySelector('.campaign-volume-actions button')"),'starter campaign with heroes');
  await click('.campaign-volume-actions button');
  await wait(2800);

  await run("window.sounds=[];window.Audio=class extends Audio {constructor(...args){super(...args);sounds.push(this)}};void 0");
  await click('.v-open');
  await click('.v-results button:nth-child(2)');
  const upload=async(i,src,name)=>{
    await run("(async()=>{const input=document.querySelectorAll('.v-media input')["+i+"]; const dt=new DataTransfer(); const data=await (await fetch('"+src+"')).blob();dt.items.add(new File([data],'"+name+"',{type:data.type}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()");
    await until(()=>run("!document.querySelector('fieldset').disabled"),'file sent');
  };
  await upload(0,'/title-bg/scene-2.jpg','castelo.jpg');
  await until(()=>run("document.querySelector('.v-art-custom')?.naturalWidth>0"),'preview decoded');
  await upload(1,'/audio/vigilia-das-cinzas.wav','noite.wav');
  await click('.v-media button[aria-pressed]');
  await until(()=>run("sounds.some(a=>a.src.includes('noite.wav') && a.loop && !a.paused && a.currentTime>0)"),'music playing');
  await click('.v-form .v-line:last-of-type button');

  await click('.v-proof details summary');
  await click('.v-proof details button');
  await until(()=>run("!!document.querySelector('.v-place')"),'placement');
  await run("var layer=document.querySelector('.v-place'),rect=layer.getBoundingClientRect();layer.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:rect.left+218,clientY:rect.top+218}))");
  await click('.v-open');
  await click('.v-results button:nth-child(3)');
  await snap('release/previews/lembrete');
  await click('.v-cue-row button');
  await click('.v-live footer button.v-gold');
  await click('.v-private summary');
  await click('.v-routes button:first-child');
  await run("var destination=document.querySelector('.v-private select');destination.selectedIndex=1;destination.dispatchEvent(new Event('change',{bubbles:true}))");
  await click('.v-private .v-gold');
  await until(()=>run("!!document.querySelector('.v-live footer button.v-gold')"),'new ballot');
  await click('.v-live footer button:last-child');
  await until(()=>run("sounds.every(a=>!a.src.includes('noite.wav')||a.paused)"),'audio stopped');
  await click('.v-open');
  await click('.v-results button:nth-child(4)');
  await until(()=>run("!!document.querySelector('.v-pages article img')"),'image in diary');
  await click('.v-pages nav button:nth-child(2)');
  await until(()=>run("!!document.querySelector('.v-outcome[data-picked=true]')"),'choice archived');
  await click('.v-page-body button');
  await snap('release/previews/diario');
  await click('.v-recap-start');
  await until(()=>run("document.querySelectorAll('.v-reel button').length===2"),'recap source scenes');
  await click('.v-recap button[aria-label="Mover para depois"]');
  assert.equal(await run("document.querySelector('.v-reel button:last-child').getAttribute('aria-current')"),'true');
  await click('.v-recap button[aria-label="Mover para antes"]');
  await run("var subtitle=document.querySelector('.v-recap textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(subtitle,'A chave trocou de mãos. Agora, a abadia espera.');subtitle.dispatchEvent(new Event('input',{bubbles:true}));void 0");
  await run("var track=document.querySelector('.v-recap select');track.selectedIndex=1;track.dispatchEvent(new Event('change',{bubbles:true}));void 0");
  await click('.v-recap button[aria-label="Voltar ao diário"]');
  await click('.v-recap-start');
  assert.equal(await run("document.querySelector('.v-recap textarea').value.startsWith('A chave')"),true);
  await snap('release/previews/resumo');
  await click('.v-recap footer button');
  await until(()=>run("document.querySelector('.v-recollection p')?.textContent.startsWith('A chave')"),'show new caption');
  await until(()=>run("sounds.some(a=>a.src.includes('vigilia-das-cinzas')&&!a.paused)"),'recap music');
  await run("window.song=sounds.find(a=>a.src.includes('vigilia-das-cinzas')&&!a.paused);window.fromTime=song.currentTime;void 0");
  await snap('release/previews/retomada');
  await click('.v-live footer button.v-gold');
  await until(()=>run("document.querySelector('.v-recollection span')?.textContent.includes('2 / 2')"),'second memory');
  assert.equal(await run("!song.paused&&song.currentTime>fromTime"),true);
  await click('.v-live footer button:first-of-type');
  await until(()=>run("document.querySelector('.v-recollection span')?.textContent.includes('1 / 2')"),'previous page');
  await click('.v-live footer button:last-child');
  await until(()=>run("song.paused&&!document.querySelector('.v-recollection')"),'recap music stopped');
  console.log('PASS recap reorder, draft recovery, shared caption, uninterrupted music, previous and close');
  await click('button[title^="Pedir teste de"]');
  await snap('release/previews/pedir');
  await click('.v-test .v-line:nth-of-type(4) button:last-child');
  assert.equal(await run("document.querySelector('.v-request').disabled"),true);
  await click('.v-recipients button:first-child');
  assert.equal(await run("document.querySelector('.v-request').disabled"),false);
  await click('.v-test header button');
  await click('[data-tool-label="Marcar"]');
  await run("var canvas=document.querySelector('.battle-frame>div'),bounds=canvas.getBoundingClientRect();canvas.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:bounds.left+378,clientY:bounds.top+264}))");
  await click('.v-compass button:first-child');
  await until(()=>run("!!document.querySelector('.v-beacon')"),'beacon');
  await snap('release/previews/perigo');
  console.log('PASS scene pin, presentation, vote, journal, music and image');
  await click('.v-chronicle-toggle button');
  await click('.ledger-masthead button:nth-child(2)');
  const type=async (selector,value)=>{
    await run("var field=document.querySelector("+JSON.stringify(selector)+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,"+JSON.stringify(value)+");field.dispatchEvent(new Event('input',{bubbles:true}));void 0");
    await wait(120);
  };
  await type('.v-tray form input','1d20 + 3');
  await type('.v-dice-config input','14');
  await click('.v-tray-modes button:nth-child(2)');
  assert.ok(await run("document.querySelector('.v-bounds').innerText.includes('75%')"));
  await click('.v-dice-config button');
  await click('.v-dice-actions button:nth-child(2)');
  await type('.v-dice-save input','Olhar do vigia');
  await click('.v-dice-save button');
  await snap('release/previews/bandeja');
  await click('.ledger-masthead button:first-child');
  await click('.ledger-masthead button:nth-child(2)');
  assert.equal(await run("document.querySelector('.v-dice-config input').value"),'14');
  await click('.v-dice-config button');
  await type('.v-tray form input','1d6');
  await click('.v-dice-actions button:first-child');
  await click('.v-dice-library button');
  assert.equal(await run("document.querySelector('.v-dice-config button').getAttribute('aria-pressed')"),'true');
  await click('.v-dice-launch');
  await until(()=>run("document.querySelector('.v-roll-info')?.innerText.includes('75%')"),'chance on confirmation');
  await click('.roll-modes button:last-of-type');
  assert.ok(await run("document.querySelector('.v-roll-info').innerText.includes('25%')"));
  await snap('release/previews/chance');
  await click('.roll-close');
  await type('.v-tray form input','999999999d6');
  assert.equal(await run("document.querySelector('.v-dice-launch').disabled"),true);
  await click('.v-dice-actions button:first-child');
  await click('.v-dice-library button[title="Retirar fórmula"]');
  await click('.v-dice-library button:last-child');
  assert.equal(await run("document.querySelectorAll('.v-dice-library button').length"),0);
  console.log('PASS dice visibility, exact odds, favorites, tab switch, cancellation, pool limits and removal');
}).then(()=>finish(0),e=>{console.error(e);finish(1)});
async function finish(code) {
  for(const w of BrowserWindow.getAllWindows()) w.destroy();
  if(server && server.exitCode===null){const exited=new Promise(r=>server.once('exit',r));server.kill();await exited;}
  app.exit(code);
}
