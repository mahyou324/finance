const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const { autoUpdater } = require('electron-updater');
const { spawn } = require('child_process');

if (isDev) {
  process.env['ELECTRON_DISABLE_SECURITY_WARNINGS'] = 'true';
}

const http = require('http');
const fs = require('fs');

let mainWindow;
let localServer = null;
let localServerPort = 0;
let apiServer = null;
let forzaAIProcess = null;

// ─── Forza AI (Ollama locale) ─────────────────────────────────────────
function getAIDirectory() {
  if (isDev) {
    return path.join(__dirname, '..', 'ai');
  }
  return path.join(process.resourcesPath, 'ai');
}

function startForzaAI(callback) {
  const aiDir = getAIDirectory();
  const ollamaBinary = path.join(aiDir, 'ollama.exe');
  const modelsDir = path.join(aiDir, 'models');

  if (!fs.existsSync(ollamaBinary)) {
    console.log('ℹ Forza AI binary not found at:', ollamaBinary);
    if (callback) callback(false);
    return;
  }

  if (!fs.existsSync(modelsDir)) {
    try { fs.mkdirSync(modelsDir, { recursive: true }); } catch (e) {}
  }

  process.env.OLLAMA_MODELS = modelsDir;
  process.env.OLLAMA_HOST = '127.0.0.1:11434';

  try {
    forzaAIProcess = spawn(ollamaBinary, [], {
      env: { ...process.env, OLLAMA_MODELS: modelsDir, OLLAMA_HOST: '127.0.0.1:11434' },
      stdio: 'ignore',
      detached: false,
    });

    forzaAIProcess.on('error', (err) => {
      console.error('Forza AI launch error:', err.message);
      forzaAIProcess = null;
      if (callback) callback(false);
    });

    forzaAIProcess.on('exit', (code) => {
      console.log('Forza AI process exited with code:', code);
      forzaAIProcess = null;
    });

    console.log('✓ Forza AI started (Ollama engine)');
    if (callback) callback(true);
  } catch (e) {
    console.error('Failed to start Forza AI:', e.message);
    if (callback) callback(false);
  }
}

function stopForzaAI() {
  if (forzaAIProcess) {
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(forzaAIProcess.pid), '/f', '/t'], { stdio: 'ignore' });
      } else {
        forzaAIProcess.kill('SIGTERM');
      }
    } catch (e) {
      console.error('Error stopping Forza AI:', e.message);
    }
    forzaAIProcess = null;
    console.log('✓ Forza AI stopped');
  }
}

function waitForForzaAI(maxRetries = 30, interval = 1000) {
  return new Promise((resolve) => {
    const http = require('http');
    let retries = 0;
    const check = () => {
      const req = http.get('http://127.0.0.1:11434/api/tags', (res) => {
        resolve(true);
      });
      req.on('error', () => {
        retries++;
        if (retries >= maxRetries) {
          resolve(false);
        } else {
          setTimeout(check, interval);
        }
      });
      req.setTimeout(2000, () => { req.destroy(); retries++; if (retries >= maxRetries) resolve(false); else setTimeout(check, interval); });
    };
    check();
  });
}

async function askForzaAI(question, contexte, module) {
  try {
    const ready = await waitForForzaAI(15, 1000);
    if (!ready) {
      return { success: false, error: 'Forza AI n\'est pas disponible. Vérifiez que le service est bien lancé.' };
    }
    const payload = JSON.stringify({
      model: 'llama3.1',
      prompt: `[Contexte: ${contexte || 'Général'}]\n[Module: ${module || 'Général'}]\n\nQuestion: ${question}\n\nRéponds en français de manière précise et professionnelle.`,
      stream: false,
      options: { temperature: 0.7, num_predict: 2048 }
    });
    const response = await new Promise((resolve, reject) => {
      const req = http.request({
        hostname: '127.0.0.1', port: 11434, path: '/api/generate',
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try { resolve(JSON.parse(data)); } catch { resolve({ response: data }); }
        });
      });
      req.on('error', reject);
      req.write(payload);
      req.end();
    });
    return { success: true, response: response.response || '', done: true };
  } catch (e) {
    return { success: false, error: 'Erreur de communication avec Forza AI: ' + e.message };
  }
}

// ─── API Backend Server (Express + SQLite) ────────────────────────────
function startAPIServer(callback) {
  if (apiServer) { callback(); return; }
  try {
    const backendPath = path.join(__dirname, '..', 'backend', 'dist', 'server.js');
    if (fs.existsSync(backendPath)) {
      const backend = require(backendPath);
      backend.start();
      console.log('✓ Backend API server started');
    } else {
      console.log('ℹ Backend not built — run: cd backend && npm run build');
    }
  } catch (e) {
    console.error('Backend API server error:', e.message);
  }
  callback();
}

// ─── Static File Server (production) ──────────────────────────────────
function startLocalServer(callback) {
  if (localServer) { callback(localServerPort); return; }
  
  localServer = http.createServer((req, res) => {
    let safeUrl = req.url.split('?')[0];
    safeUrl = decodeURIComponent(safeUrl).replace(/\\/g, '/');
    safeUrl = path.posix.normalize(safeUrl);
    if (safeUrl.startsWith('/')) safeUrl = safeUrl.slice(1);
    let filePath = path.resolve(path.join(__dirname, '../out', safeUrl));
    
    const outDir = path.resolve(__dirname, '../out');
    if (!filePath.startsWith(outDir)) {
      res.writeHead(403, { 'Content-Type': 'text/plain', 'X-Content-Type-Options': 'nosniff' });
      res.end('Forbidden');
      return;
    }
    
    if (!path.extname(filePath)) {
      let htmlPath = filePath + '.html';
      if (fs.existsSync(htmlPath)) { filePath = htmlPath; }
      else { filePath = path.join(__dirname, '../out', 'index.html'); }
    }
    
    fs.readFile(filePath, (err, data) => {
      if (err) {
        fs.readFile(path.join(__dirname, '../out', 'index.html'), (indexErr, indexData) => {
          if (indexErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain', 'X-Content-Type-Options': 'nosniff' });
            res.end('File not found');
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
            res.end(indexData);
          }
        });
        return;
      }
      let contentType = 'text/html; charset=utf-8';
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.js') contentType = 'application/javascript; charset=utf-8';
      else if (ext === '.css') contentType = 'text/css; charset=utf-8';
      else if (ext === '.json') contentType = 'application/json; charset=utf-8';
      else if (ext === '.png') contentType = 'image/png';
      else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
      else if (ext === '.gif') contentType = 'image/gif';
      else if (ext === '.svg') contentType = 'image/svg+xml';
      else if (ext === '.ico') contentType = 'image/x-icon';
      else if (ext === '.pdf') contentType = 'application/pdf';
      
      res.writeHead(200, { 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff' });
      res.end(data);
    });
  });
  
  localServer.listen(0, '127.0.0.1', () => {
    localServerPort = localServer.address().port;
    console.log(`✓ Frontend server: http://127.0.0.1:${localServerPort}`);
    callback(localServerPort);
  });
}

// ─── Window ───────────────────────────────────────────────────────────
function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: { nodeIntegration: false, contextIsolation: true, enableRemoteModule: false, preload: path.join(__dirname, 'preload.js') },
    icon: path.join(__dirname, '../public/icon.png'),
    show: false,
    titleBarStyle: 'default'
  });

  const startUrl = isDev ? 'http://localhost:9002' : `http://127.0.0.1:${port}`;
  mainWindow.loadURL(startUrl);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (isDev) mainWindow.webContents.openDevTools();
  });

  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.on('maximize', () => { mainWindow.webContents.send('window-maximized'); });
  mainWindow.on('unmaximize', () => { mainWindow.webContents.send('window-unmaximized'); });
}

// ─── App Lifecycle ────────────────────────────────────────────────────
app.whenReady().then(() => {
  // Démarrer Forza AI en arrière-plan
  startForzaAI(() => {});

  if (isDev) {
    createWindow(9002);
    createMenu();
  } else {
    startAPIServer(() => {
      startLocalServer((port) => {
        createWindow(port);
        createMenu();
      });
    });
  }
  
  if (!isDev) autoUpdater.checkForUpdatesAndNotify();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      if (isDev) { createWindow(9002); }
      else { startAPIServer(() => startLocalServer((port) => createWindow(port))); }
    }
  });
});

app.on('window-all-closed', () => {
  stopForzaAI();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  stopForzaAI();
});

app.on('will-quit', () => {
  stopForzaAI();
});

app.on('web-contents-created', (event, contents) => { contents.on('new-window', (event) => event.preventDefault()); });

// ─── Menu ─────────────────────────────────────────────────────────────
function createMenu() {
  const template = [
    {
      label: 'Fichier',
      submenu: [
        { label: 'Nouveau', accelerator: 'CmdOrCtrl+N', click: () => mainWindow.webContents.send('menu-new') },
        { label: 'Ouvrir', accelerator: 'CmdOrCtrl+O', click: () => mainWindow.webContents.send('menu-open') },
        { label: 'Sauvegarder', accelerator: 'CmdOrCtrl+S', click: () => mainWindow.webContents.send('menu-save') },
        { type: 'separator' },
        { label: 'Exporter PDF', accelerator: 'CmdOrCtrl+E', click: () => mainWindow.webContents.send('menu-export-pdf') },
        { label: 'Exporter Excel', accelerator: 'CmdOrCtrl+Shift+E', click: () => mainWindow.webContents.send('menu-export-excel') },
        { type: 'separator' },
        { label: 'Quitter', accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q', click: () => app.quit() }
      ]
    },
    {
      label: 'Édition',
      submenu: [
        { role: 'undo', label: 'Annuler' }, { role: 'redo', label: 'Rétablir' },
        { type: 'separator' }, { role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' },
        { role: 'paste', label: 'Coller' }, { role: 'selectall', label: 'Tout sélectionner' }
      ]
    },
    {
      label: 'Affichage',
      submenu: [
        { role: 'reload', label: 'Actualiser' }, { role: 'forceReload', label: 'Actualiser (force)' },
        ...(isDev ? [{ role: 'toggleDevTools', label: 'Outils de développement' }] : []),
        { type: 'separator' }, { role: 'resetZoom', label: 'Zoom normal' },
        { role: 'zoomIn', label: 'Zoom avant' }, { role: 'zoomOut', label: 'Zoom arrière' },
        { type: 'separator' }, { role: 'togglefullscreen', label: 'Plein écran' }
      ]
    },
    { label: 'Fenêtre', submenu: [{ role: 'minimize', label: 'Réduire' }, { role: 'close', label: 'Fermer' }] },
    {
      label: 'Aide',
      submenu: [
        {
          label: 'À propos',
          click: () => dialog.showMessageBox(mainWindow, {
            type: 'info', title: 'À propos',
            message: 'Forsa Finance ERP',
            detail: 'Logiciel de gestion pour entreprises algériennes\nVersion 1.0.0\n\nBase de données: SQLite + localStorage\nAPI REST embarquée'
          })
        }
      ]
    }
  ];
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// ─── IPC ──────────────────────────────────────────────────────────────
ipcMain.handle('show-save-dialog', async () => {
  return await dialog.showSaveDialog(mainWindow, { filters: [{ name: 'PDF Files', extensions: ['pdf'] }, { name: 'Excel Files', extensions: ['xlsx'] }, { name: 'All Files', extensions: ['*'] }] });
});
ipcMain.handle('show-open-dialog', async () => {
  return await dialog.showOpenDialog(mainWindow, { properties: ['openFile'], filters: [{ name: 'Excel Files', extensions: ['xlsx', 'xls'] }, { name: 'CSV Files', extensions: ['csv'] }, { name: 'All Files', extensions: ['*'] }] });
});

// ─── Forza AI IPC ─────────────────────────────────────────────────────
ipcMain.handle('forza-ai:ask', async (event, { question, contexte, module }) => {
  return await askForzaAI(question, contexte, module);
});

ipcMain.handle('forza-ai:status', async () => {
  const ready = await waitForForzaAI(3, 500);
  return { available: ready, engine: 'Forza AI', model: 'llama3.1' };
});

ipcMain.handle('forza-ai:restart', async () => {
  stopForzaAI();
  await new Promise(r => setTimeout(r, 2000));
  startForzaAI(() => {});
  return { success: true };
});

// ─── Auto-updater ─────────────────────────────────────────────────────
autoUpdater.on('checking-for-update', () => console.log('Checking for update...'));
autoUpdater.on('update-available', (info) => console.log('Update available.'));
autoUpdater.on('update-not-available', (info) => console.log('Update not available.'));
autoUpdater.on('error', (err) => console.log('Auto-updater error:', err));
autoUpdater.on('download-progress', (progressObj) => console.log(`Download: ${progressObj.percent}%`));
autoUpdater.on('update-downloaded', (info) => { console.log('Update downloaded'); autoUpdater.quitAndInstall(); });
