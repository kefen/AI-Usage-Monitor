import {lstat, readFile, rename, unlink, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const observationFile='claude-observation.json',maxBytes=131072,maxAgeMs=300000;
const bounded=(value,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=max?value:null;
const tokens=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const version=value=>typeof value==='string'&&value.length<=48&&/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(value)?value:null;

function windowReading(window,now){
  const empty=state=>({state,remaining:null,resetsAt:null});
  if(window===undefined)return empty('not-provided');
  const used=bounded(window?.used_percentage,100),reset=tokens(window?.resets_at);
  if(used===null||reset===null||reset>8640000000000)return empty('invalid');
  if(reset*1000<=now)return empty('expired');
  return {state:'reported',remaining:Math.round((100-used)*100)/100,resetsAt:reset};
}

export function inspectStatusline(input,now=Date.now()){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('E_STATUSLINE_INVALID');
  const usage=input.context_window?.current_usage;
  return {
    version:1,source:'statusline-experimental',receivedAt:now,providerObservedAt:null,cliVersion:version(input.version),
    windows:{short:windowReading(input.rate_limits?.five_hour,now),week:windowReading(input.rate_limits?.seven_day,now)},
    context:{
      usedPercentage:bounded(input.context_window?.used_percentage,100),
      requestInputTokens:tokens(usage?.input_tokens),requestOutputTokens:tokens(usage?.output_tokens),
      requestCacheReadTokens:tokens(usage?.cache_read_input_tokens),requestCacheWriteTokens:tokens(usage?.cache_creation_input_tokens)
    },
    costEstimate:bounded(input.cost?.total_cost_usd,Number.MAX_SAFE_INTEGER),
    accountVerified:false,notificationEligible:false
  };
}

export function observationView(value,now=Date.now()){
  if(value?.version!==1||value.source!=='statusline-experimental'||!Number.isSafeInteger(value.receivedAt)||value.receivedAt<0||value.receivedAt>now)return null;
  const old=now-value.receivedAt>maxAgeMs;
  const window=key=>{
    const item=value.windows?.[key],remaining=bounded(item?.remaining,100),reset=tokens(item?.resetsAt);
    const empty=state=>({state,remaining:null,resetsAt:null});
    if(['not-provided','invalid','expired'].includes(item?.state))return empty(item.state);
    if(item?.state!=='reported'||remaining===null||reset===null||reset>8640000000000)return empty('invalid');
    if(reset*1000<=now)return empty('expired');
    return {state:old?'stale':'reported',remaining,resetsAt:reset};
  };
  const context=value.context;
  return {version:1,source:'statusline-experimental',receivedAt:value.receivedAt,providerObservedAt:null,cliVersion:version(value.cliVersion),stale:old,
    windows:{short:window('short'),week:window('week')},
    context:{usedPercentage:bounded(context?.usedPercentage,100),requestInputTokens:tokens(context?.requestInputTokens),
      requestOutputTokens:tokens(context?.requestOutputTokens),requestCacheReadTokens:tokens(context?.requestCacheReadTokens),
      requestCacheWriteTokens:tokens(context?.requestCacheWriteTokens)},
    costEstimate:bounded(value.costEstimate,Number.MAX_SAFE_INTEGER),accountVerified:false,notificationEligible:false};
}

export async function readClaudeObservation(root){
  const path=join(root,observationFile);
  try{
    const stat=await lstat(path);
    if(!stat.isFile()||stat.size>maxBytes)return null;
    const data=await readFile(path);
    return data.length<=maxBytes?observationView(JSON.parse(data.toString('utf8'))):null;
  }catch{return null;}
}

async function main(){
  const [operation,root]=process.argv.slice(2);
  if(!['inspect','capture','capture-desktop'].includes(operation)||operation!=='inspect'&&!root)throw new Error('E_STATUSLINE_INVALID');
  const chunks=[];let bytes=0;
  for await(const chunk of process.stdin){bytes+=chunk.length;if(bytes>maxBytes)throw new Error('E_STATUSLINE_INVALID');chunks.push(chunk);}
  const view=inspectStatusline(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  if(operation==='inspect'){process.stdout.write(JSON.stringify(view)+'\n');return;}
  const stat=await lstat(root);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw new Error('E_STATUSLINE_INVALID');
  if(operation==='capture'){
    const {readWorkspace}=await import('./workspace-settings.mjs');
    if(!(await readWorkspace(root)).providers.claude.enabled)return;
  }
  const dest=join(root,observationFile),temp=dest+'.'+randomUUID()+'.tmp';
  try{
    await writeFile(temp,JSON.stringify(view)+'\n',{flag:'wx',mode:0o600});
    await rename(temp,dest);
  }finally{await unlink(temp).catch(()=>{});}
  if(operation==='capture-desktop')return;
  const parts=['AI Usage Monitor'];
  for(const [name,window] of [['5h',view.windows.short],['7d',view.windows.week]])
    if(window.state==='reported')parts.push(name+' '+window.remaining+'% left');
  process.stdout.write(parts.join(' | ')+'\n');
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{
  process.stderr.write('E_STATUSLINE_INVALID\n');
  process.exitCode=1;
});
