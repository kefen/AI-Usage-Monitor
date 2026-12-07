const {contextBridge,ipcRenderer}=require('electron');
ipcRenderer.on('desktop-update-progress',(_event,value)=>{
  if(Number.isInteger(value)&&value>=0&&value<=100)
    window.dispatchEvent(new CustomEvent('desktop-update-progress',{detail:value}));
});
contextBridge.exposeInMainWorld('aumDesktop',Object.freeze({
  dock:(command,value)=>ipcRenderer.invoke('desktop-dock',command,value),
  onDock:fn=>ipcRenderer.on('dock-state',(_event,state)=>fn(state)),
  openCodex:()=>ipcRenderer.invoke('demo8-action','open-codex'),
  showCodexPanel:()=>ipcRenderer.invoke('demo8-action','show-codex-panel'),
  showWorkspace:(page)=>ipcRenderer.invoke('demo8-action','show-workspace',page),
  panelPin:(pinned)=>ipcRenderer.invoke('demo8-action','panel-pin',pinned),
  copyClaude:()=>ipcRenderer.invoke('demo8-action','copy-claude'),
  copyClaudeStatusline:()=>ipcRenderer.invoke('demo8-action','copy-claude-statusline'),
  ...(['darwin','win32'].includes(process.platform)?{connectClaude:()=>ipcRenderer.invoke('demo8-action','connect-claude')} : {}),
  checkClaudeStatusline:()=>ipcRenderer.invoke('demo8-action','check-claude-statusline'),
  checkCodexSidebar:()=>ipcRenderer.invoke('demo8-action','check-codex-sidebar'),
  embeddedSidebar:(enabled)=>ipcRenderer.invoke('demo8-action','embedded-sidebar',enabled),
  chooseSidebarSettings:()=>ipcRenderer.invoke('demo8-action','choose-sidebar-settings'),
  syncSidebarFields:changes=>ipcRenderer.invoke('demo8-action','sync-sidebar-fields',changes),
  locateIntegration:(id)=>ipcRenderer.invoke('demo8-action','locate-integration',id),
  fitContent:(height)=>ipcRenderer.invoke('demo8-action','fit-content',height),
  checkUpdates:()=>ipcRenderer.invoke('demo8-action','check-updates'),
  setReducedTransparency:(reduced,theme='system',transparency=0)=>ipcRenderer.invoke('demo8-action','material',{reduced,theme,transparency}),
  quit:()=>ipcRenderer.invoke('demo8-action','quit')
}));
