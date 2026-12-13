const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('reshubDesktop', {
  isElectron: true,
  platform: process.platform,
  isFullScreen: () => ipcRenderer.invoke('reshub:is-fullscreen'),
  onFullScreenChange: (callback) => {
    const listener = (_event, isFs) => callback(Boolean(isFs));
    ipcRenderer.on('reshub:fullscreen-change', listener);
    return () => ipcRenderer.removeListener('reshub:fullscreen-change', listener);
  },
  pickFolder: () => ipcRenderer.invoke('reshub:pick-folder'),
  openDataFolder: (targetPath) => ipcRenderer.invoke('reshub:open-data-folder', targetPath),
  onMenuAction: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('reshub:menu-action', listener);
    return () => ipcRenderer.removeListener('reshub:menu-action', listener);
  },
});
