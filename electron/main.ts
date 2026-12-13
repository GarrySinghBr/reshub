import { app, BrowserWindow, dialog, ipcMain, Menu, shell, type MenuItemConstructorOptions } from 'electron';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow: BrowserWindow | null = null;
let serverClose: (() => Promise<void>) | null = null;
let appOrigin = '';

function sendMenuAction(action: string): void {
  mainWindow?.webContents.send('reshub:menu-action', action);
}

function buildAppMenu(): void {
  const isMac = process.platform === 'darwin';
  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Switch Research Folder…',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => sendMenuAction('switch-folder'),
        },
        {
          label: 'New Research Project...',
          accelerator: 'CmdOrCtrl+Shift+N',
          click: () => sendMenuAction('new-project'),
        },
        {
          label: 'Export Manuscript...',
          accelerator: 'CmdOrCtrl+E',
          click: () => sendMenuAction('export'),
        },
        { type: 'separator' },
        {
          label: isMac ? 'Reveal Local Vault in Finder' : 'Open Local Data Folder',
          click: () => {
            const dataDir = process.env.RESHUB_DATA_DIR || path.join(app.getPath('userData'), 'data');
            shell.openPath(dataDir);
          },
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Command Palette',
          accelerator: 'CmdOrCtrl+K',
          click: () => sendMenuAction('command-palette'),
        },
        {
          label: 'Toggle Zen Focus Mode',
          accelerator: 'CmdOrCtrl+\\',
          click: () => sendMenuAction('toggle-zen'),
        },
        {
          label: 'Toggle Light / Dark Theme',
          accelerator: 'CmdOrCtrl+Shift+L',
          click: () => sendMenuAction('toggle-theme'),
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac
          ? [{ type: 'separator' as const }, { role: 'front' as const }]
          : [{ role: 'close' as const }]),
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function resolveStartUrl(): Promise<string> {
  if (process.env.RESHUB_DEV_URL) {
    appOrigin = new URL(process.env.RESHUB_DEV_URL).origin;
    return process.env.RESHUB_DEV_URL;
  }

  process.env.RESHUB_EMBEDDED = '1';
  process.env.RESHUB_DATA_DIR = path.join(app.getPath('userData'), 'data');

  const appRoot = app.getAppPath();
  const serverEntry = path.join(appRoot, 'dist', 'server', 'server', 'src', 'index.js');
  const staticDir = path.join(appRoot, 'dist', 'client');

  const serverMod = (await import(pathToFileURL(serverEntry).href)) as {
    startServer: (opts: { port: number; host: string; staticDir: string }) => Promise<{
      port: number;
      close: () => Promise<void>;
    }>;
  };

  const started = await serverMod.startServer({
    port: 0,
    host: '127.0.0.1',
    staticDir,
  });
  serverClose = started.close;
  appOrigin = `http://127.0.0.1:${started.port}`;
  return appOrigin;
}

async function createWindow(url: string): Promise<void> {
  const preloadPath = path.join(app.getAppPath(), 'electron', 'preload.cjs');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 640,
    title: 'ResHub',
    backgroundColor: '#0B0C0E',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: process.platform === 'darwin' ? { x: 14, y: 15 } : undefined,
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('enter-full-screen', () => {
    mainWindow?.webContents.send('reshub:fullscreen-change', true);
  });

  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('reshub:fullscreen-change', false);
  });

  // Open external research links (DOI, arXiv, OpenAlex) in default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (appOrigin && targetUrl.startsWith(appOrigin)) {
      return { action: 'allow' };
    }
    if (/^https?:\/\//i.test(targetUrl)) {
      shell.openExternal(targetUrl);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(url);
}

ipcMain.handle('reshub:is-fullscreen', () => {
  return mainWindow?.isFullScreen() ?? false;
});

ipcMain.handle('reshub:pick-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow ?? undefined as unknown as BrowserWindow, {
    title: 'Connect Research Folder',
    buttonLabel: 'Connect Folder',
    defaultPath: app.getPath('home'),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('reshub:open-data-folder', async (_event, targetPath?: string) => {
  const dataDir =
    (typeof targetPath === 'string' && targetPath.trim()) ||
    process.env.RESHUB_DATA_DIR ||
    path.join(app.getPath('userData'), 'data');
  await shell.openPath(dataDir);
  return dataDir;
});

app.setName('ResHub');

app.whenReady().then(async () => {
  buildAppMenu();
  const url = await resolveStartUrl();
  await createWindow(url);

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow(url);
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  if (serverClose) {
    try {
      await serverClose();
    } catch {
      // ignore shutdown error
    }
    serverClose = null;
  }
});
