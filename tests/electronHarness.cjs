const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const window = new BrowserWindow({
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  try {
    await window.loadURL('data:text/html,<html><body></body></html>');
    const bundle = fs.readFileSync(process.argv[2], 'utf8');
    const result = await window.webContents.executeJavaScript(`${bundle}\n;CampaignReactChecks.runReactChecks()`);
    process.stdout.write(`REACT_CHECKS:${JSON.stringify(result)}\n`);
    window.destroy();
    app.exit(0);
  } catch (error) {
    console.error(error);
    window.destroy();
    app.exit(1);
  }
}).catch((error) => { console.error(error); app.exit(1); });
