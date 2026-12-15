const {installLibrary}=require('./legacy-library.cjs');
const { app, BrowserWindow, dialog, shell, ipcMain } = require('electron');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const backend = require('./backend.cjs');
const instance = require('node:crypto').randomUUID();
let backendPid;
function launch(file,args,options){
  const child=spawn(file,args,{...options,env:{...options.env,CHRONICLES_INSTANCE:instance}});
  child.on('error',error=>{child.spawnError=error;console.error(error);});
  return child;
}
const path = require('node:path');

const SERVER_PORT = 31371;
const ROOT_DIR = path.resolve(__dirname, '..');

let mainWindow = null;
let serverProc = null;

app.setName('Chronicles Vigilia');
const profile = path.join(app.getPath('appData'), 'Chronicles Vigilia');
let profileReady = false;
try {
  fs.mkdirSync(profile, { recursive: true });
  app.setPath('userData', profile);
  profileReady = true;
} catch (error) {
  dialog.showErrorBox('Chronicles — Pasta indisponível','Confira o acesso à pasta da Vigília e o espaço livre em disco.\n\n'+profile);
}
const gotLock = profileReady && app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function startupError(reason, code) {
  const message = reason==='active'
    ? 'Outra mesa da Vigília ainda está aberta. Feche a sessão anterior antes de iniciar outra versão.'
    : reason==='occupied'||code===3
    ? 'A porta 31371 está ocupada. Confira se outra janela da Vigília está aberta e tente de novo.'
    : reason==='timeout'
    ? 'A porta 31371 não respondeu a tempo. Aguarde o encerramento da sessão anterior e tente de novo.'
    : reason==='save'
    ? 'A sessão anterior ainda não confirmou o encerramento. Confira a gravação da mesa e o espaço em disco.'
    : code===2
    ? 'Não foi possível abrir os dados da mesa. Confira o espaço livre e o acesso à pasta de dados.'
    : 'O servidor local não iniciou. Confira os arquivos da Vigília e o espaço livre em disco.';
  dialog.showErrorBox('Chronicles — Não foi possível abrir a mesa',message+'\n\nPasta da Vigília\n'+app.getPath('userData'));
  return false;
}

async function startBackendServer() {
  const expectedDistDir = app.isPackaged
    ? path.resolve(process.resourcesPath, 'dist')
    : path.resolve(ROOT_DIR, 'dist');

  const existing = await backend.inspect(SERVER_PORT);
  const action = backend.plan(existing,app.getVersion(),expectedDistDir,app.isPackaged);
  if (action==='reuse') return true;
  if (action==='replace') {
    if (!await backend.shutdown(SERVER_PORT,existing.data.pid,true) ||
        !await backend.waitForFree(SERVER_PORT)) return startupError('save');
  } else if (action!=='free') return startupError(action);

  if (app.isPackaged) {
    const serverBundle = path.join(process.resourcesPath, 'server', 'server.cjs');
    const distDir = path.join(process.resourcesPath, 'dist');
    const userDataDir = app.getPath('userData');
    const dataDir = path.join(userDataDir, 'data');
    const bundledCloudflared = path.join(process.resourcesPath, 'bin', 'cloudflared.exe');
    const cloudflaredPath = fs.existsSync(bundledCloudflared)
      ? bundledCloudflared
      : path.join(userDataDir, 'bin', 'cloudflared.exe');

    fs.mkdirSync(dataDir, { recursive: true });
    const logPath = path.join(userDataDir, 'chronicles-server.log');
    const logFd = fs.openSync(logPath, 'w');

    try {
      serverProc = launch(process.execPath, [serverBundle], {
        cwd: userDataDir,
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: '1',
          PORT: String(SERVER_PORT),
          CHRONICLES_DATA_DIR: dataDir,
          CHRONICLES_DIST_DIR: distDir,
          CLOUDFLARED_BIN: cloudflaredPath,
        },
        windowsHide: true,
        stdio: ['ignore', logFd, logFd],
      });
    } finally {
      fs.closeSync(logFd);
    }
    return;
  }

  // Development mode: prefer live tsx server so stale dist-server/server.cjs never runs by accident
  const tsxCli = path.join(ROOT_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const serverEntry = path.join(ROOT_DIR, 'server', 'index.ts');
  if (fs.existsSync(tsxCli) && fs.existsSync(serverEntry)) {
    serverProc = launch(process.execPath, [tsxCli, serverEntry], {
      cwd: ROOT_DIR,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', PORT: String(SERVER_PORT) },
      windowsHide: true,
      stdio: 'ignore',
    });
    return;
  }

  const compiledServer = path.join(ROOT_DIR, 'dist-server', 'server.cjs');
  if (fs.existsSync(compiledServer)) {
    serverProc = launch(process.execPath, [compiledServer], {
      cwd: ROOT_DIR,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', PORT: String(SERVER_PORT) },
      windowsHide: true,
      stdio: 'ignore',
    });
  }
}

function stopBackendServer() {
  if (!serverProc || !serverProc.pid || serverProc.exitCode!==null || serverProc.signalCode!==null) return;
  const pid = serverProc.pid;
  serverProc = null;
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], {
        windowsHide: true,
        timeout: 3000,
      });
    } else {
      process.kill(pid, 'SIGTERM');
    }
  } catch {
    // ignore
  }
}

async function createDesktopWindow() {
  const started = await startBackendServer();
  if (started === false) return app.quit();
  if (!started) {
    if (!serverProc) {startupError('failed');return app.quit();}
    for (;;) {
      const ready=await backend.waitForReady({port:SERVER_PORT,version:app.getVersion(),instance,child:serverProc});
      if (ready.kind==='chronicles') {backendPid=ready.data.pid;break;}
      if (ready.kind==='timeout') {
        const choice=await dialog.showMessageBox({
          type:'warning',title:'Chronicles · Abrindo a mesa',
          message:'O servidor ainda está carregando os dados.',
          detail:'A abertura pode demorar com campanhas grandes ou quando o disco está ocupado.',
          buttons:['Continuar aguardando','Cancelar abertura'],defaultId:0,cancelId:0,noLink:true
        });
        if (choice.response===0) continue;
      } else startupError(ready.kind,ready.code);
      stopBackendServer();
      return app.quit();
    }
  }

  const iconCandidate = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(ROOT_DIR, 'build', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: true,
    title: 'Chronicles — Mesa Virtual de RPG',
    backgroundColor: '#08090d',
    autoHideMenuBar: true,
    ...(fs.existsSync(iconCandidate) ? { icon: iconCandidate } : {}),
    webPreferences: {
      preload:path.join(__dirname,'legacy-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  installLibrary(ipcMain,mainWindow,'http://localhost:'+SERVER_PORT,app.getPath('appData'));
  mainWindow.show();
  mainWindow.focus();

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('close',gracefulQuit);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  await mainWindow.loadURL(`http://localhost:${SERVER_PORT}`);
}

const gracefulQuit=require('./close-session.cjs')({
  async save(){
    if(!backendPid)return true;
    if(!serverProc||serverProc.exitCode!==null||serverProc.signalCode!==null)return false;
    mainWindow?.setProgressBar(2);
    try{
      if(!await backend.shutdown(SERVER_PORT,backendPid))return false;
      await backend.waitForFree(SERVER_PORT,1500);
      return true;
    }finally{mainWindow?.setProgressBar(-1);}
  },
  async ask(){
    const stopped=!serverProc||serverProc.exitCode!==null||serverProc.signalCode!==null;
    const options={
      type:'warning',title:'Chronicles · Gravação pendente',
      message:'O servidor não confirmou a última gravação.',
      detail:stopped?'O servidor local parou. Você pode voltar à mesa para conferir os dados que ainda estão na tela antes de sair. As últimas alterações podem ser perdidas.':
        'Confira o espaço em disco e o acesso à pasta de dados. Se sair agora, as últimas alterações podem ser perdidas.',
      buttons:stopped?['Voltar à mesa','Sair sem confirmação']:['Tentar salvar de novo','Voltar à mesa','Sair sem confirmação'],
      defaultId:0,cancelId:stopped?0:1,noLink:true
    };
    const answer=mainWindow?await dialog.showMessageBox(mainWindow,options):await dialog.showMessageBox(options);
    return stopped?answer.response+1:answer.response;
  },
  quit(){stopBackendServer();app.quit();}
});

if (gotLock) {
  app.whenReady().then(createDesktopWindow).catch(error=>{
    console.error(error);
    startupError('failed',['EACCES','EPERM','ENOSPC','ENOTDIR'].includes(error.code)?2:1);
    app.quit();
  });

  app.on('before-quit',gracefulQuit);
  app.on('window-all-closed', () => {
    void gracefulQuit();
  });
}
