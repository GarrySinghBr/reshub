const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('reshubDesktop', {
  isElectron: true,
  platform: process.platform,
  pickFolder: () => ipcRenderer.invoke('reshub:pick-folder'),
  openDataFolder: (targetPath) => ipcRenderer.invoke('reshub:open-data-folder', targetPath),
  onMenuAction: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('reshub:menu-action', listener);
    return () => ipcRenderer.removeListener('reshub:menu-action', listener);
  },
});
