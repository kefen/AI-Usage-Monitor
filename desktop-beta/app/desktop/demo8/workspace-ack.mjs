import {join,dirname,resolve} from 'node:path';
import {lstat,realpath,readFile,writeFile,rename} from 'node:fs/promises';
import {homedir} from 'node:os';
const shown=w=>!w.isDestroyed()&&w.isVisible()&&!w.isMinimized();
export async function workspaceReady(win,version){
  if(!shown(win)||win.webContents.getURL().split('?')[0]!=='aum-preview://demo8/docs/previews/dual-platform-v2/frosted.html')return false;
  const painted=await win.webContents.executeJavaScript(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const main=document.querySelector('.app-main h1'),rect=main?.getBoundingClientRect();
    resolve(document.visibilityState==='visible'&&!!rect&&rect.width>0&&rect.height>0&&
      document.querySelector('.sidebar-version strong')?.textContent.trim()===${JSON.stringify(version)});
  })))`);
  return painted&&shown(win);
}
export async function acknowledgeMacWorkspace(arg,win,version){
  const m=/^--aum-upgrade=(\.aum-update-[A-Za-z0-9]{6}):([a-f0-9]{48})$/.exec(arg);
  if(!m)return;
  const bundle=resolve(process.resourcesPath,'../..'),stage=join(dirname(bundle),m[1]);
  if(!['/Applications',join(homedir(),'Applications')].some(dir=>bundle===join(dir,'AI Usage Monitor.app'))||
    await realpath(stage)!==stage||(await lstat(stage)).uid!==process.getuid())return;
  if((await readFile(join(stage,'expected'),'utf8'))!==version+':'+m[2])return;
  if(!await workspaceReady(win,version))return;
  const temp=join(stage,'ready.tmp');
  await writeFile(temp,version+':'+m[2]+':'+process.pid,{flag:'wx',mode:0o600});
  await rename(temp,join(stage,'ready'));
}
