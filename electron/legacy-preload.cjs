const {contextBridge,ipcRenderer}=require('electron');
if(process.isMainFrame)contextBridge.exposeInMainWorld('legacyLibrary',{
  notes:()=>ipcRenderer.invoke('chronicles:legacy-notes'),
  list:()=>ipcRenderer.invoke('chronicles:legacy-list'),
  copy:key=>ipcRenderer.invoke('chronicles:legacy-copy',key)
});
