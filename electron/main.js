const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const { autoUpdater } = require('electron-updater');

if (isDev) {
  process.env['ELECTRON_DISABLE_SECURITY_WARNINGS'] = 'true';
}

const http = require('http');
const fs = require('fs');

let mainWindow;
let localServer = null;
let localServerPort = 0;
let apiServer = null;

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
    let filePath = path.join(__dirname, '../out', safeUrl);
    
    if (!path.extname(filePath)) {
      let htmlPath = filePath + '.html';
      if (fs.existsSync(htmlPath)) { filePath = htmlPath; }
      else { filePath = path.join(__dirname, '../out', 'index.html'); }
    }
    
    fs.readFile(filePath, (err, data) => {
      if (err) {
        fs.readFile(path.join(__dirname, '../out', 'index.html'), (indexErr, indexData) => {
          if (indexErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('File not found');
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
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
      
      res.writeHead(200, { 'Content-Type': contentType });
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

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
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
        { role: 'toggleDevTools', label: 'Outils de développement' },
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

// ─── Auto-updater ─────────────────────────────────────────────────────
autoUpdater.on('checking-for-update', () => console.log('Checking for update...'));
autoUpdater.on('update-available', (info) => console.log('Update available.'));
autoUpdater.on('update-not-available', (info) => console.log('Update not available.'));
autoUpdater.on('error', (err) => console.log('Auto-updater error:', err));
autoUpdater.on('download-progress', (progressObj) => console.log(`Download: ${progressObj.percent}%`));
autoUpdater.on('update-downloaded', (info) => { console.log('Update downloaded'); autoUpdater.quitAndInstall(); });
