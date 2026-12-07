import {normalizeLimits} from '../../src/core.mjs';
import {normalizeUsage} from '../../src/activity-normalizer.mjs';
import {browserSnapshot} from '../../src/browser-snapshot.mjs';
import {readSnapshot} from '../../src/rpc.mjs';
import {codexPlan,projectCodexUsage} from './usage.mjs';
import {execFile} from 'node:child_process';
import {access,readdir,stat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {homedir} from 'node:os';
import {posix,win32} from 'node:path';
import {promisify} from 'node:util';

const exec=promisify(execFile);
async function windowsStorePackage(){
  const root=process.env.SystemRoot;
  if(!root||!win32.isAbsolute(root))return null;
  const env={...process.env};
  for(const key of Object.keys(env))if(key.toLowerCase()==='psmodulepath')delete env[key];
  const script="[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-AppxPackage -Name OpenAI.Codex -ErrorAction Stop | Select-Object -First 1 -ExpandProperty InstallLocation";
  const {stdout}=await exec(win32.join(root,'System32/WindowsPowerShell/v1.0/powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,encoding:'utf8',timeout:4500,maxBuffer:4096,env});
  return stdout.trim();
}
async function executable(file){
  try{await access(file,constants.X_OK);return (await stat(file)).isFile();}catch{return false;}
}
async function registeredBundles(){
  if(process.platform!=='darwin')return [];
  const {stdout}=await exec('/usr/bin/mdfind',["kMDItemCFBundleIdentifier == 'com.openai.codex'"],{timeout:3000,maxBuffer:65536});
  return stdout.trim().split('\n').filter(p=>posix.isAbsolute(p)&&p.endsWith('.app'));
}
export async function desktopCodexExecutable({platform=process.platform,home=homedir(),bundle=null,bundles=registeredBundles,
  windowsPackage=windowsStorePackage,isExecutable=executable}={}){
  if(platform==='win32'){
    const root=await windowsPackage();
    if(!root||!win32.isAbsolute(root)||/[\r\n]/.test(root))return null;
    const file=win32.join(root,'app/resources/codex.exe');
    return await isExecutable(file)?file:null;
  }
  if(platform==='darwin'){
    const roots=[bundle,'/Applications/Codex.app',posix.join(home,'Applications/Codex.app')].filter(Boolean);
    const probe=async root=>{
      const resources=posix.join(root,'Contents/Resources');
      for(const name of ['codex','codex-cli/CodexCLI.app/Contents/MacOS/codex','bin/codex','codex-'+(process.arch==='arm64'?'aarch64':'x86_64')+'-apple-darwin']){
        const file=posix.join(resources,name);
        if(await isExecutable(file))return file;
      }
      // Inspect only the selected app's resources. Never launch its GUI as the CLI.
      const dirs=[resources];
      for(let i=0;i<dirs.length&&i<384;i++){
        for(const entry of await readdir(dirs[i],{withFileTypes:true}).catch(()=>[])){
          const file=posix.join(dirs[i],entry.name);
          if(entry.isFile()&&entry.name==='codex'&&await isExecutable(file))return file;
          if(entry.isDirectory()&&!entry.name.endsWith('.lproj')&&dirs.length<384)dirs.push(file);
        }
      }
    };
    for(const root of roots){const file=await probe(root);if(file)return file;}
    for(const root of await bundles().catch(()=>[])){
      if(roots.includes(root))continue;
      const file=await probe(root);if(file)return file;
    }
    for(const file of ['/opt/homebrew/bin/codex','/usr/local/bin/codex',posix.join(home,'.local/bin/codex')])
      if(await isExecutable(file))return file;
  }
  return null;
}
export const codexHasReadings=data=>!!data&&(!data.missing||data.reportedPlan||data.activityAvailable||Object.values(data.metrics).some(value=>value!==null)||data.credits!==null||data.resetCredits!==null);
async function loadCodex(options,trace){
  const start=Date.now();
  let command;
  try{command=await desktopCodexExecutable(options);}
  finally{trace.discoveryMs=Date.now()-start;}
  if(!command)throw Object.assign(Error('Codex desktop not found'),{code:'desktop-not-found'});
  return readSnapshot({command,timeoutMs:7000,stages:trace});
}

export function localCodexReader({options=()=>({}),load=trace=>loadCodex(options(),trace),clock=Date.now}={}){
  let pending, cached=null, sidebar=null, last=0, lastGoodAt=0;
  let state='idle';
  let operation=0;
  const read=async(force=false,trace={})=>{
    trace.operation=operation;
    if(pending){trace.source='joined';return pending;}
    if(!force&&last&&clock()-last<30000&&(!cached?.stale||clock()-lastGoodAt<300000)){trace.source='cache';return cached;}
    trace.source='live';trace.operation=++operation;
    for(const key of ['initialize','quota','token'])trace[key]={status:'not-requested'};
    pending=Promise.resolve().then(()=>load(trace)).then(raw=>{
      state='no-readings';
      const now=clock();
      const quota=raw.limits?normalizeLimits(raw.limits,now):null;
      const activity=raw.usage?normalizeUsage(raw.usage,now):null;
      if(trace.quota.status==='response')trace.quota.status=quota&&(quota.buckets.length||quota.resetCredits!==null)?'data':'empty';
      if(trace.token.status==='response')trace.token.status=activity&&(activity.daily.length||activity.lifetime!==null)?'data':'empty';
      if(!raw?.limits&&!raw?.usage){if(raw?.limitsError||raw?.usageError)state='read-failed';return null;}
      const snapshot=browserSnapshot(quota,activity,now);
      snapshot.history=activity?.daily;
      const data=projectCodexUsage(snapshot,now);
      data.reportedPlan=codexPlan(raw.limits?.rateLimitsByLimitId?.codex?.planType??raw.limits?.rateLimits?.planType);
      if(!codexHasReadings(data))return null;
      sidebar={...(quota??{buckets:[],fetchedAt:null}),usage:activity??{},planBadge:data.reportedPlan??'?',planSource:data.reportedPlan?'desktop':'unknown'};
      state='desktop';
      return data;
    }).catch(error=>{state=error.code==='desktop-not-found'?'desktop-not-found':'read-failed';trace.failure=state;return null;})
      .then(value=>{
        if(value){lastGoodAt=clock();return cached={...value,lastGoodAt};}
        if(cached&&clock()-lastGoodAt<300000&&state!=='desktop-not-found'){
          state='cached';return cached={...cached,stale:true};
        }
        return cached=null;
      }).finally(()=>{last=clock();pending=null;});
    return pending;
  };
  return Object.assign(read,{state:()=>state,peek:()=>cached&&clock()-lastGoodAt<300000?cached:null,
    sidebarPeek:()=>sidebar&&cached&&clock()-lastGoodAt<300000?{...sidebar,...(state==='cached'?{error:'Last refresh failed'}:{})}:null});
}
