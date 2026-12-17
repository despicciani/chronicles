// Run with electron tests/multiplayerCombat.cjs after build:server.
const { app, BrowserWindow } = require('electron');
const { build } = require('esbuild');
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
async function until(fn, label, timeout=7200) {
  for (let i = 0; i < timeout/60; i++) { if (await fn()) return; await wait(60); }
  throw Error('Timeout: ' + label);
}
let server;
app.whenReady().then(async () => {
  const port = await new Promise(resolve => { const s = net.createServer(); s.listen(0,'127.0.0.1',() => { const port = s.address().port; s.close(()=>resolve(port)); }); });
  const url = 'http://127.0.0.1:' + port;
  // Hold only the test vault write, after the campaign snapshot was committed.
  const slowVault=path.join(temp,'slow-vault.cjs');
  fs.writeFileSync(slowVault,`
    const path=require('node:path'),fs=require('node:fs'),io=require('node:fs/promises');
    const original=io.writeFile;
    const file=name=>path.join(__dirname,name);
    io.writeFile=async function(target,data,...args){
      if(path.basename(path.dirname(target))==='characters'&&fs.existsSync(file('claim-id'))){
        const h=JSON.parse(data).character;
        if(h.ownerPlayerId==='player'&&h.id===fs.readFileSync(file('claim-id'),'utf8')){
          fs.appendFileSync(file('vault-writes'),'x');
          while(!fs.existsSync(file('release-write')))await new Promise(r=>setTimeout(r,25));
        }
      }
      return original.call(io,target,data,...args);
    };
  `);
  server = spawn(process.execPath,['--require',slowVault,path.resolve('dist-server/server.cjs')],{windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1',PORT:String(port), DISCOVERY_UDP_PORT:'0',CHRONICLES_DATA_DIR:path.join(temp,'campaign')}});
  server.stderr.on('data',chunk=>console.error(String(chunk).slice(0,500)));
  await until(()=>fetch(url+'/api/campaign?version=4.0.0').then(r=>r.ok).catch(()=>false),'server');
  const networkProbe = process.argv.includes('--directory') ? `
    import {TopHeader} from './src/components/TopHeader';
    import {PromptDialogHost} from './src/components/PromptDialog';
    function Network(){
      const [shown,setShown]=React.useState(false);
      window.showNetwork=setShown;
      return shown ? React.createElement(React.Fragment,null,React.createElement(TopHeader,{activeModal:null,setActiveModal:()=>{}}),React.createElement(PromptDialogHost)) : null;
    }
  ` : process.argv.includes('--record-copy') ?
    "import {RecordingPanel as Network} from './src/components/RecordingPanel';import {listCopies,copyBlob,removeCopy} from './src/services/recordCopies';Object.assign(window,{listCopies,copyBlob,removeCopy});"
    : process.argv.includes('--record') ? "import {RecordingPanel as Network} from './src/components/RecordingPanel';" : process.argv.includes('--npc-veil')
    ? "import {InspectEntityModal as Network} from './src/components/InspectEntityModal';"
    : 'function Network(){return null}';
  const result = await build({stdin:{contents:networkProbe+"import React from 'react'; import {createRoot} from 'react-dom/client'; import {SessionLink} from './src/components/SessionLink'; import {CampaignProvider} from './src/context/CampaignContext'; import {useCampaign} from './src/context/campaign/useCampaign'; import {campaignFixture} from './tests/fixtures'; import {planTravel} from './src/shared/partyTravel';window.planTravel=planTravel; window.fixture=campaignFixture; function Probe(){window.table=useCampaign();return window.table.inLobby?null:React.createElement(SessionLink,{onChronicle:()=>{}})} createRoot(document.body.appendChild(document.createElement('div'))).render(React.createElement(CampaignProvider,null,React.createElement(Probe),React.createElement(Network)));",resolveDir:process.cwd()},bundle:true,loader:{'.css':'empty'},platform:'browser',write:false,define:{'process.env.NODE_ENV':'"production"'}});
  const open = async (role, id = role, remembered = '', origin = url) => {
    const w=new BrowserWindow({show:false,webPreferences:{partition:'test-'+id,backgroundThrottling:false}});
    await w.loadURL(origin+'/api/network-info');
    const run=code=>w.webContents.executeJavaScript(code).catch(error=>{throw new Error(code,{cause:error});});
    await run("localStorage.setItem('rpg_role',"+JSON.stringify(role)+"); localStorage.setItem('rpg_player_id',"+JSON.stringify(id)+")");
    if(remembered)await run("localStorage.setItem('rpg_server_url',"+JSON.stringify(remembered)+")");
    if((process.argv.includes('--drop-save') || process.argv.includes('--end-condition')) && role==='player')await run(`window.WebSocket=class extends WebSocket {
      send(data){
        if(window.dropSave && typeof data==='string' && data.includes('save-prompt:update')){
          if(window.afterVerdict)super.send(data);
          this.close();
          window.lostSave=this.readyState>=2;
          return;
        }
        super.send(data);
      }
    };void 0`);
    if(process.argv.includes('--drop-fall') && role==='player')await run(`window.WebSocket=class extends WebSocket {
      send(data){
        if(typeof data==='string' && data.includes('fall:claim')){
          super.send(data);
          this.close();
          window.fallSocketClosed=this.readyState>=2;
          return;
        }
        super.send(data);
      }
    };void 0`);
    if(process.argv.includes('--late-focus') && role==='player')await run(`window.WebSocket=class extends WebSocket {
      send(data){
        if(window.delayFocus && typeof data==='string' && data.includes('save-prompt:update')){
          window.sendLateFocus=()=>{window.delayFocus=false;super.send(data);};
          return;
        }
        super.send(data);
      }
    };void 0`);
    if(process.argv.includes('--history')||process.argv.includes('--late-sheet')||process.argv.includes('--late-map')||process.argv.includes('--peek-sheet')||process.argv.includes('--charge-race')||process.argv.includes('--mana-race'))await run(`window.WebSocket=class extends WebSocket {
      send(data){
        if(window.holdPatch && typeof data==='string' && data.includes('campaign:patch')){
          window.flushPatch=()=>{window.holdPatch=false;super.send(data);};
          return;
        }
        super.send(data);
      }
    };void 0`);
    if(process.argv.includes('--late-map'))await run(`window.seenMoves=[];
      window.WebSocket=class extends WebSocket {
        constructor(...args){
          super(...args);
          this.addEventListener('message',e=>{
            if(typeof e.data==='string'&&e.data.startsWith('42["token:moved"')){
              window.seenMoves.push(...JSON.parse(e.data.slice(2))[1].moves.map(m=>m.id));
            }
          });
        }
      };void 0`);
    if(process.argv.includes('--admission')||process.argv.includes('--record-copy'))await run(`window.WebSocket=class extends WebSocket {
      constructor(...args){super(...args);window.lastConnection=this;}
    };void 0`);
    await run(result.outputFiles[0].text);
    if(remembered)return {run,w};
    await until(()=>run('Boolean(window.table?.isConnected)'),role+' connected');
    await run('table.setInLobby(false)');
    return {run,w};
  };
  const gm=await open('gm'); let player=await open('player');
  await gm.run(`table.updateCampaign(prev=>{
    const c=fixture();c.id=prev.id;
    const [a,b]=c.characters; a.ownerPlayerId='player'; a.mp=6; b.mp=6;
    b.customAbilities=[{id:'counterspell',name:'Contramágica',actionType:'Reação',costMp:3}];
    const m=c.maps.find(x=>x.id===c.activeMapId);
    m.terrainCells={}; m.wallMeta={}; m.gmMarkers=[];m.tokens=[a,b].map((h,i)=>({id:'t'+i,referenceId:h.id,type:'character',name:h.name,x:2+i,y:2,hp:h.hp,maxHp:h.hp,size:1,faction:i?'enemy':'ally',color:'#fff',activeConditionIds:[]}));
    c.combat={active:true,currentTurnIndex:0,round:1,combatants:m.tokens.map((t,i)=>({...t,id:'cb'+i,tokenId:t.id,effects:[],initiative:20-i,actionAvailable:true,actionsRemaining:1,reactionAvailable:true}))};return c;
  })`);
  await until(()=>player.run("table.myCharacter && table.campaign.combat.combatants[0]?.id==='cb0'"),'player hero');
  if(process.argv.includes('--record-copy')){
    const other=await open('player','observer');
    await until(()=>gm.run('table.connectedPlayers.some(p=>p.playerId==="observer"&&!p.inLobby)'),'third present');
    const command=(client,cmd)=>client.run('table.recordingRequest('+JSON.stringify(cmd)+')');
    const after=async(expr)=>until(()=>player.run(expr),expr);
    const options={scenes:false,chat:false};
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[...m.tokens,{...m.tokens[1],id:'spy-copy',isHidden:true,name:'NEVER_COPY'},{...m.tokens[1],id:'masked-copy',type:'npc',referenceId:'private',name:'MASKED_NAME',hideAcFromPlayers:true,hideHpFromPlayers:true,hp:731,maxHp:731,defense:82}]} )}))");
    await after("table.campaign.maps.some(m=>m.tokens.some(t=>t.id==='masked-copy'))");
    await player.run("window.dispatchEvent(new Event('chronicles:records'))");
    await after("!!document.querySelector('[data-record=start]')");
    await player.run("document.querySelector('[data-record=start]').click()");
    await after("table.recordingStatus?.accepted===true");
    const id=await player.run("table.recordingStatus.id");
    assert.equal(await gm.run('table.recordingStatus.participants'),3);
    assert.equal(await gm.run('table.recordingStatus.accepted'),false);
    assert.ok(await gm.run("document.body.innerText.includes('Cada jogador recebe uma cópia')"));
    assert.deepEqual(await command(other,{kind:'accept',id}),{});
    assert.equal(await player.run("table.recordingStatus.phase"),'waiting');
    assert.equal(await player.run("listCopies().then(l=>l.length)"),0);
    await gm.run("document.querySelector('[data-record=accept]').click()");
    await after("table.recordingStatus?.phase==='recording'");
    await gm.run("table.applyDamage('masked-copy',4,false,undefined,undefined,undefined,undefined,false,{eventId:'private-hit-copy'})");
    await player.run("table.sendChatMessage('NEVER_PUBLIC')");
    await gm.run("table.sceneCommand({kind:'open',draft:{title:'NEVER_SCENE',text:'NEVER_SCENE',art:'abadia',options:[]}})");
    await player.run("Math.random=()=>0.7;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Golpe',attackFormula:'1d20+99',damageFormula:'3',damageType:'Corte',range:'1m',actionCost:'Padrão',costMp:1,isWeaponAttack:true,diceSkin:'gold'},m.tokens[1])}");
    await after("table.activeDuel?.phase==='ready-attack'");
    await player.run('table.rollDuelAttack()');
    await after("table.activeDuel?.phase==='attack-result' && table.activeDuel.hitSuccess");
    await gm.run("table.dismissDuelReaction()");
    await after("table.activeDuel?.defenderReactionDismissed");
    await Promise.all([gm.run('table.rollDuelDamage()'),player.run('table.rollDuelDamage()')]);
    await after("table.activeDuel?.phase==='damage-result'");
    assert.equal(await player.run("table.campaign.characters[1].hp"),17);
    await gm.run('table.dismissDuel()');
    await after("table.campaign.characters[1].hp===14");
    await other.run("window.lastConnection.close();void 0");
    await until(()=>other.run("table.isConnected && table.recordingStatus?.accepted===false"),'new consent after reconnect',13000);
    await after("table.recordingStatus?.phase==='waiting'");
    assert.deepEqual(await command(other,{kind:'accept',id}),{});
    await until(()=>other.run("listCopies().then(l=>l.length===2)"),'new stream on resume');
    assert.deepEqual(await command(gm,{kind:'stop',id}),{});
    await after('listCopies().then(l=>l[0]?.complete)');
    await until(()=>other.run("listCopies().then(l=>l[0]?.complete)"),'second copy');
    const stream=await player.run("listCopies().then(l=>l[0].session)");
    const secondStream=await other.run("listCopies().then(l=>l[1].session)");
    assert.notEqual(stream,secondStream);
    assert.equal(await gm.run("listCopies().then(l=>l.length)"),0);
    const read="copyBlob("+JSON.stringify(stream)+").then(b=>b.text())";
    const raw=await player.run(read);
    const rows=raw.trim().split('\n').map(line=>JSON.parse(line));
    assert.ok(rows.every((r,i)=>r.seq===i+1&&r.scope==='player'));
    assert.equal(rows.filter(r=>r.kind==='duel.close').length,1);
    assert.equal(rows.filter(r=>r.kind==='outcome'&&r.data.hpChange===-3).length,1);
    assert.equal(rows.filter(r=>r.kind==='outcome'&&r.data.hpChange===-4).length,0);
    assert.equal(rows.find(r=>r.kind==='snapshot').data.view.tokens.length,3);
    assert.ok(rows.find(r=>r.kind==='snapshot').data.view.tokens.some(t=>t.hiddenHp&&t.ac===undefined));
    assert.doesNotMatch(raw,/NEVER_|MASKED_NAME|char-ragnar|char-lyra|spy-copy|hpBefore|defenderDefense|targetAC|targetDefense/);
    const report=await command(gm,{kind:'stats',session:id});
    assert.ok(report.stats,JSON.stringify(report));
    assert.equal(report.stats.total.attacks,1);
    assert.equal(report.stats.skills[0].damage,3);
    assert.equal(report.stats.skills[0].name,'Golpe');
    assert.equal(report.stats.heroes.find(h=>h.damage===3)?.hits,1);
    assert.ok((await command(player,{kind:'stats',session:id})).error);
    const aggregate=await command(gm,{kind:'campaignStats'});
    assert.equal(aggregate.history.length,1);
    assert.equal(aggregate.stats.total.attacks,1);
    assert.equal(aggregate.history[0].skills[0].damage,3);
    assert.equal(aggregate.history[0].skills[0].uses,1);
    const lucky=aggregate.history[0].heroes.find(h=>h.damage===3);
    assert.equal(lucky.d20Count,1);
    assert.ok(lucky.d20Sum>=1&&lucky.d20Sum<=20);
    assert.ok((await command(player,{kind:'campaignStats'})).error);
    await other.run("window.dispatchEvent(new Event('chronicles:records'))");
    await other.run("document.querySelectorAll('.record-book nav button')[1].click()");
    await until(()=>other.run("document.querySelectorAll('[data-record=stats]').length===2"),'two segments');
    await other.run("document.querySelector('[data-record=stats]').click()");
    await other.run("document.querySelector('[data-stats=campaign]').click()");
    await until(()=>other.run("document.querySelectorAll('.ct-plot').length===4"),'campaign charts');
    assert.equal(await other.run("document.querySelector('.ct-time select').options.length"),1);
    assert.equal(await other.run("document.querySelector('.sd-totals b').textContent"),'3');
    await other.run("document.querySelector('[data-stats=skills]').click()");
    await until(()=>other.run("!!document.querySelector('[data-stats=skill-trend]')"),'skills toggle');
    await other.run("document.querySelector('[data-stats=skill-trend]').click()");
    await until(()=>other.run("document.querySelectorAll('.ct-plot').length===3"),'skill charts');
    assert.deepEqual(await other.run("Array.from(document.querySelectorAll('.ct-plot b'),b=>b.textContent)"),['3','3','1']);
    await other.run("document.querySelector('[data-stats=trend]').click()");
    await other.run("document.querySelector('[data-stats=rolls]').click()");
    await until(()=>other.run("!!document.querySelector('[data-stats=luck]')"),'luck toggle');
    await other.run("document.querySelector('[data-stats=luck]').click()");
    await until(()=>other.run("document.querySelectorAll('.ct-plot').length===4"),'luck charts');
    assert.equal(await other.run("document.querySelector('.ct-plot b').textContent"),String(lucky.d20Sum));
    await other.run("document.querySelector('[data-stats=trend]').click()");
    console.log('PASS campaign totals, reconnect, plots, hero d20, skill damage and uses, master access');
    const otherRaw=await other.run("copyBlob("+JSON.stringify(secondStream)+").then(b=>b.text())");
    assert.equal(otherRaw.trim().split('\n').map(line=>JSON.parse(line)).filter(r=>r.kind==='duel.close').length,1);
    assert.doesNotMatch(otherRaw,/NEVER_|MASKED_NAME|spy-copy|hpBefore|targetAC/);
    const downloaded=path.join(temp,'received.jsonl');
    const done=new Promise(resolve=>player.w.webContents.session.once('will-download',(_,item)=>{
      item.setSavePath(downloaded);
      item.once('done',(_,state)=>resolve(state));
    }));
    await player.run("window.dispatchEvent(new Event('chronicles:records'))");
    await player.run("Array.from(document.querySelectorAll('.record-book nav button')).find(b=>b.innerText.includes('Minhas cópias')).click()");
    await after("!!document.querySelector('[data-record=download]')");
    await player.run("document.querySelector('[data-record=stats]').click()");
    await after("!!document.querySelector('.sd tbody')");
    assert.equal(await player.run("document.querySelector('.sd-totals b').textContent"),'3');
    assert.doesNotMatch(await player.run("document.querySelector('.sd').innerText"),/MASKED_NAME|NEVER_|731/);
    await player.run("document.querySelector('[data-stats=skills]').click()");
    await after("document.querySelector('.sd tbody')?.innerText.includes('Golpe')");
    assert.equal(await player.run("document.querySelector('.sd tbody td').textContent"),'3');
    await player.run("document.querySelector('[data-record=back]').click()");
    await after("!!document.querySelector('[data-record=download]')");
    await player.run("document.querySelector('[data-record=download]').click()");
    assert.equal(await Promise.race([done,wait(5000)]),'completed');
    assert.equal(fs.readFileSync(downloaded,'utf8'),raw);
    const master=await command(gm,{kind:'export'});
    const full=fs.readFileSync(master.path,'utf8');
    assert.doesNotMatch(full,/NEVER_|MASKED_NAME/);
    assert.ok(full.includes('"hp":731'));
    assert.ok(full.includes('"hpChange":-4'));
    await player.run('table.setInLobby(true)');
    await after("table.inLobby");
    assert.equal(await player.run(read),raw);
    await player.run("removeCopy("+JSON.stringify(stream)+")");
    assert.equal(await other.run("listCopies().then(l=>l.length)"),2);
    assert.equal(await player.run("listCopies().then(l=>l.length)"),0);
    console.log('PASS downloaded JSONL matches stored events for first player, second player retained independent copy');
    console.log('PASS player proposal, three approvals, hidden tokens and HP, no optional text, simultaneous damage, retained local download, isolated deletion');
    return;
  }
  if(process.argv.includes('--record')){
    const command=(client,cmd)=>client.run('table.recordingRequest('+JSON.stringify(cmd)+')');
    const start={kind:'start',options:{chat:true,scenes:true}};
    assert.ok((await command(player,start)).error);
    assert.ok((await command(player,{kind:'export'})).error);
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,notes:'NEVER_NOTES'})),maps:c.maps.map(m=>({...m,tokens:[...m.tokens,{...m.tokens[1],id:'hidden-test',name:'NEVER_HIDDEN',isHidden:true}]}))}))");
    await until(()=>player.run("table.myCharacter.notes==='NEVER_NOTES'"),'fixture');
    assert.deepEqual(await command(gm,start),{});
    await until(()=>player.run("!!document.querySelector('[data-record=accept]')"),'invitation');
    await gm.run("table.sendChatMessage('NEVER_BEFORE')");
    assert.equal((await command(gm,{kind:'list'})).reports.length,0);
    const declined=await player.run('table.recordingStatus.id');
    assert.deepEqual(await command(player,{kind:'stop',id:declined}),{});
    assert.equal((await command(gm,{kind:'list'})).reports.length,0);
    assert.deepEqual(await command(gm,start),{});
    await until(()=>player.run("!!table.recordingStatus && !!document.querySelector('[data-record=accept]')"),'second request');
    assert.ok((await command(player,{kind:'accept',id:declined})).error);
    const id=await player.run("table.recordingStatus.id");
    await player.run("document.querySelector('[data-record=accept]').click()");
    await until(()=>gm.run("table.recordingStatus.phase==='recording'"),'unanimous');
    assert.ok((await command(gm,{kind:'export'})).error);
    assert.equal(await player.run("table.sendChatMessage('/w Mestre NEVER_WHISPER')"),null);
    assert.equal(await player.run("table.sendChatMessage('PUBLIC_OK')"),null);
    assert.equal(await gm.run("table.sceneCommand({kind:'open',draft:{title:'SCENE_OK',text:'Noite',art:'abadia',options:[]}})"),true);
    await gm.run("table.applyDamage('t0',4,false,undefined,undefined,undefined,undefined,false,{eventId:'hit-recorded'})");
    await until(()=>player.run("table.myCharacter.hp===30"),'damage');
    const joiner=await open('player','new-seat');
    await until(()=>player.run("table.recordingStatus.phase==='waiting'"),'pause on join');
    await player.run("table.sendChatMessage('NEVER_PAUSED')");
    assert.deepEqual(await command(joiner,{kind:'accept',id}),{});
    await until(()=>gm.run("table.recordingStatus.phase==='recording'"),'resume');
    await player.run("table.sendChatMessage('RESUMED_OK')");
    assert.deepEqual(await command(player,{kind:'stop',id}),{});
    await until(()=>gm.run("!table.recordingStatus"),'withdrawal');
    await player.run("table.sendChatMessage('NEVER_AFTER')");
    const list=(await command(gm,{kind:'list'})).reports;
    assert.equal(list.length,1);
    assert.equal(list[0].complete,true);
    const exported=await command(gm,{kind:'export',session:id});
    assert.equal(exported.exported,list[0].events);
    const raw=fs.readFileSync(exported.path,'utf8');
    const rows=raw.trim().split('\n').map(line=>JSON.parse(line));
    assert.equal(rows[0].kind,'start');
    assert.equal(rows.at(-1).kind,'end');
    assert.ok(rows.every((r,i)=>r.seq===i+1&&r.session===id));
    assert.doesNotMatch(raw,/NEVER_|char-ragnar|char-lyra|hidden-test|Ragnar|Lyra|map-cripta|hit-recorded/);
    assert.match(raw,/PUBLIC_OK/);
    assert.match(raw,/SCENE_OK/);
    assert.match(raw,/RESUMED_OK/);
    const frame=rows.find(r=>r.kind==='snapshot').data;
    assert.equal(Object.keys(frame).filter(key=>key.includes('/token/')).length,3);
    assert.equal(Object.entries(frame).find(([key])=>key.startsWith('view/'))[1].tokens.length,2);
    assert.equal(rows.filter(r=>r.kind==='outcome'&&r.data.impact?.hpChange===-4).length,1);
    assert.equal(rows.filter(r=>r.kind==='snapshot').length,2);
    assert.ok((await command(player,{kind:'delete',session:id})).error);
    assert.deepEqual(await command(gm,{kind:'delete',session:id}),{});
    assert.equal((await command(gm,{kind:'list'})).reports.length,0);
    assert.ok(fs.existsSync(exported.path));
    console.log('PASS consent, late join, privacy, GM-only archive, independent JSONL, unique damage, deletion');
    return;
  }
  if(process.argv.includes('--npc-veil')){
    await gm.run(`table.updateCampaign(c=>{
      const npc={...c.npcs[0],id:'private-npc',name:'Oráculo',secretNotes:'mistério',revealedToPlayers:false,
        hideNameFromPlayers:true,hideAcFromPlayers:true,hideHpFromPlayers:true};
      const m=c.maps.find(m=>m.id===c.activeMapId);
      const t={...m.tokens[1],type:'npc',name:npc.name,referenceId:npc.id,id:'masked',hp:10,maxHp:10,defense:19};
      return {...c,npcs:[npc],maps:[{...m,tokens:[...m.tokens,t,{...t,id:'public',name:'Vigia',hideAcFromPlayers:false,hideHpFromPlayers:false,hideNameFromPlayers:false}]}]};
    })`);
    const flags="table.campaign.maps[0].tokens.slice(-2).map(t=>[t.hideNameFromPlayers,t.hideAcFromPlayers,t.hideHpFromPlayers])";
    await until(()=>player.run("table.campaign.maps[0].tokens.some(t=>t.id==='masked')"),'NPC visible');
    assert.deepEqual(await player.run(flags),[[true,true,true],[false,false,false]]);
    assert.equal(await player.run("table.campaign.npcs.length"),0);
    const inspect=async(client,id,label,hidden)=>{
      await client.run("window.dispatchEvent(new CustomEvent('chronicle:inspect-entity',{detail:{tokenId:'"+id+"'}}))");
      const dialog="document.querySelector('[data-inspect-modal]')";
      await until(()=>client.run(dialog+"?.getAttribute('aria-label')==="+JSON.stringify(label)),'inspect '+label);
      const content=await client.run(dialog+".innerText");
      assert.equal(content.includes('10 / 10'),!hidden,content);
      assert.equal(content.includes('19'),!hidden,content);
      assert.equal(content.includes('mistério'),false);
      if(hidden)assert.equal(content.includes('Oráculo'),false);
    };
    await inspect(gm,'masked','Oráculo',false);
    await inspect(player,'masked','???',true);
    await inspect(player,'public','Vigia',false);
    await player.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,mp:5})}))");
    await until(()=>gm.run("table.campaign.characters[0].mp===5"),'sheet updated');
    assert.deepEqual(await gm.run(flags+"[0]"),[undefined,undefined,undefined]);
    await gm.run("table.applyDamage('masked',10,false,undefined,undefined,undefined,undefined,false,{eventId:'npc-hit'})");
    await until(()=>player.run("table.campaign.combatLog.some(e=>e.eventId==='npc-hit')"),'NPC down');
    await gm.run("table.applyDamage('masked',7,true)");
    await until(()=>player.run("table.campaign.combatLog.some(e=>e.category==='revive')"),'NPC restored');
    assert.equal(await player.run("table.campaign.combatLog.some(e=>e.category==='system'&&e.actorTokenId==='masked'&&e.actorName==='???')"),true);
    assert.equal(await player.run("table.campaign.combatLog.some(e=>e.actorName==='Oráculo'||e.summary.includes('7 PV'))"),false);
    assert.equal(await gm.run("table.campaign.combatLog.some(e=>e.actorName==='Oráculo'&&e.summary.includes('7 PV'))"),true);
    await gm.run("table.updateCampaign(c=>({...c,npcs:c.npcs.map(n=>({...n,hideHpFromPlayers:false,hideNameFromPlayers:false}))}))");
    await until(()=>player.run(flags+"[0].join()==='false,true,false'"),'NPC visibility changed');
    assert.deepEqual(await player.run(flags+"[1]"),[false,false,false]);
    console.log('PASS private NPC flags inherited without overwriting overrides, recovery stays masked');
    return;
  }
  if(process.argv.includes('--hidden-history')){
    await gm.run(`table.updateCampaign(c=>{
      const m=c.maps.find(m=>m.id===c.activeMapId);
      const guard={...m.tokens[1],id:'guard',type:'monster',name:'Guarda',referenceId:'mon-esqueleto',hp:18,maxHp:18,hideHpFromPlayers:true};
      const secret={...guard,id:'spy',name:'Consorte',isHidden:true,hideHpFromPlayers:false};
      return {...c,maps:[{...m,tokens:[...m.tokens,guard,secret]},{...m,id:'other',tokens:[{...guard,hideHpFromPlayers:false}]}]};
    })`);
    await until(()=>player.run("table.campaign.maps.some(m=>m.id==='other')"),'mirrored');
    await gm.run("table.applyDamage('guard',4,false,undefined,undefined,undefined,undefined,false,{eventId:'hidden-hp'})");
    const receipt="table.campaign.combatLog.find(e=>e.eventId==='hidden-hp')";
    await until(()=>player.run("!!"+receipt),'receipt');
    assert.equal(await player.run(receipt+'.actualDamage'),undefined,'HP visibility follows the damaged map');
    assert.equal(await player.run("table.campaign.rollLog.some(r=>r.title.includes('Dano Aplicado em Guarda'))"),false,'masked system roll');
    await gm.run("table.applyDamage('spy',4,false,undefined,undefined,undefined,undefined,false,{eventId:'private-hit'})");
    const spy="table.campaign.combatLog.find(e=>e.eventId==='private-hit')";
    await until(()=>gm.run(spy+"?.vitality.hpApplied===-4"),'private receipt');
    await gm.run("table.runGmCommand({kind:'correct',entryId:"+spy+".id,revision:0,amount:1});void 0");
    await until(()=>gm.run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.find(t=>t.id==='spy').hp===17"),'GM correction');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='spy'?{...t,isHidden:false}:t)}))}))");
    await until(()=>player.run("table.campaign.maps.some(m=>m.tokens.some(t=>t.id==='spy'))"),'revealed');
    assert.equal(await player.run("table.campaign.combatLog.some(e=>e.eventId==='private-hit'||e.actorName==='Consorte')"),false);
    assert.equal(await gm.run("table.campaign.combatLog.filter(e=>e.eventId==='private-hit').length"),2);
    console.log('PASS hidden damage and correction stay private after reveal, duplicate IDs respect map');
    return;
  }
  if(process.argv.includes('--focus-gate')){
    const both=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    const balances="[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining]";
    const focus="[table.campaign.characters[0].concentratingSpell||null,table.campaign.combat.combatants[0].concentratingSpell||null]";
    const cast=kind=>player.run(`{const a=table.campaign.characters[0],choice={attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Névoa',damageFormula:'1d6',damageType:'Fogo',range:'18m',actionCost:'Padrão',costMp:2,requiresConcentration:true,diceSkin:'gold'};
      if('${kind}'==='portal')table.executeTeleportAbility({...choice,isTeleport:true},5,2);
      else if('${kind}'==='area')table.castAoEAbility({...choice,aoeShape:'sphere',aoeSizeMeters:3},6,2,0);
      else table.startCombatDuel({...choice,...('${kind}'==='heal'?{damageType:'Cura'}:'${kind}'==='condition'?{damageFormula:undefined,applyConditionId:'cond-caido'}:{saveSkillId:'reflexos',saveDcFormula:'12'})},table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1]);void 0}`);
    const kind=process.argv.find(a=>a.startsWith('--kind='))?.slice(7)||'portal';
    const switching=process.argv.includes('--switch');
    const initial=switching?['Voo','Voo']:[null,null];
    if(switching){
      await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,concentratingSpell:'Voo'}),combat:{...c.combat,combatants:c.combat.combatants.map((b,i)=>i?b:{...b,concentratingSpell:'Voo'})}}))");
      await both("table.campaign.characters[0].concentratingSpell==='Voo'",'previous focus');
      if(process.argv.includes('--altitude')){
        await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,activeConditionIds:['cond-voando'],activeTrackedEffects:[{abilityKey:'voo',abilityName:'Voo',isConcentration:true,conditionId:'cond-voando',targetTokenIds:['t0'],targetCharacterIds:[h.id],targetNames:[h.name]}]}),maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t0'?{...t,elevationMeters:6}:t)}))}))");
        await both("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].elevationMeters===6",'at altitude');
      }
    }
    await cast(kind);
    if(switching){
      await until(()=>player.run("!!table.spellReview"),'focus switch');
      await player.run("table.spellReview.finish(true)");
    }
    await both("!!table.counterspellPrompt",'reaction');
    for(const c of [gm,player]){
      assert.deepEqual(await c.run(balances),[4,0]);
      assert.deepEqual(await c.run(focus),initial,'unresolved spell must not start concentration');
    }
    if(process.argv.includes('--pass')){
      await gm.run("table.dismissCounterspellPrompt()");
      await both("table.campaign.characters[0].concentratingSpell==='Névoa'",'focus starts on pass');
      for(const c of [gm,player]){
        assert.deepEqual(await c.run(focus),['Névoa','Névoa']);
        assert.deepEqual(await c.run(balances),[4,0]);
      }
    }else{
      await gm.run("table.triggerCounterspellReaction('t1')");
      await both("table.counterspellPrompt?.resolved?.countered",'countered');
      for(const c of [gm,player]){
        assert.deepEqual(await c.run(focus),initial);
        assert.deepEqual(await c.run(balances),[4,0]);
      }
    }
    if(process.argv.includes('--altitude')){
      const air="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].elevationMeters";
      if(process.argv.includes('--pass')){
        await both("table.fallDamagePrompt?.diceCount===2 && "+air+"===0",'early replacement ends Voo');
      }else{
        await wait(250);
        await both("!table.fallDamagePrompt && table.campaign.characters[0].activeConditionIds.includes('cond-voando') && "+air+"===6",'Voo still at 6m');
      }
    }
    console.log('PASS counterspell focus gate',kind,process.argv.includes('--pass')?'passed':'countered');
    return;
  }
  if(process.argv.includes('--relic-aim')){
    const both=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    const ready="table.campaign.characters[0].inventory[0]";
    const balance="[table.campaign.combat.combatants[0].actionsRemaining,table.campaign.characters[0].mp,table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].x]";
    await gm.run(`{const base={name:'Portal',range:'18m',costMp:0,actionType:'Padrão',damageType:'Fogo',damageFormula:'1d6'};
      table.updateCampaign(c=>({...c,compendium:{...c.compendium,
        abilities:[...c.compendium.abilities,{...base,id:'portal',isTeleport:true},{...base,name:'Anel',id:'ring',aoeShape:'sphere',aoeSizeMeters:3}],
        items:[...c.compendium.items,{id:'wand',name:'Varinha',grantedAbilityId:'portal',maxCharges:1,rechargeType:'consumable'}]},
        characters:c.characters.map((h,i)=>i?{...h,customAbilities:[]}:{...h,inventory:[{id:'stock',itemId:'wand',quantity:1,chargesRemaining:1,equipped:false}]})}))}`);
    await both(ready+"?.id==='stock'",'wand ready');
    const aim=async id=>{
      await player.run("table.useChargedItemAbility(table.campaign.characters[0].id,'stock')");
      await until(()=>player.run("table.pendingAttackChoice?.sourceAbilityId==='"+id+"'"),'aim '+id);
      await player.run("window.aim=table.pendingAttackChoice;void 0");
    };
    await aim('portal');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inventory:h.inventory.map(it=>({...it,chargesRemaining:0}))})}))");
    await both(ready+".chargesRemaining===0",'charge spent');
    await player.run('table.executeTeleportAbility(aim,5,2)');
    await player.run("table.sendChatMessage('checked portal');void 0");
    await both("table.chatMessages.at(-1)?.text==='checked portal'",'portal response');
    for(const c of [gm,player])assert.deepEqual(await c.run(balance),[1,6,2],'empty wand cannot teleport');
    assert.match(await player.run("table.tacticalAlert?.message||''"),/cargas/i);
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(it=>it.id==='wand'?{...it,grantedAbilityId:'ring'}:it)},characters:c.characters.map((h,i)=>i?h:{...h,inventory:h.inventory.map(it=>({...it,chargesRemaining:1}))})}))");
    await both(ready+".chargesRemaining===1 && table.campaign.compendium.items.find(it=>it.id==='wand').grantedAbilityId==='ring'",'new grant');
    await aim('ring');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inventory:[]})}))");
    await both("!"+ready,'removed');
    await player.run("table.castAoEAbility(aim,4,2,0)");
    await until(()=>player.run("table.tacticalAlert?.message?.includes('mochila')"),'removed item rejected');
    for(const c of [gm,player])assert.deepEqual(await c.run(balance),[1,6,2]);
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.map(a=>a.id==='ring'?{...a,isTeleport:true,teleportAoeOrigin:'arrival'}:a)},characters:c.characters.map((h,i)=>i?h:{...h,inventory:[{id:'stock',itemId:'wand',quantity:1,chargesRemaining:1,equipped:false}]})}))");
    await both(ready+"?.chargesRemaining===1 && table.campaign.compendium.abilities.find(a=>a.id==='ring').isTeleport",'hybrid prepared');
    await aim('ring');
    await player.run('table.executeTeleportAbility(aim,5,2)');
    await both("!"+ready+" && table.campaign.combatLog.some(l=>l.summary.includes('conjurou Anel'))",'paid area after last charge');
    for(const c of [gm,player]){
      assert.deepEqual(await c.run(balance),[0,6,5]);
      assert.equal(await c.run("table.campaign.combatLog.filter(l=>l.summary.includes('conjurou Anel')).length"),1);
    }
    console.log('PASS hybrid teleport triggers one paid area even after the last item disappears');
    console.log('PASS empty wand cannot teleport, removed wand cannot cast area');
    return;
  }
  if(process.argv.includes('--ability-source')){
    const both=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    await gm.run(`{const shared={name:'Eco',range:'18m',attackFormula:'1d20+3',damageFormula:'1d6',costMp:1};
      table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:[...c.compendium.abilities,{...shared,id:'eco-book',actionType:'Bônus',maxUsesPerRest:1}]},
        characters:c.characters.map((h,i)=>i?{...h,customAbilities:[]}:{...h,customAbilities:[{...shared,id:'eco-local',actionType:'Padrão',costResourceId:'hp'}]})}))}`);
    await both("table.campaign.characters[0].customAbilities[0]?.id==='eco-local'",'homonyms');
    const choose=id=>player.run("table.rollCharacterAction({characterId:table.campaign.characters[0].id,title:'Eco',sourceAbilityId:'"+id+"',range:'18m',attackFormula:'1d20+3',damageFormula:'1d6',damageType:'Fogo',costMp:1})");
    const details='[table.pendingAttackChoice.sourceAbilityId,table.pendingAttackChoice.actionCost,table.pendingAttackChoice.costResourceId]';
    await choose('eco-book');
    await until(()=>player.run("!!table.pendingAttackChoice"),'compendium targeting');
    assert.deepEqual(await player.run(details),['eco-book','Bônus','mp']);
    await choose('eco-local');
    await until(()=>player.run("table.pendingAttackChoice?.sourceAbilityId==='eco-local'"),'switch by id');
    assert.deepEqual(await player.run(details),['eco-local','Padrão','hp']);
    await choose('eco-book');
    await until(()=>player.run("table.pendingAttackChoice?.sourceAbilityId==='eco-book'"),'back to compendium');
    await player.run("table.startCombatDuel(table.pendingAttackChoice,table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1])");
    await both("table.activeDuel?.phase==='ready-attack'",'ready');
    await player.run("table.rollDuelAttack()");
    await both("table.campaign.characters[0].abilityUsesRemaining?.['eco-book']===0",'charged one use');
    for(const c of [gm,player])assert.deepEqual(await c.run("[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining,table.campaign.combat.combatants[0].bonusActionAvailable]"),[5,1,false]);
    await gm.run('table.dismissDuel()');
    await both('!table.activeDuel','closed');
    await choose('eco-local');
    await until(()=>player.run("table.pendingAttackChoice?.sourceAbilityId==='eco-local'"),'personal still available');
    await player.run("table.startCombatDuel(table.pendingAttackChoice,table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1])");
    await both("table.activeDuel?.phase==='ready-attack' && table.activeDuel.cost?.personalAbilityId==='eco-local'",'personal ready');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,customAbilities:[]}))}))");
    await both("!table.campaign.characters[0].customAbilities.length",'deleted');
    await player.run("table.rollDuelAttack()");
    await until(()=>player.run("table.tacticalAlert?.message?.includes('removida')"),'removed technique blocked');
    for(const c of [gm,player])assert.deepEqual(await c.run("[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining,table.activeDuel.phase]"),[5,1,'ready-attack']);
    console.log('PASS removed skill blocked before spending');
    console.log('PASS same name, separate costs, action, selection and rest limit');
    return;
  }
  if(process.argv.includes('--charge-race')){
    const both=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:[...c.compendium.items,{id:'flask',type:'Item Mágico',name:'Elixir',maxCharges:1,rechargeType:'consumable',grantedAbilityId:'bolt',description:'',valueGold:1,weight:1}],abilities:[...c.compendium.abilities,{id:'bolt',name:'Disparo',costMp:0,actionType:'Padrão',range:'18m',attackFormula:'1d20+3',damageFormula:'1d6'}]},characters:c.characters.map((h,i)=>i?{...h,customAbilities:[]}:{...h,inventory:[{id:'pool',quantity:3,itemId:'flask',equipped:false,chargesRemaining:1}]})}))");
    const qty='table.campaign.characters[0].inventory[0]?.quantity';
    await both(qty+'===3','stack ready');
    const attack="{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Disparo',attackFormula:'1d20+3',damageFormula:'1d6',damageType:'Fogo',range:'18m',actionCost:'Padrão',chargedInventoryEntryId:'pool',sourceAbilityId:'bolt',costMp:0,diceSkin:'gold'},m.tokens[1])}";
    await player.run(attack);
    await both("table.activeDuel?.phase==='ready-attack'",'ready');
    await gm.run('table.dismissDuel()');
    await both('!table.activeDuel && '+qty+'===3','free cancellation');
    await player.run(attack);
    await both("table.activeDuel?.phase==='ready-attack'",'second attack');
    await gm.run("window.holdPatch=true;window.flushPatch=null;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inventory:h.inventory.map(inv=>({...inv,quantity:inv.quantity+1}))})}))");
    await until(()=>gm.run('!!window.flushPatch'),'held stack');
    await player.run('table.rollDuelAttack()');
    await both(qty+'===2','spent one');
    await gm.run("window.flushPatch();table.sendChatMessage('stack edit');void 0");
    await both("table.chatMessages.at(-1)?.text==='stack edit'",'packet arrived');
    for(const c of [gm,player])assert.equal(await c.run(qty),3);
    console.log('PASS charged item cancellation, use and simultaneous stack edit');
    return;
  }
  if(process.argv.includes('--mana-race')){
    const both=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    const attack="{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Teste de magia',attackFormula:'1d20+3',damageFormula:'1d6',damageType:'Fogo',range:'18m',actionCost:'Padrão',costMp:2,diceSkin:'gold'},m.tokens[1])}";
    const balance="[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining]";
    await player.run(attack);
    await both("table.activeDuel?.phase==='ready-attack'",'ready');
    await gm.run("table.dismissDuel()");
    await both("!table.activeDuel",'cancelled');
    for(const c of [gm,player])assert.deepEqual(await c.run(balance),[6,1]);
    await player.run(attack);
    await both("table.activeDuel?.phase==='ready-attack'",'second attack');
    await gm.run("window.holdPatch=true;window.flushPatch=null;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,mp:h.mp-1})}))");
    await until(()=>gm.run('!!window.flushPatch'),'held MP');
    await player.run('table.rollDuelAttack()');
    await both("!!table.counterspellPrompt&&table.campaign.characters[0].mp===4",'paid once');
    await gm.run("window.flushPatch();table.sendChatMessage('Mana edit');void 0");
    await both("table.chatMessages.at(-1)?.text==='Mana edit'",'packet arrived');
    await gm.run("table.dismissCounterspellPrompt()");
    await both("table.activeDuel?.phase==='attack-result'",'reaction passed');
    for(const c of [gm,player])assert.deepEqual(await c.run(balance),[3,0],'MP edit must not refund the spell');
    await gm.run("table.dismissDuel()");
    await both('!table.activeDuel','closed');
    await gm.run("table.updateCampaign(c=>({...c,npcs:[...c.npcs,{id:'mage',name:'Nuvem',mp:6,maxMp:8,revealedToPlayers:true,combatEnabled:true}]}))");
    const npc="table.campaign.npcs.find(n=>n.id==='mage')";
    await both(npc+"?.mp===6",'npc');
    await gm.run("window.holdPatch=true;window.flushPatch=null;table.updateCampaign(c=>({...c,npcs:c.npcs.map(n=>n.id==='mage'?{...n,mp:n.mp+1}:n)}))");
    await until(()=>gm.run('!!window.flushPatch'),'held NPC MP');
    assert.equal(await gm.run("table.spendNpcMana('mage',3)"),true);
    await both(npc+".mp===3",'npc cost');
    await gm.run("window.flushPatch();table.sendChatMessage('NPC edit');void 0");
    await both("table.chatMessages.at(-1)?.text==='NPC edit'",'NPC patch');
    for(const c of [gm,player])assert.equal(await c.run(npc+".mp"),4,'NPC spell plus GM recharge');
    console.log('PASS NPC debit and concurrent recharge');
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,customResources:[{id:'ki',name:'Ki',shortName:'Ki',baseMax:6,perLevel:0,resetOn:'short',color:'#fff'}]},combat:{...c.combat,combatants:c.combat.combatants.map(b=>({...b,actionAvailable:true,actionsRemaining:1}))}}))");
    await both("table.campaign.compendium.customResources?.[0]?.id==='ki'&&table.campaign.combat.combatants[0].actionAvailable",'Ki available');
    await player.run(attack.replace("costMp:2","costMp:2,costResourceId:'ki'"));
    await both("table.activeDuel?.phase==='ready-attack'",'Ki duel');
    await gm.run("window.holdPatch=true;window.flushPatch=null;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,customResourceValues:{ki:{current:5}}})}))");
    await until(()=>gm.run('!!window.flushPatch'),'held Ki');
    await player.run("table.rollDuelAttack()");
    const ki="table.campaign.characters[0].customResourceValues?.ki?.current";
    await both(ki+"===4",'Ki spent');
    await gm.run("window.flushPatch();table.sendChatMessage('Ki edit');void 0");
    await both("table.chatMessages.at(-1)?.text==='Ki edit'",'Ki packet');
    for(const c of [gm,player]){
      assert.equal(await c.run(ki),3,'concurrent Ki debit');
      assert.deepEqual(await c.run(balance),[3,0]);
    }
    console.log('PASS implicit custom resource balance, independent mana and one action');
    console.log('PASS cancellation free and delayed GM debit preserved alongside spell and action');
    return;
  }
  if(process.argv.includes('--peek-sheet')){
    const both=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    const source=await gm.run('table.campaign.activeMapId');
    const hold=async name=>{
      await player.run("window.holdPatch=true;window.flushPatch=null;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,name:'"+name+"'})}))");
      await until(()=>player.run('!!window.flushPatch'),'held sheet');
    };
    const flush=async name=>{
      await player.run("window.flushPatch();table.sendChatMessage('done "+name+"');void 0");
      await until(()=>gm.run("table.chatMessages.at(-1)?.text==='done "+name+"'"),'packet arrived');
      await both("table.campaign.characters[0].name==='"+name+"'",'edited name '+name);
    };
    await gm.run(`table.updateCampaign(c=>({...c,maps:[...c.maps,{...c.maps.find(m=>m.id===c.activeMapId),id:'tower',name:'Torre',tokens:[]}],
      combat:{...c.combat,currentTurnIndex:1,round:3,combatants:c.combat.combatants.map(a=>({...a,actionAvailable:false,actionsRemaining:0}))}}))`);
    await both("table.campaign.combat.round===3&&table.campaign.maps.some(m=>m.id==='tower')",'ready');
    await hold('Sol');
    await gm.run("table.updateCampaign(c=>({...c,activeMapId:'tower',settings:{...c.settings,mapViewMode:'gm-peek',playerVisibleMapId:c.activeMapId}}))");
    await both("table.campaign.activeMapId==='tower'&&!table.campaign.combat.active",'peek');
    await flush('Sol');
    assert.equal(await player.run('table.viewedMapId'),source);
    assert.equal(await gm.run("table.campaign.activeMapId"),'tower');
    const paused="table.campaign.pausedMapCombats["+JSON.stringify(source)+"].combatants[0]";
    const hp=await gm.run(paused+".hp");
    await gm.run("window.holdPatch=true;window.flushPatch=null;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,name:'Nuvem'}:h)}))");
    await until(()=>gm.run("!!window.flushPatch"),'held GM edit');
    await player.run("table.applyDamage('t0',2,false,undefined,'Fogo',undefined,undefined,false,{eventId:'delayed-fire',mapId:table.viewedMapId})");
    await until(()=>gm.run(paused+".hp==="+(hp-2)),'damage in paused encounter');
    await gm.run('window.flushPatch()');
    await both("table.campaign.characters[1].name==='Nuvem'",'GM sheet after damage');
    assert.equal(await gm.run(paused+'.hp'),hp-2,'GM edit reverted damage in paused initiative');
    await hold('Lua');
    await gm.run("table.updateCampaign(c=>({...c,activeMapId:c.settings.playerVisibleMapId}))");
    await both('table.campaign.combat.round===3','back to encounter');
    await flush('Lua');
    await both("table.campaign.combat.combatants[0].hp==="+(hp-2)+"&&table.campaign.characters[0].hp==="+(hp-2)+"&&table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.find(t=>t.id==='t0').hp==="+(hp-2),'same HP in sheet, token and initiative');
    await hold('Aurora');
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,mapViewMode:'token-map',flankingMode:'plus2',gridSquareMeters:2}}))");
    await both("table.campaign.settings.mapViewMode==='token-map'&&table.campaign.settings.flankingMode==='plus2'",'mode changed');
    await flush('Aurora');
    for(const c of [gm,player]){
      assert.equal(await c.run('table.campaign.settings.mapViewMode'),'token-map');
      assert.equal(await c.run('table.campaign.settings.flankingMode'),'plus2');
      assert.equal(await c.run('table.campaign.settings.gridSquareMeters'),2);
      assert.equal(await c.run('table.campaign.activeMapId'),source);
      assert.deepEqual(await c.run('(()=>{const b=table.campaign.combat;return [b.round,b.currentTurnIndex,b.combatants[1].actionsRemaining]})()'),[3,1,0]);
    }
    await hold('Noite');
    await gm.run("table.runGmCommand({kind:'clock',mapId:table.campaign.activeMapId,title:'Alarme',steps:4})");
    await both("table.campaign.storyClocks?.some(c=>c.title==='Alarme')",'clock');
    await flush('Noite');
    console.log('PASS paused damage in sheet, token and initiative, edit survives unrelated clock');
    console.log('PASS sheet during GM peek and return, map visibility, original round and spent action');
    return;
  }
  if(process.argv.includes('--late-map')){
    const tokens="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens";
    const waitBoth=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    async function hold(client,name){
      await client.run("window.flushPatch=null;window.holdPatch=true;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,name:'"+name+"'})}))");
      await until(()=>client.run('!!window.flushPatch'),'held edit');
    }
    await hold(player,'Rosa');
    await gm.run("table.moveTokensLive(table.campaign.activeMapId,[{id:'t0',x:6,y:4}],true)");
    await waitBoth(tokens+".find(t=>t.id==='t0').x===6",'GM moved');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:m.tokens.filter(t=>t.id!=='t1')})}))");
    await waitBoth(tokens+".length===1",'removed');
    await wait(1650);
    await player.run('window.flushPatch()');
    await waitBoth("table.campaign.characters[0].name==='Rosa'",'sheet arrived');
    for(const c of [gm,player]){
      assert.deepEqual(await c.run(tokens+".map(t=>[t.id,t.x,t.y])"),[['t0',6,4]]);
      assert.deepEqual(await c.run("table.campaign.combat.combatants.map(a=>a.id)"),['cb0']);
    }
    await hold(gm,'Rosa Azul');
    await player.run("table.moveTokensLive(table.campaign.activeMapId,[{id:'t0',x:5,y:5}],true)");
    await waitBoth(tokens+"[0].x===5",'player moved');
    await wait(1650);
    await gm.run('window.flushPatch()');
    await waitBoth("table.campaign.characters[0].name==='Rosa Azul'",'GM sheet arrived');
    for(const c of [gm,player])assert.deepEqual(await c.run(tokens+".map(t=>[t.id,t.x,t.y])"),[['t0',5,5]]);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[...m.tokens,{...m.tokens[0],type:'monster',referenceId:undefined,id:'secret',isHidden:true,x:2}]})}))");
    await until(()=>gm.run(tokens+".some(t=>t.id==='secret')"),'hidden miniature');
    await gm.run("table.moveTokensLive(table.campaign.activeMapId,[{id:'t0',x:6,y:4},{id:'secret',x:7,y:4}],true)");
    await until(()=>player.run("window.seenMoves.filter(id=>id==='t0').length>=2"),'public move');
    assert.equal(await player.run("window.seenMoves.includes('secret')"),false,'hidden coordinates in player move stream');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id!=='secret'?t:{...t,visibleToCharacterIds:[c.characters[0].id]})}))}))");
    await until(()=>player.run(tokens+".some(t=>t.id==='secret')"),'private discovery');
    await gm.run("table.moveTokensLive(table.campaign.activeMapId,[{id:'secret',x:8,y:4}],true)");
    await until(()=>player.run(tokens+".some(t=>t.id==='secret'&&t.x===8)"),'permitted move');
    console.log('PASS hidden moves filtered until discovery');
    console.log('PASS delayed player and GM sheet, removed miniature, initiative and live coordinates after 1.5 seconds');
    return;
  }
  if(process.argv.includes('--late-sheet')){
    const snapshot="(()=>{const c=table.campaign.combat,a=c.combatants[0];return [c.active,c.round,c.currentTurnIndex,a?.actionAvailable,a?.actionsRemaining,a?.reactionAvailable]})()";
    for(const [editor,actor,name] of [[player,gm,'Lua A'],[gm,player,'Lua B']]){
      if(editor===gm){
        await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:0,combatants:c.combat.combatants.map(a=>({...a,actionAvailable:true,actionsRemaining:1,reactionAvailable:true}))}}))");
        await until(()=>player.run("table.campaign.combat.currentTurnIndex===0&&table.campaign.combat.combatants[0].actionAvailable"),'reset');
      }
      await editor.run("window.flushPatch=null;window.holdPatch=true;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,name:'"+name+"'})}))");
      await until(()=>editor.run('!!window.flushPatch'),'held sheet');
      await actor.run("table.updateCampaign(c=>({...c,combat:{...c.combat,combatants:c.combat.combatants.map((a,i)=>i?a:{...a,actionAvailable:false,actionsRemaining:0,reactionAvailable:false})}}))");
      await until(()=>editor.run("!table.campaign.combat.combatants[0].actionAvailable"),'spent');
      await actor.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:1}}),1)");
      await until(()=>editor.run('table.campaign.combat.currentTurnIndex===1'),'next');
      await editor.run("window.flushPatch()");
      for(const client of [gm,player]){
        await until(()=>client.run("table.campaign.characters[0].name==='"+name+"'"),'name');
        assert.deepEqual(await client.run(snapshot),[true,1,1,false,0,false],name+' changed turn or refunded resources');
      }
    }
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:0}}))");
    await until(()=>player.run("table.campaign.combat.currentTurnIndex===0"),'player turn');
    await player.run("window.holdPatch=true;window.flushPatch=null;table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:1}}),1)");
    await until(()=>player.run('!!window.flushPatch'),'held turn');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[...m.tokens,{...m.tokens[0],id:'reinforcement',type:'monster',referenceId:undefined,x:7}]}),combat:{...c.combat,combatants:[c.combat.combatants[0],{...c.combat.combatants[0],id:'new',tokenId:'reinforcement',referenceId:undefined,type:'monster'},c.combat.combatants[1]]}}))");
    await until(()=>player.run("table.campaign.combat.combatants.length===3"),'reinforcement');
    assert.deepEqual(await player.run("table.campaign.combat.combatants.map(c=>c.id)"),['cb0','new','cb1']);
    await player.run('window.flushPatch()');
    await player.run("table.sendChatMessage('turn synchronized')");
    await until(()=>gm.run("table.chatMessages.at(-1)?.text==='turn synchronized'"),'sync');
    for(const client of [gm,player])assert.equal(await client.run("table.campaign.combat.currentTurnIndex"),0,'stale turn skipped reinforcement');
    await player.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:1}}),1)");
    await until(()=>gm.run("table.campaign.combat.combatants[table.campaign.combat.currentTurnIndex].id==='new'"),'fresh step after reinforcement');
    console.log('PASS new initiative rank, stale advance cancelled and fresh turn accepted');
    console.log('PASS late sheet from player and GM keeps turn, action and reaction');
    return;
  }
  if(process.argv.includes('--directory')){
    const otherPort=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
    const target='http://127.0.0.1:'+otherPort;
    const other=spawn(process.execPath,[path.resolve('dist-server/server.cjs')],{windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1',PORT:String(otherPort),DISCOVERY_UDP_PORT:'0',CHRONICLES_DATA_DIR:path.join(temp,'second')}});
    const directory=async(base,external=false)=>(await (await fetch(base+'/api/discover-rooms',{headers:external?{'cf-ray':'fixture'}:{}})).json()).rooms;
    const current=()=>player.run("table.campaign.id");
    const first=await current();
    const join=(base,session)=>'table.enterTableAsPlayer('+JSON.stringify({targetServerUrl:base,listedSession:session,playerName:'Lua',playerColor:'#adbcde'})+')';
    try{
      await until(()=>fetch(target+'/api/network-info').then(r=>r.ok).catch(()=>false),'second table started');
      assert.deepEqual(await directory(target),[]);
      assert.deepEqual(await directory(target,true),[]);
      await player.run(join(target));
      assert.equal(await current(),first);
      assert.ok(await player.run('table.isConnected&&!table.inLobby&&!!table.myCharacter'));
      const [online]=await directory(url,true);
      const [local]=await directory(url);
      assert.equal(online.online,true);
      assert.equal(online.roomCode,'');
      assert.equal(online.session,local.session);
      assert.equal(local.url,url);
      assert.ok(local.session);
      await gm.run(join(url,local.session));
      assert.ok(await gm.run("table.role==='gm'&&table.hasGmPrivilege&&!table.inLobby"),'host cannot switch to own session');
      const host=await open('gm','new-gm','',target);
      await until(async()=>!!(await directory(target))[0],'second table open');
      const [old]=await directory(target);
      await host.run("table.setInLobby(true)");
      await until(async()=>!(await directory(target)).length,'closed room hidden');
      await host.run("table.setInLobby(false)");
      await until(async()=>!!(await directory(target))[0],'reopened');
      const [fresh]=await directory(target);
      assert.notEqual(old.session,fresh.session);
      await player.run(join(target,old.session));
      assert.equal(await current(),first);
      assert.ok(await player.run('table.isConnected&&!table.inLobby&&!!table.myCharacter&&!table.serverUrl'));
      await player.run('window.showNetwork(true)');
      const invite='document.querySelector(\"button[title^=Convidar]\")';
      const address='document.querySelector(\"input[placeholder*=RUNA]\")';
      const accept='document.querySelector(\"[data-prompt-dialog] button[type=submit]\")';
      await until(()=>player.run('!!'+invite),'invite button');
      await player.run(invite+'.click()');
      await until(()=>player.run('!!'+address),'manual input');
      await player.run(`{const input=${address};Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(fresh.roomCode)});input.dispatchEvent(new Event('input',{bubbles:true}))}`);
      await player.run(address+'.nextElementSibling.click()');
      await until(()=>player.run(accept+'?.textContent==="Trocar de mesa"'),'confirm switch');
      await player.run(accept+'.click()');
      await until(()=>player.run('table.isConnected&&!table.inLobby&&table.serverUrl==='+JSON.stringify(target)),'switch to second server');
      await until(()=>host.run("table.connectedPlayers.some(p=>p.playerId==='player'&&p.role==='player'&&!p.inLobby)"),'player on new host');
      await until(()=>gm.run("!table.connectedPlayers.some(p=>p.playerId==='player'&&!p.inLobby)"),'player left first host');
      await gm.run(join(target,fresh.session));
      await until(()=>gm.run("table.isConnected&&!table.inLobby&&table.role==='player'&&!table.hasGmPrivilege"),'old host switched as player');
      await until(async()=>!(await directory(url)).length,'first room closed after host switched');
      console.log('PASS closed and online listings, stale session rejected, role and presence on two real hosts');
    }finally{
      if(other.exitCode===null){const done=new Promise(r=>other.once('exit',r));other.kill();await done;}
    }
    return;
  }
  if(process.argv.includes('--admission')){
    await player.run('table.setInLobby(true)');
    const join=address=>'table.enterTableAsPlayer({targetServerUrl:'+JSON.stringify(address)+',playerName:"Lua",playerColor:"#abcdef"})';
    const proxy=require('node:http').createServer(async(req,res)=>{
      res.setHeader('Access-Control-Allow-Origin','*');
      if(!req.url.startsWith('/api/')){res.writeHead(503);res.end();return;}
      const response=await fetch(url+req.url);
      res.end(await response.text());
    });
    await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
    try{
      await player.run(join('http://127.0.0.1:'+proxy.address().port));
      await until(()=>player.run('!table.inLobby&&!table.isConnected'),'HTTP accepted, socket unavailable');
      await wait(300);
      assert.ok(await player.run('!!table.recovery && table.recovery.phase!=="back"'),'commands paused before first socket identification');
      assert.equal(await player.run("document.querySelector('dialog.v-rejoin[open] button')?.textContent"),'Cancelar entrada');
      await player.run("document.querySelector('dialog.v-rejoin button').click()");
      await until(()=>player.run('table.inLobby&&table.isConnected&&!table.recovery'),'cancel during handshake');
    }finally{proxy.closeAllConnections();proxy.close();}
    // Simulate a stale invitation while the same server already hosts another session.
    await player.run(`window.nativeFetch=window.fetch;
      window.fetch=async (...args)=>{
        const r=await window.nativeFetch(...args);
        if(!String(args[0]).includes('/api/room-status'))return r;
        return Response.json({...await r.json(),session:"session-before-restart"});
      };void 0`);
    await player.run(join(url));
    await wait(400);
    await until(()=>player.run('table.inLobby&&!table.serverUrl&&!table.recovery&&table.isConnected'),'expired invitation rejected');
    assert.ok(await gm.run("!table.connectedPlayers.some(p=>p.playerId==='player'&&!p.inLobby)"));
    // Let the preview pass and expire just the real-time handshake.
    await player.run(`window.staleFetch=window.fetch;
      window.fetch=(url,options)=>window.staleFetch(String(url).replace('&session=session-before-restart',''),options);void 0`);
    await player.run(join(url));
    await wait(400);
    await until(()=>player.run('table.inLobby&&!table.serverUrl&&!table.recovery&&table.isConnected'),'expired socket rejected');
    assert.ok(await gm.run("!table.connectedPlayers.some(p=>p.playerId==='player'&&!p.inLobby)"));
    await player.run("window.fetch=window.nativeFetch;void 0");
    await player.run(join(url));
    await until(()=>player.run('!table.inLobby&&table.isConnected&&!table.recovery&&!!table.myCharacter'),'valid invitation after previous socket failed');
    const current="table.connectedPlayers.find(p=>p.playerId==='player'&&!p.inLobby)?.socketId";
    await until(()=>gm.run(current),'guest present');
    const before=await gm.run(current);
    await player.run('window.lastConnection.close()');
    await until(()=>player.run('!table.isConnected && !!table.recovery'),'connection lost');
    await until(()=>player.run('table.isConnected && table.recovery?.phase==="back" && !!table.myCharacter'),'guest reconnected to original session');
    await until(async()=>{const after=await gm.run(current);return after&&after!==before;},'new connection on GM');
    console.log('PASS first socket failure paused, cancelled, stale session denied, same player joined and reconnected');
    return;
  }
  if(process.argv.includes('--join-return')){
    const pending=[];
    const stale=require('node:http').createServer((req,res)=>{
      res.setHeader('Access-Control-Allow-Origin','*');
      pending.push({req,res});
    });
    await new Promise(resolve=>stale.listen(0,'127.0.0.1',resolve));
    const old='http://127.0.0.1:'+stale.address().port;
    try {
      player.w.destroy();
      const guest=await open('player','player',old);
      await until(()=>guest.run('Boolean(window.table && !table.loading)'),'start without previous GM');
      assert.equal(pending.length,0);
      const join=address=>'table.enterTableAsPlayer({targetServerUrl:'+JSON.stringify(address)+',playerName:"Lua",playerColor:"#abcdef"})';
      await guest.run('window.late='+join(old)+';void 0');
      await until(()=>pending.length>0,'first room waiting');
      await guest.run(join(url));
      await until(()=>guest.run('table.isConnected && !table.inLobby && !!table.myCharacter && table.serverUrl===location.origin'),'direct return');
      await until(()=>pending[0].res.destroyed,'old invitation cancelled');
      await guest.run('window.late');
      assert.equal(await guest.run('table.myCharacter.id'),await gm.run('table.campaign.characters[0].id'));
      await guest.run('table.setInLobby(true)');
      await until(()=>guest.run('table.inLobby && !table.serverUrl && table.isConnected'),'back to local menu');
      await guest.run('window.cancel=new AbortController();window.waiting='+join(old).replace('})',',signal:window.cancel.signal})')+';void 0');
      await until(()=>pending.length===2,'second status request');
      const status=await fetch(url+pending[1].req.url);
      pending[1].res.end(await status.text());
      await until(()=>pending.length===3,'campaign snapshot waiting');
      assert.match(pending[2].req.url,/^\/api\/campaign\?/);
      await guest.run('window.cancel.abort();window.waiting');
      await until(()=>pending[2].res.destroyed,'snapshot cancelled');
      assert.ok(await guest.run('table.inLobby && !table.serverUrl'));
      await guest.run(join(url));
      await until(()=>guest.run('table.isConnected && !table.inLobby && !!table.myCharacter'),'second return');
      assert.equal(await guest.run('table.myCharacter.id'),await gm.run('table.campaign.characters[0].id'));
      console.log('PASS stale address ignored, slow join cancelled, same hero on both returns');
    } finally {stale.closeAllConnections();stale.close();}
    return;
  }
  if(process.argv.includes('--end-condition')){
    const after=process.argv.includes('--after-verdict');
    const check=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    const blind="table.campaign.characters[0].activeConditionIds.includes('cond-cego')";
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inspirationPoints:0,hasInspiration:false,activeConditionIds:['cond-cego','cond-caido']}),combat:{...c.combat,combatants:c.combat.combatants.map((b,i)=>i?b:{...b,effects:[{id:'old',sourceEventId:'spell-a',conditionId:'cond-cego',label:'Cego',remainingRounds:2}]})}}))");
    await check(blind,'condition applied');
    const start="table.startTacticalSavePrompt({kind:'condition-save',title:'Resistir Cego',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:15,removeConditionOnPassId:'cond-cego',tokens:table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.filter(t=>t.id==='t0')})";
    await gm.run(start);
    await check("table.activeSavePrompt?.title==='Resistir Cego'",'condition prompt');
    const id=await gm.run("table.activeSavePrompt.id");
    await player.run("table.rollSavePromptTarget('t0')");
    await until(()=>player.run("!!table.pendingManualRoll"),'die open');
    if(process.argv.includes('--replace-effect')){
      await gm.run(start.replace('cond-cego','cond-caido').replace('Resistir Cego','Resistir Caído'));
      await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,combatants:c.combat.combatants.map((b,i)=>i?b:{...b,effects:[{id:'new',sourceEventId:'spell-b',conditionId:'cond-cego',label:'Cego',remainingRounds:4}]})}}))");
      await check("!table.pendingManualRoll && table.activeSavePrompt?.title==='Resistir Caído'",'next save when spell replaced');
      await gm.run("Math.random=()=>0.99;table.rollAllPendingSaveTargets();void 0");
      await check(blind+" && !table.campaign.characters[0].activeConditionIds.includes('cond-caido') && table.campaign.combat.combatants[0].effects[0].sourceEventId==='spell-b'",'new blindness preserved');
      console.log('PASS replacing a timed condition preserves the new spell and releases the next test');
      return;
    }
    await player.run("window.dropSave=true;window.afterVerdict="+after+";Math.random=()=>0.99;table.executeManualRoll('normal');void 0");
    await until(()=>player.run("window.lostSave"),'interrupted die');
    player.w.destroy();
    await wait(300);
    if(!after){
      assert.equal(await gm.run("table.activeSavePrompt.targets[0].status"),'pending');
      assert.equal(await gm.run(blind),true,'condition lost before verdict');
      await gm.run("Math.random=()=>0;table.rollAllPendingSaveTargets();void 0");
    }
    await until(()=>gm.run("table.activeSavePrompt?.targets[0]?.applied"),'verdict');
    player=await open('player');
    await check('table.activeSavePrompt?.targets[0]?.applied','restored');
    for(const c of [player,gm]){
      assert.equal(await c.run(blind),!after);
      assert.equal(await c.run("table.campaign.combat.combatants[0].effects.some(e=>e.id==='old')"),!after);
      assert.equal(await c.run("table.campaign.combatLog.find(r=>r.id==="+JSON.stringify('save-log-'+id)+").conditionVerdict"),after?'ended':'kept');
      assert.equal(await c.run("table.campaign.rollLog.filter(e=>e.title?.startsWith('Resistir Cego —')).length"),after?1:0);
    }
    console.log('PASS condition save connection lost',after?'after die':'before die','correct timer, history and character');
    return;
  }
  if(process.argv.includes('--drop-save')){
    const after=process.argv.includes('--after-verdict');
    const hp=await gm.run('table.campaign.characters[0].hp');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,inspirationPoints:0,hasInspiration:false} ))}))");
    await gm.run("table.startTacticalSavePrompt({kind:'aoe',title:'Tempestade',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:15,damageType:'Fogo',damageFormula:'6',halfOnSuccess:true,applyConditionId:'cond-caido',tokens:table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.slice(0,1)})");
    await until(()=>player.run("table.activeSavePrompt?.title==='Tempestade'"),'area ready');
    const id=await player.run('table.activeSavePrompt.id');
    await player.run("table.rollSavePromptTarget('t0')");
    await until(()=>player.run("!!table.pendingManualRoll"),'open');
    await player.run("window.dropSave=true;window.afterVerdict="+after+";Math.random=()=>0;table.executeManualRoll('normal');void 0");
    await until(()=>player.run("window.lostSave"),'socket closed');
    player.w.destroy();
    await wait(300);
    if(!after){
      assert.equal(await gm.run("table.activeSavePrompt.targets[0].status"),'pending');
      assert.equal(await gm.run("table.campaign.characters[0].hp"),hp,'damage before verdict');
      assert.equal(await gm.run("table.campaign.characters[0].activeConditionIds.includes('cond-caido')"),false);
      await gm.run("Math.random=()=>0.99;table.rollAllPendingSaveTargets();void 0");
    }
    await until(()=>gm.run("table.activeSavePrompt?.targets[0].applied"),'settled');
    player=await open('player');
    await until(()=>player.run("table.activeSavePrompt?.targets[0].applied"),'restored');
    for(const c of [player,gm]){
      const amount=after?6:3;
      assert.deepEqual(await c.run("[table.activeSavePrompt.targets[0].status,table.campaign.characters[0].hp,table.campaign.characters[0].activeConditionIds.includes('cond-caido')]"),[after?'failed':'passed',hp-amount,after]);
      assert.deepEqual(await c.run("table.campaign.combatLog.filter(e=>e.eventId==="+JSON.stringify(id)+"&&e.category==='damage').map(e=>e.vitality?.hpApplied??e.publicImpact?.hpApplied)"),[-amount]);
      if(after)assert.equal(await c.run("table.campaign.rollLog.filter(e=>e.title?.startsWith('Tempestade —')).length"),1);
    }
    console.log('PASS dropped save socket',after?'after verdict':'before verdict','HP, condition and history consistent');
    return;
  }
  if(process.argv.includes('--fall-change')){
    const pair=[gm,player];
    const both=(expr,label)=>Promise.all(pair.map(c=>until(()=>c.run(expr),label)));
    const vitals="table.campaign.characters.map(h=>h.hp)";
    const hp=await gm.run(vitals);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>({...t,elevationMeters:3}))}))}))");
    await both("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].elevationMeters===3",'elevated');
    await gm.run("table.triggerFallDamageCheck('t0');table.triggerFallDamageCheck('t1')");
    await both("table.fallDamagePrompt?.queueCount===2",'two falls');
    const id=await gm.run("table.fallDamagePrompt.id");
    await Promise.all(pair.map(c=>c.run("table.rollFallDamageNow()")));
    await both("!!table.pendingManualRoll?.fallId",'manual roll');
    if(process.argv.includes('--drop-fall')){
      await player.run("table.executeManualRoll('normal');void 0");
      await until(()=>gm.run("table.fallDamagePrompt?.tokenId==='t1'"),'server finished after disconnect');
      assert.equal(await player.run('window.fallSocketClosed'),true);
      player.w.destroy();
      await wait(300);
      player=await open('player');
      await until(()=>player.run("table.fallDamagePrompt?.tokenId==='t1' && !!table.myCharacter"),'reconnected at second fall');
      for(const c of [gm,player]){
        const rolls=await c.run("table.campaign.rollLog.filter(r=>r.title?.startsWith('Dano de Queda')).map(r=>r.total)");
        assert.equal(rolls.length,1);
        assert.equal(await c.run("table.campaign.characters[0].hp"),hp[0]-rolls[0]);
      }
      console.log('PASS connection lost immediately after roll, exact HP restored, no repeated fall');
      return;
    }
    if(process.argv.includes('--fall-race')){
      await Promise.all(pair.map(c=>c.run("table.executeManualRoll('normal');void 0")));
      await both("table.fallDamagePrompt?.tokenId==='t1' && !table.pendingManualRoll",'second after roll');
      await wait(200);
      for(const c of pair){
        const result=await c.run("table.campaign.rollLog.filter(r=>r.title?.startsWith('Dano de Queda')).map(r=>r.total)");
        assert.equal(result.length,1);
        assert.ok(result[0]>=1 && result[0]<=6);
        assert.equal(await c.run("table.campaign.characters[0].hp"),hp[0]-result[0]);
        assert.equal(await c.run("table.campaign.combatLog.filter(e=>e.category==='damage' && e.eventId==="+JSON.stringify(id)+").length"),1);
      }
      console.log('PASS simultaneous fall rolls spend one die, one HP change, one receipt');
      return;
    }
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t0'?{...t,referenceId:c.characters[1].id,name:'Substituto'}:t)}))}))");
    await both("table.fallDamagePrompt?.tokenId==='t1' && table.fallDamagePrompt.queueCount===1 && !table.pendingManualRoll",'replacement advances queue');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.filter(t=>t.id!=='t1')}))}))");
    await both("!table.fallDamagePrompt",'last removed');
    for(const c of pair)assert.deepEqual(await c.run(vitals),hp);
    console.log('PASS replacement clears open fall dice, removal releases queue, HP unchanged');
    return;
  }
  if(process.argv.includes('--focus-change')){
    const both=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    const spell="table.campaign.characters[0].concentratingSpell";
    const focus=name=>gm.run("table.setCharacterConcentration(table.campaign.characters[0].id,"+JSON.stringify(name)+")");
    const hit=n=>gm.run("table.applyDamage('t0',"+n+",false,undefined,'Fogo',undefined,undefined,false,{eventId:'hit-"+n+"'})");
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inspirationPoints:0,hasInspiration:false})}))");
    if(process.argv.includes('--focus-fall')){
      await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,concentratingSpell:'Voo',activeConditionIds:['cond-voando'],activeTrackedEffects:[{abilityKey:'voo',abilityName:'Voo',isConcentration:true,conditionId:'cond-voando',targetTokenIds:['t0'],targetCharacterIds:[h.id],targetNames:[h.name]}]}),maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t0'?{...t,elevationMeters:6}:t)}))}))");
      await both(spell+"==='Voo'&&table.campaign.characters[0].activeConditionIds.includes('cond-voando')",'in flight');
      if(process.argv.includes('--duplicate-map')){
        await gm.run("table.updateCampaign(c=>({...c,maps:[{...c.maps.find(m=>m.id===c.activeMapId),id:'archive-map',tokens:c.maps.find(m=>m.id===c.activeMapId).tokens.map(t=>({...t,elevationMeters:t.id==='t0'?12:0}))},...c.maps]}))");
        await both("table.campaign.maps.some(m=>m.id==='archive-map')",'copied map');
        if(process.argv.includes('--grounded')){
          await gm.run("table.setTokenElevation(table.campaign.activeMapId,'t0',0)");
          await both("!table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].elevationMeters",'grounded');
        }
      }
      await wait(200);
      await hit(1);
      await both("table.activeSavePrompt?.focusCheck?.spell==='Voo'",'focus in flight');
      const hp=await gm.run("table.campaign.characters[0].hp");
      await gm.run("Math.random=()=>0;table.rollAllPendingSaveTargets();void 0");
      if(process.argv.includes('--grounded')){
        await both("!"+spell+" && table.campaign.maps.every(m=>!m.tokens.find(t=>t.id==='t0')?.elevationMeters)",'archived copy landed');
        await wait(250);
        for(const c of [gm,player])assert.deepEqual(await c.run("[!!table.fallDamagePrompt,table.campaign.characters[0].hp]"),[false,hp]);
        console.log('PASS ground-level hero ignores archived altitude');
        return;
      }
      await both("!"+spell+" && !!table.fallDamagePrompt",'fall');
      await wait(220);
      for(const client of [player,gm]){
        assert.deepEqual(await client.run("[table.fallDamagePrompt.queueCount,table.fallDamagePrompt.mapId===table.campaign.activeMapId,table.fallDamagePrompt.diceCount]"),[1,true,2],'one fall at the actual map height');
        assert.ok(await client.run("table.campaign.maps.every(m=>!m.tokens.find(t=>t.id==='t0')?.elevationMeters)"),'all copies landed');
      }
      await gm.run("table.dismissSavePrompt();table.rollFallDamageNow()");
      await until(()=>gm.run("!!table.pendingManualRoll?.fallId"),'fall die');
      await gm.run("table.executeManualRoll('normal');void 0");
      await both("!table.fallDamagePrompt && table.campaign.characters[0].hp<"+hp+" && table.campaign.characters[0].activeConditionIds.includes('cond-caido')",'fall damage and prone');
      console.log('PASS damage breaks flight, 6m fall causes 2d6 damage and prone for both clients');
      return;
    }
    await focus('Voo');
    await both(spell+"==='Voo'",'flying');
    await hit(1);
    await both("table.activeSavePrompt?.focusCheck?.spell==='Voo'",'focus');
    await player.run("table.rollSavePromptTarget('t0')");
    await until(()=>player.run("!!table.pendingManualRoll"),'die');
    await hit(2);
    const delayed=process.argv.includes('--late-focus');
    if(delayed){
      await player.run("window.delayFocus=true;Math.random=()=>0;table.executeManualRoll('normal');void 0");
      await until(()=>player.run("!!window.sendLateFocus"),'held failed roll');
      assert.equal(await gm.run(spell),'Voo');
    }
    await focus('Bênção');
    await both(spell+"==='Bênção'",'replaced spell');
    await both("!table.pendingManualRoll&&!table.activeSavePrompt",'stale focus and queued check closed');
    const inspire=process.argv.includes('--focus-inspire');
    if(inspire){
      await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inspirationPoints:2})}))");
      await both("table.campaign.characters[0].inspirationPoints===2",'points');
    }
    await hit(3);
    await both("table.activeSavePrompt?.focusCheck?.spell==='Bênção'",'new spell');
    if(delayed){
      await player.run("window.sendLateFocus()");
      await wait(240);
      for(const c of [gm,player])assert.deepEqual(await c.run("["+spell+",table.activeSavePrompt?.focusCheck?.spell,table.activeSavePrompt?.targets[0].status]"),['Bênção','Bênção','pending']);
    }
    await player.run("table.rollSavePromptTarget('t0')");
    await until(()=>player.run("!!table.pendingManualRoll"),'new die');
    await player.run("Math.random=()=>0;table.executeManualRoll('normal');void 0");
    if(inspire){
      const held="table.activeSavePrompt?.targets[0].status==='failed' && !table.activeSavePrompt.targets[0].applied && "+spell+"==='Bênção'";
      await both(held,'failed awaiting inspiration');
      await player.run("table.rerollSaveWithInspiration('t0')");
      await until(()=>player.run("!!table.pendingManualRoll && table.myCharacter.inspirationPoints===1"),'inspired die');
      await player.run("Math.random=()=>0;table.executeManualRoll('normal');void 0");
      await both(held,'failed again');
      await Promise.all([gm,player].map(c=>c.run("table.acceptFailedSaveTarget('t0')")));
    }
    await both("!"+spell+" && table.campaign.combatLog.some(e=>e.eventId==='hit-3'&&e.concentrationState==='lost')",'confirmed failure');
    for(const c of [gm,player]){
      assert.equal(await c.run("table.campaign.combatLog.filter(e=>e.concentrationState==='lost').length"),1);
      assert.equal(await c.run("table.campaign.combatLog.some(e=>e.concentrationState==='pending')"),false);
    }
    console.log('PASS new focus cancels open and queued dice, legitimate failure linked to its impact once');
    return;
  }
  if(process.argv.includes('--area-change')){
    const both=async(expr,label)=>Promise.all([gm,player].map(c=>until(()=>c.run(expr),label)));
    const start="table.startTacticalSavePrompt({kind:'aoe',title:'Chamas',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:100,damageType:'Fogo',damageFormula:'3',tokens:table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.filter(t=>['t0','t1'].includes(t.id))})";
    const hp=await gm.run("table.campaign.characters.map(h=>h.hp)");
    await gm.run(start);
    await both('table.activeSavePrompt?.targets.length===2','two targets');
    const id=await gm.run("table.activeSavePrompt.id");
    await player.run("table.rollSavePromptTarget('t0')");
    await until(()=>player.run("!!table.pendingManualRoll"),'open die');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:m.tokens.map(t=>t.id!=='t0'?t:{...t,referenceId:c.characters[1].id,name:'Substituto'})})}))");
    await both("table.activeSavePrompt?.targets.length===1 && table.activeSavePrompt.targets[0].tokenId==='t1' && !table.pendingManualRoll",'only remaining target');
    await gm.run("table.applyDamage('t0',3,false,undefined,'Fogo',undefined,undefined,false,{mapId:table.campaign.activeMapId,eventId:table.activeSavePrompt.id,duelImpactId:'save:'+table.activeSavePrompt.id+':t0'})");
    await gm.run("Math.random=()=>0.15;table.rollAllPendingSaveTargets()");
    await both("table.activeSavePrompt?.targets[0]?.applied",'remaining target applied');
    await wait(300);
    hp[1]-=3;
    for(const c of [gm,player])assert.deepEqual(await c.run("table.campaign.characters.map(h=>h.hp)"),hp);
    assert.deepEqual(await gm.run("table.campaign.combatLog.find(e=>e.id==="+JSON.stringify('save-log-'+id)+").saveResults.map(t=>t.tokenId)"),['t1']);
    await gm.run("table.dismissSavePrompt()");
    await both('!table.activeSavePrompt','closed');
    await gm.run(start.replace("['t0','t1']","['t1']"));
    await both('table.activeSavePrompt?.targets.length===1','last target');
    await gm.run(start.replace("['t0','t1']","['t0']").replace("kind:'aoe',title:'Chamas'","kind:'trap',title:'Espinhos'"));
    await both("table.campaign.combatLog.some(e=>e.summary.includes('Espinhos'))",'trap queued');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.filter(t=>t.id!=='t1')}))}))");
    await both("table.activeSavePrompt?.title==='Espinhos' && table.activeSavePrompt.targets[0].tokenId==='t0'",'trap released');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.filter(t=>t.id!=='t0')}))}))");
    await both('!table.activeSavePrompt','removed last target');
    console.log('PASS replaced area target, stale impact, manual die cleanup, sibling damage and final removal');
    return;
  }
  if(process.argv.includes('--target-change')){
    const start="Math.random=()=>0.65;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Investida',attackFormula:'1d20+99',damageFormula:'3',damageType:'Corte',range:'1m',actionCost:'Padrão',costMp:2,isWeaponAttack:true,diceSkin:'gold'},m.tokens.find(t=>t.id==='t1'))}";
    const pair=[gm,player];
    const both=async(expr,label)=>Promise.all(pair.map(c=>until(()=>c.run(expr),label)));
    const change=who=>gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:m.tokens.map(t=>t.id!=='t1'?t:{...t,referenceId:c.characters["+who+"].id,name:c.characters["+who+"].name})})}))");
    if(process.argv.includes('--interrupt-counter')){
      await player.run(start.replace('isWeaponAttack:true','isWeaponAttack:false').replace("range:'1m'","range:'18m'").replace("damageType:'Corte'","damageType:'Fogo'"));
      await both("table.activeDuel?.phase==='ready-attack'",'spell ready');
      await player.run('table.rollDuelAttack()');
      await both("!!table.counterspellPrompt",'reactors deciding');
      await change(0);
      await both("!table.activeDuel&&!table.counterspellPrompt",'cancel pending counterspell');
      await wait(400);
      assert.deepEqual(await gm.run("[!!table.activeDuel,table.campaign.characters[0].mp,table.campaign.characters[1].mp,table.campaign.combat.combatants[1].reactionAvailable]"),[false,4,6,true]);
      console.log('PASS replacement during counterspell clears both prompts and preserves unused reaction');
      return;
    }
    await player.run(start);
    await both("table.activeDuel?.phase==='ready-attack'",'ready');
    await player.run('table.rollDuelAttack()');
    await both("table.activeDuel?.phase==='attack-result'&&table.activeDuel.hitSuccess",'hit');
    await gm.run('table.dismissDuelReaction()');
    await wait(150);
    const before=await gm.run("table.campaign.characters.map(h=>h.hp)");
    if(process.argv.includes('--pending-damage')){
      await player.run("table.rollDuelDamage()");
      await both("table.activeDuel?.phase==='damage-result'",'waiting on confirmation');
    }
    await change(0);
    await both("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.find(t=>t.id==='t1').referenceId===table.campaign.characters[0].id",'target replaced');
    await player.run('table.rollDuelDamage()');
    await wait(250);
    for(const c of pair){
      assert.deepEqual(await c.run("table.campaign.characters.map(h=>h.hp)"),before,'damage hit a replacement');
      assert.deepEqual(await c.run("[!!table.activeDuel,table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining]"),[false,4,0]);
    }
    console.log('PASS replaced target cancels a paid hit without transferring damage');
    await change(1);
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,combatants:c.combat.combatants.map(t=>({...t,actionsRemaining:1,actionAvailable:true}))}}))");
    await both("table.campaign.combat.combatants[0]?.actionsRemaining===1",'action reset');
    await player.run(start);
    await both("table.activeDuel?.phase==='ready-attack'",'next attack ready');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.filter(t=>t.id!=='t1')}))}))");
    await both("!table.activeDuel",'missing defender cancels unpaid attack');
    assert.deepEqual(await player.run("[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining]"),[4,1]);
    console.log('PASS removed target does not consume action or mana before roll');
    return;
  }
  if(process.argv.includes('--impact-race')){
    const read=async()=>await (await fetch(url+'/api/campaign?version='+require('../package.json').version)).json();
    const hp=await gm.run('table.campaign.characters[1].hp');
    const start="Math.random=()=>0.65;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Investida',attackFormula:'1d20+99',damageFormula:'3',damageType:'Corte',range:'1m',actionCost:'Padrão',costMp:2,isWeaponAttack:true,diceSkin:'gold'},m.tokens[1])}";
    await player.run(start);
    const pair=[gm,player];
    const both=fn=>Promise.all(pair.map(fn));
    await both(c=>until(()=>c.run("table.activeDuel?.phase==='ready-attack'"),'ready'));
    await both(c=>c.run('Math.random=()=>0.65;table.rollDuelAttack()'));
    await both(c=>until(()=>c.run("table.activeDuel?.phase==='attack-result'"),'hit'));
    await gm.run('table.dismissDuelReaction()');
    await wait(180);
    await both(c=>c.run("table.rollDuelDamage();table.rollDuelDamage()"));
    const id=await gm.run('table.activeDuel.id');
    const untouched="[table.campaign.characters[1].hp,table.campaign.maps.flatMap(m=>m.tokens).find(t=>t.id==='t1').hp,table.campaign.combatLog.some(e=>e.eventId===table.activeDuel.id&&e.category==='damage'),table.campaign.rollLog.some(e=>e.id==='damage-roll-'+table.activeDuel.id)]";
    for(const phase of ['rolling-damage','damage-result']){
      await both(c=>until(()=>c.run("table.activeDuel?.phase==="+JSON.stringify(phase)),phase));
      if(phase==='rolling-damage')await gm.run("table.dismissDuel()");
      await both(async c=>assert.deepEqual(await c.run(untouched),[hp,hp,false,false]));
      assert.equal((await read()).characters[1].hp,hp);
    }
    await both(c=>c.run("table.dismissDuel()"));
    await both(c=>until(()=>c.run("!table.activeDuel && table.campaign.characters[1].hp==="+(hp-3)),'confirmed damage'));
    for(const c of pair){
      assert.deepEqual(await c.run('[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining,table.campaign.characters[1].hp,table.campaign.combatLog.filter(e=>e.eventId==='+JSON.stringify(id)+'&&e.category==="damage").length]'),[4,0,hp-3,1]);
    }
    const state=await read();
    const hit=state.combatLog.find(e=>e.eventId&&e.category==='damage');
    assert.equal(hit.vitality.hpApplied,-3);
    assert.equal(hit.vitality.hpBefore+hit.vitality.hpApplied,state.characters[1].hp);
    console.log('PASS simultaneous GM and player rolls, one payment, one HP change and one actual impact');
    await gm.run("table.applyDamage('t1',3,false,'expired','Corte')");
    await wait(250);
    assert.equal((await read()).characters[1].hp,hp-3,'expired roll replayed damage');
    const roll={rollerName:'Lua',rollerRole:'player',title:'Ataque',formula:'1d20',total:1,damageTotal:2,damageType:'Corte',targetTokenId:'t1',isAttackRoll:true,hitStatus:'miss'};
    const send=(id,row)=>gm.run('table.sendRoll('+JSON.stringify(row)+',false,undefined,'+JSON.stringify(id)+')');
    await send('missed',roll);
    await gm.run("table.applyDamage('t1',2,false,'missed','Corte')");
    await wait(250);
    assert.equal((await read()).characters[1].hp,hp-3,'miss applied damage');
    await send('real-hit',{...roll,hitStatus:'hit',total:23});
    await until(()=>player.run("table.campaign.rollLog.some(r=>r.id==='real-hit')"),'new hit');
    await both(c=>c.run("table.applyDamage('t1',1,false,'real-hit','Corte')"));
    await wait(250);
    const after=await read();
    assert.equal(after.characters[1].hp,hp-4);
    assert.ok(after.rollLog.find(r=>r.id==='real-hit').applied);
    console.log('PASS expired and missed rolls blocked, half damage applied once');
    return;
  }
  if(process.argv.includes('--history')){
    const version=require('../package.json').version;
    const read=async()=>await (await fetch(url+'/api/campaign?version='+version)).json();
    await gm.run(`table.importCampaign({...table.campaign,name:'Arquivo completo',
      rollLog:Array.from({length:120},(_,i)=>({id:'roll-'+i,title:'Teste',formula:'1d20',total:2,rollerName:'Lua',rollerRole:'player',isSecret:false})),
      chatLog:Array.from({length:150},(_,i)=>({id:'msg-'+i,text:'Carta '+i,senderRole:'player',senderName:'Lua',isWhisper:false}))})`);
    await until(()=>player.run("table.campaign.rollLog[0]?.id==='roll-0'&&table.campaign.chatLog.length===150"),'full archives');
    await gm.run("table.sendRoll({rollerName:'Mestre',rollerRole:'gm',title:'Segredo',formula:'1d20',total:18,isSecret:true},false,undefined,'secret-test')");
    assert.equal(await gm.run("table.sendChatMessage('Mensagem recente')"),null);
    await until(async()=>(await read()).rollLog[0]?.id==='secret-test','secret saved');
    await player.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,name:'Lua Nova'})}))");
    await until(async()=>(await read()).characters[0].name==='Lua Nova','concurrent player change');
    const history=await read();
    assert.equal(history.rollLog[0].id,'secret-test','player edit discarded a GM roll');
    assert.equal(history.chatLog.at(-1).text,'Mensagem recente','obsolete message returned to end');
    assert.equal(history.chatLog[0].id,'msg-1');
    assert.equal(history.rollLog.at(-1).id,'roll-118');
    assert.ok(await player.run("!table.campaign.rollLog.some(r=>r.id==='secret-test')"));
    await until(()=>gm.run("table.campaign.rollLog[0].id==='secret-test'&&table.chatMessages.at(-1).text==='Mensagem recente'"),'live order');
    player.w.destroy();
    player=await open('player');
    await until(()=>player.run("table.myCharacter?.name==='Lua Nova'&&table.chatMessages.at(-1)?.text==='Mensagem recente'"),'player reconnected');
    assert.equal(await player.run("table.campaign.rollLog.length"),119);
    assert.ok(await player.run("!table.campaign.rollLog.some(r=>r.isSecret)"));
    const note=summary=>'table.pushCombatLog({actorName:"Lua",actorKind:"character",category:"system",summary:'+JSON.stringify(summary)+'})';
    await gm.run(note('Antes'));
    await until(()=>player.run("table.campaign.combatLog.at(-1)?.summary==='Antes'"),'shared combat entry');
    await player.run('window.holdPatch=true;'+note('Simultâneo'));
    await until(()=>player.run("!!window.flushPatch"),'held combat log');
    await gm.run("table.updateCampaign(c=>({...c,combatLog:[]}))");
    await until(async()=>!(await read()).combatLog.length,'clear confirmed');
    await player.run("window.flushPatch()");
    await until(async()=>(await read()).combatLog.at(-1)?.summary==='Simultâneo','new combat receipt');
    assert.deepEqual((await read()).combatLog.map(r=>r.summary),['Simultâneo']);
    for(const client of [gm,player])await until(()=>client.run("table.campaign.combatLog.length===1&&table.campaign.combatLog[0]?.summary==='Simultâneo'"),'history converged');
    await gm.run("window.holdPatch=true;table.updateCampaign(c=>({...c,combatLog:[]}))");
    await until(()=>gm.run("!!window.flushPatch"),'held clear');
    await player.run(note('Chegou depois'));
    await until(async()=>(await read()).combatLog.length===2,'new arrival');
    await gm.run("window.flushPatch()");
    await until(async()=>(await read()).combatLog.length===1,'remove only previously visible entries');
    assert.deepEqual((await read()).combatLog.map(r=>r.summary),['Chegou depois']);
    for(const client of [gm,player])await until(()=>client.run("table.campaign.combatLog.length===1&&table.campaign.combatLog[0]?.summary==='Chegou depois'"),'both see new arrival');
    const peer=require('socket.io-client').io(url,{auth:{version},transports:['websocket']});
    try {
      await require('node:events').once(peer,'connect');
      peer.emit('presence:identify',{playerId:'guest',role:'player',inLobby:false});
      await require('node:events').once(peer,'presence:list');
      const msg={id:'retry',text:'Só uma vez',isWhisper:false};
      for(let i=0;i<2;i++)assert.equal(await peer.timeout(2000).emitWithAck('chat:send',msg,history.id),null);
      assert.equal((await read()).chatLog.filter(m=>m.id===msg.id).length,1);
      peer.emit('presence:identify',{playerId:'guest',role:'player',inLobby:true});
      assert.ok(await peer.timeout(2000).emitWithAck('chat:send',{...msg,id:'lobby'},history.id));
    }finally{peer.disconnect();}
    console.log('PASS full histories, secret roll, chat retry, player reconnect and both orders of concurrent clear');
    return;
  }
  if(process.argv.includes('--roll-boundary')){
    const version=require('../package.json').version;
    const read=async()=>await (await fetch(url+'/api/campaign?version='+version)).json();
    const entry={title:'Teste',rollerName:'Lua',rollerRole:'player',rollerColor:'#feb',d20Natural:20,isCrit:true,total:20,formula:'1d20',rolledDice:[]};
    const send=id=>'table.sendRoll('+JSON.stringify(entry)+',false,undefined,'+JSON.stringify(id)+')';
    await player.run(send('previous'));
    await until(()=>gm.run("table.campaign.rollLog.some(r=>r.id==='previous')"),'old roll received');
    const before=await read();
    await gm.run("table.importCampaign({...table.campaign,rollLog:[],name:'Nova aventura'})");
    await until(()=>player.run("table.campaign.name.startsWith('Nova aventura')"),'new adventure');
    await wait(850);
    for(const c of [gm,player])assert.equal(await c.run("table.activeBlackFlash?.id??null"),null,'previous critical crossed the switch');
    await player.run(send('current')+';'+send('current'));
    await until(()=>gm.run("table.activeBlackFlash?.id==='bf-current'"),'valid critical');
    assert.equal((await read()).rollLog.filter(r=>r.id==='current').length,1,'one roll per id');
    const peer=require('socket.io-client').io(url,{auth:{version},transports:['websocket']});
    try{
      await require('node:events').once(peer,'connect');
      peer.emit('presence:identify',{playerId:'guest',role:'player',inLobby:false});
      await require('node:events').once(peer,'presence:list');
      peer.emit('roll:send',{...entry,id:'late'},null,before.id);
      const next=(await read()).id;
      peer.emit('roll:send',{...entry,id:'resend'},null,next);
      peer.emit('roll:send',{...entry,id:'resend'},null,next);
      peer.emit('presence:identify',{playerId:'guest',role:'player',inLobby:true});
      peer.emit('roll:send',{...entry,id:'lobby'},null,next);
      await wait(250);
      const rolls=(await read()).rollLog;
      assert.equal(rolls.filter(r=>r.id==='resend').length,1);
      assert.ok(!rolls.some(r=>['late','lobby'].includes(r.id)));
    }finally{peer.disconnect();}
    console.log('PASS delayed critical discarded on switch, live critical preserved, duplicate, stale and lobby rolls rejected');
    return;
  }
  if(process.argv.includes('--switch')){
        const openAttack="Math.random=()=>0.65;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Teste de queda',attackFormula:'1d20+99',damageFormula:'3',damageType:'Corte',range:'1m',actionCost:'Padrão',costMp:0,isWeaponAttack:true,diceSkin:'gold'},m.tokens[1])}";
    await player.run(openAttack);
    await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'unpaid attack');
    const original=await gm.run("[table.campaign.id,table.activeDuel.id,table.campaign.name]");
    const unchanged=async()=>{
      for(const c of [gm,player])assert.deepEqual(await c.run("[table.campaign.id,table.activeDuel?.id,table.campaign.name]"),original);
    };
    await gm.run("table.importCampaign({...table.campaign,maps:[],name:'Inválida'})");
    await unchanged();
    const pointer=path.join(temp,'campaign','active-campaign.txt');
    fs.renameSync(pointer,pointer+'.held');fs.mkdirSync(pointer);
    await gm.run("table.resetCampaign()");
    await unchanged();
    fs.rmdirSync(pointer);fs.renameSync(pointer+'.held',pointer);
    await gm.run("table.importCampaign({...table.campaign,name:'A nova rota'})");
    for(const c of [gm,player])await until(()=>c.run("table.campaign.name.startsWith('A nova rota')&&!table.activeDuel"),'switch synchronized');
    assert.notEqual(await gm.run("table.campaign.id"),original[0]);
    assert.equal(await gm.run("table.campaign.id"),await player.run("table.campaign.id"));
    assert.equal(await player.run("table.myCharacter?.id===table.campaign.characters[0].id"),true);
    await player.run("table.moveTokensLive(table.campaign.activeMapId,[{id:'t0',x:3,y:3}],true)");
    await until(()=>gm.run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].y===3"),'movement after import');
    console.log('PASS invalid import and failed reset preserve duel on both clients, copy loads, ownership and movement survive');return;
  }
  if(process.argv.includes('--room-close')||process.argv.includes('--room-timeout')){
    const status=()=>fetch(url+'/api/room-status?version=4.0.0').then(r=>r.json());
    const second=await open('gm','other-window');
    await until(()=>gm.run("table.connectedPlayers.some(p=>p.playerId==='other-window'&&!p.inLobby)"),'two hosts');
        const openAttack="Math.random=()=>0.65;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Teste de queda',attackFormula:'1d20+99',damageFormula:'3',damageType:'Corte',range:'1m',actionCost:'Padrão',costMp:0,isWeaponAttack:true,diceSkin:'gold'},m.tokens[1])}";
    await player.run(openAttack);
    await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'pending attack');
    const original=await player.run("table.activeDuel.id");
    await second.run('table.leaveLink()');
    await until(()=>gm.run("table.connectedPlayers.some(p=>p.playerId==='other-window'&&p.inLobby)"),'secondary host left');
    assert.equal((await status()).open,true,'active host still present');
    assert.equal(await player.run('table.inLobby'),false);
    assert.equal(await player.run('table.activeDuel?.id'),original);
    await player.run('table.setInLobby(true)');
    await until(()=>player.run("table.inLobby&&!table.activeDuel"),'clean player lobby');
    await player.run('table.setInLobby(false)');
    await until(()=>player.run("table.activeDuel?.id==="+JSON.stringify(original)),'same socket resync');
    if(process.argv.includes('--room-timeout')){
      gm.w.destroy();
      await until(async()=>!(await status()).hasGm,'GM away, lobby is not a host');
      assert.equal((await status()).open,true,'grace interval');
      const applicant=await open('player','applicant');
      await until(()=>applicant.run("!!table.campaign.characters[1]"),'hero available');
      await applicant.run('table.claimCampaignCharacter(table.campaign.characters[1].id)');
      await until(()=>applicant.run("table.pendingRequests.some(r=>r.requesterPlayerId==='applicant')||table.campaign.characters[1].ownerPlayerId==='applicant'"),'request during grace period');
      assert.equal(await player.run("table.pendingRequests.length"),0,'other player cannot read the request');
      assert.notEqual(await applicant.run("table.campaign.characters[1].ownerPlayerId"),'applicant','no automatic claim while the GM reconnects');
      const returned=await open('gm','gm');
      await until(()=>returned.run("table.activeDuel?.id==="+JSON.stringify(original)),'host restored attack');
      await until(async()=>(await status()).hasGm,'host restored');
      await until(()=>returned.run("table.pendingRequests.some(r=>r.requesterPlayerId==='applicant')"),'GM receives waiting request');
      const lostAt=Date.now();
      returned.w.destroy();
      await until(async()=>!(await status()).open,'expired grace interval',24500);
      assert.ok(Date.now()-lostAt>=19800,'grace period ended too early');
    }else await gm.run('table.leaveLink()');
    await until(()=>player.run('table.inLobby'),'last host closes table');
    assert.equal((await status()).open,false);
    assert.equal((await status()).hasGm,false);
    const reopened=await open('gm','new-host');
    await until(async()=>(await status()).open,'reopened');
    const late=await open('player','late');
    for(const client of [reopened,late]){
      await until(()=>client.run("table.campaign.combat.combatants[0]?.id==='cb0'"),'combat retained');
      assert.equal(await client.run("!!table.activeDuel"),false,'closed attack stays closed');
      assert.equal(await client.run("table.pendingRequests.length"),0,'old requests discarded');
      assert.equal(await client.run("table.campaign.combat.combatants[0].actionsRemaining"),1);
    }
    console.log('PASS host handoff, lobby, final close, fresh window, unpaid attack and saved turn');return;
  }
  if(process.argv.includes('--drop-roll')){
    const openAttack="Math.random=()=>0.65;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Teste de queda',attackFormula:'1d20+99',damageFormula:'3',damageType:'Corte',range:'1m',actionCost:'Padrão',costMp:0,isWeaponAttack:true,diceSkin:'gold'},m.tokens[1])}";
    await player.run(openAttack);
    await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'ready');
    const first=await gm.run('table.activeDuel.id');
    await gm.run(openAttack.replace('Teste de queda','Outro ataque'));
    await wait(180);
    for(const client of [gm,player])assert.equal(await client.run('table.activeDuel.id'),first);
    console.log('PASS opening another attack preserves the first roll');

    await player.run('table.rollDuelAttack()');
    await until(()=>gm.run("table.activeDuel?.phase==='rolling-attack'"),'roll started');
    const roll=await gm.run('[table.activeDuel.id,table.activeDuel.attackTotal]');
    player.w.destroy();
    await wait(1050);
    player=await open('player');
    await until(()=>player.run('!!table.activeDuel'),'restored');
    for(const client of [player,gm]){
      assert.equal(await client.run('table.activeDuel.phase'),'attack-result');
      assert.deepEqual(await client.run('[table.activeDuel.id,table.activeDuel.attackTotal]'),roll);
      assert.equal(await client.run('table.campaign.combat.combatants[0].actionsRemaining'),0);
    }
    await gm.run('table.dismissDuelReaction()');
    await wait(200);
    const hp=await gm.run('table.campaign.characters[1].hp');
    await player.run('table.rollDuelDamage()');
    await until(()=>gm.run("table.activeDuel?.phase==='rolling-damage'"),'damage started');
    player.w.destroy();await wait(960);player=await open('player');
    await until(()=>player.run("table.activeDuel?.phase==='damage-result'"),'restored damage');
    await player.run('table.rollDuelDamage()');await wait(250);
    for(const c of [player,gm])assert.equal(await c.run("table.campaign.characters[1].hp"),hp);
    await player.run("table.dismissDuel()");
    for(const c of [player,gm]){
      await until(()=>c.run("!table.activeDuel && table.campaign.characters[1].hp==="+(hp-3)),'confirmed after reconnect');
      assert.equal(await c.run("table.campaign.combatLog.filter(e=>e.eventId==="+JSON.stringify(roll[0])+"&&e.category==='damage').length"),1);
    }
    console.log('PASS disconnect during attack and damage keeps the roll, consumes one action and applies one hit');
    return;
  }
  const voter = await open('player','voter');
  await until(()=>player.run("table.connectedPlayers.some(p=>p.playerId==='voter')"),'recipient online');
  if(process.argv.includes('--vault-feedback')){
    const target=path.join(temp,'campaign','characters','vault-ui.json');
    const save="table.saveCharacterToVault({...table.myCharacter,id:'vault-ui',vaultId:'vault-ui',name:'Cofre UI'})";
    const shown="table.savedHeroes.some(h=>h.id==='vault-ui')";
    const confirmed="table.lastSavedHeroFeedback?.id==='vault-ui'";
    fs.mkdirSync(target);
    assert.equal(await player.run(save),false);
    await wait(160);
    assert.equal(await player.run(shown),false);
    assert.equal(await player.run(confirmed),false);
    fs.rmdirSync(target);
    assert.equal(await player.run(save),true);
    await until(()=>player.run(shown+"&&"+confirmed),'saved with feedback');
    fs.renameSync(target,target+'.held');
    fs.mkdirSync(target);
    await player.run("table.deleteSavedHero('vault-ui')");
    await wait(160);
    assert.equal(await player.run(shown),true);
    fs.rmdirSync(target);fs.renameSync(target+'.held',target);
    await player.run("table.deleteSavedHero('vault-ui')");
    await until(()=>player.run("!"+shown),'removed after confirmation');
    assert.equal(await player.run(save),true);
    await until(()=>player.run(shown),'same ID saved again');
    console.log('PASS failed save has no false confirmation, failed delete keeps entry, manual restore visible');return;
  }
  if(process.argv.includes('--requests')){
    const vitals="table.campaign.characters.map(h=>[h.hp,h.mp,h.tempHp])";
    const initial=await gm.run(vitals);
    const send=async type=>{
      await player.run("table.sendPlayerRequest("+JSON.stringify(type)+",'Pedido particular','Anotação do jogador')");
      await until(()=>gm.run("table.pendingRequests.length===1"),'GM gets request');
      await until(()=>player.run("table.pendingRequests.length===1"),'sender gets request');
      await wait(100);
      assert.equal(await voter.run("table.pendingRequests.length"),0,'private note');
      return gm.run("table.pendingRequests[0].id");
    };
    const approve=id=>gm.run("table.resolvePlayerRequest("+JSON.stringify(id)+",true)");
    await approve(await send('custom'));
    await until(()=>player.run("!table.pendingRequests.length"),'custom answered');
    await wait(350);
    assert.deepEqual(await gm.run(vitals),initial,'custom is not a full heal');
    const old=await send('heal-mp');
    await gm.run("table.runGmCommand({kind:'assign',socketId:table.connectedPlayers.find(p=>p.playerId==='player').socketId,characterId:table.campaign.characters[1].id})");
    await until(()=>player.run("table.myCharacter?.id===table.campaign.characters[1].id&&!table.pendingRequests.length"),'assigned another hero');
    await approve(old);
    await wait(350);
    assert.deepEqual(await gm.run(vitals),initial,'stale approval cannot restore vitals');
    await approve(await send('short-rest'));
    await until(()=>player.run("!table.pendingRequests.length&&table.campaign.rollLog[0]?.title==='Pedido particular Aprovado'"),'new hero can rest');
    assert.deepEqual((await gm.run(vitals))[0],initial[0]);
    console.log('PASS private custom, no unintended healing, reassignment cancels requests, new owner can request rest');return;
  }
  if(process.argv.includes('--letters')){
    const assign=(who,index)=>gm.run("table.runGmCommand({kind:'assign',socketId:table.connectedPlayers.find(p=>p.playerId==="+JSON.stringify(who)+").socketId,characterId:table.campaign.characters["+index+"].id})");
    await gm.run("table.sendHandout({title:'Os sinos',text:'Campanário',recipientCharacterIds:[table.campaign.characters[0].id]})");
    await until(()=>player.run("table.activeHandout?.title==='Os sinos'"),'private letter opened');
    await assign('player',1);
    await until(()=>player.run("table.myCharacter?.id===table.campaign.characters[1].id&&!table.activeHandout"),'first owner changed hero');
    await until(()=>gm.run("table.clueReceipts[0]?.recipients[0]?.status==='revoked'"),'revoked receipt');
    await assign('voter',0);
    await until(()=>voter.run("table.myCharacter?.id===table.campaign.characters[0].id"),'new owner seated');
    await wait(250);
    assert.equal(await voter.run("table.handoutCount"),0);
    await gm.run("table.sendHandout({title:'Segunda carta',text:'Campanário',recipientCharacterIds:[table.campaign.characters[0].id]})");
    await until(()=>voter.run("table.activeHandout?.title==='Segunda carta'"),'fresh letter only');
    assert.equal(await player.run("table.handoutCount"),0);
    console.log('PASS transfer revokes pending letter and protects content from new hero owner');
    return;
  }
  const byId="table.sendChatMessage('O selo está intacto',undefined,undefined,{recipientKey:'player:voter'})";
  assert.equal(await player.run(byId),null);
  for(const c of [player,gm,voter])await until(()=>c.run("table.chatMessages.some(m=>m.text==='O selo está intacto'&&m.recipientPlayerId==='voter')"),'whisper participants');
  assert.ok(await player.run("table.sendChatMessage('/w Mestre')"));
  assert.ok(await player.run("table.sendChatMessage('/w Desconhecido segredo')"));
  assert.equal(await player.run("table.sendChatMessage('/w Mestre Corvo na janela')"),null);
  await until(()=>gm.run("table.chatMessages.some(m=>m.text==='Corvo na janela'&&m.isWhisper)"),'to GM');
  assert.equal(await gm.run("table.sendChatMessage('Mensagem pública')"),null);
  await until(()=>voter.run("table.chatMessages.some(m=>m.text==='Mensagem pública')"),'public message');
  assert.equal(await voter.run("table.chatMessages.some(m=>m.text.includes('Corvo')||m.text.startsWith('/w'))"),false);
  console.log('PASS whisper, GM oversight, malformed commands and public delivery');
  await player.run("table.sendPing(table.campaign.activeMapId,2,2,'#89abba','danger')");
  await until(()=>gm.run("table.pings.some(p=>p.signal==='danger' && p.x===2 && p.y===2)"),'team signal');
  await gm.run("table.sendPing(table.campaign.activeMapId,1,1,'#fefefe')");
  await until(()=>voter.run("table.pings.some(p=>!p.signal && p.x===1)"),'classic ping');
  const danger="table.pings.find(p=>p.signal==='danger')";
  await gm.run("table.confirmSignal("+danger+".id);table.confirmSignal("+danger+".id)");
  await until(()=>player.run(danger+".answers?.length===1"),'one confirmation');
  assert.equal(await voter.run(danger+".answers"),undefined);
  await voter.run("table.confirmSignal("+danger+".id)");
  await until(()=>player.run(danger+".answers?.length===2"),'two confirmations');
  assert.equal(await gm.run(danger+".answers"),undefined);
  assert.equal(await gm.run("table.pings.find(p=>!p.signal).canConfirm"),false);
  console.log('PASS private signal receipts, deduplication and quick GM ping');
  await gm.run("for(const title of ['Selo','Carta'])table.sendHandout({title,text:'segredo',recipientCharacterIds:[table.campaign.characters[0].id]});void 0");
  await until(()=>player.run('table.handoutCount===2'),'both private letters');
  assert.equal(await voter.run('table.handoutCount'),0);
  for (const client of [gm,player]) {
    await until(()=>client.run('table.handoutCount===2'),'two messages');
    assert.equal(await client.run('table.activeHandout.title'),'Selo');
    await client.run('table.dismissHandout()');
    await until(()=>client.run("table.activeHandout?.title==='Carta'"),'next letter');
    await client.run('table.dismissHandout()');
    await until(()=>client.run("!table.activeHandout"),'empty queue');
  }
  console.log('PASS targeted clue queue and recipient isolation');
  player.w.destroy();
  await until(()=>gm.run("!table.connectedPlayers.some(p=>p.playerId==='player')"),'hero disconnected');
  const postLetter="table.sendHandout({title:'Correspondência',text:'Sinal de ônix',recipientCharacterIds:[table.campaign.characters[0].id]})";
  assert.equal(await gm.run(postLetter),'');
  const delivery="table.clueReceipts[0]?.recipients[0]?.status";
  await until(()=>gm.run(delivery+"==='away'"),'offline addressed hero');
  assert.equal(await voter.run("table.handoutCount||table.clueReceipts.length"),0);
  player=await open('player');
  await until(()=>player.run("table.activeHandout?.text==='Sinal de ônix'&&table.handoutCount===1"),'one letter recovered');
  await player.run("table.markClueOpen(table.activeHandout.id)");
  await until(()=>gm.run(delivery+"==='opened'"),'opened');
  player.w.destroy();
  player=await open('player');
  await until(()=>player.run("table.activeHandout?.text==='Sinal de ônix'"),'letter still open');
  await player.run("table.dismissHandout();table.dismissHandout()");
  await until(()=>gm.run(delivery+"==='closed'"),'closed receipt');
  await gm.run("table.dismissHandout()");
  player.w.destroy();
  player=await open('player');
  await until(()=>player.run("!!table.myCharacter"),'rejoined after closing');
  await wait(200);
  assert.equal(await player.run('table.handoutCount'),0);
  assert.equal(await voter.run("JSON.stringify(table.campaign).includes('Sinal de ônix')"),false);
  console.log('PASS offline delivery, open and close receipts, reconnect and private audience');
  await gm.run("table.requestSkillCheck(table.campaign.compendium.skills[0].id,'Vigiar',14,{targetCharacterIds:[table.campaign.characters[0].id],hideDc:true})");
  await until(()=>player.run('!!table.activeSkillCheck'),'targeted check');
  assert.equal(await player.run('table.activeSkillCheck.dc'),0);
  const reply=i=>"table.submitSkillCheckResult({checkId:table.activeSkillCheck.id,characterId:table.campaign.characters["+i+"].id,mode:'normal'})";
  await until(()=>voter.run('!!table.activeSkillCheck'),'check state');
  await voter.run(reply(0));
  await gm.run(reply(1));
  await wait(180);
  assert.equal(await gm.run("table.activeSkillCheck.results.length"),0);
  await Promise.all([player.run(reply(0)),gm.run(reply(0))]);
  await until(()=>gm.run("table.activeSkillCheck.results.length===1"),'valid hero check');
  assert.equal(await gm.run("table.activeSkillCheck.results[0].characterName===table.campaign.characters[0].name"),true);
  await gm.run('table.dismissSkillCheck()');
  await until(()=>player.run('!table.activeSkillCheck'),'check cleared');
  for(const client of [gm,player,voter]){
    const rolls=await client.run("table.campaign.rollLog.filter(r=>r.requestedCheckId)");
    assert.equal(rolls.length,1);
    assert.equal(rolls[0].difficulty,undefined);
    assert.equal(rolls[0].checkPassed,undefined);
    assert.ok(!/Sucesso|Falha|CD 14/.test(rolls[0].details));
  }
  console.log('PASS simultaneous requested roll by GM and owner produced one result with a hidden DC');
  console.log('PASS targeted roll ownership, hidden difficulty and GM recipients');
  const uploaded = await gm.run(`(async()=>{
    const response = await fetch(table.serverUrl+'/api/upload-raw',{method:'POST',headers:{'X-Filename':'ponte.png','Content-Type':'application/octet-stream'},body:new Uint8Array([137,80,78,71])});
    return (await response.json()).url;
  })()`);
  assert.match(uploaded,/^\/uploads\//);
  const draft = {note:'secret',paths:['hidden'],image:uploaded,music:'/audio/sob-as-raizes.wav',art:'abadia',title:'A ponte',text:'Escolham',options:['Cruzar','Esperar']};
  for (const invalid of [{image:'/uploads/../private.png'},{music:'https://example.com/music.mp3'},{image:'/uploads/test.wav'}]) {
    assert.equal(await gm.run("table.sceneCommand({kind:'open',draft:"+JSON.stringify({...draft,...invalid})+"})"),false);
  }
  assert.equal(await player.run("table.sceneCommand({kind:'open',draft:"+JSON.stringify(draft)+"})"),false);
  assert.equal(await gm.run("table.sceneCommand({kind:'open',draft:"+JSON.stringify(draft)+"})"),true);
  await until(()=>voter.run("!!table.sceneView"),'scene reaches second player');
  assert.equal(await voter.run("'note' in table.sceneView || 'paths' in table.sceneView"),false);
  const advance="table.sceneCommand({kind:'advance',id:table.sceneView.id,choice:1,draft:"+JSON.stringify({...draft,title:'O cais',options:[]})+"})";
  assert.equal(await gm.run(advance),false);
  const vote = index => "table.sceneCommand({kind:'vote',id:table.sceneView.id,index:"+index+"})";
  assert.deepEqual(await Promise.all([player.run(vote(0)),voter.run(vote(1))]),[true,true]);
  await until(()=>gm.run('table.sceneView.participation===2 && !table.sceneView.totals'),'votes stay hidden');
  voter.w.destroy();
  const returned=await open('player','voter');
  await until(()=>returned.run('table.sceneView?.mine===1'),'restored choice');
  await until(()=>returned.run("table.chatMessages.some(m=>m.text==='O selo está intacto')"),'restored direct message');
  assert.equal(await returned.run("table.chatMessages.some(m=>m.text.includes('Corvo'))"),false);
  assert.equal(await returned.run('table.sceneView.music'),draft.music);
  assert.equal(await returned.run('table.sceneView.image'),uploaded);
  assert.equal(await returned.run('fetch(table.resolveAssetUrl(table.sceneView.image)).then(r=>r.status)'),200);
  await returned.run(vote(0));
  await gm.run("table.sceneCommand({kind:'reveal',id:table.sceneView.id})");
  await until(()=>player.run('table.sceneView.totals?.[0]===2'),'results on both clients');
  assert.equal(await player.run(vote(1)),false);
  assert.equal(await player.run(advance),false);
  assert.equal(await gm.run("table.sceneCommand({kind:'reveal',id:table.sceneView.id})"),false);
  const originalId=await gm.run('table.sceneView.id');
  assert.equal(await gm.run(advance),true);
  await until(()=>player.run("table.sceneView.title==='O cais' && table.campaign.sceneMemories?.length===2"),'new scene and journal');
  assert.equal(await gm.run(advance.replace('table.sceneView.id',JSON.stringify(originalId))),false);
  assert.deepEqual(await player.run("table.campaign.sceneMemories[0].totals"),[2,0]);
  assert.equal(await player.run("table.campaign.sceneMemories[0].choice"),1);
  assert.equal(await player.run("table.campaign.sceneMemories[0].nextTitle"),'O cais');
  assert.equal(await player.run("table.campaign.sceneMemories[0].nextId"),await player.run("table.sceneView.id"));
  assert.equal(await player.run("table.sceneView.participation"),0);
  assert.equal(await player.run("table.campaign.sceneMemories.some(m=>'mine' in m || 'note' in m || 'paths' in m)"),false);
  console.log('PASS private scripts, isolated ballots, GM branching and public journey');
  await gm.run("table.sceneCommand({kind:'close',id:table.sceneView.id})");
  const replay="table.sceneCommand({kind:'recap',pages:table.campaign.sceneMemories.map((m,i)=>({id:m.id,text:i?'Só na segunda':'O caminho da água',note:'Segredo'})),music:'/audio/sob-as-raizes.wav'})";
  assert.equal(await player.run(replay),false);
  assert.equal(await gm.run(replay),true);
  const turn="table.sceneCommand({kind:'turn',id:table.sceneView.id,from:0,direction:1})";
  for(const c of [gm,player,returned]){
    await until(()=>c.run("table.sceneView?.recap?.index===0"),'first page');
    assert.equal(await c.run("JSON.stringify(table.sceneView).includes('Só na segunda')||'note' in table.sceneView||!!table.sceneView.options.length"),false);
  }
  assert.equal(await player.run(turn),false);
  assert.equal(await player.run(vote(0)),false);
  assert.equal(await gm.run(advance),false);
  assert.equal(await gm.run(turn),true);
  assert.equal(await gm.run(turn),false);
  await until(()=>returned.run("table.sceneView?.text==='Só na segunda'"),'second page');
  const guest=await open('player','late-reader');
  await until(()=>guest.run("table.sceneView?.recap?.index===1"),'recap on join');
  assert.equal(await guest.run("table.chatMessages.some(m=>m.isWhisper)"),false);
  guest.w.destroy();
  assert.equal(await gm.run(turn.replace("from:0,direction:1","from:1,direction:-1")),true);
  await gm.run("table.sceneCommand({kind:'close',id:table.sceneView.id})");
  await until(()=>player.run("!table.sceneView"),'recap closed');
  assert.equal(await player.run('table.campaign.sceneMemories.length'),2);
  console.log('PASS recap privacy, late arrival, shared pages and journal integrity');
  await gm.run("table.runGmCommand({kind:'clock',mapId:table.campaign.activeMapId,title:'Guarda',steps:4})");
  await until(()=>player.run('table.campaign.storyClocks?.length===1'),'shared clock');
  await gm.run("table.runGmCommand({kind:'tick',id:table.campaign.storyClocks[0].id,delta:1})");
  await until(()=>player.run('table.campaign.storyClocks[0].filled===1'),'advance clock');
  await gm.run("table.runGmCommand({kind:'tick',id:table.campaign.storyClocks[0].id,delta:'remove'})");
  returned.w.destroy();
  console.log('PASS private ballots, reconnect, reveal, GM authority and map clock');
  const ready = async (cost, concentration = false) => {
    await player.run(`{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Teste de magia',attackFormula:'1d20+3',damageFormula:'1d6',damageType:'Fogo',range:'18m',actionCost:'Padrão',costMp:${cost},requiresConcentration:${concentration},diceSkin:'gold'},m.tokens[1])}`);
    await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'ready duel');
  };
  await ready(2);
  await gm.run('table.dismissDuel()');
  await until(()=>player.run('!table.activeDuel'),'cancel');
  assert.deepEqual(await player.run('[table.myCharacter.mp,table.campaign.combat.combatants[0].actionsRemaining]'),[6,1]);
  await ready(2);
  const spectator=await open('player');
  assert.equal(await spectator.run('table.activeDuel.phase'),'ready-attack');
  spectator.w.destroy();
  await Promise.all([gm.run('table.rollDuelAttack()'),gm.run('table.rollDuelAttack()')]);
  await until(()=>player.run('Boolean(table.counterspellPrompt)'),'counterspell');
  await gm.run('table.dismissCounterspellPrompt()');
  await until(()=>gm.run("table.activeDuel?.phase==='attack-result'"),'remote pass resumes');
  for (const client of [gm,player]) assert.deepEqual(await client.run('[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining]'),[4,0]);
  await gm.run('table.dismissDuel()');
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,mp:6}),combat:{...c.combat,combatants:c.combat.combatants.map(cb=>({...cb,actionsRemaining:1,actionAvailable:true}))}}))");
  await until(()=>player.run('!table.activeDuel && table.myCharacter.mp===6'),'next attack');
  await ready(5);
  await player.run('table.rollDuelAttack()');
  await until(()=>gm.run('Boolean(table.counterspellPrompt)'),'high level reaction');
  await gm.run("table.triggerCounterspellReaction('t1')");
  await until(()=>gm.run('Boolean(table.pendingManualRoll)'),'reaction die');
  await gm.run("Math.random=()=>0.01;table.executeManualRoll('normal')");
  await until(()=>player.run("table.activeDuel?.phase==='attack-result'"),'failed remote counter resumes');
  assert.deepEqual(await player.run('[table.myCharacter.mp,table.campaign.characters[1].mp,table.campaign.combat.combatants[1].reactionAvailable]'),[1,3,false]);
  await gm.run("table.dismissCounterspellPrompt(); table.dismissDuel()");
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,mp:6})),combat:{...c.combat,combatants:c.combat.combatants.map(cb=>({...cb,actionsRemaining:1,actionAvailable:true,reactionAvailable:true}))}}))");
  await until(()=>player.run('!table.activeDuel && !table.counterspellPrompt && table.myCharacter.mp===6'),'reset');
  await ready(2,true);
  await player.run('table.rollDuelAttack()');
  await until(()=>gm.run('Boolean(table.counterspellPrompt)'),'automatic counter');
  await gm.run("table.triggerCounterspellReaction('t1')");
  await until(()=>player.run('table.counterspellPrompt?.resolved?.countered && !table.activeDuel'),'countered on both clients');
  assert.deepEqual(await player.run('[table.myCharacter.mp,table.campaign.characters[1].mp,table.campaign.combat.combatants[0].actionsRemaining,table.campaign.combat.combatants[1].reactionAvailable]'),[4,3,0,false]);
  for (const client of [player,gm]) assert.equal(await client.run("Boolean(table.campaign.characters[0].concentratingSpell || table.campaign.combat.combatants[0].concentratingSpell)"),false);
  const second = await open('player','other-player');
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>({...h,gold:0,inventory:[],ownerPlayerId:i===1?'other-player':h.ownerPlayerId})), activeLootChest:{id:'shared',open:true,title:'Espólio',recipientIds:[c.characters[1].id],gold:11,items:[{id:'lot',itemId:c.compendium.items[0].id,quantity:2}]}}))");
  await until(()=>second.run("table.myCharacter && table.campaign.activeLootChest?.id==='shared'"),'second player ready');
  await until(()=>player.run("table.campaign.activeLootChest?.id==='shared'"),'shared chest');
  const claim = "table.claimChest({chestId:'shared',kind:'item',itemId:'lot'})";
  await Promise.all([player.run(claim),second.run(claim)]);
  await until(()=>gm.run('Boolean(table.campaign.activeLootChest.items[0].claimedBy)'),'claimed item');
  assert.equal(await gm.run('table.campaign.characters.flatMap(h=>h.inventory).reduce((n,i)=>n+i.quantity,0)'),2);
  await gm.run("table.claimChest({chestId:'shared',kind:'split'})");
  await until(()=>second.run('table.myCharacter.gold===11'),'selected gold');
  assert.equal(await player.run('table.myCharacter.gold'),0);
  for (let i = 1; i <= 5; i++) {
    const change = (index, value) => "table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i==="+index+"?{...h,gold:"+value+"}:h)}))";
    await Promise.all([player.run(change(0, i)), second.run(change(1, i+20))]);
    for (const client of [gm, player, second]) await until(()=>client.run("table.campaign.characters[0].gold==="+i+" && table.campaign.characters[1].gold==="+(i+20)), 'concurrent edits');
  }
  await Promise.all([
    player.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,gold:31})}))"),
    gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,mp:5})}))")
  ]);
  for (const client of [gm,player,second]) await until(()=>client.run('table.campaign.characters[0].gold===31 && table.campaign.characters[0].mp===5'),'same hero, distinct fields');
  await Promise.all([
    gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,attributes:{...h.attributes,for:19}})}))"),
    player.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,attributes:{...h.attributes,des:18}})}))")
  ]);
  for (const client of [gm,player,second]) await until(()=>client.run('table.campaign.characters[0].attributes.for===19 && table.campaign.characters[0].attributes.des===18'),'same hero, nested attributes');
  await Promise.all([
    gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.map((a,i)=>i?a:{...a,description:'Regra revisada em sessão'})}}))"),
    player.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,attributes:{...h.attributes,des:17}})}))")
  ]);
  for (const client of [gm,player,second]) await until(()=>client.run("table.campaign.compendium.abilities[0].description==='Regra revisada em sessão' && table.campaign.characters[0].attributes.des===17"),'rule and sheet both preserved');
  console.log('PASS simultaneous compendium and sheet edits, and Strength and Dexterity edits on one hero');
  console.log('PASS five simultaneous sheet edits on three clients');
  await gm.run("table.dismissCounterspellPrompt();table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,mp:6})),combat:{...c.combat,combatants:c.combat.combatants.map(cb=>({...cb,actionsRemaining:1,actionAvailable:true,reactionAvailable:true}))}}))");
  await until(()=>player.run('!table.counterspellPrompt && table.myCharacter.mp===6 && table.campaign.combat.combatants[0].actionsRemaining===1'),'fresh turn');
  await ready(2);
  await player.run('table.rollDuelAttack()');
  await until(()=>gm.run('Boolean(table.counterspellPrompt && table.activeDuel?.deferredCostCommitted)'),'paid reaction');
  player.w.destroy();
  player=await open('player');
  await until(()=>player.run('Boolean(table.counterspellPrompt && table.activeDuel?.deferredCostCommitted)'),'reconnected paid duel');
  await gm.run('table.dismissCounterspellPrompt()');
  await until(()=>player.run("table.activeDuel?.phase==='attack-result'"),'reconnected attack resolved');
  assert.deepEqual(await gm.run('[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining]'),[4,0]);
  console.log('PASS paid attack survives reconnect during counterspell');
  await gm.run("table.dismissDuel();table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,inspirationPoints:0}))}))");
  await until(()=>player.run('!table.activeDuel'),'closed duel');
  await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,combatants:c.combat.combatants.map(cb=>({...cb,actionsRemaining:1,actionAvailable:true}))}}))");
  await until(()=>player.run('table.campaign.combat.combatants[0].actionAvailable'),'duel action recovered');
  await player.run("Math.random=()=>0.99;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Golpe simultâneo',attackFormula:'1d20+99',damageFormula:'3',damageType:'Corte',range:'1m',actionCost:'Padrão',costMp:0,isWeaponAttack:true,diceSkin:'gold'},m.tokens[1])}");
  await until(()=>player.run("table.activeDuel?.phase==='ready-attack'"),'weapon ready');
  await player.run('table.rollDuelAttack()');
  for (const client of [gm,player]) await until(()=>client.run("table.activeDuel?.phase==='attack-result' && table.activeDuel.hitSuccess"),'weapon hit');
  for(const client of [gm,player]) await until(()=>client.run('table.activeBlackFlash?.badgeLabel==="20 NATURAL" && table.activeBlackFlash.id===table.activeDuel.criticalRevealId'),'black flash');
  console.log('PASS natural 20 triggered Black Flash on both clients');
  await player.run("Math.random=()=>0.7;void 0");
  await gm.run("table.dismissDuelReaction()");
  for (const client of [gm,player]) await until(()=>client.run("table.activeDuel?.defenderReactionDismissed"),'defender passes reaction');
  const duelId=await gm.run('table.activeDuel.id');
  const previousPv=await gm.run('table.campaign.characters[1].hp');
  const scoreFor=token=>gm.run("(()=>{const c=table.campaign,s=c.battleBooks?.find(b=>b.mapId===c.activeMapId)?.scores.find(s=>s.source==='"+token+"');return [s?.damage??0,s?.crits??0]})()");
  const [priorDamage,priorCrits]=await scoreFor('t0');
  await Promise.all([gm.run('table.rollDuelDamage()'),player.run('table.rollDuelDamage()')]);
  const impactCheck = "(()=>{const c=table.campaign, hits=c.combatLog.filter(e=>e.eventId==="+JSON.stringify(duelId)+" && e.category==='damage');return [hits.length,hits.length?(hits[0]?.vitality?.hpApplied ?? -hits[0]?.actualDamage):null,c.characters[1].hp,c.maps.flatMap(m=>m.tokens).find(t=>t.id==='t1').hp,c.rollLog.filter(r=>r.id===" + JSON.stringify('damage-roll-'+duelId) + ").length]})()";
  for (const client of [gm,player,second]) {
    await until(()=>client.run("table.activeDuel?.phase==='damage-result'"),'one damage roll settled');
    assert.equal(await client.run('table.activeDuel.resolvedDamageFormula'),'3');
    assert.deepEqual(await client.run(impactCheck),[0,null,previousPv,previousPv,0]);
  }
  await gm.run('table.dismissDuel()');
  await wait(800);
  for(const c of [gm,player,second])assert.equal(await c.run('table.pixelStrike'),null);
  for(const client of [gm,player,second])assert.deepEqual(await client.run(impactCheck),[1,-3,previousPv-3,previousPv-3,1]);
  assert.deepEqual(await scoreFor('t0'),[priorDamage+3,priorCrits+1]);
  assert.equal(await player.run("table.campaign.battleBooks"),undefined);
  const [priorArea]=await scoreFor('t1');
  console.log('PASS single credit for critical hit and private receipts');
  console.log('PASS simultaneous damage roll: one die result, one Chronicle entry, matching token and sheet HP before and after closing');
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,strikeLook:'aurora'}:i===0?{...h,strikeLook:'azar'}:h),maps:c.maps.map(m=>({...m,fogEnabled:false,darknessEnabled:false}))}))");
  await until(()=>player.run("table.campaign.characters[1].strikeLook==='aurora'"),'caster look saved');
  const beforeHp = await player.run('table.myCharacter.hp');
  await gm.run("table.startTacticalSavePrompt({kind:'aoe', title:'Concorrência',casterCharacterId:table.campaign.characters[1].id,strikeScene:'hammer-frost',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:100,damageType:'Contusão',damageFormula:'3',tokens:[table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.find(t=>t.id==='t0')]})");
  await until(()=>player.run("table.activeSavePrompt?.title==='Concorrência'"),'area save');
  await player.run("table.rollSavePromptTarget('t0')");
  await until(()=>player.run('Boolean(table.pendingManualRoll)'), 'save dice');
  await Promise.all([player.run("Math.random=()=>0.25;table.executeManualRoll('normal')"),gm.run("table.rollAllPendingSaveTargets()")]);
  await until(()=>gm.run("table.activeSavePrompt?.targets[0].applied"),'save applied');
  await wait(300);
  for (const client of [gm,player,second]) assert.equal(await client.run('table.campaign.characters[0].hp'),beforeHp-3);
  assert.equal((await scoreFor('t1'))[0],priorArea+3);
  console.log('PASS concurrent GM and player saves deal damage and credit caster once');
  await gm.run("table.dismissSavePrompt();table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,mp:6})),combat:{...c.combat,combatants:c.combat.combatants.map(cb=>({...cb,actionAvailable:true,actionsRemaining:1}))}}))");
  for(const client of [gm,player,second]){
    await until(()=>client.run("table.pixelStrike?.kind==='frost' && table.pixelStrike.melee==='hammer' && !table.pixelStrike.ranged && table.pixelStrike.damage===3"),'shared area film');
    assert.equal(await client.run('table.pixelStrike.heroLook'),'aurora');
    assert.equal(await client.run('table.pixelStrike.defenderLook'),'azar');
    await until(()=>client.run("table.campaign.combatLog.some(r=>r.saveResults&&r.eventId===table.strikeReels[0]?.id)"),'save linked to replay');
  }
  console.log('PASS spell with saving throw shares the selected ice hammer scene on all three clients');
  await until(()=>player.run('table.myCharacter.mp===6 && table.campaign.combat.combatants[0].actionAvailable'),'ready before stale attack');
  await ready(2);
  await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:1}}))");
  await until(()=>player.run('table.campaign.combat.currentTurnIndex===1'),'turn changed');
  await player.run('table.rollDuelAttack()');
  await wait(200);
  assert.deepEqual(await gm.run('[table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining,table.activeDuel.phase]'),[6,1,'ready-attack']);
  console.log('PASS stale attack costs no action or mana');
  await gm.run("table.dismissDuel();table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===c.activeMapId?{...m,gmMarkers:[{id:'private-loot',kind:'chest',title:'Bolsa escondida',x:2,y:2,lootGold:7,visibleToCharacterIds:[c.characters[0].id]}]}:m)}))");
  await until(()=>player.run("table.campaign.maps.some(m=>m.gmMarkers?.some(x=>x.id==='private-loot'))"),'privately discovered loot');
  await Promise.all([player.run("table.claimTreasureMarker('private-loot')"),player.run("table.claimTreasureMarker('private-loot')")]);
  await until(()=>gm.run("table.campaign.characters[0].gold===38 && !table.campaign.maps.some(m=>m.gmMarkers?.some(x=>x.id==='private-loot'))"),'private treasure awarded once');
  console.log('PASS individually discovered treasure collected once');
  await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===c.activeMapId?{...m,tokens:m.tokens.map(t=>({...t,elevationMeters:3}))}:m)}))");
  await until(()=>player.run('table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].elevationMeters===3'),'elevated heroes');
  await gm.run("table.triggerFallDamageCheck('t0');table.triggerFallDamageCheck('t1')");
  await until(()=>player.run("table.fallDamagePrompt?.tokenId==='t0'"),'first queued fall');
  const attemptTravel="table.runGmCommand(planTravel(table.campaign,'map-floresta',[table.campaign.characters[0].id],{x:9,y:6},'token-map').command).then(()=>'',e=>e.message)";
  assert.match(await gm.run(attemptTravel),/queda/);
  const preFall=await player.run('table.myCharacter.hp');
  const rollId='roll-'+await player.run('table.fallDamagePrompt.id');
  for (const client of [gm,player]) { await client.run('table.rollFallDamageNow()'); await until(()=>client.run('Boolean(table.pendingManualRoll)'),'fall dice'); }
  await Promise.all([gm.run("Math.random=()=>0;table.executeManualRoll('normal')"),player.run("Math.random=()=>0;table.executeManualRoll('normal')")]);
  for (const client of [gm,player,second]) {
    await until(()=>client.run("table.fallDamagePrompt?.tokenId==='t1'"),'next queued fall');
    // Fall dice are rolled on the server, independently of each renderer's RNG.
    const rolls=await client.run("table.campaign.rollLog.filter(r=>r.id==="+JSON.stringify(rollId)+")");
    assert.equal(rolls.length,1);
    const [fall]=rolls;
    assert.equal(fall.rolledDice.length,1);
    assert.equal(fall.rolledDice[0].sides,6);
    assert.equal(fall.total,fall.rolledDice[0].value);
    assert.ok(fall.total>=1 && fall.total<=6);
    assert.equal(await client.run('table.campaign.characters[0].hp'),preFall-fall.total);
  }
  console.log('PASS simultaneous falls queued, damage claimed once');
  await gm.run('table.dismissFallDamagePrompt()');
  // Start a fresh encounter after the previous scenario's authoritative fall update settles.
  await wait(1900);
  for (let round = 10; round < 13; round++) {
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,hp:0,deathSaves:{successes:0,failures:0}}),combat:{...c.combat,currentTurnIndex:0,round:"+round+",combatants:c.combat.combatants.map(cb=>({...cb,deathSaveRolledThisTurn:false,actionAvailable:true,actionsRemaining:1}))}}))");
    await gm.run("table.setDeathSaveManual(table.campaign.characters[0].id,{hp:0,successes:0,failures:0,dead:false,stabilized:false})");
    for (const client of [gm,player]) {
      await until(()=>client.run("table.campaign.combat.round==="+round+" && table.campaign.characters[0].hp===0"),'downed hero');
      await client.run('table.rollDeathSave(table.campaign.characters[0].id)');
      await until(()=>client.run('Boolean(table.pendingManualRoll)'), 'death die open');
    }
    const count = "table.campaign.rollLog.filter(r=>r.title.includes('Teste contra a Morte')).length";
    const before = await gm.run(count);
    await Promise.all([gm.run("Math.random=()=>0.99;table.executeManualRoll('normal')"),player.run("Math.random=()=>0;table.executeManualRoll('normal')")]);
    await until(()=>gm.run(count+"==="+(before+1)), 'one shared death roll');
    await wait(220);
    const outcome = "(()=>{const h=table.campaign.characters[0];return [h.hp,h.deathSaves.failures,table.campaign.combat.combatants[0].deathSaveRolledThisTurn]})()";
    const accepted = await gm.run(outcome);
    assert.ok(accepted[2] && ((accepted[0]===1 && accepted[1]===0) || (accepted[0]===0 && accepted[1]===2)));
    for (const client of [gm,player,second]) {
      assert.deepEqual(await client.run(outcome),accepted);
      assert.equal(await client.run(count),before+1);
    }
  }
  console.log('PASS three contested death saves: GM natural 20 vs player natural 1, one result and one shared log each round');
  await gm.run("table.setDeathSaveManual(table.campaign.characters[0].id,{hp:0,successes:0,failures:0,dead:false,stabilized:false});table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},maps:c.maps.map(m=>({...m,tokens:m.tokens.filter(t=>t.type!=='character' || t.referenceId!==c.characters[0].id)}))}))");
  await until(()=>second.run("table.campaign.characters[0].hp===0 && !table.campaign.maps.some(m=>m.tokens.some(t=>t.referenceId===table.campaign.characters[0].id))"),'missing rescue target');
  await second.run('table.assistDeathSave(table.myCharacter.id,table.campaign.characters[0].id)');
  await until(()=>second.run("table.tacticalAlert?.message.includes('mesmo mapa')"),'missing miniature blocks first aid');
  assert.equal(await gm.run('table.campaign.characters[0].hp'),0);
  console.log('PASS player cannot rescue an absent miniature');
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,gold:0,xp:0})),questLog:[{id:'quest-once',title:'Missão',status:'active',rewardGold:10,rewardXp:5,objectives:[]}],activeLootChest:{id:'loot-edit',title:'Baú',open:true,gold:4,items:[]}}))");
  for (const client of [gm,player,second]) await until(()=>client.run("table.campaign.questLog?.[0]?.id==='quest-once' && table.campaign.characters[1].gold===0"),'quest ready');
  await Promise.all([
    gm.run("table.runGmCommand({kind:'quest-complete',questId:'quest-once'})"),
    second.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,notes:'edição durante missão'}:h)}))")
  ]);
  await gm.run("table.runGmCommand({kind:'quest-complete',questId:'quest-once'})");
  for (const client of [gm,player,second]) await until(()=>client.run("table.campaign.questLog[0]?.rewardsDelivered && table.campaign.characters[1].gold===10 && table.campaign.characters[1].xp===5 && table.campaign.characters[1].notes==='edição durante missão'"),'single quest payment with concurrent edit');
  await Promise.all([
    second.run("table.claimChest({chestId:'loot-edit',kind:'gold'})"),
    player.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inventory:[...h.inventory,{id:'pack-edit',itemId:c.compendium.items[0].id,quantity:1,equipped:false}]})}))")
  ]);
  for (const client of [gm,player,second]) await until(()=>client.run("table.campaign.characters[1].gold===14 && table.campaign.characters[0].inventory.some(i=>i.id==='pack-edit')"),'loot and backpack edit both kept');
  await gm.run("table.dismissCounterspellPrompt();table.updateCampaign(prev=>{const c=fixture();c.id=prev.id;const cs={id:'counterspell',name:'Contramágica',actionType:'Reação',costMp:1};c.characters=c.characters.map((h,i)=>({...h,hp:8,mp:5,ownerPlayerId:i===0?'player':i===1?'other-player':undefined,customAbilities:i?[cs]:[]}));const m=c.maps.find(x=>x.id===c.activeMapId);m.terrainCells={};m.wallMeta={};m.gmMarkers=[];m.tokens=c.characters.slice(0,3).map((h,i)=>({id:'caster-'+i,type:'character',referenceId:h.id,name:h.name,faction:i?'enemy':'ally',size:1,x:i+1,y:1,hp:8,maxHp:10,defense:10,isHidden:false,activeConditionIds:[],color:'#fff'}));return c})");
  await until(()=>player.run("table.campaign.maps.flatMap(m=>m.tokens).some(t=>t.id==='caster-2') && table.myCharacter.mp===5"),'two reactors ready');
  const pushThreats = "table.enqueueOpportunityPrompts(['threat-a','threat-b'].map(id=>({id,reactorTokenId:'caster-0',targetTokenId:'caster-1',reactorName:id,targetName:'Alvo',reactorColor:'#fff',reactorType:'monster',attacks:[]})))";
  await player.run(pushThreats);
  for (const client of [gm,player,second]) await until(()=>client.run("table.opportunityQueueCount===2 && table.opportunityPrompt.id==='threat-a'"),'shared threats');
  await second.run('table.triggerOpportunityPrompt(null)');
  await wait(150);
  assert.equal(await gm.run('table.opportunityPrompt?.id'),'threat-a');
  await Promise.all([gm.run('table.triggerOpportunityPrompt(null)'),player.run('table.triggerOpportunityPrompt(null)')]);
  for (const client of [gm,player,second]) await until(()=>client.run("table.opportunityQueueCount===1 && table.opportunityPrompt.id==='threat-b'"),'stale click did not skip second enemy');
  player.w.destroy(); player=await open('player');
  await until(()=>player.run("table.opportunityPrompt?.id==='threat-b'"),'threat survives reconnect');
  await player.run('table.triggerOpportunityPrompt(null)');
  for (const client of [gm,player,second]) await until(()=>client.run('table.opportunityQueueCount===0'),'shared queue empty');
  console.log('PASS quest paid once, gold and backpack edit both preserved, two shared opportunity reactions survive concurrent pass and reconnect');

  await player.run("{const a=table.myCharacter,m=table.campaign.maps.find(m=>m.id===table.campaign.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'caster-0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Mísseis de teste',damageFormula:'1d4',damageType:'Arcano',range:'18m',actionCost:'Padrão',costMp:2,diceSkin:'gold'},m.tokens[1])}");
  await until(()=>second.run('table.counterspellPrompt?.reactors.length===2'),'both reactors offered');
  assert.match(await gm.run(attemptTravel),/Contramágica/);
  console.log('PASS travel waits for a pending fall and counterspell');
  await second.run('table.dismissCounterspellPrompt()');
  await until(()=>gm.run("table.counterspellPrompt?.reactors.length===1 && table.counterspellPrompt.reactors[0].tokenId==='caster-2'"),'individual pass retains other reactor');
  player.w.destroy();
  await gm.run('table.dismissCounterspellPrompt()');
  await until(()=>gm.run("table.activeDuel?.phase==='attack-result' && table.activeDuel.actionTitle==='Mísseis de teste'"),'auto-hit restored without caster window');
  player=await open('player');
  await until(()=>player.run("table.myCharacter?.mp===3 && table.activeDuel?.actionTitle==='Mísseis de teste'"),'returned caster sees paid missiles');
  console.log('PASS individual counterspell pass and paid spell survives loss of caster window');
  await gm.run("table.dismissDuel();table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>({...h,mp:5,knownAbilityIds:[],customAbilities:i===1?[{id:'escudo-teste',name:'Escudo',arcaneShieldReaction:true,actionType:'Reação',costMp:1}]:[]}))}))");
  await until(()=>player.run("!table.activeDuel && table.campaign.characters[1].customAbilities[0]?.id==='escudo-teste'"),'shield prepared');
  await player.run("{const c=table.campaign,a=table.myCharacter,m=c.maps.find(m=>m.id===c.activeMapId),def=m.tokens[1]; Math.random=()=>0.49; table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'caster-0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Vínculo de teste',attackFormula:'1d20 + '+(def.defense-10),damageFormula:'1d4',damageType:'Arcano',requiresConcentration:true,range:'18m',actionCost:'Livre',costMp:0,diceSkin:'gold'},def)}");
  await until(()=>player.run("table.activeDuel?.phase==='ready-attack'"),'attack before shield');
  await player.run('table.rollDuelAttack()');
  await until(()=>second.run("table.activeDuel?.phase==='attack-result' && table.activeDuel.defenderCanShieldReaction"),'shield can interrupt');
  await second.run('table.triggerDuelShieldReaction()');
  for(const client of [gm,player,second]) await until(()=>client.run("table.activeDuel?.reactionShieldApplied && !table.activeDuel.hitSuccess && !table.campaign.characters[0].concentratingSpell"),'blocked spell never started concentration');
  const claimId=await gm.run("table.campaign.characters[2].id");
  fs.writeFileSync(path.join(temp,'claim-id'),claimId);
  const requestHero="table.claimCampaignCharacter(table.campaign.characters[2].id)";
  // Advance both clocks past the heartbeat deadline. The two requests are replayed on fresh sockets.
  const originalConnections=await gm.run("table.connectedPlayers.filter(p=>p.role==='player').map(p=>p.socketId)");
  const sameInstant="(()=>{const now=Date.now,random=Math.random;try{Date.now=()=>"+(Date.now()+120000)+";Math.random=()=>.5;"+requestHero+"}finally{Date.now=now;Math.random=random}})()";
  await Promise.all([player.run(sameInstant),second.run(sameInstant)]);
  const checkClaims=async (client,code,label)=>{
    try{await until(()=>client.run(code),label);}
    catch(err){
      for(const peer of [gm,player,second])console.log(await peer.run("JSON.stringify([table.myPlayerId,table.isConnected,table.campaign.characters[2]?.ownerPlayerId,table.pendingRequests.map(r=>r.requesterPlayerId),table.connectedPlayers.map(p=>p.playerId),table.heroJoinFeedback,table.pendingHeroJoinRequest?.id,table.role,table.campaign.characters[2].id])"));
      throw err;
    }
  };
  await checkClaims(gm,"table.pendingRequests.filter(r=>r.type==='claim-hero').length===2",'two requests for one hero');
  const restoredConnections=await gm.run("table.connectedPlayers.filter(p=>p.role==='player').map(p=>p.socketId)");
  assert.equal(restoredConnections.length,2);
  assert.ok(restoredConnections.every(id=>!originalConnections.includes(id)),'both players reconnected');
  assert.equal(await gm.run("new Set(table.pendingRequests.filter(r=>r.type==='claim-hero').map(r=>r.id)).size"),2,'same-instant claims need separate ids');
  await gm.run("for(const r of table.pendingRequests.filter(r=>r.type==='claim-hero').sort((a,b)=>b.requesterPlayerId.localeCompare(a.requesterPlayerId))) table.resolvePlayerRequest(r.id,true)");
  for(const client of [gm,player,second]) await checkClaims(client,"table.campaign.characters[2].ownerPlayerId==='player' && !table.pendingRequests.some(r=>r.type==='claim-hero')",'first approved owner retained');
  await until(()=>player.run("table.myCharacter?.id===table.campaign.characters[2].id&&table.campaign.characters.filter(c=>c.ownerPlayerId==='player').length===1"),'approved character owns the only active seat');
  await until(()=>fs.existsSync(path.join(temp,'vault-writes')),'slow vault reached');
  fs.writeFileSync(path.join(temp,'release-write'),'ok');
  const vaultId=await gm.run("table.campaign.characters[2].vaultId");
  const vaultPath=path.join(temp,'campaign','characters',vaultId.replace(/[^a-zA-Z0-9_-]/g,'')+'.json');
  await until(()=>fs.existsSync(vaultPath)&&JSON.parse(fs.readFileSync(vaultPath,'utf8')).character.ownerPlayerId==='player','ownership on disk');
  await wait(1100); // Cover the debounced client mirror after the server copy has landed.
  assert.equal(JSON.parse(fs.readFileSync(vaultPath,'utf8')).character.ownerPlayerId,'player');
  assert.equal(fs.readFileSync(path.join(temp,'vault-writes'),'utf8'),'x');
  console.log('PASS shield prevents concentration and approving two claims preserves first owner during slow vault save');
  await gm.run("table.dismissDuel(); table.updateCampaign(prev => { const c=fixture(); c.id=prev.id; const m=c.maps.find(x=>x.id===c.activeMapId); c.combat.active=false; c.npcs=[{id:'caster-npc',name:'Oráculo',mp:3,maxMp:3,revealedToPlayers:true,combatEnabled:true}]; m.terrainCells={}; m.wallMeta={}; m.tokens=['caster','target'].map((id,i)=>({id,type:i?'monster':'npc',referenceId:i?'target':'caster-npc',name:id,x:2+i,y:2,size:1,hp:30,maxHp:30,defense:10,color:'#fff',activeConditionIds:[]})); return c; })");
  const npcBalance = "table.campaign.npcs.find(n=>n.id==='caster-npc')?.mp";
  await until(()=>player.run(npcBalance+'===3'),'NPC mana available');
  const npcAttack = "{const m=table.campaign.maps.find(m=>m.id===table.campaign.activeMapId); table.startCombatDuel({attackerTokenId:'caster',attackerName:'Oráculo',attackerColor:'#fff',actionTitle:'Centelha',attackFormula:'1d20+2',damageFormula:'1d4',damageType:'Fogo',actionCost:'Livre',costMp:3,range:'18m'},m.tokens[1]);}";
  await gm.run(npcAttack);
  await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'NPC aiming');
  await gm.run('table.dismissDuel()');
  assert.equal(await gm.run(npcBalance),3);
  await gm.run(npcAttack);
  await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'NPC attack ready');
  await gm.run('table.rollDuelAttack()');
  for (const client of [gm,player]) await until(()=>client.run(npcBalance+"===0 && table.activeDuel?.phase==='attack-result'"),'NPC paid exactly once');
  await gm.run('table.dismissDuel()');
  await gm.run(npcAttack);
  assert.equal(await gm.run('Boolean(table.activeDuel)'),false);
  assert.equal(await gm.run("table.spendNpcMana('caster-npc',1)"),false);
  assert.equal(await gm.run(npcBalance),0);
  console.log('PASS NPC mana: cancel, exact balance, multiplayer sync and insufficient mana');
  await gm.run(`table.updateCampaign(prev=>{
    const c=fixture();c.id=prev.id;
    const m=c.maps.find(x=>x.id===c.activeMapId);
    m.terrainCells={};m.gmMarkers=[];m.wallMeta={};
    const mon=c.compendium.monsters[0];mon.gridSize=1;
    c.savedEncounters=[{id:'secret',name:'Emboscada no cais',entries:[{monsterId:mon.id,count:2}]}];
    const a=c.characters[0];a.ownerPlayerId='player';
    m.tokens=[{id:'guard',referenceId:a.id,type:'character',name:a.name,x:2,y:2,hp:a.hp,maxHp:a.hp,size:1,color:'#fff',activeConditionIds:[]}];
    c.combat={active:true,currentTurnIndex:0,round:5,combatants:[{...m.tokens[0],id:'cb-guard',tokenId:'guard',effects:[],initiative:1,actionAvailable:false,actionsRemaining:0,remainingMoveMeters:2}]};
    return c;
  })`);
  await until(()=>player.run("table.campaign.combat.round===5 && table.campaign.combat.combatants[0]?.tokenId==='guard'"),'reinforcement setup');
  // The earlier transfer increments assignmentRevision. A stale fixture cannot undo it.
  // Put the player back on the guard through the same command used by the GM.
  const guard=await gm.run("table.campaign.characters[0].id");
  assert.notEqual(await player.run("table.myCharacter?.id"),guard,'stale fixture must not override approved transfer');
  await gm.run("table.runGmCommand({kind:'assign',socketId:table.connectedPlayers.find(p=>p.playerId==='player').socketId,characterId:table.campaign.characters[0].id})");
  await until(()=>player.run("table.myCharacter?.id===table.campaign.characters[0].id&&table.campaign.characters.filter(c=>c.ownerPlayerId==='player').length===1"),'GM reassigns guard before travel');
  assert.equal(await player.run("table.campaign.savedEncounters?.length||0"),0);
  const wave=await gm.run("({kind:'deploy',mapId:table.campaign.activeMapId,id:'test-wave',hidden:true,cells:[5,6].map(x=>({x,y:4,size:1,monsterId:table.campaign.compendium.monsters[0].id}))})");
  const sendWave=cmd=>"table.runGmCommand("+JSON.stringify(cmd)+").then(()=>true,()=>false)";
  assert.equal(await player.run(sendWave(wave)),false);
  assert.equal(await gm.run(sendWave({...wave,cells:[wave.cells[0],{...wave.cells[1],x:2,y:2}]})),false);
  assert.equal(await gm.run('table.campaign.combat.combatants.length'),1);
  assert.equal(await gm.run(sendWave(wave)),true);
  assert.equal(await gm.run(sendWave(wave)),false);
  await until(()=>gm.run("table.campaign.combat.combatants.length===3"),'GM sees both hidden arrivals');
  for(const user of [player,second])assert.equal(await user.run('table.campaign.combat.combatants.length'),1);
  await player.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,gold:357})}))");
  await until(()=>gm.run("table.campaign.characters[0].gold===357"),'concurrent sheet edit');
  assert.equal(await gm.run("table.campaign.savedEncounters?.[0]?.name"),'Emboscada no cais');
  await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:m.tokens.map(t=>({...t,isHidden:false}))})}))");
  for(const user of [gm,player,second]){
    await until(()=>user.run("table.campaign.combat.combatants.length===3"),'revealed initiative');
    assert.deepEqual(await user.run("(()=>{const c=table.campaign.combat,t=c.combatants[c.currentTurnIndex];return [c.round,t.tokenId,t.actionsRemaining,t.remainingMoveMeters]})()"),[5,'guard',0,2]);
  }
  console.log('PASS private encounter, atomic deployment, replay protection, concurrent sheet edit and same turn after reveal');
  const ride=await gm.run("planTravel(table.campaign,'map-floresta',[table.campaign.characters[0].id],{x:9,y:6},'token-map').command");
  assert.equal(await player.run(sendWave(ride)),false);
  await gm.run("(()=>{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId);const target=m.tokens.find(t=>t.id!=='guard');table.enqueueOpportunityPrompts([{id:'cross-road',reactorTokenId:target.id,targetTokenId:'guard',attacks:[]}])})()");
  await until(()=>gm.run("table.opportunityPrompt?.id==='cross-road'"),'final reaction before travel');
  assert.equal(await gm.run(sendWave(ride)),false);
  await gm.run('table.triggerOpportunityPrompt(null)');
  await until(()=>gm.run("table.opportunityQueueCount===0"),'travel unlocked');
  await player.run("window.prior=structuredClone(table.campaign);void 0");
  assert.equal(await gm.run(sendWave(ride)),true);
  assert.equal(await gm.run(sendWave(ride)),false);
  await until(()=>player.run("table.viewedMapId==='map-floresta' && table.myCharacter.tokenMapId==='map-floresta'"),'follow hero');
  // Deliver the sheet edit with a snapshot captured before crossing.
  await player.run("table.updateCampaign(c=>({...window.prior,characters:window.prior.characters.map((h,i)=>i?h:{...h,gold:366})}))");
  await until(()=>gm.run("table.campaign.characters[0].gold===366"),'sheet edit after crossing');
  for(const user of [gm,player,second]){
    await until(()=>user.run("table.campaign.activeMapId==='map-floresta' && table.campaign.characters[0].gold===366"),'reconciled travel');
    assert.equal(await user.run("table.campaign.maps.flatMap(m=>m.tokens).filter(t=>t.referenceId===table.campaign.characters[0].id).length"),1);
    assert.equal(await user.run("table.campaign.maps.find(m=>m.id==='map-floresta').tokens.find(t=>t.id==='guard').x"),9);
  }
  console.log('PASS travel, conflicting patch and arrival on three clients');
  console.log('PASS concurrent loot claim and selected gold recipients');
  console.log('PASS real multiplayer: cancellation, reconnect snapshot, GM double click, action and mana, remote pass, failed and successful counterspell');
}).then(()=>finish(0),e=>{console.error(e);finish(1)});
async function finish(code) {
  for(const w of BrowserWindow.getAllWindows()) w.destroy();
  if(server && server.exitCode===null){const exited=new Promise(r=>server.once('exit',r));server.kill();await exited;}
  app.exit(code);
}
