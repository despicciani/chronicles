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
  for (let i = 0; i < (label==='server'?400:120); i++) { if (await fn()) return; await wait(60); }
  throw Error('Timeout: ' + label);
}
let server;
app.whenReady().then(async () => {
  const legacy=process.argv.includes('--legacy');
  const dataDir=legacy?path.join(temp,'Chronicles Vigilia','data'):path.join(temp,'campaign');
  const port = await new Promise(resolve => { const s = net.createServer(); s.listen(0,'127.0.0.1',() => { const port = s.address().port; s.close(()=>resolve(port)); }); });
  const url = 'http://127.0.0.1:' + port;
  server = spawn(process.execPath,[path.resolve('dist-server/server.cjs')],{windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1',CHRONICLES_DIST_DIR:path.resolve('dist'),PORT:String(port), DISCOVERY_UDP_PORT:'0',CHRONICLES_DATA_DIR:dataDir}});
  server.stderr.pipe(process.stderr);
  await until(()=>fetch(url+'/api/campaign?version=3.3.4-vigilia.193').then(r=>r.ok).catch(()=>false),'server');

  const w=new BrowserWindow({width:1366,height:820,show:false,webPreferences:{backgroundThrottling:false,...(legacy?{preload:path.resolve('electron/legacy-preload.cjs')}:{})}});
  if(legacy)require('../electron/legacy-library.cjs').installLibrary(require('electron').ipcMain,w,url,temp);
  w.webContents.setAudioMuted(true);
  const run=code=>w.webContents.executeJavaScript(code).catch(error=>{throw new Error(code.slice(0,165),{cause:error})});
  async function click(selector) {
    await until(()=>run("Boolean(document.querySelector("+JSON.stringify(selector)+"))"),selector);
    await run("document.querySelector("+JSON.stringify(selector)+").click()");
    await wait(320);
  }
  async function command(title){
    await until(()=>run("!!document.querySelector('.v-results button')"),title);
    await run("Array.from(document.querySelectorAll('.v-results button')).find(b=>b.querySelector('span').textContent==="+JSON.stringify(title)+").click()");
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
  if(process.argv.includes('--vault-close')){
    const id=fs.readFileSync(path.join(dataDir,'active-campaign.txt'),'utf8').trim();
    const file=path.join(dataDir,'campaigns',id+'.json');
    const state=JSON.parse(fs.readFileSync(file,'utf8'));
    const hero=state.characters[0];
    const target=path.join(dataDir,'characters',(hero.vaultId||hero.id)+'.json');
    const original=fs.readFileSync(target,'utf8');
    fs.renameSync(target,target+'.held');
    fs.mkdirSync(target);
    hero.name='A última estrela';
    const response=await fetch(url+'/api/campaign/update',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(state)});
    assert.equal(response.status,200);
    await until(()=>run("document.querySelector('.save-warning')?.innerText.includes('Cofre de Heróis pendente')"),'vault warning');
    assert.ok(await run("document.querySelector('.save-warning')?.innerText.includes('Campanha salva')"));
    assert.equal(JSON.parse(fs.readFileSync(file,'utf8')).characters[0].name,hero.name);
    assert.equal(fs.readFileSync(target+'.held','utf8'),original);
    await click('.save-warning button');
    await until(()=>run("document.querySelector('.save-warning strong')?.innerText.includes('ainda está pendente')"),'still blocked');
    fs.rmdirSync(target);fs.renameSync(target+'.held',target);
    await click('.save-warning button');
    await until(()=>run("!document.querySelector('.save-warning')"),'vault write recovered');
    assert.equal(JSON.parse(fs.readFileSync(target,'utf8')).character.name,hero.name);
    console.log('PASS real vault warning, retry while blocked, latest hero on disk');return;
  }
  if(process.argv.includes('--save-close')){
    const post=(route,data)=>fetch(url+'/api/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
    const id=fs.readFileSync(path.join(dataDir,'active-campaign.txt'),'utf8').trim();
    const file=path.join(dataDir,'campaigns',id+'.json');
    const before=fs.readFileSync(file,'utf8');
    const updated={...JSON.parse(before),name:'O último turno'};
    fs.renameSync(file+'.previous',file+'.held');
    fs.mkdirSync(file+'.previous');
    assert.equal((await post('campaign/update',updated)).status,500);
    await until(()=>run("!!document.querySelector('.save-warning button')"),'failed save banner');
    await wait(550);
    await w.webContents.capturePage();
    assert.ok(await run("(()=>{const button=document.querySelector('.save-warning button');const r=button.getBoundingClientRect();return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"));
    const warning=await run("(()=>{const r=document.querySelector('.save-warning').getBoundingClientRect();return {x:Math.floor(r.left-10),y:Math.floor(r.top-10),width:Math.ceil(r.width+20),height:Math.ceil(r.height+18)}})()");
    fs.writeFileSync('release/previews/save-warning.png',(await w.webContents.capturePage(warning)).toPNG());
    let asked=false,approved=false;
    const statuses=[];
    const close=require('../electron/close-session.cjs')({
      async save(){
        const response=await post('internal-shutdown');
        statuses.push(response.status);
        return response.ok;
      },
      ask(){asked=true;return 1;},
      quit(){approved=true;w.close();}
    });
    w.on('close',close);
    w.close();
    await until(()=>asked,'cancel closing after failed write');
    assert.equal(w.isDestroyed(),false);
    assert.deepEqual(statuses,[503]);
    assert.equal(fs.readFileSync(file,'utf8'),before);
    assert.ok((await fetch(url+'/api/health')).ok);
    await click('.save-warning button');
    await until(()=>run("document.querySelector('.save-warning strong')?.innerText.includes('pendente')"),'retry while blocked');
    fs.rmdirSync(file+'.previous');
    fs.renameSync(file+'.held',file+'.previous');
    await click('.save-warning button');
    await until(()=>run("!document.querySelector('.save-warning')"),'retry accepted');
    assert.equal(JSON.parse(fs.readFileSync(file,'utf8')).name,updated.name);
    const exit=new Promise(resolve=>server.once('exit',resolve));
    // A final write has reached Express but is still receiving its request body.
    const finalName='O retorno à fortaleza';
    const body=Buffer.from(JSON.stringify({...updated,name:finalName}));
    const upload=require('node:http').request(url+'/api/campaign/update',{
      method:'POST',headers:{'content-type':'application/json','content-length':body.length}
    });
    const received=new Promise((resolve,reject)=>{
      upload.once('error',reject);
      upload.once('response',res=>{res.resume();resolve(res.statusCode);});
    });
    await new Promise(resolve=>upload.write(body.subarray(0,128),resolve));
    await wait(150);
    const closed=new Promise(resolve=>w.once('closed',resolve));
    w.close();
    await wait(180);
    assert.equal(approved,false);
    upload.end(body.subarray(128));
    assert.equal(await received,200);
    await until(()=>approved,'closing after durable retry');
    await closed;
    assert.deepEqual(statuses,[503,200]);
    assert.equal(await exit,0);
    assert.equal(JSON.parse(fs.readFileSync(file,'utf8')).name,finalName);
    console.log('PASS disk busy, banner, rejected close, retry, durable last turn and clean exit');
    return;
  }
  if(legacy){
    const root=path.join(temp,'Chronicles','data');
    const catalog=path.join(root,'campaigns');
    fs.mkdirSync(catalog,{recursive:true});
    fs.mkdirSync(path.join(root,'uploads'),{recursive:true});
    const active=path.join(dataDir,'active-campaign.txt');
    const originalId=fs.readFileSync(active,'utf8').trim();
    const original=path.join(dataDir,'campaigns',originalId+'.json');
    const campaign=JSON.parse(fs.readFileSync(original,'utf8'));
    const beforeName=campaign.name;
    campaign.name='Os sinos de Dunamar';
    campaign.characters[0].ownerPlayerId='former';
    campaign.characters[0].vaultId='vault-original';
    campaign.maps[0].backgroundUrl='/uploads/mural.png';
    campaign.characters[0].portraitUrl='/uploads/mural.png';
    const source=path.join(catalog,originalId+'.json');
    const raw=JSON.stringify(campaign);
    fs.writeFileSync(source,raw);
    fs.writeFileSync(path.join(catalog,'corrupt.json'),'{');
    fs.writeFileSync(path.join(root,'uploads','mural.png'),'antigo');
    fs.writeFileSync(path.join(dataDir,'uploads','mural.png'),'atual');
    await click('[data-legacy-tab]');
    await until(()=>run("!!document.querySelector('.legacy-shelf article button')"),'legacy list');
    assert.ok(await run("document.querySelector('.legacy-shelf').innerText.includes('ilegível')"));
    await click('.legacy-shelf article button');
    await w.webContents.capturePage();await wait(200);
    fs.writeFileSync('release/previews/biblioteca46.png',(await w.webContents.capturePage()).toPNG());
    await click('.legacy-shelf section .rpg-btn-primary');
    await until(()=>run("document.querySelector('.legacy-shelf article').innerText.includes('Abrir cópia')"),'copied');
    const result=await run("window.legacyLibrary.list()");
    const id=result.list[0].copied;
    assert.ok(id&&id!==originalId);
    assert.equal(fs.readFileSync(active,'utf8').trim(),originalId);
    const file=path.join(dataDir,'campaigns',id+'.json');
    const copy=JSON.parse(fs.readFileSync(file,'utf8'));
    assert.notEqual(copy.characters[0].vaultId,'vault-original');
    assert.equal(copy.characters[0].ownerPlayerId,undefined);
    assert.equal(copy.characters[0].id,campaign.characters[0].id);
    assert.equal(copy.maps[0].backgroundUrl,copy.characters[0].portraitUrl);
    assert.equal(fs.readFileSync(path.join(dataDir,copy.maps[0].backgroundUrl),'utf8'),'antigo');
    assert.equal(fs.readFileSync(path.join(dataDir,'uploads','mural.png'),'utf8'),'atual');
    await click('.legacy-shelf article .rpg-btn-primary');
    await until(()=>fs.readFileSync(active,'utf8').trim()===id,'load copy');
    assert.equal(JSON.parse(fs.readFileSync(original,'utf8')).name,beforeName);
    assert.equal(fs.readFileSync(source,'utf8'),raw);
    const {library}=require('../electron/legacy-library.cjs');
    const archive=library(temp);
    const saved=fs.readFileSync(file,'utf8');
    assert.equal((await archive.copy(result.list[0].key)).id,id);
    assert.equal(fs.readFileSync(file,'utf8'),saved);
    campaign.coverUrl='/uploads/absent.png';
    campaign.name='Outra sessão';
    fs.writeFileSync(source,JSON.stringify(campaign));
    const pending=(await archive.list()).list[0];
    assert.equal(pending.missing,1);
    assert.equal(pending.copied,undefined);
    const [first,second]=await Promise.all([archive.copy(pending.key),archive.copy(pending.key)]);
    assert.equal(first.id,second.id);
    assert.notEqual(first.id,id);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dataDir,'campaigns',first.id+'.json'))).coverUrl,'');
    fs.writeFileSync(path.join(root,'uploads','absent.png'),'recovered');
    await assert.rejects(archive.copy(pending.key));
    assert.equal((await archive.list()).list[0].missing,0);
    console.log('PASS missing media, stale preview, concurrent copy and saved progress preserved');
    console.log('PASS desktop import, same ID, private vault, duplicate image, corrupt neighbor, opening and original unchanged');
    return;
  }
  await click('.campaign-volume-actions button');
  await wait(2800);

  if(process.argv.includes('--compact')){w.setContentSize(1024,640);await wait(300);}
  const snapshot=async()=>fetch(url+'/api/campaign?version=3.3.4-vigilia.193').then(r=>r.json());
  const beforeWave=await snapshot();
  if(process.argv.includes('--clues')){
    const {io}=require('socket.io-client');
    const peer=io(url,{auth:{version:require('../package.json').version},transports:['websocket']});
    let incoming;
    peer.on('handout:sync',(ids,letters)=>{if(letters.length)incoming=letters[0];});
    await until(()=>peer.connected,'peer connected');
    peer.emit('presence:identify',{playerId:'reader',role:'player',playerName:'Aurora',inLobby:false});
    await click('.v-open');
    await command('Escudo do Mestre');
    await run("Array.from(document.querySelectorAll('.shield-index button')).find(b=>b.innerText.includes('Enviar pista')).click()");
    await click('.clue-desk footer button');
    await until(()=>!!incoming,'public delivery');
    await until(()=>run("!!document.querySelector('[data-sub-overlay] [title^=Fechar]')"),'GM proof');
    await click('[data-sub-overlay] [title^=Fechar]');
    peer.emit('handout:mark',incoming.id,'opened');
    await until(()=>run("!!document.querySelector('.clue-receipts [data-status=opened]')"),'open receipt');
    peer.emit('handout:mark',incoming.id,'closed');
    await until(()=>run("!!document.querySelector('.clue-receipts [data-status=closed]')"),'close receipt');
    await run("document.querySelector('.clue-receipts').scrollIntoView({block:'end'})");
    await w.webContents.capturePage();await wait(540);
    const box=await run("(()=>{const r=document.querySelector('.clue-receipts').getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y)-8,width:Math.floor(r.width),height:Math.ceil(r.height)+12}})()");
    console.log('receipts',box,await run("(()=>{const el=document.querySelector('.clue-receipts [data-status=closed]');const r=el.getBoundingClientRect();return [r.x,r.y,el.contains(document.elementFromPoint(r.x+10,r.y+6)),document.elementFromPoint(r.x+10,r.y+6)?.tagName]})()"));
    w.webContents.invalidate();
    await wait(750);
    await w.webContents.capturePage();
    await wait(200);
    fs.writeFileSync('release/previews/clue-screen.png',(await w.webContents.capturePage()).toPNG());
    fs.writeFileSync('release/previews/clue-receipts.png',(await w.webContents.capturePage(box)).toPNG());
    peer.disconnect();
    console.log('PASS GM sends clue and sees the opened and closed receipts');
    return;
  }
  if(process.argv.includes('--look')){
    await click('.v-open');
    await run("Array.from(document.querySelectorAll('.v-results button')).find(b=>b.innerText.includes('Ficha do herói')).click()");
    await click('.sheet-index button:nth-child(4)');
    await until(()=>run("!!document.querySelector('#hero-look')"),'costume picker');
    for(const id of ['lion','raven','stag','moon','oni','rose','azar','aurora','cezar','prowler','nikita','']){
      await run("(()=>{const s=document.querySelector('#hero-look');s.value="+JSON.stringify(id)+";s.dispatchEvent(new Event('change',{bubbles:true}));s.scrollIntoView({block:'center'})})()");
      await until(async()=>((await snapshot()).characters[0].strikeLook||'')===id,'stored '+id);
      assert.equal(await run("document.querySelector('.hero-costume canvas').dataset.look"),id||'auto');
      const signature={azar:'slash',aurora:'radiant',cezar:'poison',prowler:'arrow',nikita:'slash'};
      if(signature[id]){
        assert.equal(await run("document.querySelector('.hero-costume canvas').dataset.kind"),signature[id]);
        await click('.costume-poses button:first-child');
        await wait(100);
        assert.equal(await run("document.querySelector('.hero-costume canvas').dataset.kind"),'slash');
        assert.equal((await snapshot()).characters[0].strikeLook,id);
      }
      if(id==='moon'){
        await click('.costume-poses button:nth-child(3)');
        await run("(()=>{const e=document.querySelector('.hero-costume input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'680');e.dispatchEvent(new Event('input',{bubbles:true}))})()");
        await run("document.querySelector('.hero-costume').scrollIntoView({block:'center'})");
        await wait(1400);
        await snap('release/previews/traje-ficha');
      }
    }
    const after=await snapshot();
    assert.deepEqual(after.maps,beforeWave.maps);
    assert.deepEqual(after.characters,beforeWave.characters);
    console.log('PASS all costume choices, preview and reset with no character or map changes');
    return;
  }
  if(process.argv.includes('--foe')){
    await click('.v-open');
    await run("Array.from(document.querySelectorAll('.v-results button')).find(e=>e.innerText.includes('Bestiário')).click()");
    await until(()=>run("!!document.querySelector('#foe-choice')"),'picker');
    const choose=async id=>{
      await run("(()=>{const s=document.querySelector('#foe-choice');s.value="+JSON.stringify(id)+";s.dispatchEvent(new Event('change',{bubbles:true}));s.scrollIntoView({block:'center'})})()");
      await until(async()=>(await snapshot()).compendium.monsters.filter(m=>m.strikeFoe).length===(id?1:0),'stored');
      assert.deepEqual((await snapshot()).maps,beforeWave.maps);
    };
    await choose('dragon');
    assert.equal(await run("document.querySelector('.strike-picker canvas').dataset.foe"),'dragon');
    await snap('release/previews/bestiario-cena');
    await choose('');
    console.log('PASS Bestiary preview, server persistence and reset without touching tokens');
    return;
  }
  if(process.argv.includes('--landscape')){
    await click('[data-tool-label="Cena"]');
    const picker="Array.from(document.querySelectorAll('label')).find(l=>l.textContent.includes('Fundo das cutscenes')).querySelector('select')";
    const update=async value=>{
      await run("(()=>{const e="+picker+";e.value="+JSON.stringify(value)+";e.dispatchEvent(new Event('change',{bubbles:true}));e.scrollIntoView({block:'center'})})()");
      await wait(360);
      const c=await snapshot(),m=c.maps.find(m=>m.id===c.activeMapId);
      assert.equal(m.strikeBackdrop,value||undefined);
      assert.equal(m.themePreset,beforeWave.maps.find(x=>x.id===m.id).themePreset);
    };
    await update('tavern');
    await click('[aria-label="Prévia local · Taverna do cervo"]');
    const layout=()=>run("(()=>{const panel=document.querySelector('.v-gm-drawer').getBoundingClientRect(),controls=document.querySelector('.v-map-controls').getBoundingClientRect(),group=document.querySelector('[title^=Expandir][title*=Grupo]').getBoundingClientRect();return panel.right<=group.left&&panel.bottom<controls.top})()");
    assert.equal(await layout(),true);
    await snap('release/previews/fundo-mestre');
    w.setContentSize(980,630);
    await wait(420);
    assert.equal(await layout(),true);
    assert.equal(await run("!!document.querySelector('.v-strike-stage')"),false);
    await update('');
    console.log('PASS independent cutscene backdrop, private animation and default restoration');
    return;
  }
  if(process.argv.includes('--critical-editor')){
    await click('[title^="Abrir Grimório"]');
    await click('.grimoire-index button');
    await run("Array.from(document.querySelectorAll('.book-tabs button')).find(b=>b.textContent.includes('Itens')).click()");
    await click('[aria-label="Machado de Guerra"]');
    await click('.codex-seal ~ button');
    await run("Array.from(document.querySelectorAll('.editor-pages nav button')).find(b=>b.textContent.includes('Equipamento')).click()");
    await until(()=>run("!!document.querySelector('.weapon-critical')"),'critical controls');
    const inspect=async()=>{const a=(await snapshot()).compendium.items.find(i=>i.id==='item-machado-guerra');return [a.critRange,a.critMultiplier].join('/')};
    const choose=async (index,value)=>run("(()=>{const el=document.querySelectorAll('.weapon-critical select')["+index+"];el.value="+value+";el.dispatchEvent(new Event('change',{bubbles:true}));})()");
    assert.equal(await inspect(),'20/2');
    await choose(0,19);
    await until(async()=>await inspect()==='19/2','threshold saved');
    await choose(1,3);
    await until(async()=>await inspect()==='19/3','dice saved');
    assert.ok(await run("document.querySelector('.weapon-critical-values').textContent.includes('3d12')"));
    assert.ok(await run("document.querySelector('.weapon-critical-odds').textContent.includes('19%')"));
    await click('.weapon-critical-settings button');
    await until(async()=>await inspect()==='20/2','reset critical');
    await run("document.querySelector('.weapon-critical').scrollIntoView({block:'center'})");
    await snap('release/previews/critico78');
    console.log('PASS editor, normal and critical formulas, advantage odds and reset to 20/2');return;
  }
  if(process.argv.includes('--range-editor')){
    await click('[title^="Abrir Grimório"]');
    await click('.grimoire-index button');
    await click('[aria-label="Ataque Poderoso"]');
    await click('.codex-seal ~ button');
    const tab="Array.from(document.querySelectorAll('.editor-pages nav button')).find(b=>b.textContent.includes('Uso e alcance')).click()";
    await run(tab);
    const chooser="Array.from(document.querySelectorAll('select')).find(s=>Array.from(s.options).some(o=>o.value==='Distância Curta (9m)'))";
    await until(()=>run("!!"+chooser),'range selector');
    for(const range of ['Distância Curta (9m)','Corpo a Corpo (1,5m)','Corpo a Corpo ou Distância (18m)','Distância Média (18m)']){
      await run("(()=>{const s="+chooser+";s.value="+JSON.stringify(range)+";s.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await until(async()=>(await snapshot()).compendium.abilities.find(a=>a.name==='Ataque Poderoso').range===range,'persisted '+range);
      assert.equal(await run(chooser+'.value'),range);
    }
    console.log('PASS GM editor switching melee, ranged and mixed reach persisted to server');return;
  }
  if(process.argv.includes('--scene')){
    await click('[title^="Abrir Grimório"]');
    await click('.grimoire-index button');
    await click('[aria-label="Ataque Poderoso"]');
    await click('.codex-seal ~ button');
    await run("Array.from(document.querySelectorAll('.editor-pages nav button')).find(b=>b.textContent.includes('Som e animação')).click()");
    await until(()=>run("!!document.querySelector('#strike-choice')"),'scene picker');
    if(process.argv.includes('--compact')){
      const before=(await snapshot()).compendium.abilities;
      const filter=async value=>{
        await run("(()=>{const input=document.querySelector('.codex-index input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,"+JSON.stringify(value)+");input.dispatchEvent(new Event('input',{bubbles:true}))})()");
        await wait(230);
      };
      await filter('Ataque Poderoso');
      assert.equal(await run("document.querySelectorAll('.catalogue-list > [tabindex]').length"),1);
      const chosen=before.find(a=>a.name==='Ataque Poderoso');
      await click('.codex-publish button:'+(chosen.publicToPlayers?'last':'first')+'-child');
      await until(async()=>Boolean((await snapshot()).compendium.abilities.find(a=>a.id===chosen.id).publicToPlayers)!==Boolean(chosen.publicToPlayers),'toggle filtered');
      assert.deepEqual((await snapshot()).compendium.abilities.filter(a=>a.id!==chosen.id),before.filter(a=>a.id!==chosen.id));
      await click('.codex-publish button:'+(chosen.publicToPlayers?'first':'last')+'-child');
      await filter('nenhum-resultado-de-busca');
      assert.equal(await run("document.querySelectorAll('.codex-publish button:disabled').length"),2);
      await filter('');
      await click('[aria-label="Ataque Poderoso"]');
      await run("document.querySelector('.codex-seal ~ button')?.click()");
      await wait(200);
      await run("Array.from(document.querySelectorAll('.editor-pages nav button')).find(b=>b.textContent.includes('Som e animação')).click()");
      await until(()=>run("!!document.querySelector('#strike-choice')"),'scene restored');
      console.log('PASS filtered visibility only affects the matching power');
    }
    const baseline=(await snapshot()).compendium.abilities.find(a=>a.name==='Ataque Poderoso');
    assert.equal(await run("document.querySelectorAll('#map-effect option').length"),15);
    const effect=async value=>{
      await run("(()=>{const s=document.querySelector('#map-effect');s.value="+JSON.stringify(value)+";s.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await until(async()=>(await snapshot()).compendium.abilities.find(a=>a.id===baseline.id).vfxKind===(value||undefined),'persist effect');
    };
    await click('[aria-label="Próximo efeito"]');
    await wait(350);
    assert.deepEqual((await snapshot()).compendium.abilities.find(a=>a.id===baseline.id),baseline);
    await click('.map-trial-choice .trial-tabs + .trial-tabs button');
    await until(async()=>(await snapshot()).compendium.abilities.find(a=>a.id===baseline.id).vfxKind==='fireball','preview applied');
    assert.equal(await run("document.querySelector('.map-trial strong').textContent"),'Corpo a corpo · Fogo');
    const beforeTrial=await snapshot();
    await click('.map-trial [title="Ir ao impacto"]');
    await snap(process.argv.includes('--compact')?'release/previews/compact170':'release/previews/ensaio169');
    if(process.argv.includes('--compact')){
      console.log(await run("Array.from(document.querySelectorAll('.editor-pages nav, .map-trial, .map-trial button, .map-trial label, .map-trial p, .map-trial .trial-tabs')).map(e=>[e.tagName,e.clientWidth,e.scrollWidth,parseFloat(getComputedStyle(e).fontSize)]).filter(([_,w,s,f])=>s>w+1||f<11)"));
    }
    for(const [i,result] of ['hit','block','miss'].entries()){
      await click('.map-trial-board .trial-tabs button:nth-child('+(i+1)+')');
      await until(()=>run("document.querySelector('.map-trial canvas').dataset.practice==='"+result+"'"),'practice outcome');
    }
    await click('.map-trial [title="Câmera lenta"]');
    await click('.map-trial [title="Repetir ensaio"]');
    await wait(400);
    const trial=await snapshot();
    assert.deepEqual(trial.compendium.abilities.find(a=>a.id===baseline.id),{...baseline,vfxKind:'fireball'});
    assert.deepEqual(trial.combatLog,beforeTrial.combatLog);
    assert.deepEqual(trial.characters,beforeTrial.characters);
    await effect(baseline.vfxKind||'');
    console.log('PASS map trial, 14 effects, reach, scrub, outcomes and private replay');
    const setScene=async scene=>{
      await run("(()=>{const s=document.querySelector('#strike-choice');s.value="+JSON.stringify(scene)+";s.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await wait(320);
      const c=await snapshot();
      assert.equal(c.compendium.abilities.find(a=>a.name==='Ataque Poderoso').strikeScene,scene||undefined);
      assert.deepEqual(c.combatLog||[],beforeWave.combatLog||[]);
      assert.equal(await run("document.querySelector('.strike-picker').innerText.includes('Black Flash')"),false);
    };
    assert.equal(await run("document.querySelectorAll('#strike-choice option').length"),27);
    await setScene('hammer');
    assert.equal(await run("document.querySelector('.strike-picker canvas').dataset.melee"),'hammer');
    await click('.strike-elements button:nth-child(3)');
    await until(async()=>(await snapshot()).compendium.abilities.find(a=>a.name==='Ataque Poderoso').strikeScene==='hammer-lightning','electric hammer');
    assert.equal(await run("document.querySelector('#strike-choice').value"),'hammer');
    assert.equal(await run("document.querySelector('.strike-elements button:nth-child(3)').ariaPressed"),'true');
    await snap('release/previews/martelo-raio');
    await click('.strike-elements button:nth-child(3)');
    await until(async()=>(await snapshot()).compendium.abilities.find(a=>a.name==='Ataque Poderoso').strikeScene==='hammer','element removed');
    for(const kind of ['radiant','necrotic','poison','thunder','blood','curse']){
      await setScene(kind);
      assert.equal(await run("document.querySelector('.strike-picker canvas').dataset.kind"),kind);
    }
    await setScene('stormblade');
    await run("(()=>{const e=document.querySelector('.strike-picker input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'810');e.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.strike-picker').scrollIntoView({block:'center'})})()");
    await snap('release/previews/selecionar-cena');
    await setScene('bow');
    assert.equal(await run("document.querySelector('.strike-picker canvas').getAttribute('aria-label')"),'Arco');
    await setScene('off');
    assert.equal(await run("!!document.querySelector('.strike-picker canvas')"),false);
    await setScene('');
    console.log('PASS per-ability scene picker in GM rules, private preview, persisted changes and reset');
    return;
  }
  if(process.argv.includes('--delivery')){
    await click('.v-open');
    await run("Array.from(document.querySelectorAll('.v-results button')).find(b=>b.innerText.includes('Ficha do herói')).click()");
    await click('.sheet-index button:nth-child(3)');
    await click('[title="Entregar este item para outro jogador"]');
    assert.equal(await run("document.querySelectorAll('.v-goods [data-picked=true]').length"),1);
    await click('[aria-label="Fechar entrega"]');
    assert.ok(await run("!!document.querySelector('.sheet-content')"));
    await run("Array.from(document.querySelectorAll('.sheet-content button')).find(b=>b.innerText.includes('Entregar itens e ouro')).click()");
    await until(()=>run("!!document.querySelector('.v-parcel[open]')"),'pack on sheet');
    assert.equal(await run("document.querySelectorAll('.v-goods [data-picked=true]').length"),0);
    await run("(()=>{const s=document.querySelector('.v-parcel aside select');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}));const g=document.querySelector('.v-parcel-gold input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(g,'1');g.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await click('.v-parcel-next');
    await click('.v-parcel-next');
    await until(()=>run("!!document.querySelector('.v-sent')"),'gold delivered');
    await click('.v-sent button');
    const after=await snapshot();
    assert.equal(after.characters[0].gold,beforeWave.characters[0].gold-1);
    assert.equal(after.characters[1].gold,beforeWave.characters[1].gold+1);
    assert.equal(after.combatLog.at(-1).parcel.gold,1);
    assert.equal(await run("Number(document.querySelector('[aria-label=\"Ouro do personagem\"]').value)"),after.characters[0].gold);
    console.log('PASS full application, item selection, cancellation and direct GM gold handoff in sheet');
    return;
  }
  if(process.argv.includes('--travel')){
    const travel=async()=>{await click('.atlas-trigger');await click('[data-travel="map-floresta"]');};
    await travel();
    await until(()=>run("document.querySelectorAll('.v-passenger').length===4"),'heroes');
    await click('.v-voyage section>div:first-child button');
    await run("(()=>{const e=document.querySelector('.v-voyage section > form input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'Portão norte');e.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await click('.v-voyage section > form button');
    await snap('release/previews/viagem');
    await click('[aria-label="Fechar viagem"]');
    assert.equal((await snapshot()).activeMapId,beforeWave.activeMapId);
    await travel();
    assert.equal(await run("document.querySelector('.v-voyage nav button').innerText.trim()"),'Portão norte');
    await run("document.querySelector('.v-chart svg').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))");
    await until(()=>run("document.querySelector('.v-chart').closest('section').innerText.includes('11, 8')"),'preview moved');
    await click('.v-voyage nav button');
    await click('.v-passenger:nth-of-type(2)');
    assert.equal(await run("document.querySelector('.v-voyage footer input').checked"),false);
    await click('.v-embark');
    await until(async()=>(await snapshot()).activeMapId==='map-floresta','arrived');
    const after=await snapshot();
    assert.equal(after.maps.find(m=>m.id==='map-cripta').tokens.filter(t=>t.type==='character').length,1);
    const party=after.maps.find(m=>m.id==='map-floresta').tokens.filter(t=>t.type==='character');
    assert.equal(party.length,3);
    assert.ok(party.some(t=>t.x===11 && t.y===7));
    assert.equal(after.settings.mapViewMode,'token-map');
    await until(()=>run("!!Array.from(document.querySelectorAll('button')).find(b=>b.innerText.trim()==='Trazer Tokens')"),'bring button');
    await run("Array.from(document.querySelectorAll('button')).find(b=>b.innerText.trim()==='Trazer Tokens').click()");
    await click('.v-embark');
    await until(async()=>(await snapshot()).maps.find(m=>m.id==='map-floresta').tokens.filter(t=>t.type==='character').length===4,'reunited');
    console.log('PASS Atlas, private bookmark, cancellation, keyboard, partial party crossing and reunion');
    return;
  }
  const waveMap=c=>c.maps.find(m=>m.id===beforeWave.activeMapId);
  const originalCount=waveMap(beforeWave).tokens.length;
  await click('.v-open');
  await run("(()=>{const e=document.querySelector('.v-index input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(beforeWave.compendium.monsters[0].name)+");e.dispatchEvent(new Event('input',{bubbles:true}))})()");
  await until(()=>run("Array.from(document.querySelectorAll('.v-results button')).some(e=>e.innerText.includes('Posicionar'))"),'quick search monster');
  await run("Array.from(document.querySelectorAll('.v-results button')).find(e=>e.innerText.includes('Posicionar')).click()");
  await click('.v-ranks [title="Cancelar e voltar ao mapa"]');
  assert.equal(waveMap(await snapshot()).tokens.length,originalCount);
  await click('.v-open');
  await run("Array.from(document.querySelectorAll('.v-results button')).find(e=>e.innerText.includes('Reforços')).click()");
  await until(()=>run("!!document.querySelector('[data-roster]')"),'formation shelf');
  await run("(()=>{let s=document.querySelector('[data-roster]');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  for(let i=0;i<3;i++)await click('.v-ranks [title="Duplicar criatura"]');
  await click('.v-forms button:nth-child(3)');
  await click('.v-ranks [title="Girar 90 graus"]');
  const rankPoint=(x,y)=>run("(()=>{let grid=document.querySelector('.v-rank-preview'),b=grid.getBoundingClientRect();grid.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0,clientX:b.x+b.width*"+x+",clientY:b.y+b.height*"+y+"}))})()");
  await rankPoint(.48,.5);
  await click('.v-ranks li:first-child button');
  await rankPoint(.39,.43);
  await wait(250);
  if(await run("!!document.querySelector('.v-rank-fix')"))await click('.v-rank-fix');
  await snap('release/previews/reforcos');
  assert.equal(await run("document.querySelectorAll('.v-rank-preview button').length"),4);
  assert.equal(await run("document.querySelector('.v-rank-save').disabled"),false);
  const coordinates="Array.from(document.querySelectorAll('.v-rank-preview button')).map(e=>[e.style.left,e.style.top])";
  const stored=await run(coordinates);
  await click('.v-rank-save');
  await click('.v-ranks [title="Cancelar e voltar ao mapa"]');
  assert.equal(waveMap(await snapshot()).tokens.length,originalCount);
  await run("window.dispatchEvent(new Event('vigilia:deploy'))");
  await click('.v-rank-load');
  assert.deepEqual(await run(coordinates),stored);
  await click('.v-ranks [title="Visibilidade ao entrar no mapa"]');
  await click('.v-rank-go');
  await until(()=>run("!document.querySelector('.v-ranks')"),'formation committed');
  const resultMap=waveMap(await snapshot());
  assert.equal(resultMap.tokens.length,originalCount+4);
  assert.equal(resultMap.tokens.filter(t=>t.id.startsWith('wave-')&&t.isHidden).length,4);
  assert.equal(waveMap(await fetch(url+'/api/campaign?version=3.3.4-vigilia.193&role=player').then(r=>r.json())).tokens.some(t=>t.id.startsWith('wave-')),false);
  console.log('PASS preview, move one, save, reopen and deploy four hidden reinforcements');
  await run("window.dispatchEvent(new Event('vigilia:deploy'))");
  await click('.v-rank-reveal');
  assert.equal(waveMap(await snapshot()).tokens.filter(t=>t.id.startsWith('wave-')&&t.isHidden).length,4);
  await click('.v-rank-reveal');
  await until(async()=>waveMap(await snapshot()).tokens.filter(t=>t.id.startsWith('wave-')&&!t.isHidden).length===4,'reveal group');
  await click('.v-ranks [title="Cancelar e voltar ao mapa"]');
  console.log('PASS confirmation reveals the full group');
  await run("window.sounds=[];window.Audio=class extends Audio {constructor(...args){super(...args);sounds.push(this)}};void 0");
  await click('.v-open');
  await command('Direção de cena');
  const upload=async(label,src,name)=>{
    await run("(async()=>{const input=document.querySelector('input[aria-label=\""+label+"\"]'); const dt=new DataTransfer(); const data=await (await fetch('"+src+"')).blob();dt.items.add(new File([data],'"+name+"',{type:data.type}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()");
    await until(()=>run("!document.querySelector('fieldset').disabled"),'file sent');
  };
  await upload('Imagem da cena','/title-bg/scene-2.jpg','castelo.jpg');
  await until(()=>run("document.querySelector('.v-art-custom')?.naturalWidth>0"),'preview decoded');
  await upload('Importar música','/audio/vigilia-das-cinzas.wav','noite.wav');
  await click('.v-media button[aria-pressed]');
  await until(()=>run("sounds.some(a=>a.src.includes('noite.wav') && a.loop && !a.paused && a.currentTime>0)"),'music playing');
  await click('.v-form .v-line:last-of-type button');

  await click('.v-proof details summary');
  await click('.v-proof details button');
  await until(()=>run("!!document.querySelector('.v-place')"),'placement');
  await run("var layer=document.querySelector('.v-place'),rect=layer.getBoundingClientRect();layer.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:rect.left+218,clientY:rect.top+218}))");
  await click('.v-open');
  await command('Lembretes de cena');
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
  await command('Diário da jornada');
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
  await click('.v-open');
  await run("Array.from(document.querySelectorAll('.v-results button')).find(e=>e.innerText.includes('Bestiário')).click()");
  await until(()=>run("Array.from(document.querySelectorAll('button')).some(b=>b.innerText.trim()==='Posicionar no mapa')"),'bestiary action');
  await run("Array.from(document.querySelectorAll('button')).find(b=>b.innerText.trim()==='Posicionar no mapa').click()");
  await until(()=>run("!!document.querySelector('.v-rank-preview')"),'preview from monster');
  await rankPoint(.33,.34);
  await type('.v-ranks input[type=number]','1');
  await type('.v-ranks input[aria-label="Nome da formação"]','A guarda da cripta');
  if(await run("!!document.querySelector('.v-rank-fix')"))await click('.v-rank-fix');
  await click('.v-rank-save');
  await run("(()=>{const s=document.querySelector('[data-roster]');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await rankPoint(.7,.62);
  if(await run("!!document.querySelector('.v-rank-fix')"))await click('.v-rank-fix');
  await run("Array.from(document.querySelectorAll('.v-ranks button')).find(b=>b.innerText.includes('iniciar combate')).click()");
  await until(()=>run("document.querySelector('.v-ranks[data-reminder=true]')?.innerText.includes('A guarda da cripta')"),'round reminder');
  const started=await snapshot();
  assert.equal(started.combat.round,1);
  assert.equal(started.combat.active,true);
  assert.equal(waveMap(started).tokens.length,originalCount+5);
  assert.equal(started.combat.combatants.length,originalCount+5);
  await click('.v-ranks .v-rank-load');
  await click('.v-rank-go');
  await until(async()=>waveMap(await snapshot()).tokens.length===originalCount+6,'wave after reminder');
  const joined=await snapshot();
  assert.equal(started.combat.combatants[started.combat.currentTurnIndex].tokenId,joined.combat.combatants[joined.combat.currentTurnIndex].tokenId);
  assert.equal(joined.combat.round,1);
  console.log('PASS bestiary to preview, start with group, round reminder waits for GM, current actor preserved');
}).then(()=>finish(0),e=>{console.error(e);finish(1)});
async function finish(code) {
  for(const w of BrowserWindow.getAllWindows()) w.destroy();
  if(server && server.exitCode===null){const exited=new Promise(r=>server.once('exit',r));server.kill();await exited;}
  app.exit(code);
}
