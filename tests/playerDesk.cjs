// Run with electron tests/playerDesk.cjs after build and build:server.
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
if(process.argv.includes('--still'))app.commandLine.appendSwitch('force-prefers-reduced-motion');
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
  if(process.argv.includes('--axe-critical')){
    const seed=await build({entryPoints:['tests/fixtures.ts'],platform:'node',format:'cjs',bundle:true,write:false});
    const fixturePath=path.join(temp,'seed.cjs');
    fs.writeFileSync(fixturePath,seed.outputFiles[0].text);
    const legacy=require(fixturePath).campaignFixture();
    const axe=legacy.compendium.items.find(i=>i.id==='item-machado-guerra');
    assert.equal(axe.critMultiplier,2);
    legacy.classicRulesRevision=1;
    axe.critMultiplier=3;
    legacy.compendium.items.push({...axe,id:'other-axe'});
    fs.mkdirSync(path.join(temp,'campaign','campaigns'),{recursive:true});
    fs.writeFileSync(path.join(temp,'campaign','campaigns','legacy.json'),JSON.stringify(legacy));
  }
  server = spawn(process.execPath,[path.resolve('dist-server/server.cjs')],{windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1',PORT:String(port), DISCOVERY_UDP_PORT:'0',CHRONICLES_DATA_DIR:path.join(temp,'campaign')}});
  await until(()=>fetch(url+'/api/campaign?version=4.0.0').then(r=>r.ok).catch(()=>false),'server');
  const reconnect = process.argv.includes('--music-return') || process.argv.includes('--reconnect') || process.argv.includes('--local-impacts');
  const sockets = new Set();
  let offline = false;
  const bridge = net.createServer(front => {
    if (offline) return front.destroy();
    const back = net.createConnection(port,'127.0.0.1');
    sockets.add(front);
    for (const side of [front,back]) {
      side.on('error',()=>side.destroy());
      side.on('close',()=>{sockets.delete(front);front.destroy();back.destroy();});
    }
    front.pipe(back).pipe(front);
  });
  if (reconnect) await new Promise(resolve=>bridge.listen(0,'127.0.0.1',resolve));
  const result = await build({stdin:{contents:"import React from 'react'; import {createRoot} from 'react-dom/client'; import {CampaignProvider} from './src/context/CampaignContext'; import {useCampaign} from './src/context/campaign/useCampaign'; import {campaignFixture} from './tests/fixtures'; import {Socket} from 'socket.io-client'; const emit=Socket.prototype.emit;Socket.prototype.emit=function(event,...args){if(window.dropInspire&&event==='duel:inspire')args[2]=()=>{window.inspireAck=true};if(window.deferVital&&event==='campaign:patch'){window.deferVital=false;const saved=structuredClone(args);window.releaseVital=()=>emit.call(this,event,...saved);return this;}if(window.csTest)window.reactionSocket=this;if(window.dropSpellReply && event==='spell:take')args[1]=()=>{window.lostSpell=true};return emit.call(this,event,...args)};import {PlayerCharacterSetupModal} from './src/components/PlayerCharacterSetupModal'; import {LocalNotesArchive} from './src/components/LocalNotesArchive';import {PlayerActionHUD} from './src/components/PlayerActionHUD'; import {TopHeader} from './src/components/TopHeader';import {SessionLink} from './src/components/SessionLink'; import {StrikeAudience} from './src/components/StrikeAudience'; import {CombatDuelOverlay} from './src/components/CombatDuelOverlay'; import {Vigil} from './src/components/Vigil'; import {SaveClue} from './src/components/FieldBook'; import {LootChestModal} from './src/components/LootChestModal';import {CharacterSheetModal} from './src/components/CharacterSheetModal'; import {EntitySheetHost} from './src/components/EntitySheetModal'; import {openEntitySheet} from './src/services/entityWindows';window.sheet=openEntitySheet; import {CompendiumModal} from './src/components/CompendiumModal'; import {RightSidebar} from './src/components/RightSidebar'; import {DialogueStage} from './src/components/stage/DialogueStage';import {FocusControl,SpellReviewHost} from './src/components/FocusControl';import {CinematicOverlays} from './src/components/CinematicOverlays';import {FallPanel} from './src/components/FallPanel';import {CounterspellPanel} from './src/components/CounterspellPanel';import {PolyhedralDiceOverlay} from './src/components/PolyhedralDiceOverlay';import {InitiativeCeremonyOverlay} from './src/components/InitiativeCeremonyOverlay'; import {InitiativeBar} from './src/components/InitiativeBar'; import {MapVisitProvider} from './src/components/stage/MapVisit'; import {StageCanvas} from './src/components/StageCanvas';import {InspectEntityModal} from './src/components/InspectEntityModal';import {makeParcel,vaultStock} from './src/shared/parcel';window.vaultStock=vaultStock;window.makeParcel=makeParcel;window.fixture=campaignFixture; import {QuestLogModal} from './src/components/QuestLogModal';import {PlayerLevelUpNotice} from './src/components/PlayerLevelUpNotice';import {SoundDesk} from './src/components/SoundboardModal';import {soundEngine} from './src/utils/soundEngine';if(window.soundTest){window.soundEngine=soundEngine;window.played=[];const orig=soundEngine.playSfxPreset.bind(soundEngine);soundEngine.playSfxPreset=k=>{window.played.push(k);orig(k)}}function Probe(){const [mix,setMix]=React.useState(true);window.setMix=setMix;const [archive,showArchive]=React.useState(false);window.closeArchive=()=>showArchive(false);window.table=useCampaign();if(window.delayed){const hits=table.floatingVfx.filter(v=>v.tokenId==='t1'&&v.afterDuel);if(hits.length)window.delayed.push([hits.length,!!table.activeDuel,hits[0].id])}return !window.table.inLobby?React.createElement(React.Fragment,null,React.createElement(SpellReviewHost),React.createElement(LootChestModal),window.focusGM&&table.campaign.characters[0]&&React.createElement(FocusControl,{hero:table.campaign.characters[0],sheet:true}),window.healTest&&React.createElement(CinematicOverlays),window.soundTest&&React.createElement(SoundDesk,{open:mix,setOpen:setMix,blocked:mix}),window.fallTest&&React.createElement(FallPanel),window.csTest&&React.createElement(CounterspellPanel),window.csTest&&React.createElement(PolyhedralDiceOverlay),window.seatTest&&!window.table.myCharacter&&React.createElement(PlayerCharacterSetupModal),window.turnTest&&React.createElement(InitiativeBar),window.openingTest&&React.createElement(InitiativeCeremonyOverlay),window.rankTest&&React.createElement(PlayerLevelUpNotice),window.tryQuests&&React.createElement(QuestLogModal,{onClose:()=>{window.tryQuests=false}}),window.gmRoster&&React.createElement(TopHeader,{activeModal:null,setActiveModal:()=>{}}),React.createElement(SessionLink,{onChronicle:()=>window.opened=true}),React.createElement(StrikeAudience),React.createElement(DialogueStage),(window.table.myCharacter||window.watchMap)?React.createElement('div',{className:'table-interior'}, React.createElement('main',{className:'fixed inset-0 flex overflow-hidden'},React.createElement(StageCanvas)),window.inspectTest&&React.createElement(InspectEntityModal),React.createElement(PlayerActionHUD,{onOpenNotesArchive:()=>showArchive(true)}),archive&&React.createElement(LocalNotesArchive,{onClose:window.closeArchive}),React.createElement(CombatDuelOverlay,{}),React.createElement(Vigil,{}),window.gearTest&&React.createElement(CharacterSheetModal,{onClose:()=>{}}),window.testSheet&&React.createElement(EntitySheetHost),window.rollEditor&&React.createElement(CompendiumModal,{mode:'rules',onClose:()=>{}}),(window.chatTest||window.testCombat)&&React.createElement(RightSidebar,{open:window.chatTest||window.drawer,onOpen:()=>{window.drawer=true;table.setSecretRoll(true)}}),table.activeHandout&&React.createElement(SaveClue,{clue:table.activeHandout})):null):null} createRoot(document.body.appendChild(document.createElement('div'))).render(React.createElement(CampaignProvider,null,React.createElement(MapVisitProvider,null,React.createElement(Probe))));",resolveDir:process.cwd()},jsx:'automatic',loader:{'.css':'empty'},bundle:true,platform:'browser',write:false,define:{'process.env.NODE_ENV':'"production"'}});
  const open = async (role, id = role) => {
    const w=new BrowserWindow({width:1366,height:820,show:false,webPreferences:{partition:'test-'+id,backgroundThrottling:false}});
    await w.loadURL((reconnect && role==='player' && id!=='late-ear' ? 'http://127.0.0.1:'+bridge.address().port : url)+'/api/network-info');
    const run=code=>w.webContents.executeJavaScript(code).catch(error=>{throw new Error(code,{cause:error});});
    await run("localStorage.setItem('rpg_role',"+JSON.stringify(role)+"); localStorage.setItem('rpg_player_id',"+JSON.stringify(id)+")");
    w.webContents.setAudioMuted(true);
    w.webContents.on('console-message',(_,level,message)=>{if(level>=3)console.log(message)});
    const css=fs.readdirSync('dist/assets').find(f=>f.endsWith('.css'));
    await run("document.body.replaceChildren();document.head.insertAdjacentHTML('beforeend','<link rel=stylesheet href=/assets/"+css+">');void 0");
    if(process.argv.includes('--shove')||process.argv.includes('--aid')||process.argv.includes('--stealth')||process.argv.includes('--carried')||process.argv.includes('--lamp')||process.argv.includes('--findings')||process.argv.includes('--traps')||process.argv.includes('--passage')||process.argv.includes('--cache')||process.argv.includes('--doors'))await run('window.watchMap=true');
    if(process.argv.includes('--music-return')||process.argv.includes('--foley')||process.argv.includes('--music-blend'))await run('window.soundTest=true;window.watchMap=true');
    if(!process.argv.includes('--shove')&&!process.argv.includes('--aid')&&!process.argv.includes('--stealth')&&!process.argv.includes('--carried')&&!process.argv.includes('--lamp')&&!process.argv.includes('--findings')&&!process.argv.includes('--traps')&&!process.argv.includes('--passage')&&!process.argv.includes('--cache')&&!process.argv.includes('--foley')&&!process.argv.includes('--fall-panel')&&!process.argv.includes('--touchdown')&&!process.argv.includes('--art')&&!process.argv.includes('--damage-type')&&!process.argv.includes('--panels'))await w.webContents.insertCSS('*:not(.v-pixel-strike){animation:none!important;transition:none!important}');
    if(process.argv.includes('--heal-detail')||process.argv.includes('--fate')||process.argv.includes('--rescue'))await run('window.healTest=true;window.csTest=true');
    if((process.argv.includes('--rescue')||process.argv.includes('--visit')||process.argv.includes('--opportunity'))&&role==='gm')await run('window.watchMap=true');
    if(process.argv.includes('--entrance')||process.argv.includes('--scene-clocks')||process.argv.includes('--radar')||process.argv.includes('--chain')||process.argv.includes('--aim-layout')||process.argv.includes('--route')||process.argv.includes('--signals'))await run('window.watchMap=true');
    if(process.argv.includes('--bookmarks')||process.argv.includes('--scene-cast'))await run('window.watchMap=true');
    if(process.argv.includes('--shove')||process.argv.includes('--gm-attack')||process.argv.includes('--save-roster')||process.argv.includes('--cues'))await run('window.watchMap=true;window.csTest=true');
    if(process.argv.includes('--seats'))await run(role==='gm'?'window.watchMap=true':'window.seatTest=true');
    if(process.argv.includes('--opening'))await run('window.openingTest=true;window.watchMap=true');
    if(process.argv.includes('--requested'))await run('window.watchMap=true;window.healTest=true');
    if(process.argv.includes('--fall-panel'))await run('window.fallTest=true');
    if(process.argv.includes('--map-press')||process.argv.includes('--reactors')||process.argv.includes('--paid-duel')||process.argv.includes('--counter-panel')||process.argv.includes('--heal-detail'))await run('window.csTest=true');
    if(process.argv.includes('--ground')||process.argv.includes('--visit')||process.argv.includes('--cluster')||process.argv.includes('--turn-guard')||process.argv.includes('--outcomes'))await run('window.turnTest=true');
    if(process.argv.includes('--ranks-up'))await run('window.rankTest=true;window.watchMap=true');
    if(reconnect && role==='gm')await run('window.gmRoster=true');
    if(process.argv.includes('--chain')||process.argv.includes('--aim-layout')||process.argv.includes('--ranged')||process.argv.includes('--melee')||process.argv.includes('--area-scene')||process.argv.includes('--outcomes'))await run("window.testCombat=true;window.drawer=false");
    if(process.argv.includes('--ticks')||process.argv.includes('--touchdown'))await run('window.turnTest=true;window.testCombat=true;window.drawer=false;window.watchMap=true');
    if(process.argv.includes('--scene-clocks')||process.argv.includes('--end-saves')||process.argv.includes('--effect-clock'))await run('window.turnTest=true;window.watchMap=true');
    if(process.argv.includes('--focus-review')&&role==='gm')await run('window.focusGM=true');
    await run(result.outputFiles[0].text);
    await until(()=>run('Boolean(window.table?.isConnected)'),role+' connected');
    await run('table.setInLobby(false)');
    return {run,w};
  };
  const gm=await open('gm'); let player=await open('player');
  if(process.argv.includes('--axe-critical')){
    assert.deepEqual(await gm.run("['item-machado-guerra','other-axe'].map(id=>table.campaign.compendium.items.find(i=>i.id===id)?.critMultiplier)"),[2,3]);
    assert.equal(await gm.run("table.campaign.classicRulesRevision"),2);
  }
  await gm.run(`table.updateCampaign(prev=>{
    const c=fixture();c.id=prev.id;
    const [a,b]=c.characters; a.ownerPlayerId='player'; a.mp=6; b.mp=6;
    a.customAbilities=[{id:'moon',name:'Luar',actionType:'Bônus',costMp:4,description:'Iluminar o caminho'},{id:'river',name:'Rio de sombras',actionType:'Padrão',costMp:4,description:'Véu de trevas'}];
    a.favoriteActionKeys=['slot-missing','slot-qab-moon'];
    b.customAbilities=[{id:'counterspell',name:'Contramágica',actionType:'Reação',costMp:3}];
    const m=c.maps.find(x=>x.id===c.activeMapId);
    m.terrainCells={}; m.wallMeta={}; m.gmMarkers=[];m.tokens=[a,b].map((h,i)=>({id:'t'+i,referenceId:h.id,type:'character',name:h.name,x:2+i,y:2,hp:h.hp,maxHp:h.hp,size:1,faction:i?'enemy':'ally',color:'#fff',activeConditionIds:[]}));
    if(${process.argv.includes('--foe')||process.argv.includes('--legend')}){
      Object.assign(m.tokens[1],{referenceId:'mon-esqueleto',name:'Esqueleto Guardião',type:'monster',hp:22,maxHp:22,defense:15,isHidden:false});
      c.compendium.monsters.find(m=>m.id==='mon-esqueleto').strikeFoe='dragon';
      m.darknessEnabled=false;m.fogEnabled=false;
    }
    c.combat={active:true,currentTurnIndex:0,round:1,combatants:m.tokens.map((t,i)=>({...t,id:'cb'+i,tokenId:t.id,effects:[],initiative:20-i,actionAvailable:true,actionsRemaining:1,reactionAvailable:true}))};return c;
  })`);
  await until(()=>player.run("table.myCharacter && table.campaign.combat.combatants[0]?.id==='cb0'"),'player hero');

  const {run,w}=player;
  fs.mkdirSync('release/previews',{recursive:true});
  const click=async sel=>{await until(()=>run('!!document.querySelector('+JSON.stringify(sel)+')'),sel);await run('document.querySelector('+JSON.stringify(sel)+').click()');await wait(120);};
  const shot=async (name,delay=300)=>{
    await w.webContents.capturePage();await wait(delay);const image=await w.webContents.capturePage();
    fs.writeFileSync('release/previews/'+name+'.png',image.toPNG());
  };
  if(process.argv.includes('--requested')){
    const ask="table.requestSkillCheck(table.campaign.compendium.skills[0].id,'Vigiar',12,{targetCharacterIds:[table.campaign.characters[0].id]})";
    const roll="Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Rolar Vigiar Agora'))";
    await gm.run("table.setActiveCharacterId(table.campaign.characters[0].id)");
    await gm.run(ask);
    await until(()=>run("!!"+roll),'manual test offer');
    await until(()=>gm.run("!!"+roll),'shared GM test');
    await gm.run(roll+".click()");
    await until(()=>gm.run("!!table.pendingManualRoll?.requestedTest"),'GM die open');
    await gm.run("table.setActiveCharacterId(table.campaign.characters[1].id)");
    await until(()=>gm.run("!table.pendingManualRoll&&table.activeSkillCheck.results.length===0"),'switching heroes cancels old die');
    console.log('PASS changing the selected hero dismisses the old die without rolling');
    await run(roll+".click()");
    await until(()=>run('!!table.pendingManualRoll?.requestedTest'),'open die');
    await gm.run('table.dismissSkillCheck()');
    await until(()=>run('!table.activeSkillCheck&&!table.pendingManualRoll'),'old die dismissed');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'late-player'}:h)}))");
    await until(()=>run("table.campaign.characters[1].ownerPlayerId==='late-player'"),'party ready');
    await gm.run("table.runGmCommand({kind:'challenge',action:'start',id:'ritual',title:'Portão',dc:13,successGoal:2,failureLimit:2})");
    await gm.run("(()=>{const c=table.campaign;table.requestSkillCheck('','Portão',13,{assignments:Object.fromEntries(c.characters.slice(0,2).map((h,i)=>[h.id,c.compendium.attributes[i].id])),challengeId:'ritual',isGroupCheck:true})})()");
    await until(()=>gm.run("document.querySelector('.check-portraits')?.innerText.includes('Fora da mesa')"),'GM sees disconnected participant');
    const late=await open('player','late-player');
    await until(()=>late.run("!!table.myCharacter&&!!table.activeSkillCheck"),'late join');
    await until(()=>gm.run("!document.querySelector('.check-portraits')?.innerText.includes('Fora da mesa')"),'reconnect removes warning');
    const action="Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Agora ('))";
    await until(()=>run("!!"+action),'assigned roll');
    await run(action+".click()");
    await until(()=>run('!!table.pendingManualRoll?.requestedTest'),'assigned die');
    await run("table.executeManualRoll('advantage')");
    await until(()=>gm.run('table.activeSkillCheck.results.length===1 && table.campaign.skillChallenges[0].attempts.length===1'),'one challenge attempt');
    late.w.destroy();
    await until(()=>gm.run("document.querySelector('.check-portraits')?.innerText.includes('Fora da mesa')"),'disconnect warning');
    const captureLedger=async file=>{
      await gm.w.webContents.capturePage();
      await wait(450);
      const bounds=await gm.run("(()=>{const r=document.querySelector('.check-ledger').getBoundingClientRect();return {x:Math.floor(r.left)-6,y:Math.floor(r.top)-6,width:Math.ceil(r.width)+12,height:Math.ceil(r.height)+12}})()");
      gm.w.webContents.invalidate();
      await wait(240);
      fs.writeFileSync('release/previews/'+file+'.png',(await gm.w.webContents.capturePage(bounds)).toPNG());
    };
    await captureLedger('check-absent');
    await gm.run("document.querySelector('.check-skip').click()");
    await until(()=>gm.run("!!document.querySelector('.check-excuse [aria-label^=Confirmar]')"),'confirmation');
    await gm.run("document.querySelector('.check-excuse [aria-label^=Confirmar]').click()");
    await until(()=>run("table.activeSkillCheck.targetCharacterIds.length===1"),'excused pending participant');
    assert.equal(await run('table.campaign.skillChallenges[0].attempts[0].rollId===table.campaign.rollLog[0].id'),true);
    assert.equal(await run('table.campaign.rollLog[0].rolledDice.filter(d=>d.sides===20).length'),2);
    await until(()=>gm.run("!!document.querySelector('.check-excuse [title^=Contar]')"),'direct decision');
    await gm.run("document.querySelector('.check-excuse [title^=Contar]').click()");
    await until(()=>run("table.campaign.skillChallenges[0].attempts[0].decision==='accepted'"),'score credited');
    await until(()=>gm.run("document.querySelector('.check-ledger')?.innerText.includes('No placar')&&document.querySelectorAll('.check-portraits li').length===1"),'updated GM roster');
    await captureLedger('check-ledger');
    console.log('PASS pending die closes, assigned challenge, reconnect, excused participant and linked receipt');
    return;
  }
  if(process.argv.includes('--shove')){
    const m="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId)";
    const actor="table.campaign.combat.combatants.find(b=>b.tokenId==='t0')";
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1},maps:c.maps.map(m=>m.id===c.activeMapId?{...m,darknessEnabled:false,fogEnabled:false,terrainCells:{'4,2':'wall'},elementalSurfaces:{'4,2':'fire'}}:m)}))");
    await until(()=>run(m+".terrainCells['4,2']==='wall'"),'wall');
    const choose=async fn=>{
      await fn("table.performCombatManeuver('shove','t0');void 0");
      await until(()=>fn("!!document.querySelector('.v-shove')"),'shove guide');
      await fn("document.querySelector('[data-voice-anchor=t1]').dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}));void 0");
    };
    await choose(run);
    await until(()=>run("document.querySelector('.v-shove').textContent.includes('parede')"),'wall preview');
    assert.ok(!await run("document.querySelector('.vs-roll')"));
    await click('.v-shove header button');
    assert.equal(await gm.run(actor+".bonusActionAvailable"),true);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===c.activeMapId?{...m,terrainCells:{}}:m)}))");
    await until(()=>run("!"+m+".terrainCells['4,2']"),'wall removed');
    await Promise.all([choose(run),choose(gm.run)]);
    for(const fn of [run,gm.run])await until(()=>fn("!!document.querySelector('.vs-roll')"),'chosen destination');
    assert.ok(await run("document.querySelector('.v-shove').innerText.includes('1 m')&&!!document.querySelector('.v-shove [data-contact=fire]')"));
    for(let i=0;i<4;i++){w.webContents.invalidate();await w.webContents.capturePage();await wait(170)}
    const b=await run("(()=>{const b=document.querySelector('.v-shove').getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-10),y:Math.max(0,Math.floor(b.top)-10),width:Math.ceil(b.width)+20,height:Math.ceil(b.height)+20}})()");
    const img=await w.webContents.capturePage();
    fs.writeFileSync('release/previews/empurrar164.png',img.crop(b).toPNG());
    fs.writeFileSync('release/previews/impacto164.png',img.toPNG());
    await Promise.all([run("document.querySelector('.vs-roll').click()"),gm.run("document.querySelector('.vs-roll').click()")]);
    for(const fn of [gm.run,run]){
      await until(()=>fn(actor+".bonusActionAvailable===false"),'one bonus');
      assert.equal(await fn("table.campaign.rollLog.filter(e=>e.title.startsWith('Empurrar ·')).length"),1);
      assert.ok(await fn("table.campaign.rollLog[0].details.includes('Empurrado')===("+m+".tokens[1].x===4)"));
    }
    for(const fn of [gm.run,run])assert.ok(await fn("document.querySelector('.vs-impact')?.dataset.moved===String("+m+".tokens[1].x===4)"));
    const win=await run("!!document.querySelector('.vs-result')")?w:gm.w;
    await until(async()=>{win.webContents.invalidate();await win.webContents.capturePage();return win.webContents.executeJavaScript("!!document.querySelector('.vs-result [data-winner=true]')")},'opposed dice settled');
    for(let i=0;i<3;i++){win.webContents.invalidate();await win.webContents.capturePage();await wait(160)}
    const box=await win.webContents.executeJavaScript("(()=>{const b=document.querySelector('.vs-result').closest('section').getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-10),y:Math.max(0,Math.floor(b.top)-10),width:Math.ceil(b.width)+20,height:Math.ceil(b.height)+20}})()");
    await win.webContents.capturePage();await wait(220);
    fs.writeFileSync('release/previews/disputa164.png',(await win.webContents.capturePage()).crop(box).toPNG());
    const result=await win.webContents.executeJavaScript("document.querySelector('.vs-result').innerText");
    assert.match(result,await run(m+".tokens[1].x===4")?/Empurrado 1 m/:/Alvo resistiu/);
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===0?{...h,gold:244}:h),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:m.tokens.map(t=>t.id!=='t1'?t:{...t,x:3,shoveRevision:undefined})}),combat:{...c.combat,combatants:c.combat.combatants.map(b=>b.tokenId!=='t0'?b:{...b,lastShoveId:undefined,bonusActionAvailable:true,bonusActionsRemaining:1})}}))");
    for(const fn of [gm.run,run])await until(()=>fn("table.campaign.characters[0].gold===244&&"+actor+".bonusActionAvailable===false&&table.campaign.rollLog[0].details.includes('Empurrado')===("+m+".tokens[1].x===4)"),'late sheet');
    console.log('PASS shove wall, cancel, preview, fire, scale, concurrent GM, result and displacement');return;
  }
  if(process.argv.includes('--aid')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'ally'}:h),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,darknessEnabled:false,fogEnabled:false,tokens:[m.tokens[0],{...m.tokens[1],faction:'ally'},...['Guarda de prata','Vigia do norte','Oculto'].map((name,i)=>({...m.tokens[1],referenceId:'mon-esqueleto',type:'monster',name,id:'guard'+i,x:2+2*(i%2),y:i===2?1:3,hp:10,faction:i===1?'enemy':'ally',isHidden:i===2}))]})}))");
    const witness=await open('player','ally');
    const tokens="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens";
    const helper="table.campaign.combat.combatants.find(b=>b.tokenId==='t0')";
    const ally=tokens+".find(t=>t.id==='t1')";
    await until(()=>witness.run("!!table.myCharacter&&!!document.querySelector('.map-miniature')"),'ally connected');
    const aid="table.performCombatManeuver('help','t0');void 0";
    await run(aid);
    await until(()=>run("document.querySelectorAll('.v-aid-roster button').length===2"),'two visible allies');
    assert.equal(await run("document.querySelectorAll('.v-aid-ring').length"),2);
    await click('.v-aid header button');
    assert.equal(await gm.run(helper+".actionsRemaining"),1);
    await Promise.all([run(aid),gm.run(aid)]);
    await until(()=>gm.run("!!document.querySelector('[data-ally=t1]')"),'GM aid');
    await wait(500);
    for(let i=0;i<4;i++){w.webContents.invalidate();await w.webContents.capturePage();await wait(160)}
    const b=await run("(()=>{const b=document.querySelector('.v-aid').getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-10),y:Math.max(0,Math.floor(b.top)-10),width:Math.ceil(b.width)+20,height:Math.ceil(b.height)+20}})()");
    fs.writeFileSync('release/previews/ajuda163.png',(await w.webContents.capturePage()).crop(b).toPNG());
    const chooseToken="for(const type of ['mousedown','mouseup','click'])document.querySelector('[data-voice-anchor=t1]').dispatchEvent(new MouseEvent(type,{bubbles:true,button:0}));void 0";
    await Promise.all([run(chooseToken),gm.run("document.querySelector('[data-ally=t1]').click()")]);
    for(const fn of [gm.run,run,witness.run]){
      await until(()=>fn(ally+".helpedNextAttack&&"+helper+".actionsRemaining===0&&!!document.querySelector('.v-aid-mark')"),'grant shared');
      assert.equal(await fn("table.campaign.combatLog.filter(e=>e.summary?.includes('concedeu vantagem')).length"),1);
    }
    await until(()=>witness.run("!!document.querySelector('.v-aid-notice')"),'personal HUD');
    assert.ok(!await run("!!document.querySelector('.v-aid-notice')"));
    await gm.run("window.preStrike=structuredClone("+ally+");table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:c.combat.combatants.findIndex(b=>b.tokenId==='t1')}}))");
    await until(()=>witness.run("table.campaign.combat.combatants[table.campaign.combat.currentTurnIndex].tokenId==='t1'"),'ally turn');
    const attack="{const c=table.campaign,a=table.myCharacter,m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t1',attackerName:a.name,attackerColor:'#fff',actionTitle:'Corte',attackFormula:'1d20+5',damageFormula:'1d6',damageType:'Cortante',range:'Corpo a Corpo (1,5m)',actionCost:'Padrão',costMp:0,diceSkin:'gold'},m.tokens.find(t=>t.id==='guard1'))};void 0";
    for(const cancel of [true,false]){
      await witness.run(attack);
      await until(()=>witness.run("table.activeDuel?.phase==='ready-attack'"),'attack');
      assert.match(await witness.run("JSON.stringify(table.activeDuel.situationalModifiers)"),/Ajudar/);
      if(cancel){
        await witness.run("table.dismissDuel()");
        await until(()=>gm.run('!table.activeDuel'),'dismiss');
        assert.ok(await run(ally+'.helpedNextAttack'));
        await wait(250);
      }else await witness.run("table.rollDuelAttack()");
    }
    for(const fn of [gm.run,run,witness.run])await until(()=>fn(ally+".aidRevision===2&&!document.querySelector('.v-aid-mark')"),'aid spent');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===0?{...h,gold:1551}:h),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:m.tokens.map(t=>t.id==='t1'?window.preStrike:t)})}))");
    for(const fn of [gm.run,run,witness.run])await until(()=>fn("table.campaign.characters[0].gold===1551&&"+ally+".aidRevision===2&&!document.querySelector('.v-aid-notice')"),'stale edit');
    await gm.run("table.dismissDuel()");
    await until(()=>run("!table.activeDuel"),'close attack');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,round:2,currentTurnIndex:c.combat.combatants.findIndex(b=>b.tokenId==='t0'),combatants:c.combat.combatants.map(b=>({...b,actionsRemaining:1,actionAvailable:true}))}}))");
    await until(()=>run("table.campaign.combat.round===2"),'next round');
    await run(aid);
    await until(()=>run("!!document.querySelector('[data-ally=guard0]')"),'non-default choice');
    await run("document.querySelector('[data-voice-anchor=guard0]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2}))");
    await until(()=>run("!table.pendingAid"),'right click');
    assert.equal(await gm.run(helper+".actionsRemaining"),1);
    await run(aid);
    await click('[data-ally=guard0]');
    await until(()=>gm.run(tokens+".some(t=>t.id==='guard0'&&t.helpedNextAttack)"),'non-default ally gets help');
    assert.ok(!await run(ally+".helpedNextAttack"));
    console.log('PASS aid choice, visibility, GM race, two players, HUD, cancel, one attack, stale sheet, right click and NPC');return;
  }
  if(process.argv.includes('--stealth')){
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,fogEnabled:false,darknessEnabled:true,terrainCells:{'2,3':'cover'},tokens:[m.tokens[0],...['Vigia do norte','Lobo cinzento'].map((name,i)=>({...m.tokens[1],type:'monster',name,id:'t'+(1+i),x:6+i,y:3+i,hp:10,activeConditionIds:[],isHidden:false}))]})}))");
    await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).darknessEnabled"),'shadow');
    const hide="table.performCombatManeuver('hide','t0');void 0";
    await Promise.all([gm.run(hide),run(hide)]);
    for(const fn of [gm.run,run])await until(()=>fn("!!table.pendingManualRoll"),'open stealth');
    const roll="table.executeManualRoll('normal');void 0";
    await Promise.all([run(roll),gm.run(roll)]);
    for(const fn of [gm.run,run])await until(()=>fn("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].stealthRevision===1"),'stealth result');
    await wait(500);
    assert.equal(await run("table.campaign.rollLog.filter(e=>e.title.startsWith('Esconder-se')).length"),1);
    for(const fn of [gm.run,run])assert.ok(await fn("table.campaign.combat.combatants.some(b=>b.tokenId==='t0'&&b.actionsRemaining===0&&!b.actionAvailable&&b.bonusActionAvailable)"));
    const select="document.querySelector('[data-voice-anchor=t0]').dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}))";
    for(const fn of [gm.run,run]){
      await fn("table.dismissRollOverlay()");
      await fn(select);await wait(230);
      if(!await fn("!!document.querySelector('.v-stealth')"))await fn(select);
      await until(()=>fn("!!document.querySelector('.v-stealth')"),'stealth menu');
      await fn("document.querySelector('.v-stealth').closest('details').open=true;document.querySelector('.v-stealth').scrollIntoView({block:'center'})");
    }
    assert.equal(await run("document.querySelectorAll('.vw-list>button').length"),0);
    assert.equal(await gm.run("document.querySelectorAll('.vw-list>button').length"),2);
    for(let i=0;i<8;i++){gm.w.webContents.invalidate();await gm.w.webContents.capturePage();await wait(180)}
    const b=await gm.run("(()=>{const b=document.querySelector('.v-stealth').getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-8),y:Math.max(0,Math.floor(b.top)-8),width:Math.ceil(b.width)+16,height:Math.ceil(b.height)+16}})()");
    fs.writeFileSync('release/previews/furtivo162.png',(await gm.w.webContents.capturePage()).crop(b).toPNG());
    await wait(2550);
    await gm.run("document.querySelector('.vw-list>button').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))");
    await until(()=>gm.run("!!document.querySelector('.v-watch-trace')"),'local trace');
    assert.ok(!await run("!!document.querySelector('.v-watch-trace')"));
    for(let i=0;i<3;i++){gm.w.webContents.invalidate();await gm.w.webContents.capturePage();await wait(160)}
    fs.writeFileSync('release/previews/vigia162.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("document.querySelector('.vw-list>button').click()");
    await until(()=>gm.run("!document.querySelector('.v-watch-trace')"),'closed trace');
    await run("document.querySelector('.v-stealth>button').click()");
    const actor="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.find(t=>t.id==='t0')";
    for(const fn of [gm.run,run]){
      await until(()=>fn(actor+".stealthRevision===2&&"+actor+".stealthTotal==null"),'manual reveal');
      assert.ok(await fn("!!document.querySelector('.v-veil-break')"));
    }
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,round:2,combatants:c.combat.combatants.map(b=>({...b,actionAvailable:true,actionsRemaining:1,bonusActionAvailable:true,bonusActionsRemaining:1}))}}))");
    await until(()=>run("table.campaign.combat.round===2"),'new round');
    await run(hide);
    await until(()=>run("!!table.pendingManualRoll"),'player test');
    await run(roll);
    await until(()=>gm.run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].stealthRevision===3"),'player only roll');
    assert.equal(await gm.run("table.campaign.rollLog[0].rollerRole"),'player');
    const strike="{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Flecha da noite',attackFormula:'1d20+99',damageFormula:'1d6',damageType:'Perfurante',range:'18m',actionCost:'Livre',costMp:0,diceSkin:'gold'},m.tokens[1])};void 0";
    await gm.run("window.oldAmbush=structuredClone("+actor+");void 0");
    await run(strike);
    await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'ambush');
    await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'GM sees prepared ambush');
    await run("table.dismissDuel()");
    for(const fn of [gm.run,run]){
      await until(()=>fn("!table.activeDuel"),'cancel ambush');
      assert.ok(await fn(actor+".stealthTotal!=null&&"+actor+".stealthRevision===3"));
    }
    await wait(180);
    await run(strike);
    await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'ambush retry');
    assert.ok(await gm.run(actor+".stealthTotal!=null"));
    await run("table.rollDuelAttack()");
    for(const fn of [gm.run,run])await until(()=>fn(actor+".stealthRevision===4&&"+actor+".stealthTotal==null"),'attack reveal');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,gold:1432}),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:m.tokens.map(t=>t.id==='t0'?window.oldAmbush:t)})}))");
    for(const fn of [gm.run,run]){
      await until(()=>fn("table.campaign.characters[0].gold===1432&&"+actor+".stealthRevision===4&&"+actor+".stealthTotal==null"),'stale sheet keeps reveal');
    }
    console.log('PASS simultaneous stealth, private trace, manual reveal, player second turn, cancel, attack reveal, late edit');return;
  }
  if(process.argv.includes('--carried')){
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:[...c.compendium.items,{...c.compendium.items[0],id:'brand',name:'Tocha de breu',lightMode:'shared',lightRadiusMeters:6},{...c.compendium.items[0],id:'wick',name:'Lanterna dos vigias',lightMode:'shared',lightRadiusMeters:9}],abilities:[...c.compendium.abilities,{...c.compendium.abilities[0],id:'night',name:'Olhos da noite',actionType:'Passiva',lightMode:'personal-darkvision',lightRadiusMeters:18}]},characters:c.characters.map((h,i)=>i===0?{...h,inventory:[{itemId:'brand',quantity:1},{itemId:'wick',quantity:1}],knownAbilityIds:['night']}:i===1?{...h,ownerPlayerId:'witness',knownAbilityIds:[]}:h),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,fogEnabled:false,darknessEnabled:true,weather:'rain',weatherEffectsEnabled:true,terrainCells:{'4,2':'wall'}})}))");
    const witness=await open('player','witness');
    await until(()=>witness.run("!!table.myCharacter&&!!document.querySelector('.map-miniature')"),'second player');
    await click('.vc-shortcut > button');
    const cmd="table.chooseLight({mapId:table.campaign.activeMapId,tokenId:'t0',revision:0,source:'item:brand'})";
    assert.ok(await witness.run(cmd));
    assert.ok(await run(cmd.replace('item:brand','lantern')));
    const torch='[data-source="item:brand"]';
    await click(torch);
    const pool="document.querySelector('[data-pool=fire]')";
    await until(()=>witness.run("!!"+pool),'visible torch');
    assert.ok(await run("document.querySelector('.vc-reach').innerText.includes('18 m')"));
    assert.ok(await run("document.querySelector('.vc-reach').innerText.includes('3 m')"));
    assert.ok(await run(pool+".style.clipPath.startsWith('polygon(')"));
    assert.ok(await witness.run("!document.querySelector('[data-pool=personal]')"));
    assert.ok(await run(cmd.replace('item:brand','none')));
    for(let i=0;i<5;i++){w.webContents.invalidate();await w.webContents.capturePage();await wait(170)}
    const b=await run("(()=>{const b=document.querySelector('.vc-shortcut aside').getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-8),y:Math.max(0,Math.floor(b.top)-8),width:Math.ceil(b.width)+16,height:Math.ceil(b.height)+60}})()");
    fs.writeFileSync('release/previews/tocha160.png',(await w.webContents.capturePage()).crop(b).toPNG());
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='brand'?{...i,lightRadiusMeters:10}:i)}}))");
    await until(()=>run("document.querySelector('.vc-reach').innerText.includes('5 m')"),'live compendium');
    await Promise.all([gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,gold:1234})}))"),click('[data-source="item:wick"]')]);
    await until(()=>run("table.myCharacter.gold===1234&&document.querySelector('.vc-reach').innerText.includes('4,5 m')"),'concurrent source');
    await click('[data-source=none]');
    await until(()=>witness.run("!document.querySelector('[data-pool=light]')"),'extinguished');
    assert.ok(await run("!!document.querySelector('[data-pool=personal]')"));
    w.setContentSize(800,500);
    await wait(380);
    assert.ok(await run("(()=>{const r=document.querySelector('.vc-shortcut aside').getBoundingClientRect();return r.x>=0&&r.y>=0&&r.bottom<=innerHeight&&r.right<=innerWidth})()"));
    const select="document.querySelector('[data-voice-anchor=t0]').dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}))";
    await gm.run(select);await wait(160);
    await gm.run(select);
    await until(()=>gm.run("!!document.querySelector('.token-command-group .vc-light')"),'GM token illumination menu');
    await gm.run("document.querySelector('.token-command-group .vc-light').closest('details').open=true");
    await gm.run("document.querySelector('.token-command-group [data-source=lantern]').click()");
    await until(()=>run("document.querySelector('.vc-reach').innerText.includes('4,5 m')"),'GM lantern');
    console.log('PASS torch and personal sight, privacy, ownership, compendium update, simultaneous sheet edit, power');return;
  }
  if(process.argv.includes('--lamp')){
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1.5},characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'watcher'}:h),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,fogEnabled:false,darknessEnabled:true,weather:'rain',weatherEffectsEnabled:true,terrainCells:{'6,3':'wall','6,4':'wall','6,5':'wall','4,6':'wall','3,6':'wall'},gmMarkers:[{id:'bonfire',kind:'light',x:4,y:4,title:'Braseiro da vigília',revealed:false,visibleToCharacterIds:[c.characters[0].id],lightRadiusMeters:9},{id:'gate',kind:'door',x:6,y:4,title:'Portão',doorState:'closed',revealed:true}]})}))");
    const watcher=await open('player','watcher');
    const halo="document.querySelector('[data-light=bonfire]')";
    const lamp="document.querySelector('[data-map-light=bonfire]')";
    await until(()=>watcher.run("!!table.myCharacter&&!!document.querySelector('.map-miniature')"),'watcher');
    await until(()=>run("!!"+halo),"private light");
    assert.equal(await watcher.run('!!'+halo),false);
    await gm.run(lamp+".dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))");
    await until(()=>gm.run("!!document.querySelector('.vl-editor')"),'editor');
    const press=async sel=>{await gm.run('document.querySelector('+JSON.stringify(sel)+').click()');await wait(150)};
    await press('.vl-tints [aria-label=Lua]');
    await press('.vl-editor nav button:last-child');
    await press('.vl-editor input[type=checkbox]');
    assert.equal(await run(halo+'.dataset.motion'),'flame');
    assert.equal(await gm.run("document.querySelector('.vl-map strong').innerText"),'4,5 m');
    const snap=async(name)=>{
      for(let i=0;i<5;i++){gm.w.webContents.invalidate();await gm.w.webContents.capturePage();await wait(170)}
      const b=await gm.run("(()=>{const b=document.querySelector('.marker-panel').getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-85),y:Math.max(0,Math.floor(b.top)-8),width:Math.ceil(b.width)+94,height:Math.ceil(b.height)+16}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await gm.w.webContents.capturePage()).crop(b).toPNG());
    };
    await snap('luz159');
    const view=async i=>{
      await gm.run("(()=>{const select=document.querySelector('.vl-editor select');select.selectedIndex="+i+";select.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await wait(180);
    };
    await view(1);
    assert.ok(await gm.run("document.querySelector('.vl-editor p').textContent.includes('visão pessoal')"));
    await view(2);
    assert.ok(await gm.run("document.querySelector('.vl-editor p').textContent.includes('oculta')"));
    await snap('visao159');
    await view(0);
    await press('.vl-editor footer button:last-child');
    await until(()=>run(halo+"?.dataset.motion==='pulse'&&!"+lamp),'scenery');
    assert.ok(await run(halo+".style.clipPath.startsWith('polygon(')"));
    assert.ok(await run("!document.querySelector('[data-map-light=bonfire]')"));
    assert.equal(await watcher.run("!!"+halo),false);
    await press('.vl-editor header button');
    await until(()=>run('!'+halo),'extinguished');
    await press('.vl-editor header button');
    await until(()=>run('!!'+halo),'lit again');
    await press('.vf-heroes button:nth-child(2)');
    await until(()=>watcher.run("!!"+halo),'shared access');
    gm.w.setContentSize(800,500);await wait(400);
    assert.ok(await gm.run("(()=>{const p=document.querySelector('.marker-panel'),b=p.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight&&p.scrollWidth<=p.clientWidth})()"));
    await gm.run("document.querySelector('.marker-panel').scrollTop=2000");
    await wait(140);
    assert.ok(await gm.run("document.querySelector('.vf-heroes').getBoundingClientRect().bottom<=innerHeight"));
    console.log('PASS light privacy, rain, staged settings, wall clipping, pulse, scenery, power and sharing');return;
  }
  if(process.argv.includes('--findings')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'witness'}:h),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,fogEnabled:true,revealedCells:['2,2','3,2','5,3','3,3','6,5','2,5'],darknessEnabled:false,gmMarkers:[{id:'arch',kind:'secret',x:5,y:3,title:'Arco do crepúsculo',description:'Uma oferenda na soleira.',revealed:false,perceptionDc:14},{id:'moss',kind:'trap',x:3,y:3,title:'Piso de musgo',revealed:false,perceptionDc:14},{id:'vault',kind:'chest',x:6,y:5,title:'Cofre da abadessa',revealed:true},{id:'foyer',kind:'door',doorState:'locked',x:2,y:5,title:'Portão de ferro',revealed:true},{id:'mist',kind:'item',x:11,y:10,title:'Velado',revealed:false,perceptionDc:10}]})}))");
    const witness=await open('player','witness');
    await until(()=>witness.run("!!table.myCharacter&&!!document.querySelector('.vf-compass')"),'second observer');
    await run("table.sendRoll({title:'Teste de Percepção',total:14,rollerName:table.myCharacter.name,rollerRole:'player',individualRolls:[],formula:'1d20'},false)");
    await until(()=>run("document.querySelector('.vf-compass b')?.textContent==='2'"),'private markers');
    await click('.vf-compass');
    await witness.run("document.querySelector('.vf-compass').click()");
    await gm.run("document.querySelector('.vf-compass').click()");
    const count="document.querySelectorAll('[data-find]').length";
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,gold:876})}))");
    await until(()=>run("table.myCharacter.gold===876"),'sheet patch during map index');
    await until(()=>gm.run(count+"===5"),'all GM markers');
    assert.equal(await witness.run(count),2);
    assert.equal(await run(count),4);
    assert.equal(await run("table.campaign.maps.some(m=>m.gmMarkers?.some(d=>d.id==='mist'))"),false);
    for(let i=0;i<5;i++){w.webContents.invalidate();await w.webContents.capturePage();await wait(160)}
    const b=await run("(()=>{const b=document.querySelector('.vf-findings').getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-9),y:Math.max(0,Math.floor(b.top)-8),width:Math.ceil(b.width)+18,height:Math.ceil(b.height)+60}})()");
    fs.writeFileSync('release/previews/descobertas158.png',(await w.webContents.capturePage()).crop(b).toPNG());
    await run("(()=>{const input=document.querySelector('.vf-findings input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'crepusculo');input.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await until(()=>run(count+"===1"),'accent-insensitive');
    await click('[data-find=arch]');
    await until(()=>run("document.querySelector('.marker-panel')?.innerText.includes('oferenda')&&!!document.querySelector('.signal-return')"),'inspect and return');
    await click('.signal-return');
    assert.equal(await run("!!document.querySelector('.marker-panel')"),false);
    await gm.run("document.querySelector('[data-find=moss]').click()");
    await until(()=>gm.run("!!document.querySelector('.vf-test button')"),'group test');
    await gm.run("Math.random=()=>.99;document.querySelector('.vf-test button').click()");
    await until(()=>witness.run("!!document.querySelector('[data-find=moss]')"),'new discovery on second player');
    assert.equal(await gm.run("document.querySelectorAll('.vf-test [data-pass]').length"),1);
    for(let i=0;i<4;i++){gm.w.webContents.invalidate();await gm.w.webContents.capturePage();await wait(160)}
    await gm.run("document.querySelector('.marker-panel').getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect.getTiming().iterations)).forEach(a=>a.finish())");
    await wait(300);
    const box=await gm.run("(()=>{const b=document.querySelector('.marker-panel').getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-9),y:Math.max(0,Math.floor(b.top)-8),width:Math.ceil(b.width)+18,height:Math.ceil(b.height)+16}})()");
    fs.writeFileSync('release/previews/grupo158.png',(await gm.w.webContents.capturePage()).crop(box).toPNG());
    await gm.run("document.querySelector('.vf-heroes button').click()");
    await until(()=>run("!document.querySelector('[data-map-trap=moss]')"),'visibility withdrawn');
    w.setContentSize(800,500);await wait(450);
    await click('.vf-compass');
    assert.ok(await run("(()=>{const r=document.querySelector('.vf-findings').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"));
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
    await until(()=>run("!document.querySelector('.vf-findings')"),'Escape closes index');
    console.log('PASS discoveries, fog, personal awareness, private index, search, focus, return, group roll');return;
  }
  if(process.argv.includes('--traps')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,inspirationPoints:0,hasInspiration:false})),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,fogEnabled:false,darknessEnabled:false,gmMarkers:[{id:'plate',kind:'trap',title:'Lajes do ossuário',description:'Há um fio de cobre entre as lajes. Ele desaparece numa fenda na pedra.',x:3,y:3,revealed:true,trapDc:14,disarmDc:12},{id:'late',kind:'trap',title:'Espinhos',x:2,y:5,revealed:false,trapDamageFormula:'2'},{id:'early',kind:'trap',title:'Runas',x:2,y:4,revealed:false,trapDamageFormula:'2'}]})}))");
    const snap=async(c,name)=>{
      await until(()=>c.run("!!document.querySelector('[data-map-trap=plate]')"),'plate');
      await c.run("document.querySelector('[data-map-trap=plate]').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))");
      for(let i=0;i<5;i++){c.w.webContents.invalidate();await c.w.webContents.capturePage();await wait(150)}
      const b=await c.run("(()=>{const b=document.querySelector('.vt-trap').parentElement.getBoundingClientRect();return {x:Math.max(0,Math.floor(b.left)-82),y:Math.max(0,Math.floor(b.top)-8),width:Math.ceil(b.width)+92,height:Math.ceil(b.height)+16}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await c.w.webContents.capturePage()).crop(b).toPNG());
    };
    await snap(player,'armadilha157');await snap(gm,'mecanismo157');
    assert.equal(await run("!!document.querySelector('[data-map-trap=early]')"),false);
    const query="table.disarmTrap({mapId:table.campaign.activeMapId,id:'plate',revision:0,dc:12})";
    const outcomes=await run('Promise.all(['+query+','+query+'])');
    assert.equal(outcomes.filter(r=>r.die).length,1,JSON.stringify(outcomes));
    await until(()=>gm.run("table.campaign.combat.combatants[0].actionsRemaining===0"),'cost');
    if(!outcomes.find(r=>r.die).passed){
      await until(()=>gm.run("table.activeSavePrompt?.kind==='trap'"),'failure triggers');
      await gm.run("table.dismissSavePrompt()");
      await until(()=>run("!table.activeSavePrompt"),'closed');
    }
    const path="table.checkFloor({mapId:table.campaign.activeMapId,tokenId:'t0',steps:[{x:2,y:3},{x:2,y:4},{x:2,y:5}]})";
    await run("document.querySelector('.marker-panel button')?.click()");
    await wait(250);
    const point=await run("(()=>{const r=document.querySelector('[data-voice-anchor=t0]').getBoundingClientRect(),d=document.querySelector('[data-map-trap=plate]').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),step:Math.round(d.width)}})()");
    const drag=async(type,n)=>{w.webContents.sendInputEvent({type,x:point.x,y:point.y+n*point.step,button:'left',clickCount:1,modifiers:type==='mouseMove'?['leftButtonDown']:[]});await wait(160)};
    await drag('mouseDown',0);
    for(let n=1;n<=3;n++)await drag('mouseMove',n);
    assert.equal(await gm.run('!!table.activeSavePrompt'),false);
    await drag('mouseUp',3);
    await until(()=>gm.run("table.activeSavePrompt?.title.includes('Runas')"),'mouse release '+JSON.stringify(point));
    await run(path);
    for(const cl of [gm,player])await until(()=>cl.run("table.activeSavePrompt?.title.includes('Runas')"),'first contact');
    const before=await run('table.myCharacter.hp');
    await run("table.rollSavePromptTarget('t0')");
    await until(()=>run("!!table.pendingManualRoll"),'roll trap save');
    await run("table.executeManualRoll('normal');void 0");
    await until(()=>gm.run("table.activeSavePrompt?.title.includes('Espinhos')"),'next contact');
    await until(()=>run("table.myCharacter.hp<"+before),'damage applied');
    await gm.run("table.dismissSavePrompt()");
    await until(()=>run("!table.activeSavePrompt"),'no duplicate triggers');
    await gm.run("document.querySelector('.vt-trap button').click()");
    await until(()=>run("!document.querySelector('[data-map-trap=plate]')"),'rearmed and concealed');
    const plate="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).gmMarkers.find(d=>d.id==='plate')";
    await until(()=>gm.run(plate+".trapRevision===2"),'rearm revision');
    assert.equal(await gm.run(plate+".trapTriggered||"+plate+".trapDisarmed"),false);
    console.log('PASS traps, competing checks, action, hidden contacts, ordered saves and damage');return;
  }
  if(process.argv.includes('--passage')){
    await gm.run("table.updateCampaign(c=>{const m=c.maps.find(m=>m.id===c.activeMapId);return {...c,maps:[{...m,mode:'tactical',gmMarkers:[{id:'entrance',kind:'secret',x:2,y:2,title:'A escada submersa',description:'Sob o arco, o ar cheira a chuva. Uma luz fria atravessa os degraus de pedra.',targetMapId:'crypt',targetMarkerId:'hidden',revealed:true}]},{...m,id:'crypt',name:'Bosque das Cinzas',mode:'tactical',tokens:[],gridWidth:20,gridHeight:20,gmMarkers:[{id:'hidden',kind:'secret',title:'Sepulcro',x:10,y:9,revealed:false}]}]}})");
    await until(()=>run("table.campaign.maps.some(m=>m.id==='crypt')"),'destination');
    await run("table.triggerSecretPassage('entrance',table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0])");
    await until(()=>gm.run("!!document.querySelector('.vp-party')"),'passage alert');
    assert.equal(await run("document.querySelector('.vp-notice').innerText.includes('Sepulcro')"),false);
    for(let i=0;i<5;i++){w.webContents.invalidate();await w.webContents.capturePage();await wait(190)}
    const rect=await run("(()=>{const r=document.querySelector('.vp-notice').getBoundingClientRect();return {x:Math.floor(r.x)-25,y:Math.floor(r.y)-20,width:Math.ceil(r.width)+50,height:Math.ceil(r.height)+48}})()");
    fs.writeFileSync('release/previews/passagem156.png',(await w.webContents.capturePage()).crop(rect).toPNG());
    await gm.run("document.querySelector('.vp-party').click()");
    await until(()=>gm.run("document.querySelectorAll('.v-passenger').length===2"),'both travelers');
    assert.equal(await gm.run("document.querySelector('.v-voyage svg[role=group] > rect:last-child')?.getAttribute('x')"),'10');
    await gm.run("document.querySelector('.v-voyage header button').click()");
    const cross="table.crossSecretPassage({sourceMapId:table.campaign.activeMapId,markerId:'entrance',targetMapId:'crypt',tokenId:'t1'})";
    assert.ok(await run(cross));
    await click('.vp-cross');
    const dest="table.campaign.maps.find(m=>m.id==='crypt').tokens";
    await until(()=>gm.run(dest+".some(t=>t.id==='t0'&&t.x===10&&t.y===9)"),'linked exit');
    assert.equal(await gm.run(dest+'.length'),1);
    assert.ok(await run(cross.replace('t1','t0')));
    await gm.run("table.triggerSecretPassage('entrance')");
    await until(()=>gm.run("!!document.querySelector('.vp-party')"),'reopen party notice');
    await gm.run("document.querySelector('.vp-party').click()");
    await until(()=>gm.run("document.querySelectorAll('.v-passenger').length===1&&document.querySelector('.v-embark')?.disabled===false"),'remaining traveler');
    await gm.run("document.querySelector('.v-embark').click()");
    await until(()=>run(dest+".length===2&&table.campaign.activeMapId==='crypt'"),'group crossing');
    assert.equal(await run(dest+".filter(t=>t.x===10&&t.y===9).length"),1);
    console.log('PASS passage, concealed exit, party preview, ownership and duplicate crossing');return;
  }
  if(process.argv.includes('--cache')){
    await gm.run("table.updateCampaign(c=>{const [a,b]=c.characters;const item=c.compendium.items.find(i=>i.type==='Consumível')||c.compendium.items[1];return {...c,characters:c.characters.map(h=>h.id===b.id?{...h,ownerPlayerId:'second'}:h),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,fogEnabled:false,darknessEnabled:false,gmMarkers:[{id:'stash',kind:'chest',title:'Cofre das marés',x:3,y:3,revealed:true,lootGold:42,lootItems:[{itemId:item.id,quantity:5},{itemId:'item-machado-guerra',quantity:1}]},{id:'private',kind:'chest',title:'Bolsa dos exilados',x:1,y:3,visibleToCharacterIds:[a.id],revealed:false,lootGold:7}]})}})");
    const second=await open('player','second');
    const marker="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).gmMarkers.find(d=>d.id==='stash')";
    await until(()=>second.run("!!table.myCharacter&&!!document.querySelector('[data-map-chest=stash]')"),'second adventurer');
    const press=async(c,selector)=>{await c.run("document.querySelector("+JSON.stringify(selector)+").click()");await wait(160)};
    const snap=async(c,name)=>{
      await c.w.webContents.capturePage();await wait(300);
      const b=await c.run("(()=>{const r=document.querySelector('.marker-panel').getBoundingClientRect();return {x:Math.floor(r.x)-80,y:Math.floor(r.y)-5,width:Math.ceil(r.width)+86,height:Math.ceil(r.height)+10}})()");
      for(let i=0;i<4;i++){c.w.webContents.invalidate();await c.w.webContents.capturePage();await wait(160)}
      const img=await c.w.webContents.capturePage();
      fs.writeFileSync('release/previews/'+name+'-full.png',img.toPNG());
      fs.writeFileSync('release/previews/'+name+'.png',img.crop(b).toPNG());
    };
    for(const c of [gm,player])await c.run("document.querySelector('[data-map-chest=stash]').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))");
    await press(player,'.cache-row:nth-child(2) .cache-line');
    await press(player,'.cache-qty button:nth-of-type(2)');
    await snap(player,'saque155');
    await gm.run("(()=>{const input=document.querySelector('.cache-catalog input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'poção');input.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await snap(gm,'oferta155');
    const item=await run(marker+'.lootItems[0].itemId');
    const units="table.myCharacter.inventory.filter(i=>i.itemId==="+JSON.stringify(item)+").reduce((a,i)=>a+i.quantity,0)";
    const n=await run(units);
    const take=(c,id,itemId,expected,quantity)=>c.run('table.claimTreasureMarker('+JSON.stringify(id)+','+JSON.stringify({kind:'take',itemId,expected,quantity})+')');
    await gm.run("window.deferVital=true;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,notes:'Saque em curso'})}))");
    await until(()=>gm.run("typeof window.releaseVital==='function'"),'hold concurrent sheet edit');
    const [_,coins]=await Promise.all([press(player,'.cache-take'),take(second,'stash',null,42,10)]);
    assert.ok(coins.message,JSON.stringify(coins));
    await until(()=>gm.run(marker+".lootGold===32&&"+marker+".lootItems[0].quantity===3"),'two independent stacks');
    await gm.run("window.releaseVital();void 0");
    await until(()=>run("table.myCharacter.notes==='Saque em curso'"),'delayed sheet arrived');
    assert.equal(await run(units),n+2);
    assert.ok(await run(marker+".lootGold===32&&"+marker+".lootItems[0].quantity===3"));
    assert.equal(await run("table.campaign.rollLog.filter(r=>r.title.includes('Cofre das marés')).length"),2);
    const replies=await Promise.all([player,second].map(c=>take(c,'stash','item-machado-guerra',1,1)));
    assert.equal(replies.filter(x=>x.message).length,1,JSON.stringify(replies));
    assert.ok((await take(player,'private',null,7,7)).empty);
    await until(()=>gm.run("table.campaign.rollLog.some(e=>e.isSecret&&e.title.includes('Bolsa dos exilados'))"),'GM private receipt');
    assert.ok(await second.run("!table.campaign.rollLog.some(e=>e.title.includes('Bolsa dos exilados'))"));
    await press(gm,'.cache-catalog button');
    await until(()=>run(marker+".lootItems.find(i=>i.itemId==="+JSON.stringify(item)+")?.quantity===4"),'GM adds one potion');
    await press(gm,'.cache-line');
    await press(gm,'.cache-qty button:nth-of-type(2)');
    await press(gm,'.cache-take');
    await until(()=>run(marker+".lootGold===33"),'GM adjusted gold');
    assert.ok(await second.run("!table.campaign.rollLog.some(e=>e.title.includes('Bolsa dos exilados'))"));
    await press(player,'.cache-all');
    await until(()=>gm.run("!("+marker+")"),'empty marker removed');
    assert.equal(await run(units),n+6);
    console.log('PASS partial stack, simultaneous gold, last axe claimed once, private receipt and all remaining items');return;
  }
  if(process.argv.includes('--doors')){
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,fogEnabled:false,darknessEnabled:false,gmMarkers:[{id:'d',kind:'door',title:'Portão da vigília',doorState:'locked',lockDc:13,x:2,y:3,revealed:true},{id:'secret',kind:'door',title:'Câmara oculta',doorState:'locked',perceptionDc:15,x:1,y:2,revealed:false}]})}))");
    const marker="document.querySelector('[data-map-door=d]')";
    await until(()=>run("!!"+marker),'door appears');
    assert.ok(await run("!document.querySelector('[data-map-door=secret]')"));
    const cmd={id:'d',from:'locked',to:'open',dc:13,revision:0};
    const use=(c,options)=>c.run('table.interactDoor({...'+JSON.stringify({...cmd,...options})+',mapId:table.campaign.activeMapId})');
    assert.ok((await use(player,{id:'secret'})).error);
    const select=async c=>{await c.run(marker+".dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))");await wait(350)};
    const snap=async(c,name)=>{
      await c.w.webContents.capturePage();await wait(240);
      const rect=await c.run("(()=>{const b=document.querySelector('.door-desk').parentElement.getBoundingClientRect();return {x:Math.floor(b.left),y:Math.floor(b.top),width:Math.ceil(b.width),height:Math.ceil(b.height)}})()");
      assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=1366&&rect.y+rect.height<=768,JSON.stringify(rect));
      const image=await c.w.webContents.capturePage({x:Math.max(0,rect.x-82),y:Math.max(0,rect.y-8),width:rect.width+92,height:rect.height+16});
      fs.writeFileSync('release/previews/'+name+'.png',image.toPNG());
    };
    await select(player);
    await snap(player,'porta154');
    await select(gm);
    await snap(gm,'mestre154');
    const replies=await Promise.all([use(player,{}),use(player,{})]);
    assert.equal(replies.filter(x=>x.roll).length,1,JSON.stringify(replies));
    await until(()=>gm.run("table.campaign.combat.combatants[0].actionsRemaining===0"),'spent one action');
    assert.equal(await gm.run("table.campaign.combatLog.filter(e=>e.summary.includes('Portão da vigília')).length"),1);
    if(!replies.find(x=>x.roll).roll.passed){
      assert.ok((await use(player,{revision:1})).error);
      await gm.run("document.querySelector('[data-door=open]').click()");
    }
    await until(()=>run("document.querySelector('.door-desk').dataset.state==='open'"),'open for both');
    await run("document.querySelector('.door-act').click()");
    await until(()=>gm.run("document.querySelector('.door-desk').dataset.state==='closed'"),'free close');
    await gm.run("document.querySelector('[data-door=locked]').click()");
    await until(()=>run("!!document.querySelector('.door-test')"),'GM relocked door');
    await gm.run("(()=>{const input=document.querySelector('.door-desk input');input.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'35');input.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(140);
    await gm.run("document.querySelector('.door-desk input').dispatchEvent(new FocusEvent('focusout',{bubbles:true}))");
    await until(()=>run("document.querySelector('.door-test').textContent.includes('35')"),'new difficulty on player');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,combatants:c.combat.combatants.map(b=>({...b,actionAvailable:true,actionsRemaining:1}))}}))");
    await until(()=>run("!document.querySelector('.door-act').disabled"),'action available');
    await run("document.querySelector('.door-act').click()");
    await until(()=>run("document.querySelector('.door-roll')?.dataset.pass==='false'"),'show die and failure');
    await snap(player,'tentativa154');
    assert.equal(await run("document.querySelector('.door-act').disabled"),true);
    gm.w.setContentSize(800,500);
    await wait(400);
    assert.ok(await gm.run("(()=>{const r=document.querySelector('.marker-panel').getBoundingClientRect();return r.bottom<=innerHeight&&r.right<=innerWidth&&r.top>=0&&r.left>=0})()"),'compact map inspector');
    const witness=await open('player','door-witness');
    const spot=async total=>run("table.sendRoll({title:'Teste de Percepção',total:"+total+",rollerName:table.myCharacter.name,rollerRole:'player',individualRolls:[],formula:'1d20'},false)");
    await spot(14);await wait(350);
    assert.ok(await run("!document.querySelector('[data-map-door=secret]')"),'below DC');
    await spot(15);
    await until(()=>run("!!document.querySelector('[data-map-door=secret]')"),'secret seen at exact DC');
    await until(()=>gm.run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).gmMarkers.find(d=>d.id==='secret').visibleToCharacterIds?.length===1"),'GM sees discovery');
    assert.ok(await witness.run("!table.campaign.maps.some(m=>m.gmMarkers.some(d=>d.id==='secret'))"),'other player receives no marker');
    console.log('PASS private perception, secret, competing door commands, action, log, opening and closing, editing DC, live die, compact GM panel');return;
  }
  if(process.argv.includes('--music-return')){
    const drop=async()=>{
      offline=true;
      for(const front of sockets)front.destroy();
      await until(()=>run("!table.isConnected"),'listener disconnected');
    };
    const back=async()=>{
      offline=false;
      await until(()=>run('table.isConnected'), 'listener rejoined',18000);
    };
    const theme="table.playCharacterTheme({name:'Lyra',themeMusicUrl:'/audio/marcha-das-cinzas.wav'},0)";
    await gm.run(theme);
    await until(()=>run("table.activeAmbientName==='Tema: Lyra' && soundEngine.activeAudioEl.currentTime>.5"),'playing theme');
    await run("window.first=soundEngine.activeAudioEl; soundEngine.togglePauseMusic();void 0");
    await drop();await back();
    await wait(450);
    assert.ok(await run("first===soundEngine.activeAudioEl&&first.paused"),'same cue keeps local pause');
    await gm.run("window.master=soundEngine.activeAudioEl;void 0");
    await run("document.querySelector('.listener-score button').click()");
    await until(()=>run("first!==soundEngine.activeAudioEl&&soundEngine.activeAudioEl?.currentTime>1.1"),'local resync');
    assert.ok(await gm.run("master===soundEngine.activeAudioEl"),'no restart for GM');
    const late=await open('player','late-ear');
    await until(()=>late.run("table.activeAmbientName==='Tema: Lyra' && soundEngine.activeAudioEl.currentTime>1.4"),'late theme');
    assert.ok(await late.run("!table.activeThemeBanner"),'no replayed hero announcement');
    await drop();
    await gm.run("table.triggerSound({action:'ambient',presetKey:'exploration',name:'Sob as Raízes',transitionMs:0});table.triggerSound({action:'sfx',presetKey:'coin',name:'Ouro'})");
    await until(()=>late.run("played.includes('coin')"),'connected listener gets effect');
    await back();
    await until(()=>run("table.activeAmbientName==='Sob as Raízes' && !soundEngine.musicTransition().waiting && !soundEngine.musicTransition().failed"),'catch changed track');
    assert.ok(await run("!played.includes('coin')"),'no replayed gold sound');
    await until(()=>late.run("document.querySelector('.score-time progress')?.value>0"),'local score timeline');
    await run("window.underlay=soundEngine.blend.active;soundEngine.pushDomainMusic('/audio/d20/rolls.wav')");
    await until(()=>run("soundEngine.domainPlaying&&soundEngine.blend.covered"),'domain over a preset');
    await run("soundEngine.popDomainMusic()");
    assert.ok(await run("underlay===soundEngine.blend.active&&!soundEngine.blend.covered&&soundEngine.roomPosition().currentTime>0"),'domain leaves preset advancing');
    await late.w.webContents.capturePage();await wait(420);
    const b=await late.run("(()=>{const r=document.querySelector('.sound-desk').getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
    fs.writeFileSync('release/previews/ouvinte153.png',(await late.w.webContents.capturePage(b)).toPNG());
    await drop();
    await gm.run("table.triggerSound({action:'stop-ambient',presetKey:'',name:''})");
    await until(()=>late.run("!table.activeAmbientName"),'others stop');
    await back();
    await until(()=>run("!table.activeAmbientName&&!soundEngine.blend.active"),'discard stale audio');
    await gm.run("table.triggerSound({action:'ambient',presetKey:'boss',name:'Marcha das Cinzas',transitionMs:0})");
    await until(()=>run("table.activeAmbientName==='Marcha das Cinzas'"),'score active before leaving');
    await late.run('table.setInLobby(true)');
    await until(()=>late.run("table.inLobby&&!table.activeAmbientName&&!soundEngine.blend.active"),'listener returns to menu');
    await gm.run(theme);
    await until(()=>run("table.activeAmbientName==='Tema: Lyra'"),'remaining listener receives theme');
    assert.ok(await late.run('!table.activeAmbientName&&!soundEngine.blend.active'),'no new room audio in lobby');
    await late.run('table.setInLobby(false)');
    await until(()=>late.run("table.activeAmbientName==='Tema: Lyra'"),'return from lobby');
    await gm.run('table.setInLobby(true)');
    await until(()=>run('table.inLobby&&!table.activeAmbientName&&!soundEngine.blend.active'),'room closed');
    await gm.run('table.setInLobby(false)');
    await late.run('table.setInLobby(false)');
    await wait(550);
    assert.ok(await late.run('!table.activeAmbientName&&!soundEngine.blend.active'),'no old music in new session');
    console.log('PASS reconnect, local pause, manual sync, late join at offset, no duplicate fanfare or gold, changed music, silence, menu and fresh room');return;
  }
  if(process.argv.includes('--music-blend')){
    const press=async selector=>{await gm.run("document.querySelector("+JSON.stringify(selector)+").click()");await wait(70)};
    const both=async(condition,label)=>until(async()=>await gm.run(condition)&&await run(condition),label,24000);
    const has=(name)=>'table.activeAmbientName==='+JSON.stringify(name)+'&&!soundEngine.musicTransition().waiting&&!soundEngine.musicTransition().failed';
    await press('[data-duration="0"]');
    await press('[data-score=boss]');
    await both(has('Marcha das Cinzas'),'boss loaded');
    await run("table.triggerSound({action:'stop-ambient',presetKey:'',name:''});table.playCharacterTheme({name:'Visitante',themeMusicUrl:'/audio/d20/rolls.wav'});table.triggerSound({action:'sfx',presetKey:'coin',name:'Ouro'})");
    await both("played.includes('coin')",'player effects audible');
    assert.ok(await gm.run(has('Marcha das Cinzas')),'only GM controls music');
    await press('[data-duration="4000"]');
    await press('[data-score=exploration]');
    await both(has('Sob as Raízes'),'new score loaded');
    await both('soundEngine.blend.tails.length===1 && soundEngine.blend.active.level>.04 && soundEngine.blend.tails[0].level>.1','overlap');
    await run('soundEngine.setMuted(true)');
    assert.ok(await run("soundEngine.blend.volume===0"));
    assert.ok(await gm.run('soundEngine.blend.volume>0'));
    await gm.run("document.querySelector('.score-timing').scrollIntoView();void 0");
    await until(()=>gm.run("!!document.querySelector('.score-progress')"),'transition visible');
    await gm.w.webContents.capturePage();await wait(610);
    const bounds=await gm.run("(()=>{const b=document.querySelector('.sound-desk').getBoundingClientRect();return {x:Math.floor(b.x),y:Math.floor(b.y),width:Math.ceil(b.width),height:Math.ceil(b.height)}})()");
    fs.writeFileSync('release/previews/trilha152.png',(await gm.w.webContents.capturePage(bounds)).toPNG());
    await press('.score-stop');
    await both('soundEngine.musicTransition().ending','both fading');
    await run('soundEngine.setMuted(false)');
    assert.ok(await run("soundEngine.musicTransition().ending"));
    await press('[data-duration="1500"]');
    await press('[data-score=boss]');
    await both(has('Marcha das Cinzas'),'switch during fade');
    await wait(4100);
    await both(has('Marcha das Cinzas')+'&&soundEngine.blend.tails.length===0','cancelled stale stop');
    await press('.score-stop');
    await both('soundEngine.musicTransition().ending','preset ending');
    await both('table.activeAmbientName===null && !soundEngine.blend.active','stop completed');
    await gm.run("table.triggerSound({action:'ambient',presetKey:'custom',customUrl:'/audio/d20/rolls.wav',name:'Áudio de teste',transitionMs:0})");
    await both(has('Áudio de teste')+'&&soundEngine.activeAudioEl.volume>0','real file');
    await gm.run("table.playCharacterTheme({name:'Lyra',themeMusicUrl:'/audio/d20/rolls.wav'},1500)");
    await both(has('Tema: Lyra')+'&&soundEngine.blend.tails.length===1','GM theme');
    await wait(1600);
    await press('[data-score=exploration]');
    await both(has('Sob as Raízes')+'&&soundEngine.blend.tails.length===1','file to web audio');
    await press('[title="Parar música imediatamente"]');
    await both('!soundEngine.blend.active&&!soundEngine.blend.tails.length&&!table.activeAmbientName','hard stop');
    console.log('PASS two listeners, real WAV and presets, levels, mute, interrupted fades, fade to silence and hard cut');return;
  }
  if(process.argv.includes('--foley')){
    const press=async sel=>{await gm.run("document.querySelector("+JSON.stringify(sel)+").click()");await wait(100)};
    const capture=async (selector,name)=>{
      for(let i=0;i<3;i++){await gm.w.webContents.capturePage();await wait(170)}
      const bounds=await gm.run("(()=>{const b=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return {x:Math.floor(b.x)-8,y:Math.floor(b.y)-8,width:Math.ceil(b.width)+16,height:Math.ceil(b.height)+16}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await gm.w.webContents.capturePage(bounds)).toPNG());
    };
    assert.equal(await run("document.querySelectorAll('.rack-actions,.map-foley,.rack-cue').length"),0);
    await press('.rack-actions button');
    await gm.run("(()=>{const input=document.querySelector('.foley-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Rugido');input.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(140);
    assert.equal(await gm.run("document.querySelectorAll('.rack-pair').length"),1);
    assert.equal(await gm.run("document.querySelector('.rack-pair [data-pad=roar] + button').disabled"),false);
    await gm.run("(()=>{const input=document.querySelector('.foley-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'');input.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(140);
    await press('.rack-pair [data-pad=door]');
    await press('.rack-pair [data-pad=door] + button');
    await press('.rack-pair [data-pad=thunder] + button');
    assert.equal(await gm.run("document.querySelectorAll('.quick-foley button').length"),6);
    assert.equal(await gm.run("document.querySelectorAll('.rack-pair [aria-pressed=true]').length"),6);
    assert.equal(await gm.run("JSON.parse(localStorage.getItem('chronicles:foley:'+table.campaign.id)).length"),6);
    assert.equal(await gm.run("played.filter(x=>x==='door').length"),1);
    assert.equal(await run("played.includes('door')"),false);
    await gm.run("document.querySelector('#sound-zap').scrollIntoView();void 0");
    await capture('.sound-desk','mesa151');
    await press('.rack-actions button:last-child');
    assert.equal(await gm.run("document.querySelector('.map-foley').dataset.preview"),'true');
    await press('.map-foley [data-pad=thunder]');
    assert.equal(await run("played.includes('thunder')"),false);
    await press('.rack-mode');
    await capture('.map-foley','atalhos151');
    await press('.map-foley [data-pad=door]');
    await until(()=>run("played.includes('door')"),'shared sound');
    assert.equal(await run("played.filter(x=>x==='door').length"),1);
    assert.equal(await gm.run("played.filter(x=>x==='door').length"),2);
    const x=await gm.run("document.querySelector('.map-foley').offsetLeft");
    await gm.run("document.querySelector('.rack-grip').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
    await wait(140);
    assert.equal(await gm.run("document.querySelector('.map-foley').offsetLeft"),x+16);
    await gm.w.webContents.capturePage();
    await gm.run("document.querySelector('.rack-grip').addEventListener('pointerdown',e=>window.pressId=e.pointerId,{once:true})");
    const grip=await gm.run("(()=>{const r=document.querySelector('.rack-grip').getBoundingClientRect();return {x:Math.round(r.left+10),y:Math.round(r.top+10)}})()");
    const input=async ev=>{gm.w.webContents.sendInputEvent(ev);await wait(90)};
    await input({type:'mouseMove',...grip});
    await input({type:'mouseDown',...grip,button:'left',clickCount:1});
    await until(()=>gm.run("window.pressId!==undefined&&document.querySelector('.rack-grip').hasPointerCapture(pressId)"),'grip captures mouse');
    await input({type:'mouseMove',x:625,y:435,modifiers:['leftButtonDown']});
    await until(()=>gm.run("document.querySelector('.map-foley').offsetLeft>500"),'drag past center');
    await input({type:'mouseMove',x:1310,y:764,modifiers:['leftButtonDown']});
    await until(()=>gm.run("document.querySelector('.map-foley').offsetLeft>900"),'drag to right edge');
    await input({type:'mouseUp',x:1310,y:764,button:'left',clickCount:1});
    assert.ok(await gm.run("document.querySelector('.map-foley').offsetLeft>900"),'drag to right edge');
    gm.w.setContentSize(800,600);await wait(380);
    assert.ok(await gm.run("(()=>{const r=document.querySelector('.map-foley').getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=innerHeight})()"),'stays reachable after resizing');
    await press('.map-foley header button:last-child');
    assert.equal(await gm.run("!!document.querySelector('.map-foley')"),false);
    const samples=await gm.run("(async()=>{const ctx=new OfflineAudioContext(1,88200,44100);const engine=new window.soundEngine.constructor();engine.getCtx=()=>ctx;engine.sfxVolume=.8;engine.muted=false;engine.playSfxPreset('door');return Array.from((await ctx.startRendering()).getChannelData(0))})()");
    const peak=samples.reduce((v,n)=>Math.max(v,Math.abs(n)),0);
    assert.ok(peak>.01&&peak<1 && samples.slice(22050,35280).some(n=>Math.abs(n)>.001),'door has a sustained hinge after the latch, below clipping');
    const wav=Buffer.alloc(44+2*samples.length);
    wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
    wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(44100,24);
    wav.writeUInt32LE(88200,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
    samples.forEach((v,i)=>wav.writeInt16LE(Math.round(26000*v/peak),44+i*2));
    fs.writeFileSync('release/previews/porta151.wav',wav);
    console.log('PASS private audition, 6 pins, live cue once per client, GM only, move and dismiss');return;
  }
  const verdictShot=async name=>{
    await until(()=>run("!!document.querySelector('.attack-verdict')"),'verdict');
    for(let i=0;i<6;i++){await w.webContents.capturePage();await wait(160)}
    assert.ok(await run("(()=>{const v=document.querySelector('.attack-verdict');return v.scrollWidth<=v.clientWidth+1 && Array.from(document.querySelectorAll('.duel-outcome button')).every(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})})()"),'verdict fits and actions reachable');
    const rect=await run("(()=>{const b=document.querySelector('.duel-tray').getBoundingClientRect();return {x:Math.floor(b.left)-3,y:Math.floor(b.top)-3,width:Math.ceil(b.width)+6,height:Math.ceil(b.height)+6}})()");
    fs.writeFileSync('release/previews/'+name+'.png',(await w.webContents.capturePage(rect)).toPNG());
  };
  if(process.argv.includes('--verdict')){
    await gm.run("window.watchMap=true;table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,name:c.characters[1].name,hideAcFromPlayers:false}:t)}))}))");
    await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1].hideAcFromPlayers===false"),'visible');
    await run("Math.random=()=>0.71;{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Lâmina de Inverno',attackFormula:'1d20',damageFormula:'2d6+4',damageType:'Gelo',range:'1m',actionCost:'Padrão',costMp:0,diceSkin:'gold'},m.tokens[1]);}void 0");
    await click('.roll-launch');
    const info="document.querySelector('.attack-verdict')?.textContent";
    await verdictShot('empate133');
    console.log(await run(info));
    assert.match(await run(info),/Empate/);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,hideAcFromPlayers:true}:t)}))}))");
    await until(()=>run("/Defesa oculta/.test("+info+")"),'private armor');
    assert.doesNotMatch(await run(info),/Empate|acima|Falt|CA15/);
    assert.match(await gm.run(info),/Empate/);
    await verdictShot('oculta133');
    await run("window.chatTest=true;table.setSecretRoll(true)");
    await click('.ledger-masthead button:nth-child(2)');
    const log="document.querySelector('.session-chronicle').textContent";
    console.log(await run(log));
    assert.match(await run(log),/CA \?\?/);
    assert.doesNotMatch(await run(log),/CA 15/);
    console.log('PASS visible tie, hidden AC, namesake in log and GM margin');return;
  }
  if(process.argv.includes('--relic')){
    await gm.run(`table.updateCampaign(c=>{
      const ability={id:'luz',name:'Lança Lunar',description:'Uma lança de luar atravessa a névoa e atinge um inimigo.',actionType:'Padrão',attackFormula:'1d20 + INT',damageFormula:'2d6',damageType:'Radiante',range:'12 m',costMp:9,category:'Magia'};
      const item={id:'relic',name:'Cetro do Eclipse',type:'Item Mágico',grantedAbilityId:'luz',maxCharges:4,rechargeType:'short-rest',description:'',valueGold:15,weight:1};
      return {...c,compendium:{...c.compendium,abilities:[...c.compendium.abilities,ability],items:[...c.compendium.items,item]},
        characters:c.characters.map((h,i)=>i?h:{...h,inventory:[0,3].map((chargesRemaining,j)=>({id:j?'relic-b':'relic-a',itemId:item.id,quantity:1,equipped:false,chargesRemaining}))})};
    })`);
    await until(()=>run("table.myCharacter.inventory[0]?.id==='relic-a'"),'relics');
    const capture=async(sel,name)=>{
      await run("document.querySelector('"+sel+"').scrollIntoView({block:'center'})");
      for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(170)}
      const rect=await run("(()=>{const b=document.querySelector('"+sel+"').parentElement.getBoundingClientRect();return {x:Math.floor(b.x)-4,y:Math.floor(b.y)-4,width:Math.ceil(b.width)+8,height:Math.ceil(b.height)+8}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await w.webContents.capturePage(rect)).toPNG());
    };
    const resources="JSON.stringify([table.campaign.characters[0].mp,table.campaign.characters[0].inventory,table.campaign.combat.combatants[0]?.actionsRemaining])";
    const before=await run(resources);
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));void 0");
    await until(()=>run("!!document.querySelector('.hud-action-library')"),'library');
    await run("[...document.querySelectorAll('.hud-action-library button')].find(b=>b.textContent.trim().startsWith('Itens'))?.click()");
    const buttons="document.querySelectorAll('.skill-tile[data-school=items] .skill-command')";
    await wait(300);
    const state=await run("Array.from("+buttons+",b=>[b.disabled,b.textContent])");
    console.log(state);
    assert.deepEqual(state.map(s=>s[0]),[true,false]);
    assert.match(state[1][1],/3[/]4/);
    await capture('.skill-tile[data-school=items]','relicHUD131');
    await run(buttons+'[1].click()');
    await until(()=>run("table.pendingAttackChoice?.chargedInventoryEntryId==='relic-b'"),'aim');
    assert.equal(await run('table.pendingAttackChoice.costMp'),0);
    if(process.argv.includes('--price')){
      await run("Math.random=()=>0.62;table.startCombatDuel(table.pendingAttackChoice,table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1]);void 0");
      await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'prepare relic');
      const price="document.querySelector('.duel-price')?.textContent";
      console.log(await run("[table.activeDuel.cost,"+price+",document.querySelector('[role=alert]')?.textContent]"));
      assert.match(await run(price),/Cetro do Eclipse.*3.*2/);
      for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(200)}
      await capture('.duel-price','price132');
      const adjust=async n=>gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inventory:h.inventory.map(e=>e.id==='relic-b'?{...e,chargesRemaining:"+n+"}:e)})}))");
      const recharge=async kind=>gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='relic'?{...i,rechargeType:'"+kind+"'}:i)}}))");
      await recharge('consumable');
      await adjust(1);
      await until(()=>run("/Última carga · consome o item/.test("+price+")"),'last unit warning');
      await capture('.duel-price','priceLast132');
      await recharge('short-rest');
      await adjust(0);
      await until(()=>run("!document.querySelector('.duel-price')&&document.querySelector('.roll-launch')?.disabled"),'empty on other client');
      await adjust(2);
      await until(()=>run("/Cargas.*2.*1/.test("+price+")"),'cost updated');
      await click('.roll-launch');
      for(const client of [gm,player]){
        await until(()=>client.run("table.campaign.characters[0].inventory[1]?.chargesRemaining===1"),'one charge');
        assert.equal(await client.run('table.campaign.characters[0].inventory[0].chargesRemaining'),0);
        assert.equal(await client.run('table.campaign.characters[0].mp'),JSON.parse(before)[0]);
      }
      console.log('PASS price, live block, revised balance, debit');return;
    }
    await run('table.setPendingAttackChoice(null)');
    await wait(250);
    for(const client of [gm,player])assert.equal(await client.run(resources),before);
    await run('window.gearTest=true');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,gold:h.gold+1})}))");
    const tab="[...document.querySelectorAll('button[aria-pressed]')].find(b=>b.textContent.includes('Ataques'))";
    await until(()=>run("!!"+tab),'abilities');
    await run(tab+'.click()');
    await until(()=>run("!!document.querySelector('.relic-ability')"),'cards');
    await run("(()=>{const el=document.querySelector('.action-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'eclipse');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(250);
    assert.deepEqual(await run("Array.from(document.querySelectorAll('.relic-ability button'),b=>b.disabled)"),[true,false]);
    await capture('.relic-ability','relic131');
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(it=>it.id==='relic'?{...it,maxCharges:0}:it)}}))");
    await until(()=>run("document.querySelector('.relic-ability')?.textContent.includes('Ilimitado')&&!document.querySelector('.relic-ability button').disabled"),'unlimited');
    console.log('relics OK');return;
  }
  if(process.argv.includes('--draught')){
    await gm.run(`table.updateCampaign(c=>{
      const poison={id:'bitter',name:'Elixir de Cicuta',type:'Consumível',damageType:'Veneno',damageFormula:'1d6',description:'Ervas tóxicas',weight:0,valueGold:1};
      return {...c,compendium:{...c.compendium,items:[...c.compendium.items,poison]},
        characters:c.characters.map((h,i)=>i?h:{...h,mp:9,inventory:['item-pocao-cura','item-pocao-mana','bitter'].map((itemId,j)=>({id:'sip'+j,itemId,quantity:3,equipped:false}))})};
    })`);
    await until(()=>run("table.myCharacter.inventory[0]?.id==='sip0'"),'potions');
    const openItems=async()=>{
      await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));void 0");
      await until(()=>run("!!document.querySelector('.hud-action-library')"),'library');
      await run("[...document.querySelectorAll('.hud-action-library button')].find(b=>b.textContent.trim().startsWith('Itens'))?.click()");
      await until(()=>run("document.querySelectorAll('.skill-tile[data-school=items]').length===3"),'three items');
    };
    const mana='.skill-command[data-skill-name="Elixir de Mana"]';
    const use=async()=>{await click(mana);await until(()=>run("table.pendingManualRoll?.formula==='2d4'"),'roll mana')};
    const state="(()=>{const h=table.campaign.characters[0];return [h.mp,h.inventory[1].quantity,table.campaign.combat.combatants[0].bonusActionAvailable]})()";
    if(process.argv.includes('--recipe')){
      const initial=await gm.run(state);
      await gm.run("window.watchMap=true;window.rollEditor=true;table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='item-pocao-mana'?{...i,valueGold:17}:i)}}))");
      const press=async (selector,name)=>{
        const target="[...document.querySelectorAll("+JSON.stringify(selector)+")].find(e=>e.textContent.includes("+JSON.stringify(name)+"))";
        await until(()=>gm.run("!!"+target),name);
        await gm.run(target+'.click()');await wait(160);
      };
      await press('.book-tabs button','Itens & Armas');
      await press('[aria-label="Elixir de Mana"]','Elixir de Mana');
      await press('button','Editar entrada');
      const mode=async key=>{
        await gm.run("document.querySelector('.elixir-desk [data-mode="+key+"]').click()");
        await until(()=>run("(table.campaign.compendium.items.find(i=>i.id==='item-pocao-mana').consumption||'auto')==='"+key+"'"),'mode '+key);
      };
      const formula=async f=>{
        await gm.run("(()=>{const el=document.querySelector('.brew-fields input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(f)+");el.dispatchEvent(new Event('input',{bubbles:true}))})()");
        await until(()=>run("table.campaign.compendium.items.find(i=>i.id==='item-pocao-mana').damageFormula==='"+f+"'"),'formula '+f);
      };
      await until(()=>gm.run("!!document.querySelector('.elixir-desk')"),'recipe editor');
      assert.match(await gm.run("document.querySelector('.elixir-desk').innerText"),/descrição · 2d4/);
      await openItems();
      const button=()=>run("document.querySelector('.skill-command[data-skill-name=\"Elixir de Mana\"]').innerText");
      await mode('hp');
      await until(async()=>/2–8 PV/.test(await button()),'hp over name');
      await mode('harm');
      assert.match(await button(),/Falta o tipo/i);
      await mode('roll');await formula('3d');
      assert.match(await button(),/inválida/i);
      await formula('1d6 + 2');
      assert.match(await button(),/Rolagem 3–8/);
      await mode('plain');
      assert.doesNotMatch(await button(),/3–8/);
      await mode('auto');
      await until(async()=>/3–8 PM/.test(await button()),'restore legacy');
      await mode('hp');
      assert.deepEqual(await gm.run(state),initial);
      await gm.run("document.querySelector('.elixir-desk').scrollIntoView({block:'center'})");
      for(let i=0;i<5;i++){await gm.w.webContents.capturePage();await wait(180)}
      const rect=await gm.run("(()=>{const b=document.querySelector('.elixir-desk').getBoundingClientRect();return {x:Math.floor(b.x)-4,y:Math.floor(b.y)-4,width:Math.ceil(b.width)+8,height:Math.ceil(b.height)+8}})()");
      assert.ok(await gm.run("(()=>{const el=document.querySelector('.elixir-desk');return getComputedStyle(el.querySelector('header')).backgroundImage.includes('alchemy.svg')&&el.scrollWidth<=el.clientWidth+1})()"));
      fs.writeFileSync('release/previews/recipe130.png',(await gm.w.webContents.capturePage(rect)).toPNG());
      await click(mana);
      await until(()=>run("table.pendingManualRoll?.formula==='1d6 + 2'"),'manual healing');
      await run('table.executeManualRoll()');
      await until(()=>gm.run("table.campaign.characters[0].hp===37"),'healed');
      assert.deepEqual(await gm.run(state),[9,2,false]);
      console.log('PASS recipe editor, all modes, invalid entries blocked, legacy restore, HP overrides mana and reaches cap');return;
    }
    const before=await gm.run(state);
    await openItems();
    const list=()=>run("[...document.querySelectorAll('.skill-tile[data-school=items]')].map(b=>b.innerText).join(' ')");
    const text=await list();
    assert.match(text,/4–10 PV/);assert.match(text,/2–8 PM/);assert.match(text,/Dano próprio/i);
    await run("document.querySelector('.skill-tile[data-school=items]').scrollIntoView({block:'center'})");
    for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(165)}
    assert.match(text,/Falta 1 PM/);
    const crop=await run("(()=>{const b=document.querySelector('.skill-tile[data-school=items]').parentElement.getBoundingClientRect();return {x:Math.floor(b.x)-8,y:Math.floor(b.y)-30,width:Math.ceil(b.width)+16,height:Math.ceil(b.height)+40}})()");
    fs.writeFileSync('release/previews/potions129.png',(await w.webContents.capturePage(crop)).toPNG());
    await shot('flasks129');
    await use();await run("table.cancelManualRoll()");await wait(250);
    assert.deepEqual(await gm.run(state),before);
    await openItems();await use();
    const change=async formula=>{
      await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='item-pocao-mana'?{...i,damageFormula:'"+formula+"'}:i)}}))");
      await until(()=>run("table.campaign.compendium.items.find(i=>i.id==='item-pocao-mana').damageFormula==='"+formula+"'"),'formula');
    };
    await change('1d4');
    await run('table.executeManualRoll()');
    await until(()=>run("table.tacticalAlert?.message.includes('efeito mudou')"),'stale formula');
    assert.deepEqual(await gm.run(state),before);
    await change('2d4');
    await openItems();await use();await run('table.executeManualRoll()');
    await until(()=>gm.run("table.campaign.characters[0].inventory[1].quantity===2"),'spent');
    const after=await gm.run(state);
    assert.deepEqual(after,[10,2,false]);
    await until(()=>gm.run("table.campaign.combatLog.some(e=>e.summary.includes('recuperou +1 PM'))"),'true mana gain');
    await run("table.dismissRollOverlay()");await wait(200);
    await openItems();
    assert.ok(await run("document.querySelector('.skill-command[data-skill-name=\"Elixir de Mana\"]').disabled"));
    assert.match(await list(),/Sem ação bônus/i);
    await click('.hud-action-library button[title^="Fechar"]');
    await run('window.gearTest=true');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false}}))");
    const bag="[...document.querySelectorAll('button[aria-pressed]')].find(b=>b.textContent.includes('Inventário'))";
    await until(()=>run("!!"+bag+"&&!table.campaign.combat.active"),'inventory outside battle');
    await run(bag+".click()");
    await until(()=>run("document.querySelectorAll('.satchel-dose').length===3"),'three bottle previews');
    assert.match(await run("document.querySelectorAll('.satchel-dose')[1].textContent"),/PM no máximo.*Sem custo de ação/);
    assert.equal(await run("document.querySelector('.satchel-row button[title=\"Consumir este item\"]').disabled"),false);
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:true,currentTurnIndex:1,combatants:c.combat.combatants.map(cb=>({...cb,bonusActionsRemaining:1,bonusActionAvailable:true}))}}))");
    await until(()=>run("document.querySelector('.satchel-dose')?.textContent.includes('Fora do seu turno')"),'off turn');
    assert.ok(await run("document.querySelector('.satchel-row button[title=\"Fora do seu turno\"]').disabled"));
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,activeConditionIds:['cond-atordoado']}),combat:{...c.combat,currentTurnIndex:0}}))");
    await until(()=>run("document.querySelector('.satchel-dose')?.textContent.includes('incapacitado')"),'stunned');
    await run("table.useConsumable(table.myCharacter.id,'sip1','item-pocao-mana')");
    assert.equal(await run('!!table.pendingManualRoll'),false);
    assert.deepEqual(await gm.run(state),[10,2,true]);
    console.log('PASS outside combat, off turn, stunned');
    console.log('PASS potion range, self damage, cancellation, stale roll, capped mana, log and bonus');return;
  }
  if(process.argv.includes('--post')){
    const peer=await open('player','friend');
    await gm.run(`table.updateCampaign(c=>{
      const letters=['Carta da Ronda','O segredo de Lyria'].map((name,i)=>({name,id:'mail'+i,type:'Carta',weight:0,valueGold:0,description:'Lacre de cera.',letterText:'O segredo fica aqui '+i}));
      const copies=letters.map((item,i)=>({id:'post'+i,itemId:item.id,quantity:2,equipped:false}));
      return {...c,compendium:{...c.compendium,items:[...c.compendium.items,...letters]},characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'friend',inventory:copies}:h)};
    })`);
    await until(()=>peer.run("table.myCharacter?.inventory[0]?.id==='post0'"),'sender');
    if(process.argv.includes('--offline-mail')){
      w.destroy();
      await peer.run("table.sendParcel(makeParcel(table.campaign,table.myCharacter,table.campaign.characters[0].id,0,{post0:1,post1:1}))");
      await until(()=>gm.run("table.campaign.characters[0].inventory.some(i=>i.itemId==='mail1')"),'offline parcel');
      const back=await open('player');
      const notice="document.querySelector('.post-arrival')?.textContent";
      await until(()=>back.run(notice+"?.includes('2 cartas')"),'two offline letters');
      assert.match(await back.run(notice),/Ronda/);
      await back.run("document.querySelector('.post-open').click()");
      await until(()=>back.run("!!document.querySelector('.missive article')"),'opened first');
      back.w.destroy();
      const again=await open('player');
      await until(()=>again.run(notice+"?.includes('Lyria')"),'only second letter survives');
      assert.doesNotMatch(await again.run(notice),/2 cartas/);
      await again.run("document.querySelector('.post-later').click()");
      await until(()=>again.run("!document.querySelector('.post-arrival')"),'dismissed');
      again.w.destroy();
      const final=await open('player');
      await until(()=>final.run("table.myCharacter?.inventory.some(e=>e.itemId==='mail1')"),'still owned');
      await wait(400);
      for(const client of [final,gm,peer])assert.equal(await client.run(notice),undefined);
      console.log('PASS offline delivery, pending queue, read, dismiss and return');return;
    }
    await gm.run("table.sendHandout({title:'Lembrete',text:'Ao cair da noite.',recipientCharacterIds:[table.campaign.characters[0].id]})");
    await until(()=>run("!!table.activeHandout"),'clue');
    await peer.run("table.sendParcel(makeParcel(table.campaign,table.myCharacter,table.campaign.characters[0].id,0,{post0:1,post1:1}))");
    await until(()=>run("table.myCharacter.inventory.some(i=>i.itemId==='mail1')"),'letter received');
    const arrived="!!document.querySelector('.post-arrival')";
    for(const client of [gm,player,peer])assert.equal(await client.run(arrived),false);
    await run('table.dismissHandout()');
    await until(()=>run(arrived),'arrival');
    for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(220)}
    assert.match(await run("document.querySelector('.post-arrival').innerText"),/2 cartas/i);
    assert.ok(await run("document.querySelector('.post-arrival').getBoundingClientRect().bottom<=innerHeight&&document.querySelector('.post-arrival').offsetWidth>0"));
    assert.ok(await run("(()=>{const b=document.querySelector('.post-arrival').getBoundingClientRect();return !table.tacticalAlert&&['.v-map-controls','.hud-dock-shell'].every(sel=>{const r=document.querySelector(sel)?.getBoundingClientRect();return !r||r.top>b.bottom||r.right<b.left})})()"),'clear of receipt, controls and dock');
    await shot('mail128');
    const notice=await run("(()=>{const b=document.querySelector('.post-arrival').getBoundingClientRect();return {x:Math.floor(b.x)-16,y:Math.floor(b.y)-16,width:Math.ceil(b.width)+32,height:Math.ceil(b.height)+32}})()");
    fs.writeFileSync('release/previews/post128.png',(await w.webContents.capturePage(notice)).toPNG());
    await click('.post-open');
    assert.equal(await run("document.querySelector('.missive article').textContent"),'O segredo fica aqui 0');
    for(const client of [gm,peer])assert.equal(await client.run("!!document.querySelector('.missive')||"+arrived),false);
    await click('.missive footer button');
    await until(()=>run("document.querySelector('.post-arrival')?.textContent.includes('Lyria')"),'second letter');
    await click('.post-later');
    assert.equal(await run(arrived),false);
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
    await until(()=>run("!!document.querySelector('.v-index input')"),'search');
    await run("(()=>{const el=document.querySelector('.v-index input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'cartas');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    const results="[...document.querySelectorAll('.v-command button:first-child')].filter(el=>el.textContent.includes('Ler na mochila'))";
    await until(()=>run(results+".length===2"),'two owned letters');
    await run(results+".find(el=>el.textContent.includes('Lyria')).click()");
    await until(()=>run("document.querySelector('.missive article')?.textContent.endsWith('1')"),'book');
    await click('.missive footer button');
    await peer.run("table.sendParcel(makeParcel(table.campaign,table.myCharacter,table.campaign.characters[0].id,0,{post1:1}))");
    await until(()=>run(arrived),'new stacked copy');
    await run("(()=>{const e=table.myCharacter.inventory.find(i=>i.itemId==='mail1');return table.sendParcel(makeParcel(table.campaign,table.myCharacter,table.campaign.characters[1].id,0,{[e.id]:2}))})()");
    await until(()=>run("!document.querySelector('.post-arrival')&&!table.myCharacter.inventory.some(i=>i.itemId==='mail1')"),'return unopened');
    console.log('PASS mail, pause for clue, multiple arrivals, reader isolation, search, stacked copy and handoff');return;
  }
  if(process.argv.includes('--ranks-up')){
    await gm.run(`table.updateCampaign(c=>{
      const [h]=c.characters;
      const abilities=[{id:'rune1',name:'Muralha de Cinzas',costMp:2,actionType:'Reação',description:'Uma cortina de cinzas protege um aliado até o início do próximo turno.',iconId:'shield'},
      {id:'rune2',name:'Juramento do Sol',costMp:3,actionType:'Bônus',requiresConcentration:true,description:'Sua lâmina irradia luz e acrescenta 1d6 de dano radiante aos seus ataques.',iconId:'sun'}].map(a=>({...a,category:'Habilidade de Classe',range:'Pessoal',duration:'1 turno',publicToPlayers:true}));
      return {...c,compendium:{...c.compendium,abilities:[...c.compendium.abilities,...abilities],classes:c.compendium.classes.map(k=>k.id!==h.classId?k:{...k,levelFeatures:[{level:4,featureName:'Luz',description:'',abilityIds:['rune1','rune2']}]})},
        questLog:[{id:'ranks',title:'O juramento',category:'principal',status:'active',rewardXp:7000,rewardGold:12,objectives:[],description:''}]};
    })`);
    await until(()=>run("table.campaign.questLog?.[0]?.id==='ranks'"),'rank setup');
    assert.equal(await run("!!document.querySelector('.level-notice')"),false);
    await gm.run("table.runGmCommand({kind:'quest-complete',questId:'ranks'})");
    await until(()=>run("!!document.querySelector('.level-notice[data-compact=true]')"),'compact rank');
    assert.equal(await gm.run("!!document.querySelector('.level-notice')"),false);
    await click('.level-notice button[aria-expanded]');
    await until(()=>run("document.querySelectorAll('.level-notice dt').length===2"),'two techniques');
    const content=await run("document.querySelector('.level-notice').innerText");
    assert.match(content,/Reação · 2/);
    assert.match(content,/Ação bônus · 3.*Concentração/);
    assert.ok(await run("document.querySelector('.level-notice header img').naturalWidth>0"));
    for(let i=0;i<9;i++){await w.webContents.capturePage();await wait(230)}
    const rect=await run("(()=>{const b=document.querySelector('.level-notice').getBoundingClientRect();return {x:Math.floor(b.x)-8,y:Math.floor(b.y)-8,width:Math.ceil(b.width)+16,height:Math.ceil(b.height)+16}})()");
    fs.writeFileSync('release/previews/level123.png',(await w.webContents.capturePage(rect)).toPNG());
    const [oldW,oldH]=w.getContentSize();w.setContentSize(680,555);await wait(400);
    assert.ok(await run("(()=>{const s=document.querySelector('.level-notice section');s.scrollTop=s.scrollHeight;return s.scrollWidth<=s.clientWidth+1&&s.getBoundingClientRect().bottom<=innerHeight})()"));
    w.setContentSize(oldW,oldH);
    await click('.level-dismiss');
    assert.equal(await run("!!document.querySelector('.level-notice')"),false);
    await run('window.gearTest=true');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false}}))");
    await click('.class-shortcut');
    await until(()=>run("document.querySelectorAll('.class-path summary').length===2"),'linked class skills');
    await click('.class-path summary');
    assert.match(await run("document.querySelector('.class-path details[open]').innerText"),/Reação · 2/);
    for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(170)}
    const pathBox=await run("(()=>{const b=document.querySelector('.class-path').getBoundingClientRect();return {x:Math.floor(b.x),y:Math.floor(b.y),width:Math.ceil(b.width),height:Math.ceil(b.height)}})()");
    assert.ok(pathBox.y>=0&&await run("(()=>{const b=document.querySelector('.class-path').getBoundingClientRect(),s=document.querySelector('.sheet-content').getBoundingClientRect();return b.top>=s.top&&b.bottom<=s.bottom+1})()"));
    fs.writeFileSync('release/previews/path123.png',(await w.webContents.capturePage(pathBox)).toPNG());
    console.log('PASS shared XP advances player, private compact seal, two class abilities, costs, small screen and dismissal');return;
  }
  if(process.argv.includes('--quest-pay')){
    await gm.run("window.watchMap=true;window.csTest=true;window.tryQuests=true;table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},characters:c.characters.slice(0,2).map((h,i)=>({...h,hp:i?0:12,gold:10,xp:0,deathSaves:{failures:i?3:0,dead:!!i,successes:0}})),questLog:[{id:'pay',title:'O preço da alvorada',category:'guilda',status:'active',description:'',giver:'A Guardiã',rewardXp:120,rewardGold:35,objectives:[{id:'bell',text:'Investigar o sino da capela',completed:false}]}]}))");
    await until(()=>gm.run("!!document.querySelector('.quest-page .quest-ribbon')"),'board');
    await until(()=>run("table.campaign.questLog?.[0]?.id==='pay'"),'ready');
    const pay="Array.from(document.querySelectorAll('.quest-page button')).find(b=>b.textContent.includes('Concluir &')).click()";
    await gm.run(pay);
    await until(()=>gm.run("!!document.querySelector('.quest-delivery li[data-eligible=false]')"),'excluded');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?{...h,deathSaves:{dead:false,successes:0,failures:0}}:h)}))");
    await until(()=>gm.run("!!document.querySelector('.quest-review')"),'stale');
    await until(()=>run("!table.campaign.characters[1].deathSaves.dead"),'live recipient');
    assert.equal(await gm.run("!!document.querySelector('.quest-commit')"),false);
    await gm.run("document.querySelector('.quest-review').click()");
    await until(()=>gm.run("document.querySelectorAll('.quest-delivery li[data-eligible=true]').length===2"),'updated');
    assert.ok(await gm.run("document.querySelector('.quest-delivery').innerText.includes('Sem PV')"));
    const draw=async(client,selector,name)=>{
      for(let i=0;i<5;i++){await client.w.webContents.capturePage();await wait(180)}
      const box=await client.run("(()=>{const r=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return {x:Math.floor(r.x)-5,y:Math.floor(r.y)-5,width:Math.ceil(r.width)+10,height:Math.ceil(r.height)+10}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await client.w.webContents.capturePage(box)).toPNG());
    };
    await draw(gm,'.quest-delivery','payout122');
    await gm.run("(()=>{const socket=window.reactionSocket,original=socket.emit;socket.emit=function(event,...args){if(event==='gm:table-command'){socket.emit=original;args[0]={...args[0],preview:'old'}}return original.call(this,event,...args)};document.querySelector('.quest-commit').click()})()");
    await until(()=>gm.run("document.querySelector('.quest-delivery [role=alert]')?.textContent.includes('mudou')&&!!document.querySelector('.quest-commit:enabled')"),'server rejected stale preview and offered retry');
    assert.equal(await run("table.campaign.questLog[0].status==='active'&&!document.querySelector('.quest-award')&&table.campaign.characters[0].gold===10"),true);
    console.log('PASS server refused obsolete delivery, no payment or notification');
    await gm.run("(()=>{const b=document.querySelector('.quest-commit');b.click();b.click()})()");
    await until(()=>run("!!document.querySelector('.quest-award')"),'received');
    await draw(player,'.quest-award','award122');
    await until(()=>gm.run("!!document.querySelector('.quest-receipt')&&!document.querySelector('.quest-delivery')"),'receipt');
    for(const client of [player,gm])assert.deepEqual(await client.run("table.campaign.characters.map(h=>[h.xp,h.gold])"),[[120,45],[120,45]]);
    await gm.run("Array.from(document.querySelectorAll('.quest-page button')).find(b=>b.textContent.includes('Reabrir')).click()");
    await until(()=>gm.run("table.campaign.questLog[0].status==='active'"),'reopen');
    await gm.run(pay);
    await until(()=>gm.run("document.querySelector('.quest-delivery')?.innerText.includes('não repete')"),'already paid');
    await gm.run("document.querySelector('.quest-commit').click()");
    await until(()=>gm.run("table.campaign.questLog[0].status==='completed'&&!document.querySelector('.quest-delivery')"),'reclose');
    assert.deepEqual(await gm.run("table.campaign.characters.map(h=>[h.xp,h.gold])"),[[120,45],[120,45]]);
    console.log('PASS new recipient blocks confirmation, unconscious hero paid, double click, player notice, receipt and reopen');return;
  }
  if(process.argv.includes('--quest-trail')){
    await gm.run("window.watchMap=true;window.tryQuests=true;table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},questLog:[{id:'lantern',title:'O último farol',category:'principal',status:'active',description:'Encontre o vigia antes que a névoa cubra o porto.',giver:'A Guardiã',rewardXp:120,rewardGold:35,objectives:[{id:'bell',text:'Investigar o sino da capela',completed:true},{id:'boat',text:'Interrogar o barqueiro',completed:false},{id:'tower',text:'Subir à torre do farol',completed:false}]}]}))");
    await until(()=>gm.run("!!document.querySelector('.quest-page .quest-ribbon')"),'board');
    await until(()=>run("table.campaign.questLog[0]?.id==='lantern'"),'quest on player');
    const draw=async(client,selector,name)=>{
      for(let i=0;i<5;i++){await client.w.webContents.capturePage();await wait(180)}
      const box=await client.run("(()=>{const r=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return {x:Math.floor(r.x)-6,y:Math.floor(r.y)-6,width:Math.ceil(r.width)+12,height:Math.ceil(r.height)+12}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await client.w.webContents.capturePage(box)).toPNG());
    };
    await draw(gm,'.quest-page','contract121');
    await gm.run("table.sendHandout({title:'Carta do vigia',text:'Três badaladas.',recipientCharacterIds:[table.campaign.characters[0].id]})");
    await click('.v-store button');
    await run("table.dismissHandout()");
    const openBook=async title=>{
      await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
      await until(()=>run("!!document.querySelector('.v-results button')"),title);
      await run("Array.from(document.querySelectorAll('.v-results button')).find(b=>b.querySelector('span').textContent==="+JSON.stringify(title)+").click()");
      await wait(150);
    };
    await openBook('Minhas pistas');
    await run("(()=>{const link=document.querySelector('.v-evidence select');link.value='lantern';link.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await click('.v-journey header button');
    await openBook('Diário da jornada');
    await click('.v-quests summary');
    await click('.quest-watch button');
    await click('.v-journey header button');
    await until(()=>run("document.querySelector('.v-step')?.innerText.includes('barqueiro')"),'automatic');
    await click('.quest-fold');
    await draw(player,'.quest-compass','trail121');
    await click('.quest-links button:nth-child(2)');
    await until(()=>run("document.querySelector('.v-step')?.innerText.includes('torre')"),'pin tower');
    assert.equal(await gm.run("document.querySelector('.quest-watch button').ariaPressed"),'false');
    await click('.quest-fold');
    await click('.quest-links button:last-child');
    await until(()=>run("document.querySelector('.v-evidence')?.innerText.includes('Três badaladas')"),'linked clue');
    await click('.v-journey header button');
    await until(()=>run("document.querySelector('.v-step')?.innerText.includes('torre')"),'restore selection');
    const button=async(title,index)=>{await gm.run("document.querySelectorAll('.quest-step button[title=\""+title+"\"]')["+index+"].click()");await wait(140)};
    await button('Editar objetivo',2);
    await gm.run("(()=>{const el=document.querySelector('.quest-revise input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Subir à torre oeste');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await button('Salvar objetivo',0);
    await until(()=>run("document.querySelector('.v-step')?.innerText.includes('torre oeste')"),'renamed in place');
    await button('Subir objetivo',2);
    await until(()=>run("table.campaign.questLog[0].objectives[1].id==='tower'"),'move up');
    await button('Descer objetivo',1);
    await until(()=>run("table.campaign.questLog[0].objectives[2].id==='tower'"),'move down');
    await button('Remover objetivo',2);
    await button('Manter objetivo',0);
    assert.ok(await run("document.querySelector('.v-step').innerText.includes('torre oeste')&&table.campaign.questLog[0].objectives[0].completed"));
    const advance="document.querySelectorAll('.quest-page [data-objective] input')[2].click()";
    await gm.run(advance);
    await until(()=>run("document.querySelector('.quest-milestone')?.innerText.includes('torre')&&document.querySelector('.v-step')?.innerText.includes('barqueiro')"),'progress');
    await draw(player,'.quest-compass','progress121');
    assert.equal(await run("document.querySelector('.quest-path').getAttribute('aria-valuenow')"),'2');
    await gm.run(advance);
    await until(()=>run("!document.querySelector('.quest-milestone')&&document.querySelector('.v-step')?.innerText.includes('torre')"),'undo');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:true}}))");
    await until(()=>run("!document.querySelector('.quest-compass')"),'combat hides tracker');
    console.log('PASS quest board, player choice, private clue, stage advance, undo, combat');return;
  }
  if(process.argv.includes('--lens')){
    await gm.run("table.sendHandout({title:'O observatório perdido',imageUrl:'/title-bg/observatorio.jpg',presentation:'engraving',recipientCharacterIds:[table.campaign.characters[0].id]})");
    await click('.v-store button');
    await run('table.dismissHandout()');
    const open=async()=>{
      await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
      await until(()=>run("!!document.querySelector('.v-results button')"),'menu');
      await run("Array.from(document.querySelectorAll('.v-results button')).find(b=>b.querySelector('span').textContent==='Minhas pistas').click()");
      await click('.lens-open');
      await until(()=>run("document.querySelector('.lens-sheet img')?.width>100"),'lens loaded');
      await wait(350);
    };
    await open();
    const input=async label=>{
      await run("(()=>{const e=document.querySelector('.clue-lens input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(label)+");e.dispatchEvent(new Event('input',{bubbles:true}))})()");
      await click('.clue-lens form button');
    };
    const point=await run("(()=>{const r=document.querySelector('.lens-sheet').getBoundingClientRect();return {x:Math.round(r.x+.58*r.width),y:Math.round(r.y+.44*r.height)}})()");
    const relative="(()=>{const r=document.querySelector('.lens-sheet').getBoundingClientRect();return ("+point.x+"-r.x)/r.width})()";
    const start=await run(relative);
    await run("document.querySelector('.lens-sheet').dispatchEvent(new WheelEvent('wheel',{bubbles:true,deltaY:-120,clientX:"+point.x+",clientY:"+point.y+"}))");
    await until(()=>run("document.querySelector('.lens-controls output').textContent==='120%'"),'wheel');
    assert.ok(Math.abs(await run(relative)-start)<.003);
    await click('.lens-controls [aria-pressed]');
    for(const type of ['mouseDown','mouseUp'])w.webContents.sendInputEvent({type,...point,button:'left',clickCount:1});
    await until(()=>run("!!document.querySelector('.clue-lens input')"),'marker');
    await input('A ponte de vidro');
    await until(()=>run("!!document.querySelector('.lens-pin')"),'saved');
    assert.equal(await gm.run("JSON.stringify(table.campaign).includes('ponte de vidro')||JSON.stringify(localStorage).includes('ponte de vidro')"),false);
    const esc=async()=>{for(const type of ['keyDown','keyUp'])w.webContents.sendInputEvent({type,keyCode:'Escape'});await wait(150)};
    await esc();
    assert.equal(await run("!document.querySelector('.clue-lens')&&!!document.querySelector('.v-evidence')"),true);
    await click('.v-journey header button');
    await open();
    await click('.lens-pin');
    assert.equal(await run("document.querySelector('.clue-lens input').value"),'A ponte de vidro');
    await input('O relógio da torre');
    await click('.lens-controls button[title^=Ajustar]');
    for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(170)}
    w.webContents.sendInputEvent({type:'mouseMove',...point});
    await until(()=>run("document.querySelector('.lens-tip')?.textContent==='O relógio da torre'"),'pin hover');
    for(let i=0;i<3;i++){await w.webContents.capturePage();await wait(140)}
    await shot('lens120',250);
    const left="document.querySelector('.lens-sheet').getBoundingClientRect().left";
    const baseX=await run(left);
    const from={x:point.x-130,y:point.y+55};
    w.webContents.sendInputEvent({type:'mouseDown',...from,button:'left',clickCount:1});
    await wait(100);
    w.webContents.sendInputEvent({type:'mouseMove',x:from.x+60,y:from.y,modifiers:['leftButton']});
    await wait(100);
    w.webContents.sendInputEvent({type:'mouseUp',x:from.x+60,y:from.y,button:'left',clickCount:1});
    await wait(200);
    assert.ok(Math.abs(await run(left)-baseX-60)<2,'mouse drag');
    await click('.lens-controls button[title^=Ajustar]');
    await click('.lens-pin');
    await click('.clue-lens form button[title^=Excluir]');
    await click('.clue-lens form button[title^=Excluir]');
    await until(()=>run("!document.querySelector('.lens-pin')"),'removed');
    await click('.lens-controls [aria-pressed]');
    await click('.lens-center');
    await esc();
    assert.equal(await run("!!document.querySelector('.clue-lens[open]')&&!document.querySelector('.clue-lens form')"),true);
    const [oldW,oldH]=w.getContentSize();
    w.setContentSize(550,560);await wait(460);
    assert.equal(await run("(()=>{const m=document.querySelector('.clue-lens');return m.clientWidth>=m.scrollWidth-1&&m.clientHeight>=m.scrollHeight-1})()"),true);
    w.setContentSize(oldW,oldH);
    console.log('PASS private clue, anchored wheel, click, storage, nested Escape, reopen, rename and delete');return;
  }
  if(process.argv.includes('--entrance')){
    const press=async selector=>{await gm.run("document.querySelector("+JSON.stringify(selector)+").click()");await wait(170)};
    await gm.run("window.dispatchEvent(new CustomEvent('vigilia:deploy',{detail:{monsterId:'mon-esqueleto'}}))");
    await until(()=>gm.run("!!document.querySelector('.rank-prepare')"),'prepare voice');
    await press('.v-ranks [title="Duplicar criatura"]');
    await press('.v-ranks [title="Visibilidade ao entrar no mapa"]');
    await press('.rank-prepare summary');
    await gm.run("(()=>{const el=document.querySelector('.rank-prepare select');el.selectedIndex=1;el.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await wait(150);
    await gm.run("(()=>{const el=document.querySelector('.rank-prepare textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'O sino tocou. Vocês chegaram tarde.');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(160);await press('.v-ranks li:last-child [title="Retirar da formação"]');
    assert.ok(await gm.run("document.querySelector('.v-rank-save').disabled&&document.querySelector('.rank-prepare textarea').value.includes('O sino tocou')"));
    await press('.v-ranks [title="Duplicar criatura"]');
    await gm.run("(()=>{const el=document.querySelector('.rank-prepare select');el.value='1';el.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await wait(160);await press('.v-rank-save');await press('.v-rank-load');
    assert.equal(await gm.run("document.querySelector('.rank-prepare select').selectedIndex"),1);
    await press('.v-rank-go');
    await until(()=>gm.run("!document.querySelector('.v-ranks')"),'no hidden prompt');
    const shelf=async()=>{await gm.run("window.dispatchEvent(new Event('vigilia:deploy'))");await wait(170)};
    await shelf();
    assert.ok(await gm.run("document.querySelector('.rank-line button').disabled"));
    await press('.v-rank-reveal');await press('.v-rank-reveal');
    await press('.v-ranks header button:last-child');
    await until(()=>gm.run("!!document.querySelector('.rank-line')"),'private prompt');
    await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.some(t=>t.id.startsWith('wave-')&&!t.isHidden)"),'reveal');
    assert.equal(await run("JSON.stringify(table.campaign).includes('O sino tocou')||!!document.querySelector('.rank-line,.v-voice')"),false);
    await press('.v-ranks header button:last-child');
    await shelf();
    await gm.run("(()=>{const b=document.querySelector('.rank-line button');b.click();b.click()})()");
    for(const client of [gm,player])await until(()=>client.run("!!document.querySelector('.v-voice[data-speaking$=\"-1\"]')"),'speaker two');
    await shot('entrance101');
    assert.equal(await run("Object.values(table.tokenSpeeches).some(t=>t.waiting>0)"),false);
    assert.equal(await gm.run("!!document.querySelector('.rank-line')"),false);
    await gm.run("table.emitTokenSpeech({mapId:table.campaign.activeMapId,tokenId:'t1',speakerName:'Teste',color:'#fff',text:'A saída fica atrás do altar.'})");
    await until(()=>run("!!document.querySelector('.v-voice[data-speaking=t1]')"),'second voice');
    await click('.voice-recall>button');
    await until(()=>run("document.querySelectorAll('.voice-recall li').length===2"),'recent lines');
    await shot('voices102');
    await click('.voice-recall li:first-child [title^="Guardar fala"]');
    await click('.voice-recall .recall-saved');
    await until(()=>run("document.querySelector('.clue-voice')?.textContent.includes('A saída fica atrás do altar.')"),'saved voice');
    await click('.clue-quotes');
    await run("(()=>{const el=document.querySelector('.v-evidence textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Levar uma tocha e procurar marcas na pedra.');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(180);await shot('quote103');
    await click('.book-tools');
    const savePath=path.join(temp,'pistas.json');
    w.webContents.session.once('will-download',(_e,item)=>item.setSavePath(savePath));
    await click('.book-transfer button');
    await until(()=>fs.existsSync(savePath),'download clues');
    const backup=JSON.parse(fs.readFileSync(savePath,'utf8'));
    assert.ok(backup.book.evidence[0].note.includes('tocha'));
    const upload=async data=>run("(()=>{const input=document.querySelector('.book-transfer input[type=file]');const transfer=new DataTransfer();transfer.items.add(new File(["+JSON.stringify(JSON.stringify(data))+"],'test.json'));input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await upload({...backup,owner:{...backup.owner,role:'gm'}});
    await until(()=>run("!!document.querySelector('.book-transfer [role=alert]')"),'wrong role');
    const prior=backup.book.evidence[0];
    backup.book.evidence=[{...prior,note:'Investigar o altar.'},{...prior,clue:{...prior.clue,id:'extra',title:'O barqueiro',text:'A maré sobe à meia-noite.'},note:''}];
    await upload(backup);
    await click('.book-inspect details:last-child summary');
    await click('.book-transfer input[type=checkbox]');
    await shot('transfer104');
    await click('.book-apply');
    await until(()=>run("document.querySelectorAll('.v-pages nav button').length===2"),'fresh clue');
    await click('.v-evidence button');await click('.v-evidence button');
    await until(()=>run("document.querySelector('.v-evidence textarea')?.value.includes('Investigar o altar.')"),'merged notes');
    assert.ok(await run("document.querySelector('.v-evidence textarea').value.includes('tocha')"));
    for(const [query,count] of [['taverna',0],['cripta',1],['saida',1]]){
      await run("(()=>{const el=document.querySelector('.v-pages aside input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(query)+");el.dispatchEvent(new Event('input',{bubbles:true}))})()");
      await until(()=>run("document.querySelectorAll('.v-pages nav button').length==="+count),'clue search '+query);
    }
    await click('.v-journey header button');
    await click('.voice-recall>button');
    const search=async value=>{
      await run("(()=>{const el=document.querySelector('.voice-recall input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}))})()");await wait(130)
    };
    await search('saida');
    assert.equal(await run("document.querySelectorAll('.voice-recall li').length"),1);
    const camera="document.querySelector('.battle-frame').style.transform";
    const before=await run(camera),other=await gm.run(camera);
    await click('.voice-recall li button');
    assert.notEqual(await run(camera),before);
    assert.equal(await gm.run(camera),other);
    await click('.signal-return');
    assert.equal(await run(camera),before);
    await until(()=>run("!document.querySelector('.v-voice')"),'bubbles expire');
    await click('.voice-recall>button');
    assert.equal(await run("document.querySelectorAll('.voice-recall li').length"),2);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id.startsWith('wave-')?{...t,hideNameFromPlayers:true}:t)}))}))");
    await until(()=>run("document.querySelector('.voice-recall li:last-child strong')?.textContent==='???'"),'mask historical name');
    await click('.voice-recall li:last-child [title^="Guardar fala"]');
    await click('.voice-recall li:last-child .recall-saved');
    await until(()=>run("document.querySelector('.clue-voice figcaption')?.textContent.includes('???')"),'masked quote');
    await click('.v-journey header button');await click('.voice-recall>button');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id.startsWith('wave-')?{...t,isHidden:true}:t)}))}))");
    await until(()=>run("document.querySelectorAll('.voice-recall li').length===1"),'hidden speaker');
    await click('.voice-recall footer button');await click('.voice-recall footer button:last-child');
    assert.equal(await run("!!document.querySelector('.voice-recall')"),false);
    assert.ok(await gm.run("!!document.querySelector('.voice-recall')"));
    const evidence="JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('vigilia-fieldbook-')))||'{}').evidence||[]";
    const saved=await run(evidence);
    assert.equal(saved.length,2);
    assert.ok(!JSON.stringify(saved).includes('Esqueleto'));
    assert.ok(saved[1].note.includes('tocha'));
    assert.equal((await gm.run(evidence)).length,0);
    console.log('PASS private quotes, masked identity, note survives clearing recent speech');
    console.log('PASS local speech recall, masking, fog-safe locate, search, expiry, return and clear');
    console.log('PASS hidden wave, private saved line, second speaker, postponement and double click');return;
  }
  if(process.argv.includes('--scene-clocks')){
    await gm.run("table.runGmCommand({kind:'clock',mapId:table.campaign.activeMapId,title:'A guarda chega',steps:4})");
    await until(()=>gm.run("!!document.querySelector('.v-clock header button[title^=Gerenciar]')"),'clock');
    const press=async selector=>{await gm.run("document.querySelector("+JSON.stringify(selector)+").click()");await wait(150)};
    await press('.v-clock header button[title^=Gerenciar]');
    await press('.clock-desk form button:nth-child(2)');await press('.clock-round input');
    await gm.run("(()=>{const el=document.querySelector('.clock-desk form input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'O portal se abre');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(150);await press('.clock-desk .v-gold');
    await until(()=>run("document.querySelectorAll('.v-clock .scene-meter').length===2 && table.campaign.storyClocks[1].tone==='goal'"),'goal');
    assert.equal(await run("document.querySelectorAll('.v-clock .scene-meter button').length"),0);
    const results=await gm.run("Promise.allSettled([1,2].map(()=>table.runGmCommand({kind:'tick',id:table.campaign.storyClocks[0].id,delta:1,revision:0}))).then(r=>r.map(e=>e.status).sort())");
    assert.deepEqual(results,['fulfilled','rejected']);
    await click('.v-clock header button');
    assert.equal(await gm.run("document.querySelectorAll('.v-clock .scene-meter').length"),2);
    await click('.v-clock header button');
    for(let i=0;i<3;i++)await press('.v-clock button[aria-label="Avançar A guarda chega"]');
    for(let i=0;i<5;i++)await press('.v-clock button[aria-label="Avançar O portal se abre"]');
    await until(()=>run("document.querySelector('.v-clock').textContent.includes('Falta uma etapa') && document.querySelector('.v-clock').textContent.includes('concretizou')"),'two outcomes');
    await shot('clocks99');
    const forward='button[title^="Próximo Turno"]';
    await press(forward);
    await until(()=>run("table.campaign.combat.currentTurnIndex===1"),'second actor');
    assert.equal(await run("table.campaign.storyClocks[1].filled"),5);
    await press(forward);
    for(const client of [gm,player])await until(()=>client.run("table.campaign.combat.round===2&&table.campaign.storyClocks[1].filled===6"),'new round');
    await press('.v-clock button[aria-label="Recuar O portal se abre"]');
    await press('button[title="Turno Anterior"]');
    await until(()=>run("table.campaign.combat.round===1"),'rewound');
    await press(forward);
    await until(()=>run("table.campaign.combat.round===2"),'revisited');
    assert.equal(await run("table.campaign.storyClocks[1].filled"),5);
    console.log('PASS automatic goal on round, sender confirmation, manual correction and no replay');
    await press('.v-clock header button[title^=Gerenciar]');
    await press('.clock-desk button[title^=Reiniciar]');
    await press('.clock-entry>div button:last-child');
    await until(()=>run("table.campaign.storyClocks[0].filled===0&&table.campaign.storyClocks[1].filled===5"),'reset');
    await press('.clock-desk header button');
    const prepare=async()=>{
      await gm.run("window.dispatchEvent(new CustomEvent('vigilia:deploy',{detail:{monsterId:'mon-esqueleto'}}))");
      await until(()=>gm.run("!!document.querySelector('.rank-trigger select')"),'link to clock');
      await gm.run("(()=>{const el=document.querySelector('.rank-trigger select');el.selectedIndex=2;el.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await wait(100);await press('.v-rank-save');await press('.v-ranks header button:last-child');
    };
    await prepare();await prepare();
    assert.equal(await gm.run("!!document.querySelector('.v-ranks')"),false);
    const complete=()=>press('.v-clock button[aria-label="Avançar O portal se abre"]');
    await complete();
    await until(()=>gm.run("!!document.querySelector('.rank-all')"),'both waves');
    assert.equal(await run("!!document.querySelector('.v-ranks')"),false);
    assert.equal(await run("table.campaign.combat.combatants.length"),2);
    await press('.v-ranks header button:last-child');
    assert.equal(await gm.run("!!document.querySelector('.rank-all')"),false);
    await press('.v-clock button[aria-label="Recuar O portal se abre"]');
    assert.equal(await gm.run("!!document.querySelector('.v-ranks')"),false);
    await complete();
    await until(()=>gm.run("!!document.querySelector('.rank-all')"),'rearmed');
    for(let i=0;i<3;i++){await gm.w.webContents.capturePage();await wait(130)}
    assert.ok(await gm.run("document.querySelector('.v-ranks').getBoundingClientRect().top>document.querySelector('.initiative-rail').getBoundingClientRect().bottom"));
    fs.writeFileSync('release/previews/waves100.png',(await gm.w.webContents.capturePage()).toPNG());
    await press('.v-ranks .v-rank-load');
    assert.equal(await run("!!document.querySelector('.v-rank-preview')"),false);
    const acting="table.campaign.combat.combatants[table.campaign.combat.currentTurnIndex].id";
    const turn=await gm.run(acting);
    await press('.v-rank-go');
    for(const user of [gm,player]){
      await until(()=>user.run("table.campaign.combat.combatants.length===3"),'confirmed wave');
      assert.equal(await user.run(acting),turn);
    }
    await press('.v-ranks .v-rank-load');
    assert.equal(await gm.run("document.querySelector('.v-rank-go').disabled"),true);
    await press('.v-rank-fix');
    assert.equal(await gm.run("document.querySelector('.v-rank-go').disabled"),false);
    await gm.run("table.runGmCommand({kind:'tick',id:table.campaign.storyClocks[1].id,delta:'remove'})");
    await until(()=>gm.run("document.querySelector('.v-rank-save').disabled"),'missing clock');
    console.log('PASS private reinforcement reminders, multiple groups, rearm, occupied squares and missing clock');
    console.log('PASS two clocks, stale tick, player controls, local collapse, warning, completion and reset');return;
  }
  if(process.argv.includes('--radar')){
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},characters:c.characters.slice(0,2).map((h,i)=>({...h,hp:i?1:34,tokenMapId:c.activeMapId})),maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,gridWidth:44,tokens:m.tokens.map((t,i)=>i?{...t,hp:1,x:41,y:11}:t)})}))");
    await until(()=>run("table.campaign.characters[1].hp===1 && document.querySelector('.battle-frame')!==null"),'radar sync');
    const openRadar="document.querySelector('button[title^=\"Radar de Jogadores\"]').click()";
    const camera="JSON.stringify([document.querySelector('.battle-frame').style.transform,document.querySelector('.battle-frame').offsetWidth])";
    await wait(350);
    const original=await gm.run(camera),other=await run(camera);
    if(process.argv.includes('--art')){
      await gm.run("document.querySelector('button[title^=\"Pedir teste de perícia\"]').click()");
      await until(()=>gm.run("!!document.querySelector('.v-test .v-request')"),'quick panel');
      for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(160)}
      const panel=await gm.run("(()=>{const r=document.querySelector('.v-test').getBoundingClientRect();return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
      assert.ok(panel.x>=0&&panel.y>=0);
      fs.writeFileSync('release/previews/roll117.png',(await gm.w.webContents.capturePage(panel)).toPNG());
      await gm.run("document.querySelector('.v-test header button').click()");
      await until(()=>gm.run("!document.querySelector('.v-test')"),'close quick panel');
    }
    await gm.run(openRadar);
    await until(()=>gm.run("document.querySelectorAll('.radar-vital').length===2"),'both heroes');
    for(let i=0;i<3;i++){await gm.w.webContents.capturePage();await wait(150)}
    assert.equal(await gm.run("document.querySelectorAll('.radar-land i').length"),2);
    assert.equal(await run("!!document.querySelector('.radar-land')"),false);
    await gm.run("document.querySelector('.radar-locate').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))");
    await until(()=>gm.run("!!document.querySelector('.radar-land i[data-active=true]')"),'marker highlight');
    const crop=await gm.run("(()=>{const r=document.querySelector('.radar-folio').getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
    assert.ok(crop.y>=0);
    await gm.w.webContents.capturePage();await wait(250);
    fs.writeFileSync('release/previews/chart117.png',(await gm.w.webContents.capturePage(crop)).toPNG());
    fs.writeFileSync('release/previews/radar117.png',(await gm.w.webContents.capturePage()).toPNG());
    const collapse="document.querySelector('.radar-chart>button').click()";
    await gm.run(collapse);
    await until(()=>gm.run("!document.querySelector('.radar-land')&&!!document.querySelector('.radar-frame')"),'hide chart');
    await gm.run(collapse);
    await until(()=>gm.run("!!document.querySelector('.radar-mesh')"),'restore chart');
    const low="document.querySelector('.radar-filter button:last-child').click()";
    await gm.run(low);
    await until(()=>gm.run("document.querySelectorAll('.radar-entry').length===1 && !!document.querySelector('.radar-vital[data-low=true]')"),'low hp');
    assert.equal(await gm.run("document.querySelectorAll('.radar-land i').length===1&&!!document.querySelector('.radar-land i[data-wounded=true]')"),true);
    const online="document.querySelector('.radar-filter button:first-child').click()";
    await gm.run(online);
    await until(()=>gm.run("!!document.querySelector('.radar-atlas [role=status]')&&!document.querySelector('.radar-frame')"),'both filters');
    await gm.run(low);await wait(100);
    assert.equal(await gm.run("document.querySelectorAll('.radar-entry').length"),1);
    await gm.run(online);await wait(100);
    await gm.run("document.querySelector('.radar-frame').click()");
    await until(()=>gm.run("!!document.querySelector('.signal-return') && !document.querySelector('.radar-atlas')"),'frame');
    assert.notEqual(await gm.run(camera),original);
    assert.equal(await gm.run("[...document.querySelectorAll('[data-voice-anchor]')].filter(n=>{const r=n.getBoundingClientRect();return r.left>60&&r.right<innerWidth-60&&r.top>70&&r.bottom<innerHeight-100}).length"),2);
    assert.equal(await run(camera),other);
    await gm.run("document.querySelector('.signal-return').click()");
    await until(async()=>await gm.run(camera)===original,'restore zoom and pan');
    assert.equal(await run(camera),other);
    assert.deepEqual(await run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.map(t=>t.x)"),[2,41]);
    await gm.run(openRadar);
    await until(()=>gm.run("!!document.querySelector('.radar-land')"),'chart');
    await wait(440);
    const target=await gm.run("(()=>{const b=document.querySelector('.radar-land').getBoundingClientRect();return {x:Math.round(b.left+b.width*.75),y:Math.round(b.top+b.height*.5)}})()");
    for(const type of ['mouseDown','mouseUp'])gm.w.webContents.sendInputEvent({type,...target,button:'left',clickCount:1});
    await until(()=>gm.run("!!document.querySelector('.signal-return')&&!document.querySelector('.radar-atlas')"),'chart focus');
    assert.notEqual(await gm.run(camera),original);
    assert.equal(await run(camera),other);
    await gm.run("document.querySelector('.signal-return').click()");
    await until(async()=>await gm.run(camera)===original,'restore after chart');
    const [oldW,oldH]=gm.w.getContentSize();
    gm.w.setContentSize(960,600);
    await wait(450);
    await gm.run(openRadar);
    await until(()=>gm.run("!!document.querySelector('.radar-land')"),'compact chart');
    await wait(240);
    const fits=await gm.run("(()=>{const el=document.querySelector('.radar-folio'),b=el.getBoundingClientRect();return [b.x,b.y,innerWidth-b.right,innerHeight-b.bottom,el.clientWidth-el.scrollWidth]})()");
    assert.ok(fits.every(n=>n>=-1),JSON.stringify(fits));
    await gm.run("document.querySelector('[title=\"Fechar Radar\"]').click()");
    gm.w.setContentSize(oldW,oldH);
    await wait(450);
    console.log('PASS private miniature, focus, filtering, click and return');
    const source=await gm.run("table.campaign.activeMapId");
    await gm.run("table.updateCampaign(c=>({...c,maps:[c.maps.find(m=>m.id===c.activeMapId),{...c.maps.find(m=>m.id===c.activeMapId),id:'gate95',name:'Jardim das Cinzas',tokens:[],gridWidth:20,gridHeight:12,elementalSurfaces:{'10,6':'fire'}}]}))");
    await until(()=>run("table.campaign.maps.some(m=>m.id==='gate95')"),'radar destination');
    async function send(){
      await gm.run(openRadar);
      await until(()=>gm.run("!!document.querySelector('.radar-destinations select')"),'select hero');
      await gm.run("(()=>{const s=document.querySelector('.radar-destinations select');s.value='gate95';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await until(()=>gm.run("!!document.querySelector('.v-voyage[open] .v-landing')"),'preview');
    }
    await send();
    assert.equal(await gm.run("document.querySelectorAll('.v-passenger').length"),1);
    assert.equal(await gm.run("document.querySelector('.v-landing').textContent.includes('11, 7')"),false);
    for(let i=0;i<3;i++){await gm.w.webContents.capturePage();await wait(150)}
    fs.writeFileSync('release/previews/landing95.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("document.querySelector('.v-voyage header button').click()");
    await wait(150);
    assert.equal(await run("table.campaign.maps[1].tokens.length"),0);
    await send();
    await gm.run("document.querySelector('.v-embark').click()");
    for(const client of [gm,player]){
      await until(()=>client.run("table.campaign.maps[1].tokens.length===1"),'arrival');
      assert.equal(await client.run("table.campaign.activeMapId"),source);
      assert.equal(await client.run("table.campaign.characters[0].tokenMapId"),'gate95');
      assert.equal(await client.run("table.campaign.maps[0].tokens.length"),1);
      assert.equal(await client.run("table.campaign.maps[1].tokens.some(t=>t.x===10&&t.y===6)"),false);
    }
    await until(()=>gm.run("!document.querySelector('.v-voyage')"),'radar dialog closed');
    await gm.run("window.dispatchEvent(new CustomEvent('vigilia:travel',{detail:table.campaign.activeMapId}))");
    await until(()=>gm.run("!!document.querySelector('.v-voyage header select')&&!!document.querySelector('button.v-passenger')"),'atlas grouped travel');
    await gm.run("document.querySelector('.v-embark').click()");
    for(const client of [gm,player])await until(()=>client.run("table.campaign.maps[0].tokens.length===2 && table.campaign.maps[1].tokens.length===0"),'group return');
    await until(()=>gm.run("!document.querySelector('.v-voyage')"),'return complete');
    await gm.run("window.dispatchEvent(new CustomEvent('vigilia:travel',{detail:'gate95'}))");
    await until(()=>gm.run("document.querySelectorAll('.v-formation option').length===3"),'formation editor');
    const pick=async index=>{await gm.run("(()=>{const e=document.querySelector('.v-formation select');e.selectedIndex="+index+";e.dispatchEvent(new Event('change',{bubbles:true}))})()");await wait(100)};
    const place=async(x,y)=>{await gm.run("(()=>{const e=document.querySelector('.v-chart svg'),p=new DOMPoint("+x+"+.5,"+y+"+.5).matrixTransform(e.getScreenCTM());e.dispatchEvent(new MouseEvent('click',{clientX:p.x,clientY:p.y,bubbles:true}))})()");await wait(100)};
    await pick(2);await place(10,6);
    assert.equal(await gm.run("document.querySelector('.v-embark').disabled"),true);
    await place(6,4);await pick(1);await place(6,4);
    assert.equal(await gm.run("document.querySelector('.v-embark').disabled"),true);
    await place(13,7);
    await until(()=>gm.run("document.querySelectorAll('.v-chart circle[fill=\"#8dd8ed\"]').length===2"),'both fixed');
    for(let i=0;i<3;i++){await gm.w.webContents.capturePage();await wait(150)}
    fs.writeFileSync('release/previews/formation96.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("document.querySelector('.v-formation button').click()");
    await until(()=>gm.run("document.querySelectorAll('.v-chart circle[fill=\"#8dd8ed\"]').length===1"),'release only one');
    await pick(1);await place(12,7);
    const keyboard=key=>gm.run("document.querySelector('.v-chart svg').dispatchEvent(new KeyboardEvent('keydown',{key:'"+key+"',bubbles:true}))");
    await keyboard('ArrowRight');await wait(100);
    assert.equal(await gm.run("document.querySelector('.v-embark').disabled"),true);
    await keyboard('Enter');await wait(100);
    const book=async sel=>{await gm.run("document.querySelector('.v-formations "+sel+"').click()");await wait(100)};
    await book('summary');
    await gm.run("(()=>{const el=document.querySelector('.v-formations form input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Sentinelas');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(120);await book('form button');
    await until(()=>gm.run("!!document.querySelector('.v-formations small')"),'save formation');
    await gm.run("document.querySelector('.v-voyage header button').click()");
    await wait(150);
    await gm.run("window.dispatchEvent(new CustomEvent('vigilia:travel',{detail:'gate95'}))");
    await until(()=>gm.run("!!document.querySelector('.v-formations small')"),'reload formation');
    await book('summary');await book('div button');
    await book('div:last-of-type button');
    await place(0,0);
    assert.equal(await gm.run("document.querySelector('.v-embark').disabled"),true);
    await place(9,5);
    await until(()=>gm.run("!document.querySelector('.v-embark').disabled"),'move linked positions');
    for(let i=0;i<3;i++){await gm.w.webContents.capturePage();await wait(150)}
    fs.writeFileSync('release/previews/formation97.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("document.querySelector('.v-embark').click()");
    for(const client of [gm,player]){
      await until(()=>client.run("table.campaign.maps[1].tokens.length===2"),'formation sent');
      assert.deepEqual(await client.run("table.campaign.maps[1].tokens.map(t=>[t.id,t.x,t.y])"),[['t0',8,8],['t1',11,1]]);
    }
    await until(()=>gm.run("!document.querySelector('.v-voyage')"),'arrival complete');
    await gm.run("window.dispatchEvent(new CustomEvent('vigilia:travel',{detail:"+JSON.stringify(source)+"}))");
    await until(()=>gm.run("document.querySelectorAll('button.v-passenger').length===2"),'other map');
    await gm.run("document.querySelector('button.v-passenger').click()");
    await book('summary');await book('div button');
    assert.equal(await gm.run("document.querySelectorAll('.v-chart circle[fill=\"#8dd8ed\"]').length"),1);
    assert.equal(await gm.run("document.querySelector('.v-passenger[aria-pressed=true] small').textContent.includes('19, 6')"),true);
    await book('div button:nth-child(2)');await book('div button:nth-child(3)');
    assert.equal(await gm.run("!!document.querySelector('.v-formations small')"),false);
    await gm.run("document.querySelector('.v-voyage header button').click()");
    console.log('PASS persistence, rotation, bounds, translation, subset in other map and preset deletion');
    console.log('PASS manual formation, hazard, overlap, release, roster order and exact positions on both screens');
    console.log('PASS Atlas return after individual transfer');
    console.log('PASS radar transfer preview, hazard avoidance, cancellation and individual travel');
    console.log('PASS GM party framing, low HP filter, both tokens visible, local zoom and return');return;
  }
  if(process.argv.includes('--correction-review')){
    for(const cl of [gm,player])await cl.run("window.watchMap=true;window.testCombat=true;window.drawer=true");
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===0?{...h,tempHp:3}:h)}))");
    await until(()=>run("table.myCharacter.tempHp===3"),'temporary HP ready');
    const hp=await run('table.myCharacter.hp');
    await gm.run("table.applyDamage('t0',8,false)");
    await until(()=>gm.run("!!document.querySelector('[data-correct]')"),'correction visible');
    assert.equal(await run("!!document.querySelector('[data-correct]')"),false);
    await gm.run("document.querySelector('[data-correct]').click()");
    const draft=async v=>gm.run("(()=>{const el=document.querySelector('.correction-review input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'"+v+"');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    const submit=()=>gm.run("document.querySelector('.correction-review footer button:last-child').click()");
    const values="Array.from(document.querySelectorAll('.review-change b'),el=>Number(el.innerText))";
    await draft(2);
    assert.deepEqual(await gm.run(values),[hp-5,hp,0,1]);
    assert.equal(await run('table.myCharacter.hp'),hp-5);
    await gm.run("table.applyDamage('t0',2,false)");
    await until(()=>gm.run("!!document.querySelector('.correction-review [role=alert]')"),'stale preview');
    assert.deepEqual(await gm.run(values),[hp-7,hp-2,0,1]);
    await submit();
    assert.equal(await run('table.myCharacter.hp'),hp-7);
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(200)}
    fs.writeFileSync('release/previews/correction91.png',(await gm.w.webContents.capturePage()).toPNG());
    await submit();
    for(const cl of [gm,player]){
      await until(()=>cl.run('table.campaign.characters[0].hp==='+ (hp-2)+' && table.campaign.characters[0].tempHp===1'),'applied once');
      assert.equal(await cl.run("table.campaign.combatLog.filter(e=>e.correctionOf).length"),1);
    }
    console.log('PASS preview and stale HP review, two impacts, ward restoration, correction synchronized once');
    return;
  }
  if(process.argv.includes('--map-impact')){
    await gm.run(`table.updateCampaign(c=>{const m=c.maps.find(m=>m.id===c.activeMapId);
      const t={...m.tokens[1],id:'mirror',name:'Guardião',type:'monster',referenceId:'mon-esqueleto',hp:16,maxHp:20};
      const clone={...m,id:'mirror-map',tokens:[{...t,hp:9,name:'Guardião oeste'}]};
      return {...c,maps:[clone,{...m,tokens:[...m.tokens,t]}],combat:{...c.combat,combatants:[...c.combat.combatants,{...t,tokenId:t.id,id:'guard',effects:[],initiative:2}]}}})`);
    const mirrors="['mirror-map','map-cripta'].map(id=>table.campaign.maps.find(m=>m.id===id)?.tokens.find(t=>t.id==='mirror'))";
    const pair=mirrors+".map(t=>t?.hp)";
    const hit="table.campaign.combatLog.find(e=>e.eventId==='hit-mirror'&&e.vitality)";
    await until(()=>run(pair+".join()==='9,16'"),'two maps same token ID');
    await gm.run("table.applyDamage('mirror',4,false,undefined,undefined,'cond-caido',2,false,{eventId:'hit-mirror'})");
    await until(()=>gm.run("!!"+hit),'mirror hit');
    for(const cl of [gm,player]){
      await until(()=>cl.run(pair+".join()==='9,12'"),'only active map damaged');
      assert.deepEqual(await cl.run(mirrors+".map(t=>t.activeConditionIds.includes('cond-caido'))"),[false,true]);
    }
    const original=await gm.run('table.campaign.activeMapId');
    assert.equal(await gm.run(hit+'.vitality.mapId'),original);
    await gm.run("table.updateCampaign(c=>({...c,activeMapId:'mirror-map'}))");
    await until(()=>run("table.campaign.activeMapId==='mirror-map'"),'other map active');
    await gm.run("table.applyDamage('mirror',2,true)");
    await until(()=>run(pair+".join()==='11,12'"),'heal other map');
    await gm.run("table.runGmCommand({kind:'correct',entryId:"+hit+".id,revision:0,amount:1})");
    await until(()=>run(pair+".join()==='11,15'"),'old impact corrected on origin map');
    await gm.run("table.applyDamage('mirror',2,false,undefined,undefined,'cond-abencoado',3,false,{mapId:"+JSON.stringify(original)+"})");
    await until(()=>run(pair+".join()==='11,13'"),'late damage in paused encounter');
    await gm.run("table.updateCampaign(c=>({...c,activeMapId:"+JSON.stringify(original)+"}))");
    await until(()=>gm.run("table.campaign.combat.combatants.find(c=>c.tokenId==='mirror')?.hp===13"),'resume corrected HP');
    assert.deepEqual(await gm.run(pair),[11,13]);
    assert.equal(await gm.run("table.campaign.combat.combatants.find(c=>c.tokenId==='mirror').effects.find(e=>e.conditionId==='cond-abencoado')?.remainingRounds"),3);
    console.log('PASS mirrored token IDs, separate damage, conditions, healing, delayed correction and resumed HP');
    return;
  }
  if(process.argv.includes('--report')){
    for(const cl of [gm,player])await cl.run("window.watchMap=true;window.testCombat=true;window.drawer=true");
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,tempHp:2}:h)}))");
    await until(()=>run("table.campaign.characters[1].tempHp===2"),'ward');
    const hp=await run("table.campaign.characters[1].hp");
    await run("table.applyDamage('t1',8,false,undefined,undefined,undefined,undefined,false,{sourceTokenId:'t0',eventId:'test-score'})");
    await until(()=>gm.run("table.campaign.characters[1].hp==="+(hp-6)),'damage');
    await gm.run("table.runGmCommand({kind:'correct',entryId:table.campaign.combatLog.find(e=>e.eventId==='test-score').id,revision:0,amount:5})");
    await until(()=>run("table.campaign.characters[1].hp==="+(hp-3)),'corrected');
    await run("table.applyDamage('t1',99,true,undefined,undefined,undefined,undefined,false,{sourceTokenId:'t1',eventId:'test-heal'})");
    await until(()=>gm.run("table.campaign.characters[1].hp>="+hp),'capped heal');
    const healed=await gm.run("table.campaign.characters[1].hp")-hp+3;
    await gm.run("table.endCombatWithSummary()");
    for(const cl of [gm,player]){
      await until(()=>cl.run("table.activeMvpSummary?.id && table.campaign.battleReports?.[0]?.id===table.activeMvpSummary.id"),'report received');
      assert.deepEqual(await cl.run("[table.activeMvpSummary.totalDamageDealt,table.activeMvpSummary.totalHealingDone,table.activeMvpSummary.participants.length]"),[5,healed,2]);
      await cl.run("table.dismissMvpSummary()");
      await until(()=>cl.run("!!document.querySelector('.archive-trophy')"),'archive');
      await cl.run("document.querySelector('.archive-trophy').click()");
      assert.equal(await cl.run("!!document.querySelector('.battle-archive[open] .battle-pay')"),cl===gm);
    }
    assert.equal(await run("table.campaign.battleBooks"),undefined);
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(200)}
    fs.writeFileSync('release/previews/report87.png',(await gm.w.webContents.capturePage()).toPNG());
    assert.equal(await run("table.campaign.battleReports[0].reward"),undefined);
    const tap=selector=>gm.run("document.querySelector('"+selector+"').click()");
    const fillArchive=(cl,selector,value)=>cl.run("(()=>{const el=document.querySelector('"+selector+"');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await tap('.archive-heading button');
    await fillArchive(gm,'.archive-page form input','A Vigília do Rei Oco');
    await tap('.archive-page form button');
    await until(()=>run("document.querySelector('.archive-heading h3')?.innerText==='A Vigília do Rei Oco'"),'title shared');
    await tap('.archive-heading button:last-child');
    await until(()=>run("table.campaign.battleReports[0].pinned"),'pin shared');
    await tap('.skip-reward');
    await until(()=>gm.run("!document.querySelector('.battle-pay') && table.campaign.battleReports[0].reward.skipXp"),'no XP');
    assert.equal(await run("!!document.querySelector('.skip-reward')"),false);
    await tap('.skip-reward');
    await until(()=>gm.run("!!document.querySelector('.battle-pay')"),'reopen XP');
    await fillArchive(player,'.archive-layout input','outro');
    assert.equal(await run("!!document.querySelector('.archive-empty')"),true);
    await fillArchive(player,'.archive-layout input','vigilia rei');
    await until(()=>run("!!document.querySelector('.archive-heading')"),'accent insensitive');
    await tap('.archive-tabs button:last-child');
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(200)}
    fs.writeFileSync('release/previews/archive89.png',(await gm.w.webContents.capturePage()).toPNG());
    const before=await run("table.campaign.characters.map(h=>h.xp||0)");
    await gm.run("document.querySelector('.battle-archive .battle-pay').click()");

    await until(()=>gm.run("!!document.querySelector('.battle-payout[open] .payout-heroes input')"),'select recipients');
    await gm.run("document.querySelector('.battle-payout[open] .payout-presets button:last-child').click()");
    assert.equal(await gm.run("document.querySelector('.battle-payout[open] footer button').disabled"),true);
    await gm.run("document.querySelector('.battle-payout[open] .payout-heroes input').click()");
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(200)}
    fs.writeFileSync('release/previews/xp88.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("(()=>{const b=document.querySelector('.battle-payout[open] footer button');b.click();b.click()})()");
    const expected=[...before];expected[0]+=150;
    for(const cl of [gm,player]){
      await until(()=>cl.run("!!document.querySelector('.battle-archive .battle-paid')"),'receipt visible');
      assert.deepEqual(await cl.run("table.campaign.characters.map(h=>h.xp||0)"),expected);
      assert.equal(await cl.run("table.campaign.combatLog.filter(e=>e.category==='xp').length"),1);
      assert.equal(await cl.run("!!document.querySelector('.battle-pay')"),false);
    }
    w.destroy();
    const back=await open('player');
    await until(()=>back.run("table.campaign.battleReports?.[0]?.reward?.paid?.amount===150"),'receipt after reconnect');
    assert.deepEqual(await back.run("table.campaign.characters.map(h=>h.xp||0)"),expected);
    assert.deepEqual(await back.run("table.campaign.battleReports[0].reward.participants"),[]);
    console.log('PASS scored damage, capped healing, selective XP, double click and receipt on reconnect');
    return;
  }
  if(process.argv.includes('--closing')){
    await gm.run(`window.turnTest=true;window.watchMap=true;table.updateCampaign(c=>({...c,
      characters:c.characters.map((h,i)=>({...h,activeConditionIds:[i?'cond-caido':'cond-abencoado']})),
      combat:{...c.combat,combatants:c.combat.combatants.map((cb,i)=>({...cb,effects:[{
        id:'timer'+i,remainingRounds:2+i,conditionId:i?'cond-caido':'cond-abencoado',label:i?'Caído':'Abençoado'}]}))}}))`);
    const press=selector=>gm.run("document.querySelector('"+selector+"').click()");
    const end='[title="Encerrar Combate"]';
    await until(()=>gm.run("!!document.querySelector('[title^=Sincronizar]')"),'reroll');
    await press('[title^=Sincronizar]');
    await until(()=>run("table.campaign.combat.openingId&&table.campaign.combat.combatants.every(c=>c.effects.length===1)"),'rerolled with effects');
    await press(end);
    await until(()=>gm.run("document.querySelectorAll('.closing-choices input').length===2"),'review');
    await press('.close-encounter footer button');
    assert.equal(await gm.run('table.campaign.combat.active'),true);
    await wait(150);await press(end);
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,combatants:c.combat.combatants.map(cb=>({...cb,effects:cb.effects.map(e=>({...e,remainingRounds:e.remainingRounds+1}))}))}}))");
    await until(()=>gm.run("!!document.querySelector('.close-encounter [role=status]')"),'stale choices');
    await press('.close-encounter footer button:last-child');
    await press('.closing-choices input');
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(200)}
    fs.writeFileSync('release/previews/closure86.png',(await gm.w.webContents.capturePage()).toPNG());
    await press('.close-encounter footer button:last-child');
    for(const client of [gm,player]){
      await until(()=>client.run("!table.campaign.combat.active"),'closed');
      assert.deepEqual(await client.run("table.campaign.characters.slice(0,2).map(h=>h.activeConditionIds)"),[[],['cond-caido']]);
    }
    console.log('PASS reroll timers, cancel, stale review and selective removal on both clients');
    return;
  }
  if(process.argv.includes('--fall-panel')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>({...h,ownerPlayerId:i===1?'rescue':h.ownerPlayerId,customAbilities:[{id:'feather',name:'Queda Suave',actionType:'Reação',costMp:i?2:3}]})),maps:c.maps.map(m=>({...m,tokens:m.tokens.map((t,i)=>({...t,faction:'ally',elevationMeters:i?3:9}))}))}))");
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,customAbilities:h.customAbilities.map(a=>({...a,range:'12 m'}))}:h)}))");
    const other=await open('player','rescue');
    await until(()=>other.run("table.myCharacter?.mp===6"),'ally');
    const hp=await run("table.myCharacter.hp");
    await gm.run("table.triggerFallDamageCheck('t0',undefined,'Perdeu a concentração em Voo.');table.triggerFallDamageCheck('t1')");
    await until(()=>run("table.fallDamagePrompt?.queueCount===2 && !!document.querySelector('.fall-panel .fall-roll')"),'two falls');
    assert.equal(await run("document.querySelectorAll('.fall-panel section button').length"),1);
    assert.equal(await run("document.querySelector('.fall-risk').innerText.includes('3–18')"),true);
    assert.equal(await other.run("!!document.querySelector('.fall-roll')"),false);
    await until(()=>gm.run("document.querySelector('.fall-queue')?.textContent.includes(table.campaign.characters[1].name)"),'GM queue');
    for(const client of [player,other]){
      assert.equal(await client.run("table.fallDamagePrompt.upcoming"),undefined);
      assert.equal(await client.run("!!document.querySelector('.fall-queue')"),false);
    }
    assert.ok(await other.run("document.querySelector('.fall-panel section button').innerText.includes('6 → 4')"));
    assert.ok(await other.run("document.querySelector('.fall-panel section button').innerText.includes('de 12 m')"));
    const snapFall=async(client,name)=>{
      for(let i=0;i<4;i++){await client.w.webContents.capturePage();await wait(160)}
      const rect=await client.run("(()=>{const r=document.querySelector('.fall-panel').getBoundingClientRect();return {x:Math.floor(r.left)-10,y:Math.floor(r.top)-10,width:Math.ceil(r.width)+20,height:Math.ceil(r.height)+20}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await client.w.webContents.capturePage(rect)).toPNG());
    };
    await snapFall(gm,'queda150');
    await snapFall(other,'amparo150');
    await w.webContents.capturePage();await wait(140);
    const clip=await run("(()=>{const r=document.querySelector('.fall-panel').getBoundingClientRect();return {x:Math.floor(r.left)-10,y:Math.floor(r.top)-10,width:Math.ceil(r.width)+20,height:Math.ceil(r.height)+20}})()");
    fs.writeFileSync('release/previews/queda36.png',(await w.webContents.capturePage(clip)).toPNG());
    await click('.fall-roll');
    await until(()=>run("!!table.pendingManualRoll?.fallId"),'damage die open');
    await Promise.all([gm.run("table.useFeatherFallReaction(table.campaign.characters[1].id);void 0"),other.run("document.querySelector('.fall-panel section button')?.click()")]);
    for(const c of [gm,player,other]){
      await until(()=>c.run("table.fallDamagePrompt?.tokenId==='t1' && !table.pendingManualRoll"),'first resolved');
      assert.deepEqual(await c.run("[table.campaign.characters[0].hp,table.campaign.characters[1].mp,table.campaign.combat.combatants[1].reactionAvailable,table.campaign.combatLog.filter(e=>e.id.startsWith('feather-')).length]"),[hp,4,false,1]);
    }
    assert.ok(await other.run("document.querySelector('.fall-panel section button')?.disabled"));
    await gm.run("table.dismissFallDamagePrompt()");
    await until(()=>run("!table.fallDamagePrompt"),'cleared');
    await gm.run("table.setTokenElevation(table.campaign.activeMapId,'t0',24)");
    await until(()=>gm.run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].elevationMeters===24"),'high fall');
    await gm.run("table.triggerFallDamageCheck('t0')");
    await until(()=>run("table.fallDamagePrompt?.heightMeters===24 && !!document.querySelector('.fall-panel section button:enabled')"),'self rescue');
    assert.ok(await gm.run("document.querySelector('.fall-panel section button:disabled')?.innerText.includes('Fora de alcance')"));
    await click('.fall-panel section button');
    await until(()=>gm.run("!table.fallDamagePrompt && table.campaign.characters[0].mp===3"),'landed');
    assert.deepEqual(await run("[table.myCharacter.hp,table.campaign.combat.combatants[0].reactionAvailable]"),[hp,false]);
    console.log('PASS two falls, competing rescues, stale manual roll, one log and payment, 24m self rescue');
    return;
  }
  if(process.argv.includes('--notebook')){
    const key=await run("'chronicle_player_private_notes_v1:'+table.campaign.id+':'+(table.myCharacter.vaultId||table.myCharacter.id)");
    await run("window.noteKey="+JSON.stringify(key)+";localStorage.setItem('chronicle_player_private_notes_v1:old:guest',JSON.stringify([{title:'Arquivo',content:'O poço do norte',updatedAt:100}]))");
    const fill=async (sel,value)=>{
      await run("(()=>{const e=document.querySelector("+JSON.stringify(sel)+");Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}))})()");
      await wait(80);
    };
    const enter=text=>fill('.private-book textarea',text);
    const content=()=>run("document.querySelector('.private-book textarea').value");
    await click('button[title^="Caderno de Anotações"]');
    await enter('A estátua indica a passagem sob a torre.');
    await fill('.book-title input','Ruínas');
    await click('.book-search button');
    await fill('.book-title input','O mensageiro');
    await enter('Na terceira badalada, sigam o corvo até a ponte.');
    await fill('.book-search input','estatua ruinas');
    await click('.book-results button');
    assert.match(await content(),/estátua/);
    await click('.book-title button[title^=Excluir]');
    await click('.private-book .book-warning button');
    await click('.book-meta button');
    assert.match(await content(),/estátua/);
    await click('.private-book header button[title^=Consultar]');
    await click('.archive-leaf:last-child summary');
    await click('.archive-copy');
    await until(()=>content().then(x=>x==='O poço do norte'),'copied');
    await run("window.closeArchive();void 0");await wait(180);
    assert.ok(await run("localStorage.getItem('chronicle_player_private_notes_v1:old:guest').includes('poço')"));
    const savePath=path.join(temp,'book.json');
    w.webContents.session.once('will-download',(_e,item)=>item.setSavePath(savePath));
    await click('.private-book footer button');
    await until(()=>fs.existsSync(savePath),'download');
    const backup=JSON.parse(fs.readFileSync(savePath,'utf8'));
    assert.equal(backup.notes.length,3);
    async function upload(data){
      await run("(()=>{const t=new DataTransfer();t.items.add(new File(["+JSON.stringify(data)+"],'notas.json',{type:'application/json'}));const f=document.querySelector('.private-book input[type=file]');f.files=t.files;f.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await wait(160);
    }
    await upload('invalid');
    assert.match(await run("document.querySelector('.private-book [role=status]').textContent"),/inválido/);
    backup.notes.push({title:'Ruínas',content:'O altar das cinco luas.',updatedAt:100});
    await upload(JSON.stringify(backup));
    assert.equal(await run("document.querySelector('.book-import strong').textContent"),'1 nova · 3 repetidas');
    assert.equal(await run("JSON.parse(localStorage.getItem(noteKey)).length"),3);
    await click('.book-import button');
    assert.equal(await run("JSON.parse(localStorage.getItem(noteKey)).length"),4);
    await run("window.realSave=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===noteKey)throw Error('quota');realSave.call(this,k,v)};void 0");
    await enter('O altar tem cinco luas e um sol negro.');
    assert.ok(await run("document.querySelector('.private-book footer').innerText.includes('Sem gravação')"));
    await run("Storage.prototype.setItem=realSave;void 0");
    await click('.book-warning button');
    assert.ok(await run("localStorage.getItem(noteKey).includes('sol negro')"));
    await run("localStorage.setItem(noteKey,JSON.stringify([...JSON.parse(localStorage.getItem(noteKey)),{id:'external',title:'Outra janela',content:'Conservar',updatedAt:12}]))");
    await enter('O altar tem cinco luas e um sol negro. A noite nunca termina.');
    await click('.book-warning button');
    assert.ok(await run("localStorage.getItem(noteKey).includes('Conservar')&&localStorage.getItem(noteKey).includes('nunca termina')"));
    await w.webContents.capturePage();await wait(140);
    const box=await run("(()=>{const r=document.querySelector('.private-book').getBoundingClientRect();return {x:Math.floor(r.left)-10,y:Math.floor(r.top)-10,width:Math.ceil(r.width)+20,height:Math.ceil(r.height)+20}})()");
    fs.writeFileSync('release/previews/caderno59.png',(await w.webContents.capturePage(box)).toPNG());
    assert.match(await run("document.querySelector('.private-book [aria-pressed=true]').textContent"),/Ruínas · 3/);
    const changeVault=async value=>gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,vaultId:"+JSON.stringify(value)+"})}))");
    const vault=await run("table.myCharacter.vaultId");
    await changeVault('other-notebook');
    await until(()=>run("table.myCharacter.vaultId==='other-notebook'&&document.querySelector('.private-book textarea')?.value===''"),'fresh notebook for another hero identity');
    await enter('Outro caderno');
    await changeVault(vault||'');
    await until(()=>run("document.querySelector('.private-book textarea')?.value.includes('nunca termina')"),'original notebook restored');
    assert.equal(await run("localStorage.getItem(noteKey).includes('Outro caderno')"),false);
    assert.equal(await gm.run("JSON.stringify([table.campaign,localStorage]).includes('sol negro')"),false);
    await run("localStorage.setItem(noteKey,'malformed');window.dispatchEvent(new StorageEvent('storage',{key:noteKey}));void 0");
    await until(()=>run("!document.querySelector('.private-book textarea')&&!!document.querySelector('.book-warning')"),'unreadable book protected');
    assert.equal(await run('localStorage.getItem(noteKey)'),'malformed');
    await click('.private-book .book-warning button:last-child');
    await until(()=>run("document.querySelector('.private-book textarea')?.value.includes('nunca termina')"),'local restore from mirror');
    assert.equal(await run("Object.keys(localStorage).some(k=>k.startsWith('chronicles.notebook.damaged.')&&localStorage.getItem(k)==='malformed')"),true);
    await run("localStorage.removeItem(noteKey);window.dispatchEvent(new StorageEvent('storage',{key:noteKey}));void 0");
    await until(()=>run("!document.querySelector('.private-book textarea')&&!!document.querySelector('.book-warning')"),'missing primary protected');
    assert.equal(await run('localStorage.getItem(noteKey)'),null);
    await click('.private-book .book-warning button:last-child');
    await until(()=>run("document.querySelector('.private-book textarea')?.value.includes('nunca termina')"),'orphan mirror restored');
    console.log('PASS notebook search, undo, archive copy, real file export, invalid file, deduplication, quota, concurrent merge, privacy and corrupt data');return;
  }
  if(process.argv.includes('--cues')){
    const opening="table.enterRpSpotlight({slot:'right',speakerName:'Guia',tokenId:'t1',dialogue:'Venham mais perto.',tone:'serious',color:'#ddd'})";
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,type:'monster',referenceId:'mon-esqueleto',name:'Guia do Brejo',isHidden:false}:t)}))}))");
    await until(()=>run("table.campaign.maps[0].tokens.some(t=>t.name==='Guia do Brejo')"),'actor');
    await gm.run(opening);
    await until(()=>run("table.rpSpotlight.right?.dialogue==='Venham mais perto.'"),'opening');
    const press=async sel=>{
      const expr='document.querySelector('+JSON.stringify(sel)+')';
      await until(()=>gm.run("!!"+expr+"&&!"+expr+".disabled"),sel);
      await gm.run(expr+'.click()');await wait(100);
    };
    const fill=async value=>{
      await gm.run("(()=>{const e=document.querySelector('.cue-book textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}))})()");
      await wait(100);
    };
    const openBook='.cue-toggle',save='.cue-book footer button[title^=Guardar]';
    await press(openBook);
    await fill('x'.repeat(501));
    assert.ok(await gm.run("document.querySelector('.cue-book footer button').disabled"));
    await fill('O rio trouxe uma carta.\n\nO selo pertence ao rei morto.');
    await gm.run("(()=>{const el=document.querySelector('.cue-book select');el.value='whisper';el.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await press(save);
    await press('.cue-book li:first-child button[title^=Remover]');
    await press('.cue-undo');
    await press('.cue-book li:last-child button[title^=Subir]');
    await press('.cue-book li:first-child button[title^=Editar]');
    await fill('A carta tem o selo do rei morto.');
    await press(save);
    assert.equal(await run("!!document.querySelector('.cue-toggle')||JSON.stringify([table.rpSpotlight,table.campaign,localStorage]).includes('rei morto')"),false);
    await gm.run("table.clearRpSpotlight('right')");
    await until(()=>gm.run("!table.rpSpotlight.right"),'leave');
    await gm.run(opening);await press(openBook);
    assert.equal(await gm.run("document.querySelectorAll('.cue-book li').length"),2);
    assert.equal(await run("!!document.querySelector('.stage-recall')"),false);
    await run("document.querySelector('.v-speaker button[title^=Recolher]').click()");
    await until(()=>run("!!document.querySelector('.v-speaker[data-fold=true]')"),'local fold');
    await press('.cue-send');
    await until(()=>run("table.rpSpotlight.right?.dialogue==='A carta tem o selo do rei morto.'&&table.rpSpotlight.right.tone==='whisper'"),'confirmed line');
    await until(()=>gm.run("document.querySelectorAll('.cue-book [data-spoken=true]').length===1"),'one marked');
    assert.equal(await run("JSON.stringify([table.rpSpotlight,table.campaign,localStorage]).includes('rio trouxe')"),false);
    await until(()=>run("!!document.querySelector('.stage-news')"),'local unread');
    await run("document.querySelector('.v-speaker button[title^=Expandir]').click()");
    await until(()=>run("!!document.querySelector('.stage-recall button')&&!document.querySelector('.stage-news')"),'read');
    await run("document.querySelector('.stage-recall button').click()");
    await until(()=>run("document.querySelector('.stage-recall li')?.textContent==='Venham mais perto.'"),'previous line');
    assert.equal(await run("document.querySelector('.v-speaker').innerText.includes('rio trouxe')"),false);
    assert.equal(await gm.run("!!document.querySelector('.stage-recall ol')"),false);
    for(let i=0;i<4;i++){await w.webContents.capturePage();await wait(170)}
    const shot=await run("(()=>{const r=document.querySelector('.v-speaker').getBoundingClientRect();return {x:Math.floor(r.left)-12,y:Math.floor(r.top)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24}})()");
    fs.writeFileSync('release/previews/voices118.png',(await w.webContents.capturePage(shot)).toPNG());
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(170)}
    const box=await gm.run("(()=>{const r=document.querySelector('.v-speaker').getBoundingClientRect();return {x:Math.floor(r.left)-12,y:Math.floor(r.top)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24}})()");
    fs.writeFileSync('release/previews/falas57.png',(await gm.w.webContents.capturePage(box)).toPNG());
    await press('.cue-filter');
    assert.equal(await gm.run("document.querySelectorAll('.cue-book li').length"),1);
    await wait(550);
    await gm.run("(()=>{const s=window.reactionSocket,original=s.emit;s.emit=function(name,...args){if(name==='spotlight:update'){s.emit=original;args.at(-1)(null,false);return s}return original.call(s,name,...args)}})()");
    await press('.cue-send');
    await until(()=>gm.run("document.querySelector('.cue-book [role=status]').textContent.includes('sem confirmação')"),'failed send preserved');
    assert.equal(await gm.run("document.querySelectorAll('.cue-book [data-spoken=false]').length"),1);
    assert.equal(await run("table.rpSpotlight.right.dialogue"),'A carta tem o selo do rei morto.');
    const reply='.reply-toggle';
    const compose=async value=>{
      await gm.run("(()=>{const e=document.querySelector('.v-answer textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}))})()");
      await wait(75);
    };
    const backOnStage=async()=>{
      await gm.run("table.clearRpSpotlight('right')");
      await until(()=>gm.run("!table.rpSpotlight.right"),'clear');
      await gm.run(opening);
      await until(()=>gm.run("!!table.rpSpotlight.right"),'restored');
    };
    const [screenW,screenH]=w.getContentSize();
    w.setContentSize(620,580);await wait(420);
    assert.ok(await run("(()=>{const mini=document.querySelector('.stage-mini'),card=document.querySelector('.v-script');return mini.offsetWidth>0&&card.scrollWidth<=card.clientWidth+1&&card.getBoundingClientRect().top>0})()"));
    w.setContentSize(screenW,screenH);
    await press('.cue-book [title="Editar fala"]');
    await compose('Não atravessem o rio.');
    await press(reply);
    await compose('A ponte acordou.');
    await gm.run("(()=>{const e=document.querySelector('.v-answer select');e.value='intense';e.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await gm.run("window.oldActor=table.rpSpotlight.right;table.enterRpSpotlight({slot:'right',characterId:table.campaign.characters[0].id,dialogue:'O que houve?',tone:'normal'})");
    await until(()=>gm.run("table.rpSpotlight.right?.characterId===table.campaign.characters[0].id"),'another portrait');
    assert.equal(await gm.run("!!document.querySelector('.stage-recall')"),false);
    await press(reply);
    assert.equal(await gm.run("document.querySelector('.v-answer textarea').value"),'');
    assert.equal(await gm.run("new Promise(resolve=>table.enterRpSpotlight({...oldActor,dialogue:'A ponte acordou.'},resolve))"),false);
    await backOnStage();
    await press(openBook);
    assert.equal(await gm.run("document.querySelector('.cue-book textarea').value"),'Não atravessem o rio.');
    assert.ok(await gm.run("!!document.querySelector('.cue-book [title=\"Cancelar edição\"]')"));
    await press(reply);
    assert.equal(await gm.run("document.querySelector('.v-answer select').value"),'intense');
    assert.equal(await gm.run("document.querySelector('.v-answer textarea').value"),'A ponte acordou.');
    assert.equal(await run("JSON.stringify([table.rpSpotlight,table.campaign,localStorage]).includes('ponte acordou')"),false);
    await gm.w.webContents.capturePage();await wait(160);
    const rect=await gm.run("(()=>{const r=document.querySelector('.v-speaker').getBoundingClientRect();return {x:Math.floor(r.left)-12,y:Math.floor(r.top)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24}})()");
    fs.writeFileSync('release/previews/rascunho58.png',(await gm.w.webContents.capturePage(rect)).toPNG());
    await press('.draft-status button');await press('.draft-status button');
    assert.equal(await gm.run("document.querySelector('.v-answer textarea').value"),'A ponte acordou.');
    await gm.run("(()=>{const s=window.reactionSocket,original=s.emit;s.emit=function(name,...args){if(name==='spotlight:update'){s.emit=original;args.at(-1)(null,false);return s}return original.call(s,name,...args)}})()");
    await press('.v-answer footer button');
    assert.equal(await gm.run("document.querySelector('.v-answer textarea').value"),'A ponte acordou.');
    assert.match(await gm.run("document.querySelector('.draft-status').textContent"),/Sem confirmação/);
    await press('.v-answer footer button');
    await until(()=>run("table.rpSpotlight.right?.dialogue==='A ponte acordou.'&&table.rpSpotlight.right.tone==='intense'"),'receipt');
    await press(openBook);
    await press('.cue-keep');
    assert.ok(await gm.run("document.querySelector('.cue-book li:first-child[data-spoken=true]').innerText.includes('A ponte acordou.')"));
    assert.equal(await gm.run("!!document.querySelector('.cue-keep')"),false);
    assert.equal(await gm.run("document.querySelector('.cue-book textarea').value"),'Não atravessem o rio.');
    await backOnStage();await press(reply);
    assert.equal(await gm.run("document.querySelector('.v-answer textarea').value"),'');
    if(reconnect){
      await run("table.enterRpSpotlight({slot:'left',characterId:table.myCharacter.id,dialogue:'Olá.',tone:'normal'})");
      await until(()=>run("!!table.rpSpotlight.left"),'player enters');
      await click('.reply-toggle');
      await run("(()=>{const e=document.querySelector('.v-answer textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Eu vi as ruínas.');e.dispatchEvent(new Event('input',{bubbles:true}))})()");
      await until(()=>run("JSON.stringify(localStorage).includes('Eu vi as ruínas.')"),'player draft stored');
      offline=true;
      for(const front of sockets)front.destroy();
      await until(()=>run("!table.isConnected"),'disconnected');
      await gm.run("table.clearRpSpotlight('left')");
      await until(()=>gm.run("!table.rpSpotlight.left"),'clear player during disconnect');
      offline=false;
      await until(()=>run("table.isConnected&&!table.rpSpotlight.left&&!!table.myCharacter"),'player rejoined',15000);
      await run("table.enterRpSpotlight({slot:'left',characterId:table.myCharacter.id,dialogue:'Voltei.',tone:'normal'})");
      await click('.reply-toggle');
      assert.equal(await run("document.querySelector('.v-answer textarea').value"),'Eu vi as ruínas.');
      assert.equal(await gm.run("JSON.stringify([table.rpSpotlight,table.campaign,localStorage]).includes('Eu vi as ruínas.')"),false);
      console.log('PASS actual player disconnect, portrait removed while offline, private reply recovered');
    }
    for(let i=1;i<=8;i++){
      await gm.run("table.enterRpSpotlight({...table.rpSpotlight.right,dialogue:'Linha "+i+"'})");
      await until(()=>run("document.querySelector('.v-speaker p')?.textContent==='Linha "+i+"'"),'line '+i);
    }
    await run("document.querySelector('.stage-recall button').click()");
    await until(()=>run("document.querySelectorAll('.stage-recall li').length===6"),'last six');
    assert.deepEqual(await run("Array.from(document.querySelectorAll('.stage-recall li'),el=>el.textContent)"),[7,6,5,4,3,2].map(i=>'Linha '+i));
    await gm.run("table.clearRpSpotlight('right')");
    await until(()=>run("!document.querySelector('.stage-recall')"),'forget');
    console.log('PASS private recall, local fold, compact portrait, latest six, stage exit');
    console.log('PASS separate drafts, speaker swap, stale sender, tone, undo, failure and confirmed cleanup');
    console.log('PASS private cues, batch, length, edit, undo, reorder, re-entry, confirmed tone and single reveal');return;
  }
  if(process.argv.includes('--signals')){
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},maps:c.maps.map(m=>({...m,gridWidth:64,gridHeight:40,gridSizePx:60,fogEnabled:false,darknessEnabled:false}))}))");
    await until(()=>run("table.campaign.maps[0].gridWidth===64"),'large map');
    await wait(550);
    const frame="document.querySelector('.battle-frame').style.transform";
    const before=await run(frame),gmBefore=await gm.run(frame);
    await gm.run("table.sendPing(table.campaign.activeMapId,32,20,'#e2bc80','rally')");
    await until(()=>run("!!document.querySelector('.signal-confirm')"),'confirmable signal');
    assert.equal(await run("document.querySelector('.v-beacon[data-signal=rally] .signal-sand')?.getAttribute('aria-hidden')"),'true');
    const pos=await run("(()=>{const b=document.querySelector('.signal-confirm').getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()");
    assert.equal(await run("document.elementFromPoint("+pos.x+","+pos.y+")?.closest('button')?.className"),'signal-confirm');
    for(const type of ['mouseDown','mouseUp'])w.webContents.sendInputEvent({type,...pos,button:'left',clickCount:1});
    await until(()=>gm.run("table.pings.some(p=>p.answers?.length===1)"),'receipt at GM');
    await until(()=>run("!!document.querySelector('.signal-confirm[aria-pressed=true]')"),'confirmed');
    assert.equal(await run(frame),before);
    await gm.w.webContents.capturePage();await wait(200);
    fs.writeFileSync('release/previews/signal92.png',(await gm.w.webContents.capturePage()).toPNG());
    const offset=await gm.run("(()=>{const a=document.querySelector('.signal-point').getBoundingClientRect(),b=document.querySelector('.map-ping-ring').getBoundingClientRect();return Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)})()");
    assert.ok(offset<1,'ring center matches signal marker');
    console.log('PASS physical signal confirmation without moving camera');
    await gm.run(`['inspect','danger','rally','danger'].forEach((kind,i)=>table.sendPing(table.campaign.activeMapId,[60,58,2,58][i],10,'#aaaaaa',kind))`);
    await until(()=>run("document.querySelectorAll('.v-locator').length===3"),'three distinct signals');
    await gm.run("table.sendPing(table.campaign.activeMapId,32,20,'#dfbb78')");
    await wait(200);
    assert.equal(await run(frame),before);
    const right='.signal-bank[data-side=right] .v-locator';
    const left='.signal-bank[data-side=left] .v-locator';
    const boxes=await run(`[...document.querySelectorAll('${right}')].map(b=>[b.innerText,b.getBoundingClientRect().top,b.getBoundingClientRect().bottom])`);
    assert.equal(boxes.length,2);
    assert.match(boxes[0][0],/Perigo/);
    assert.ok(boxes[0][2]<boxes[1][1]);
    await w.webContents.capturePage();await wait(100);
    const box=await run(`(()=>{const r=document.querySelector('.signal-bank[data-side=right]').getBoundingClientRect();return {x:Math.floor(r.left)-18,y:Math.floor(r.top)-16,width:Math.ceil(r.width)+26,height:Math.ceil(r.height)+32}})()`);
    fs.writeFileSync('release/previews/sinais56.png',(await w.webContents.capturePage(box)).toPNG());
    await click(right);
    const moved=await run(frame);
    assert.notEqual(moved,before);
    await click(left);
    assert.notEqual(await run(frame),moved);
    assert.equal(await gm.run(frame),gmBefore);
    await until(()=>run("!table.pings.length"),'expiry');
    assert.ok(await run("!!document.querySelector('.signal-return')"));
    await click('.signal-return');
    assert.equal(await run(frame),before);
    assert.equal(await run("!!document.querySelector('.signal-return')"),false);
    assert.equal(await gm.run("table.sendRoute(table.campaign.activeMapId,[{x:2,y:8},{x:32,y:20},{x:60,y:6}])"),1);
    await until(()=>run("document.querySelectorAll('.v-locator').length===2"),'both trail endpoints');
    assert.match(await run("document.querySelector('.signal-bank[data-side=left]').innerText"),/Início da trilha/);
    await click(left);
    await until(()=>run("document.querySelectorAll('.v-locator').length===1"),'reached trailhead');
    assert.match(await run("document.querySelector('.v-locator').innerText"),/Fim da trilha/);
    await click(right);
    await click('.signal-return');
    assert.equal(await run(frame),before);
    await click(left);
    await run("document.querySelector('.battle-frame').dispatchEvent(new MouseEvent('mousedown',{button:1,bubbles:true,clientX:250,clientY:300}));window.dispatchEvent(new MouseEvent('mousemove',{buttons:4,clientX:305,clientY:330}));window.dispatchEvent(new MouseEvent('mouseup',{button:1}));void 0");
    await until(()=>run("!document.querySelector('.signal-return')"),'manual pan replaces visit');
    console.log('PASS both trail endpoints, manual camera takeover');
    console.log('PASS concurrent signals, priority, deduplication, local camera, return after expiry');return;
  }
  if(process.argv.includes('--route')){
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,fogEnabled:false,darknessEnabled:false}))}))");
    const press=async (sel,client=gm)=>{await until(()=>client.run("!!document.querySelector("+JSON.stringify(sel)+")"),sel);await client.run("document.querySelector("+JSON.stringify(sel)+").click()");await wait(120)};
    const mark=async (x,y,client=gm)=>{
      await client.run(`(()=>{const el=document.querySelector('[data-route-grid]'),r=el.getBoundingClientRect(),m=table.campaign.maps.find(m=>m.id===table.campaign.activeMapId);el.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true,clientX:r.left+(${x}+.5)*r.width/m.gridWidth,clientY:r.top+(${y}+.5)*r.height/m.gridHeight}))})()`);
      await wait(100);
    };
    const markTool='[data-tool-label="Marcar"]';
    await press(markTool,player);await mark(8,6,player);
    assert.equal(await run("!!document.querySelector('.route-start')"),false);
    await click('.v-signals [aria-label=Fechar]');
    const state="JSON.stringify([table.campaign.maps.map(m=>[m.drawings,m.tokens.map(t=>[t.x,t.y]),m.revealedCells]),table.campaign.combat])";
    const before=await run(state);
    await press(markTool);await mark(7,6);await press('.route-start');
    await mark(8,7);await mark(10,6);await mark(13,8);
    await press('.draft-stops li:nth-child(2) button');
    await press('.trail-total button');
    assert.match(await gm.run("document.querySelector('.draft-stops button').title"),/14, 9/);
    await press('.trail-total button');
    await mark(14,8);
    await press('.route-tools button[title^=Remover]');
    assert.equal(await gm.run("document.querySelectorAll('.map-route g').length"),3);
    assert.equal(await run("table.pings.length"),0);
    await gm.run("document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));void 0");
    await until(()=>run("document.querySelectorAll('.map-route g').length===3"),'shared guide');
    assert.equal(await run("document.querySelectorAll('.map-route .leg-caption').length"),2);
    const frame="document.querySelector('.battle-frame').style.transform";
    const gmView=await gm.run(frame),origin=await run(frame);
    await click('.trail-visit button');
    assert.equal(await run("document.querySelectorAll('.trail-visit li').length"),3);
    await click('.trail-visit li:nth-child(2) button');
    assert.notEqual(await run(frame),origin);
    assert.equal(await gm.run(frame),gmView);
    await click('.signal-return');
    assert.equal(await run(frame),origin);
    for(let i=0;i<3;i++){await w.webContents.capturePage();await wait(150)}
    fs.writeFileSync('release/previews/trail93.png',(await w.webContents.capturePage()).toPNG());
    assert.equal(await run(state),before);
    await w.webContents.capturePage();await wait(150);
    const box=await run("(()=>{const r=document.querySelector('.map-route polyline').getBoundingClientRect();return {x:Math.floor(r.left)-38,y:Math.floor(r.top)-52,width:Math.ceil(r.width)+76,height:Math.ceil(r.height)+104}})()");
    fs.writeFileSync('release/previews/rota55.png',(await w.webContents.capturePage(box)).toPNG());
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,fogEnabled:true,revealedCells:['7,6','10,6','13,8']}))}))");
    await until(()=>run("!document.querySelector('.map-route,.trail-visit')"),'fog hides route and stops immediately');
    assert.equal(await gm.run("table.sendRoute(table.campaign.activeMapId,[{x:7,y:6},{x:10,y:6}])"),-1);
    await press(markTool);await mark(7,6);await press('.route-start');await mark(10,6);
    assert.ok(await gm.run("document.querySelector('.route-tools button[title^=Mostrar]').disabled"));
    await gm.run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));void 0");
    await until(()=>gm.run("!document.querySelector('.route-tools')"),'cancelled');
    await until(()=>run("!table.pings.some(p=>p.route)"),'route expired',18000);
    console.log('PASS GM route, private draft, undo, fog crossing, cancel, expiry and no movement');return;
  }
  if(process.argv.includes('--rule-desk')){
    const spell='Bola de Fogo';
    const publish=flag=>gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.map(a=>a.name==='Bola de Fogo'?{...a,publicToPlayers:"+flag+"}:a)}}))");
    await publish(true);
    await until(()=>run("table.campaign.compendium.abilities.some(a=>a.name==='Bola de Fogo'&&a.publicToPlayers)"),'publication');
    const state="JSON.stringify([table.myCharacter.mp,table.campaign.combat,table.campaign.rollLog])";
    const before=await run(state);
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));void 0");
    await click('[aria-label="Consultar Luar"]');
    assert.ok(await run("document.querySelector('.rule-current').textContent.includes('Luar') && !table.pendingAttackChoice"));
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
    await until(()=>run("!!document.querySelector('.v-index input')"),'search');
    await run("var q=document.querySelector('.v-index input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(q,'fogo bola');q.dispatchEvent(new Event('input',{bubbles:true}));void 0");
    await until(()=>run("document.querySelector('.v-results button span')?.textContent==='Bola de Fogo'"),spell);
    await click('.v-results button');
    await click('.rule-detach');
    const title="document.querySelector('.rule-current strong')?.textContent";
    assert.equal(await run(title),spell);
    assert.equal(await run("document.querySelectorAll('.rule-tabs button').length"),2);
    await click('.rule-desk .rule-link');
    assert.equal(await run(title),'Reflexos');
    await click('.rule-tabs button:nth-child(2)');
    await w.webContents.capturePage();await wait(200);
    const box=await run("(()=>{const r=document.querySelector('.rule-desk').getBoundingClientRect();return {x:Math.floor(r.left)-12,y:Math.floor(r.top)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24}})()");
    fs.writeFileSync('release/previews/consulta54.png',(await w.webContents.capturePage(box)).toPNG());
    assert.equal(await run(state),before);
    await run("table.setPendingAttackChoice({attackerCharacterId:table.myCharacter.id,attackerTokenId:'t0',actionTitle:'Luar',range:'6m',damageFormula:'1d6'})");
    await until(()=>run("document.querySelector('.rule-current')?.ariaExpanded==='false'"),'folded on targeting');
    await run("table.setPendingAttackChoice(null)");
    await until(()=>run("document.querySelector('.rule-current')?.ariaExpanded==='true'"),'restore after aim');
    await publish(false);
    await until(()=>run("!document.querySelector('.rule-desk').textContent.includes('Bola de Fogo') && document.querySelectorAll('.rule-tabs button').length===2"),'withdraw open rule');
    await click('.rule-desk button[aria-label="Fechar referência"]');
    assert.equal(await run(title),'Luar');
    await click('.rule-desk button[aria-label="Fechar referência"]');
    assert.ok(!await run("!!document.querySelector('.rule-desk')"));
    assert.equal(await run(state),before);
    console.log('PASS action reference, linked tabs, targeting fold, removal and unchanged resources');return;
  }
  if(process.argv.includes('--bookmarks')){
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.map(a=>a.name==='Bola de Fogo'?{...a,publicToPlayers:true}:a)}}))");
    await until(()=>run("table.campaign.compendium.abilities.some(a=>a.name==='Bola de Fogo'&&a.publicToPlayers)"),'publish ability');
    const showMenu=async (client)=>{
      await client.run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
      await until(()=>client.run("!!document.querySelector('.v-results button')"),'command menu');
    };
    const search=async(client,term)=>{
      await client.run("var q=document.querySelector('.v-index input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(q,"+JSON.stringify(term)+");q.dispatchEvent(new Event('input',{bubbles:true}));void 0");
      await wait(120);
    };
    const selected="document.querySelector('.v-results [aria-current=true] span')?.textContent";
    const keys=async(client,key,ctrl=false)=>{
      await client.run("document.querySelector('.v-index input').dispatchEvent(new KeyboardEvent('keydown',{key:"+JSON.stringify(key)+",ctrlKey:"+ctrl+",bubbles:true,cancelable:true}));void 0");
      await wait(150);
    };
    await showMenu(gm);
    await search(gm,'pedir tsete');
    assert.equal(await gm.run(selected),'Escudo do Mestre');
    await keys(gm,'d',true);
    await search(gm,'');
    assert.equal(await gm.run(selected),'Escudo do Mestre');
    await showMenu(player);
    await search(player,'pedir tsete');
    assert.equal(await run(selected),undefined);
    await search(player,'musica');
    assert.equal(await run(selected),'Som & Ambiente');
    await click('.v-bookmark');
    await search(player,'fogo bola');
    assert.equal(await run(selected),'Bola de Fogo');
    await keys(player,'d',true);
    await keys(player,'Enter');
    await until(()=>run("document.querySelector('.v-index article')?.innerText.includes('Bola de Fogo')"),'bookmark detail');
    const article="document.querySelector('.rule-reference')?.innerText";
    const initial=await run(article);
    console.log(initial);
    assert.match(initial,/8–48/);assert.match(initial,/CD \d+/);assert.match(initial,/metade/);
    const before=await run("[table.myCharacter.mp,table.campaign.rollLog.length]");
    await w.webContents.capturePage();await wait(160);
    const card=await run("(()=>{const r=document.querySelector('.v-index').getBoundingClientRect();return {x:Math.floor(r.left)-12,y:Math.floor(r.top)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24}})()");
    fs.writeFileSync('release/previews/consulta53.png',(await w.webContents.capturePage(card)).toPNG());
    await click('.rule-link');
    assert.match(await run(article),/Destreza/);
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));void 0");
    await until(()=>run(article+"?.includes('Bola de Fogo')"),'return to spell');
    const edit=changes=>gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,customResources:[{id:'ember',name:'Cinzas',shortName:'CZ',baseMax:7,perLevel:0,resetOn:'long',color:'#fff'}],abilities:c.compendium.abilities.map(a=>a.name==='Bola de Fogo'?{...a,..."+JSON.stringify(changes)+"}:a)}}))");
    await edit({costResourceId:'ember',costMp:2,halfOnSuccess:false});
    await until(()=>run(article+"?.includes('2 CZ')"),'live cost');
    assert.match(await run(article),/evita o dano/);
    await edit({publicToPlayers:false});
    await until(()=>run("document.querySelector('.v-index article')?.innerText.includes('não está mais disponível')"),'withdrawn rule');
    assert.ok(!await run("document.querySelector('.v-index').innerText.includes('Bola de Fogo')"));
    await search(gm,'fogo bola');
    assert.equal(await gm.run(selected),'Bola de Fogo');
    await edit({publicToPlayers:true,costResourceId:'mp',costMp:5,halfOnSuccess:true});
    await until(()=>run(article+"?.includes('Bola de Fogo')"),'republished rule');
    assert.deepEqual(await run("[table.myCharacter.mp,table.campaign.rollLog.length]"),before);

    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));void 0");
    await until(()=>run("document.querySelector('.v-index input')?.value==='fogo bola'"),'back');
    await search(player,'2d6 + 3');
    assert.equal(await run(selected),'Rolar 2d6+3');
    await search(player,'');
    assert.equal(await run(selected),'Bola de Fogo');
    await w.webContents.capturePage();await wait(200);
    assert.ok(await run("Array.from(document.querySelectorAll('.v-bookmark')).every(b=>{const r=b.getBoundingClientRect(),l=b.previousElementSibling.getBoundingClientRect();return r.left>=l.right-1&&Math.abs(r.top+r.bottom-l.top-l.bottom)<2})"));
    const box=await run("(()=>{const r=document.querySelector('.v-index').getBoundingClientRect();return {x:Math.floor(r.left)-12,y:Math.floor(r.top)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24}})()");
    fs.writeFileSync('release/previews/favoritos52.png',(await w.webContents.capturePage(box)).toPNG());
    w.destroy();
    const back=await open('player');
    await until(()=>back.run("!!table.myCharacter"),'rejoin');
    await showMenu(back);
    assert.equal(await back.run(selected),'Bola de Fogo');
    await keys(back,'d',true);
    assert.equal(await back.run(selected),'Som & Ambiente');
    await search(back,'fogo bola');await keys(back,'d',true);await search(back,'');
    assert.equal(await back.run(selected),'Bola de Fogo');
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.filter(a=>a.name!=='Bola de Fogo')}}))");
    await until(()=>back.run("!table.campaign.compendium.abilities.some(a=>a.name==='Bola de Fogo')"),'changed campaign');
    await search(back,'fogo bola');
    assert.notEqual(await back.run(selected),'Bola de Fogo');
    assert.equal(await back.run("document.querySelectorAll('.v-bookmark[aria-pressed=true]').length"),0);
    console.log('PASS aliases, typos, scoped bookmarks, keyboard detail, dice, reconnect and removed ability');return;
  }
  if(process.argv.includes('--panels')){
    w.setContentSize(1366,820);await wait(150);
    const key='player-mini-sheet', panel='[data-table-panel='+key+']';
    const grip=panel+' [data-drag-handle]';
    const toggle='button[title^="Resumo rápido arrastável"]';
    await run("sessionStorage.setItem('drag_player-mini-sheet',JSON.stringify({x:3000,y:-1700}))");
    await click(toggle);
    const box=()=>run("(()=>{const r=document.querySelector('"+panel+" > :first-child').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight]})()");
    const inside=async()=>{
      await w.webContents.capturePage();await wait(250);
      const [x,y,r,b,width,height]=await box();
      assert.ok(x>=7&&y>=7&&r<=width-7&&b<=height-7,[x,y,r,b,width,height].join(', '));
    };
    await inside();
    const handleKey=key=>run("document.querySelector('"+grip+"').dispatchEvent(new KeyboardEvent('keydown',{key:"+JSON.stringify(key)+",bubbles:true,cancelable:true}))");
    await handleKey('Home');
    const original=await box();
    await handleKey('ArrowRight');
    assert.equal((await box())[0],original[0]+10);
    const drag=async(x,y,cancel=false)=>{
      const [a,b]=await run("(()=>{const r=document.querySelector('"+grip+"').getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})()");
      const send=(type,x,y,mods=[])=>w.webContents.sendInputEvent({type,x,y,button:'left',clickCount:1,modifiers:mods});
      send('mouseDown',a,b);await wait(80);
      send('mouseMove',x,y,['leftButtonDown']);await wait(100);
      if(cancel)await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}))");
      send('mouseUp',x,y);await wait(100);
    };
    await drag(1090,330);
    await inside();const moved=await box();
    assert.ok(moved[0]>900,'real drag '+moved);
    await drag(300,210,true);
    assert.deepEqual(await box(),moved);
    w.setContentSize(860,610);
    await inside();
    w.setContentSize(1366,820);
    await inside();
    assert.equal((await box())[0],moved[0]);
    await click(toggle);await click(toggle);
    assert.equal((await box())[0],moved[0]);
    await run("document.querySelector('"+grip+"').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
    assert.equal((await box())[0],original[0]);
    await handleKey('ArrowRight');
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
    await until(()=>run("!!document.querySelector('.v-results button')"),'command menu');
    await run("Array.from(document.querySelectorAll('.v-results button')).find(b=>b.textContent.includes('Restaurar posições')).click()");
    await until(async()=>(await box())[0]===original[0],'reset');
    assert.equal(await run("sessionStorage.getItem('drag_player-mini-sheet')"),null);
    await gm.run("table.startTacticalSavePrompt({kind:'aoe',title:'Tempestade de Cinzas',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:19,tokens:table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens});void 0");
    await until(()=>run("!!document.querySelector('.save-chamber')"),'real animated save');
    await wait(500);
    const saveBox=()=>run("(()=>{const r=document.querySelector('.save-chamber').getBoundingClientRect();return [r.left,r.top,r.width]})()");
    const start=await saveBox();
    assert.ok(start[2]<=520,'save panel width '+start[2]);
    await run("document.querySelector('.save-chamber [data-drag-handle]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}))");
    await wait(120);
    assert.equal((await saveBox())[0],start[0]+40);
    assert.equal((await box())[0],original[0]);
    console.log('PASS old offsets, mouse drag, Escape, resize, restore, keyboard, double click, Ctrl+K and animated saves');return;
  }
  if(process.argv.includes('--ledger')){
    await run('window.inspectTest=true');
    await gm.run(`table.updateCampaign(prev=>{
      const c=structuredClone(prev);
      const ids=['cinzas','sono','nevoa','vento'];
      c.compendium.conditions.push(...ids.map((id,i)=>({
        id,name:['Em chamas','Enfeitiçado','Oculto','Vento favorável'][i],icon:['🔥','✨','🌙','🍃'][i],
        description:'Uma condição de teste.',modifiers:[],publicToPlayers:true,
        ...(i===0?{tickEffect:{mode:'damage',formula:'1d6',damageType:'Fogo',trigger:'start'}}:{}),
        ...(i===1?{endOfTurnSave:{skillId:c.compendium.skills[0].id,dc:15}}:{})
      })));
      c.characters[0].activeConditionIds=ids;c.characters[0].tempHp=5;
      c.combat.combatants[0].effects=ids.slice(0,2).map((id,i)=>({id:'clock'+i,label:id,conditionId:id,remainingRounds:i+1}));
      return c;
    })`);
    await until(()=>run("table.campaign.characters[0].activeConditionIds.includes('cinzas')&&!!document.querySelector('[data-own-hero=yes]')?.offsetWidth"),'effects');
    if(!process.argv.includes('--edge'))await click('.v-home');
    await wait(550);
    await run("document.querySelector('[data-own-hero=yes]').dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))");
    await until(()=>run("!!document.querySelector('.token-ledger')"),'tooltip');
    for(let i=0;i<6;i++){await w.webContents.capturePage();await wait(150)}
    const txt=await run("document.querySelector('.token-ledger').innerText");
    assert.equal(await run("(()=>{const r=document.querySelector('.token-ledger').getBoundingClientRect();return Array.from(document.querySelectorAll('.map-label'),el=>el.parentElement.getBoundingClientRect()).some(b=>b.bottom>r.top&&b.top<r.bottom&&b.right>r.left&&b.left<r.right)})()"),false);
    for(const phrase of ['CD 15','1 rodada','2 rodadas','1d6','5 PV','Inspecionar'])assert.ok(txt.includes(phrase),phrase);
    assert.equal(await run("document.querySelectorAll('.token-ledger .effect-line').length"),3);
    const rect=await run("(()=>{const r=document.querySelector('.token-ledger').getBoundingClientRect(),boxes=[r,...Array.from(document.querySelectorAll('.map-label'),el=>el.getBoundingClientRect())],x=Math.max(0,Math.floor(Math.min(...boxes.map(b=>b.left)))-40),y=Math.max(0,Math.floor(Math.min(...boxes.map(b=>b.top)))-64);return {x,y,width:Math.ceil(Math.max(...boxes.map(b=>b.right))-x)+40,height:Math.ceil(Math.max(...boxes.map(b=>b.bottom))-y)+36}})()");
    fs.writeFileSync('release/previews/effects145.png',(await w.webContents.capturePage(rect)).toPNG());
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'i',bubbles:true}));void 0");
    await until(()=>run("document.querySelectorAll('.inspection-window .effect-line').length===4"),'all effects');
    assert.ok(await run("document.querySelector('.inspection-window').innerText.includes('Vento favorável')"));
    await run("document.querySelector('[data-own-hero=yes]').dispatchEvent(new MouseEvent('mouseout',{bubbles:true}))");
    await until(()=>run("!document.querySelector('.token-ledger')"),'hover end');
    console.log('PASS timing, details and hover exit');return;
  }
  if(process.argv.includes('--threads')){
    const witness=await open('player','witness');
    await gm.run("window.chatTest=true;window.watchMap=true;table.setSecretRoll(true)");
    await run("window.chatTest=true;table.setSecretRoll(true)");
    const hit=async(client,sel)=>{const q="document.querySelector("+JSON.stringify(sel)+")";await until(()=>client.run("!!"+q),sel);await client.run(q+'.click()');await wait(100)};
    for(const c of [gm,player])await hit(c,'.ledger-masthead button:nth-child(3)');
    const send=async(c,text,key)=>{assert.equal(await c.run("table.sendChatMessage("+JSON.stringify(text)+",undefined,undefined,{recipientKey:"+JSON.stringify(key)+"})"),null);await wait(160)};
    await send(gm,'A galeria está vazia.','');
    await send(witness,'A chave está comigo.','player:player');
    await send(player,'Guarde até o anoitecer.','player:witness');
    await send(gm,'Você ouve passos ao norte.','player:player');
    await send(witness,'Vou procurar pegadas.','gm');
    if(process.argv.includes('--unread')){
      for(let i=0;i<6;i++){await w.webContents.capturePage();await wait(140)}
      assert.equal(await run('table.unreadChatCount'),0);
    }
    const choose=async(c)=>{await hit(c,'.v-chat-tools button');
      await c.run("(()=>{const el=document.querySelector('.whisper-threads select');el.value=Array.from(el.options).find(o=>o.value.includes('player:witness')&&o.value.includes('player:player')).value;el.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await wait(200)};
    const lines="Array.from(document.querySelectorAll('.chat-transcript [data-channel] p'),p=>p.textContent)";
    for(const c of [gm,player]){
      await choose(c);
      assert.deepEqual(await c.run(lines),['A chave está comigo.','Guarde até o anoitecer.']);
      assert.equal(await c.run("document.querySelectorAll('.whisper-threads option').length"),c===gm?4:3);
    }
    assert.equal(await gm.run("!!document.querySelector('.chat-composer')"),false);
    assert.equal(await run("document.querySelector('.chat-composer select').value"),'player:witness');
    if(process.argv.includes('--unread')){
      const settle=async()=>{for(let i=0;i<6;i++){await w.webContents.capturePage();await wait(140)}};
      await settle();
      await send(gm,'O sino toca.','');
      await send(witness,'Segure a porta.','player:player');
      await settle();
      const pending="table.chatMessages.filter(m=>table.unreadChatIds.has(m.id)).map(m=>m.text)";
      assert.deepEqual(await run(pending),['O sino toca.']);
      assert.ok((await run("document.querySelector('.chat-unread').innerText")).includes('fora do filtro'));
      const rect=await run("(()=>{const r=document.querySelector('.session-chronicle').getBoundingClientRect();return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
      fs.writeFileSync('release/previews/unread144.png',(await w.webContents.capturePage(rect)).toPNG());
      await hit(player,'.ledger-masthead button:nth-child(2)');
      await send(gm,'Ainda há tempo.','player:player');
      await hit(player,'.ledger-masthead button:nth-child(3)');
      await settle();
      assert.deepEqual(await run(pending),['O sino toca.','Ainda há tempo.']);
      assert.ok(await run("document.querySelector('.whisper-threads select').textContent.includes('1 nova')"));
      await hit(player,'.chat-unread');
      await settle();
      assert.equal(await run('table.unreadChatCount'),0);
      assert.equal(await run("document.querySelector('.chat-composer select').value"),'player:witness');
      assert.equal(await run("document.activeElement.textContent.includes('O sino toca.')"),true);
      for(let i=0;i<7;i++)await send(gm,'Passagem '+i+' pelo corredor escuro. '.repeat(7),'');
      await settle();
      await run("document.querySelector('.chat-transcript').scrollTop=0;void 0");
      await wait(200);
      await send(witness,'Fiquei na entrada.','player:player');
      await settle();
      assert.equal(await run("document.querySelector('.chat-transcript').scrollTop"),0);
      assert.ok((await run(pending)).includes('Fiquei na entrada.'));
      await hit(player,'.chat-unread');
      await settle();
      assert.equal(await run("document.querySelector('.chat-transcript').scrollTop>0"),true);
      for(let i=0;i<8&&await run('table.unreadChatCount');i++){
        const count=await run('table.unreadChatCount');
        await hit(player,'.chat-unread');await settle();
        assert.ok(await run('table.unreadChatCount')<count);
      }
      assert.equal(await run('table.unreadChatCount'),0);
      console.log('PASS visible only, hidden whispers, tab switch, jump, scroll and recipient');return;
    }
    await send(gm,'O sino toca.','');
    await send(witness,'Há outra saída?','player:player');
    for(const c of [player,gm]){
      assert.equal((await c.run(lines)).length,3);
      for(let i=0;i<4;i++){await c.w.webContents.capturePage();await wait(150)}
      const rect=await c.run("(()=>{const r=document.querySelector('.session-chronicle').getBoundingClientRect();return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
      fs.writeFileSync('release/previews/'+(c===gm?'observer143':'thread143')+'.png',(await c.w.webContents.capturePage(rect)).toPNG());
    }
    assert.deepEqual(await run("Array.from(document.querySelectorAll('.chat-transcript [data-side]'),e=>e.dataset.side)"),['left','right','left']);
    const searchThread=async q=>{await run("(()=>{const el=document.querySelector('.v-chat-tools input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(q)+");el.dispatchEvent(new Event('input',{bubbles:true}))})()");await wait(100)};
    await searchThread('saida');
    assert.deepEqual(await run(lines),['Há outra saída?']);
    await searchThread('passos');
    assert.deepEqual(await run(lines),[]);
    await searchThread('');
    await hit(gm,'.chat-transcript .v-chat-reply');
    assert.equal(await gm.run("document.querySelector('[aria-label=\"Destinatário da mensagem\"]').value"),'player:witness');
    await hit(player,'.whisper-threads button');
    assert.equal((await run(lines)).length,4);
    assert.equal(await run("document.querySelector('.chat-composer select').value"),'player:witness');
    console.log('PASS two-way threads, observer, live filtering, reply and audience');return;
  }
  if(process.argv.includes('--drafts')){
    const compact=process.argv.includes('--compact');
    if(compact){w.setContentSize(940,620);await wait(300)}
    const witness=await open('player','witness');
    await run("window.chatTest=true;table.setSecretRoll(true)");
    await click('.ledger-masthead button:nth-child(3)');
    await gm.run("table.sendChatMessage('A porta da cripta range.')");
    await witness.run("table.sendChatMessage('A chave não é de ferro. Guarde isso.',undefined,undefined,{recipientKey:'player:player'})");
    const reply='.chat-transcript [data-channel=whisper] .v-chat-reply';
    await until(()=>run("!!document.querySelector("+JSON.stringify(reply)+")"),'whisper');
    const set=async(value,select=false)=>{
      await run("(()=>{const el=document.querySelector("+JSON.stringify(select?'.chat-composer select':'.chat-composer input[type=text]')+");Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event("+JSON.stringify(select?'change':'input')+",{bubbles:true}))})()");
      await wait(100);
    };
    const current=()=>run("document.querySelector('.chat-composer input[type=text]').value");
    const publicLine='Vigio a entrada.';
    const whispered='Esconda o selo.';
    await set(publicLine);
    await click(reply);
    assert.equal(await current(),'');
    await set(whispered);
    await run("(()=>{const input=document.querySelector('.chat-composer input[type=file]'),data=new DataTransfer();data.items.add(new File([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),c=>c.charCodeAt(0))],'selo.png',{type:'image/png'}));input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await until(()=>run("!!document.querySelector('.chat-composer img')"),'seal');
    await set('gm',true);
    assert.equal(await current(),'');
    assert.equal(await run("!!document.querySelector('.chat-composer img')"),false);
    await set('Quero investigar o altar.');
    assert.equal(await run("document.querySelectorAll('.chat-drafts button').length"),2);
    assert.equal(await run("document.querySelector('.chat-drafts').textContent.includes('Esconda')"),false);
    for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(160)}
    const rect=await run("(()=>{const r=document.querySelector('.session-chronicle').getBoundingClientRect();return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
    assert.equal(await run("document.querySelector('.chat-composer').scrollWidth<=document.querySelector('.chat-composer').clientWidth"),true);
    assert.equal(await run("!!document.querySelector('.chat-drafts [aria-label=\"Com imagem\"]')"),true);
    fs.writeFileSync('release/previews/'+(compact?'small-drafts142':'drafts142')+'.png',(await w.webContents.capturePage(rect)).toPNG());
    await click('.chat-drafts button');
    assert.equal(await current(),publicLine);
    await click('.chat-composer button[type=submit]');
    await until(()=>witness.run("table.chatMessages.some(m=>m.text==='Vigio a entrada.'&&!m.isWhisper&&!m.imageUrl)"),'public only');
    await click('.chat-drafts button');
    assert.equal(await current(),whispered);
    assert.ok(await run("!!document.querySelector('.chat-composer img')"));
    await click('.chat-composer button[type=submit]');
    await until(()=>witness.run("table.chatMessages.some(m=>m.text==='Esconda o selo.'&&m.isWhisper&&m.imageUrl)"),'whisper and image');
    await click('.chat-drafts button');
    assert.equal(await current(),'Quero investigar o altar.');
    await click('.chat-composer button[type=submit]');
    await until(()=>gm.run("table.chatMessages.some(m=>m.text==='Quero investigar o altar.'&&m.isWhisper)"),'GM');
    assert.equal(await witness.run("table.chatMessages.some(m=>m.text==='Quero investigar o altar.')"),false);
    console.log('PASS table, player, GM, reply, attachment and private drafts');return;
  }
  if(process.argv.includes('--archive')){
    await gm.run("window.chatTest=true;window.watchMap=true;table.setSecretRoll(true)");
    await run("window.chatTest=true;table.setSecretRoll(true)");
    const hit=async (client,sel)=>{const q="document.querySelector("+JSON.stringify(sel)+")";await until(()=>client.run("!!"+q),sel);await client.run(q+'.click()');await wait(120)};
    const type=async(sel,value)=>{await run("(()=>{const e=document.querySelector("+JSON.stringify(sel)+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}))})()");await wait(100)};
    for(const client of [gm,player])await hit(client,'.ledger-masthead button:nth-child(2)');
    await type('.v-tray form input','2d6 + 4');
    for(const title of ['Presságio oculto','Vigília','Visão do Oráculo']){
      const entry={rollerName:'Mestre',rollerRole:'gm',title,formula:'1d20 + 3',rolledDice:[{sides:20,value:17},{sides:20,value:5,discarded:true}],total:20,diceSkin:'gold',individualRolls:[17],isSecret:title.startsWith('Press'),details:'',checkPassed:true,difficulty:14};
      await gm.run("table.sendRoll("+JSON.stringify(entry)+",false);void 0");await wait(250);
    }
    for(const client of [gm,player])await hit(client,'.archive-controls button');
    assert.equal(await run("document.querySelector('.archive-controls select').textContent.includes('Secretas')"),false);
    assert.equal(await run("document.querySelector('.archive-results').textContent.includes('Presságio')"),false);
    await gm.run("document.querySelector('.archive-controls select').value='Secretas';document.querySelector('.archive-controls select').dispatchEvent(new Event('change',{bubbles:true}));void 0");
    await until(()=>gm.run("document.querySelector('.archive-results').textContent.includes('Presságio')"),"GM secret");
    await type('.archive-controls input','oraculo');
    assert.equal(await run("document.querySelectorAll('.archive-entry').length"),1);
    assert.equal(await run("document.querySelector('.archive-entry .font-extrabold').getBoundingClientRect().height<25"),true);
    await hit(player,'.archive-faces button');
    assert.equal(await run("document.querySelectorAll('.archive-pool [data-discarded=true]').length"),1);
    for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(160)}
    const rect=await run("(()=>{const r=document.querySelector('.session-chronicle').getBoundingClientRect();return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
    fs.writeFileSync('release/previews/archive141.png',(await w.webContents.capturePage(rect)).toPNG());
    await hit(player,'.archive-controls button');
    assert.equal(await run("document.querySelector('.v-tray form input').value"),'2d6 + 4');
    await hit(player,'.archive-controls button');
    await hit(player,'.archive-faces button');
    const count=await run('table.campaign.rollLog.length');
    await hit(player,'.archive-use');
    assert.equal(await run("document.querySelector('.v-tray form input').value"),'1d20 + 3');
    assert.equal(await run("document.querySelector('.v-dice-config input').value"),'14');
    for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(160)}
    fs.writeFileSync('release/previews/reuse141.png',(await w.webContents.capturePage(rect)).toPNG());
    await hit(player,'.tray-return button');
    assert.equal(await run("document.querySelector('.v-tray form input').value"),'2d6 + 4');
    assert.equal(await run("document.querySelector('.v-dice-config input').value"),'');
    assert.equal(await run('table.campaign.rollLog.length'),count);
    await hit(player,'[aria-label="Guardar fórmula"]');
    await type('.v-dice-save input','Minha rolagem');
    await hit(player,'.archive-controls button');
    await hit(player,'.archive-faces button');
    await hit(player,'.archive-use');
    await hit(player,'.tray-return button');
    assert.equal(await run("document.querySelector('.v-dice-save input').value"),'Minha rolagem');
    await gm.run('table.setSecretRoll(false)');
    await hit(gm,'.archive-faces button');
    await hit(gm,'.archive-use');
    assert.equal(await gm.run("table.secretRoll"),true);
    await hit(gm,'.tray-return button');
    assert.equal(await gm.run("table.secretRoll"),true);
    console.log('PASS archive, privacy, draft, discarded dice, reuse and undo');return;
  }
  if(process.argv.includes('--odds')){
    await gm.run("window.chatTest=true;window.watchMap=true;table.setSecretRoll(true)");
    const hit=async sel=>{const q="document.querySelector("+JSON.stringify(sel)+")";await until(()=>gm.run("!!"+q),sel);await gm.run(q+'.click()');await wait(100)};
    const type=async(sel,value)=>{await gm.run("(()=>{const e=document.querySelector("+JSON.stringify(sel)+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}))})()");await wait(100)};
    await hit('.ledger-masthead button:nth-child(2)');
    if(process.argv.includes('--pins')){
      for(let i=1;i<=4;i++){
        await type('.v-tray form input','1d20 + '+i);
        await hit('[aria-label="Guardar fórmula"]');
        await type('.v-dice-save input','Vigia '+i);
        await hit('.v-dice-save button');
        await hit('[title="Fixar fórmula"]');
      }
      assert.match(await gm.run("document.querySelector('.v-tray [role=alert]').textContent"),/três/);
      const pinned="Array.from(document.querySelectorAll('.v-pins button'),b=>b.textContent)";
      assert.deepEqual(await gm.run(pinned),['Vigia 3','Vigia 2','Vigia 1']);
      await hit('[title="Desafixar fórmula"]');
      await hit('[title="Fixar fórmula"]');
      await hit('.ledger-masthead button:first-child');
      await hit('.ledger-masthead button:nth-child(2)');
      assert.deepEqual(await gm.run(pinned),['Vigia 4','Vigia 2','Vigia 1']);
      await hit('.v-pins button');
      assert.equal(await gm.run("document.querySelector('.v-tray form input').value"),'1d20 + 4');
      assert.ok(await gm.run("!table.pendingManualRoll&&document.querySelector('.v-tray').scrollWidth<=document.querySelector('.v-tray').clientWidth+1"));
      console.log('PASS three pins, limit, swap and reopen');return;
    }
    await type('.v-tray form input','1d20 + 3');
    await type('.v-dice-config input','14');
    await hit('.v-tray-modes button:nth-child(2)');
    await hit('[aria-label="Guardar fórmula"]');
    await type('.v-dice-save input','Olhar do vigia');
    await hit('.v-dice-save button');
    await hit('[title="Fixar fórmula"]');
    await hit('.ledger-masthead button:first-child');
    await hit('.ledger-masthead button:nth-child(2)');
    await hit('.v-dice-config button');
    await type('.v-tray form input','1d6');
    await hit('.v-pins button');
    assert.equal(await gm.run("document.querySelector('.v-tray').dataset.secret"),'true');
    const compare='[aria-label="Comparar probabilidades"]';
    await hit(compare);
    assert.deepEqual(await gm.run("Array.from(document.querySelectorAll('.odds-comparison b'),b=>b.textContent)"),['25%','50%','75%']);
    const snap=async name=>{
      for(let i=0;i<5;i++){await gm.w.webContents.capturePage();await wait(165)}
      const rect=await gm.run("(()=>{const r=document.querySelector('.v-tray').getBoundingClientRect();return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await gm.w.webContents.capturePage(rect)).toPNG());
    };
    await hit('.odds-comparison button:first-child');
    assert.equal(await gm.run("document.querySelector('.odds-scale span:nth-child(2)').textContent"),'Desvantagem');
    assert.equal(await gm.run("document.querySelector('.v-tray-modes [aria-pressed=true]').textContent"),'Vantagem');
    await hit('.odds-comparison button:last-child');
    await snap('odds139');
    await hit('[aria-label="Simular CD 16"]');
    await hit('.dice-odds header button');
    assert.equal(await gm.run("document.querySelector('.v-dice-config input').value"),'14');
    await hit(compare);
    await type('.dice-odds input','17');
    await hit('.dice-odds footer button');
    assert.equal(await gm.run("document.querySelector('.v-dice-config input').value"),'17');
    await snap('pin139');
    await hit('.v-dice-launch');
    assert.ok(await gm.run("table.pendingManualRoll.tray.secret&&table.pendingManualRoll.difficulty===17"));
    assert.equal(await run('!!table.pendingManualRoll'),false);
    await gm.run("Math.random=()=>0.75;table.executeManualRoll('advantage');void 0");
    await until(()=>gm.run("table.campaign.rollLog.some(r=>r.isSecret&&r.difficulty===17&&r.total===19)"),'private result');
    await wait(300);
    assert.equal(await run("table.campaign.rollLog.some(r=>r.difficulty===17)"),false);
    console.log('PASS secret pin, odds, cancel, apply and secret roll');return;
  }
  if(process.argv.includes('--duel-inspire')){
    await gm.run("window.watchMap=true;window.csTest=true;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inspirationPoints:2})}))");
    await until(()=>run("table.myCharacter.inspirationPoints===2"),'points');
    await run("Math.random=()=>0.14;{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Lança do Ocaso',attackFormula:'1d20+3',damageFormula:'1d6',damageType:'Fogo',range:'18m',actionCost:'Padrão',costMp:2,diceSkin:'gold'},m.tokens[1]);}void 0");
    await click('.roll-launch');
    await until(()=>gm.run("table.counterspellPrompt?.spellName==='Lança do Ocaso'"),'counterspell before first attack');
    await gm.run('table.dismissCounterspellPrompt()');
    for(const client of [gm,player]){
      try{await until(()=>client.run("!!document.querySelector('.inspire-attack button')"),'first miss');}
      catch(error){
        console.log(await client.run("[table.role,table.activeDuel?.phase,table.activeDuel?.attackTotal,table.activeDuel?.hitSuccess,table.counterspellPrompt?.spellName,table.campaign.characters[0].inspirationPoints,document.body.innerText.slice(-350)]"));
        throw error;
      }
    }
    await verdictShot('falha138');
    const retry=client=>client.run("Math.random=()=>0.81;document.querySelector('.inspire-attack button')?.click()");
    if(process.argv.includes('--drop-inspire')){
      await run('window.dropInspire=true');
      await retry(player);
      await until(()=>run("window.inspireAck&&table.activeDuel?.phase==='ready-attack'"),'debit without local acknowledgement');
      w.destroy();
      const back=await open('player');
      await until(()=>back.run("document.querySelector('.roll-launch')?.innerText.includes('Retomar ataque')"),'resume action');
      await back.run("Math.random=()=>0.81;document.querySelector('.roll-launch').click()");
      for(const client of [gm,back]){
        await until(()=>client.run("table.activeDuel?.phase==='attack-result'&&table.activeDuel.hitSuccess"),'paid retry after reconnect');
        assert.deepEqual(await client.run("[table.activeDuel.inspiredAttacks,table.campaign.characters[0].mp,table.campaign.characters[0].inspirationPoints,table.campaign.combat.combatants[0].actionsRemaining]"),[[6],4,1,0]);
      }
      console.log('PASS resume inspired attack after dropped reply and reconnect');return;
    }
    await Promise.all([retry(gm),retry(player)]);
    for(const client of [gm,player]){
      await until(()=>client.run("table.activeDuel?.phase==='attack-result'&&table.activeDuel.hitSuccess"),'retry hit');
      const result=await client.run("[table.activeDuel.inspiredAttacks,table.campaign.characters[0].mp,table.campaign.characters[0].inspirationPoints,table.campaign.combat.combatants[0].actionsRemaining,table.campaign.combatLog.filter(r=>r.id.startsWith('inspire-duel-')).length]");
      console.log(result);assert.deepEqual(result,[[6],4,1,0,1]);
    }
    await verdictShot('acerto138');
    assert.equal(await gm.run("new Promise(done=>reactionSocket.emit('duel:close',{id:table.activeDuel.id,attempt:0},done))"),false);
    await gm.run("table.dismissDuelReaction()");
    await until(()=>run("table.activeDuel?.defenderReactionDismissed||(!table.activeDuel?.defenderCanShieldReaction&&!table.activeDuel?.defenderCanUncannyDodge)"),'defense resolved');
    await run('table.rollDuelDamage()');
    await until(()=>gm.run("table.activeDuel?.phase==='damage-result'"),'damage');
    await run("table.dismissDuel()");
    await until(()=>gm.run("!table.activeDuel"),'final close');
    assert.deepEqual(await gm.run("table.campaign.combatLog.find(r=>r.duelRoll?.title==='Lança do Ocaso').duelRoll.inspiredAttacks"),[6]);
    console.log('PASS double request one point, cost paid once, stale close and log');return;
  }
  if(process.argv.includes('--inspire')){
    await gm.run("window.watchMap=true;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inspirationPoints:2})}))");
    await until(()=>run("table.myCharacter.inspirationPoints===2"),'points');
    await gm.run("Math.random=()=>0.15;table.startTacticalSavePrompt({kind:'aoe',title:'Círculo das Cinzas',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:20,damageType:'Fogo',damageFormula:'8',halfOnSuccess:true,tokens:[table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0]]});void 0");
    await until(()=>gm.run("table.activeSavePrompt?.targets[0].status==='pending'"),'open save');
    await gm.run("table.rollAllPendingSaveTargets();void 0");
    for(const client of [gm,player])await until(()=>client.run("!!document.querySelector('.inspire-choice')"),'choice');
    const before=await run('table.myCharacter.hp');
    const decide=(client,retry)=>client.run("document.querySelector('.inspire-choice button:"+(retry?'last':'first')+"-child')?.click()");
    if(process.argv.includes('--return-save'))await decide(player,true);
    else await Promise.all([decide(gm,true),decide(player,true)]);
    await until(async()=>await gm.run("!!table.pendingManualRoll")||await run("!!table.pendingManualRoll"),'one roll');
    const caster=await gm.run("!!table.pendingManualRoll")?gm:player;
    await wait(200);
    assert.equal(await (caster===gm?player:gm).run("!!table.pendingManualRoll"),false);
    if(process.argv.includes('--return-save')){
      w.destroy();
      const back=await open('player');
      await until(()=>back.run("table.myCharacter?.inspirationPoints===1&&table.activeSavePrompt?.targets[0].status==='pending'"),'retry on reconnect');
      await back.run("table.rollSavePromptTarget('t0')");
      await until(()=>back.run("!!table.pendingManualRoll"),'resume roll');
      await back.run("Math.random=()=>.99;table.executeManualRoll('normal');void 0");
      for(const user of [gm,back]){
        await until(()=>user.run("table.activeSavePrompt?.targets[0].status==='passed'&&table.campaign.characters[0].hp==="+(before-4)),'half damage');
        assert.equal(await user.run("table.campaign.characters[0].inspirationPoints"),1);
      }
      console.log('PASS reconnect after payment, new save without extra cost');return;
    }
    await caster.run("Math.random=()=>.21;table.executeManualRoll('normal');void 0");
    for(const client of [gm,player]){
      await until(()=>client.run("!!document.querySelector('.inspire-choice')"),'second choice');
      assert.equal(await client.run("table.campaign.characters[0].inspirationPoints"),1);
      assert.equal(await client.run("table.campaign.characters[0].hp"),before);
      assert.equal(await client.run("table.activeSavePrompt.targets[0].inspirationHistory.length"),1);
      await until(()=>client.run("table.campaign.combatLog.some(r=>r.saveResults?.some(t=>t.inspirationHistory?.length===1&&t.total!==undefined))"),'attempt history');
    }
    for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(180)}
    const rect=await run("(()=>{const r=document.querySelector('.save-chamber').getBoundingClientRect();return {x:Math.floor(r.left)-8,y:Math.floor(r.top)-8,width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+16}})()");
    fs.writeFileSync('release/previews/inspira137.png',(await w.webContents.capturePage(rect)).toPNG());
    await Promise.all([decide(gm,false),decide(player,process.argv.includes('--race'))]);
    await until(()=>run("table.activeSavePrompt.targets[0].status==='pending'||table.activeSavePrompt.targets[0].applied"),'choice settled');
    await wait(400);
    for(const client of [gm,player]){
      const retry=await client.run("table.activeSavePrompt.targets[0].status==='pending'");
      assert.equal(await client.run('table.campaign.characters[0].hp'),retry?before:before-8);
      assert.equal(await client.run('table.campaign.characters[0].inspirationPoints'),retry?0:1);
      assert.equal(await client.run("table.campaign.combatLog.filter(r=>r.id.startsWith('inspire-')).length"),retry?2:1);
      console.log(retry?'retry':'accept');
    }
    console.log('PASS one roll per point, history and concurrent decisions');return;
  }
  if(process.argv.includes('--legend')){
    await gm.run("window.watchMap=true;table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,isBoss:true,legendaryResistancesRemaining:2,legendaryResistancesMax:2}:t)}))}))");
    const boss="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.find(t=>t.id==='t1')";
    await until(()=>run(boss+".isBoss"),'boss synced');
    if(process.argv.includes('--legend-condition')){
      await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,activeConditionIds:['cond-cego','cond-caido']}:t)}))}))");
      await until(()=>gm.run(boss+".activeConditionIds.includes('cond-cego')"),'blind boss');
      const start="Math.random=()=>0;table.startTacticalSavePrompt({kind:'condition-save',title:'Resistir',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:20,removeConditionOnPassId:'cond-cego',tokens:["+boss+"]});void 0";
      await gm.run(start);
      await until(()=>gm.run("!!document.querySelector('.legend-open')"),'legendary condition choice');
      const first=await gm.run("table.activeSavePrompt.id");
      await gm.run(start.replace('cond-cego','cond-caido'));
      await until(()=>gm.run("table.campaign.combatLog.filter(r=>r.conditionVerdict==='kept').length===2"),'both failed');
      assert.equal(await gm.run('table.activeSavePrompt.id'),first);
      await gm.run("document.querySelector('.legend-open').click()");
      await until(()=>gm.run("!!document.querySelector('.legend-actions .rpg-btn-primary')"),'confirm');
      await gm.run("document.querySelector('.legend-actions .rpg-btn-primary').click()");
      for(const user of [gm,player]){
        await until(()=>user.run("table.activeSavePrompt?.removeConditionOnPassId==='cond-caido'"),'second released');
        assert.equal(await user.run(boss+'.legendaryResistancesRemaining'),1);
        assert.deepEqual(await user.run(boss+'.activeConditionIds'),['cond-caido']);
        assert.equal(await user.run("table.campaign.combatLog.find(r=>r.id==="+JSON.stringify('save-log-'+first)+").conditionVerdict"),'ended');
      }
      console.log('PASS legendary resistance ends the first condition and retains the next decision');return;
    }
    await gm.run("Math.random=()=>0.25;table.startTacticalSavePrompt({kind:'aoe',title:'Tempestade de Cinzas',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:25,damageType:'Fogo',damageFormula:'10',halfOnSuccess:true,applyConditionId:'cond-caido',conditionDurationRounds:2,tokens:["+boss+"]});void 0");
    await until(()=>gm.run("!!document.querySelector('.legend-open')"),'legendary failure');
    await until(()=>gm.run(boss+".hp===12 && "+boss+".activeConditionIds.includes('cond-caido')"),'damage and condition');
    assert.equal(await run("!!document.querySelector('.legend-open')"),false);
    const press=sel=>gm.run("document.querySelector('"+sel+"').click()");
    await press('.legend-open');
    await until(()=>gm.run("!!document.querySelector('.legend-preview')"),'preview');
    assert.match(await gm.run("document.querySelector('.legend-preview').textContent"),/Remove /);
    const confirm='.legend-actions .rpg-btn-primary';
    await press('.legend-actions button');
    assert.equal(await gm.run(boss+'.legendaryResistancesRemaining'),2);
    await press('.legend-open');
    await gm.run("table.applyDamage('t1',2,true);void 0");
    await until(()=>gm.run("document.querySelector('.legend-preview')?.textContent.includes('Atualizar prévia')"),'stale preview');
    await press(confirm);
    for(let i=0;i<5;i++){await gm.w.webContents.capturePage();await wait(160)}
    const rect=await gm.run("(()=>{const r=document.querySelector('.save-chamber').getBoundingClientRect();return {x:Math.floor(r.left)-8,y:Math.floor(r.top)-8,width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+16}})()");
    fs.writeFileSync('release/previews/lenda136.png',(await gm.w.webContents.capturePage(rect)).toPNG());
    const hp=await gm.run(boss+'.hp');
    assert.equal(hp,14);
    await gm.run("document.querySelector('"+confirm+"').click();document.querySelector('"+confirm+"')?.click()");
    for(const user of [gm,player]){
      await until(()=>user.run(boss+'.legendaryResistancesRemaining===1'),'spent');
      assert.equal(await user.run(boss+'.hp'),hp+5);
      assert.equal(await user.run(boss+".activeConditionIds.includes('cond-caido')"),false);
      assert.equal(await user.run("table.campaign.combatLog.filter(r=>r.id.startsWith('resistance-')).length"),1);
    }
    await until(()=>run("!!table.campaign.combatLog.find(r=>r.saveResults?.some(t=>t.legendarySuccess&&t.total===8))"),'legendary record');
    console.log('PASS GM only, cancel, repricing after heal, duplicate spend and history');return;
  }
  if(process.argv.includes('--save-roster')){
    await run("table.setMyPlayerName('Gabriel')");
    await gm.run(`table.updateCampaign(c=>{
      const [a,b]=c.characters;
      const heroes=[a,{...b,ownerPlayerId:'away'},{...b,id:'third',name:'Argos',ownerPlayerId:'missing',damageResistances:['Fogo'],tempHp:1}].map(h=>({...h,inspirationPoints:0}));
      return {...c,characters:heroes,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[
        m.tokens[1],{...m.tokens[1],id:'t2',referenceId:'third',name:'Argos',x:5},m.tokens[0]]})}
    })`);
    await until(()=>run("table.campaign.characters[2]?.id==='third'"),'three targets');
    const mixed=process.argv.includes('--mixed-save');
    await gm.run("Math.random=()=>0.25;table.startTacticalSavePrompt({kind:'aoe',title:'Tempestade de Cinzas',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:19,damageType:'"+(mixed?'Fogo + Gelo':'Fogo')+"',damageFormula:'3',halfOnSuccess:true,tokens:table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens});void 0");
    const action=sel=>gm.run("document.querySelector("+JSON.stringify(sel)+").click()");
    await until(()=>gm.run("document.querySelector('.save-absent')?.innerText.includes('(2)')"),'two offline heroes');
    assert.ok(await run("document.querySelector('.save-entry')?.dataset.mine==='true'&&!document.querySelector('.save-absent')"));
    await click('.save-chamber button[title="Recolher teste"]');
    await until(()=>run("!!document.querySelector('.save-return') && !!table.activeSavePrompt"),'locally folded');
    await click('.save-return');
    await action('.save-chamber button[title="Fechar painel"]');
    await until(()=>gm.run("!!document.querySelector('.save-chamber [role=alert]')"),'confirm unfinished');
    await action('.save-chamber [role=alert] button');
    const late=await open('player','away');
    await until(()=>gm.run("document.querySelector('.save-absent')?.innerText.includes('(1)')"),'reconnected');
    await late.run("table.setMyPlayerName('Iara')");
    // A stale GM selection must not claim a hero who has rejoined in the meantime.
    const stale=await gm.run("new Promise(resolve=>reactionSocket.emit('save-prompt:claim',table.activeSavePrompt.id,['t1'],true,resolve))");
    assert.deepEqual(stale,[]);
    await action('.save-absent');
    await until(()=>gm.run("table.activeSavePrompt.targets[1].applied && !document.querySelector('.save-absent')"),'only absent rolled');
    assert.deepEqual(await gm.run("table.activeSavePrompt.targets.map(t=>t.status)"),['pending','failed','pending']);
    await gm.w.webContents.capturePage();await wait(260);
    const rect=await gm.run("(()=>{const r=document.querySelector('.save-chamber').getBoundingClientRect();return {x:Math.floor(r.left)-16,y:Math.floor(r.top)-16,width:Math.ceil(r.width)+32,height:Math.ceil(r.height)+32}})()");
    fs.writeFileSync('release/previews/salvaguardas50.png',(await gm.w.webContents.capturePage(rect)).toPNG());
    await action('[data-filter=pending]');
    await until(()=>gm.run("document.querySelectorAll('.save-entry').length===2"),'only pending rows');
    await click('.save-entry[data-mine=true] button');
    await until(()=>run("!!table.pendingManualRoll"),'own roll');
    await run("Math.random=()=>0.99;table.executeManualRoll('normal')");
    await until(()=>gm.run("document.querySelectorAll('.save-entry').length===1"),'live count');
    await gm.run("table.rollAllPendingSaveTargets()");
    await until(()=>gm.run("table.activeSavePrompt.targets.every(t=>t.applied) && document.querySelectorAll('.save-entry').length===3"),'all results');
    assert.deepEqual(await gm.run("table.activeSavePrompt.targets.map(t=>t.status)"),['failed','failed','passed']);
    await until(()=>gm.run("document.querySelectorAll('button.save-verdict').length===3"),'three receipts');
    await gm.run("document.querySelectorAll('button.save-verdict')[1].click()");
    await until(()=>gm.run("!!document.querySelector('.save-breakdown')"),'breakdown');
    assert.equal(await gm.run("document.querySelector('.save-breakdown .duel-net strong').innerText"),mixed?'−1 PV':'0 PV');
    if(mixed)assert.deepEqual(await gm.run("Array.from(document.querySelectorAll('.save-breakdown .damage-shares strong'),s=>s.innerText)"),['1','1']);
    else assert.match(await gm.run("document.querySelector('.save-breakdown').innerText"),/Após resistência/);
    assert.ok(await gm.run("Array.from(document.querySelectorAll('.save-entry')).every(b=>b.scrollWidth<=b.clientWidth+1)"));
    for(let i=0;i<5;i++){await gm.w.webContents.capturePage();await wait(160)}
    const bounds=await gm.run("(()=>{const r=document.querySelector('.save-chamber').getBoundingClientRect();return {x:Math.floor(r.left)-8,y:Math.floor(r.top)-8,width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+16}})()");
    fs.writeFileSync('release/previews/'+(mixed?'mista135':'area135')+'.png',(await gm.w.webContents.capturePage(bounds)).toPNG());
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t2'?{...t,hideHpFromPlayers:true}:t)}))}))");
    await until(()=>run("document.querySelectorAll('button.save-verdict').length===2"),'hidden receipt');
    assert.equal(await gm.run("document.querySelectorAll('button.save-verdict').length"),3);
    console.log('PASS save roster, owner first, unfinished warning, offline batch, return, live filters and natural 20');return;
  }
  if(process.argv.includes('--reactors')){
    await gm.run(`table.updateCampaign(c=>{
      const defender={...c.characters[1],knownAbilityIds:[],ownerPlayerId:'first'};
      const last={...defender,id:'last',name:'Thalia',ownerPlayerId:'away'};
      return {...c,characters:[c.characters[0],defender,last],maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[...m.tokens,{...m.tokens[1],id:'t2',referenceId:last.id,name:last.name,x:4}]})}
    })`);
    const first=await open('player','first');
    await first.run("table.setMyPlayerName?.('Iara')");
    await until(()=>first.run("table.myCharacter?.mp===6"),'first ready');
    await until(()=>run("table.campaign.characters[2]?.id==='last'"),'other target');
    await run("{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Eclipse Rubro',damageFormula:'1d6',damageType:'Fogo',range:'18m',actionCost:'Padrão',costMp:5,diceSkin:'gold'},m.tokens[1]);}void 0");
    await until(()=>gm.run("document.querySelectorAll('.cs-skip').length===2 && document.querySelectorAll('.cs-controller[data-away=true]').length===1"),'GM has two individual passes');
    assert.equal(await first.run("document.querySelectorAll('.cs-skip').length"),0);
    await gm.w.webContents.capturePage();await wait(200);
    const rect=await gm.run("(()=>{const r=document.querySelector('.cs-dialog').getBoundingClientRect();return {x:Math.floor(r.left)-16,y:Math.floor(r.top)-16,width:Math.ceil(r.width)+32,height:Math.ceil(r.height)+32}})()");
    fs.writeFileSync('release/previews/reacoes49.png',(await gm.w.webContents.capturePage(rect)).toPNG());
    const last=await open('player','away');
    await until(()=>gm.run("document.querySelectorAll('.cs-controller[data-away=false]').length===2"),'presence on reconnect');
    await first.run("const p=table.counterspellPrompt;reactionSocket.emit('counterspell:pass',p.id,'t2');reactionSocket.emit('counterspell:prompt',null);reactionSocket.emit('counterspell:prompt',{...p,reactors:[]});void 0");
    await wait(150);
    assert.equal(await gm.run("table.counterspellPrompt?.reactors.length"),2);
    await first.run("document.querySelector('.cs-choice button').click()");
    await until(()=>first.run("!!table.pendingManualRoll"),'first is preparing a roll');
    await gm.run("const skip=document.querySelector('.cs-skip');skip.click();skip.click()");
    await until(()=>first.run("!table.pendingManualRoll&&!document.querySelector('.cs-dialog')"),'first released');
    await until(()=>last.run("table.counterspellPrompt?.reactors.length===1"),'remaining player updated');
    assert.deepEqual(await last.run("table.counterspellPrompt.reactors.map(r=>r.tokenId)"),['t2']);
    await last.run("document.querySelector('.cs-dialog footer button').click()");
    for(const user of [gm,first,last,player]){
      await until(()=>user.run("!table.counterspellPrompt && table.activeDuel?.phase==='attack-result'"),'resumed');
      assert.deepEqual(await user.run("table.campaign.characters.map(c=>c.mp)"),[1,6,6]);
      assert.equal(await user.run("table.campaign.combat.combatants[1].reactionAvailable"),true);
    }
    console.log('PASS individual GM reaction, owner joins, stale roll closed, duplicate pass ignored, one paid cast');return;
  }
  if(process.argv.includes('--paid-duel')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'reactor',knownAbilityIds:[],customAbilities:[...h.customAbilities,{id:'escudo-teste',name:'Escudo',arcaneShieldReaction:true,actionType:'Reação',costMp:1}]}:h)}))");
    const other=await open('player','reactor');
    await until(()=>other.run("table.myCharacter?.mp===6"),'reactor');
    // Simulate a caster that disappears after taking the continuation, before executing it.
    await run("window.dropSpellReply=true;{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Mísseis Mágicos',requiresConcentration:true,damageFormula:'1d4',damageType:'Arcano',range:'18m',actionCost:'Padrão',costMp:2,diceSkin:'gold'},m.tokens[1]);}void 0");
    await until(()=>other.run("!!document.querySelector('.cs-options button')"),'reaction');
    const waiting=await run("document.querySelector('.cs-notice')?.textContent");
    const pending=await run("table.counterspellPrompt.id");
    await run("{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Outro ataque',damageFormula:'1d4',damageType:'Arcano',range:'18m',actionCost:'Livre',costMp:1,diceSkin:'gold'},m.tokens[1]);}void 0");
    await wait(150);
    assert.equal(await run('table.counterspellPrompt.id'),pending);
    await other.run("table.dismissCounterspellPrompt()");
    await until(()=>run("window.lostSpell||table.activeDuel?.phase==='attack-result'"),'result or dropped reply');
    assert.ok(!await run("window.lostSpell"),'paid duel still depends on the caster callback');
    assert.match(waiting||'',/Aguardando/);
    const duel=await run("table.activeDuel.id");
    w.destroy();
    const back=await open('player');
    for(const client of [gm,other,back]){
      await until(()=>client.run("table.activeDuel?.phase==='attack-result' && !table.counterspellPrompt"),'paid duel on each client');
      assert.deepEqual(await client.run("[table.activeDuel.id,table.campaign.characters[0].mp,table.campaign.combat.combatants[0].actionsRemaining,table.campaign.characters[1].mp]"),[duel,4,0,6]);
    }
    assert.ok(await other.run("table.activeDuel.pendingShieldEffects && !table.campaign.characters[0].concentratingSpell"));
    await other.run('table.triggerDuelShieldReaction()');
    for(const client of [gm,other,back]){
      await until(()=>client.run("table.activeDuel?.reactionShieldApplied && !table.activeDuel.hitSuccess && table.campaign.characters[1].mp===5"),'shield after reconnect');
      assert.ok(await client.run("!table.campaign.characters[0].concentratingSpell && table.campaign.characters[0].mp===4"));
    }
    console.log('PASS paid duel without caster callback, one cost, caster notice, reconnect and shield');return;
  }
  if(process.argv.includes('--counter-panel')){
    await gm.run('window.watchMap=true');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'reactor'}:h)}))");
    const other=await open('player','reactor');
    await until(()=>other.run("table.myCharacter?.mp===6"),'second hero');
    await run("{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Eclipse Rubro',attackFormula:'1d20+3',damageFormula:'1d6',damageType:'Fogo',range:'18m',actionCost:'Padrão',costMp:5,diceSkin:'gold'},m.tokens[1]);}void 0");
    await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'ready');
    for(const viewer of [gm,player])await until(()=>viewer.run("/6.*1/.test(document.querySelector('.duel-price [data-pool=mana]')?.textContent)"),'mana preview');
    await until(()=>other.run("table.activeDuel?.phase==='ready-attack'"),'audience ready');
    assert.equal(await other.run("!!document.querySelector('.duel-price')"),false);
    await run("table.rollDuelAttack()");
    await until(()=>other.run("!!document.querySelector('.cs-options button')"),'reaction');
    const onTop="(()=>{const b=document.querySelector('.cs-options button'),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()";
    assert.ok(await other.run(onTop));
    assert.equal(await run("!!document.querySelector('.cs-options')"),false);
    assert.ok(await run("document.querySelector('.cs-notice')?.innerText.includes('Aguardando')"));
    const capture=async(name)=>{
      await other.w.webContents.capturePage();await wait(120);
      const box=await other.run("(()=>{const r=document.querySelector('.cs-dialog').getBoundingClientRect();return {x:Math.floor(r.left)-16,y:Math.floor(r.top)-16,width:Math.ceil(r.width)+32,height:Math.ceil(r.height)+32}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await other.w.webContents.capturePage(box)).toPNG());
    };
    await capture('contramagica35');
    await other.run("document.querySelector('.cs-options button').click()");
    await until(()=>other.run("table.pendingManualRoll?.difficulty===14 && !!document.querySelector('.roll-veil')"),'DC14');
    const mana=n=>gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,mp:"+n+"}:h)}))");
    await mana(1);
    await until(()=>other.run("!table.pendingManualRoll && document.querySelector('.cs-options button')?.disabled"),'lost mana');
    await capture('contramagica-sem-mana');
    await other.run("table.triggerCounterspellReaction('t1');void 0");
    assert.equal(await other.run("!!table.pendingManualRoll"),false);
    await mana(6);
    await until(()=>other.run("document.querySelector('.cs-options button')?.disabled===false"),'regained mana');
    await other.run("document.querySelector('.cs-options button').click()");
    await until(()=>other.run("!!table.pendingManualRoll"),'ready again');
    await gm.run("document.querySelector('.cs-dialog footer button').click()");
    await until(()=>other.run("!table.pendingManualRoll && !table.counterspellPrompt && table.activeDuel?.phase==='attack-result'"),'GM passed');
    assert.deepEqual(await other.run("[table.campaign.characters[0].mp,table.myCharacter.mp,table.campaign.combat.combatants[1].reactionAvailable]"),[1,6,true]);
    await gm.run("table.dismissDuel();table.updateCampaign(c=>({...c,characters:c.characters.map(h=>({...h,mp:6})),combat:{...c.combat,combatants:c.combat.combatants.map(cb=>({...cb,actionsRemaining:1,actionAvailable:true}))}}))");
    await until(()=>run("!table.activeDuel && table.myCharacter.mp===6"),'fresh attack');
    await run("{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Faísca',attackFormula:'1d20+3',damageFormula:'1d6',damageType:'Fogo',range:'18m',actionCost:'Padrão',costMp:2,diceSkin:'gold'},m.tokens[1]);}void 0");
    await until(()=>gm.run("table.activeDuel?.phase==='ready-attack'"),'second ready');
    await run("table.rollDuelAttack()");
    await until(()=>other.run("document.querySelector('.cs-rule')?.innerText.includes('automática')"),'automatic');
    await capture('contramagica-auto');
    await other.run("document.querySelector('.cs-options button').click()");
    await until(()=>gm.run("table.counterspellPrompt?.resolved?.countered && !table.activeDuel && table.campaign.characters[1].mp===3"),'countered');
    assert.deepEqual(await gm.run("[table.campaign.characters[0].mp,table.campaign.combat.combatants[1].reactionAvailable]"),[4,false]);
    await until(()=>other.run("!!document.querySelector('.cs-notice button')"),'receipt');
    await other.run("document.querySelector('.cs-notice button').click()");
    assert.ok(await gm.run("!!document.querySelector('.cs-notice button')"));
    console.log('PASS automatic reaction, one charge and independently dismissible receipts');
    console.log('PASS real counterspell panel above duel, caster waiting, CD14, mana change and stale die after GM pass');
    return;
  }
  if(process.argv.includes('--opportunity')){
    const prompt="(()=>{const a=table.myCharacter;const attack={attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Machado (Oportunidade)',attackFormula:'1d20+3',damageFormula:'1d8+3',damageType:'Corte',range:'1m',actionCost:'Reação',costMp:0,diceSkin:'gold'};return ['primeira','segunda'].map(id=>({id,reactorTokenId:'t0',reactorReferenceId:a.id,reactorName:a.name,reactorColor:'#fff',targetTokenId:'t1',targetName:'Lyra',attacks:[attack]}))})()";
    await run("window.threats="+prompt+";table.enqueueOpportunityPrompts(threats);void 0");
    await until(()=>run("document.querySelector('.opp-choices')?.innerText.includes('4–11 Corte')"),'damage range');
    await shot('reagir');
    const clip=await run("(()=>{const r=document.querySelector('.opp-panel').getBoundingClientRect();return {x:Math.floor(r.left)-10,y:Math.floor(r.top)-10,width:Math.ceil(r.width)+20,height:Math.ceil(r.height)+20}})()");
    fs.writeFileSync('release/previews/reagir34.png',(await w.webContents.capturePage(clip)).toPNG());
    const start="(()=>{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({...table.opportunityPrompt.attacks[0],actionTitle:'Outra reação'},m.tokens[1])})();void 0";
    await run(start);
    await until(()=>gm.run("table.activeDuel?.actionTitle==='Outra reação'"),'ordinary reaction');
    assert.equal(await gm.run("table.opportunityQueueCount"),2);
    await gm.run("table.dismissDuel()");
    await until(()=>run("!table.activeDuel && !!document.querySelector('.opp-choices')"),'panel back');
    const begin="(()=>{const m=table.campaign.maps.find(m=>m.id===table.campaign.activeMapId);table.startCombatDuel({...window.first,opportunityId:'primeira'},m.tokens[1])})();void 0";
    for(const c of [gm,player])await c.run("window.first=table.opportunityPrompt.attacks[0];void 0");
    await Promise.all([gm.run(begin),run("document.querySelector('.opp-choices button')?.click()")]);
    await until(async()=>{const a=await gm.run("table.activeDuel?.id");return !!a && a===await run("table.activeDuel?.id")},'one duel');
    for(const c of [gm,player])assert.deepEqual(await c.run("[table.opportunityQueueCount,table.opportunityPrompt.id,table.activeDuel.opportunityId]"),[1,'segunda','primeira']);
    await gm.run("table.dismissDuel()");
    await until(()=>run("!table.activeDuel && !!document.querySelector('.opp-choices')"),'next');
    await run(begin);
    await wait(150);
    assert.equal(await run("!!table.activeDuel"),false);
    await run("table.triggerOpportunityPrompt(null,'primeira');void 0");
    await wait(180);
    assert.equal(await gm.run("table.opportunityPrompt?.id"),'segunda');
    await click('.opp-pass');
    await until(()=>gm.run("table.opportunityQueueCount===0"),'empty');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,type:'monster',name:'Oráculo Oculto',imageUrl:'/oculto.jpg',hideNameFromPlayers:true}:t)}))}))");
    await until(()=>run("table.campaign.maps.some(m=>m.tokens.some(t=>t.hideNameFromPlayers))"),'hidden name ready');
    await gm.run("table.enqueueOpportunityPrompts([{id:'secret',reactorTokenId:'t1',reactorName:'Oráculo Oculto',targetTokenId:'t0',targetName:'Ragnar',attacks:[{actionTitle:'Nome secreto'}]}]);void 0");
    await until(()=>run("document.querySelector('.opp-panel[data-waiting=true]')?.innerText.includes('???')"),'waiting');
    assert.equal(await run("/Oráculo|oculto.jpg|Nome secreto/.test(document.querySelector('.opp-panel').outerHTML) || !!document.querySelector('.opp-panel button')"),false);
    assert.equal(await run("JSON.stringify(table.opportunityPrompt).includes('Nome secreto')||JSON.stringify(table.opportunityPrompt).includes('Oráculo Oculto')"),false);
    const origin=await gm.run('table.campaign.activeMapId');
    await gm.run("table.updateCampaign(c=>({...c,activeMapId:'watchtower',maps:[...c.maps,{...c.maps.find(m=>m.id===c.activeMapId),id:'watchtower',name:'Torre',tokens:[]}],settings:{...c.settings,mapViewMode:'gm-peek',playerVisibleMapId:c.activeMapId}}))");
    await until(()=>gm.run("!!document.querySelector('.opp-return')"),'return to reaction');
    assert.equal(await gm.run("table.opportunityPrompt.mapId"),origin);
    assert.equal(await gm.run("table.campaign.activeMapId"),'watchtower');
    await gm.run("document.querySelector('.opp-return').click();void 0");
    await until(()=>gm.run("table.campaign.activeMapId===table.opportunityPrompt?.mapId && !document.querySelector('.opp-return')"),'back with pending attack');
    assert.equal(await gm.run('table.campaign.settings.playerVisibleMapId'),origin);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:m.tokens.filter(t=>t.id!=='t1')})}))");
    await until(()=>run('table.opportunityQueueCount===0'),'removing a combatant dismisses the obsolete prompt');
    console.log('PASS reaction kept on original map, return shortcut, hidden data and cleanup');
    console.log('PASS ordinary reaction preserved both prompts, concurrent player and GM opened one duel, stale attack skipped, explicit pass');
    return;
  }
  if(process.argv.includes('--seats')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'absent',playerName:'Áurea'}:h)}))");
    await until(()=>gm.run("table.campaign.characters[1].ownerPlayerId==='absent'"),'reserved hero');
    const guest=await open('player','guest');
    await guest.run("table.setInLobby(true)");
    const join="table.enterTableAsPlayer({targetServerUrl:"+JSON.stringify(url)+",playerName:'Áurea',playerColor:'#f59e0b'})";
    await guest.run(join);
    await until(()=>guest.run("table.isConnected&&!table.inLobby&&table.myPlayerName==='Áurea'"),'direct join with old name and new profile');
    const ask="document.querySelector('[data-seat-state=reserved] .rpg-btn-primary:enabled')";
    const approval="document.querySelector('[data-transfer]')";
    await until(()=>guest.run("!!"+ask),'reserved choice');
    await until(()=>guest.run(ask+"?.textContent.includes('Retomar')"),'resume option for a different profile');
    assert.ok(await guest.run("!!document.querySelector('[data-seat-state=busy] button:disabled')"));
    const hp=await gm.run("table.campaign.characters[1].hp");
    await guest.run("table.importSavedHeroIntoCampaign({...table.campaign.characters[1],hp:1});void 0");
    await wait(250);
    assert.ok(await gm.run("!table.pendingRequests.some(r=>r.type==='import-hero')"));
    await guest.run(ask+'.click()');
    await until(()=>gm.run("!!"+approval),'transfer pending');
    const old=await open('player','absent');
    const present="table.connectedPlayers.some(p=>p.playerId==='absent')";
    await until(()=>gm.run(present),'original player returned');
    await gm.run(approval+'.click()');
    await until(()=>guest.run("!table.pendingHeroJoinRequest && !!document.querySelector('[data-seat-state=busy]')"),'cancel transfer');
    assert.equal(await gm.run("table.campaign.characters[1].ownerPlayerId"),'absent');
    await old.run("table.setInLobby(true)");
    await until(()=>guest.run("table.connectedPlayers.some(p=>p.playerId==='absent'&&p.inLobby)"),'former profile in lobby');
    assert.ok(await guest.run("!!"+ask),'a window in the lobby must not occupy a hero');
    const before=await gm.run("table.campaign.characters.map(h=>h.id)");
    await until(()=>guest.run("!!"+ask),'transfer possible again');
    await guest.run(ask+'.click()');
    await until(()=>gm.run("!!"+approval),'approve offline transfer');
    await gm.run(approval+'.click()');
    await until(()=>guest.run("table.myCharacter?.ownerPlayerId==='guest'"),'new owner');
    assert.equal(await guest.run("table.myCharacter.hp"),hp);
    assert.deepEqual(await guest.run("table.campaign.characters.map(h=>h.id)"),before);
    old.w.destroy();
    guest.w.destroy();
    const returning=await open('player','guest');
    await returning.run('table.setInLobby(true)');
    await returning.run(join);
    await until(()=>returning.run("table.myCharacter?.id===table.campaign.characters[1].id"),'direct return after restart');
    assert.equal(await returning.run("table.myCharacter.hp"),hp);
    assert.equal(await gm.run("table.pendingRequests.length"),0);
    console.log('PASS reserved hero, duplicate import, reconnect and approved transfer');return;
  }
  if(process.argv.includes('--post-hit')){
    const other=await open('player','witness');
    const clients=[gm,player,other];
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,hp:16,tempHp:2,activeConditionIds:['cond-paralisado']})}))");
    await until(()=>run("table.myCharacter.hp===16 && table.myCharacter.tempHp===2"),'initial health');
    const values="(()=>{const c=table.campaign,h=c.characters[0],t=c.maps.find(m=>m.id===c.activeMapId).tokens.find(t=>t.id==='t0'),b=c.combat.combatants.find(b=>b.tokenId==='t0');return [h.hp,h.tempHp,t.hp,b.hp,h.activeConditionIds,t.activeConditionIds]})()";
    // Keep a real pre-hit edit in transit while both peers receive a newer update.
    await run("window.deferVital=true;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,hp:15,tempHp:5,activeConditionIds:[],background:'Relato anterior'})}))");
    assert.equal(await run('typeof window.releaseVital'),'function');
    const start=Date.now();
    await gm.run("table.applyDamage('t0',6,false);void 0");
    await until(()=>gm.run(values+"[0]===12"),'temp HP and damage');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,hp:13,tempHp:3,activeConditionIds:['cond-caido']})}))");
    await until(()=>other.run(values+"[0]===13"),'immediate GM adjustment');
    assert.ok(Date.now()-start<1400,'GM adjustment within former lock');
    const expected=[13,3,13,13,['cond-caido'],['cond-caido']];
    for(const client of clients)assert.deepEqual(await client.run(values),expected);
    await wait(1700);
    await run('window.releaseVital();void 0');
    await until(()=>other.run("table.campaign.characters[0].background==='Relato anterior'"),'unrelated field merged');
    for(const client of clients)assert.deepEqual(await client.run(values),expected);
    await gm.run("table.applyDamage('t0',2,true);void 0");
    await until(()=>run("table.myCharacter.hp===15"),'healed');
    await run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,activeConditionIds:[],tempHp:1})}))");
    await until(()=>gm.run(values+"[1]===1"),'player adjustment after healing');
    for(const client of clients)assert.deepEqual(await client.run(values),[15,1,15,15,[],[]]);
    // A condition-only event has no Chronicle entry. Preserve its duration, even
    // when the same client sends a late pre-event change to that token.
    await gm.run("window.deferVital=true;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,hp:10,notes:'Antes da condição'})}))");
    await gm.run("table.applyDamage('t0',0,false,undefined,undefined,'cond-paralisado',3);void 0");
    await until(()=>run("table.myCharacter.activeConditionIds.includes('cond-paralisado')"),'condition without damage');
    await gm.run('window.releaseVital();void 0');
    await until(()=>run("table.myCharacter.notes==='Antes da condição'"),'same client delayed patch');
    assert.deepEqual(await run(values),[15,1,15,15,['cond-paralisado'],['cond-paralisado']]);
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,activeConditionIds:[]})}))");
    await until(()=>run("!table.myCharacter.activeConditionIds.length"),'GM immediately removes condition');
    assert.ok(await run("!table.campaign.combat.combatants[0].effects.some(e=>e.conditionId==='cond-paralisado')"));
    // A second hit on another target must not block an acknowledged edit on this hero.
    await run("window.deferVital=true;table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,hp:14})}))");
    const hp=await other.run("table.campaign.characters[1].hp");
    await gm.run("table.applyDamage('t1',1,false);void 0");
    await until(()=>other.run("table.campaign.characters[1].hp==="+(hp-1)),'other target hit');
    await run('window.releaseVital();void 0');
    await until(()=>other.run("table.campaign.characters[0].hp===14"),'unrelated target edit');
    assert.equal(await other.run("table.campaign.characters[1].hp"),hp-1);
    await gm.run("table.runGmCommand({kind:'correct',entryId:table.campaign.combatLog.find(e=>e.eventTargetId==='t0'&&e.category==='damage').id,revision:0,amount:5})");
    await until(()=>run("table.myCharacter.hp===15"),'correction');
    await run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,hp:16})}))");
    await until(()=>other.run("table.campaign.characters[0].hp===16"),'immediate edit after correction');
    assert.deepEqual(await other.run(values),[16,1,16,16,[],[]]);
    assert.equal(await other.run("table.campaign.combatLog.filter(e=>e.correctionOf).length"),1);
    console.log('PASS timed condition, same-socket stale snapshot and independent targets');
    console.log('PASS immediate GM and player edits after impact, delayed obsolete HP and condition edits rejected, simultaneous story kept');return;
  }
  if(process.argv.includes('--axe-critical')){
    await gm.run(`table.updateCampaign(c=>{
      const axe=c.compendium.items.find(i=>i.id==='item-machado-guerra');
      if(axe.critMultiplier!==2)throw Error('Unexpected starter axe critical');
      const [a,b]=c.characters;
      return {...c,characters:[{...a,inventory:[{id:'axe',itemId:axe.id,quantity:1,equipped:true}],customAttacks:[],
        customAbilities:[{id:'blood',name:'Pacto rubro',costMp:2,costResourceId:'hp',actionType:'Padrão',range:'Ranged',attackFormula:'1d20'}],
        activeConditionIds:['blessed'],abilityUsesRemaining:{pulse:0}},
        {...b,activeConditionIds:['cond-paralisado']},...c.characters.slice(2)],
        compendium:{...c.compendium,abilities:[...c.compendium.abilities,{id:'pulse',name:'Pulso',actionType:'Padrão',maxUsesPerRest:1,costMp:0}],
        conditions:[...c.compendium.conditions,{id:'blessed',name:'Vigília',grantedAbilityIds:['pulse'],modifiers:[]}],
        items:c.compendium.items}};
    })`);
    await until(()=>run("table.myCharacter?.inventory[0]?.id==='axe'"),'axe equipped');
    for(const c of [gm,player]){
      await until(()=>c.run("table.campaign.classicRulesRevision===2 && table.campaign.compendium.items.find(i=>i.id==='item-machado-guerra')?.critMultiplier===2"),'legacy axe upgraded');
    }

    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));void 0");
    const axe='.skill-command[data-skill-name="Machado de Guerra"]';
    await until(()=>run("!!document.querySelector("+JSON.stringify(axe)+")"),'axe available');
    assert.ok(await run("document.querySelector('.skill-command[data-skill-name=Pulso]').disabled"));
    const blood=await run("Array.from(document.querySelectorAll('.skill-command')).find(b=>b.textContent.includes('Pacto rubro')).textContent");
    assert.match(blood,/2 PV/);assert.match(blood,/À distância · 18 m/);assert.doesNotMatch(blood,/PM/);
    await run("document.querySelector("+JSON.stringify(axe)+").scrollIntoView({block:'nearest'})");
    await wait(450);
    await run("document.querySelector("+JSON.stringify(axe)+").dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))");
    await until(()=>run("document.querySelector('#hud-skill-hint')?.textContent.includes('2d12')"),'critical formula on hover');
    await shot('machado77');
    await click(axe);
    await until(()=>run("!!table.pendingAttackChoice"),'targeting');
    await run("Math.random=()=>0.6;table.startCombatDuel(table.pendingAttackChoice,table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1]);void 0");
    await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'axe duel');
    assert.match(await run("document.querySelector('.duel-critical-rule').innerText"),/Crítico se acertar.*×2/);
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='item-machado-guerra'?{...i,critRange:19,critMultiplier:3}:i)}}))");
    await until(()=>run("table.campaign.compendium.items.find(i=>i.id==='item-machado-guerra').critMultiplier===3"),'edited while ready');
    assert.equal(await run("table.activeDuel.critMultiplier"),2);
    await run('table.rollDuelAttack()');
    await until(()=>run("table.activeDuel?.phase==='attack-result'"),'critical');
    for(const c of [player,gm]){
      await until(()=>c.run("table.activeDuel?.isCrit && table.activeDuel.autoCritOnHit && table.activeDuel.critMultiplier===2"),'automatic critical');
    }
    await gm.run("table.dismissDuelReaction()");
    await until(()=>run("document.querySelector('.duel-tray')?.textContent.includes('2d12')"),'button shows double dice');
    await shot('critico77');
    await run('table.rollDuelDamage()');
    for(const c of [player,gm]){
      await until(()=>c.run("table.activeDuel?.phase==='damage-result'"),'critical damage');
      assert.deepEqual(await c.run("table.activeDuel.damageRolledDice.map(d=>d.sides)"),[12,12]);
      assert.match(await c.run("table.activeDuel.resolvedDamageFormula"),/^2d12/);
      assert.equal(await c.run("table.activeDuel.damageTotal"),await c.run("table.activeDuel.damageRolledDice.reduce((s,d)=>s+d.value,0)+Number(table.activeDuel.resolvedDamageFormula.slice(4))"));
    }
    await shot('dano77');
    assert.equal(await run("document.querySelector('.duel-receipt button').innerText.trim().toLowerCase()"),'aplicar dano');
    await click('.duel-receipt button');
    await until(()=>gm.run("!table.activeDuel"),'first duel closed');
    for(const c of [gm,player]){
      const roll=await c.run("table.campaign.combatLog.find(r=>r.duelRoll)?.duelRoll");
      assert.equal(roll.multiplier,2);
      assert.match(roll.critical,/paralisado/i);
      assert.deepEqual(roll.dice.map(d=>d.sides),[12,12]);
    }
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[...m.tokens,{...m.tokens[1],id:'t2',type:'monster',referenceId:'mon-esqueleto',name:'Esqueleto',x:2,y:3,hp:40,maxHp:40,activeConditionIds:[]}]}),combat:{...c.combat,combatants:c.combat.combatants.map(b=>({...b,actionAvailable:true,actionsRemaining:1}))}}))");
    await until(()=>run("!table.activeDuel && table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.some(t=>t.id==='t2') && table.campaign.combat.combatants[0].actionAvailable"),'new attack');
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));void 0");
    await click(axe);
    await until(()=>run("table.pendingAttackChoice?.critRange===19"),'critical range refreshed');
    await run("Math.random=()=>0.91;table.startCombatDuel(table.pendingAttackChoice,table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.find(t=>t.id==='t2'));void 0");
    await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'next attack ready');
    assert.match(await run("document.querySelector('.duel-critical-rule').innerText"),/19–20.*10%.*×3/);
    await run("table.rollDuelAttack()");
    for(const user of [gm,player]){
      await until(()=>user.run("table.activeDuel?.phase==='attack-result'"),'natural 19');
      assert.ok(await user.run("table.activeDuel.d20Natural===19 && table.activeDuel.isCrit && !table.activeDuel.autoCritOnHit && table.activeDuel.critMultiplier===3"));
    }
    assert.match(await run("document.querySelector('.attack-verdict').textContent"),/Acerto crítico.*19 natural.*×3/);
    await verdictShot('critico133');
    console.log('PASS in-flight 20/2 unchanged, following 19/3 reaches both clients');
    console.log('PASS hero resource, granted ability uses, axe vs paralysis, 2d12 plus one flat modifier on GM and player');return;
  }
  if(process.argv.includes('--scene-cast')){
    const data=fs.readFileSync('public/paperdoll/arcane.jpg').toString('base64');
    const url=await gm.run("(async()=>{const bytes=Uint8Array.from(atob('"+data+"'),c=>c.charCodeAt(0));const r=await fetch(table.serverUrl+'/api/upload-raw',{method:'POST',headers:{'X-Filename':'eco.jpg','Content-Type':'application/octet-stream'},body:bytes});return (await r.json()).url})()");
    assert.ok(url);
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},npcs:[...c.npcs,{...c.npcs[0],id:'secret',name:'Amélia',secretNotes:'Secreto',revealedToPlayers:false,hideNameFromPlayers:true,imageUrl:"+JSON.stringify(url)+"}]}))");
    const fill=async(c,selector,v)=>c.run("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,"+JSON.stringify(v)+");el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    async function find(client,query,title){
      await client.run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
      await until(()=>client.run("!!document.querySelector('.v-index input')"),'search');
      await fill(client,'.v-index input',query);
      const match="Array.from(document.querySelectorAll('.v-results button')).find(b=>b.innerText.includes("+JSON.stringify(title)+"))";
      await until(()=>client.run("!!"+match),query);
      await client.run(match+".click()");
    }
    await find(gm,'direcao de cena','Direção de cena');
    await until(()=>gm.run("!!document.querySelector('.scene-cast summary')"),'director');
    await fill(gm,'[aria-label="Título da cena"]','O juramento');
    await fill(gm,'[aria-label="Narração"]','Vocês ainda ouvem o sino? A última badalada foi há cem anos.');
    await gm.run("document.querySelector('.scene-cast summary').click()");
    await fill(gm,'[aria-label="Lugar da cena"]','Abadia de Âmbar');
    const secret=await gm.run("Array.from(document.querySelector('.scene-cast select').options).find(o=>o.textContent.includes('Amélia')).value");
    await fill(gm,'.scene-cast select',secret);
    await until(()=>gm.run("!!document.querySelector('.v-proof .v-gold:disabled')"),'alias required');
    assert.equal(await gm.run("document.querySelector('.scene-cast .v-media:nth-of-type(2) input').value"),'');
    await fill(gm,'[aria-label="Nome público"]','A Guardiã');
    for(let i=0;i<2;i++)await gm.run('document.querySelector(\'[aria-label="Retirar escolha"]\')?.click()');
    await until(()=>gm.run("!!document.querySelector('.v-proof .v-gold:enabled')"),'ready');
    await gm.run("document.querySelector('.v-proof .v-gold').click()");
    const visible="document.querySelector('.v-live .scene-speaker img')?.naturalWidth>0 && document.querySelector('.v-live .scene-speaker').innerText.includes('Guardiã')";
    await until(()=>run(visible),'public identity');
    await shot('palco74',750);
    const other=await open('player','witness');
    await until(()=>other.run(visible),'late arrival');
    for(const c of [player,other]){
      assert.doesNotMatch(await c.run("JSON.stringify([table.sceneView,table.campaign.sceneMemories])"),/Amélia|Secreto/);
      assert.equal(await c.run('table.sceneView.place'),'Abadia de Âmbar');
    }
    for(const [text,speaker,place] of [['O sino se cala.','O Peregrino','Abadia de Âmbar'],['O sino volta a tocar.','A Guardiã','Praça do Rei']]){
      const draft={art:'forja',title:'O retorno',text,speaker,place,options:[]};
      assert.equal(await gm.run("table.sceneCommand({kind:'advance',id:table.sceneView.id,draft:"+JSON.stringify(draft)+"})"),true);
      await until(()=>gm.run("table.sceneView.text==="+JSON.stringify(text)),'advanced');
    }
    await gm.run("table.sceneCommand({kind:'close',id:table.sceneView.id})");
    await until(()=>run("!table.sceneView"),'closed');
    await find(player,'guardia','O juramento');
    await until(()=>run("!!document.querySelector('.v-journey .scene-speaker')"),'diary');
    const tab=async label=>click('.leaf-tabs button[aria-label="'+label+'"]');
    await tab('Personagens');
    await until(()=>run("document.querySelectorAll('.leaf-gallery button').length===2"),'public cast');
    assert.doesNotMatch(await run("document.querySelector('.leaf-gallery').textContent"),/Amélia|Secreto/);
    assert.match(await run("document.querySelector('.leaf-gallery button').textContent"),/Guardiã.*2 cenas/);
    for(let i=0;i<4;i++){await w.webContents.capturePage();await wait(170)}
    const crop=await run("(()=>{const r=document.querySelector('.journey-volume').getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()");
    fs.writeFileSync('release/previews/index119.png',(await w.webContents.capturePage(crop)).toPNG());
    await click('.leaf-gallery button');
    await until(()=>run("document.querySelectorAll('.leaf-entry').length===2"),'two appearances');
    await click('.leaf-turn button:last-child');
    await until(()=>run("document.querySelector('.v-art p')?.textContent==='O sino volta a tocar.'"),'later appearance');
    await click('.leaf-turn button:first-child');
    assert.equal(await run("document.querySelector('.leaf-turn button:first-child').disabled"),true);
    await click('.leaf-parent');
    await tab('Lugares');
    await until(()=>run("document.querySelectorAll('.leaf-gallery button').length===2"),'places');
    await click('.leaf-gallery button');
    await until(()=>run("document.querySelectorAll('.leaf-entry').length===2"),'abbey');
    for(let i=0;i<8;i++){
      await w.webContents.capturePage();await wait(120);
      assert.ok(await run("(()=>{const page=document.querySelector('.journey-volume article');return page.scrollWidth<=page.clientWidth+1})()"),'no overflow during scene reveal');
    }
    fs.writeFileSync('release/previews/abbey119.png',(await w.webContents.capturePage(crop)).toPNG());
    const [priorW,priorH]=w.getContentSize();
    w.setContentSize(650,610);await wait(400);
    assert.equal(await run("Array.from(document.querySelectorAll('.journey-volume,.journey-volume aside,.journey-volume article,.leaf-tabs')).every(el=>el.scrollWidth<=el.clientWidth+1)"),true);
    w.setContentSize(priorW,priorH);await wait(350);
    await click('.leaf-entry:last-child');
    await click('.leaf-turn button:last-child');
    await click('.journey-path button:last-child');
    await until(()=>run("!document.querySelector('.leaf-parent')"),'leave filtered place');
    await click('.journey-back');
    await until(()=>run("document.querySelector('.leaf-parent')?.textContent.includes('Abadia')&&document.querySelectorAll('.leaf-entry').length===2"),'restore place');
    await click('.leaf-entry:last-child');
    await tab('Escolhas');
    await until(()=>run("!!document.querySelector('.leaf-reset')"),'choices empty');
    await click('.leaf-reset');
    await until(()=>run("document.querySelectorAll('.leaf-entry').length===3"),'reset archive');
    console.log('PASS public cast and place groups with repeated scenes');
    await fill(player,'.v-journey aside input','juramento');
    await click('.v-page-body .v-line button');
    await click('.v-journey aside .v-line button');
    await click('.journey-path button');
    const line="document.querySelector('.v-journey .v-art p').textContent";
    assert.equal(await run(line),'O sino se cala.');
    await click('.journey-path button:last-child');
    assert.equal(await run(line),'O sino volta a tocar.');
    await click('.journey-back');
    await click('.journey-back');
    assert.equal(await run("document.querySelector('.v-journey aside input').value"),'juramento');
    assert.equal(await run("document.querySelector('.v-journey aside .v-line button').ariaPressed"),'true');
    await click('.journey-related > div button');
    await run("const page=document.querySelector('.v-pages article');page.scrollTop=page.scrollHeight;void 0");
    await shot('diario75');
    await click('.journey-related li button');
    assert.equal(await run(line),'O sino volta a tocar.');
    await click('.journey-back');
    await click('.journey-related > div button:last-child');
    await click('.journey-related li button');
    assert.equal(await run(line),'O sino se cala.');
    const press=async selector=>{
      const button="document.querySelector("+JSON.stringify(selector)+")";
      await until(()=>gm.run("!!"+button+" && !"+button+".disabled"),selector);
      await gm.run(button+".click()");
      await wait(80);
    };
    await find(gm,'juramento','O juramento');
    await press('.v-recap-start');
    await fill(gm,'.v-recap textarea','A última promessa.');
    await fill(gm,'.v-recap footer select','/audio/sob-as-raizes.wav');
    await press('.recap-build');
    await press('[data-source="speaker"]');
    assert.equal(await gm.run("document.querySelectorAll('.recap-picker li').length"),2);
    assert.equal(await gm.run("document.querySelectorAll('.v-reel button').length"),2);
    await press('.recap-picker li:last-child button');
    assert.equal(await gm.run("document.querySelector('.v-recap .v-art p').textContent"),'O sino volta a tocar.');
    await press('.recap-picker li:first-child button');
    assert.equal(await gm.run("document.querySelector('.v-recap footer button').disabled"),true);
    assert.equal(await run("table.sceneView==null"),true);
    await gm.w.webContents.capturePage();await wait(400);
    fs.writeFileSync('release/previews/resumo76.png',(await gm.w.webContents.capturePage()).toPNG());
    await press('.recap-picker .v-gold');
    assert.equal(await gm.run("document.querySelectorAll('.v-reel button').length"),2);
    assert.equal(await gm.run("document.querySelector('.v-recap textarea').value"),'A última promessa.');
    assert.equal(await gm.run("document.querySelector('.v-recap footer select').value"),'/audio/sob-as-raizes.wav');
    await press('.v-recap header button:first-child');
    await press('.v-recap-start');
    await press('.recap-undo');
    assert.equal(await gm.run("document.querySelectorAll('.v-reel button').length"),3);
    await press('.recap-build');
    await press('[data-source="place"]');
    await press('.recap-picker .v-gold');
    await press('.v-recap header button:first-child');
    await press('.v-recap-start');
    assert.equal(await gm.run("document.querySelectorAll('.v-reel button').length"),2);
    await press('.v-recap footer button');
    await until(()=>other.run(visible),'recap');
    assert.deepEqual(await other.run("[table.sceneView.text,table.sceneView.recap.count,table.campaign.sceneMemories.length]"),['A última promessa.',2,3]);
    const closeScene=async()=>{
      await gm.run("table.sceneCommand({kind:'close',id:table.sceneView.id})");
      await until(()=>run("!table.sceneView"),'curtain');
    };
    await closeScene();
    await gm.run("table.sceneCommand({kind:'open',draft:{art:'abadia',title:'A travessia',text:'Quem cruza o rio?',options:['O cavaleiro','A guardiã']}})");
    for(const [i,client] of [player,other].entries()){
      await until(()=>client.run("table.sceneView?.title==='A travessia'"),'choice');
      await client.run("table.sceneCommand({kind:'vote',index:"+i+",id:table.sceneView.id})");
    }
    await until(()=>gm.run("table.sceneView?.participation===2"),'votes');
    await gm.run("table.sceneCommand({kind:'reveal',id:table.sceneView.id})");
    await until(()=>run("table.sceneView?.totals?.length===2"),'published');
    await closeScene();
    if(!await run("!!document.querySelector('.journey-volume')"))await find(player,'travessia','A travessia');
    await tab('Escolhas');
    await until(()=>run("document.querySelectorAll('.journey-volume .v-outcome i').length===2"),'vote archive');
    assert.deepEqual(await run("Array.from(document.querySelectorAll('.journey-volume .v-outcome i'),el=>el.style.width)"),['50%','50%']);
    assert.equal(await run("!!document.querySelector('.journey-volume .v-outcome[data-picked=true]')"),false);
    console.log('PASS two public votes, equal bars and no invented winner');
    console.log('PASS concealed NPC, public alias, portrait, late join, same-title navigation, bookmark restoration, related scenes and recap');return;
  }
  if(process.argv.includes('--altitude')){
    if(process.argv.includes('--compact')){
      for(const c of [gm,player])c.w.setContentSize(950,620);
      await wait(350);
    }
    await gm.run(`table.updateCampaign(prev=>{
      const c=structuredClone(prev),m=c.maps.find(m=>m.id===c.activeMapId);
      const t=m.tokens[0];t.x=6;t.y=4;t.elevationMeters=6;
      m.fogEnabled=false;m.darknessEnabled=false;m.elementalSurfaces={'6,4':'fire'};
      m.surfaceConfig={fireDamageFormula:'2d6'};
      c.characters[0].activeConditionIds=['cond-voando'];
      return c;
    })`);
    const height="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0].elevationMeters";
    await until(()=>run(height+"===6"),'elevation');
    const hit=async(c,sel)=>{const el="document.querySelector("+JSON.stringify(sel)+")";await until(()=>c.run('!!'+el),sel);await c.run(el+'.click()');await wait(120)};
    const type=async(c,s)=>{await c.run("(()=>{const e=document.querySelector('.altitude input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(s)+");e.dispatchEvent(new Event('input',{bubbles:true}))})()");await wait(120)};
    const apply='.altitude button[aria-label]';
    const shot=async name=>{
      await gm.run("document.querySelector('.altitude').scrollIntoView({block:'nearest'});void 0");
      for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(150)}
      const rect=await gm.run("(()=>{const r=document.querySelector('.token-elevation').getBoundingClientRect();return {x:Math.max(0,Math.floor(r.left)-10),y:Math.max(0,Math.floor(r.top)-8),width:Math.ceil(r.width)+20,height:Math.ceil(r.height)+18}})()");
      fs.writeFileSync('release/previews/'+(process.argv.includes('--compact')?'compact-':'')+name+'.png',(await gm.w.webContents.capturePage(rect)).toPNG());
      assert.ok(await gm.run("Array.from(document.querySelectorAll('.altitude button:enabled')).every(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})"));
    };
    for(const c of [gm,player]){
      for(let i=0;i<2;i++){
        await c.run("document.querySelector('.map-label').parentElement.dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}));void 0");await wait(180);
        if(await c.run("!!document.querySelector('.token-elevation')"))break;
      }
      await hit(c,'.token-elevation summary');
      assert.equal(await c.run("!!document.querySelector('.altitude-danger')"),c===gm);
      assert.ok(await c.run("document.querySelector('.altitude p').textContent.includes('2d6')"));
    }
    for(const bad of ['','-1','10,55','120.1','2e2']){
      await type(gm,bad);
      assert.ok(await gm.run("document.querySelector('.altitude button[aria-label]').disabled"));
    }
    await type(gm,'7,5');
    assert.equal(await run(height),6);
    await shot('altitude149');
    await hit(gm,apply);
    await until(()=>run(height+'===7.5'),'exact');
    await hit(gm,'.altitude-danger');
    assert.equal(await gm.run("document.querySelector('.altitude-fall small').textContent.includes('2d6')"),true);
    await shot('fall149');
    await hit(gm,'.altitude-fall button');
    assert.equal(await run(height),7.5);
    await type(player,'9.5');
    await run("document.querySelector('.altitude input').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));void 0");
    await until(()=>gm.run(height+'===9.5'),'player elevation');
    await hit(player,'.altitude-controls button:first-child');
    await until(()=>gm.run(height+'===8'),'down');
    await hit(player,'.altitude-controls button:last-child');
    await until(()=>gm.run(height+'===9.5'),'up');
    if(process.argv.includes('--compact')){
      const before=await run('table.campaign.characters[0].hp');
      await hit(player,'.altitude-actions button');
      await until(()=>gm.run(height+'===0'),'soft landing');
      assert.equal(await gm.run('table.campaign.characters[0].hp'),before);
      assert.equal(await run("table.campaign.characters[0].activeConditionIds.includes('cond-caido')"),false);
      console.log('PASS soft landing and compact menu');return;
    }
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,activeConditionIds:[]})}))");
    await until(()=>run("document.querySelector('.altitude-controls button:last-child')?.disabled||"+height+"===0"),'no flight');
    assert.equal(await run("table.campaign.combat.currentTurnIndex"),0);
    console.log('PASS decimal altitude, invalid values, GM confirmation, player, terrain');return;
  }
  if(process.argv.includes('--touchdown')){
    const ground=process.argv.includes('--acid')?'acid':process.argv.includes('--safe')?'water':'fire';
    const airborne=process.argv.includes('--aloft');
    await gm.run("window.ground="+JSON.stringify(ground)+";window.aloft="+airborne+";void 0");
    await gm.run(`table.updateCampaign(prev=>{
      const c=structuredClone(prev),m=c.maps.find(m=>m.id===c.activeMapId);
      const f='cond-voando',h=c.characters[1],t=m.tokens[1],cb=c.combat.combatants[1];
      h.activeConditionIds=[f];h.tempHp=0;h.damageResistances=[];h.damageImmunities=[];h.damageVulnerabilities=[];
      if(!c.compendium.conditions.some(d=>d.id===f))c.compendium.conditions.push({id:f,name:'Voando',icon:'',description:'',modifiers:[]});
      t.elevationMeters=6;t.activeConditionIds=[f];t.x=6;t.y=6;
      m.fogEnabled=false;m.darknessEnabled=false;
      m.elementalSurfaces={'6,6':window.ground};m.surfaceConfig={fireDamageFormula:'3',acidDamageFormula:'2'};
      cb.effects=[{id:'wing',label:'Voando',conditionId:f,remainingRounds:window.aloft?2:1}];
      return c;
    })`);
    const map="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId)";
    await until(()=>run(map+".tokens[1].elevationMeters===6&&!!document.querySelector('.flight-mark')"),'flight');
    const hp='table.campaign.characters[1].hp',before=await run(hp);
    if(!airborne){
      await gm.run("document.querySelector('.turn-preview-anchor button').dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))");
      await until(()=>gm.run("document.querySelector('.turn-preview')?.textContent.includes('Sem dano de queda')"),'landing preview');
      assert.equal(await gm.run("!!document.querySelector('.turn-preview [data-kind=damage]')"),ground!=='water');
      if(ground==='fire'){
        for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(130)}
        const clip=await gm.run("(()=>{const r=document.querySelector('.turn-preview').getBoundingClientRect();return {x:Math.floor(r.left)-6,y:Math.floor(r.top)-50,width:Math.ceil(r.width)+12,height:Math.ceil(r.height)+60}})()");
        fs.writeFileSync('release/previews/touchdown148.png',(await gm.w.webContents.capturePage(clip)).toPNG());
        for(let i=0;i<5;i++){await w.webContents.capturePage();await wait(140)}
        const body=await run("(()=>{const r=document.querySelector('.flight-mark').parentElement.getBoundingClientRect();return {x:Math.floor(r.left)-65,y:Math.floor(r.top)-53,width:Math.ceil(r.width)+130,height:Math.ceil(r.height)+105}})()");
        fs.writeFileSync('release/previews/flight148.png',(await w.webContents.capturePage(body)).toPNG());
      }
    }
    if(process.argv.includes('--master'))await gm.run("document.querySelector('.turn-preview-anchor button').click()");
    else await click('[aria-keyshortcuts=Space]');
    await until(()=>run("table.campaign.combat.currentTurnIndex===1"),'advance');
    if(!airborne)await until(()=>run("!!document.querySelector('.flight-mark[data-state=land]')"),'landing ripple');
    if(!airborne){
      const keyframes=await run("document.querySelector('.flight-mark[data-state=land]')?.getAnimations({subtree:true}).map(a=>a.animationName)");
      if(!process.argv.includes('--still')){
        console.log(keyframes,await run("(()=>{const e=document.querySelector('.flight-mark[data-state=land]');return [matchMedia('(prefers-reduced-motion: reduce)').matches,getComputedStyle(e).animation,getComputedStyle(e.querySelector('ellipse')).animation]})()"));
        assert.ok(keyframes.includes('flight-ripple'));
        assert.ok(keyframes.includes('flight-settle'));
      }else assert.deepEqual(keyframes,[]);
      if(ground==='water'){
        await w.webContents.capturePage();await wait(210);
        const rect=await run("(()=>{const r=document.querySelector('.flight-mark').parentElement.getBoundingClientRect();return {x:Math.floor(r.left)-65,y:Math.floor(r.top)-53,width:Math.ceil(r.width)+130,height:Math.ceil(r.height)+105}})()");
        fs.writeFileSync('release/previews/land148.png',(await w.webContents.capturePage(rect)).toPNG());
      }
    }
    await wait(1200);
    if(!airborne)assert.equal(await run("!!document.querySelector('.flight-mark[data-state=land]')"),false);
    const damage=airborne||ground==='water'?0:ground==='acid'?2:3;
    for(const c of [gm,player]){
      const logs=await c.run("table.campaign.combatLog.filter(e=>e.category==='damage').map(e=>e.summary)");
      assert.equal(await c.run(map+".tokens[1].elevationMeters"),airborne?6:0);
      assert.deepEqual(await c.run('table.campaign.characters[1].activeConditionIds'),airborne?['cond-voando']:[]);
      assert.equal(await c.run(hp),before-damage,JSON.stringify(logs));
      assert.equal(logs.length,damage?1:0);
      if(damage)assert.ok(logs[0].includes('iniciou o turno sobre'));
    }
    console.log('PASS touchdown',ground,airborne?'still flying':'landed',damage);return;
  }
  if(process.argv.includes('--ticks')){
    await gm.run(`table.updateCampaign(c=>{
      const hurt='cond-envenenado',heal='cond-inspirado';
      return {...c,characters:c.characters.map((h,i)=>i===0?{...h,activeConditionIds:[hurt],tempHp:2,damageResistances:['Gelo']}:
        i===1?{...h,hp:h.hp-2,activeConditionIds:[heal]}:h),compendium:{...c.compendium,conditions:c.compendium.conditions.map(d=>
          d.id===hurt?{...d,tickEffect:{mode:'damage',trigger:'end',formula:'10',damageType:'Gelo'}}:
          d.id===heal?{...d,tickEffect:{mode:'heal',trigger:'start',formula:'8'}}:d)}};
    })`);
    await until(()=>run("table.myCharacter.tempHp===2"),'prepared');
    const hp='table.campaign.characters.slice(0,2).map(h=>h.hp)';
    const before=await run(hp);
    const ticks="table.campaign.combatLog.filter(e=>['damage','heal'].includes(e.category))";
    if(process.argv.includes('--preview')){
      for(const c of [gm,player]){
        await c.run("document.querySelector('.turn-preview-anchor button').dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))");
        await until(()=>c.run("!!document.querySelector('.turn-preview')"),'preview');
        const text=await c.run("document.querySelector('.turn-preview').textContent");
        assert.ok(text.includes('Dano 10 · Gelo'),text);
        assert.equal(text.includes('Cura 8'),c===gm);
        assert.equal(await c.run(ticks+'.length'),0);
        assert.deepEqual(await c.run(hp),before);
        for(let i=0;i<4;i++){await c.w.webContents.capturePage();await wait(170)}
        if(c===gm){
          const rect=await c.run("(()=>{const r=document.querySelector('.turn-preview').getBoundingClientRect();return {x:Math.floor(r.left)-8,y:Math.max(0,Math.floor(r.top)-55),width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+66}})()");
          fs.writeFileSync('release/previews/turn147.png',(await c.w.webContents.capturePage(rect)).toPNG());
        }
        await c.run("document.querySelector('.turn-preview-anchor button').dispatchEvent(new MouseEvent('mouseout',{bubbles:true}))");
      }
      console.log('PASS turn preview without roll, hidden next, owner and GM');
    }
    if(process.argv.includes('--race')){
      await Promise.all([gm,player].map(c=>c.run("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',cancelable:true}));void 0")));
    }else await click('[aria-keyshortcuts=Space]');
    await wait(850);
    for(const c of [gm,player]){
      const rows=await c.run(ticks);
      assert.equal(rows.length,2,JSON.stringify(rows.map(r=>r.turnEffect)));
      assert.deepEqual(await c.run("Array.from(document.querySelectorAll('.v-impact-source'),n=>n.textContent).sort()"),['Envenenado','Inspirado']);
      assert.deepEqual(rows.map(e=>e.turnEffect?.phase),['end','start']);
      assert.deepEqual(await c.run(hp),[before[0]-3,before[1]+2]);
      assert.equal(await c.run('table.campaign.characters[0].tempHp'),0);
      assert.match(rows[0].summary,/3 PV.*2 absorvidos/);
      assert.match(rows[1].summary,/\+2 PV/);
      assert.match(rows[1].detail,/6 de cura excedente/);
      await c.run("document.querySelector('div.v-chronicle-toggle button').click()");
      await until(()=>c.run("document.querySelectorAll('.chronicle-tick').length===2"),'two clock rows');
      await c.run("document.querySelectorAll('.chronicle-tick~details').forEach(el=>el.open=true);void 0");
    }
    await gm.w.webContents.capturePage();await wait(350);
    fs.writeFileSync('release/previews/efeitos73.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("table.runGmCommand({kind:'correct',entryId:"+ticks+"[0].id,revision:0,amount:6})");
    for(const c of [gm,player]){
      await until(()=>c.run("table.campaign.characters[0].hp==="+(before[0]-1)),'corrected with resistance');
      assert.equal(await c.run(ticks+".filter(e=>e.correctionOf&&e.turnEffect?.phase==='end').length"),1);
      assert.equal(await c.run("table.campaign.characters[0].tempHp"),0);
    }
    if(process.argv.includes('--race')){
      const index='table.campaign.combat.currentTurnIndex';
      const changed=await gm.run(hp);
      await gm.run("document.querySelector('button[title=\"Turno Anterior\"]').click()");
      await until(()=>run(index+'===0'),'previous turn');
      await gm.run("document.querySelector('button[title*=Espaço]').click()");
      await until(()=>run(index+'===1'),'revisited turn');
      await wait(650);
      for(const c of [gm,player]){
        assert.deepEqual(await c.run(hp),changed);
        assert.equal(await c.run(ticks+".filter(e=>!e.correctionOf).length"),2);
      }
    }
    console.log('PASS one receipt per condition, resistance, ward, capped heal and correction on both clients');return;
  }
  if(process.argv.includes('--end-saves')){
    await gm.run(`table.updateCampaign(c=>{
      const ids=['cond-envenenado','cond-cego','cond-caido'];
      return {...c,characters:c.characters.map((h,i)=>i?h:{...h,inspirationPoints:1,activeConditionIds:ids}),
        compendium:{...c.compendium,conditions:c.compendium.conditions.map(d=>!ids.includes(d.id)?d:
          {...d,endOfTurnSave:{skillId:['fortitude','reflexos','vontade'][ids.indexOf(d.id)],dc:12+ids.indexOf(d.id)}})}};
    })`);
    await until(()=>run("table.myCharacter.activeConditionIds.includes('cond-cego')"),'blind');
    await click('[aria-keyshortcuts=Space]');
    const step=async i=>{
      for(const client of [gm,player]){
        await until(()=>client.run("table.activeSavePrompt?.conditionSeries?.index==="+i),'check '+i);
        assert.equal(await client.run("table.activeSavePrompt.dc"),12+i);
        assert.equal(await client.run("document.querySelectorAll('.condition-series li').length"),3);
      }
    };
    await step(0);
    await run("table.rollSavePromptTarget('t0')");
    await until(()=>run('!!table.pendingManualRoll'),'first test');
    await run("Math.random=()=>.99;table.executeManualRoll('normal');void 0");
    await step(1);
    await until(()=>gm.run("!table.campaign.characters[0].activeConditionIds.includes('cond-envenenado')"),'poison removed');
    await until(()=>run("document.querySelector('.condition-series li')?.dataset.verdict==='ended'"),'last verdict');
    await until(()=>run("!table.myCharacter.activeConditionIds.includes('cond-envenenado')"),'player sees removal');
    await wait(420);
    await shot('resistencias72',500);
    await gm.run("Math.random=()=>.01;table.rollAllPendingSaveTargets();void 0");
    await until(()=>run("document.querySelector('.condition-series [aria-current]')?.dataset.verdict==='choice'"),'inspiration');
    await run("table.acceptFailedSaveTarget('t0');void 0");
    await step(2);
    assert.equal(await run("document.querySelectorAll('.condition-series [data-verdict=kept]').length"),1);
    const current=await gm.run('table.activeSavePrompt.id');
    w.destroy();
    const back=await open('player');
    await until(()=>back.run("table.activeSavePrompt?.id==="+JSON.stringify(current)),'reconnected to third save');
    assert.equal(await back.run("document.querySelectorAll('.condition-series [data-verdict=kept]').length"),1);
    await gm.run("Math.random=()=>.99;table.rollAllPendingSaveTargets();void 0");
    for(const client of [back,gm]){
      await until(()=>client.run("table.activeSavePrompt?.targets[0].status==='passed'&&!table.campaign.characters[0].activeConditionIds.includes('cond-caido')"),'final verdict');
      assert.deepEqual(await client.run('table.campaign.characters[0].activeConditionIds'),['cond-cego']);
      assert.equal(await client.run("table.campaign.combatLog.filter(e=>e.id.startsWith('save-log-end-save-')).length"),3);
    }
    await gm.run("table.dismissSavePrompt();void 0");
    await until(()=>back.run('!table.activeSavePrompt'),'closed');
    await gm.run("table.startTacticalSavePrompt({kind:'condition-save',title:'Dispensar',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:12,removeConditionOnPassId:'cond-cego',tokens:[table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[0]]});void 0");
    await until(()=>back.run("table.activeSavePrompt?.title==='Dispensar'"),'optional save');
    await gm.run("table.dismissSavePrompt();void 0");
    await until(()=>back.run("table.campaign.combatLog.some(e=>e.conditionVerdict==='skipped')"),'skipped verdict');
    assert.deepEqual(await back.run('table.myCharacter.activeConditionIds'),['cond-cego']);
    console.log('PASS skipped save, 3 end saves, individual DCs, inspiration, reconnect, 3 log entries, correct remaining condition');return;
  }
  if(process.argv.includes('--effect-clock')){
    await gm.run(`table.updateCampaign(c=>{
      const blessing='cond-abencoado',poison='cond-envenenado';
      const timer=(id,conditionId,remainingRounds)=>({id,label:conditionId,conditionId,remainingRounds});
      const [a,b]=c.combat.combatants;
      const secret={...b,type:'monster',referenceId:'mon-esqueleto',name:'Sentinela oculta',tokenId:'secret',id:'private',isHidden:true,effects:[timer('secret',blessing,1)]};
      return {...c,characters:c.characters.map((h,i)=>i>1?h:{...h,activeConditionIds:i?[blessing]:[poison,'cond-inspirado']}),
        compendium:{...c.compendium,conditions:c.compendium.conditions.map(d=>d.id===poison?{...d,tickEffect:{trigger:'end',mode:'damage',formula:'1d4'},endOfTurnSave:{skillId:c.compendium.skills[0].id,dc:14}}:d)},
        maps:c.maps.map(m=>({...m,tokens:[...m.tokens,{...m.tokens[1],...secret,id:'secret',activeConditionIds:[blessing]}]})),
        combat:{...c.combat,combatants:[{...a,effects:[timer('a',poison,3)]},{...b,effects:[timer('b',blessing,1)]},secret]}};
    })`);
    if(process.argv.includes('--consult')){
      const press=async(c,sel)=>{const el='document.querySelector('+JSON.stringify(sel)+')';await until(()=>c.run('!!'+el),sel);await c.run(el+'.click()');await wait(140)};
      const active='[data-card-token=t0] .effect-strip';
      for(const c of [gm,player]){
        if(c===gm){
          for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(140)}
          fs.writeFileSync('release/previews/strip146.png',(await gm.w.webContents.capturePage({x:0,y:0,width:950,height:225})).toPNG());
        }
        await press(c,active);
        assert.equal(await c.run("document.querySelectorAll('.effect-clock[open] li').length"),2);
        assert.equal(await c.run("document.querySelectorAll('.effect-clock .clock-end').length"),c===gm?2:0);
        assert.equal(await c.run("table.campaign.characters[0].activeConditionIds.length"),2);
        await press(c,'.clock-target');
        await press(c,'.clock-tools button');
        assert.equal(await c.run("document.querySelectorAll('.effect-clock[open] li').length"),c===gm?2:1);
        await press(c,'.clock-tools button');
        await c.run("(()=>{const el=document.querySelector('.clock-tools input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'envenenado');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
        await wait(150);
        assert.equal(await c.run("document.querySelectorAll('.effect-clock[open] li').length"),1);
        await press(c,'.effect-clock header button');
        await c.w.webContents.capturePage();
        await until(()=>c.run("!document.querySelector('.effect-clock section')"),'after close');
        await press(c,active);
        await c.w.webContents.capturePage();
      }
      await press(gm,'.effect-clock .clock-end');
      await press(gm,'.clock-confirm button');
      assert.equal(await gm.run("table.campaign.characters[0].activeConditionIds.length"),2);
      await press(gm,'.effect-clock .clock-end');
      for(let i=0;i<5;i++){await gm.w.webContents.capturePage();await wait(150)}
      const rect=await gm.run("(()=>{const r=document.querySelector('.effect-clock').getBoundingClientRect();return {x:Math.floor(r.left)-10,y:Math.floor(r.top)-10,width:Math.ceil(r.width)+20,height:Math.ceil(r.height)+20}})()");
      fs.writeFileSync('release/previews/clock146.png',(await gm.w.webContents.capturePage(rect)).toPNG());
      await press(gm,'.clock-confirm .clock-end');
      await until(()=>run("!table.campaign.characters[0].activeConditionIds.includes('cond-envenenado')"),'removed');
      assert.deepEqual(await run("table.campaign.characters[0].activeConditionIds"),['cond-inspirado']);
      assert.equal(await run("table.campaign.combat.combatants[0].effects.length"),0);
      assert.equal(await run("document.querySelectorAll('.effect-clock li').length"),1);
      console.log('PASS consult, filters, privacy, cancel and confirmed end');return;
    }
    for(const c of [gm,player]){
      await until(()=>c.run("!!document.querySelector('.clock-trigger b')"),'count');
      await c.run("document.querySelector('.clock-trigger').click()");
      await until(()=>c.run("!!document.querySelector('.effect-clock[open] li')"),'list');
      assert.equal(await c.run("document.querySelector('.clock-trigger b').textContent"),c===gm?'2':'1');
      assert.equal(await c.run("document.querySelector('.effect-clock').textContent.includes('Sentinela oculta')"),c===gm);
    }
    assert.equal(await run("document.querySelectorAll('.effect-clock form').length"),0);
    assert.match(await run("document.querySelector('.effect-clock').textContent"),/1d4.*CD 14/);
    await shot('relogio71');
    await gm.w.webContents.capturePage();await wait(320);
    const cap=await gm.w.webContents.capturePage();fs.writeFileSync('release/previews/relogio-mestre71.png',cap.toPNG());
    await click('.clock-info button');
    assert.equal(await run("document.querySelectorAll('.effect-clock li').length"),2);
    await click('.clock-info button');
    const act=async sel=>{await gm.run("document.querySelector("+JSON.stringify(sel)+").click()");await wait(90)};
    const row='.effect-clock [data-clock-id=cb1] ';
    await act(row+'[title^="Mais"]');
    assert.equal(await run("table.campaign.combat.combatants[1].effects[0].remainingRounds"),1);
    await act(row+'[type=submit]');
    await until(()=>run("document.querySelector('[data-clock-id=cb1] b')?.textContent==='2 rodadas'"),'extended');
    await act(row+'[title^="Retirar"]');
    await until(()=>run("document.querySelector('[data-clock-id=cb1] b')?.textContent==='Sem contagem'"),'unlimited');
    assert.ok(await run("table.campaign.characters[1].activeConditionIds.includes('cond-abencoado')"));
    await act(row+'[type=submit]');
    await until(()=>run("document.querySelector('.clock-trigger b')?.textContent==='1'"),'renewed');
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',cancelable:true}));void 0");
    assert.equal(await run("table.campaign.combat.currentTurnIndex"),0);
    await click('.effect-clock header button');
    await act('.effect-clock header button');
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,conditions:c.compendium.conditions.map(d=>({...d,tickEffect:undefined,endOfTurnSave:undefined}))}}))");
    await until(()=>run("!table.campaign.compendium.conditions.find(d=>d.id==='cond-envenenado').tickEffect"),'quiet turn');
    await act('button[title^="Próximo Turno"]');
    await until(()=>run("!table.campaign.characters[1].activeConditionIds.includes('cond-abencoado')"),'natural expiry');
    await act('button[title^="Próximo Turno"]');
    await until(()=>gm.run("table.campaign.combat.currentTurnIndex===2&&table.campaign.combat.combatants[2].effects.length===0"),'private expiry');
    await wait(400);
    assert.ok(!await run("JSON.stringify(table.campaign.rollLog).includes('Sentinela oculta')"));
    console.log('PASS natural and private expiry, hidden timer, owner filter, save and tick, draft, extend, untimed, restart and space guard');return;
  }
  if(process.argv.includes('--cast-focus')){
    await gm.run(`table.updateCampaign(c=>{
      const [a,b]=c.characters;
      const effect={abilityKey:'bênção',conditionId:'cond-abencoado',targetCharacterIds:[b.id],
        targetTokenIds:['t1'],targetNames:[b.name],isConcentration:true,abilityName:'Bênção'};
      return {...c,characters:c.characters.map((h,i)=>i===0?{...h,concentratingSpell:'Bênção',activeTrackedEffects:[effect]}:i===1?{...h,activeConditionIds:['cond-abencoado']}:h),
        compendium:{...c.compendium,abilities:[...c.compendium.abilities,{id:'storm',name:'Véu Lunar',actionType:'Padrão',requiresConcentration:true,costMp:2}]}};
    })`);
    await until(()=>run("table.myCharacter.concentratingSpell==='Bênção'"),'blessing');
    const choice="{actionTitle:'Véu Lunar',attackerName:table.myCharacter.name,attackerTokenId:'t0',attackerCharacterId:table.myCharacter.id,attackerColor:'#ffffff',range:'18m',damageFormula:'4',damageType:'Fogo',costMp:2,actionCost:'Padrão',diceSkin:'gold'}";
    const area="table.castAoEAbility({..."+choice+",aoeShape:'sphere',aoeSizeMeters:1},5.5,2.5,0)";
    const single="table.startCombatDuel("+choice+",table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1])";
    const self="table.rollCharacterAction({characterId:table.myCharacter.id,title:'Véu Lunar',range:'Pessoal',costMp:2,actionCost:'Padrão'})";
    const review='.focus-review[open]';
    const check="table.campaign.characters[0].mp===6&&table.campaign.characters[0].concentratingSpell==='Bênção'&&table.campaign.combat.combatants[0].actionAvailable&&table.campaign.characters[1].activeConditionIds.includes('cond-abencoado')";
    for(const cast of [self,area,single]){
      await run(cast+';void 0');
      await until(()=>run("!!document.querySelector('.focus-review[open] li')"),cast);
      assert.match(await run("document.querySelector('.cast-cost').textContent"),/Ação.*6 → 4/);
      if(cast===area)await shot('troca70');
      await click(review+' footer button');
      for(const c of [player,gm])assert.ok(await c.run(check));
    }
    await run(single+';void 0');
    await until(()=>run("!!document.querySelector('.focus-review[open]')"),'target');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,x:t.x+1}:t)}))}))");
    await until(()=>run("document.querySelector('.focus-review[open] footer button:last-child')?.disabled"),'stale aim');
    await click(review+' footer button');
    await run(area+';void 0');
    await until(()=>run("!!document.querySelector('.focus-review[open]')"),'area review');
    const move=(x)=>gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,x:"+x+"}:t)}))}))");
    await move(9);
    await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1].x===9"),'outside');
    assert.equal(await run("document.querySelector('.focus-review footer button:last-child').disabled"),false);
    await move(5);
    await until(()=>run("document.querySelector('.focus-review[open] footer button:last-child')?.disabled"),'entered circle');
    await click(review+' footer button');
    await move(9);
    await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1].x===9"),'outside again');
    await run(area+';void 0');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,round:2}}))");
    await until(()=>run("document.querySelector('.focus-review[open] footer button:last-child')?.disabled"),'changed turn');
    await click(review+' footer button');
    assert.ok(await run(check));
    await run(area+';void 0');
    await click(review+' footer button:last-child');
    for(const c of [player,gm]){
      await until(()=>c.run("table.counterspellPrompt?.spellName==='Véu Lunar'&&table.campaign.characters[0].mp===4"),'paid area awaiting reaction');
      assert.ok(await c.run("table.campaign.characters[0].concentratingSpell==='Bênção'&&table.campaign.characters[1].activeConditionIds.includes('cond-abencoado')"));
    }
    await gm.run("table.dismissCounterspellPrompt()");
    for(const c of [player,gm]){
      await until(()=>c.run("table.campaign.characters[0].concentratingSpell==='Véu Lunar'"),'focus switched after pass');
      assert.equal(await c.run("table.campaign.characters[0].mp"),4);
      assert.ok(await c.run("table.campaign.characters[0].concentratingSpell==='Véu Lunar'&&!table.campaign.combat.combatants[0].actionAvailable&&!table.campaign.characters[1].activeConditionIds.includes('cond-abencoado')"));
    }
    console.log('PASS cancel self, area, single, moved target; confirmed area spends once and clears blessing');return;
  }
  if(process.argv.includes('--focus-review')){
    await gm.run(`table.updateCampaign(c=>{
      const [a,b]=c.characters;
      const effect={abilityKey:'bênção',conditionId:'cond-abencoado',targetCharacterIds:[a.id,b.id],
        targetTokenIds:['t0','t1'],targetNames:[a.name,b.name],isConcentration:true,abilityName:'Bênção'};
      return {...c,characters:c.characters.map((h,i)=>i>1?h:{...h,
        concentratingSpell:'Bênção',activeConditionIds:['cond-abencoado'],
        activeTrackedEffects:[i?{...effect,targetCharacterIds:[b.id],targetTokenIds:['t1'],targetNames:[b.name]}:effect]})};
    })`);
    await until(()=>gm.run("document.querySelector('select.focus-trigger')?.value==='Bênção'"),'master sheet focus');
    const swap="(()=>{const s=document.querySelector('select.focus-trigger');s.value='Luar';s.dispatchEvent(new Event('change',{bubbles:true}))})()";
    await gm.run(swap);
    await until(()=>gm.run("document.querySelector('.focus-review[open]')?.textContent.includes('Luar')"),'preview swap');
    await gm.run("document.querySelector('.focus-review footer button').click()");
    assert.equal(await gm.run("table.campaign.characters[0].concentratingSpell"),'Bênção');
    await click('button.focus-trigger');
    const review='.focus-review[open]';
    await until(()=>run("document.querySelectorAll('.focus-review[open] li').length===2"),'review both');
    assert.equal(await run("document.querySelectorAll('.focus-review li[data-kept=true]').length"),1);
    await shot('concentracao69');
    await click(review+' footer button');
    assert.equal(await run("table.myCharacter.concentratingSpell"),'Bênção');
    await click('button.focus-trigger');
    await click(review+' footer button:last-child');
    for(const c of [player,gm]){
      await until(()=>c.run("!table.campaign.characters[0].concentratingSpell"),'dismissed');
      assert.ok(await c.run("!table.campaign.characters[0].activeConditionIds.includes('cond-abencoado')&&table.campaign.characters[1].activeConditionIds.includes('cond-abencoado')"));
    }
    await gm.run("table.setCharacterConcentration(table.campaign.characters[0].id,'Voo')");
    await click('button.focus-trigger');
    await gm.run("table.applyDamage('t0',2,false,undefined,'Fogo');void 0");
    await until(()=>run("document.querySelector('.focus-review[open] button:last-child')?.disabled"),'block pending');
    await click(review+' footer button');
    assert.equal(await run("table.myCharacter.concentratingSpell"),'Voo');
    await gm.run(swap);
    await until(()=>gm.run("document.querySelector('.focus-review[open] button:last-child')?.disabled"),'GM cannot skip the save');
    console.log('PASS GM and player live review, cancel, shared blessing and pending save');return;
  }
  if(process.argv.includes('--chain')){
    const map="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId)";
    await gm.run(`table.updateCampaign(c=>{
      const elementalSurfaces={'7,6':'water','8,6':'water','9,6':'water','10,6':'water','11,6':'water','12,6':'water','13,6':'water','13,5':'water','14,5':'water','6,7':'water','11,7':'water'};
      return {...c,settings:{...c.settings,gridSquareMeters:1},characters:c.characters.map(h=>({...h,customAbilities:[]})),
        maps:c.maps.map(m=>({...m,gridWidth:20,gridHeight:14,fogEnabled:false,darknessEnabled:false,elementalSurfaces,
          tokens:[{...m.tokens[0],x:7,y:6},{...m.tokens[1],x:12,y:6,size:2},
            {...m.tokens[1],id:'cloud',type:'monster',referenceId:'mon-esqueleto',x:10,y:6,elevationMeters:2,name:'Alado'},
            {...m.tokens[1],id:'shy',type:'monster',referenceId:'mon-esqueleto',x:14,y:5,isHidden:true,name:'Segredo'}]}))}
    })`);
    await until(()=>run(map+".tokens.some(t=>t.id==='cloud')"),'water');
    const prepare=async args=>{
      await run("table.setPendingAttackChoice({actionTitle:'Pulso da Tempestade',attackerTokenId:'t0',attackerCharacterId:table.myCharacter.id,attackerName:table.myCharacter.name,attackerColor:'#fff',damageType:'Elétrico',range:'12m',damageFormula:'1',costMp:0,diceSkin:'gold',aoeShape:'sphere',aoeSizeMeters:2,aoeTargetFilter:'exclude-allies',..."+JSON.stringify(args)+"});void 0");
      await wait(140);
    };
    const point=async(type='mousemove')=>{
      await run(`(()=>{const g=document.querySelector('[data-route-grid]'),r=g.getBoundingClientRect();g.dispatchEvent(new MouseEvent('${type}',{bubbles:true,button:0,clientX:r.left+9.5*r.width/20,clientY:r.top+5.5*r.height/14}))})()`);
      await wait(140);
    };
    const text=()=>run("document.querySelector('.targeting-guide').innerText");
    const ids=()=>run("Array.from(document.querySelectorAll('[data-reaction-target]'),el=>el.dataset.voiceAnchor)");
    await prepare({aoeShape:null,attackFormula:'1d20+8'});
    await run("document.querySelector('[data-voice-anchor=t1]').dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));void 0");
    await until(()=>run("!!document.querySelector('.reaction-hint')"),'single-target chain');
    assert.deepEqual(await ids(),['t0','t1']);
    await prepare({range:'1m'});await point();assert.deepEqual(await ids(),[]);
    await prepare({damageType:'Cura'});await point();assert.deepEqual(await ids(),[]);
    await prepare({damageType:'Frio'});await point();assert.match(await text(),/Congelamento/);
    await prepare({createsSurface:'fire'});await point();assert.deepEqual(await ids(),[]);
    await prepare({});await point();
    console.log(await text());
    assert.match(await text(),/Fogo amigo · Você/);
    assert.doesNotMatch(await text(),/Segredo/);
    assert.deepEqual(await ids(),['t0','t1']);
    assert.equal(await run("document.querySelector('[data-reaction-cells]').dataset.reactionCells"),'10');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,fogEnabled:true,revealedCells:Object.keys(m.elementalSurfaces).filter(k=>k!=='10,6')}))}))");
    await until(()=>run(map+".fogEnabled"),'hidden bridge');
    await point();
    assert.equal(await run("document.querySelector('[data-reaction-cells]').dataset.reactionCells"),'3');
    assert.deepEqual(await ids(),['t0']);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,fogEnabled:false}))}))");
    await until(()=>run("!"+map+".fogEnabled"),'bridge visible again');
    await point();
    assert.deepEqual(await ids(),['t0','t1']);
    await shot('corrente67');
    for(const c of [gm,player]) await c.run(`
      window.waves=[];window.drawn=[];
      window.addEventListener('chronicles:scene-effect',e=>{
        if(e.detail.kind==='surface')waves.push([e.detail.id,e.detail.element,e.detail.cells.length]);
      });
      new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{
        const wave=n.matches?.('[data-wave]')?n:n.querySelector?.('[data-wave]');
        if(wave)drawn.push(wave.dataset.wave);
      }))).observe(document.body,{childList:true,subtree:true});void 0`);
    const before=await run("table.campaign.characters.map(c=>c.hp)");
    await point('mousedown');
    for(const c of [player,gm]){
      await until(()=>c.run("table.campaign.combatLog.some(e=>e.id.startsWith('clog-combo-'))"),'reaction log');
      await until(()=>c.run("table.campaign.characters[0].hp<"+before[0]),'grounded damage');
      await wait(440);
      const rows=await c.run("(()=>{const log=table.campaign.combatLog,root=log.find(e=>e.id.startsWith('clog-combo-'));return log.filter(e=>e.eventId===root.eventId&&e.category==='damage').map(e=>e.eventTargetId).sort()})()");
      assert.deepEqual(rows,['t0','t1']);
      assert.ok(await c.run("table.campaign.characters[1].hp<"+before[1]));
    }
    await gm.run("document.querySelector('div.v-chronicle-toggle button').click()");
    await until(()=>gm.run("Array.from(document.querySelectorAll('.chronicle-event')).some(el=>el.textContent.includes('Corrigir valor'))"),'correction controls');
    assert.equal(await gm.run("Array.from(document.querySelectorAll('.chronicle-event button')).filter(b=>b.textContent.includes('Corrigir valor')).length"),2);
    for(const c of [gm,player]){
      assert.deepEqual(await c.run("waves.map(w=>w.slice(1))"),[['spark',10]]);
      await until(()=>c.run("drawn.includes('spark')"),'lightning on water');
    }
    assert.deepEqual(await gm.run('waves'),await run('waves'));
    console.log('PASS one wave per client, direct and area preview, blocked range, healing, replacement, hidden and flying, indirect friendly fire, grouped damage on both clients');return;
  }
  if(process.argv.includes('--ground')){
    const map="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId)";
    await gm.run(`table.updateCampaign(c=>{
      const elementalSurfaces={'9,5':'fire','14,7':'acid','14,8':'acid','4,9':'ice'};
      for(const [kind,x,y] of [['water',5,5],['fire',9,4],['ice',6,8],['acid',12,8]])for(let i=0;i<3;i++)
        for(let j=0;j<2;j++)if(i+j!==3)elementalSurfaces[(x+i)+','+(y+j)]=kind;
      return {...c,settings:{...c.settings,gridSquareMeters:1},characters:c.characters.map((h,i)=>i?h:{...h,tempHp:1,damageResistances:['Fogo']}),
        combat:{...c.combat,combatants:c.combat.combatants.map(b=>({...b,remainingMoveMeters:9,speedMeters:9}))},
        maps:c.maps.map(m=>({...m,gridWidth:20,gridHeight:14,fogEnabled:false,darknessEnabled:false,elementalSurfaces,
          surfaceConfig:{fireDamageFormula:'6',iceSaveDc:18,acidDamageFormula:'2'},
          tokens:m.tokens.map((t,i)=>({...t,x:i?13:8,y:i?6:5,size:i?2:1}))}))}
    })`);
    await until(()=>run("document.querySelectorAll('[data-surface]').length===4"),'surface styles');
    const point=async(x,y,type='mousemove',selector='[data-route-grid]')=>{
      await run(`(()=>{const g=document.querySelector('[data-route-grid]'),r=g.getBoundingClientRect();document.querySelector('${selector}').dispatchEvent(new MouseEvent('${type}',{bubbles:true,button:0,buttons:${type==='mouseup'?0:1},clientX:r.left+(${x}+.5)*r.width/20,clientY:r.top+(${y}+.5)*r.height/14}))})()`);
      await wait(120);
    };
    const start=await run("table.campaign.characters.map(h=>h.hp)");
    const prepare=async args=>{await run("table.setPendingAttackChoice({attackerTokenId:'t0',attackerCharacterId:table.myCharacter.id,actionTitle:'Saltar',range:'3m',..."+JSON.stringify(args)+"});void 0");await wait(120)};
    const hints=()=>run("document.querySelector('.surface-hint')?.innerText||''");
    await prepare({jumpMapId:await run(map+".id")});
    await point(7,8);assert.match(await hints(),/Gelo.*18/);
    await point(7,5);assert.match(await hints(),/Água/);
    await point(11,5);assert.equal(await hints(),'','jump crosses fire');
    await point(10,5);assert.match(await hints(),/Fogo.*6/);
    await shot('terreno66');
    await prepare({actionTitle:'Passo',isTeleport:true,range:'9m'});
    await point(10,5);assert.match(await hints(),/início do turno/);
    await click('.targeting-guide button');
    await point(8,5,'mousedown','[data-voice-anchor=t0]');
    await point(11,5);assert.match(await hints(),/Fogo/);
    await point(8,5);assert.equal(await hints(),'');
    assert.equal(await run('table.myCharacter.hp'),start[0]);
    await point(11,5);await shot('caminho66');
    await point(11,5,'mouseup');
    const hp=i=>"table.campaign.characters["+i+"].hp";
    await until(()=>run(hp(0)+"==="+(start[0]-2)),'resisted fire');
    await wait(640);
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',cancelable:true}));void 0");
    await until(()=>run(hp(1)+"==="+(start[1]-2)),'acid at corner of large creature');
    await wait(690);
    for(const c of [player,gm]){
      const logs=await c.run("table.campaign.combatLog.filter(e=>e.category==='damage').map(e=>[e.summary,e.vitality?.hpApplied,e.vitality?.tempApplied])");
      console.log(logs);
      assert.equal(logs.length,2);
      assert.ok(logs.some(([msg,hp,tmp])=>msg.includes('entrou em Fogo · 2 PV perdidos · 1 PV temporário')&&
        (c===gm ? hp===-2&&tmp===-1 : hp===undefined&&tmp===undefined)));
      assert.ok(logs.some(([msg,hp])=>msg.includes('iniciou o turno sobre Ácido · 2 PV perdidos')&&(c===gm ? hp===-2 : hp===undefined)));
      assert.deepEqual(await c.run('table.campaign.characters.map(h=>h.hp)'),start.map((n,i)=>i<2?n-2:n));
    }
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,fogEnabled:true,revealedCells:['8,5','11,5','7,5']}))}))");
    await until(()=>run("!document.querySelector('[data-surface=fire]')&&!!document.querySelector('[data-surface=water]')"),'fog filters hidden cells');
    await prepare({actionTitle:'Passo sem visão',isTeleport:true,teleportRequiresSight:false,range:'9m'});
    await point(10,5);assert.equal(await hints(),'','unseen fire remains secret');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,fogEnabled:false,tokens:m.tokens.map(t=>({...t,elevationMeters:3}))}))}))");
    await until(()=>run(map+".tokens[0].elevationMeters===3&&!!document.querySelector('[data-surface=fire]')"),'flight');
    await point(10,5);assert.equal(await hints(),'','flight skips visible hazards');
    console.log('PASS fog and flight');
    console.log('PASS surfaces, landing, walking preview, backtrack, resistance, temp HP, 2x2 turn, single records');return;
  }
  if(process.argv.includes('--landing')){
    const map="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId)";
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1},characters:c.characters.map(h=>({...h,customAbilities:[]})),maps:c.maps.map(m=>({...m,gridWidth:20,gridHeight:14,fogEnabled:false,darknessEnabled:false,tokens:m.tokens.map((t,i)=>({...t,x:8-i,y:6}))}))}))");
    await until(()=>run(map+".tokens[1].x===7"),'landing grid');
    const prepare=async args=>{
      await run("table.setPendingAttackChoice({attackerName:table.myCharacter.name,attackerTokenId:'t0',attackerCharacterId:table.myCharacter.id,attackerColor:'#ffffff',diceSkin:'gold',..."+JSON.stringify(args)+"});void 0");
      await wait(160);
    };
    const point=async(x,y,type='mousemove')=>{
      await run(`(()=>{const g=document.querySelector('[data-route-grid]'),r=g.getBoundingClientRect();g.dispatchEvent(new MouseEvent('${type}',{bubbles:true,clientX:r.left+(${x}+.5)*r.width/20,clientY:r.top+(${y}+.5)*r.height/14}))})()`);
      await wait(120);
    };
    const guide=()=>run("document.querySelector('.targeting-guide').innerText");
    const reactors=()=>run("document.querySelectorAll('.mini-opportunity-label').length");
    const targets=()=>run("Array.from(document.querySelectorAll('[data-area-target]'),t=>t.dataset.voiceAnchor)");
    await prepare({actionTitle:'Saltar',range:'3m',jumpMapId:await run(map+'.id'),actionCost:'Bônus'});
    await point(10,7);
    console.log(await guide());
    assert.match(await guide(),/Aterrissar · 2 m/);
    assert.equal(await reactors(),1);
    await shot('salto65');
    await point(7,6);
    assert.match(await guide(),/ocupado/);
    assert.equal(await reactors(),0);
    await point(12,6);
    assert.match(await guide(),/Fora de alcance/);
    const teleport={actionTitle:'Passo de Cinzas',isTeleport:true,aoeShape:'sphere',range:'9m',damageFormula:'4',damageType:'Fogo',costMp:1,actionCost:'Padrão'};
    await prepare({...teleport,teleportAoeOrigin:'arrival'});
    await point(12,10);
    assert.equal(await reactors(),0);
    assert.deepEqual(await targets(),['t0']);
    assert.match(await guide(),/Fogo amigo · Você/);
    await prepare({...teleport,teleportAoeOrigin:'arrival',aoeTargetFilter:'exclude-caster'});
    await point(12,10);
    assert.deepEqual(await targets(),[]);
    await prepare({...teleport,teleportAoeOrigin:'departure'});
    await point(12,10);
    assert.deepEqual(await targets(),['t1']);
    assert.match(await guide(),/Na saída · 1 inimigo/);
    assert.match(await guide(),/Teletransportar · 4 m/);
    await point(10,10);
    assert.ok(await run("document.querySelector('.aim-info').getBoundingClientRect().bottom<document.querySelector('[data-landing-point]').getBoundingClientRect().top"),'lift details off destination');
    const arrivals=process.argv.includes('--arrival');
    if(arrivals)await prepare({...teleport,teleportAoeOrigin:'arrival'});
    await point(12,10);
    if(!arrivals)await shot('passo65');
    assert.ok(await run("(()=>{const p=document.querySelector('[data-landing-point]').getBoundingClientRect(),b=document.querySelector('.aim-info').getBoundingClientRect();return b.bottom<p.top||b.right<p.left||b.left>p.right})()"),'destination clear');
    const hp=await run("table.campaign.characters.map(h=>h.hp)");
    await point(12,10,'mousedown');
    for(const c of [player,gm]){
      await until(()=>c.run(map+".tokens[0].x===12"),'blink');
      const hit=arrivals?0:1;
      await until(()=>c.run("table.campaign.characters["+hit+"].hp==="+(hp[hit]-4)),'blast damage');
      assert.deepEqual(await c.run("table.campaign.characters.map(h=>h.hp)"),hp.map((n,i)=>i===hit?n-4:n));
      assert.equal(await c.run("table.campaign.characters[0].mp"),5);
      assert.ok(await c.run("table.campaign.combatLog.some(e=>e.summary.includes('teletransportou 4m'))"));
    }
    console.log('PASS jump threat and invalid landing, teleport both origins, diagonal distance, damage, single cost and log on both clients');return;
  }
  if(process.argv.includes('--map-press')){
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1},maps:c.maps.map(m=>({...m,gridWidth:20,gridHeight:14,fogEnabled:false,darknessEnabled:false,tokens:m.tokens.map((t,i)=>({...t,x:8+i*3,y:6}))}))}))");
    await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1].x===11"),'grid');
    const prepare=async args=>{
      await run("table.setPendingAttackChoice({actionTitle:'Brasa',attackerName:table.myCharacter.name,attackerTokenId:'t0',attackerCharacterId:table.myCharacter.id,attackerColor:'#ffffff',range:'18m',damageFormula:'4',damageType:'Fogo',costMp:1,actionCost:'Padrão',diceSkin:'gold',..."+JSON.stringify(args)+"});void 0");
      await until(()=>run("!!document.querySelector('.targeting-guide')"),'aim');
    };
    const event=async (type,button=0,buttons=0,id='t1')=>{
      await run(`(()=>{const t=document.querySelector('[data-voice-anchor=${id}]'),r=t.getBoundingClientRect();t.dispatchEvent(new MouseEvent('${type}',{bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,button:${button},buttons:${buttons}}))})()`);
      await wait(80);
    };
    const right=async()=>{await event('mousedown',2,2);await event('mouseup',2);await event('contextmenu',2)};
    const frame="document.querySelector('.battle-frame').getBoundingClientRect().x";
    const state="JSON.stringify([table.campaign.characters.map(h=>[h.hp,h.mp]),table.campaign.combat.combatants.map(t=>t.actionAvailable),table.campaign.rollLog.length])";
    const before=await run(state);
    await run("table.setTargetTokenId('t0')");
    for(const action of [{attackFormula:'1d20+9'},{aoeShape:'line',aoeSizeMeters:6},{isTeleport:true}]){
      await prepare(action);
      const x=await run(frame);
      await event('mousedown',1,4);
      await run("(()=>{const r=document.querySelector('[data-voice-anchor=t1]').getBoundingClientRect();window.dispatchEvent(new MouseEvent('mousemove',{buttons:4,clientX:r.x+r.width/2+28,clientY:r.y+r.height/2}));window.dispatchEvent(new MouseEvent('mouseup',{button:1}))})()");
      await wait(150);
      assert.equal(await run("!!table.pendingAttackChoice&&!table.activeDuel"),true,'middle must not commit '+JSON.stringify(action));
      assert.ok(Math.abs(await run(frame)-x)>2,'camera moved');
      await right();
      assert.equal(await run('!!table.pendingAttackChoice'),false);
      assert.equal(await run('table.targetTokenId'),'t0','cancelling aim must preserve existing target');
      assert.equal(await run(state),before);
    }
    await right();assert.equal(await run('table.targetTokenId'),'t1');
    await right();assert.ok(!await run('table.targetTokenId'));
    await prepare({aoeShape:'sphere',aoeSizeMeters:3});
    assert.match(await run("document.querySelector('.targeting-guide').innerText"),/Aponte no mapa/);
    await event('mousemove');
    await run("document.querySelector('[data-route-grid]').dispatchEvent(new MouseEvent('mouseout',{bubbles:true,relatedTarget:document.body}))");
    await until(()=>run("!document.querySelector('[data-area-target]')"),'clear on leave');
    await event('mousemove');
    assert.deepEqual(await run("Array.from(document.querySelectorAll('[data-area-target]'),t=>t.dataset.voiceAnchor)"),['t1']);
    const hp=await run("table.campaign.characters.map(h=>h.hp)");
    await event('mousedown',0,1);await event('mouseup');
    await until(()=>gm.run("!!document.querySelector('.cs-dialog footer button')"),'reaction');
    await gm.run("document.querySelector('.cs-dialog footer button').click()");
    for(const c of [player,gm]){
      await until(()=>c.run("table.campaign.characters[1].hp==="+(hp[1]-4)),'one hit');
      assert.equal(await c.run('table.campaign.characters[0].hp'),hp[0]);
      assert.equal(await c.run('table.campaign.characters[0].mp'),5);
    }
    assert.ok(!await run('table.targetTokenId'),'release after cast must not select a token');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false}}))");
    await until(()=>run('!table.campaign.combat.active'),'exploration');
    await prepare({attackFormula:'1d20+9'});
    const startX=await run(frame);
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true}))");
    await event('mousedown',0,1);
    await run("window.dispatchEvent(new MouseEvent('mousemove',{buttons:1,clientX:650,clientY:340}))");
    await event('mouseup');
    await run("window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',key:' ',bubbles:true}))");
    assert.ok(Math.abs(await run(frame)-startX)>2);
    assert.ok(await run("!!table.pendingAttackChoice&&!table.activeDuel&&!table.targetTokenId"));
    console.log('PASS pan with Space outside combat');
    console.log('PASS middle pan, cancel, toggle target, preview equals damage and MP on both clients');return;
  }
  if(process.argv.includes('--aim-layout')){
    const start="table.setPendingAttackChoice({attackerCharacterId:table.myCharacter.id,attackerTokenId:'t0',actionTitle:'Sopro do dragão de inverno',range:'12m',aoeShape:'cone',aoeSizeMeters:6,damageFormula:'8d6',damageType:'Frio',costMp:3,actionCost:'Padrão'});void 0";
    await run(start);
    await until(()=>run("!!document.querySelector('.v-aim-angle')"),'cone');
    const grid="document.querySelector('[data-route-grid]')";
    const width=()=>run(grid+".getBoundingClientRect().width");
    const angle=()=>run("document.querySelector('.v-aim-angle b').innerText");
    const wheel=async(delta,shift=true)=>{await run(grid+".dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,shiftKey:"+shift+",deltaY:"+delta+"}))");await wait(100)};
    const key=async shift=>{await run("window.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'r',shiftKey:"+shift+"}))");await wait(100)};
    const base=await width();
    await run("(()=>{const g="+grid+",r=g.getBoundingClientRect();g.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:r.left+240,clientY:r.top+240}))})()");
    await wheel(-8);assert.equal(await angle(),'0°');
    await wheel(-100);
    assert.equal(await angle(),'345°');
    await key(false);assert.equal(await angle(),'30°');
    await key(true);assert.equal(await angle(),'345°');
    await wheel(100);assert.equal(await angle(),'0°');
    assert.equal(await width(),base);
    await wheel(-100,false);assert.ok(await width()>base);
    await wheel(100);assert.equal(await angle(),'15°');
    async function layout(size,preview=false){
      w.setContentSize(size,size<=900?620:800);
      await w.webContents.capturePage();await wait(270);
      const problems=await run(`(()=>{
        const rect=s=>document.querySelector(s)?.getBoundingClientRect();
        const a=rect('.targeting-guide');
        const issues=['.v-map-controls','.hud-dock-shell','.session-chronicle'].filter(s=>{
          const b=rect(s);
          return b && a.left<b.right+4 && a.right>b.left-4 && a.bottom>b.top-4 && a.top<b.bottom+4
        });
        if(a.left<0||a.top<0||a.right>innerWidth||a.bottom>innerHeight)issues.push('outside');
        const cancel=rect('.targeting-guide button');
        if(!document.elementFromPoint(cancel.x+4,cancel.y+6)?.closest('.targeting-guide button'))issues.push('cancel');
        return issues
      })()`);
      if(preview)fs.writeFileSync('release/previews/'+preview+'.png',(await w.webContents.capturePage()).toPNG());
      assert.deepEqual(problems,[],size+' '+JSON.stringify(problems));
    }
    await layout(1366);await layout(1024,'mira63');await layout(760);
    await click('div.v-chronicle-toggle button');
    await until(()=>run("!!document.querySelector('.session-chronicle')"),'log open');
    await layout(760,'compacta63');await layout(1024);await layout(1366);await layout(1920);
    await click('.targeting-guide button');
    await until(()=>run('!table.pendingAttackChoice'),'cancel');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,templates:[{id:'line',shape:'line',x:5,y:5,radiusSquares:4,angleDeg:0,color:'#fedda2',label:'Raio'}]}))}))");
    const line="document.querySelector('[data-wheel-template] svg g[transform]')";
    await until(()=>gm.run("!!"+line),'gm line');
    const original=await gm.run(grid+".getBoundingClientRect().width");
    await gm.run(line+".dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:100}))");
    await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).templates[0]?.angleDeg===15"),'synced line');
    assert.equal(await gm.run(grid+".getBoundingClientRect().width"),original);
    console.log('PASS template rotates on both maps without changing zoom');
    console.log('PASS clockwise and reverse, precision wheel, zoom, targeting HUD fits with and without log');return;
  }
  if(process.argv.includes('--layout')){
    await until(()=>run("!!document.querySelector('.action-dock')"),'dock');
    async function resize(width,preview=false){
      w.setContentSize(width,width===1024?640:820);
      await w.webContents.capturePage();await wait(350);
      const box=await run(`(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const a=rect('.v-map-controls'),b=rect('.hud-dock-shell'),c=rect('.action-dock').height?rect('.action-dock'):rect('.dock-fold');
        return [innerWidth,innerHeight,a.right,b.left,a.bottom,b.top,(a.top+a.bottom-c.top-c.bottom)/2]
      })()`);
      console.log(box);
      const [ww,h,right,left,bottom,top,offset]=box;
      if(preview){
        await w.webContents.capturePage();await wait(150);
        fs.writeFileSync('release/previews/alinhamento47.png',(await w.webContents.capturePage({x:0,y:h-150,width:Math.min(ww,Math.ceil(left+252)),height:150})).toPNG());
      }
      if(right+10<=left)assert.ok(Math.abs(offset)<=3,'centered');
      else assert.ok(bottom<top,'stacked');
    }
    await resize(1920,true);await resize(1366);await resize(1024);
    await click('.dock-fold');await resize(1366);
    await click('.dock-fold');await resize(1920);
    console.log('PASS HUD layout');return;
  }
  if(process.argv.includes('--opening')){
    await gm.run(`table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'witness'}:h),
      maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[...m.tokens,
        ...['Vigia da Torre','Segredo do Vale','Morcego'].map((name,i)=>({...m.tokens[1],id:'enemy'+i,name,type:'monster',referenceId:'mon-esqueleto',
          isHidden:i===0,hideNameFromPlayers:i===1,visibleToCharacterIds:i===0?[c.characters[0].id]:[],x:7+i,y:5}))]}),
      combat:{active:false,currentTurnIndex:0,round:1,combatants:[]}}))`);
    const witness=await open('player','witness');
    const start=()=>gm.run(`(()=>{const real=Math.random;const values=[.5,.03,.99,.71,.45];try{
      Math.random=()=>values.shift()??.34;table.startCombatFromMap({forceReroll:true})}finally{Math.random=real}})()`);

    const shown="!!document.querySelector('.initiative-register')";
    await start();
    for(const client of [gm,player,witness])await until(()=>client.run(shown),'shared register');
    const seats="Array.from(document.querySelectorAll('[data-seat] .muster-name strong'),el=>el.textContent)";
    await click('.muster-jump');
    await until(()=>run("!!document.querySelector('[data-phase=sorted]')"),'skip local animation');
    await until(()=>witness.run("!!document.querySelector('[data-phase=sorted]')"),'natural reveal');
    const publicNames=await witness.run(seats);
    assert.equal(publicNames.length,4);
    assert.ok(publicNames.includes('???')&&!publicNames.includes('Segredo do Vale')&&!publicNames.includes('Vigia da Torre'));
    assert.equal(await witness.run("document.querySelector('.muster header p').textContent"),'Em turno · Combatente oculto');
    assert.equal(await witness.run("!!document.querySelector('[data-first=true]')"),false);
    assert.equal((await run(seats))[0],'Vigia da Torre');
    assert.equal((await gm.run(seats)).length,5);
    assert.ok((await gm.run(seats)).includes('Segredo do Vale'));
    assert.equal(await run("document.querySelector('[data-first=true] .muster-die b').textContent"),'20');
    assert.equal(await run("document.querySelectorAll('[data-mine=true]').length"),1);
    assert.ok(await run("document.querySelector('[data-mine=true]').textContent.includes('Desempate pelo d20')"));
    const log=await witness.run("table.campaign.rollLog.find(r=>r.formula==='1d20 + INI')");
    assert.ok(log&&!log.details.includes('Segredo do Vale')&&!log.details.includes('Vigia da Torre'));
    await run("for(const row of document.querySelectorAll('[data-seat]'))for(const a of row.getAnimations())a.finish();void 0");
    assert.ok(await run("Array.from(document.querySelectorAll('[data-seat]'),r=>r.getBoundingClientRect()).every((r,i,rows)=>!i||rows[i-1].bottom<=r.top+1)"));
    const box=await run("(()=>{const r=document.querySelector('.initiative-register').getBoundingClientRect();return {x:Math.floor(r.x)-6,y:Math.floor(r.y)-6,width:Math.ceil(r.width)+12,height:Math.ceil(r.height)+12}})()");
    await w.webContents.capturePage();await wait(200);
    fs.writeFileSync('release/previews/abertura45.png',(await w.webContents.capturePage(box)).toPNG());
    await click('.muster footer .rpg-btn-primary');
    assert.equal(await run(shown),false);
    await wait(250);
    for(const client of [gm,witness])assert.equal(await client.run(shown),true);
    await witness.run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));void 0");
    await until(()=>witness.run('!('+shown+')'),'escape');
    assert.ok(await gm.run(shown));
    await gm.run(`table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[...m.tokens,
      ...Array.from({length:15},(_,i)=>({...m.tokens[4],id:'other'+i,name:'Corvo '+i,x:i,y:7}))]} )}))`);
    await start();
    await until(()=>witness.run("document.querySelectorAll('[data-seat]').length===19 && !!document.querySelector('[data-phase=sorted]')"),'reroll after closing');
    await witness.run("document.querySelector('.muster-jump').click()");
    await until(()=>witness.run("(()=>{const l=document.querySelector('.initiative-register-list'),r=document.querySelector('[data-mine=true]').getBoundingClientRect();return l.scrollTop>0&&r.bottom<=l.getBoundingClientRect().bottom+1})()"),'my place in long roster');
    console.log('PASS private opening, actual first actor, masked public roll, local dismissal and long roster');
    return;
  }
  if(process.argv.includes('--visit')){
    await gm.run(`table.updateCampaign(c=>{
      const actor={...c.maps.find(m=>m.id===c.activeMapId).tokens[1],id:'spy',name:'Vigia dos Portões',type:'monster',referenceId:'mon-esqueleto',isHidden:true,visibleToCharacterIds:[c.characters[0].id],x:8,y:4};
      return {...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'witness'}:h),
        maps:c.maps.map(m=>m.id===c.activeMapId?{...m,tokens:[...m.tokens,actor],darknessEnabled:false,fogEnabled:false}:m),
        combat:{...c.combat,currentTurnIndex:2,combatants:[...c.combat.combatants,{...c.combat.combatants[1],...actor,tokenId:'spy',id:'spy-card',initiative:2}]}};
    })`);
    const witness=await open('player','witness');
    const who="document.querySelector('.initiative-standard strong')?.textContent";
    await until(()=>witness.run(who+"==='Combatente oculto'"),'private turn');
    for(const client of [player,gm])await until(()=>client.run(who+"==='Vigia dos Portões' && !!document.querySelector('.turn-locate')"),'turn visible');
    assert.equal(await witness.run("!!document.querySelector('.turn-locate,[data-card-token=spy],[data-voice-anchor=spy],.mini-turn-ring')"),false);
    assert.equal(await witness.run("!!document.querySelector('[aria-keyshortcuts=Space]')"),false);
    assert.equal(await witness.run("JSON.stringify(table.campaign.combat).includes('Vigia dos Portões')"),false);
    await witness.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,gold:432}:h)}))");
    await until(()=>gm.run("table.campaign.characters[1].gold===432"),'witness edit');
    assert.deepEqual(await gm.run("(()=>{const c=table.campaign.combat;return [c.combatants.length,c.combatants[c.currentTurnIndex].id]})()"),[3,'spy-card']);
    const camera="document.querySelector('.battle-frame').style.transform";
    const origin=await run(camera),master=await gm.run(camera),other=await witness.run(camera);
    const point=(selector,type)=>run("document.querySelector('"+selector+"').dispatchEvent(new PointerEvent('"+type+"',{bubbles:true}));void 0");
    await point('[data-card-token=spy]','pointerover');
    assert.equal(await run("document.querySelector('[data-traced]')?.dataset.voiceAnchor"),'spy');
    await point('[data-card-token=spy]','pointerout');
    await point('[data-voice-anchor=t1]','pointerover');
    assert.equal(await run("document.querySelector('[data-traced]')?.dataset.cardToken"),'t1');
    await point('[data-voice-anchor=t1]','pointerout');
    assert.equal(await run("!!document.querySelector('[data-traced]')"),false);
    assert.equal(await run(camera),origin);
    const before=await run("table.targetTokenId");
    await click('.turn-locate');
    await until(()=>run("!!document.querySelector('[data-voice-anchor=spy][data-visiting=yes]')"),'visit active');
    assert.notEqual(await run(camera),origin);
    assert.equal(await gm.run(camera),master);
    assert.equal(await witness.run(camera),other);
    assert.equal(await run("table.targetTokenId"),before);
    await shot('visita44');
    await click('.turn-locate');
    assert.equal(await run(camera),origin);
    await click('.turn-locate');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='spy'?{...t,visibleToCharacterIds:[]}:t)}))}))");
    await until(()=>run(who+"==='Combatente oculto'&&!document.querySelector('.turn-locate,[data-traced],[data-visiting=yes],.mini-turn-ring')"),'discovery revoked');
    assert.equal(await run(camera),origin);
    assert.equal(await gm.run(who),'Vigia dos Portões');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:0,combatants:[c.combat.combatants[0],c.combat.combatants[2],{...c.combat.combatants[1],actionsRemaining:0,actionAvailable:false,effects:[{id:'test',label:'Foco',remainingRounds:2}]}]}}))");
    await gm.run(`table.updateCampaign(c=>{
      const m=c.maps.find(m=>m.id===c.activeMapId);
      const flight={id:'wing-legacy',name:'Voo do vigia',description:'',modifiers:[]};
      const tokens=m.tokens.map(t=>t.id==='spy'?{...t,elevationMeters:6,activeConditionIds:[flight.id]}:t);
      return {...c,compendium:{...c.compendium,conditions:[...c.compendium.conditions,flight]},
        maps:[...c.maps.map(map=>map.id===m.id?{...map,tokens}:map),{...m,id:'other-spy',tokens:tokens.filter(t=>t.id==='spy')}],
        combat:{...c.combat,combatants:c.combat.combatants.map(b=>b.id==='spy-card'?{...b,effects:[{id:'old-wing',label:flight.name,remainingRounds:1}]}:b)}};
    })`);
    await until(()=>run("table.campaign.combat.privateSuccessor==='same-round'&&!!document.querySelector('[aria-keyshortcuts=Space]')"),'wait for actual player turn');
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',cancelable:true}));void 0");
    await until(()=>gm.run("table.campaign.combat.combatants[table.campaign.combat.currentTurnIndex]?.id==='spy-card'"),'space advances to unseen actor');
    assert.deepEqual(await gm.run("(()=>{const c=table.campaign.combat,b=c.combatants[2];return [c.round,b.id,b.actionsRemaining,b.effects[0]?.remainingRounds]})()"),[1,'cb1',0,2]);
    const spyHeight="id=>table.campaign.maps.find(m=>m.id===id).tokens.find(t=>t.id==='spy').elevationMeters";
    assert.deepEqual(await gm.run("["+["table.campaign.activeMapId","'other-spy'"].map(id=>"("+spyHeight+")("+id+")").join(',')+"]"),[0,6],'legacy flight expires only on active map');
    assert.equal(await gm.run("!!table.fallDamagePrompt"),false);
    for(const client of [player,witness])await until(()=>client.run(who+"==='Combatente oculto'&&!document.querySelector('[aria-keyshortcuts=Space]')"),'no false active player');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:2,combatants:[c.combat.combatants[1],c.combat.combatants[2],c.combat.combatants[0]]}}))");
    await until(()=>run("table.campaign.combat.privateSuccessor==='next-round' && !!document.querySelector('[aria-keyshortcuts=Space]')"),'private round start');
    await click('[aria-keyshortcuts=Space]');
    await until(()=>gm.run("table.campaign.combat.round===2 && table.campaign.combat.currentTurnIndex===0"),'hidden first actor');
    assert.deepEqual(await gm.run("table.campaign.combat.combatants.map(b=>b.id)"),['spy-card','cb1','cb0']);
    assert.equal(await gm.run("table.campaign.combat.combatants[1].effects[0]?.remainingRounds"),2);
    console.log('PASS hidden successor, no early turn refresh or effect tick');
    console.log('PASS private initiative, two-way trace, local visit, return and revoked visibility');
    return;
  }
  if(process.argv.includes('--turn-guard')){
    const space="window.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',cancelable:true}));void 0";
    const index='table.campaign.combat.currentTurnIndex';
    await until(()=>run("!!document.querySelector('[aria-keyshortcuts=Space]') && !!document.querySelector('[data-own-hero=yes]')?.offsetWidth"),'my turn');
    await click('.v-home');
    await until(()=>run("(()=>{const b=document.querySelector('[data-own-hero=yes]').getBoundingClientRect();return Math.abs(b.x+b.width/2-innerWidth/2)<15})()"),'initial map');

    await run("table.setPendingAttackChoice({attackerCharacterId:table.myCharacter.id,attackerTokenId:'t0',actionTitle:'Mira',actionCost:'Padrão',range:'6m'});void 0");
    await until(()=>run("document.querySelector('.turn-wait')?.textContent.includes('Mira')"),'aim status');
    await run(space);
    await click('[aria-keyshortcuts=Space]');
    assert.equal(await run(index),0);
    assert.equal(await run("table.pendingAttackChoice?.actionTitle"),'Mira');
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));void 0");
    await until(()=>run("!table.pendingAttackChoice"),'aim cancelled');
    await gm.run("table.enqueueOpportunityPrompts(['first','second'].map(id=>({id,reactorTokenId:'t1',targetTokenId:'t0',reactorName:'Lyra',targetName:'Ragnar',reactorColor:'#fff',attacks:[]})));void 0");
    for(const client of [player,gm]){
      await until(()=>client.run("document.querySelector('.turn-wait')?.textContent.includes('2 reações')"),'queued status');
      await client.run(space);
    }
    await click('[aria-keyshortcuts=Space]');
    await gm.run("for(const b of document.querySelectorAll('.initiative-rail button[aria-disabled=true]'))b.click();void 0");
    await wait(200);
    for(const client of [player,gm]){
      assert.deepEqual(await client.run("[table.campaign.combat.currentTurnIndex,table.opportunityQueueCount,table.opportunityPrompt?.id]"),[0,2,'first']);
    }
    assert.equal(await run("!!table.tacticalAlert"),false);
    await shot('reacao-turno');
    await gm.run("table.triggerOpportunityPrompt(null);void 0");
    await until(()=>run("table.opportunityPrompt?.id==='second'"),'second still queued');
    await run(space);
    await wait(100);
    assert.equal(await run(index),0);
    await gm.run("table.triggerOpportunityPrompt(null);void 0");
    await until(()=>run("!table.opportunityPrompt && !document.querySelector('.turn-wait')"),'resolved');
    await run("for(const tag of ['input','textarea','button','select','dialog']){const el=document.body.appendChild(document.createElement(tag));if(tag==='dialog')el.show();el.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true,cancelable:true}));el.remove()}void 0");
    await run("document.body.dataset.draggingMiniature='true';"+space);
    await run("delete document.body.dataset.draggingMiniature;void 0");
    await wait(200);
    assert.equal(await run(index),0);
    await run(space);
    await until(()=>gm.run(index+"===1"),'Space advances after decisions');
    await run(space);
    await wait(200);
    assert.equal(await gm.run(index),1);
    console.log('PASS Space, turn buttons, aim, two queued reactions, drag, writing, dialog, normal turn and off-turn');
    return;
  }
  if(process.argv.includes('--plan-rail')){
    const openActions=async()=>{
      await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));void 0");
      await until(()=>run("!!document.querySelector('.v-plan')"),'open library');
    };
    const closeActions=()=>click('.hud-action-library button[title^="Fechar"]');
    const rail=()=>run("!!document.querySelector('.v-plan-rail')");
    const ledger='JSON.stringify([table.myCharacter.mp,table.campaign.combat,table.campaign.rollLog])';
    const original=await run(ledger);
    await openActions();
    await click('[aria-label="Planejar Machado Ancestral de Khazad"]');
    await click('[aria-label="Planejar Luar"]');
    await click('[aria-label="Planejar Empurrar"]');
    assert.equal(await rail(),false);
    await closeActions();
    await until(rail,'shortcuts on turn');
    assert.deepEqual(await run("Array.from(document.querySelectorAll('.v-plan-pick'),e=>e.dataset.skillName)"),['Machado Ancestral de Khazad','Luar','Empurrar']);
    assert.equal(await run("document.querySelector('[data-action-hotkey]')?.dataset.skillName"),'Luar');
    assert.match(await run("document.querySelector('.v-plan-pick small').innerText"),/Ação · 5–16 Corte/);
    await shot('atalhos-plano');
    const clip=await run("(()=>{const r=document.querySelector('.v-plan-rail').getBoundingClientRect();return {x:Math.floor(r.left)-18,y:Math.floor(r.top)-18,width:Math.ceil(r.width)+36,height:Math.ceil(r.height)+36}})()");
    fs.writeFileSync('release/previews/plano32.png',(await w.webContents.capturePage(clip)).toPNG());
    await click('[aria-label="Recolher plano"]');
    assert.equal(await rail(),false);
    await click('.v-unfold-plan');
    await click('[aria-label="Editar plano"]');
    assert.equal(await rail(),false);
    await closeActions();
    await click('.v-plan-pick');
    await until(()=>run("table.pendingAttackChoice?.actionTitle==='Machado Ancestral de Khazad'"),'aim from plan');
    assert.equal(await rail(),false);
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));void 0");
    await until(rail,'restored after escape');
    assert.equal(await run(ledger),original);
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,mp:1})}))");
    await until(()=>run("document.querySelectorAll('.v-plan-pick')[1]?.disabled"),'resource update');
    assert.equal(await run("document.querySelectorAll('.v-plan-pick small')[1].innerText"),'Faltam 3 PM');
    await w.setSize(800,640);
    await wait(250);
    assert.ok(await run("Array.from(document.querySelectorAll('.v-plan-rail button'),e=>e.getBoundingClientRect()).every(r=>r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight && r.width>24)"));
    await shot('atalhos-compactos');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:1}}))");
    await until(async()=>!(await rail()),'off turn');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:0}}))");
    await until(rail,'next turn');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,customAttacks:[]})}))");
    await until(()=>run("document.querySelector('.v-plan-pick')?.innerText.includes('Editar plano')"),'lost option');
    await click('.v-plan-pick');
    assert.equal(await run("!!table.pendingAttackChoice"),false);
    assert.equal(await run("!!document.querySelector('.v-plan')"),true);
    await closeActions();
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false}}))");
    await until(async()=>!(await rail()),'combat ended');
    console.log('PASS plan shortcuts, favorite, collapse, edit, aim, no spending, mana sync, small window and off-turn');
    return;
  }
  if(process.argv.includes('--burst')){
    const witness=await open('player','witness');
    const clients=[gm,player,witness];
    for(const c of clients)await c.run("window.films=[];new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.matches?.('.v-strike-stage,.v-pixel-strike'))films.push(table.pixelStrike.kind)}))).observe(document.body,{childList:true,subtree:true});void 0");
    await gm.run("for(const kind of ['radiant','poison','blood','curse'])table.sendRoll({rollerName:'Mestre',rollerRole:'gm',title:'Simultâneo',formula:'2d4',individualRolls:[],total:6,damageTotal:6,damageType:'Arcano',strikeScene:kind,isSecret:false,details:''},false);void 0");
    for(const c of clients){
      await until(()=>c.run('table.strikeReels.length===4'),'four queued');
      assert.deepEqual(await c.run('table.strikeReels.map(c=>c.kind)'),['curse','blood','poison','radiant']);
    }
    await wait(9700);
    for(const c of clients){
      assert.deepEqual(await c.run('films'),['radiant','poison','blood','curse']);
      assert.equal(await c.run('table.pixelStrike'),null);
    }
    console.log('PASS four films in order, no interruption, three clients');
    return;
  }
  if(process.argv.includes('--rescue')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,hp:0,ownerPlayerId:'fallen',deathSaves:{successes:1,failures:2}}:h),combat:{...c.combat,combatants:c.combat.combatants.map((b,i)=>i?{...b,hp:0}:b)}}))");
    const other=await open('player','fallen');
    await until(()=>other.run("table.myCharacter?.hp===0"),'fallen ally');
    const capture=async(selector,name)=>{
      await w.webContents.capturePage();await wait(160);
      const box=await run("(()=>{const r=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return {x:Math.floor(r.x)-6,y:Math.floor(r.y)-6,width:Math.ceil(r.width)+12,height:Math.ceil(r.height)+12}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await w.webContents.capturePage(box)).toPNG());
    };
    const button='.aid-dock .aid-option:enabled';
    await until(()=>run("!!document.querySelector('.aid-dock button:enabled')"),'aid enabled');
    await capture('.aid-dock','socorro42');
    await click(button);
    await until(()=>run("!!table.pendingManualRoll?.rescue"),'medicine die');
    await capture('.roll-veil .roll-chamber','medicina41');
    await click('.roll-close');
    assert.equal(await run("table.campaign.combat.combatants[0].actionsRemaining"),1);
    await click(button);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,x:7}:t)}))}))");
    await until(()=>run("!table.pendingManualRoll && document.querySelector('.aid-dock .aid-option')?.disabled"),'ally moved');
    const camera="document.querySelector('.battle-frame').style.transform";
    const original=await run(camera), master=await gm.run(camera), fallen=await other.run(camera);
    await click('.aid-locate');
    await until(()=>run("!!document.querySelector('[data-visiting=yes]')"),'highlighted');
    await wait(520);
    assert.notEqual(await run(camera),original);
    assert.equal(await run("(()=>{const r=document.querySelector('[data-visiting=yes]').getBoundingClientRect();return Math.abs(r.x+r.width/2-innerWidth/2)<3&&Math.abs(r.y+r.height/2-innerHeight/2)<3})()"),true);
    assert.equal(await gm.run(camera),master);
    assert.equal(await other.run(camera),fallen);
    assert.equal(await run("!!table.pendingManualRoll"),false);
    await capture('.aid-dock','localizar42');
    await click('.aid-locate');
    assert.equal(await run(camera),original);
    await click('.aid-locate');
    const hide=hidden=>gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,isHidden:"+hidden+",visibleToCharacterIds:[]}:t)}))}))");
    await hide(true);
    await until(()=>run("!document.querySelector('.aid-locate, [data-visiting=yes]')"),'hidden ally');
    assert.equal(await run(camera),original);
    await hide(false);
    await until(()=>run("!!document.querySelector('.aid-locate')"),'visible again');
    console.log('PASS private camera visit, restore and hidden ally');
    assert.equal(await gm.run("table.campaign.combat.combatants[0].actionsRemaining"),1);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,x:3}:t)}))}))");
    await click(button);
    await gm.run("table.assistDeathSave(table.campaign.characters[0].id,table.campaign.characters[1].id)");
    await until(()=>gm.run("!!table.pendingManualRoll?.rescue"),'GM pending');
    await Promise.all([gm.run("table.executeManualRoll()"),run("table.executeManualRoll()")]);
    const state="(()=>{const c=table.campaign,t=c.characters[1],r=c.rollLog.filter(e=>e.rescued!==undefined);return [r.length,c.combatLog.filter(e=>e.id.startsWith('aid-')).length,c.combat.combatants[0].actionsRemaining,t.hp,!!t.deathSaves.assistedBy,r[0]?.rescued]})()";
    for(const client of [gm,player,other]){
      await until(()=>client.run(state+"[0]===1"),'shared rescue');
      const values=await client.run(state);
      assert.deepEqual(values,[1,1,0,values[5]?1:0,!values[5],values[5]]);
    }
    assert.ok(await other.run("!!document.querySelector('.aid-toast')"));
    console.log('PASS rescue cancel, range change and concurrent GM / player rescue');
    return;
  }
  if(process.argv.includes('--fate')){
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,stabilizeOnThirdSave:true},characters:c.characters.map((h,i)=>i?{...h,ownerPlayerId:'witness'}:{...h,hp:0,deathSaves:{successes:2,failures:1,assistedBy:'Lyra'}}),combat:{...c.combat,combatants:c.combat.combatants.map((b,i)=>i?b:{...b,hp:0,actionAvailable:false,actionsRemaining:0})}}))");
    const witness=await open('player','witness');
    const capture=async(selector,name)=>{
      await w.webContents.capturePage();await wait(160);
      const box=await run("(()=>{const r=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return {x:Math.floor(r.x)-8,y:Math.floor(r.y)-8,width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+16}})()");
      fs.writeFileSync('release/previews/'+name+'.png',(await w.webContents.capturePage(box)).toPNG());
    };
    await until(()=>run("!!document.querySelector('.fate-button:enabled')"),'roll despite action spent');
    await capture('.fate-dock','destino40');
    await click('.fate-button');
    await until(()=>run("document.querySelector('.fate-faces')?.innerText.includes('Estabiliza')"),'third save rule');
    assert.equal(await run("document.querySelectorAll('.fate-preview i[data-set=true]').length"),3);
    await capture('.roll-veil .roll-chamber','teste40');
    await gm.run("table.rollDeathSave(table.campaign.characters[0].id)");
    await until(()=>gm.run("!!table.pendingManualRoll?.deathCheck"),'GM also has die');
    await run("Math.random=()=>0.65;table.executeManualRoll('normal')");
    await until(()=>run("document.querySelector('.fate-verdict')?.innerText.includes('Estabilizado')"),'stable hero');
    await until(()=>gm.run("!table.pendingManualRoll"),'stale GM die cleared');
    assert.ok(await witness.run("document.querySelector('.fate-toast')?.innerText.includes('Estabilizado')"));
    for(const c of [gm,player,witness]){
      assert.deepEqual(await c.run("(()=>{const h=table.campaign.characters[0],r=table.campaign.rollLog.filter(e=>e.deathResult);return [h.hp,h.deathSaves.stabilized,h.deathSaves.failures,r.length,r[0].rolledDice.length,r[0].rolledDice.filter(d=>d.discarded).length]})()"),[0,true,0,1,2,1]);
    }
    await capture('.roll-veil .roll-chamber','estavel40');
    await run("table.dismissRollOverlay()");
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,stabilizeOnThirdSave:false},characters:c.characters.map((h,i)=>i?h:{...h,deathSaves:{successes:2,failures:2}}),combat:{...c.combat,round:3,combatants:c.combat.combatants.map(b=>({...b,deathSaveRolledThisTurn:false}))}}))");
    await until(()=>gm.run("table.campaign.combat.round===3"),'new turn');
    await gm.run("table.setDeathSaveManual(table.campaign.characters[0].id,{hp:0,successes:2,failures:2,dead:false,stabilized:false})");
    await click('.fate-button:enabled');
    await until(()=>run("document.querySelector('.fate-faces')?.innerText.includes('Volta com 1 PV')"),'revival rule');
    await gm.run("table.applyDamage('t0',3,true);void 0");
    await until(()=>run("table.myCharacter.hp===3&&!table.pendingManualRoll&&!document.querySelector('.fate-dock')"),'healing clears pending die');
    console.log('PASS death save with spent action, assisted dice, shared verdict, stale GM die, healing');
    return;
  }
  if(process.argv.includes('--heal-detail')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'reactor',customAbilities:[],knownAbilityIds:[]}:h)}))");
    const other=await open('player','reactor');
    await until(()=>other.run("table.myCharacter?.mp===6"),'target ready');
    const hp=await run("table.campaign.characters[1].hp");
    await gm.run("table.applyDamage('t1',2,false);void 0");
    await until(()=>run("table.campaign.characters[1].hp==="+(hp-2)),'target injured');
    await run("Math.random=()=>0.7;{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Toque da Alvorada',damageFormula:'1d8+3',damageType:'Cura',range:'1m',actionCost:'Padrão',costMp:0,diceSkin:'emerald'},m.tokens[1]);}void 0");
    for(const client of [player,other]){
      if(client===other){
        await until(()=>other.run("document.querySelector('.toast-healing')?.innerText==='+2 PV'"),'effective heal toast');
        assert.equal(await other.run("!!document.querySelector('.roll-healing')"),false);
        assert.equal(await other.run("table.myCharacter.hp"),hp);
        continue;
      }
      await until(()=>client.run("!!document.querySelector('.roll-healing')"),'heal visible');
      const text=await client.run("document.querySelector('.roll-healing').innerText");
      console.log(text);
      assert.ok(text.includes('+2 PV')&&text.includes('7 de cura excedente'));
      assert.equal(await client.run("table.campaign.characters[1].hp"),hp);
    }
    await w.webContents.capturePage();await wait(100);
    const clip=await run("(()=>{const r=document.querySelector('.roll-record').getBoundingClientRect();return {x:Math.floor(r.x)-12,y:Math.floor(r.y)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24}})()");
    fs.writeFileSync('release/previews/cura39.png',(await w.webContents.capturePage(clip)).toPNG());
    console.log('PASS capped heal receipt');
    return;
  }
  if(process.argv.includes('--defense')){
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,conditions:[...c.compendium.conditions.filter(d=>d.id!=='cond-escudo-arcano'),{id:'cond-escudo-arcano',name:'Escudo',modifiers:[{target:'defense',value:12}]}]},characters:c.characters.map((h,i)=>i===1?{...h,ownerPlayerId:'reactor',knownAbilityIds:[],customAbilities:[{id:'barrier',name:'Escudo Arcano',arcaneShieldReaction:true,actionType:'Reação',costMp:3},{id:'dodge',name:'Esquiva Sobrenatural',actionType:'Reação'}]}:h)}))");
    const other=await open('player','reactor');
    await until(()=>other.run("table.myCharacter?.mp===6 && table.myCharacter.customAbilities[0]?.id==='barrier'"),'defender ready');
    if(process.argv.includes('--retry-guard')){
      await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inspirationPoints:1})}))");
      await until(()=>run("table.myCharacter.inspirationPoints===1"),'attack inspiration');
    }
    const split=process.argv.includes('--split');
    if(split){
      await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,tempHp:1,damageResistances:['Gelo'],damageVulnerabilities:['Fogo']}:h)}))");
      await until(()=>run("table.campaign.characters[1].tempHp===1"),'split defenses');
    }
    await run("Math.random=()=>0.7;{const c=table.campaign,m=c.maps.find(m=>m.id===c.activeMapId),a=c.characters[0];table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Lâmina de Inverno',attackFormula:'1d20+6',damageFormula:'2d6+4',damageType:'"+(split?'Gelo + Fogo':'Gelo')+"',range:'1m',actionCost:'Padrão',costMp:0,diceSkin:'gold'},m.tokens[1]);}void 0");
    await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'ready');
    await run("table.rollDuelAttack()");
    await until(()=>other.run("document.querySelectorAll('.duel-defense button:enabled').length===3"),'both options');
    const base=await other.run("table.activeDuel.defenderDefense");
    const info=await other.run("document.querySelector('.duel-defense').innerText");
    console.log(info);
    assert.ok(info.includes(String(base+12))&&info.includes('Bloqueia')&&info.includes('6–16')&&info.includes('3–8'));
    assert.equal(await run("!!document.querySelector('.duel-defense')"),false);
    await run("table.dismissDuelReaction();table.rollDuelDamage()");
    await wait(180);
    assert.equal(await gm.run("table.activeDuel.defenderReactionDismissed"),false);
    const clip=await other.run("(()=>{const r=document.querySelector('.duel-defense').getBoundingClientRect();return {x:Math.floor(r.left)-12,y:Math.floor(r.top)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24}})()");
    await other.w.webContents.capturePage();await wait(200);
    assert.ok(await other.run("Array.from(document.querySelectorAll('.duel-defense button')).every(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})"),'all reactions visible and clickable');
    fs.writeFileSync('release/previews/duelo38.png',(await other.w.webContents.capturePage()).resize({width:760}).toPNG());
    fs.writeFileSync('release/previews/defesa38.png',(await other.w.webContents.capturePage(clip)).toPNG());
    if(process.argv.includes('--impact-detail')){
      await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,tempHp:1,damageResistances:['Gelo']}:h)}))");
      await until(()=>other.run('table.myCharacter.tempHp===1'),'ward acquired');
    }
    if(process.argv.includes('--dodge')){
      await other.run("document.querySelector('[data-guard=dodge]').click()");
      await until(()=>run("table.activeDuel.reactionUncannyDodgeApplied"),'dodge committed');
      const panel="document.querySelector('.duelist:last-child').innerText";
      const before=await run(panel);
      await Promise.all([gm.run('table.rollDuelDamage()'),run('table.rollDuelDamage()')]);
      await until(()=>run("table.activeDuel?.phase==='rolling-damage'"),'dice animation');
      assert.equal(await run(panel),before);
      assert.equal(await run("!!document.querySelector('.duel-net, .duel-receipt button')"),false);
      for(const client of [gm,player,other]){
        await until(()=>client.run("table.activeDuel.phase==='damage-result'"),'damage settled');
        const state=await client.run("(()=>{const d=table.activeDuel;return [d.damageRolledDice.map(die=>die.value),d.damageTotal,table.campaign.characters[1].mp,table.campaign.combatLog.filter(e=>e.id==='defense-'+d.id).length]})()");
        assert.equal(state[0].length,2);
        assert.equal(state[1],Math.floor((state[0][0]+state[0][1]+4)/2));
        assert.equal(state[2],6);
        assert.equal(state[3],1);
        console.log('Dodge',state);
      }
      assert.equal(await run(panel),before);
      assert.equal(await run("document.querySelector('.duel-impact').dataset.tone"),'neutral');
      const amount=await gm.run('table.activeDuel.damageTotal');
      const identity=await gm.run('table.activeDuel.id');
      const receipt="table.campaign.combatLog.find(e=>e.eventId==="+JSON.stringify(identity)+"&&e.vitality)?.vitality";
      assert.equal(await gm.run(receipt),undefined);
      await other.run('table.dismissDuel()');
      await wait(180);
      assert.equal(await gm.run(receipt),undefined);
      await click('.duel-tray .duel-receipt button');
      await until(()=>gm.run("!table.activeDuel && !!"+receipt),'confirmed');
      if(split){
        const ice=Math.round(amount/2),fire=amount-ice;
        const net=await gm.run(receipt);
        for(const user of [other,player]){
          const publicReceipt=receipt.replaceAll('vitality','publicImpact');
          await until(()=>user.run('!!'+publicReceipt),'public receipt');
          assert.deepEqual(await user.run(publicReceipt+'.shares.map(s=>s.after)'),[Math.floor(ice/2),fire*2]);
        }
        assert.equal(net.hpApplied,-(Math.floor(ice/2)+fire*2-1));
        const captureBreakdown=async (selector,name)=>{
          await run("document.querySelector('"+selector+"').scrollIntoView({block:'center'})");
          for(let i=0;i<6;i++){await w.webContents.capturePage();await wait(160)}
          const rect=await run("(()=>{const b=document.querySelector('"+selector+"').getBoundingClientRect();return {x:Math.floor(b.left)-3,y:Math.floor(b.top)-3,width:Math.ceil(b.width)+6,height:Math.ceil(b.height)+6}})()");
          assert.ok(await run("Array.from(document.querySelectorAll('.damage-shares')).every(b=>b.scrollWidth<=b.clientWidth+1)"));
          fs.writeFileSync('release/previews/'+name+'.png',(await w.webContents.capturePage(rect)).toPNG());
        };
        await run("window.chatTest=true;table.setSecretRoll(true)");
        await until(()=>run("!!document.querySelector('details.duel-receipt')"),'history detail');
        if(process.argv.includes('--history-split'))await wait(2400);
        await run("document.querySelector('details.duel-receipt').closest('details.chronicle-event:not([open])')?.querySelector('summary').click()");
        await click('details.duel-receipt summary');
        await until(()=>run("!!document.querySelector('details.duel-receipt[open] .damage-shares strong')?.offsetWidth"),'open receipt');
        if(process.argv.includes('--history-split'))await captureBreakdown('details.duel-receipt','conta134');
        assert.deepEqual(await run("Array.from(document.querySelectorAll('details.duel-receipt .damage-shares strong'),s=>Number(s.innerText))"),[Math.floor(ice/2),fire*2]);
        await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,hideHpFromPlayers:true}:t)}))}))");
        await until(()=>run("!document.querySelector('.damage-shares')"),'private damage');
        console.log('PASS split damage and ward, history and privacy');return;
      }
      if(process.argv.includes('--impact-detail')){
        const net=await gm.run(receipt);
        assert.equal(net.affinity,'resistant');
        assert.equal(net.amount,amount);
        assert.equal(-net.hpApplied,Math.floor(net.amount/2)-1);
        for(const c of [other,player]){
          assert.equal(await c.run("table.campaign.combatLog.some(e=>!!e.vitality)"),false);
        }
        const hp=await run("table.campaign.characters[1].hp");
        await gm.run("table.applyDamage('t1',2,false);void 0");
        await until(()=>run("table.campaign.characters[1].hp==="+(hp-2)),'another hit');
        assert.deepEqual(await gm.run(receipt),net);
        await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,hideHpFromPlayers:true}:t)}))}))");
        await until(()=>run("!table.campaign.combatLog.some(e=>e.eventTargetId==='t1'&&e.publicImpact)"),'hide hp');
        console.log('PASS receipt and hidden values');
      }
      console.log('PASS dodge with competing damage rolls on three clients');
      return;
    }
    await Promise.all([gm.run("table.triggerDuelShieldReaction()"),other.run("document.querySelector('[data-guard=shield]').click()")]);
    for(const client of [gm,player,other])await until(()=>client.run("table.activeDuel.reactionShieldApplied && !table.activeDuel.hitSuccess && table.campaign.characters[1].mp===3 && !table.campaign.combat.combatants[1].reactionAvailable && table.campaign.combatLog.filter(e=>e.id==='defense-'+table.activeDuel.id).length===1"),'shared shield');
    if(process.argv.includes('--retry-guard')){
      await until(()=>run("document.querySelector('.inspire-attack')?.innerText.includes('Escudo Arcano')"),'shield reminder');
      await run("Math.random=()=>.74;document.querySelector('.inspire-attack button').click()");
      for(const user of [gm,player,other]){
        await until(()=>user.run("table.activeDuel?.phase==='attack-result'&&table.activeDuel.inspiredAttacks?.length===1"),'second result');
        assert.deepEqual(await user.run("[table.activeDuel.defenderDefense,table.activeDuel.hitSuccess,table.campaign.characters[1].mp,table.campaign.characters[0].inspirationPoints]"),[27,false,3,0]);
      }
      console.log('PASS inspiration preserves defense, no second shield debit');return;
    }
    await verdictShot('escudo133');
    assert.match(await run("document.querySelector('.attack-verdict').textContent"),/Escudo Arcano.*Falt(aram|ou)/);
    console.log('PASS edited shield, dodge preview, attacker blocked and simultaneous defense');
    return;
  }
  if(process.argv.includes('--labels')){
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,darknessEnabled:false,fogEnabled:false}))}))");
    const separated="(()=>{const [a,b]=Array.from(document.querySelectorAll('.map-label'),l=>l.getBoundingClientRect());return !!b&&a.width>0&&b.width>0&&(a.right<=b.left||a.bottom<=b.top||b.bottom<=a.top)})()";
    await until(()=>run(separated),'turn and neighbour labels');
    await gm.run("table.applyDamage('t0',7,false);table.applyDamage('t1',12,false);void 0");
    await until(()=>run("document.querySelectorAll('.v-impact-figure').length===2"),'parallel impacts');
    const clip=await run("(()=>{const r=document.querySelector('[data-voice-anchor=t0]').getBoundingClientRect();return {x:Math.floor(r.x)-210,y:Math.floor(r.y)-114,width:520,height:224}})()");
    await w.webContents.capturePage();
    await wait(330);
    fs.writeFileSync('release/previews/placas37.png',(await w.webContents.capturePage(clip)).toPNG());
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>({...t,y:0}))}))}))");
    await until(()=>run("document.querySelector('[data-voice-anchor=t0]').style.top==='0px' && "+separated),'upper edge');
    assert.ok(await run("document.querySelectorAll('.v-impact-figure').length===2 && Array.from(document.querySelectorAll('.v-impact-figure')).every(e=>e.getBoundingClientRect().top>e.closest('.map-miniature').getBoundingClientRect().bottom)"));
    console.log('PASS neighbour names, turn, hits and top edge');
    return;
  }
  if(process.argv.includes('--cluster')){
    await gm.run(`table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,darknessEnabled:false,fogEnabled:false,
      tokens:Array.from({length:6},(_,i)=>({...m.tokens[i%2],x:9+i%3,y:5+Math.floor(i/3),id:'t'+i,
        ...(i<2?{}:{name:['Ossário','Vulto','Runa','Lobo'][i-2],referenceId:'mon-esqueleto',type:'monster',hp:30,maxHp:30,faction:'enemy',isHidden:false})}))})}))`);
    await until(()=>run("document.querySelectorAll('.map-miniature').length===6"),'six visible tokens');
    await wait(500);
    await gm.run("for(let i=0;i<6;i++)table.applyDamage('t'+i,10+i,false);void 0");
    await until(()=>run("document.querySelectorAll('.v-impact-value').length===6"),'six impacts');
    await wait(220);
    const rects=await run("Array.from(document.querySelectorAll('.v-impact-value,.map-label,.map-miniature,.initiative-rail,.hud-dock-shell'),e=>{const {left,right,top,bottom}=e.getBoundingClientRect();return {left,right,top,bottom,hit:e.matches('.v-impact-value'),name:e.classList[0]}})");
    await shot('impactos43',120);
    const crop=await w.webContents.capturePage({x:420,y:200,width:470,height:300});
    fs.writeFileSync('release/previews/grupo43.png',crop.toPNG());
    for(const a of rects.filter(b=>b.hit))for(const b of rects)if(a!==b)
      assert.ok(a.left>=b.right||a.right<=b.left||a.bottom<=b.top||a.top>=b.bottom,JSON.stringify({a,b}));
    assert.ok(await run("(()=>{const token=document.querySelector('[data-voice-anchor=t2]'),value=token.querySelector('.v-impact-list[data-leader] .v-impact-value');if(!value)return false;const t=token.getBoundingClientRect(),v=value.getBoundingClientRect();return v.left>t.right&&v.top<t.bottom&&v.bottom>t.top&&value.textContent.includes('−12')})()"),'upper right target keeps its own side indicator');
    console.log('PASS six simultaneous damage figures clear of tokens, labels and HUD');
    return;
  }
  if(process.argv.includes('--damage-type')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,tempHp:3}),maps:c.maps.map(m=>({...m,darknessEnabled:false,fogEnabled:false,tokens:m.tokens.map(t=>t.id==='t1'?{...t,x:6}:t)}))}))");
    await until(()=>run("table.myCharacter.tempHp===3"),'ward ready');
    await gm.run("table.applyDamage('t0',2,false);void 0");
    await until(()=>run("document.querySelector('.v-impact-list')?.textContent.includes('Absorvido')"),'first impact');
    await wait(160);
    await gm.run("table.applyDamage('t0',8,false);table.applyDamage('t1',12,false);void 0");
    await until(()=>run("document.querySelectorAll('.v-impact-value').length===3"),'two targets, three impacts');
    assert.deepEqual(await run("Array.from(document.querySelectorAll('[data-voice-anchor=t0] .v-impact-value'),e=>e.textContent)"),['Absorvido −2 PV temporários','−7 PV−1 PV temporários']);
    assert.equal(await run("document.querySelector('[data-voice-anchor=t1] .v-impact-figure').textContent"),'−12');
    // Hidden Electron windows pause CSS transitions. Sample a deterministic frame after the lift.
    await run("for(const el of document.querySelectorAll('.v-impact-lane'))for(const a of el.getAnimations({subtree:true})){a.pause();a.currentTime=690}void 0");
    await wait(150);
    const lanes=await run("Array.from(document.querySelectorAll('[data-voice-anchor=t0] .v-impact-value'),el=>{const r=el.getBoundingClientRect();return [r.y,r.bottom]})");
    assert.ok(lanes[0][1]<=lanes[1][0],JSON.stringify(lanes));
    // A wrapped note may be taller than the amount and shield combined.
    await run("(()=>{const note=document.createElement('small');note.textContent='Proteção parcial concedida por um aliado próximo';document.querySelector('[data-voice-anchor=t0] .v-impact-lane:last-child .v-impact-value').append(note)})()");
    await until(()=>run("(()=>{const list=document.querySelector('[data-voice-anchor=t0] .v-impact-list');return list&&parseFloat(list.style.getPropertyValue('--impact-lift'))>list.lastElementChild.offsetHeight})()"),'note measured');
    await run("for(const el of document.querySelectorAll('.v-impact-lane'))for(const a of el.getAnimations())a.finish();void 0");
    assert.ok(await run("(()=>{const [previous,current]=Array.from(document.querySelectorAll('[data-voice-anchor=t0] .v-impact-value'),v=>v.getBoundingClientRect());return previous.bottom<=current.top})()"),'multiline impact separated');
    await run("document.querySelector('[data-voice-anchor=t0] .v-impact-value small:last-child')?.parentElement?.querySelector('small:not(.v-impact-ward)')?.remove()");
    await w.webContents.capturePage();
    await wait(250);
    assert.ok(await run("(()=>{const [a,b]=Array.from(document.querySelectorAll('.map-label'),l=>l.getBoundingClientRect());return a.right<=b.left||a.bottom<=b.top||b.bottom<=a.top})()"),'labels separated during movement');
    await shot('dano-mesa',350);
    await until(()=>run("document.querySelectorAll('.v-impact-value').length===0"),'impacts expire');
    assert.ok(await run('!!table.myCharacter'));
    const wounded=await run('table.myCharacter.hp');
    await gm.run("table.applyDamage('t0',1,true);table.applyDamage('t0',2,true);table.applyDamage('t0',3,true);table.applyDamage('t1',4,true);void 0");
    const newest="document.querySelector('[data-voice-anchor=t0] .v-impact-lane:last-child .v-impact-figure')?.textContent";
    await until(()=>run(newest+"==='+1' && document.querySelector('[data-voice-anchor=t1] .v-impact-figure')?.textContent==='+4'"),'independent simultaneous heals');
    await until(()=>run('table.myCharacter.hp==='+ (wounded+6)),'all HP before the last beat');
    assert.notEqual(await run(newest),'+3');
    await until(()=>run(newest+"==='+2'"),'second beat');
    await until(()=>run(newest+"==='+3'"),'third beat');
    await until(()=>run("table.floatingVfx.length===0"),'burst cleared');
    await gm.run("table.applyDamage('t0',1,false);table.applyDamage('t0',2,false);void 0");
    await until(()=>run(newest+"==='−1'"),'pending burst');
    await run("table.setInLobby(true);void 0");
    await wait(650);
    assert.equal(await run("table.floatingVfx.length"),0,'no delayed values after leaving the table');
    console.log('PASS successive hits, temporary HP, parallel targets and three separate healing beats');
    return;
  }
  if(process.argv.includes('--outcomes')){
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>({...h,concentratingSpell:i?null:'Voo',tempHp:i?0:2,inspirationPoints:0})),maps:c.maps.map(m=>({...m,darknessEnabled:false,fogEnabled:false,tokens:m.tokens.map(t=>({...t,hideHpFromPlayers:t.id==='t1'}))}))}))");
    await until(()=>run("table.myCharacter.concentratingSpell==='Voo'&&document.querySelector('[data-voice-anchor=t1]')"),'both tokens');
    await gm.run("table.startTacticalSavePrompt({kind:'aoe',title:'Vento cortante',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:12,damageFormula:'6',damageType:'Frio',halfOnSuccess:true,tokens:table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.slice(0,2)})");
    await until(()=>run("table.activeSavePrompt?.title==='Vento cortante'"),'save window');
    await until(()=>run("document.querySelector('.turn-wait')?.textContent.includes('Salvaguarda')"),'save turn guard');
    await click('[aria-keyshortcuts=Space]');
    assert.equal(await run('table.campaign.combat.currentTurnIndex'),0);
    await run("table.rollSavePromptTarget('t0')");
    await until(()=>run('!!table.pendingManualRoll'),'roll save');
    await run("Math.random=()=>0.01;table.executeManualRoll('normal');void 0");
    await until(()=>gm.run("table.activeSavePrompt?.targets[0].applied"),'first applied');
    await gm.run("Math.random=()=>.99;table.rollAllPendingSaveTargets();void 0");
    await until(()=>run("table.activeSavePrompt?.kind==='concentration'"),'follow-up');
    await until(()=>run("document.querySelector('.turn-wait')?.textContent.includes('Concentração')"),'focus turn guard');
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));void 0");
    assert.equal(await run('table.campaign.combat.currentTurnIndex'),0);
    assert.equal(await run("document.querySelectorAll('.outcome-mark').length"),0);
    await run("table.dismissSavePrompt()");
    await until(()=>run("!table.activeSavePrompt&&document.querySelectorAll('.outcome-mark').length===2"),'both outcomes');
    const read="Array.from(document.querySelectorAll('.outcome-mark'),m=>m.getAttribute('aria-label'))";
    await until(()=>run("!!document.querySelector('.outcome-mark [data-focus=lost]')"),'concentration verdict');
    assert.equal(await run('table.campaign.combatLog.some(e=>e.vitality)'),false);
    assert.equal(await run("table.campaign.combatLog.some(e=>e.eventTargetId==='t1'&&(e.publicLoss||e.detail||e.actualDamage))"),false);
    const marks=await run(read);
    console.log('map after concentration',marks);
    assert.match(marks[0],/Falhou.*−4 PV.*−2 PV temporários.*Perdeu a concentração/);
    assert.equal(marks[1],'Passou na salvaguarda');
    await click('div.v-chronicle-toggle button');
    await click('.chronicle-event summary');
    const before=await run('JSON.stringify([table.campaign.characters,table.campaign.combatLog,table.campaign.rollLog])');
    await click('.chronicle-review');
    assert.deepEqual(await run(read),marks);
    assert.equal(await run("document.querySelectorAll('.outcome-mark[data-review=true]').length"),2);
    assert.equal(await gm.run("!!document.querySelector('.outcome-mark[data-review=true]')"),false);
    assert.equal(await run("document.querySelectorAll('.chronicle-vitals').length"),1);
    await wait(2200);
    await shot('resultado-area',260);
    assert.equal(await run('JSON.stringify([table.campaign.characters,table.campaign.combatLog,table.campaign.rollLog])'),before);
    await wait(6700);
    assert.equal(await run("document.querySelectorAll('.outcome-mark').length"),0);
    console.log('PASS partial ward, concealed HP, losses after queued concentration, private review and expiry');
    const hpBefore=await run("table.myCharacter.hp");
    await gm.run("table.runGmCommand({kind:'correct',entryId:table.campaign.combatLog.find(e=>e.eventTargetId==='t0'&&e.category==='damage').id,revision:0,amount:3})");
    await until(()=>run("table.myCharacter.hp==="+(hpBefore+3)),'corrected HP');
    await click('.chronicle-review');
    assert.match((await run(read))[0],/−1 PV.*−2 PV temporários.*Perdeu a concentração/);
    assert.equal(await run("table.myCharacter.concentratingSpell"),null);
    assert.equal(await run("document.querySelector('.chronicle-vitals').innerText.includes('−1 PV')"),true);
    assert.equal(await run("table.campaign.combatLog.some(e=>e.vitality)"),false);
    console.log('PASS GM correction refreshes player review without replaying concentration');
    return;
  }
  if(process.argv.includes('--creature-sheet')){
    await gm.run("window.watchMap=true;window.testSheet=true;table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},npcs:[{...c.npcs[0],id:'seer',name:'Vidente das Cinzas',maxHp:30,hp:30,defense:14,attributes:{int:18},mp:3,maxMp:3,combatEnabled:true,revealedToPlayers:true,attacks:[{name:'Fagulha',sourceAbilityId:'spark',attackBonus:6,damageFormula:'1d6 + @int',damageType:'Fogo',range:'12m'},{name:'Névoa de gelo',aoeShape:'sphere',aoeSizeMeters:6,attackBonus:0,damageFormula:'2d6',damageType:'Gelo',range:'12m',saveSkillId:c.compendium.skills[0].id,saveDcFormula:'14'},{name:'Luar',damageType:'Cura',damageFormula:'1d8 + @int',attackBonus:0,range:'9m'},{name:'Medo',damageType:'',damageFormula:'',attackBonus:0,applyConditionId:'cond-amedrontado',range:'9m'}]}],compendium:{...c.compendium,abilities:[...c.compendium.abilities,{id:'spark',name:'Fagulha',costMp:3,attackFormula:'1d20 + @int',damageFormula:'1d6 + @int',damageType:'Fogo',range:'12m',actionType:'Padrão'}]},maps:c.maps.map(m=>({...m,tokens:[...m.tokens,...[1,2].map(i=>({...m.tokens[1],type:'npc',id:'seer'+i,name:'Vidente #'+i,referenceId:'seer',x:4+i,y:2,activeConditionIds:[]}))]}))}))");
    await until(()=>run("table.campaign.npcs[0]?.id==='seer'"),'seer synced');
    const openSheet=async()=>{
      await gm.run("sheet({kind:'npc',id:'seer',tokenId:'seer2'})");
      await until(()=>gm.run("!!document.querySelector('[aria-label^=\"Ficha de Vidente\"]')"),'sheet open');
    };
    await openSheet();
    const ctrl=text=>"[...document.querySelectorAll('[role=dialog] button')].find(b=>b.innerText.includes('"+text+"'))";
    const field=async(label,v,blur=true)=>{
      await gm.run("(()=>{const el=[...document.querySelectorAll('input')].find(e=>e.ariaLabel==='"+label+"');el.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'"+v+"');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
      if(blur)await gm.run("document.activeElement.dispatchEvent(new FocusEvent('focusout',{bubbles:true}));document.activeElement.blur()");
    };
    const pair="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.filter(t=>t.referenceId==='seer')";
    const initial=await gm.run(pair+".map(t=>t.hp)");
    await field('PV máximos da ficha',4,false);
    assert.deepEqual(await gm.run(pair+".map(t=>t.hp)"),initial);
    await field('PV máximos da ficha',45);
    await until(()=>run(pair+".every(t=>t.maxHp===45)"),'group max committed');
    assert.deepEqual(await run(pair+".map(t=>t.hp)"),initial);
    await field('PV máximos deste token',1);
    await until(()=>gm.run("!!document.querySelector('.creature-stat-warning')"),'HP loss confirmation');
    await gm.run("document.querySelector('.creature-stat-warning button:last-child').click()");
    assert.deepEqual(await gm.run(pair+".map(t=>t.hp)"),initial);
    await field('Mana máxima',1,false);
    assert.equal(await gm.run("table.campaign.npcs[0].mp"),3);
    await field('Mana máxima',3);
    await field('CA deste token',19);
    await until(()=>run(pair+"[1].defense===19 && "+pair+"[0].defense!==19"),'defense per copy');
    await gm.run("document.querySelector('.token-adjust button').click()");
    await until(()=>run(pair+"[1].hp==="+(initial[1]-5)),'damage exact copy');
    assert.equal(await run(pair+"[0].hp"),initial[0]);
    await until(()=>gm.run("table.campaign.combatLog.some(e=>e.vitality?.tokenId==='seer2'&&e.vitality.hpApplied===-5)"),'recorded damage');
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(230)}
    fs.writeFileSync('release/previews/vitals84.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("document.querySelector('.token-adjust button:nth-of-type(2)').click()");
    await until(()=>run(pair+"[1].hp==="+initial[1]),'healing exact copy');
    console.log('PASS HP drafts, clipping warning, AC, damage log and healing scoped to exact NPC');
    await gm.run("document.querySelector('.creature-conditions summary').click()");
    await gm.run(ctrl('Caído')+'.click()');
    for(const client of [gm,player])await until(()=>client.run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.filter(t=>t.referenceId==='seer'&&t.activeConditionIds.includes('cond-caido')).map(t=>t.id).join()==='seer2'"),'condition scoped to seer2');
    const cc=label=>gm.run("[...document.querySelectorAll('.creature-conditions button')].find(b=>b.ariaLabel==='"+label+"').click()");
    await cc('Encerrar Caído');
    await gm.run("table.startCombatFromMap({forceReroll:true})");
    await until(()=>gm.run("!!document.querySelector('.cc-picker input[type=number]')"),'seer initiative');
    await field('Duração em rodadas',2);
    await gm.run(ctrl('Caído')+'.click()');
    const timer="table.campaign.combat.combatants.find(c=>c.tokenId==='seer2')?.effects.find(e=>e.conditionId==='cond-caido')?.remainingRounds";
    await until(()=>run(timer+"===2"),'two rounds');
    await cc('Estender Caído');
    await until(()=>run(timer+"===3"),'extended duration');
    assert.equal(await run(pair+"[0].activeConditionIds.includes('cond-caido')"),false);
    await gm.run("document.querySelector('.creature-conditions').scrollIntoView({block:'center'})");
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(230)}
    fs.writeFileSync('release/previews/conditions85.png',(await gm.w.webContents.capturePage()).toPNG());
    await cc('Tirar prazo de Caído');
    await until(()=>run(timer+"===undefined && "+pair+"[1].activeConditionIds.includes('cond-caido')"),'permanent condition');
    await cc('Encerrar Caído');
    await until(()=>run(pair+"[1].activeConditionIds.length===0"),'condition removed');
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false}}))");
    console.log('PASS individual condition duration, extension, permanent and removal');
    await gm.run(ctrl('Ataques & Poderes')+'.click()');
    await until(()=>gm.run("!!document.querySelector('.repertoire-actions')"),'repertoire');
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(230)}
    fs.writeFileSync('release/previews/creature83.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run(ctrl('Mirar')+'.click()');
    await until(()=>gm.run("table.pendingAttackChoice?.attackerTokenId==='seer2'"),'exact copy');
    assert.equal(await gm.run("table.pendingAttackChoice.damageFormula"),'1d6 + 4');
    assert.equal(await gm.run("table.pendingAttackChoice.attackFormula"),'1d20 + 6');
    await gm.run("table.setPendingAttackChoice(null)");
    assert.equal(await gm.run("table.campaign.npcs[0].mp"),3);
    await openSheet();
    await gm.run(ctrl('Ataques & Poderes')+'.click()');
    await gm.run("document.querySelector('[aria-label^=\"Rolar Luar\"]').click()");
    await until(()=>gm.run("table.pendingManualRoll?.formula==='1d8 + 4'"),'healing dice without attack');
    console.log('PASS exact NPC copy, individual condition, aiming without debit, INT bonus and healing without d20');return;
  }
  if(process.argv.includes('--art')&&!process.argv.includes('--gear')){
    await gm.run("window.gmRoster=true;table.updateCampaign(c=>({...c,combat:{...c.combat,active:false,combatants:[]},characters:c.characters.slice(0,3).map((h,i)=>({...h,hp:[14,5,0][i],mp:i?2:0,tempHp:i?0:4,actionSurgeUsed:true}))}))");
    const press=async sel=>{await until(()=>gm.run("!!document.querySelector("+JSON.stringify(sel)+")"),sel);await gm.run("document.querySelector("+JSON.stringify(sel)+").click()");await wait(110)};
    await press('[title^="Conceder Descanso Curto"]');
    await gm.run("[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Descanso Curto')&&b.innerText.includes('1/3')).click()");
    await until(()=>gm.run("!!document.querySelector('.camp-rest[open]')"),'art window');
    const capture=async name=>{
      for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(230)}
      assert.ok(await gm.run("document.querySelector('.camp-rest').scrollWidth<=document.querySelector('.camp-rest').clientWidth+1"));
      const image=await gm.w.webContents.capturePage();
      if(!reduced)fs.writeFileSync('release/previews/'+name+'.png',image.toPNG());
      return image;
    };
    assert.equal(await gm.run("Promise.all(['camp','moon','forge','keep','ink','astrolabe','filigree'].map(async name=>{const pic=new Image();pic.src='/vignettes/'+name+'.svg';await pic.decode();return pic.naturalWidth>0})).then(all=>all.every(Boolean))"),true);
    const reduced=await gm.run("matchMedia('(prefers-reduced-motion: reduce)').matches");
    if(process.argv.includes('--still'))assert.ok(reduced);
    const bg=await gm.run("getComputedStyle(document.querySelector('.camp-rest header')).backgroundImage");
    assert.ok(bg.includes('camp.svg'),bg);
    const active=await gm.run("document.getAnimations().filter(a=>a.animationName?.startsWith('leaf-')).length");
    assert.equal(active>0,!reduced);
    await capture('fire116');
    const clip=await gm.run("(()=>{const r=document.querySelector('.camp-rest header').getBoundingClientRect();return {x:Math.floor(r.right-175),y:Math.floor(r.top+10),width:140,height:78}})()");
    const a=(await gm.w.webContents.capturePage(clip)).toPNG();
    await wait(580);
    const b=(await gm.w.webContents.capturePage(clip)).toPNG();
    if(!reduced)assert.ok(!a.equals(b),'animated flame');
    await press('.camp-rest nav button:nth-child(2)');
    await capture('moon116');
    gm.w.setContentSize(470,645);
    await capture('compact116');
    console.log('PASS illustrated headers and compact rest', {reduced,active});
    return;
  }
  if(process.argv.includes('--camp')){
    await gm.run(`window.gmRoster=true;table.updateCampaign(c=>({...c,combat:{...c.combat,active:false,combatants:[]},characters:c.characters.slice(0,3).map((h,i)=>({...h,
      hp:i===2?0:4,mp:0,tempHp:i?0:3,concentratingSpell:i?null:'Véu da Aurora',actionSurgeUsed:true,
      resourceTrackers:[{id:'focus',name:'Foco',max:3,current:1,resetOn:'short'}]}))}))`);
    await until(()=>run("table.myCharacter?.hp===4"),'initial HP');
    const gmClick=async sel=>{await until(()=>gm.run('!!document.querySelector('+JSON.stringify(sel)+')'),sel);await gm.run('document.querySelector('+JSON.stringify(sel)+').click()');await wait(130)};
    await click('[title="Pedir Descanso ou Cura ao Mestre"]');
    await run("[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Descanso Curto').click()");
    await until(()=>run("!!document.querySelector('.camp-rest[open]')"),'personal preview');
    assert.match(await run("document.querySelector('.camp-rest').innerText"),/Foco 1 → 3/);
    assert.equal(await gm.run('table.pendingRequests.length'),0);
    await click('.camp-rest footer .rpg-btn-primary');
    await until(()=>gm.run("table.pendingRequests.some(r=>r.type==='short-rest')"),'rest requested');
    const openCamp=async()=>{
      await gmClick('[title^="Conceder Descanso Curto"]');
      await gm.run("[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Descanso Longo')&&b.innerText.includes('100%')).click()");
      await until(()=>gm.run("!!document.querySelector('.camp-rest[open]')"),'group preview');
    };
    await openCamp();
    await gmClick('.camp-rest footer button');
    assert.equal(await gm.run("table.campaign.characters[0].hp"),4);
    await openCamp();
    assert.equal(await gm.run("document.querySelectorAll('.camp-roster input:disabled').length"),1);
    await gmClick('.camp-roster article:nth-child(2) input');
    await gmClick('.camp-roster summary');
    for(let i=0;i<3;i++){await gm.w.webContents.capturePage();await wait(280)}
    fs.writeFileSync('release/previews/camp115.png',(await gm.w.webContents.capturePage()).toPNG());
    await gmClick('.camp-rest footer .rpg-btn-primary');
    await until(()=>run("table.campaign.campRevision===1"),'rest granted');
    for(const cl of [gm,player]){
      assert.deepEqual(await cl.run("table.campaign.characters.map(h=>[h.tempHp,h.resourceTrackers[0].current])"),[[0,3],[0,1],[0,1]]);
      assert.deepEqual(await cl.run("table.campaign.characters.slice(1).map(h=>h.hp)"),[4,0]);
      assert.equal(await cl.run("table.campaign.characters[0].concentratingSpell"),null);
      assert.ok(await cl.run("table.campaign.characters[0].hp>4"));
      assert.equal(await cl.run("table.pendingRequests.length"),0);
      assert.equal(await cl.run("table.activeRestBanner.affectedCount"),1);
      assert.ok(await cl.run("table.campaign.combatLog.at(-1).detail.includes('PV 4 →')"));
    }
    assert.match(await run("table.activeRestBanner.summary"),/PV 4 →/);
    console.log('PASS request preview, cancel, eligible selection, unselected and downed unchanged, shared rest and pending request cleared');
    return;
  }
  if(process.argv.includes('--loot-division')){
    const peer=await open('player','friend');
    await gm.run(`table.updateCampaign(c=>({...c,characters:c.characters.slice(0,2).map((h,i)=>({...h,gold:0,inventory:[],ownerPlayerId:i?'friend':'player'})),
      activeLootChest:{id:'cache',open:true,title:'Cofre da Vigília',gold:11,items:[{id:'sun',itemId:'item-espada-longa',quantity:7}]}}))`);
    const clickGM=async sel=>{await until(()=>gm.run('!!document.querySelector('+JSON.stringify(sel)+')'),sel);await gm.run('document.querySelector('+JSON.stringify(sel)+').click()');await wait(140)};
    await until(()=>peer.run("!!table.myCharacter&&!!document.querySelector('.loot-entry')"),'second player');
    await until(()=>run("!!document.querySelector('.loot-entry')"),'first player');
    assert.equal(await run("!!document.querySelector('.loot-assign')"),false);
    await click('[title^="Minimizar Baú"]');
    await clickGM('.loot-assign');
    await clickGM('.loot-division nav button');
    const values="[...document.querySelectorAll('.loot-quantity input')].map(e=>e.value)";
    assert.deepEqual(await gm.run(values),['4','3']);
    await clickGM('.loot-quantity button');
    assert.deepEqual(await gm.run(values),['3','3']);
    await clickGM('.loot-people .gear-toggle');
    await until(()=>gm.run("!!document.querySelector('.gear-offer[open]')"),'inspect while dividing');
    await clickGM('.gear-offer footer button');
    assert.deepEqual(await gm.run(values),['3','3']);
    for(let i=0;i<3;i++){await gm.w.webContents.capturePage();await wait(280)}
    fs.writeFileSync('release/previews/loot114.png',(await gm.w.webContents.capturePage()).toPNG());
    await clickGM('.loot-division footer .rpg-btn-primary');
    const counts="table.campaign.characters.map(h=>h.inventory.reduce((n,e)=>n+e.quantity,0))";
    for(const cl of [player,peer,gm])await until(()=>cl.run("JSON.stringify("+counts+")==='[3,3]'"),'partial award');
    assert.ok(await run("document.querySelector('[title^=\"Reabrir Baú\"]').innerText.includes('Ver recebidos')"));
    await click('[title^="Reabrir Baú"]');
    await clickGM('.loot-purse .rpg-btn-primary');
    await until(()=>run("document.querySelector('.loot-personal').innerText.includes('6 PO')"),'odd coin');
    assert.ok(await peer.run("document.querySelector('.loot-personal').innerText.includes('5 PO')"));
    await clickGM('.loot-assign');
    await clickGM('.loot-people>div>button:last-child');
    await Promise.all([gm.run("document.querySelector('.loot-division footer .rpg-btn-primary').click()"),peer.run("document.querySelector('.loot-entry .rpg-btn-primary').click()")]);
    for(const cl of [gm,peer,player]){
      await until(()=>cl.run("table.campaign.activeLootChest.items.every(e=>e.claimedBy)"),'competing claims');
      const quantities=await cl.run(counts);
      assert.equal(quantities[0]+quantities[1],7);
      assert.equal(await cl.run("table.campaign.combatLog.filter(e=>e.id.startsWith('loot-cache-')).length"),3);
    }
    assert.equal(await gm.run("!!document.querySelector('.loot-division[open]')"),false);
    console.log('PASS private split, nested comparison, remainder, minimized receipt, odd gold, competing GM and player');
    return;
  }
  if(process.argv.includes('--gear-offer')){
    const peer=await open('player','friend');
    await gm.run(`table.updateCampaign(c=>{
      const item={id:'blade',name:'Lâmina da Alvorada',type:'Arma',weight:2,valueGold:50,description:'A prata guarda o calor do sol.',
        attackFormula:'1d20 + FOR + PROF',damageFormula:'2d6 + FOR',damageType:'Radiante',modifiers:[{target:'defense',value:2}],
        maxCharges:3,rechargeType:'long-rest'};
      return {...c,compendium:{...c.compendium,items:[...c.compendium.items,item]},
        characters:c.characters.map((h,i)=>({...h,ownerPlayerId:i===1?'friend':h.ownerPlayerId,inventory:i?[]:[{id:'old',itemId:'item-espada-longa',quantity:1,equipped:true}]})),
        activeLootChest:{id:'sun',open:true,title:'Relíquias da sentinela',gold:41,items:[{id:'twin',itemId:'blade',quantity:2},{id:'small',itemId:c.compendium.items.find(i=>i.type==='Consumível').id,quantity:1}]}};
    })`);
    const offer='.loot-entry .gear-toggle';
    await click(offer);
    await until(()=>run("!!document.querySelector('.gear-offer[open]')"),'compare chest');
    assert.equal(await run("document.querySelectorAll('.loot-entry .gear-toggle').length"),1);
    assert.ok(await run("document.querySelector('.gear-offer').innerText.includes('Radiante')"));
    assert.equal(await run("!!document.querySelector('.gear-offer select')"),false);
    assert.equal(await gm.run('table.campaign.characters[0].inventory.length'),1);
    assert.equal(await peer.run("!!document.querySelector('.gear-offer')"),false);
    assert.ok(await run("document.querySelector('.gear-offer').innerText.includes('3/3 cargas')"));
    await shot('offer113',700);
    await gm.run("document.querySelector('.loot-entry .gear-toggle').click()");
    await until(()=>gm.run("!!document.querySelector('.gear-offer select')"),'choose hero');
    await gm.run("(()=>{const s=document.querySelector('.gear-offer select');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await until(()=>gm.run("document.querySelector('.gear-offer').innerText.includes('Espaço livre')"),'GM privately switches hero');
    await peer.run("document.querySelector('.loot-entry .rpg-btn-primary').click()");
    for(const client of [player,gm,peer]){
      await until(()=>client.run("!document.querySelector('.gear-offer') && table.campaign.characters[1].inventory.length===2"),'other player got both items');
      assert.equal(await client.run("table.campaign.characters[0].inventory.length"),1);
    }
    await gm.run(`table.updateCampaign(c=>({...c,activeLootChest:null,maps:c.maps.map(m=>{
      const t=m.tokens.find(t=>t.referenceId===c.characters[0].id);
      if(!t)return m;
      return {...m,gmMarkers:[{id:'offer',title:'Espólio solar',x:t.x,y:t.y,kind:'chest',revealed:true,lootItems:[{itemId:'blade',quantity:2}]}]};
    })}))`);
    const marker="document.querySelector('[title^=\"Espólio solar\"]')";
    await until(()=>run('!!'+marker),'treasure marker');
    await run(marker+".dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))");
    await click('.gear-toggle[aria-label="Comparar Lâmina da Alvorada"]');
    await until(()=>run("!!document.querySelector('.gear-offer[open]')"),'map comparison');
    await click('.gear-offer footer button');
    await click('.cache-panel button.cache-all');
    await until(()=>gm.run("table.campaign.characters[0].inventory.length===3"),'map charged units');
    assert.equal(await gm.run("table.campaign.characters[0].inventory.filter(e=>e.equipped).length"),1);
    console.log('PASS private GM and player previews, third client claim, map treasure independent charges, no auto equip');
    return;
  }
  if(process.argv.includes('--gear')){
    await run("window.gearTest=true");
    await gm.run(`table.updateCampaign(c=>{
      const h=c.characters[0];
      const items=['Cimitarra do Vigia','Martelo das Cinzas','Arco da Vigília'].map((name,i)=>({
        id:'gear-'+i,name,type:'Arma',description:'',weight:1,valueGold:1,attackFormula:'1d20 + FOR + PROF',
        damageType:i?'Impacto':'Cortante',damageFormula:i?'1d12 + FOR':'1d6 + FOR',range:'1,5 m',
        modifiers:i?[{target:'attribute',targetId:'for',value:2},{target:'maxHp',value:4}]:[{target:'defense',value:2}],
        weapon:{group:i?'Marcial':'Simples',family:'Teste',properties:[]}
      }));
      return {...c,compendium:{...c.compendium,items:[...c.compendium.items,...items],classes:c.compendium.classes.map(k=>({...k,weaponTraining:['grupo:Simples']}))},
        characters:[{...h,inventory:items.map((it,i)=>({id:'bag-'+i,itemId:it.id,equipped:!i,quantity:1})),
        customAttacks:[{id:'quick',name:'Corte veloz',weaponItemId:items[0].id,attackBonusFormula:'1d20',damageFormula:'1d6',damageType:'Cortante',range:'1,5 m',rarity:'comum'}]},...c.characters.slice(1)]};
    })`);
    const inventory="table.campaign.characters[0].inventory";
    const tab="[...document.querySelectorAll('button[aria-pressed]')].find(b=>b.textContent.includes('Inventário'))";
    await until(()=>run("!!"+tab+" && "+inventory+"[0].id==='bag-0'"),'player inventory');
    await run(tab+".click()");
    if(process.argv.includes('--satchel')){
      await gm.run(`table.updateCampaign(c=>{
        const relic={id:'star',type:'Item Mágico',slot:'amulet',name:'Talismã do Poente',description:'Uma lasca de sol presa em bronze.',weight:0.2,valueGold:32,maxCharges:4,rechargeType:'short-rest',grantedAbilityId:'ember'};
        const letter={id:'mail',type:'Carta',name:'Carta de Lyria',description:'A cera azul traz a marca da lua.',weight:0,valueGold:0};
        const add=['star','item-pocao-cura','mail','star'].map((itemId,i)=>({id:'piece'+i,itemId,quantity:i===1?3:1,equipped:!i,chargesRemaining:i?0:3,customNotes:i===3?'Relíquia de Íris':''}));
        return {...c,compendium:{...c.compendium,items:[...c.compendium.items,relic,letter],abilities:[...c.compendium.abilities,{...c.compendium.abilities[0],id:'ember',name:'Luz de Âmbar'}]},
          characters:c.characters.map((h,i)=>i?h:{...h,inventory:[...add,...h.inventory]})};
      })`);
      await until(()=>run("document.querySelectorAll('.satchel-row').length===7"),'mixed inventory');
      const snap=await gm.run(inventory);
      const list=()=>run("[...document.querySelectorAll('.satchel-name')].map(b=>b.textContent)");
      const filter=label=>click('.satchel-tabs [aria-label="'+label+'"]');
      const reset=()=>click('.satchel [aria-label="Limpar filtros"]');
      const find=async text=>run("(()=>{const el=document.querySelector('.satchel input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(text)+");el.dispatchEvent(new Event('input',{bubbles:true}))})()");
      await run("document.querySelector('.armory-pack').scrollIntoView({block:'start'})");
      for(let n=0;n<5;n++){await player.w.webContents.capturePage();await wait(210)}
      const rect=await run("(()=>{const b=document.querySelector('.armory-pack').getBoundingClientRect();return {x:Math.floor(b.x)-6,y:Math.floor(b.y)-6,width:Math.ceil(b.width)+12,height:Math.ceil(b.height)+12}})()");
      fs.writeFileSync('release/previews/pack125.png',(await player.w.webContents.capturePage(rect)).toPNG());
      await filter('Cartas');
      assert.deepEqual(await list(),['Carta de Lyria']);
      assert.doesNotMatch(await run("document.querySelector('.satchel-row').innerText"),/Anel|Equipar/);
      if(process.argv.includes('--desk')){
        await gm.run("window.watchMap=true;window.rollEditor=true;table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='mail'?{...i,letterText:'O sino toca à meia-noite.'}:i)}}))");
        const press=async (selector,name)=>{
          const target="[...document.querySelectorAll("+JSON.stringify(selector)+")].find(e=>e.textContent.includes("+JSON.stringify(name)+"))";
          await until(()=>gm.run("!!"+target),name);
          await gm.run(target+'.click()');await wait(160);
        };
        const desk=name=>press('.letter-desk button',name);
        await press('.book-tabs button','Itens & Armas');
        await press('[aria-label="Carta de Lyria"]','Carta de Lyria');
        await press('button','Editar entrada');
        await desk('Criar rascunho');
        const write=message=>gm.run("(()=>{const el=document.querySelector('.letter-desk textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,"+JSON.stringify(message)+");el.dispatchEvent(new Event('input',{bubbles:true}))})()");
        const story='Ragnar,\n\nO sino da capela rachou. Quando ouvir a primeira badalada, saia pela passagem atrás do altar. A segunda é uma armadilha.\n\n— Lyria';
        await write(story);
        await gm.run("document.querySelector('.letter-desk').scrollIntoView({block:'center'})");
        for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(190)}
        const rect=await gm.run("(()=>{const b=document.querySelector('.letter-desk').getBoundingClientRect();return {x:Math.floor(b.x)-5,y:Math.floor(b.y)-5,width:Math.ceil(b.width)+10,height:Math.ceil(b.height)+10}})()");
        fs.writeFileSync('release/previews/desk127.png',(await gm.w.webContents.capturePage(rect)).toPNG());
        assert.ok(await gm.run("document.querySelector('.desk-info').textContent.includes(table.campaign.characters[0].name)"));
        await desk('Ver como jogador');
        assert.equal(await gm.run("document.querySelector('.missive article').textContent"),story);
        assert.equal(await run("!!document.querySelector('.missive')"),false);
        await click('.satchel-row button[title^="Abrir e ler"]');
        const read=()=>run("document.querySelector('.missive article').textContent");
        assert.equal(await read(),'O sino toca à meia-noite.');
        await press('.missive button','Voltar à escrita');
        await press('.editor-pages nav button','Equipamento');
        await press('.editor-pages nav button','Identidade');
        assert.equal(await gm.run("document.querySelector('.letter-desk textarea').value"),story);
        await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='mail'?{...i,letterText:'Texto novo',valueGold:12}:i)}}))");
        await until(async()=>(await read())==='Texto novo','updated letter');
        assert.ok(await gm.run("document.querySelector('.desk-apply').disabled"));
        await desk('Ler versão atual');
        assert.equal(await gm.run("document.querySelector('.missive article').textContent"),'Texto novo');
        await press('.missive button','Voltar à escrita');
        await desk('Manter meu rascunho');
        await desk('Aplicar a todas');
        await until(async()=>(await read())===story,'applied to player');
        assert.equal(await run("table.campaign.compendium.items.find(i=>i.id==='mail').valueGold"),12);
        await desk('Criar rascunho');await write('Descartar esta versão');
        await desk('Descartar');await desk('Descartar rascunho');
        assert.equal(await gm.run("document.querySelector('.letter-desk textarea').value"),story);
        await write('Edição direta');
        await until(async()=>(await read())==='Edição direta','direct edit');
        assert.deepEqual(await gm.run(inventory),snap);
        console.log('PASS GM draft, private preview, current holders, remount, conflict, apply, discard and live editing');return;
      }
      if(process.argv.includes('--letter')){
        const readLetter='.satchel-row button[title^="Abrir e ler"]';
        await click(readLetter);
        const body=()=>run("document.querySelector('.missive article').textContent");
        assert.equal(await body(),'A cera azul traz a marca da lua.');
        await click('.missive footer button');
        const story=['Ragnar,','A última balsa parte ao cair da noite. O barqueiro vai pedir duas moedas. Dê a ele só uma.','Guarde a outra para a travessia de volta. Se ouvir o sino de Íris, apague a lanterna e espere.','Na margem leste, procure a casa de janelas verdes. Há uma chave sob o terceiro degrau.','Quando o rio baixar, siga as marcas de carvão até a ponte velha.','A guarda trocou de turno. Não use a estrada.','Deixei o mapa no forro do seu casaco.','Íris sabe onde encontrar os outros.','— Lyria'].join('\n\n');
        await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='mail'?{...i,letterText:"+JSON.stringify(story)+",imageUrl:'/vignettes/keep.svg'}:i)}}))");
        await until(()=>run("!!table.campaign.compendium.items.find(i=>i.id==='mail').letterText"),'letter body update');
        await click(readLetter);
        assert.equal(await body(),story);
        assert.equal(await gm.run("!!document.querySelector('.missive')"),false);
        const captureLetter=async name=>{
          for(let i=0;i<4;i++){await player.w.webContents.capturePage();await wait(195)}
          const box=await run("(()=>{const d=document.querySelector('.missive');const b=d.getBoundingClientRect();return {x:Math.floor(b.x)-5,y:Math.floor(b.y)-5,width:Math.ceil(b.width)+10,height:Math.ceil(b.height)+10}})()");
          fs.writeFileSync('release/previews/'+name+'126.png',(await player.w.webContents.capturePage(box)).toPNG());
        };
        await captureLetter('letter');
        await click('.missive-print');
        await until(()=>run("!!document.querySelector('.lens-sheet img')?.naturalWidth"),'illustration');
        await click('.lens-controls [title^=Ampliar]');
        assert.equal(await run("document.querySelector('.lens-controls output').textContent"),'140%');
        await click('.clue-lens header button');
        await click('.missive [aria-label="Leitura noturna"]');
        await click('.missive [aria-label="Aumentar letra"]');
        await run("(()=>{const el=document.querySelector('.missive input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'iris');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
        await click('.missive [aria-label="Próxima"]');
        assert.equal(await run("document.querySelector('.missive output').textContent"),'2/2');
        assert.equal(await body(),story);
        assert.equal(await run("document.querySelector('.missive mark[data-current=true]').textContent"),'Íris');
        await captureLetter('night');
        const pos=()=>run("document.querySelector('.missive-page').scrollTop");
        assert.ok(await pos()>0);
        const esc=()=>run("document.querySelector('.missive input').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
        await esc();await wait(160);
        assert.equal(await run("document.querySelectorAll('.missive mark').length"),0);
        const y=await pos();assert.ok(y>0);
        await esc();await wait(130);await click(readLetter);
        await wait(450);
        assert.ok(Math.abs(await pos()-y)<3,'saved reading position');
        assert.equal(await run("document.querySelector('.missive').dataset.paper"),'night');
        player.w.setContentSize(395,420);await wait(550);await player.w.webContents.capturePage();await wait(220);
        assert.ok(await run("(()=>{const el=document.querySelector('.missive');return el.scrollWidth<=el.clientWidth+1&&el.querySelector('footer').getBoundingClientRect().bottom<=innerHeight&&el.querySelector('.missive-page').clientHeight>70})()"));
        await click('.missive footer button');
        await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,items:c.compendium.items.map(i=>i.id==='mail'?{...i,letterText:'☀️ O selo de Íris'}:i)}}))");
        await until(()=>run("table.campaign.compendium.items.find(i=>i.id==='mail').letterText.startsWith('☀')"),'revised letter');
        await click(readLetter);
        await run("(()=>{const el=document.querySelector('.missive input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'iris');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
        await until(()=>run("document.querySelector('.missive mark')?.textContent==='Íris'"),'match after variation selector');
        await click('.missive footer button');
        assert.deepEqual(await gm.run(inventory),snap);
        console.log('PASS private letter, fallback, attached illustration, lens, accents, resume, night mode and narrow window');return;
      }
      await filter('Consumíveis');
      assert.equal((await list()).length,1);
      await filter('Acessórios');
      for(let i=0;i<4;i++){await player.w.webContents.capturePage();await wait(170)}
      fs.writeFileSync('release/previews/charges125.png',(await player.w.webContents.capturePage(rect)).toPNG());
      assert.equal((await list()).length,2);
      await click('.satchel-search button:nth-of-type(2)');
      await click('.satchel-search button:nth-of-type(3)');
      assert.deepEqual(await list(),['Talismã do Poente']);
      assert.match(await run("document.querySelector('.satchel-power').innerText"),/3\/4 cargas/);
      await reset();await find('iris');
      await until(async()=>(await list()).length===1,'note filter');
      assert.match(await run("document.querySelector('.satchel-power').innerText"),/0\/4 cargas/);
      await find('ambar');
      await until(async()=>(await list()).length===2,'power search');
      await reset();await click('.satchel-search button:first-of-type');
      assert.equal((await list()).length,2);
      await reset();
      await run("document.querySelector('.armory-pack').style.width='320px'");
      await wait(200);
      assert.ok(await run("['.satchel-search','.satchel-tabs','.armory-pack-list'].every(sel=>{const el=document.querySelector(sel);return el.scrollWidth<=el.clientWidth+1})"),'narrow inventory');
      assert.deepEqual(await gm.run(inventory),snap);
      console.log('PASS inventory categories, charges per copy, equipped, letters, notes, powers and private filters');return;
    }
    await until(()=>run("document.querySelectorAll('.gear-toggle').length===3"),'three weapons');
    const before=await gm.run(inventory);
    await run("document.querySelectorAll('.gear-toggle')[1].click()");
    await until(()=>run("!!document.querySelector('.gear-comparison')"),'gear comparison');
    const read=()=>run("document.querySelector('.gear-comparison').innerText");
    await click('.anvil button:last-child');
    assert.match(await run("document.querySelector('.gear-comparison .rpg-btn-primary').innerText"),/Arco/);
    await click('.anvil button:last-child');
    assert.match(await run("document.querySelector('.gear-comparison .rpg-btn-primary').innerText"),/Guardar Cimitarra/i);
    await click('.anvil button:first-of-type');
    assert.match(await run("document.querySelector('.gear-comparison .rpg-btn-primary').innerText"),/Arco/);
    await run("const pick=document.querySelector('.anvil select');pick.value='bag-1';pick.dispatchEvent(new Event('change',{bubbles:true}))");
    await until(()=>run("document.querySelector('.gear-comparison .rpg-btn-primary').textContent.includes('Martelo')"),'switch via select');
    for(const value of ['Cimitarra','Martelo','Corte veloz','Ataque indisponível','Desvantagem','PV máximos','Defesa'])assert.ok((await read()).includes(value),await read());
    await run("document.querySelector('.gear-comparison').scrollIntoView({block:'center'})");
    for(let i=0;i<4;i++){await player.w.webContents.capturePage();await wait(280)}
    fs.writeFileSync('release/previews/gear124.png',(await player.w.webContents.capturePage()).toPNG());
    await run("document.querySelector('.gear-comparison').style.width='310px'");
    await wait(330);
    assert.ok(await run("['.anvil','.gear-comparison','.gear-comparison header','.gear-comparison footer'].every(sel=>{const el=document.querySelector(sel);return el.scrollWidth<=el.clientWidth+1})"),'comparison fits a narrow column');
    await run("document.querySelector('.gear-comparison').style.removeProperty('width')");
    const search=async text=>run("(()=>{const input=document.querySelector('.armory-pack-filters input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,"+JSON.stringify(text)+");input.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await search('martelo');
    await until(()=>run("!!document.querySelector('.anvil')&&!document.querySelector('.anvil select')"),'only matching gear');
    assert.match(await read(),/Cimitarra/);
    await search('');
    await until(()=>run("document.querySelectorAll('.anvil option').length===3"),'all alternatives after clearing search');
    assert.deepEqual(await gm.run(inventory),before);
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,classes:c.compendium.classes.map(k=>({...k,weaponTraining:['grupo:Marcial']}))}}))");
    await until(()=>run("document.querySelector('.gear-comparison header>div:first-child').innerText.includes('Desvantagem')"),'live training');
    await run("document.querySelector('.gear-comparison .rpg-btn-primary').click()");
    await until(()=>gm.run(inventory+"[1].equipped && !"+inventory+"[0].equipped"),'equip confirmed');
    await run("document.querySelectorAll('.gear-toggle')[0].click()");
    await until(async()=>/Ataque liberado/.test(await read()),'restored attack');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,hp:0}),maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.referenceId===c.characters[0].id?{...t,hp:0}:t)}))}))");
    await until(()=>run("table.campaign.characters[0].hp===0&&!!document.querySelector('.armory-picker select:disabled')"),'downed hero controls');
    assert.equal(await run("!!document.querySelector('.gear-comparison .rpg-btn-primary')"),false);
    assert.equal(await run("!!document.querySelector('.armory-picker button:disabled')"),true);
    assert.equal(await gm.run(inventory+"[1].equipped"),true);
    console.log('PASS downed hero can inspect without changing equipment');
    console.log('PASS private comparison, GM training refresh, synced equip and linked attacks');
    return;
  }
  if(process.argv.includes('--practice-area')){
    await gm.run("window.watchMap=true;window.rollEditor=true;table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1.5},combat:{...c.combat,active:false},maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,terrainCells:{'9,6':'wall','9,5':'wall','9,4':'wall','3,3':'cover','4,3':'cover'},wallMeta:{},gmMarkers:[],tokens:[{...m.tokens[0],x:5,y:6,faction:'ally'},{...m.tokens[1],x:6,y:5,faction:'ally'},...['Sentinela','Espectro','Guarda'].map((name,i)=>({...m.tokens[1],id:'area-'+i,name,type:'monster',referenceId:c.compendium.monsters[0].id,x:[8,10,7][i],y:[7,6,9][i]}))]}),compendium:{...c.compendium,abilities:[{...c.compendium.abilities[0],id:'blast',name:'Véu de Gelo',category:'Magia',actionType:'Padrão',range:'6m',isTeleport:false,aoeShape:'sphere',aoeSizeMeters:9,aoeTargetFilter:'exclude-caster',damageType:'Frio',damageFormula:'2d8',attackFormula:'',saveSkillId:'reflexos',saveDcFormula:'16',halfOnSuccess:true,costMp:2,applyConditionId:undefined}]}}))");
    const press=async label=>{
      const q="[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='"+label+"')";
      await until(()=>gm.run("!!"+q),label);await gm.run(q+".click()");await wait(140);
    };
    await press('Editar entrada');await press('Rolagens');await press('Ensaiar habilidade');
    await gm.run("(()=>{const s=document.querySelector('.practice-actor');s.selectedIndex=0;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await press('Posicionar área no mapa');
    const snap="[table.campaign.characters.map(h=>[h.hp,h.mp]),table.campaign.rollLog,table.campaign.combatLog,table.activeSavePrompt,table.activeDuel,table.pendingAttackChoice]";
    const before=await run(snap);
    const move=async(x,y)=>{await gm.run("(()=>{const svg=document.querySelector('.practice-area svg');const p=new DOMPoint("+x+","+y+").matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,clientX:p.x,clientY:p.y}))})()");await wait(140)};
    await move(7.5,6.5);
    const text=()=>gm.run("document.querySelector('.practice-area').innerText");
    assert.match(await text(),/3 alvos/);
    assert.match(await text(),/Fogo amigo/);
    assert.match(await text(),/conjurador\)/);
    assert.match(await text(),/parede\)/);
    await gm.run("document.querySelector('.practice-roll').click()");
    await until(()=>gm.run("document.querySelectorAll('.practice-impact').length===3"),'area saves');
    await gm.run("document.querySelector('.practice-area').scrollIntoView({block:'center'})");
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(300)}
    fs.writeFileSync('release/previews/area109.png',(await gm.w.webContents.capturePage()).toPNG());
    const pool={'4,6':'water','5,6':'water','6,6':'water','7,6':'water','7,7':'water','8,7':'water','8,8':'water'};
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,elementalSurfaces:"+JSON.stringify(pool)+"}))}))");
    await until(async()=>/Congelamento em Cadeia/.test(await text()),'preview surface reaction');
    assert.match(await text(),/só terreno/);
    await press('Antes');
    const ice="document.querySelectorAll('.practice-area svg title').length && [...document.querySelectorAll('.practice-area svg title')].filter(t=>t.textContent==='Gelo').length";
    assert.equal(await gm.run(ice),0);
    await press('Depois');
    assert.equal(await gm.run(ice),7);
    await gm.run("document.querySelector('.practice-area').scrollIntoView({block:'center'})");
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(300)}
    fs.writeFileSync('release/previews/surfaces111.png',(await gm.w.webContents.capturePage()).toPNG());
    assert.deepEqual(await run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).elementalSurfaces"),pool);
    await move(14,8);
    assert.match(await text(),/Fora de alcance/);
    assert.equal(await gm.run("document.querySelector('.practice-roll').disabled"),true);
    assert.equal(await gm.run("!!document.querySelector('.practice-impact')"),false);
    await move(9.5,6.5);assert.match(await text(),/bloqueada/);
    await gm.run("document.querySelector('.practice-area input').click()");
    await until(async()=>/para o jogador/.test(await text()),'gm override');
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.map(a=>({...a,aoeShape:'line'}))}}))");
    await press('Posicionar área no mapa');
    await move(8.5,5.5);
    await gm.run("document.querySelector('.practice-area svg').dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true}))");
    await until(async()=>/15°/.test(await text()),'angle');
    assert.deepEqual(await run(snap),before);
    const positions="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.map(t=>[t.id,t.x,t.y,t.hp])";
    const originalPositions=await run(positions);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,fogEnabled:false,elementalSurfaces:{'8,8':'fire'}})),compendium:{...c.compendium,abilities:c.compendium.abilities.map(a=>({...a,isTeleport:true,aoeShape:'sphere',aoeSizeMeters:6,teleportAoeOrigin:'departure'}))}}))");
    await press('Escolher aterrissagem');
    await move(6.5,5.5);
    assert.match(await text(),/ocupado/);
    assert.equal(await gm.run("document.querySelector('.practice-roll').disabled"),true);
    await move(8.5,8.5);
    assert.match(await text(),/partida/);
    assert.match(await text(),/1 alvo/);
    assert.match(await text(),/Lyra/);
    assert.match(await text(),/Fogo · Dano base/);
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.map(a=>({...a,teleportAoeOrigin:'arrival'}))}}))");
    await until(async()=>/chegada/.test(await text()),'move area to arrival');
    assert.match(await text(),/2 alvos/);
    assert.match(await text(),/conjurador\)/);
    await gm.run("document.querySelector('.practice-roll').click()");
    await until(()=>gm.run("document.querySelectorAll('.practice-impact').length===2"),'two at destination');
    await gm.run("document.querySelector('.practice-area').scrollIntoView({block:'center'})");
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(300)}
    fs.writeFileSync('release/previews/arrival110.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.map(a=>({...a,aoeShape:undefined,saveSkillId:'',damageFormula:'',saveDcFormula:'',damageType:''}))}}))");
    await press('Escolher aterrissagem');
    await move(8.5,8.5);
    assert.match(await text(),/Destino livre/);
    assert.equal(await gm.run("!!document.querySelector('.practice-roll')"),false);
    assert.deepEqual(await run(positions),originalPositions);
    assert.deepEqual(await run(snap),before);
    console.log('PASS plain and combined teleport rehearsal, blocked destination, departure and arrival, hazard and unchanged players');
    console.log('PASS private area placement, three targets, wall shadow, caster filter, range, override, keyboard and stale result');return;
  }
  if(process.argv.includes('--roll-editor')){
    await gm.run("window.watchMap=true;window.rollEditor=true;table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:[{...c.compendium.abilities[0],id:'spark',name:'Centelha de Inverno',description:'Uma faísca de gelo explode no ar. O alvo testa Resiliência para evitar o dano.',category:'Magia',actionType:'Padrão',range:'12m',isTeleport:false,aoeShape:undefined,damageType:'Frio',damageFormula:'2d8',attackFormula:'1 d 20 + @int',saveSkillId:c.compendium.skills.find(s=>s.isSavingThrow).id,saveDcFormula:'16',halfOnSuccess:true,costMp:0,applyConditionId:undefined}]}}))");
    const button=text=>"[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='"+text+"')";

    await until(()=>gm.run("!!"+button('Editar entrada')),'read spell');
    await gm.run(button('Editar entrada')+".click()");
    await until(()=>gm.run("!!"+button('Rolagens')),'edit spell');
    await gm.run(button('Rolagens')+".click()");
    await until(()=>gm.run("!!document.querySelector('.roll-plan-actions')"),'conflict');
    const preview=()=>gm.run("document.querySelector('.roll-plan').innerText");
    assert.match(await preview(),/Acerto contra CA/);
    const snapshot="[table.campaign.characters.map(c=>[c.hp,c.mp]),table.campaign.rollLog,table.campaign.combatLog,table.activeDuel,table.activeSavePrompt,table.counterspellPrompt]";
    const beforePractice=await Promise.all([gm.run(snapshot),run(snapshot)]);
    await gm.run(button('Ensaiar habilidade')+".click()");
    await until(()=>gm.run("!!document.querySelector('.practice-roll')"),'rehearsal');
    await gm.run("(()=>{const el=document.querySelector('.practice-fields input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'10');el.dispatchEvent(new Event('input',{bubbles:true}));const s=document.querySelector('.practice-fields label:last-child select');s.value='advantage';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await wait(120);
    await gm.run("(()=>{const random=Math.random;try{const sequence=[.25,.72,.65,.32];Math.random=()=>sequence.shift()??.72;document.querySelector('.practice-roll').click()}finally{Math.random=random}})()");
    await until(()=>gm.run("!!document.querySelector('.ability-rehearsal output')"),'private result');
    assert.match(await preview(),/vs CA 10/);
    assert.equal(await gm.run("document.querySelectorAll('.practice-face').length"),4);
    await gm.run("document.querySelector('.practice-roll').scrollIntoView({block:'center'})");
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(300)}
    fs.writeFileSync('release/previews/rehearsal106.png',(await gm.w.webContents.capturePage()).toPNG());
    assert.deepEqual(await Promise.all([gm.run(snapshot),run(snapshot)]),beforePractice);
    assert.ok(!await run("document.querySelector('.ability-rehearsal')!==null"));
    assert.equal(await gm.run("document.querySelector('.editor-leaf option[value=Frio]')?.selected"),true);
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1.5},maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,terrainCells:{'5,4':'cover','3,6':'wall','2,6':'wall'},wallMeta:{},gmMarkers:[],tokens:[{...m.tokens[0],x:3,y:4},{...m.tokens[1],x:9,y:4},{...m.tokens[1],id:'wall-test',type:'monster',referenceId:c.compendium.monsters[0].id,name:'Guarda',x:3,y:9},{...m.tokens[1],id:'far-test',type:'monster',referenceId:c.compendium.monsters[0].id,name:'Arauto',x:13,y:9}]})}))");
    await until(()=>gm.run("document.querySelector('.practice-opponents select').options.length===5"),'four on map');
    await gm.run("(()=>{const s=document.querySelector('.practice-actor');s.selectedIndex=0;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await until(()=>run("table.campaign.maps.some(m=>m.tokens.some(t=>t.id==='far-test'))"),'test enemies entered combat');
    await until(()=>run("['Guarda','Arauto'].every(name=>table.campaign.combatLog.some(e=>e.actorName===name&&e.summary.includes('Iniciativa')))"),'initiative recorded');
    const placedSnapshot=await run(snapshot);
    for(const id of ['t1','wall-test','far-test']){
      await gm.run("(()=>{const s=document.querySelector('.practice-opponents select');s.value='"+id+"';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await wait(100);
    }
    await gm.run("document.querySelector('.practice-toggle').click()");
    await until(()=>gm.run("!!document.querySelector('.practice-sight')"),'sight enabled');
    assert.match(await preview(),/Cobertura \+2/);
    assert.match(await preview(),/Parede/);
    assert.match(await preview(),/Fora de alcance/);
    const trial=async values=>gm.run("(()=>{const random=Math.random;try{const seq="+JSON.stringify(values)+";Math.random=()=>seq.shift()??.25;document.querySelector('.practice-roll').click()}finally{Math.random=random}})()");
    await trial([.71,.14,.8,.2]);
    await until(()=>gm.run("document.querySelectorAll('.practice-impact').length===1"),'only legal target');
    assert.match(await gm.run("document.querySelector('.practice-impact').textContent"),/Errou/);
    assert.doesNotMatch(await gm.run("document.querySelector('.practice-comparison header').textContent"),/Dano/);
    await trial([.22,.88,.74,.4]);
    await until(()=>gm.run("document.querySelector('.practice-impact').textContent.includes('Acertou')"),'cover overcome');
    await gm.run("document.querySelector('.practice-sight').scrollIntoView({block:'center'})");
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(300)}
    fs.writeFileSync('release/previews/sight108.png',(await gm.w.webContents.capturePage()).toPNG());
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===c.activeMapId?{...m,terrainCells:{'5,4':'wall'}}:m)}))");
    await until(()=>gm.run("!document.querySelector('.practice-impact')"),'changed cover clears old result');
    await gm.run("document.querySelector('.practice-opponents>div button:nth-child(2)').click()");
    await until(()=>gm.run("document.querySelector('.practice-roll').disabled"),'no valid targets');
    assert.deepEqual(await run(snapshot),placedSnapshot);
    await gm.run("document.querySelector('.practice-toggle').click()");
    await gm.run(button('Usar alvo fictício')+".click()");
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===c.activeMapId?{...m,terrainCells:{},tokens:m.tokens.slice(0,2)}:m)}))");
    console.log('PASS tactical practice cover, blocked sight, range, invalidation and player isolation');
    await gm.run(button('Remover acerto e usar salvaguarda')+".click()");
    await until(()=>gm.run("!!document.querySelector('.roll-plan select')"),'save control');
    assert.match(await preview(),/CD 16/);
    assert.equal(await gm.run("!!document.querySelector('.ability-rehearsal output')"),false);
    await gm.run("document.querySelector('.practice-roll').click()");
    await until(async()=>/vs CD 16/.test(await preview()),'private saving throw');
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===c.activeMapId?{...m,tokens:[...m.tokens,{...m.tokens[0],id:'test-ward',name:'Sentinela',x:7,y:5,type:'monster',referenceId:c.compendium.monsters[0].id}]}:m),characters:c.characters.map((h,i)=>i===0?{...h,damageResistances:['Frio'],tempHp:2}:i===1?{...h,damageVulnerabilities:['Frio']}:h)}))");
    await until(()=>run("table.campaign.characters[0].tempHp===2"),'ward');
    const stable=await Promise.all([gm.run(snapshot),run(snapshot)]);
    for(let i=0;i<3;i++){
      await gm.run("(()=>{const s=document.querySelector('.practice-opponents select');s.value=s.options[1].value;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
      await wait(100);
    }
    await gm.run("(()=>{const random=Math.random;try{const sequence=[0,0,.81,.67,.99,.99,0,0];Math.random=()=>sequence.shift()??.01;document.querySelector('.practice-roll').click()}finally{Math.random=random}})()");
    await until(()=>gm.run("document.querySelectorAll('.practice-impact').length===3"),'compare targets');
    assert.match(await preview(),/resistente/);
    assert.match(await preview(),/vulnerável/);
    assert.match(await preview(),/PV temp/);
    await gm.run("document.querySelector('.practice-comparison').scrollIntoView({block:'center'})");
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(300)}
    fs.writeFileSync('release/previews/compare107.png',(await gm.w.webContents.capturePage()).toPNG());
    assert.deepEqual(await Promise.all([gm.run(snapshot),run(snapshot)]),stable);
    assert.equal(await gm.run("table.campaign.characters[0].tempHp"),2);
    await gm.run("document.querySelector('.practice-opponents>div button').click()");
    await until(()=>gm.run("!document.querySelector('.practice-impact')"),'stale comparison cleared');
    console.log('PASS private three-target preview, resistance, vulnerability, unchanged HP and ward');
    await gm.run(button('Fechar ensaio')+".click()");
    console.log('PASS private practice attack, no resources, history or public prompt, fresh saving throw');
    await gm.run("(()=>{const s=document.querySelector('.roll-plan select');s.value='none';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await until(()=>run("table.campaign.compendium.abilities.some(a=>a.id==='spark' && !a.attackFormula && a.halfOnSuccess===false)"),'player receives mode');
    for(let i=0;i<4;i++){await gm.w.webContents.capturePage();await wait(300)}
    fs.writeFileSync('release/previews/editor82.png',(await gm.w.webContents.capturePage()).toPNG());
    await run("(()=>{const a=table.campaign.compendium.abilities.find(a=>a.id==='spark');table.rollCharacterAction({...a,sourceAbilityId:a.id,title:a.name,characterId:table.myCharacter.id})})()");
    await until(()=>run("!!table.pendingAttackChoice"),'aim');
    await run("table.startCombatDuel(table.pendingAttackChoice,table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1]);void 0");
    await until(()=>gm.run("table.counterspellPrompt?.spellName==='Centelha de Inverno'"),'counterspell before save');
    await gm.run("table.dismissCounterspellPrompt()");
    for(const c of [gm,player])await until(()=>c.run("table.activeSavePrompt?.dc===16 && table.activeSavePrompt.halfOnSuccess===false && !table.activeDuel"),'save, no attack');
    const hp=await gm.run("table.campaign.characters[1].hp");
    await gm.run("Math.random=()=>.99;table.rollAllPendingSaveTargets();void 0");
    for(const c of [gm,player]){
      await until(()=>c.run("table.activeSavePrompt?.targets[0].status==='passed'"),'save passed');
      assert.equal(await c.run("table.campaign.characters[1].hp"),hp);
    }
    console.log('PASS GM resolves attack conflict; player receives save DC 16 with no half damage');return;
  }
  if(process.argv.includes('--gm-attack')){
    await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},npcs:[{id:'caster-npc',name:'Oráculo',mp:3,maxMp:3,revealedToPlayers:true,combatEnabled:true}],maps:c.maps.map(m=>({...m,terrainCells:{},wallMeta:{},gmMarkers:[],tokens:[{...m.tokens[0],id:'oracle',type:'npc',referenceId:'caster-npc',name:'Oráculo',x:2,y:2,hp:30,activeConditionIds:[]},{...m.tokens[1],x:3,y:2}]}))}))");
    await until(()=>run("table.campaign.npcs.some(n=>n.id==='caster-npc')"),'NPC ready');
    await gm.run("table.startCombatDuel({attackerTokenId:'oracle',attackerName:'Oráculo',attackerColor:'#fff',actionTitle:'Estilhaço',attackFormula:'1d20+2',damageFormula:'1d4',damageType:'Fogo',actionCost:'Livre',costMp:3,range:'18m',diceSkin:'gold'},table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1]);void 0");
    const button="document.querySelector('.duel-tray .roll-launch')";
    await until(()=>gm.run("!!"+button),'GM attack button');
    await wait(450);
    const point=await gm.run("(()=>{const el="+button+",r=el.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);return {x,y,hit:el.contains(document.elementFromPoint(x,y)),top:document.elementFromPoint(x,y)?.outerHTML.slice(0,140)}})()");
    assert.ok(point.hit,JSON.stringify(point));
    // Drop the first acknowledgment after the server has accepted the claim.
    await gm.run("(()=>{const s=window.reactionSocket,original=s.onack;s.onack=function(packet){if(packet.data?.[0]===true){s.onack=original;window.lateClaim=()=>original.call(s,packet);return}return original.call(s,packet)}})()");
    for(const type of ['mouseDown','mouseUp'])gm.w.webContents.sendInputEvent({type,x:point.x,y:point.y,button:'left',clickCount:1});
    for(const client of [gm,player])await until(()=>client.run("table.pendingRollId===table.activeDuel.id"),'shared pending claim');
    await until(()=>gm.run("typeof window.lateClaim==='function'"),'lost claim ack');
    assert.ok(await gm.run(button+".disabled"));
    assert.ok(await run("document.querySelector('.duel-tray').textContent.includes('confirmando')"));
    await gm.run("table.rollDuelAttack()");
    await gm.run("window.reactionSocket.emit('duel:release-roll',table.activeDuel.id,'older-attempt');void 0");
    assert.equal(await gm.run("new Promise(done=>window.reactionSocket.emit('duel:close',table.activeDuel.id,done))"),false);
    await gm.w.webContents.capturePage();await wait(650);
    assert.ok(await gm.run(button+".disabled"));
    fs.writeFileSync('release/previews/claim105.png',(await gm.w.webContents.capturePage()).toPNG());
    await until(()=>gm.run("document.querySelector('.duel-tray [role=alert]')?.textContent.includes('Sem confirmação')"),'expired claim');
    for(const client of [gm,player])await until(()=>client.run("!table.pendingRollId && table.activeDuel.phase==='ready-attack' && table.campaign.npcs[0].mp===3"),'freed roll and preserved mana');
    await gm.run("window.lateClaim();void 0");
    await wait(150);
    assert.equal(await gm.run("table.campaign.npcs[0].mp"),3);
    console.log('PASS shared pending attack, dropped acknowledgment, retry enabled, late acknowledgment ignored');
    await gm.run("(()=>{const s=window.reactionSocket,original=s.emit;s.emit=function(name,...args){if(name==='npc:spend-mana'){s.emit=original;args.at(-1)(null,'Falha de teste ao gastar mana');return this}return original.call(this,name,...args)}})()");
    await gm.run(button+".click()");
    await until(()=>gm.run("document.querySelector('.duel-tray [role=alert]')?.textContent.includes('Falha de teste')"),'inline NPC error');
    assert.equal(await gm.run("table.campaign.npcs[0].mp"),3);
    // Lose only the acknowledgement of the second debit. The server's duel receipt still arrives.
    await gm.run("(()=>{const s=window.reactionSocket,original=s.emit;s.emit=function(name,...args){if(name==='npc:spend-mana'){s.emit=original;const cb=args.at(-1);args[args.length-1]=()=>setTimeout(()=>cb(new Error('ack lost')),100);}return original.call(this,name,...args)}})()");
    await gm.run(button+".click()");
    await until(()=>gm.run("table.counterspellPrompt?.spellName==='Estilhaço'"),'counterspell after retry');
    await gm.run("table.dismissCounterspellPrompt()");
    for(const c of [gm,player])await until(()=>c.run("table.activeDuel?.phase==='attack-result' && table.campaign.npcs[0].mp===0"),'retry succeeds once');
    console.log('PASS GM attack click, failed NPC debit visible, retry succeeds on both clients');return;
  }
  if(process.argv.includes('--caster-filter')){
    await gm.run("table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1},maps:c.maps.map(m=>({...m,terrainCells:{},wallMeta:{},gmMarkers:[],fogEnabled:false,darknessEnabled:false,tokens:m.tokens.slice(0,2).map((t,i)=>({...t,x:4+i,y:4}))})),compendium:{...c.compendium,abilities:[...c.compendium.abilities,...['all','exclude-caster'].map(filter=>({id:'spark-'+filter,name:'Centelha Final',aoeTargetFilter:filter,aoeShape:'sphere',aoeSizeMeters:9,costMp:0,damageFormula:'12',damageType:'Radiante',saveSkillId:c.compendium.skills[0].id,saveDcFormula:'16',range:'12m',actionType:'Padrão'}))]}}))");
    await until(()=>run("table.campaign.compendium.abilities.some(a=>a.id==='spark-exclude-caster')"),'compendium synced');
    await run("(()=>{const a=table.campaign.compendium.abilities.find(a=>a.id==='spark-exclude-caster');table.rollCharacterAction({...a,sourceAbilityId:a.id,title:a.name,characterId:table.myCharacter.id,aoeTargetFilter:undefined})})()");
    await until(()=>run("table.pendingAttackChoice?.aoeTargetFilter==='exclude-caster'"),'selected duplicate skill');
    for(const filter of ['all','exclude-caster']){
      await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:c.compendium.abilities.map(a=>a.id==='spark-exclude-caster'?{...a,aoeTargetFilter:'"+filter+"'}:a)}}))");
      await until(()=>run("table.pendingAttackChoice?.aoeTargetFilter==='"+filter+"'"),'GM changes filter during aim');
    }
    const before=await run("table.campaign.characters.slice(0,2).map(h=>h.hp)");
    await run("table.castAoEAbility(table.pendingAttackChoice,4.5,4.5,0)");
    for(const c of [gm,player]){
      await until(()=>c.run("table.activeSavePrompt?.title==='Centelha Final'"),'Centelha save');
      assert.deepEqual(await c.run("table.activeSavePrompt.targets.map(t=>t.tokenId)"),['t1']);
    }
    await gm.run("Math.random=()=>.01;table.rollAllPendingSaveTargets();void 0");
    for(const c of [gm,player]){
      await until(()=>c.run("table.campaign.characters[1].hp<"+before[1]),'damage to second target');
      assert.equal(await c.run("table.campaign.characters[0].hp"),before[0]);
    }
    console.log('PASS Centelha Final ignores caster, keeps ally, shared saves');return;
  }
  if(process.argv.includes('--area-scene')){
    const witness=await open('player','witness');
    for(const c of [gm,player,witness])await c.run("window.plays=[];new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.matches?.('.v-strike-stage'))plays.push([table.pixelStrike.id,table.pixelStrike.kind,table.pixelStrike.heroLook])}))).observe(document.body,{childList:true});void 0");
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===0?{...h,strikeLook:'rose'}:h),maps:c.maps.map(m=>({...m,fogEnabled:false,darknessEnabled:false})),compendium:{...c.compendium,abilities:[...c.compendium.abilities,{id:'storm',name:'Temporal',category:'Ataque Especial',damageType:'Fogo',strikeScene:'necrotic',aoeShape:'sphere',aoeSizeMeters:3,costMp:0,damageFormula:'4'}]}}))");
    await until(()=>run("table.campaign.compendium.abilities.some(a=>a.id==='storm')"),'area known');
    const hp=await run("table.campaign.characters.slice(0,2).map(h=>h.hp)");
    await run("table.castAoEAbility({actionTitle:'Temporal',attackerName:table.myCharacter.name,attackerTokenId:'t0',attackerCharacterId:table.myCharacter.id,attackerColor:'#ffffff',aoeShape:'sphere',aoeSizeMeters:3,range:'18m',damageFormula:'4',damageType:'Fogo',costMp:0,actionCost:'Padrão',diceSkin:'gold'},3.5,2.5,0)");
    for(const c of [gm,player,witness]){
      await until(()=>c.run("plays.length===1"),'area film');
      assert.deepEqual(await c.run('plays[0].slice(1)'),['necrotic','rose']);
      await until(()=>c.run("table.campaign.characters[1].hp==="+(hp[1]-4)),'area damage');
      assert.equal(await c.run("table.campaign.characters[0].hp"),hp[0]-4);
    }
    await wait(2400);
    for(const c of [gm,player,witness])assert.equal(await c.run('plays.length'),1);
    console.log('PASS one selected area film for two damaged targets on all three clients');
    for(const client of [gm,player,witness]){
      assert.equal(await client.run("table.strikeReels.length"),1);
      assert.equal(await client.run("table.campaign.combatLog.some(e=>e.eventId===table.strikeReels[0].id&&e.eventTargets?.length===2)"),true);
    }
    const before=await run('JSON.stringify([table.campaign.characters,table.campaign.combat,table.campaign.combatLog,table.campaign.rollLog])');
    await click('div.v-chronicle-toggle button');
    await click('.chronicle-search button');
    assert.equal(await run("document.querySelectorAll('.chronicle-replay').length"),1);
    await run("(()=>{const s=document.querySelector('.chronicle-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(s,'Necromancia');s.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await click('.chronicle-event summary');
    await click('.chronicle-replay>button');
    await run("(()=>{const t=document.querySelector('.chronicle-replay input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(t,'665');t.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await wait(120);
    assert.equal(await run("document.querySelector('.chronicle-replay canvas').dataset.kind"),'necrotic');
    assert.equal(await run("document.querySelectorAll('.chronicle-target').length"),2);
    await shot('cronica-cena');
    await click('.chronicle-replay .v-transport button:last-child');
    await click('.chronicle-replay .v-transport button');
    await click('.chronicle-replay>button');
    assert.equal(await run('JSON.stringify([table.campaign.characters,table.campaign.combat,table.campaign.combatLog,table.campaign.rollLog])'),before);
    for(const c of [gm,player,witness])assert.equal(await c.run('plays.length'),1);
    await click('.chronicle-search button');
    await run("(()=>{const s=document.querySelector('.chronicle-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(s,'');s.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await gm.run("table.updateCampaign(c=>({...c,combatLog:[...c.combatLog,...Array.from({length:34},(_,i)=>({id:'extra-'+i,category:'system',actorKind:'system',actorName:'Mesa',summary:'Acontecimento '+i,timestamp:new Date().toISOString()}))]}))");
    await until(()=>run("document.querySelector('.session-chronicle').innerText.includes('Acontecimento 33')"),'long log');
    await wait(300);
    await run("window.ledger=document.querySelector('[aria-label=Acontecimentos]');ledger.scrollTop=30");
    await wait(180);
    assert.equal(await run('ledger.scrollTop'),30);
    await gm.run("table.pushCombatLog({category:'system',actorKind:'system',actorName:'Mesa',summary:'Avanço'})");
    await until(()=>run("ledger.innerText.includes('Avanço')"),'GM sent newer event');

    await until(()=>run("!!document.querySelector('.chronicle-latest')"),'newest link');
    assert.equal(await run('ledger.scrollTop'),30);
    await click('.chronicle-latest');
    assert.ok(await run('ledger.scrollHeight-ledger.clientHeight-ledger.scrollTop<2'));
    console.log('PASS uninterrupted reading and jump to latest event');
    await run("table.setInLobby(true)");
    await until(()=>run("!table.strikeReels.length&&!table.pixelStrike"),'clear session films');
    console.log('PASS inline replay, search by scene, no shared emission, damage or rolls, clear on lobby');
    return;
  }
  if(process.argv.includes('--area-preview')){
    const map="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId)";
    await gm.run(`table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1},maps:c.maps.map(m=>({...m,gridWidth:20,gridHeight:14,
      terrainCells:{},wallMeta:{},fogEnabled:false,darknessEnabled:false,
      tokens:[{...m.tokens[0],x:8,y:6},{...m.tokens[1],x:9,y:7,faction:'ally'},
        ...[false,true].map((isHidden,i)=>({...m.tokens[1],id:'enemy'+i,name:'Espectro secreto',x:11,y:6+i,type:'monster',referenceId:'mon-esqueleto',faction:'enemy',hideNameFromPlayers:true,isHidden}))]}))}))`);
    await until(()=>run(map+".tokens.some(t=>t.id==='enemy0')"),'area ready');
    const aim=async props=>{
      await run("table.setPendingAttackChoice({attackerCharacterId:table.myCharacter.id,attackerTokenId:'t0',actionTitle:'Bola de Fogo',range:'12m',aoeShape:'sphere',aoeSizeMeters:6,damageFormula:'8d6',damageType:'Fogo',..."+JSON.stringify(props)+"});void 0");
      await wait(150);
      await run("(()=>{const el=document.querySelector('[data-route-grid]'),r=el.getBoundingClientRect(),m="+map+";el.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:r.left+11*r.width/m.gridWidth,clientY:r.top+6.5*r.height/m.gridHeight}))})()");
      await wait(180);
    };
    const info=()=>run("document.querySelector('.targeting-guide').innerText");
    const count=()=>run("document.querySelectorAll('.area-danger').length");
    await aim({});
    console.log(await info());
    assert.equal(await count(),2);
    assert.match(await info(),/Fogo amigo · Você/);
    assert.match(await info(),/1 inimigo · 2 aliados/);
    assert.doesNotMatch(await info(),/Espectro secreto/);
    await w.webContents.capturePage();await wait(170);
    fs.writeFileSync('release/previews/area62.png',(await w.webContents.capturePage()).toPNG());
    await aim({aoeTargetFilter:'exclude-caster'});
    assert.equal(await count(),1);
    assert.match(await info(),/Ignora o conjurador/);
    assert.doesNotMatch(await info(),/Fogo amigo · Você/);
    await aim({aoeTargetFilter:'exclude-allies'});
    assert.equal(await count(),0);
    await aim({damageType:'Cura'});
    assert.equal(await count(),0);
    await aim({range:'1m'});
    assert.match(await info(),/Fora de alcance/);
    assert.equal(await count(),0);
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,terrainCells:{'9,6':'wall'}}))}))");
    await until(()=>run(map+".terrainCells['9,6']==='wall'"),'wall ready');
    await aim({});
    assert.match(await info(),/Linha de visão bloqueada/);
    assert.equal(await count(),0);
    console.log('PASS area, caster, ally, hidden, heal, filter, range, wall');return;
  }
  if(process.argv.includes('--aim-detail')){
    const mapState="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId)";
    await gm.run(`table.updateCampaign(c=>({...c,settings:{...c.settings,gridSquareMeters:1},maps:c.maps.map(m=>({...m,gridWidth:20,gridHeight:14,
      terrainCells:{'10,6':'cover'},wallMeta:{},fogEnabled:false,darknessEnabled:false,
      tokens:[{...m.tokens[0],x:7,y:6},{...m.tokens[1],x:13,y:6,elevationMeters:2},{...m.tokens[1],x:7,y:7,id:'spy',name:'Espectro secreto',type:'monster',referenceId:'mon-esqueleto',hideNameFromPlayers:true,isHidden:false}]}))}))`);
    await until(()=>run(mapState+".tokens.length===3"),'enemy in melee');
    const aim=async props=>run("table.setPendingAttackChoice({attackerCharacterId:table.myCharacter.id,attackerTokenId:'t0',actionTitle:'Adaga de prata',range:'9m',attackFormula:'1d20+8',damageType:'Corte',..."+JSON.stringify(props)+"});void 0");
    await aim({});
    await until(()=>run("!!document.querySelector('.targeting-guide')"),'aim ready');
    const hover=async()=>run("document.querySelector('[data-voice-anchor=t1]').dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));void 0");
    await hover();
    const panel="document.querySelector('.aim-readout')";
    await until(()=>run("!!"+panel),'readout');
    const info=()=>run(panel+".innerText");
    assert.match(await info(),/Desvantagem/);
    assert.doesNotMatch(await info(),/Espectro secreto|1,5m/);
    assert.match(await info(),/Cobertura/);
    await run("table.setAdvantageMode('advantage')");
    await until(()=>run(panel+".innerText.includes('se anulam')"),'cancellation');
    assert.match(await info(),/1d20/);
    await w.webContents.capturePage();await wait(220);
    const rect=await run("(()=>{const r="+panel+".getBoundingClientRect();return {x:Math.floor(r.left)-8,y:Math.floor(r.top)-8,width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+16}})()");
    fs.writeFileSync('release/previews/mira61.png',(await w.webContents.capturePage(rect)).toPNG());
    await aim({attackFormula:'2d6+1d4'});await wait(100);
    assert.match(await info(),/2d6 \+ 1d4/);
    assert.doesNotMatch(await info(),/d20|se anulam/);
    await aim({range:'3m'});await wait(120);
    assert.match(await info(),/Faltam 3 casas/);
    await aim({damageType:'Cura',attackFormula:null});await wait(120);
    assert.doesNotMatch(await info(),/d20|Desvantagem|Cobertura/);
    await aim({});await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,terrainCells:{'10,6':'wall'}}))}))");
    await until(()=>run(panel+".innerText.includes('bloqueada')"),'wall');
    w.setContentSize(760,575);await wait(620);
    assert.ok(await run("(()=>{const b="+panel+".getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight})()"));
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,terrainCells:{'10,6':'cover'}}))}))");
    await until(()=>run(panel+".innerText.includes('Meia Cobertura')"),'cover restored');
    await run("table.startCombatDuel({...table.pendingAttackChoice,diceSkin:'gold',attackerName:table.myCharacter.name,attackerColor:'#fff',damageFormula:'1d4',actionCost:'Padrão',isWeaponAttack:true},"+mapState+".tokens[1]);void 0");
    for(const client of [gm,player]){
      await until(()=>client.run("table.activeDuel?.phase==='ready-attack'"),'opened duel');
      assert.ok(await client.run("table.activeDuel.defenderDefense==="+mapState+".tokens[1].defense+2"));
      assert.equal(await client.run("table.activeDuel.effectiveAdvantageMode"),'normal');
      assert.equal(await client.run("table.activeDuel.attackRolledDice.length"),1);
      assert.doesNotMatch(await client.run("table.activeDuel.situationalModifiers.join(' ')"),/Espectro secreto/);
    }
    console.log('PASS preview matches both clients in actual duel');
    console.log('PASS preview, secret name, scale, cover, cancellation, range, healing, wall, compact layout');return;
  }
  if(process.argv.includes('--ranged')){
    const reaction=process.argv.includes('--reaction');
    const range=reaction?'Distância Curta (9m)':process.argv.includes('--numeric')?'18m':'Ranged';
    const title=range==='18m'?'Lança de gelo':'Adaga de prata';
    const type=range==='18m'?'Frio':'Cortante';
    await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,wallMeta:{},fogEnabled:false,darknessEnabled:false,tokens:m.tokens.map(t=>t.id==='t1'?{...t,x:6}:t)}))}))");
    await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1].x===6"),'distant foe');
    const action={title,range,attackFormula:'1d20+99',damageFormula:'2d4+6',damageType:type,actionCost:reaction?'Reação':'Padrão',costMp:0,isWeaponAttack:true};
    await run("Math.random=()=>0.7;table.rollCharacterAction({..."+JSON.stringify(action)+",characterId:table.myCharacter.id});void 0");
    await until(()=>run("!!document.querySelector('.targeting-guide')"),'aim');
    assert.match(await run("document.querySelector('.targeting-guide').textContent"),/À distância · (9|18) m/);
    await run("table.startCombatDuel(table.pendingAttackChoice,table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens[1]);void 0");
    await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'ready');
    for(const client of [gm,player]){
      await until(()=>client.run("table.activeDuel?.rangedStrike===true"),'ranged rules');
      assert.equal(await client.run("table.activeDuel.range"),range);
    }
    await run('table.rollDuelAttack()');
    await until(()=>run("table.activeDuel?.phase==='attack-result'"),'hit');
    await gm.run("table.dismissDuelReaction()");
    await wait(280);await run('table.rollDuelDamage()');
    await until(()=>run("table.activeDuel?.phase==='damage-result'"),'damage');
    await run('table.dismissDuel()');
    for(const client of [gm,player]){
      await until(()=>client.run("table.projectileVfx.length>0"),'impact');
      const expected=range==='18m'?'spear':'throw';
      assert.deepEqual(await client.run("table.projectileVfx.map(p=>[p.kind,p.shot,p.impactKind??null])"),[['arrow',expected,range==='18m'?'frost':null]]);
      assert.equal(await client.run("table.pixelStrike?.ranged"),true);
      assert.equal(await client.run("table.pixelStrike?.shot"),expected);
    }
    console.log('PASS ranged aim, 4 squares, attack, damage, projectile and film on both clients',range,action.actionCost);return;
  }
  if(process.argv.includes('--melee')){
    if(process.argv.includes('--foe')){
      await run("table.updateCampaign(c=>({...c,characters:c.characters.map(h=>h.id===table.myCharacter.id?{...h,strikeLook:'azar'}:h)}))");
      await until(()=>gm.run("table.campaign.characters[0].strikeLook==='azar'"),'player look saved');
    }
    const axe=process.argv.includes('--axe');
    await gm.run("table.updateCampaign(c=>({...c,compendium:{...c.compendium,abilities:[...c.compendium.abilities,{id:'ash',name:'Corte de Cinzas',category:'Ataque Especial',strikeScene:"+(axe?"undefined":"'bow'")+",damageType:'Fogo',damageFormula:'2d4+6',costMp:0,actionType:'Padrão'}]}}))");
    await until(()=>run("table.campaign.compendium.abilities.some(a=>a.id==='ash')"),'ability ready');
    await run("Math.random=()=>0.7;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Corte de Cinzas',attackFormula:'1d20+99',damageFormula:'2d4+6',damageType:'Fogo',range:'Corpo a Corpo (1,5m)',actionCost:'Padrão',costMp:0,"+(axe?"isWeaponAttack:true,weaponItemId:'item-machado-guerra',":"isWeaponAttack:false,")+"diceSkin:'gold'},m.tokens[1])};void 0");
    await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'ready');
    await run('table.rollDuelAttack()');
    await until(()=>run("table.activeDuel?.phase==='attack-result'"),'ordinary hit');
    assert.equal(await run("!!document.querySelector('.v-pixel-strike')"),false);
    await gm.run("table.dismissDuelReaction()");
    await wait(280);
    await run('table.rollDuelDamage()');

    await until(()=>run("table.activeDuel?.phase==='damage-result'"),'damage');
    await run("table.dismissDuel()");
    for(const client of [gm,player]){
      await until(()=>client.run("table.projectileVfx.length>0"),'strike');
      assert.equal(await client.run("table.pixelStrike?.shot"),axe?undefined:'bow');
      assert.equal(await client.run("table.pixelStrike?.melee"),axe?'axe':undefined);
      assert.equal(await client.run("table.pixelStrike?.foe"),process.argv.includes('--foe')?'dragon':'wraith');
      if(process.argv.includes('--foe'))assert.deepEqual(await client.run("[table.pixelStrike.heroLook,table.pixelStrike.heroTrim]"),['azar','crimson']);
      assert.deepEqual(await client.run("table.projectileVfx.map(p=>[p.kind,p.impactKind,p.melee??null])"),[['slash','fireball',axe?'axe':null]]);
    }
    await until(()=>run("!!document.querySelector('.v-strike-stage .v-pixel-strike')"),'film');
    const bounds=selector=>run("(()=>{const f=document.querySelector('.v-strike-stage .v-pixel-strike').getBoundingClientRect(),p=document.querySelector('"+selector+"').getBoundingClientRect();return [f.width,innerWidth-f.right,f.top-p.bottom,p.left-f.right,f.bottom-innerHeight]})()");
    assert.equal(await run("document.querySelector('.v-pixel-strike').getAnimations()[0].effect.getTiming().duration"),2260);
    const closed=await bounds('div.v-chronicle-toggle');
    assert.ok(closed[0]>350&&closed[1]===12&&closed[2]>=8&&closed[4]<=0,JSON.stringify(closed));
    await run("for(const anim of document.querySelector('.v-pixel-strike').getAnimations()){anim.pause();anim.currentTime=650;}void 0");
    await shot('golpe-personalizado',140);
    await click('div.v-chronicle-toggle button');
    await until(()=>run("!!document.querySelector('.session-chronicle')"),'chronicle open');
    const opened=await bounds('.session-chronicle');
    assert.ok(opened[0]>350&&opened[3]>=8&&opened[4]<=0,JSON.stringify(opened));
    await shot('golpe-personalizado-cronica',100);
    await until(()=>run("document.querySelectorAll('.chronicle-replay').length===1"),'duel replay link');
    w.setContentSize(600,740);
    await wait(110);
    const narrow=await bounds('.session-chronicle');
    assert.ok(narrow[4]+740<=await run("document.querySelector('.session-chronicle').getBoundingClientRect().top"),JSON.stringify(narrow));
    console.log('Melee impact on both clients and film placement OK',closed,opened);
    return;
  }
  if(process.argv.includes('--parcel')||process.argv.includes('--vault')){
    const peer=await open('player','friend');
    await gm.run("table.updateCampaign(c=>{const items=c.compendium.items;const [a,b]=c.characters;const potion=items.find(i=>i.type==='Consumível');return {...c,characters:c.characters.map(h=>h.id===a.id?{...h,gold:30,inventory:[{id:'bottle',itemId:potion.id,quantity:5,equipped:false},{id:'sword',itemId:'item-espada-longa',equipped:true,quantity:1,customNotes:'Um presente da guarda.'},{id:'rod',itemId:'item-cajado-arcano',quantity:1,equipped:false}]}:h.id===b.id?{...h,gold:3,ownerPlayerId:'friend',inventory:[]}:h)}})");
    await until(()=>peer.run("!!table.myCharacter && table.myCharacter.gold===3"),'receiver');
    await until(()=>run("table.myCharacter.inventory[0]?.id==='bottle'"),'sender');
    const openDelivery=async()=>{
      await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
      await until(()=>run("!!document.querySelector('.v-results button')"),'vigilia');
      await run("Array.from(document.querySelectorAll('.v-results button')).find(e=>e.innerText.includes('Entregar itens')).click()");
      await until(()=>run("!!document.querySelector('.v-parcel[open]')"),'pack');
    };
    await openDelivery();
    if(process.argv.includes('--vault')){
      const before=await run("table.campaign.groupTreasury.gold");
      await click('[data-route=store]');
      await click('[data-entry=sword] .v-choose-good');
      await click('[data-entry=bottle] .v-choose-good');
      await click('.v-parcel-gold button');
      await click('.v-parcel-next');
      assert.ok(await run("document.querySelector('.v-parcel aside').innerText.includes('visíveis')"));
      await click('.v-parcel-next');
      await until(()=>peer.run("table.campaign.groupTreasury.inventory?.length===2"),'deposit');
      await click('[data-route=take]');
      await click('.v-goods .gear-toggle');
      await until(()=>run("!!document.querySelector('.gear-offer[open]')"),'locked vault preview');
      assert.equal(await run("!!document.querySelector('.v-goods [data-picked=true]')"),false);
      await click('.gear-offer footer button');
      await click('.v-choose-good');
      assert.equal(await run("document.querySelector('.v-parcel-next').disabled"),true);
      assert.equal(await run("table.myCharacter.gold"),0);
      assert.equal(await peer.run("table.campaign.groupTreasury.gold"),before+30);
      const claim="(()=>{const c=table.campaign,v=vaultStock(c);return table.sendParcel(makeParcel(c,v,table.myCharacter.id,12,{[v.inventory[0].id]:1})).then(()=>true,()=>false)})()";
      assert.equal(await peer.run(claim),false);
      await gm.run("table.runGmCommand({kind:'vault-access',unlocked:true})");
      await until(()=>run("!document.querySelector('.v-parcel-next').disabled"),'open');
      await shot('bau');
      await click('.v-parcel-next');
      await gm.run("table.runGmCommand({kind:'vault-access',unlocked:false})");
      await until(()=>run("document.querySelector('.v-parcel-next').disabled"),'closed');
      await gm.run("table.runGmCommand({kind:'vault-access',unlocked:true})");
      for(const client of [player,peer])await until(()=>client.run("table.campaign.groupTreasury.revision===4"),'reopened');
      assert.equal(await run("document.querySelector('.v-parcel-next').disabled"),true);
      const results=await Promise.all([run(claim),peer.run(claim)]);
      assert.equal(results.filter(Boolean).length,1);
      for(const client of [gm,player,peer]){
        await until(()=>client.run("table.campaign.groupTreasury.inventory.length===1"),'last unit');
        assert.equal(await client.run("table.campaign.groupTreasury.gold"),before+18);
        assert.equal(await client.run("table.campaign.characters.slice(0,2).reduce((sum,h)=>sum+h.gold,0)"),15);
      }
      await peer.run("table.updateCampaign(c=>({...c,groupTreasury:{...c.groupTreasury,items:[{id:'key',quantity:1,name:'Chave',notes:'Torre'}],inventory:[],gold:999,unlocked:false}}))");
      await until(()=>gm.run("table.campaign.groupTreasury.items.some(i=>i.id==='key')"),'shared note');
      assert.deepEqual(await gm.run("[table.campaign.groupTreasury.inventory.length,table.campaign.groupTreasury.gold,table.campaign.groupTreasury.unlocked]"),[1,before+18,true]);
      assert.equal(await gm.run("table.runGmCommand({kind:'vault-balance',previous:"+before+",gold:1}).then(()=>true,()=>false)"),false);
      await gm.run("table.runGmCommand({kind:'vault-balance',previous:"+(before+18)+",gold:25})");
      await until(()=>peer.run("table.campaign.groupTreasury.gold===25"),'GM correction');
      console.log('PASS shared treasury, locked and free access, race for one item, diary edits and GM adjustment');
      return;
    }
    await run("(()=>{const s=document.querySelector('.v-parcel aside select');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}));const g=document.querySelector('.v-parcel-gold input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(g,'8');g.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await click('[data-entry=bottle] .v-choose-good');
    await click('[data-entry=bottle] button:last-child');
    await click('[data-entry=sword] .v-choose-good');
    await shot('entrega');
    assert.ok(await run("document.querySelector('.v-parcel-line:last-child')?.innerText.includes('vai desequipar este item')"));
    assert.ok(await run("getComputedStyle(document.querySelector('.v-parcel-line')).display==='block'"));
    w.setContentSize(620,674);
    await wait(350);
    assert.ok(await run("document.querySelector('.v-parcel').scrollWidth<=document.querySelector('.v-parcel').clientWidth"));
    await shot('entrega-compacta');
    w.setContentSize(1366,820);
    await wait(300);
    await click('.v-parcel-next');
    await shot('conferencia');
    await click('.v-parcel footer button:first-child');
    assert.equal(await peer.run("table.myCharacter.gold"),3);
    await click('.v-parcel-next');
    await click('.v-parcel-next');
    await until(()=>run("!!document.querySelector('.v-sent')"),'success');
    for (const user of [gm,player,peer]){
      await until(()=>user.run("table.campaign.characters[1].gold===11 && table.campaign.characters[0].gold===22"),'gold');
      assert.deepEqual(await user.run("table.campaign.characters[1].inventory.map(i=>[i.quantity,i.equipped,i.customNotes||''])"),[[2,false,''],[1,false,'Um presente da guarda.']]);
      assert.equal(await user.run("table.campaign.combatLog.filter(e=>e.parcel).length"),1);
    }
    await click('.v-sent button');
    await openDelivery();
    await click('.v-parcel-nav button');
    assert.ok(await run("document.querySelector('.v-parcel-ledger').innerText.includes('8 PO')"));
    const order=await run("makeParcel(table.campaign,table.myCharacter,table.campaign.characters[1].id,1,{bottle:1})");
    const send="table.sendParcel("+JSON.stringify(order)+").then(()=>true,()=>false)";
    assert.equal(await peer.run(send),false);
    const results=await Promise.all([player.run(send),gm.run(send),peer.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,inventory:h.inventory.map((v,j)=>j?v:{...v,customNotes:'Para a viagem'})}:h)}));void 0")]);
    assert.equal(results.filter(v=>v===true).length,1);
    for(const user of [gm,player,peer]){
      await until(()=>user.run("table.campaign.characters[1].inventory.some(i=>i.customNotes==='Para a viagem') && table.campaign.characters[1].gold===12"),'simultaneous note and gold');
      assert.equal(await user.run("table.campaign.characters[1].inventory.reduce((n,i)=>n+i.quantity,0)"),4);
      assert.equal(await user.run("table.campaign.combatLog.filter(e=>e.parcel).length"),2);
    }
    await click('.v-parcel-nav button');
    await click('[data-entry=bottle] .v-choose-good');
    await run("(()=>{const s=document.querySelector('.v-parcel aside select');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}));})()");
    await click('.v-parcel-next');
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,inventory:h.inventory.map(v=>v.id==='bottle'?{...v,customNotes:'Foi alterada'}:v)})}))");
    await until(()=>run("document.querySelector('.v-parcel-next')?.disabled && document.querySelector('.v-parcel footer').innerText.includes('mochila mudou')"),'review stale');
    assert.equal(await run("table.campaign.combatLog.filter(e=>e.parcel).length"),2);
    await click('.v-parcel footer button:first-child');
    await click('.v-parcel-next');
    assert.ok(await run("!document.querySelector('.v-parcel-next').disabled && document.querySelector('.v-waybill')!==null"));
    console.log('PASS changed item blocks confirmation until reviewed again');
    console.log('PASS pack review, receipt, ownership, simultaneous GM/player handoff and recipient edit');
    return;
  }
  if(process.argv.includes('--local-impacts')){
    const hp="table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).tokens.find(t=>t.id==='t0').hp";
    const before=await run(hp);
    await gm.run("table.applyDamage('t0',2,false,undefined,undefined,undefined,undefined,false,{duelImpactId:'fall-test'});void 0");
    await until(()=>run(hp+"==="+(before-2)+" && table.floatingVfx.some(h=>h.tokenId==='t0' && h.amount===2 && !h.afterDuel)"),'fall without duel');
    offline=true;
    for(const front of sockets)front.destroy();
    await until(()=>run('!table.isConnected'),'isolated client');
    await run("table.applyDamage('t0',1,false,undefined,undefined,undefined,undefined,false,{duelImpactId:'save:area:t0'});void 0");
    await run("new Promise(resolve=>setTimeout(resolve,200))");
    assert.equal(await run(hp),before-2);
    assert.equal(await run("table.floatingVfx.some(h=>h.tokenId==='t0' && h.amount===1)"),false);
    console.log('PASS immediate fall, no phantom damage or animation while disconnected');
    return;
  }
  if(reconnect){
    const drop=async()=>{
      offline=true;
      for(const front of sockets) front.destroy();
      await until(()=>run("!!document.querySelector('.v-rejoin[open]') && !table.isConnected"),'recovery dialog');
    };
    await run("table.setLocallyDraggedTokenIds(['t0'])");
    await drop();
    await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,mp:h.mp-2}),maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t0'?{...t,x:7}:t)}))}))");
    await until(()=>gm.run("table.campaign.characters[0].mp===4"),'GM applied mana');
    await until(()=>gm.run("!!document.querySelector('.v-away-count')"),'gm offline count');
    await gm.run("document.querySelector('.v-away-count').closest('button').click()");
    await until(()=>gm.run("!!document.querySelector('.v-away time')"),'gm offline timer');
    await shot('reconectando');
    await click('.v-rejoin button');
    await until(()=>run("document.querySelector('.v-rejoin h2')?.textContent==='Voltar ao menu?'"),'confirm leaving');
    await click('.v-rejoin button');
    await until(()=>run("!!document.querySelector('.v-rejoin-beacon') && document.querySelector('.v-rejoin h2')?.textContent==='Reconectando à mesa'"),'keep retrying');
    await wait(18400);
    assert.ok(await run("!table.inLobby && table.recovery.attempt>0 && table.myCharacter.mp===6"));
    offline=false;
    await until(()=>run("table.isConnected && !!document.querySelector('.v-rejoined')"),'recovered');
    assert.equal(await run("table.myCharacter.mp"),4);
    assert.equal(await run("table.campaign.maps.flatMap(m=>m.tokens).find(t=>t.id==='t0').x"),7);
    assert.ok(await run("table.recovery.changes.includes('−2 mana')"));
    await until(()=>gm.run("!document.querySelector('.v-away-count')"),'GM sees player return');
    await shot('retorno');
    await click('.v-rejoined button:last-child');
    await until(()=>run("window.opened && !table.recovery"),'summary dismissed');
    console.log('PASS 18s+, authoritative position, MP and summary');
    await drop();
    await gm.run("table.setInLobby(true)");
    await wait(400);
    offline=false;
    await until(()=>run("table.inLobby && !table.recovery"),'missed closure');
    console.log('PASS missed room closure');
    await gm.run("table.setInLobby(false)");
    await wait(350);
    await run("table.setInLobby(false)");
    await until(()=>run("table.isConnected && !table.inLobby && !!table.myCharacter"),'joined new session');
    await wait(500);
    await drop();
    await gm.run("table.setInLobby(true)");
    await wait(350);
    await gm.run("table.setInLobby(false)");
    await wait(350);
    offline=false;
    await until(()=>run("table.inLobby && !table.recovery"),'new session for same campaign');
    console.log('PASS missed close followed by reopening the same campaign');
    bridge.close();
    return;
  }
  await until(()=>run('!!document.querySelector("[data-own-hero=yes]")?.offsetWidth && !!document.querySelector(".v-home")?.offsetWidth'),'miniature and HUD ready');
  await click('.v-home');
  await until(()=>run('(()=>{const b=document.querySelector("[data-own-hero=yes]").getBoundingClientRect();return Math.abs(b.x+b.width/2-innerWidth/2)<15})()'),'camera');
  await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));void 0");
  await until(()=>run("!!document.querySelector('.v-plan')"),'actions shortcut');
  console.log(await run("document.querySelector('.hud-action-library').innerText.slice(0,400)"));
  const before=await run('JSON.stringify([table.myCharacter.mp,table.campaign.combat,table.campaign.rollLog])');
  await click('[aria-label="Planejar Luar"]');
  await click('[aria-label="Planejar Rio de sombras"]');
  await until(()=>run("!!document.querySelector('.v-plan [data-missing=true]')"),'combined resource warning');
  assert.equal(await run('document.querySelector("[data-action-hotkey]").getAttribute("data-action-hotkey")'),'1');
  assert.equal(await run('JSON.stringify([table.myCharacter.mp,table.campaign.combat,table.campaign.rollLog])'),before);
  assert.equal(await run("document.querySelector('.v-plan li:nth-child(2) em').innerText.trim()"),'Faltam 2 PM');
  await click('[aria-label="Planejar Empurrar"]');
  assert.equal(await run("document.querySelector('.v-plan li:nth-child(3) em').innerText.trim()"),'Sem ação bônus');
  await shot('plano');
  await click('[aria-label="Retirar do plano · Empurrar"]');
  await click('.v-plan li:nth-child(2) div button');
  assert.equal(await run("document.querySelector('.v-plan li button').getAttribute('aria-label')"),'Rio de sombras');
  assert.equal(await run("document.querySelector('.v-plan li[data-conflict=true]>button').getAttribute('aria-label')"),'Luar');
  assert.equal(await run('JSON.stringify([table.myCharacter.mp,table.campaign.combat,table.campaign.rollLog])'),before);
  await run("var s=document.querySelector('.v-costs select');s.selectedIndex=2;s.dispatchEvent(new Event('change',{bubbles:true}));void 0");
  await until(()=>run("!document.querySelector('.skill-shelf').innerText.includes('Rio de sombras')"),'bonus filter');
  await click('.hud-action-library button[title^="Fechar"]');
  await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,currentTurnIndex:1}}))");
  await until(()=>run("table.campaign.combat.currentTurnIndex===1"),'next turn');
  await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));void 0");
  await until(()=>run("!!document.querySelector('.v-plan')"),'actions shortcut');
  await until(()=>run("document.querySelectorAll('.v-plan li>button:disabled').length===2"),'off-turn plan');
  await click('.hud-action-library button[title^="Fechar"]');
  await gm.run("table.updateCampaign(c=>({...c,combat:{...c.combat,active:false},questLog:[{id:'q',status:'active',category:'principal',title:'A última vigília',description:'Encontrar o vigia.',objectives:[{id:'o',text:'Visite o farol',completed:false}]}]}))");
  await until(()=>run("table.campaign.questLog?.[0]?.id==='q'"),'quest ready');
  await gm.run("table.sendHandout({title:'Carta do faroleiro',text:'Não acenda a lanterna. Os navios que vê na neblina naufragaram há cem anos.',recipientCharacterIds:[table.campaign.characters[0].id]})");
  await click('.v-store button');
  await run("table.dismissHandout()");
  const book=async title=>{
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}));void 0");
    await until(()=>run("!!document.querySelector('.v-results button')"),title);
    await run("Array.from(document.querySelectorAll('.v-results button')).find(b=>b.querySelector('span').textContent==="+JSON.stringify(title)+").click()");
    await wait(120);
  };
  await book('Minhas pistas');
  await until(()=>run("!!document.querySelector('.v-evidence textarea')"),'archive');
  await run("var field=document.querySelector('.v-evidence textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,'O sino tocou três vezes perto das falésias. Perguntar ao barqueiro.');field.dispatchEvent(new Event('input',{bubbles:true}));void 0");
  await run("var link=document.querySelector('.v-evidence select');link.value='q';link.dispatchEvent(new Event('change',{bubbles:true}));void 0");
  await click('.v-journey header button');
  await book('Minhas pistas');
  await until(()=>run("document.querySelector('.v-evidence textarea')?.value.includes('barqueiro')"),'personal notes restored');
  assert.equal(await run("document.querySelector('.v-evidence select').value"),'q');
  assert.equal(await gm.run("JSON.stringify(table.campaign).includes('barqueiro')||JSON.stringify(localStorage).includes('barqueiro')"),false);
  await shot('pistas');
  await click('.v-journey header button');
  await book('Diário da jornada');
  await click('.v-quests summary');
  await click('.v-quests button');
  await click('.v-journey header button');
  await until(()=>run("document.querySelector('.v-step')?.innerText.includes('1 pista')"),'tracker');
  await click('.v-step');
  await until(()=>run("document.querySelector('.v-quests details')?.open"),'tracked objective');
  await click('.v-journey header button');
  await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===c.activeMapId?{...m,strikeBackdrop:'ocean',weather:'embers',timeOfDay:'bloodmoon',weatherEffectsEnabled:false}:m)}))");
  await until(()=>run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).weather==='embers'"),'scene setting');
  const witness=await open('player','witness');
  const clients=[gm,player,witness];
  for(const client of clients)await client.run("window.cueIds=[];window.delayed=[];new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(node=>{if(node.matches?.('.v-strike-stage'))cueIds.push(table.pixelStrike.id)}))).observe(document.body,{childList:true});void 0");
  await run("Math.random=()=>0.7;{const c=table.campaign,a=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId);table.startCombatDuel({attackerCharacterId:a.id,attackerTokenId:'t0',attackerName:a.name,attackerColor:'#fff',actionTitle:'Arco das estrelas',attackFormula:'1d20+99',damageFormula:'2d4+6',damageType:'Perfuração',range:'Distância (18m)',actionCost:'Padrão',costMp:0,isWeaponAttack:true,diceSkin:'gold'},m.tokens[1])};void 0");
  await until(()=>run("table.activeDuel?.phase==='ready-attack'"),'ready');
  await run('table.rollDuelAttack()');
  await until(()=>run("table.activeDuel?.phase==='attack-result'"),'ordinary hit');
  assert.equal(await run("!!document.querySelector('.v-pixel-strike')"),false);
  await gm.run("table.dismissDuelReaction()");
  await wait(280);
  await run('table.rollDuelDamage()');
  for(const c of clients){
    await until(()=>c.run("table.activeDuel?.phase==='damage-result'"),'damage before film');
    assert.equal(await c.run("table.floatingVfx.some(v=>v.tokenId==='t1')"),false);
    assert.equal(await c.run("!!table.pixelStrike||!!document.querySelector('.v-pixel-strike')"),false);
  }
  const duelId=await run("table.activeDuel.id");
  await Promise.all([gm.run("table.dismissDuel()"),run("table.dismissDuel()")]);
  for(const c of clients){
    await until(()=>c.run("!table.activeDuel && document.querySelector('.v-strike-stage .v-pixel-strike')?.dataset.style==='ranged'"),'ranged film after closing');
    assert.equal(await c.run("table.pixelStrike.id"),duelId);
    await until(()=>c.run("table.projectileVfx.some(p=>p.shot==='bow')"),'map bow');
    await wait(60);
    assert.deepEqual(await c.run("table.projectileVfx.map(p=>p.shot)"),['bow']);
    assert.equal(await c.run("document.querySelector('.v-pixel-strike').dataset.shot"),"bow");
    assert.deepEqual(await c.run("[table.pixelStrike.weather,table.pixelStrike.timeOfDay,table.pixelStrike.place]"),['embers','bloodmoon','ocean']);
    const [width,flash]=await c.run("[document.querySelector('.v-pixel-strike').offsetWidth,table.activeBlackFlash]");
    assert.ok(width>350&&width<=448&&!flash,JSON.stringify({width,flash}));
  }
  await run("for(const anim of document.querySelector('.v-pixel-strike').getAnimations()){anim.pause();anim.currentTime=650;}void 0");
  await wait(90);
  const style=await run("(()=>{const el=document.querySelector('.v-pixel-strike');return [getComputedStyle(el).opacity, el.offsetHeight, getComputedStyle(el).clipPath]})()");
  assert.ok(style[0]==='1'&&style[1]>90,JSON.stringify(style));
  await shot('duelo');
  for(const c of clients){
    await until(()=>c.run("delayed.length>0"),'delayed hit');
    assert.equal(await c.run("delayed.every(([count,open])=>count===1&&!open)?new Set(delayed.map(d=>d[2])).size:0"),1);
  }
  await until(()=>run("!document.querySelector('.v-pixel-strike')"),'mini scene cleared');
  for(const c of clients)assert.deepEqual(await c.run("cueIds"),[duelId]);
  console.log('PASS ranged strike after simultaneous close, one per GM, player and witness');
  const state="JSON.stringify([table.campaign.maps.map(m=>[m.weather,m.timeOfDay,m.tokens.map(t=>t.hp)]),table.campaign.rollLog.length,table.myCharacter.mp])";
  const original=await run(state);
  await book('Teatro de golpes');
  await until(()=>run("document.querySelector('.v-gallery aside button')?.innerText.includes('Lua de sangue')"),'session replay');
  await run("var time=document.querySelector('.v-gallery input[type=range]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(time,'487');time.dispatchEvent(new Event('input',{bubbles:true}));void 0");
  await wait(120);
  assert.equal(await run("time.value"),'487');
  assert.equal(await run("time.max"),'2260');
  const setting="document.querySelector('.v-setting select[aria-label]')";
  assert.equal(await run(setting+'.value'),'ocean');
  assert.equal(await run(setting+'.options.length'),14);
  await shot('teatro');
  await run("(()=>{const s="+setting+";s.value='forest';s.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await wait(180);
  assert.equal(await run(setting+'.value'),'forest');
  await run("(()=>{const s=document.querySelector('.v-setting label:nth-child(5) select');s.value='rose';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await until(()=>run("document.querySelector('.v-gallery canvas').dataset.look==='rose'"),'costume preview');
  await click('.v-gallery aside button');
  assert.equal(await run("document.querySelector('.v-gallery canvas').dataset.look"),'auto');
  assert.equal(await run("table.campaign.maps.find(m=>m.id===table.campaign.activeMapId).strikeBackdrop"),'ocean');
  for(const [i,label] of ['Arco','Besta','Tiro','Adaga','Lança'].entries()){
    await click('.v-themes button:nth-child('+(1+i)+')');
    assert.equal(await run("document.querySelector('.v-gallery canvas').getAttribute('aria-label')"),label);
  }
  console.log('PASS shared bow and five distinct physical replay choices');
  await click('.v-schools [data-group=melee]');
  for(const i of [1,2,3]){
    await click('.v-blade-themes button:nth-of-type('+i+')');
    assert.equal(await run("document.querySelector('.v-gallery canvas').getAttribute('aria-label')"),'Cavaleiro em investida');
  }
  for(const id of ['axe','hammer','thrust','dagger','staff','fist']){
    await run("(()=>{const e=document.querySelector('.v-blade-themes select');e.value="+JSON.stringify(id)+";e.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await until(()=>run("document.querySelector('.v-gallery canvas').dataset.melee==="+JSON.stringify(id)),'melee '+id);
    assert.equal(await run("document.querySelector('.v-blade-themes button:nth-of-type(3)').ariaPressed"),'true');
  }
  await click('.v-schools [data-group=magic]');
  const frames=new Set();
  for(const kind of ['arcane','fireball','lightning','frost','curse','poison','radiant','thunder','blood','necrotic']){
    await click('[data-spell='+kind+']');
    assert.equal(await run("document.querySelector('.v-gallery canvas').dataset.kind"),kind);
    await run("(()=>{const t=document.querySelector('.v-transport input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(t,'661');t.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await wait(110);
    frames.add(await run("document.querySelector('.v-gallery canvas').toDataURL()"));
  }
  assert.equal(frames.size,10);
  await shot('teatro-magias');
  await click('[data-view=board]');
  const outcomes=new Set();
  for(const result of ['hit','miss','block']){
    await click('[data-outcome='+result+']');
    await click('.v-gallery [aria-label="Ir ao impacto"]');
    assert.equal(await run("document.querySelector('.v-gallery canvas').dataset.practice"),result);
    assert.equal(await run("document.querySelector('.v-gallery input').value"),'416');
    outcomes.add(await run("document.querySelector('.v-gallery canvas').toDataURL()"));
  }
  assert.equal(outcomes.size,3);
  await click('.v-schools [data-group=melee]');
  const shapes=new Set();
  for(const id of ['blade','axe','hammer','thrust','dagger','staff','fist']){
    await run("(()=>{const s=document.querySelector('.v-blade-themes select');s.value="+JSON.stringify(id)+";s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await wait(60);
    await click('.v-gallery [aria-label="Ir ao impacto"]');
    shapes.add(await run("document.querySelector('.v-gallery canvas').toDataURL()"));
    if(id==='axe')await shot('ensaio-bloqueio');
  }
  assert.equal(shapes.size,7);
  await click('.v-schools [data-group=shot]');
  const shots=new Set();
  for(const id of ['bow','bolt','shot','throw','spear']){
    await click('[data-shot='+id+']');
    await click('.v-gallery [aria-label="Ir ao impacto"]');
    shots.add(await run("document.querySelector('.v-gallery canvas').toDataURL()"));
  }
  assert.equal(shots.size,5);
  await click('.v-gallery [aria-label="Repetir automaticamente"]');
  await wait(1150);
  assert.ok(await run("!!document.querySelector('.v-gallery [aria-label=Pausar]')"));
  await click('.v-gallery [aria-label="Repetir automaticamente"]');
  await click('[data-view=film]');
  await click('.v-schools [data-group=magic]');
  for(const c of clients)assert.equal(await c.run("table.projectileVfx.length"),0);
  console.log('PASS local practice with seven melee silhouettes, five shots, hit, miss, block and loop');
  await click('.v-schools [data-group=melee]');
  assert.equal(await run("document.querySelector('.v-gallery canvas').dataset.melee"),'fist');
  await click('.v-schools [data-group=shot]');
  assert.equal(await run("document.querySelector('.v-themes [aria-pressed=true]').dataset.shot"),'spear');
  await click('.v-schools [data-group=magic]');
  assert.equal(await run("document.querySelector('.v-gallery canvas').dataset.kind"),'necrotic');
  console.log('PASS ten distinct spells and last choice in each group');
  assert.equal(await run("document.querySelector('.v-gallery canvas').dataset.melee"),undefined);
  await run("var weather=document.querySelector('.v-setting select');weather.value='snow';weather.dispatchEvent(new Event('change',{bubbles:true}));void 0");
  await wait(140);
  await click('.v-transport button:last-child');
  await click('.v-gallery aside button');
  assert.equal(await run("document.querySelector('.v-setting select').value"),'embers');
  assert.equal(await run(setting+'.value'),'ocean');
  assert.equal(await run(state),original);
  for(const c of clients)assert.deepEqual(await c.run("cueIds"),[duelId]);
  await click('.v-gallery header button');
  console.log('PASS map climate, private scrub, variant and replay without new effects or state changes');
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,tempHp:6}),maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,x:7}:t)}))}))");
  await until(()=>run("!!document.querySelector('.v-temp')"),'ward badge');
  await gm.run("table.applyDamage('t0',99,true);void 0");
  await wait(230);
  const maximum=await run('table.myCharacter.hp');
  await until(()=>run("table.floatingVfx.length===0"),'previous captions cleared');
  await gm.run("table.applyDamage('t0',3,false);void 0");
  await until(()=>run("table.myCharacter.tempHp===3 && document.querySelector('.v-impact-list')?.textContent.includes('Absorvido')"),'full shield');
  assert.equal(await run('table.myCharacter.hp'),maximum);
  await gm.run("table.applyDamage('t0',5,false);table.applyDamage('t1',3,true);void 0");
  await until(()=>run("document.querySelector('.v-impact-list')?.textContent.includes('−2 PV')"),'partial shield');
  await shot('protecao');
  assert.equal(await run('table.myCharacter.hp'),maximum-2);
  await gm.run("table.applyDamage('t0',10,true);void 0");
  for(const c of clients){
    await until(()=>c.run("table.floatingVfx.some(v=>v.tokenId==='t0'&&v.amount===2&&v.isHeal)"),'capped heal visible');
    await until(()=>c.run("table.campaign.combatLog.at(-1)?.summary.includes('+2 PV')"),'actual heal in log');
  }
  assert.equal(await run('table.myCharacter.hp'),maximum);
  console.log('PASS delayed shared impact, full and partial ward, capped heal and matching Chronicle');
  await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id!==c.activeMapId?m:{...m,tokens:[...m.tokens,{...m.tokens[1],id:'masked',type:'monster',referenceId:c.compendium.monsters[0].id,x:9,hp:20,maxHp:20,hideHpFromPlayers:true},{...m.tokens[1],id:'ghost',type:'monster',referenceId:c.compendium.monsters[0].id,x:10,hp:20,maxHp:20,isHidden:true}]} )}))");
  await until(()=>run("table.campaign.maps.some(m=>m.tokens.some(t=>t.id==='masked'))"),'hidden hp target');
  await gm.run("table.applyDamage('ghost',5);table.applyDamage('masked',7);void 0");
  await until(()=>gm.run("table.floatingVfx.some(v=>v.tokenId==='ghost'&&v.amount===5)&&table.floatingVfx.some(v=>v.tokenId==='masked'&&v.amount===7)"),'GM exact impact values');
  for(const c of [player,witness]){
    await until(()=>c.run("table.floatingVfx.some(v=>v.tokenId==='masked'&&v.state==='hidden'&&v.amount===0)"),'private HP amounts hidden');
    assert.equal(await c.run("table.floatingVfx.some(v=>v.tokenId==='ghost')"),false);
  }
  console.log('PASS protected impact numbers and invisible token suppression');
  await gm.run("table.updateCampaign(c=>({...c,maps:c.maps.map(m=>({...m,tokens:m.tokens.map(t=>t.id==='t1'?{...t,x:3}:t.id==='masked'?{...t,hideNameFromPlayers:true}:t)}))}))");
  await until(()=>run("table.campaign.maps.some(m=>m.tokens.some(t=>t.id==='t1'&&t.x===3))&&!table.floatingVfx.length"),'nearby heroes');
  const speak=(id,fields)=>"table.emitTokenSpeech({mapId:table.campaign.activeMapId,tokenId:'"+id+"',speakerName:'fake',color:'#fff',..."+JSON.stringify(fields)+"})";
  await run(speak('t1',{text:'indevido'}));
  await gm.run(speak('ghost',{text:'oculto'}));
  await gm.run(speak('masked',{text:'Quem vem lá?'}));
  for(const viewer of [player,witness]){
    await until(()=>viewer.run("Object.values(table.tokenSpeeches).some(e=>e.tokenId==='masked'&&e.speakerName==='???')"),'masked name');
    assert.equal(await viewer.run("Object.values(table.tokenSpeeches).some(e=>e.text==='indevido'||e.tokenId==='ghost')"),false);
  }
  await run("document.querySelector('[data-own-hero=yes]').dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}))");
  await click('details:has(.v-speak)>summary');
  await run("(()=>{const e=document.querySelector('.v-speak textarea');e.scrollIntoView({block:'center'});Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Ouvi passos na escada.');e.dispatchEvent(new Event('input',{bubbles:true}))})()");
  await until(()=>run("!!document.querySelector('.v-speak footer button:enabled')"),'composer ready');
  await shot('falar');
  await run("document.querySelector('.v-speak textarea').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))");
  await until(()=>witness.run("Object.values(table.tokenSpeeches).some(e=>e.text==='Ouvi passos na escada.')"),'token composer');
  await run(speak('t0',{text:'Apague a tocha.'}));
  await run(speak('t0',{reaction:'alert'}));
  await gm.run(speak('t1',{text:'Eu cubro a porta.'}));
  await until(()=>run("document.querySelectorAll('.v-voice').length===4&&document.querySelector('[data-speaking=t0] small')?.innerText==='+1'&&!!document.querySelector('.v-gesture')"),'four simultaneous bubbles');
  await shot('falas');
  assert.ok(await run("document.querySelector('[data-voice-anchor=t0]>[data-context-name]').getBoundingClientRect().right<document.querySelector('[data-voice-anchor=t1]>[data-context-name]').getBoundingClientRect().left"));
  assert.ok(await run("Array.from(document.querySelectorAll('.v-voice')).map(e=>e.getBoundingClientRect()).every((a,i,list)=>a.left>=0&&a.right<=innerWidth&&a.top>=0&&a.bottom<=innerHeight&&list.every((b,j)=>i===j||a.bottom<=b.top||a.right<=b.left||a.top>=b.bottom||a.left>=b.right))"));
  await until(()=>run("document.querySelector('[data-speaking=t0] p')?.innerText==='Apague a tocha.'"),'next line');
  console.log('PASS simultaneous speech, reactions, ownership and hidden speakers');
  const stageHero="table.enterRpSpotlight({slot:'left',speakerName:'Falso',characterId:table.myCharacter.id,dialogue:'Quem deixou a passagem aberta?',tone:'serious',color:'#999'})";
  const stageGuide="table.enterRpSpotlight({slot:'right',speakerName:'Segredo',tokenId:'masked',dialogue:'As pedras guardam mais de um segredo.',tone:'whisper',color:'#aaa'})";
  await Promise.all([run(stageHero),gm.run(stageGuide)]);
  for(const client of clients){
    await until(()=>client.run("!!table.rpSpotlight.left&&!!table.rpSpotlight.right"),'shared stage');
    assert.equal(await client.run("table.rpSpotlight.left.speakerName===table.campaign.characters[0].name"),true);
    if(client!==gm)assert.equal(await client.run("table.rpSpotlight.right.speakerName"),'???');
  }
  await until(()=>run("document.querySelector('[data-side=left] p')?.innerText.includes('passagem')"),'opening restored');
  await witness.run("table.clearRpSpotlight('left')");
  await click('.v-speaker button[title="Continuar diálogo"]');
  await run("(()=>{const e=document.querySelector('.v-answer textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Mostre o caminho.');e.dispatchEvent(new Event('input',{bubbles:true}))})()");
  await shot('resposta');
  await click('.v-answer button');
  await until(()=>gm.run("table.rpSpotlight.left?.dialogue==='Mostre o caminho.'"),'response');
  await gm.run(speak('masked',{text:'Sigam a luz das tochas.'}));
  await until(()=>run("document.querySelector('[data-side=right] p')?.innerText==='Sigam a luz das tochas.'"),'spoken line');
  await shot('dialogo');
  const fitsScene="Array.from(document.querySelectorAll('.v-script')).every(e=>{const a=e.getBoundingClientRect();return a.top>=0&&a.right<=innerWidth&&a.left>=0&&Array.from(document.querySelectorAll('.v-map-controls,.v-target,.hud-dock-shell,.map-tools')).every(n=>{const b=n.getBoundingClientRect();return a.bottom<=b.top||a.left>=b.right||a.right<=b.left})})";
  assert.ok(await run(fitsScene),'dialogue clear of map controls');
  const oldSize=w.getSize();
  w.setSize(820,615);await wait(200);
  await shot('dialogo-compacto');
  assert.ok(await run(fitsScene),'compact dialogue clear of map controls');
  w.setSize(...oldSize);await wait(180);
  await click('[data-side=right] button[title="Recolher só para mim"]');
  assert.equal(await run("document.querySelector('[data-side=right]').dataset.fold"),'true');
  assert.equal(await witness.run("document.querySelector('[data-side=right]').dataset.fold"),'false');
  await click('[data-side=right] button[title="Expandir retrato"]');
  await until(()=>run("document.querySelector('[data-side=right] p')?.innerText.includes('pedras')"),'restored dialogue');
  await gm.run("table.enterRpSpotlight({slot:'right',speakerName:'ghost',tokenId:'ghost',dialogue:'Segredo',tone:'normal',color:'#fff'})");
  await until(()=>gm.run("table.rpSpotlight.right?.tokenId==='ghost'"),'GM hidden speaker');
  await until(()=>run("!table.rpSpotlight.right"),'hidden character stays off stage');
  const newcomer=await open('player','late-stage');
  await until(()=>newcomer.run("table.rpSpotlight.left?.dialogue==='Mostre o caminho.'"),'late arrival in scene');
  assert.equal(await newcomer.run("table.rpSpotlight.right"),null);
  assert.equal(await newcomer.run("!!document.querySelector('.stage-recall')"),false);
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,playerColor:'#cc9966'})}))");
  await until(()=>newcomer.run("table.rpSpotlight.left?.color==='#cc9966'&&table.rpSpotlight.left.dialogue==='Mostre o caminho.'"),'appearance refresh preserves the line');
  newcomer.w.destroy();
  await Promise.all([gm.run("table.clearRpSpotlight('right')"),run("table.clearRpSpotlight('left')")]);
  await until(()=>gm.run("!table.rpSpotlight.right&&!table.rpSpotlight.left"),'concurrent exit');
  console.log('PASS simultaneous portraits, live replies, restoring opening, local fold, masked and hidden speakers');

  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i?h:{...h,concentratingSpell:'Voo',inspirationPoints:0})}))");
  await until(()=>run("table.myCharacter.concentratingSpell==='Voo'"),'concentration');
  await gm.run("table.applyDamage('t0',2,false,undefined,'Fogo');void 0");
  await until(()=>run("table.activeSavePrompt?.focusCheck?.damage===2"),'first check');
  await gm.run("table.applyDamage('t0',1,false,undefined,'Gelo');void 0");
  await click('.save-chamber button[title^="Abandonar"]');
  await shot('concentracao');
  await click('.save-chamber [role=alert] button');
  assert.equal(await run("table.myCharacter.concentratingSpell"),'Voo');
  await run("table.rollSavePromptTarget('t0')");
  await until(()=>run("!!table.pendingManualRoll"),'roll focus');
  await run("Math.random=()=>.89;table.executeManualRoll('normal');void 0");
  for(const c of clients) await until(()=>c.run("table.activeSavePrompt?.focusCheck?.damage===1"),'follow-up shared');
  await click('.save-chamber button[title^="Abandonar"]');
  await click('.save-chamber [role=alert] button:last-child');
  for(const c of clients)await until(()=>c.run("!table.activeSavePrompt&&!table.campaign.characters[0].concentratingSpell"),'confirmed loss');
  console.log('PASS concentration queue, cancel, success, shared follow-up and confirmed loss');
  if(fs.existsSync('release/previews/critico.html')){
    const preview=new BrowserWindow({width:1100,height:700,show:false,webPreferences:{backgroundThrottling:false}});
    await preview.loadFile(path.resolve('release/previews/critico.html'));
    const view=js=>preview.webContents.executeJavaScript(js);
    for(let i=0;i<2;i++){
      if(i)await view('document.querySelector("button").click()');
      await until(()=>view("!!document.querySelector('.v-pixel-strike')"),'standalone mini scene');
      assert.equal(await view("document.querySelector('.v-pixel-strike').dataset.style"),i?'melee':'ranged');
      await until(()=>view("!document.querySelector('.v-pixel-strike')"),'replay');
    }
    await view("document.querySelector('button:last-of-type').click()");
    await wait(240);
    assert.equal(await view("document.querySelector('p').textContent.includes('4 de 8')&&!document.querySelector('.v-pixel-strike')"),true);
    await preview.loadFile(path.resolve('release/previews/teatro.html'));
    await until(()=>view("!!document.querySelector('dialog[open] canvas')"),'gallery example');
    await view("document.querySelector('.v-gallery aside button:nth-of-type(3)').click()");
    await until(()=>view("document.querySelector('.v-setting select').value==='snow'"),'gallery replay with snow');
    await view("document.querySelector('.v-gallery header button').click()");
    await until(()=>view("!document.querySelector('dialog[open]')"),'close gallery example');
    preview.destroy();
    console.log('PASS standalone movie and replay');
  }
  await gm.run("table.setSecretRoll(true)");
  await until(()=>gm.run("table.secretRoll"),'secret toggled');
  await gm.run("table.quickRollFormula('Oráculo velado','1d20 + NIVEL',undefined,undefined,undefined,13,undefined,{characterId:table.campaign.characters[1].id})");
  await until(()=>gm.run("table.pendingManualRoll?.tray?.secret"),'private preview');
  assert.equal(await gm.run("table.pendingManualRoll.tray.source===table.campaign.characters[1].name"),true);
  const bonus=await gm.run('table.campaign.characters[1].level');
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,level:h.level+1}:h)}))");
  await until(()=>gm.run("table.campaign.characters[1].level==="+(bonus+1)),'sheet edit');
  await gm.run("Math.random=()=>.5;table.executeManualRoll('normal');void 0");
  await until(()=>gm.run("table.campaign.rollLog[0]?.title==='Oráculo velado'"),'private log');
  assert.equal(await gm.run("table.campaign.rollLog[0].total"),11+bonus);
  await gm.run("table.setSecretRoll(false)");
  await until(()=>gm.run("!table.secretRoll"),'public toggled');
  await gm.run("table.quickRollFormula('Estrela pública','1d6',undefined,undefined,undefined,3,undefined,{})");
  await until(()=>gm.run("!!table.pendingManualRoll"),'public prepared');
  await gm.run("table.executeManualRoll('normal');void 0");
  for(const c of [player,witness]){
    await until(()=>c.run("table.campaign.rollLog.some(r=>r.title==='Estrela pública')"),'shared log');
    assert.equal(await c.run("table.campaign.rollLog.some(r=>r.title==='Oráculo velado')"),false);
  }
  console.log('PASS locked modifiers, secret GM dice and public result on player and witness');
  await run("window.chatTest=true;table.setSecretRoll(true)");
  await click('.ledger-masthead button:nth-child(3)');
  await gm.run("table.sendChatMessage('A porta da cripta range.')");
  await witness.run("table.sendChatMessage('A chave não é de ferro. Guarde isso.',undefined,undefined,{recipientKey:'player:player'})");
  await until(()=>run("!!document.querySelector('.chat-transcript [data-channel=whisper] .v-chat-reply')"),'private reply');
  await click('.chat-transcript [data-channel=whisper] .v-chat-reply');
  const enter=async (selector,value)=>{
    await run("var field=document.querySelector("+JSON.stringify(selector)+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,"+JSON.stringify(value)+");field.dispatchEvent(new Event('input',{bubbles:true}));void 0");
    await wait(90);
  };
  await enter('.chat-composer input[type=text]','Encontrei uma fechadura sob o altar.');
  assert.equal(await run("document.querySelector('.chat-composer select').value"),'player:witness');
  await shot('sussurro');
  await click('.chat-composer button[type=submit]');
  await until(()=>witness.run("table.chatMessages.some(m=>m.isWhisper&&m.text.startsWith('Encontrei'))"),'reply routed');
  await click('.v-chat-tools button');
  await enter('.v-chat-tools input','fechadura');
  assert.equal(await run("document.querySelectorAll('.chat-transcript [data-channel]').length"),1);
  await enter('.chat-composer input[type=text]','/w Mestre');
  assert.ok(await run("document.querySelector('.chat-composer button[type=submit]').disabled"));
  await gm.run("table.updateCampaign(c=>({...c,characters:c.characters.map((h,i)=>i===1?{...h,name:c.characters[0].name,ownerPlayerId:'witness'}:h)}))");
  await until(()=>gm.run("table.campaign.characters[0].name===table.campaign.characters[1].name"),'same name');
  assert.ok(await gm.run("table.sendChatMessage('Nome ambíguo',table.campaign.characters[0].name)"));
  assert.equal(await gm.run("table.sendChatMessage('Cera lacrada',undefined,undefined,{recipientKey:'player:witness'})"),null);
  await until(()=>witness.run("table.chatMessages.some(m=>m.text==='Cera lacrada')"),'named recipient');
  assert.equal(await run("table.chatMessages.some(m=>m.text==='Cera lacrada')"),false);
  console.log('PASS private reply, search, incomplete whisper and same name isolation');
  console.log('PASS local clue, note privacy, quest link, tracker and deep link');
  console.log('PASS camera, contiguous shortcut, private plan, no spending, cost filter, off-turn block');
}).then(()=>finish(0),e=>{console.error(e);finish(1)});
async function finish(code) {
  for(const w of BrowserWindow.getAllWindows()) w.destroy();
  if(server && server.exitCode===null){const exited=new Promise(r=>server.once('exit',r));server.kill();await exited;}
  app.exit(code);
}
