import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {homedir} from 'node:os';
import {join,posix} from 'node:path';
import {listTargets,evaluate} from '../../src/cdp.mjs';
import {rendererExpression} from '../../src/renderer-expression.mjs';
import {desktopCodexExecutable} from './local-codex.mjs';
const exec=promisify(execFile),port=9229;
const widget=()=>readFile(new URL('../../src/widget.js',import.meta.url),'utf8');
export async function verifyEmbeddedOwner({platform=process.platform,bundle,execute=exec,home=homedir()}={}){
 try{
  if(platform==='win32'){
   const script=`$ErrorActionPreference='Stop'; $p=Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1; if(!$p){exit 1}; $ls=@(Get-NetTCPConnection -State Listen | Where-Object LocalPort -eq 9229); if(!$ls.Count){exit 1}; foreach($l in $ls){if($l.LocalAddress -ne '127.0.0.1'){exit 1}; $proc=Get-Process -Id $l.OwningProcess; if($proc.Path -ne (Join-Path $p.InstallLocation 'app/ChatGPT.exe')){exit 1}}; 'verified'`;
   const env={...process.env};for(const k of Object.keys(env))if(k.toLowerCase()==='psmodulepath')delete env[k];
   const r=await exec(join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:8000,maxBuffer:8192,env});
   return r.stdout.trim()==='verified';
  }
  if(platform==='darwin'){
   if(!bundle){const cli=await desktopCodexExecutable({platform});bundle=cli.slice(0,cli.indexOf('/Contents/'));if(!bundle.endsWith('.app'))return false;}
   const {stdout:executable}=await execute('/usr/bin/plutil',['-extract','CFBundleExecutable','raw','-o','-',posix.join(bundle,'Contents/Info.plist')],{timeout:3000});
   if(!executable.trim()||/[\\/\r\n]/.test(executable.trim()))return false;
   const expected=posix.join(bundle,'Contents/MacOS',executable.trim());
   const {stdout}=await execute('/usr/sbin/lsof',['-nP','-iTCP:9229','-sTCP:LISTEN','-Fpn'],{timeout:3000});
   const listeners=new Map();let current;
   for(const line of stdout.trim().split('\n')){
    if(/^p\d+$/.test(line)){current=line.slice(1);listeners.set(current,0);}
    else if(line.startsWith('n')){
     if(!current||line!=='n127.0.0.1:9229')return false;
     listeners.set(current,listeners.get(current)+1);
    }
   }
   if(!listeners.size||[...listeners.values()].some(n=>!n))return false;
   const {stdout:processes}=await execute('/bin/ps',['-ww','-axo','pid=,ppid=,comm='],{timeout:3000,maxBuffer:1024*1024});
   const rows=new Map([...processes.matchAll(/^\s*(\d+)\s+(\d+)\s+(.+)$/gm)].map(m=>[m[1],{parent:m[2],path:m[3].trim()}]));
   const owners=[...listeners.keys()].filter(pid=>rows.get(pid)?.path===expected);
   if(owners.length!==1)return false;
   const owner=owners[0],helper=posix.join(home,'.codex/computer-use/Codex Computer Use.app/Contents/MacOS/SkyComputerUseService');
   // lsof also lists children that inherited the main process's socket.
   // Do not accept a familiar helper name without its full path and ancestry.
   for(const pid of listeners.keys()){
    if(pid===owner)continue;
    if(rows.get(pid)?.path!==helper)return false;
    let parent=rows.get(pid).parent;const seen=new Set([pid]);
    while(parent!==owner){
     if(!rows.has(parent)||seen.has(parent)||seen.size>=32)return false;
     seen.add(parent);parent=rows.get(parent).parent;
    }
   }
   return true;
  }
 }catch{}
 return false;
}
export function createEmbeddedSidebar({verify=verifyEmbeddedOwner,targets=()=>listTargets(port),read,
 paint=async(t,s)=>evaluate(t,port,rendererExpression(await widget(),s)),
 remove=t=>evaluate(t,port,"window.__localCodexMeter?.controllerId==='local-codex-sidebar-meter-v1' && window.__localCodexMeter.dispose()"),interval=15000,observe=()=>{}}={}){
 let enabled=false,generation=0,pending,timer,owned=[],report={state:'disabled'};
 const status=()=>({...report,enabled});
 async function tick(){
  if(!enabled)return status();if(pending)return pending;
  const epoch=generation;
  pending=(async()=>{
   if(!await verify()){report={state:'connection-required'};return status();}
   const state=await read();if(!enabled||epoch!==generation)return status();
   const candidates=await targets();let found=false;
   for(const target of candidates){
    if(!enabled||epoch!==generation)break;
    const result=await paint(target,state??{buckets:[],error:'Waiting for readings'});
    // Record only meter data, never target URLs or conversation content.
    try{await observe({at:new Date().toISOString(),fetchedAt:state?.fetchedAt??null,
     weeklyRemaining:state?.buckets?.flatMap(b=>b.windows??[]).find(w=>w.minutes===10080)?.remaining??null,
     lifetime:state?.usage?.lifetime??null,mounted:!!result?.mounted,
     layout:result?.layout??null,receipt:result?.receipt??null});}catch{}
    if(result?.reason==='not-main-shell')continue;
    if(result?.mounted){owned=[target];found=true;report={state:result.layout?.mode==='hidden'?'hidden':'connected',mode:result.layout?.mode??null,reason:result.layout?.reason??null,updatedAt:Date.now()};break;}
   }
   if(enabled&&epoch===generation&&!found)report={state:'waiting-for-window'};
   return status();
  })().catch(()=>{report={state:'connection-error'};return status();}).finally(()=>pending=null);
  return pending;
 }
 async function enable(){enabled=true;clearInterval(timer);timer=setInterval(()=>void tick(),interval);timer.unref?.();return tick();}
 async function disable(){enabled=false;generation++;clearInterval(timer);await pending;const previous=owned;owned=[];if(previous.length&&await verify())await Promise.all(previous.map(t=>remove(t).catch(()=>{})));report={state:'disabled'};return status();}
 return {enable,disable,tick,status};
}
