// Desktop (Steam) entry point: runs the score server inside the app
// and shows the game in its own window.
const path = require('path');
const { app, BrowserWindow, Menu, shell } = require('electron');
const { startServer } = require('../server');

const launchedBySteam = Boolean(process.env.SteamAppId || process.env.SteamGameId);

// The Steam overlay can only draw over an Electron window when the GPU work
// runs in the main process. These switches are harmless outside Steam.
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('in-process-gpu');
  app.commandLine.appendSwitch('disable-direct-composition');
}

// Steam doesn't keep the setuid bit on chrome-sandbox, so on Linux and
// Steam Deck Electron refuses to start unless its sandbox is turned off.
// The window only ever loads this game's own local files.
if (process.platform === 'linux' && launchedBySteam) {
  app.commandLine.appendSwitch('no-sandbox');
}

const PREFERRED_PORT = 47823;

let mainWindow = null;
let scoreServer = null;

async function createWindow() {
  // Scores live in the player's own app-data folder, because the
  // Steam install folder may be read-only and is replaced on updates.
  // A fixed port keeps the page's origin the same between launches, so settings saved
  // in the page (mode, grid size, sound) are still there next time. If another program
  // holds the port, any free one still works; only those settings reset.
  const dbPath = path.join(app.getPath('userData'), 'highscores.db');
  try {
    scoreServer = await startServer({ dbPath: dbPath, port: PREFERRED_PORT });
  } catch (err) {
    scoreServer = await startServer({ dbPath: dbPath, port: 0 });
  }
  const appUrl = 'http://127.0.0.1:' + scoreServer.port + '/';

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 900,
    minWidth: 480,
    minHeight: 600,
    backgroundColor: '#1a1a2e',
    title: 'Focus Trainer',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Keep the window on the game; open any outside link in the browser.
  mainWindow.webContents.setWindowOpenHandler(function(details) {
    shell.openExternal(details.url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', function(event, url) {
    if (!url.startsWith(appUrl)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.once('ready-to-show', function() { mainWindow.show(); });
  mainWindow.on('closed', function() { mainWindow = null; });

  await mainWindow.loadURL(appUrl);
}

// Only one copy of the game at a time.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', function() {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(function() {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    return createWindow();
  }).catch(function(err) {
    console.error(err);
    app.exit(1);
  });

  // A game should quit when its window closes, on every platform,
  // so Steam sees it stop running.
  app.on('window-all-closed', function() { app.quit(); });

  app.on('before-quit', function() {
    if (scoreServer) scoreServer.close();
  });
}
