import {lstat, open, readFile, rename, unlink, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {displayKeys, normalizeDisplay} from './display-settings.mjs';
import {normalizeMembership} from './settings.mjs';
import {readClaudeObservation} from './claude-statusline.mjs';

export const WORKSPACE_FILE = 'workspace-v2.json';
const schema = 2;
const maxBytes = 65536;
const scopes = ['tool', 'workspace', 'quick'];
const catalog = {
  codex: displayKeys,
  claude: ['plan','short','week','reset','renewal','model','context','sessionTokens','sessionCost']
};
const claudeDefaults = {tool:['model','context','short','week'],workspace:catalog.claude,quick:['short','week','reset','model','context']};
const recordStrings = {plan:80,tier:40,purchaseDate:10,date:10,kind:7,planSource:16,detectedAt:40};
const recordFlags = ['enabled','annualEstimate','monthlyEstimate','estimated','manualOverride'];
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
const invalid = () => new Error('E_CONFIG_INVALID');

async function optionalJson(root,name){
  const path=join(root,name);
  let stat;
  try{stat=await lstat(path);}catch(error){if(error.code==='ENOENT')return undefined;throw error;}
  if(!stat.isFile()||stat.size>maxBytes)throw invalid();
  const body=await readFile(path);
  if(body.length>maxBytes)throw invalid();
  try{return JSON.parse(body.toString('utf8').replace(/^\uFEFF/,''));}catch{throw invalid();}
}
function recordView(raw){
  const view={};
  for(const [key,limit] of Object.entries(recordStrings)){
    if(typeof raw?.[key]==='string'&&raw[key].length<=limit)view[key]=raw[key];
  }
  for(const key of recordFlags)if(typeof raw?.[key]==='boolean')view[key]=raw[key];
  return view;
}
function dateValid(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;
}
function checkedRecord(record){
  if(!object(record))throw invalid();
  const view=recordView(record);
  if(Object.keys(view).length!==Object.keys(record).length||!view.plan?.trim())throw invalid();
  if((Object.hasOwn(view,'date')&&!dateValid(view.date))||(Object.hasOwn(view,'purchaseDate')&&!dateValid(view.purchaseDate)))throw invalid();
  if(view.kind&&!['renewal','expiry'].includes(view.kind))throw invalid();
  if(view.date&&view.purchaseDate&&view.date<view.purchaseDate)throw invalid();
  if(view.monthlyEstimate&&view.annualEstimate)throw invalid();
  return view;
}
function checkedFields(provider,fields){
  if(!Array.isArray(fields)||fields.length>catalog[provider].length||fields.some(key=>!catalog[provider].includes(key)))throw invalid();
  return catalog[provider].filter(key=>fields.includes(key));
}
export function checkedExtension(value){
  if(value===undefined)return {version:schema,display:{codex:{},claude:{}},claude:{enabled:false}};
  if(!object(value)||value.version!==schema||!object(value.display)||!object(value.claude)||typeof value.claude.enabled!=='boolean')throw invalid();
  if(Object.keys(value).some(key=>!['version','display','claude'].includes(key))||Object.keys(value.claude).some(key=>!['enabled','record'].includes(key)))throw invalid();
  const next=checkedExtension(undefined);
  for(const [provider,preferences] of Object.entries(value.display)){
    if(!Object.hasOwn(catalog,provider)||!object(preferences))throw invalid();
    for(const [scope,fields] of Object.entries(preferences)){
      if(!scopes.includes(scope)||(provider==='codex'&&scope==='tool'))throw invalid();
      next.display[provider][scope]=checkedFields(provider,fields);
    }
  }
  next.claude.enabled=value.claude.enabled;
  if(Object.hasOwn(value.claude,'record'))next.claude.record=checkedRecord(value.claude.record);
  return next;
}
function mapFields(provider,fields){
  return Object.fromEntries(catalog[provider].map(key=>[key,fields.includes(key)]));
}
export async function readWorkspace(root){
  const [extension,membership,display,language,alerts,systemLanguage]=await Promise.all([
    ...[WORKSPACE_FILE,'membership.json','display.json','language.json','weekly-alert.json'].map(name=>optionalJson(root,name)),
    lstat(join(root,'language-system.flag')).then(info=>info.isFile(),error=>{if(error.code==='ENOENT')return false;throw error;})
  ]);
  if([membership,display,alerts].some(value=>value!==undefined&&!object(value)))throw invalid();
  const saved=checkedExtension(extension);
  const codexRecord=recordView(membership),claudeRecord=saved.claude.record??{};
  const legacy=normalizeDisplay(display);
  if(codexRecord.enabled===false)legacy.renewal=false;
  const codexDisplay={tool:legacy,...Object.fromEntries(['workspace','quick'].map(scope=>[
    scope,Object.hasOwn(saved.display.codex,scope)?mapFields('codex',saved.display.codex[scope]):{...legacy}
  ]))};
  return {
    version:schema,
    language:!systemLanguage&&['en','zh-CN','zh-TW'].includes(language)?language:'system',
    alerts:Number.isInteger(alerts?.threshold)&&alerts.threshold>=5&&alerts.threshold<=50?{enabled:alerts.enabled===true,threshold:alerts.threshold}:{enabled:false,threshold:20},
    providers:{
      codex:{enabled:true,capability:'existing',record:codexRecord,date:normalizeMembership(codexRecord),display:codexDisplay},
      claude:{enabled:saved.claude.enabled,capability:'experimental',notificationEligible:false,record:claudeRecord,date:normalizeMembership(claudeRecord),
        display:Object.fromEntries(scopes.map(scope=>[scope,mapFields('claude',saved.display.claude[scope]??claudeDefaults[scope])]))}
    }
  };
}
export async function saveWorkspace(root,change){
  if(!object(change)||!Object.hasOwn(catalog,change.provider))throw invalid();
  const rootStat=await lstat(root);
  if(!rootStat.isDirectory()||rootStat.isSymbolicLink())throw invalid();
  const path=join(root,WORKSPACE_FILE),temp=path+'.'+randomUUID()+'.tmp',lock=path+'.lock';
  const lease=await open(lock,'wx',0o600).catch(error=>{if(error.code==='EEXIST')throw new Error('E_BUSY');throw error;});
  try{
    const next=checkedExtension(await optionalJson(root,WORKSPACE_FILE));
    if(change.type==='display'){
      if(!scopes.includes(change.scope)||change.provider==='codex'&&change.scope==='tool')throw invalid();
      next.display[change.provider][change.scope]=checkedFields(change.provider,change.fields);
    }else if(change.provider==='claude'&&change.type==='provider'&&typeof change.enabled==='boolean'){
      next.claude.enabled=change.enabled;
    }else if(change.provider==='claude'&&change.type==='plan'){
      next.claude.record=checkedRecord(change.record);
    }else throw invalid();
    await writeFile(temp,JSON.stringify(next)+'\n',{flag:'wx',mode:0o600});
    await rename(temp,path);
  }finally{
    await unlink(temp).catch(()=>{});
    await lease.close();
    await unlink(lock);
  }
}
async function main(){
  const [operation,root]=process.argv.slice(2);
  if(!root||!['read','save'].includes(operation))throw invalid();
  if(operation==='save'){
    const chunks=[];let bytes=0;
    for await(const chunk of process.stdin){bytes+=chunk.length;if(bytes>maxBytes)throw invalid();chunks.push(chunk);}
    let change;try{change=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw invalid();}
    await saveWorkspace(root,change);
    process.stdout.write('{"saved":true}\n');return;
  }
  const view=await readWorkspace(root);
  if(view.providers.claude.enabled)view.providers.claude.observation=await readClaudeObservation(root);
  process.stdout.write(JSON.stringify(view)+'\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{
  process.stderr.write((error.message==='E_BUSY'?'E_BUSY':'E_CONFIG_INVALID')+'\n');
  process.exitCode=1;
});
