import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:net';
import {appendFile,stat,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {desktopCodexExecutable} from './local-codex.mjs';
import {openCodex} from './actions.mjs';
const exec=promisify(execFile),pause=ms=>new Promise(r=>setTimeout(r,ms));
export const dailyDebugArguments=['--remote-debugging-address=127.0.0.1','--remote-debugging-port=9229'];
export function createCodexStarter({verify,available,inspect,confirm,stop,launch,log=async()=>{},delay=pause,attempts=30}){
 let pending;
 async function run(){
  const started=Date.now();
  const record=event=>log({...event,elapsedMs:Date.now()-started});
  let phase='inspect';
  const done=async state=>{await record({phase,state});return {state};};
  try{
   await record({phase,state:'begin'});
   if(await verify())return done('ready');
   let snapshot=await inspect();
   if(!await available())return done('port-conflict');
   if(snapshot.processes.length){
    phase='confirm';await record({phase,state:'requested'});if(!await confirm())return done('cancelled');
    await record({phase,state:'accepted'});
    if(await verify())return done('ready');
    if(!await available())return done('port-conflict');
    phase='stop';await record({phase,state:'confirmed',processIds:snapshot.processes.map(p=>p.pid)});await stop(snapshot);
    let exited=false;
    for(let i=0;i<attempts;i++){const current=await inspect();if(!current.processes.length){if(current.executable!==snapshot.executable)throw Error('Application changed');snapshot=current;exited=true;break;}await delay(1000);}
    if(!exited)return done('exit-timeout');
   }
   phase='launch';if(!await available())return done('port-conflict');
   // A second activation during the confirmation must not create another instance.
   const current=await inspect();if(current.processes.length||current.executable!==snapshot.executable)return done('instance-changed');
   await record({phase,state:'requested'});await launch(snapshot);await record({phase,state:'started'});
   phase='verify';for(let i=0;i<attempts;i++){if(await verify())return done('ready');await delay(1000);}
   return done('launch-timeout');
  }catch(error){await record({phase,state:'error',code:/^[A-Z_0-9]+$/.test(error.code||'')?error.code:'NATIVE_OPERATION_FAILED',errorType:error.name});return done('launch-failed');}
 }
 return {ensure(){if(!pending)pending=run().finally(()=>pending=null);return pending;}};
}
export function nativeCodexStarter({platform=process.platform,bundle,verify,confirm,logPath}){
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 for(const k of Object.keys(env))if(k.toLowerCase()==='psmodulepath')delete env[k];
 const run=(file,args)=>exec(file,args,{windowsHide:true,timeout:15000,maxBuffer:1024*1024,env});
 const ps=(action,snapshot)=>run(join(process.env.SystemRoot||'C:/Windows','System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoProfile','-NonInteractive','-File',fileURLToPath(new URL('./codex-process.ps1',import.meta.url)),'-Action',action,...(snapshot?['-Expected',Buffer.from(JSON.stringify(snapshot)).toString('base64')]:[])]).then(r=>JSON.parse(r.stdout));
 async function inspect(){
  if(platform==='win32')return ps('inspect');
  if(platform!=='darwin')throw Error('Unsupported platform');
  const cli=await desktopCodexExecutable({platform,bundle:bundle()});
  const root=cli.slice(0,cli.indexOf('/Contents/'));if(!root.endsWith('.app'))throw Error('Invalid app');
  const {stdout:name}=await run('/usr/bin/plutil',['-extract','CFBundleExecutable','raw','-o','-',join(root,'Contents/Info.plist')]);
  const executable=join(root,'Contents/MacOS',name.trim());
  const {stdout}=await run('/bin/ps',['-axo','pid=,comm=']);const processes=[];
  for(const line of stdout.split('\n')){const m=line.match(/^\s*(\d+)\s+(.+)$/);if(m?.[2]!==executable)continue;
   const {stdout:stamp}=await run('/bin/ps',['-p',m[1],'-o','lstart=']);processes.push({pid:Number(m[1]),startedAt:stamp.trim(),executablePath:executable});}
  return {executable,bundle:root,processes};
 }
 async function stop(snapshot){
  if(platform==='win32'){await ps('stop',snapshot);return;}
  const current=await inspect();
  for(const expected of snapshot.processes){const actual=current.processes.find(p=>p.pid===expected.pid);if(actual&&actual.startedAt!==expected.startedAt)throw Error('Process changed');}
  for(const expected of snapshot.processes){const actual=(await inspect()).processes.find(p=>p.pid===expected.pid);if(!actual)continue;if(actual.startedAt!==expected.startedAt||actual.executablePath!==expected.executablePath)throw Error('Process changed');process.kill(actual.pid,'SIGTERM');}
 }
 const available=()=>new Promise((resolve,reject)=>{const server=createServer();server.once('error',e=>e.code==='EADDRINUSE'?resolve(false):reject(e));server.listen({host:'127.0.0.1',port:9229,exclusive:true},()=>server.close(()=>resolve(true)));});
 async function launch(snapshot){
  if(platform==='darwin'){await run('/usr/bin/open',['-a',snapshot.bundle,'--args',...dailyDebugArguments]);return;}
  // Store activation retains package identity; direct exe spawning selects a different runtime.
  const result=await openCodex({platform,debug:true});
  if(result.state!=='requested')throw Error('Registered Codex activation failed');
 }
 async function log(event){
  if((await stat(logPath).catch(()=>null))?.size>1024*1024)await rename(logPath,logPath+'.previous').catch(()=>{});
  await appendFile(logPath,JSON.stringify({at:new Date().toISOString(),...event})+'\n',{mode:0o600});
 }
 return createCodexStarter({verify,available,inspect,stop,launch,confirm,log});
}
