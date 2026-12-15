// Run with electron tests/legacyNotes.cjs. No network or live user profiles.
const {app,session,WebContentsView}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'chronicles-notes-test-'));
app.setPath('userData',root);
app.disableHardwareAcceleration();
const {readVigilNotes}=require('../electron/legacy-notes.cjs');
const prefix='chronicle_player_private_notes_v1:';
async function book(profile,port,content){
  const storage=session.fromPath(path.join(root,profile),{cache:false});
  storage.protocol.handle('http',()=>new Response('<!doctype html>',{headers:{'content-type':'text/html'}}));
  const view=new WebContentsView({webPreferences:{session:storage}});
  await view.webContents.loadURL('http://localhost:'+port+'/');
  const key=prefix+'table:hero';
  await view.webContents.executeJavaScript(`localStorage.setItem('${key}',JSON.stringify([{title:'Teste',content:'${content}'}]));
    localStorage.setItem('chronicles.notebook.copy.${prefix}orphan','[{"title":"Hero","content":"Found"}]');
    localStorage.setItem('chronicles.notebook.copy.${prefix}table:hero','[{"title":"Hero","content":"Stale"}]');
    localStorage.setItem('unrelated','ignore');localStorage.setItem('${prefix}damaged','[');
    localStorage.setItem('chronicles.notebook.copy.${prefix}damaged','[{"title":"Old","content":"Restored"}]');`);
  storage.flushStorageData();
  return view;
}
app.whenReady().then(async()=>{
  assert.deepEqual(await readVigilNotes(root),[]);
  const main=await book('Chronicles',3001,'principal');
  const old=await book('Chronicles Vigilia',31371,'experimental');
  await new Promise(r=>setTimeout(r,500));
  const rows=await readVigilNotes(root);
  assert.equal(rows.length,3);
  assert.deepEqual(rows.map(row=>JSON.parse(row.data)[0].content).sort(),['Found','Restored','experimental']);
  for(const row of rows)assert.ok(row.key.startsWith(prefix+'Vigília:'));
  for(const view of [main,old]){
    const content=await view.webContents.executeJavaScript("JSON.parse(localStorage.getItem('"+prefix+"table:hero'))[0].content");
    assert.equal(content,view===main?'principal':'experimental');
    view.webContents.close();
  }
  console.log('PASS independent profiles, matching key, recovered mirror, unrelated keys excluded');
  app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});
