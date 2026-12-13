const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  checkTools: () => ipcRenderer.invoke('check-tools'),
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  openFolder: (folder) => ipcRenderer.invoke('open-folder', folder),
  download: (options) => ipcRenderer.invoke('download', options),
  cancel: () => ipcRenderer.invoke('cancel'),
  onProgress: (cb) => ipcRenderer.on('download-progress', (_e, value) => cb(value)),
  onLog: (cb) => ipcRenderer.on('download-log', (_e, line) => cb(line)),
  onDone: (cb) => ipcRenderer.on('download-done', (_e, result) => cb(result)),
});
