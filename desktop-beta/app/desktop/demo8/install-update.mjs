import {createHash,randomBytes} from 'node:crypto';
import {access,lstat,mkdir,mkdtemp,readFile,realpath,rename,rm,writeFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {basename,dirname,join,resolve} from 'node:path';
import {homedir,tmpdir} from 'node:os';
import {updateBytes,validateAsset} from '../../src/update.mjs';

const run=promisify(execFile);
const matches=(data,asset)=>data.length===asset.size&&createHash('sha256').update(data).digest('hex')===asset.sha256;
export async function fetchInstaller(asset,fetcher=fetch,progress=()=>{}){
  validateAsset(asset);
  const bytes=await updateBytes(asset.url,asset.size,true,fetcher,undefined,progress);
  if(!matches(bytes,asset))throw Error('E_UPDATE_CHECKSUM');
  return bytes;
}
async function detached(exe,args){
  const child=spawn(exe,args,{detached:true,stdio:'ignore',windowsHide:true,cwd:tmpdir()});
  await new Promise((ok,fail)=>{child.once('spawn',ok);child.once('error',fail);});child.unref();
}
async function prepareMac(image,version,bundle){
  if(!['/Applications',join(homedir(),'Applications')].some(dir=>bundle===join(dir,'AI Usage Monitor.app'))||
     await realpath(bundle)!==bundle)throw Error('E_UPDATE_INSTALL_LOCATION');
  await access(dirname(bundle),constants.W_OK);
  const stage=await mkdtemp(join(dirname(bundle),'.aum-update-'));
  const mount=join(stage,'mount'),next=join(stage,'next.app');
  let attached=false;
  try{
    await mkdir(mount);
    await run('/usr/bin/hdiutil',['attach','-readonly','-nobrowse','-mountpoint',mount,image]);
    attached=true;
    try{
      const candidate=join(mount,basename(bundle));
      if(!(await lstat(candidate)).isDirectory())throw Error('E_UPDATE_BUNDLE');
      await run('/usr/bin/ditto',[candidate,next]);
      const plist=join(next,'Contents/Info.plist');
      for(const [key,value] of [['CFBundleIdentifier','com.kefen.ai-usage-monitor'],['CFBundleShortVersionString',version]]){
        if((await run('/usr/libexec/PlistBuddy',['-c','Print :'+key,plist])).stdout.trim()!==value)throw Error('E_UPDATE_BUNDLE');
      }
      await run('/usr/bin/codesign',['--verify','--strict',next]);
    }finally{await run('/usr/bin/hdiutil',['detach',mount]);attached=false;}
    const helper=join(stage,'replace.sh');
    await writeFile(helper,await readFile(new URL('./replace-mac.sh',import.meta.url)),{mode:0o700});
    const nonce=randomBytes(24).toString('hex');
    await writeFile(join(stage,'expected'),version+':'+nonce,{flag:'wx',mode:0o600});
    return ()=>detached('/bin/sh',[helper,String(process.pid),bundle,stage,version,nonce]);
  }catch(e){
    // Never recurse into a mountpoint if detaching failed.
    if(!attached)await rm(stage,{recursive:true,force:true});
    throw e;
  }
}
export async function applyDesktopUpdate({app,dialog,win,asset,current}){
  const mac=process.platform==='darwin',zh=app.getLocale().startsWith('zh');
  const cache=join(app.getPath('userData'),'desktop-update-cache');
  await mkdir(cache,{recursive:true,mode:0o700});
  const file=join(cache,mac?'update.dmg':'update.exe');
  if(!await readFile(file).then(data=>matches(data,asset),()=>false)){
    let last=-1;
    const data=await fetchInstaller(asset,fetch,n=>{
      const percent=Math.floor(100*n/asset.size);
      if(percent!==last&&!win.isDestroyed()){
        last=percent;win.setProgressBar(n/asset.size);
        win.webContents.send('desktop-update-progress',percent);
      }
    });
    await writeFile(file+'.part',data,{mode:0o600});await rename(file+'.part',file);
  }
  win.setProgressBar(-1);
  const {response}=await dialog.showMessageBox(win,{type:'info',title:'AI Usage Monitor',
    message:zh?'更新已下载并校验':'Update downloaded and verified',detail:current+' → '+asset.version,
    buttons:zh?['重启并安装','稍后']:['Restart and install','Later'],defaultId:0,cancelId:1});
  if(response!==0)return {state:'deferred',version:asset.version,current};
  const launch=mac?await prepareMac(file,asset.version,resolve(process.resourcesPath,'../..')):
    ()=>detached(file,['--app-update']);
  await launch();setImmediate(()=>app.quit());return {state:'installing',version:asset.version,current};
}
