const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('reshubDesktop', {
  isElectron: true,
  platform: process.platform,
  openDataFolder: () => ipcRenderer.invoke('reshub:open-data-folder'),
  onMenuAction: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('reshub:menu-action', listener);
    return () => ipcRenderer.removeListener('reshub:menu-action', listener);
  },
});
