import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {basename,dirname,join} from 'node:path';
import {observationView,readClaudeObservation} from '../../src/claude-statusline.mjs';

const maxBytes=65536;
const fresh=(value,now,ttl)=>Number.isFinite(value)&&value<=now&&value>now-ttl;
const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const millions=value=>count(value)===null?null:value/1000000;
export function codexPlan(value){
  return new Map([['free','Free'],['go','Go'],['plus','Plus'],['pro','Pro'],['prolite','Pro'],
    ['business','Business'],['team','Business'],['biz','Business'],['enterprise','Enterprise'],['ent','Enterprise']])
    .get(typeof value==='string'?value.toLowerCase().replace(/[-_]/g,''):'')??null;
}

export function projectCodexUsage(source,now=Date.now()){
  if(source?.schema!==1||!fresh(source.generatedAt,now,90000))return null;
  const quota=fresh(source.quotaAt,now,180000),usage=fresh(source.usageAt,now,5400000);
  const date=new Date(now).toISOString().slice(0,10),month=date.slice(0,7),length=Number(date.slice(8));
  const yesterday=new Date(now-86400000).toISOString().slice(0,10);
  function window(span){
    const found=quota&&Array.isArray(source.windows)?source.windows.slice(0,32).filter(w=>w?.minutes===span):[];
    const w=found.length===1?found[0]:null;
    if(!w||!Number.isFinite(w.remaining)||w.remaining<0||w.remaining>100)return null;
    if(Number.isFinite(w.resetsAt)&&w.resetsAt<=now/1000)return null;
    const minutes=(w.resetsAt-now/1000)/60;
    return {value:Math.round(w.remaining),remaining:w.remaining,reset:Number.isFinite(minutes)&&minutes>0&&minutes<=span?w.resetsAt:null};
  }
  const short=window(300),week=window(10080);
  const mins=w=>w?.reset==null?null:Math.ceil((w.reset-now/1000)/60);
  const weeklyMinutes=mins(week),remainingHours=weeklyMinutes===null?null:Math.floor(weeklyMinutes/60);
  const days=Array.from({length},(_,i)=>usage&&source.monthTrend?.month===month?
    millions(source.monthTrend?.days?.[i]):null);
  const history=Object.fromEntries(days.flatMap((v,i)=>v===null?[]:[[month+'-'+String(i+1).padStart(2,'0'),v]]));
  if(usage&&Array.isArray(source.history))for(const row of source.history.slice(0,45)){
    const stamp=Date.parse(row?.date+'T00:00:00Z');
    if(Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===row.date&&row.date<=date&&count(row.value)!==null)
      history[row.date]=millions(row.value);
  }
  const metrics={daily:usage&&source.daily?.date===yesterday?millions(source.daily.value):null,
    today:days.at(-1),weekly:usage?millions(source.week):null,lifetime:usage?millions(source.lifetime):null,
    monthly:usage&&source.monthTrend?.month===month?millions(source.monthTotal):null,
    average:usage&&source.monthTrend?.month===month?millions(source.monthAverage):null};
  return {id:'codex',date,days,history,metrics,reportedPlan:quota&&source.planSource==='desktop'?codexPlan(source.planBadge):null,short:short?.value??null,week:week?.value??null,
    shortMinutes:mins(short),remainingHours,weekReset:week?.reset??null,weekRemaining:week?.remaining??null,
    elapsed:weeklyMinutes===null?null:Math.round((1-weeklyMinutes/10080)*100),
    stale:false,missing:!short&&!week,shortUnlimited:false,quotaReason:'windowUnavailable',
    activityAvailable:Object.keys(history).length>0,
    resetCredits:quota?count(source.resetCredits):null,
    credits:quota&&typeof source.creditBalance==='string'&&/^\d{1,20}(?:\.\d{1,12})?$/.test(source.creditBalance)?source.creditBalance:null};
}

async function readLocalJSON(root,name,onError){
  let handle;
  try{
    handle=await open(join(root,name),constants.O_RDONLY|constants.O_NONBLOCK);
    const info=await handle.stat();
    if(!info.isFile()||info.size>maxBytes){onError?.();return null;}
    const data=Buffer.alloc(maxBytes+1),{bytesRead}=await handle.read(data,0,data.length,0);
    if(bytesRead>maxBytes){onError?.();return null;}
    return JSON.parse(data.toString('utf8',0,bytesRead).replace(/^\ufeff/,''));
  }catch(error){onError?.(error.code);return null;}
  finally{await handle?.close().catch(()=>{});}
}
export async function readCodexUsage(root){
  return projectCodexUsage(await readLocalJSON(root,'browser-state.json'));
}

export function collectorPhase(status,now=Date.now()){
  const when=typeof status?.updatedAt==='string'?Date.parse(status.updatedAt):NaN;
  if(!Number.isFinite(when)||when>now)return 'unknown';
  if(now-when>90000)return 'stale';
  switch(status.stage){
    case 'mounted':return 'attached';
    case 'mounted-quota-unavailable':return 'quota-unavailable';
    case 'sidebar-missing':return 'sidebar-missing';
    case 'waiting-for-renderer':return 'waiting';
    case 'attach-failed':return 'failed';
    case 'stopped':return 'stopped';
    default:return 'unknown';
  }
}

export async function inspectCodexSidebar(selected,legacy,now=Date.now()){
  let fallback;
  for(const root of new Set([selected,legacy])){
    if(!root)continue;
    const report=await readLocalJSON(root,'status.json');
    const updatedAt=typeof report?.updatedAt==='string'?Date.parse(report.updatedAt):NaN;
    if(!Number.isFinite(updatedAt)||updatedAt>now)continue;
    let state=collectorPhase(report,now);
    if(state==='unknown'||(['attached','quota-unavailable'].includes(state)&&
       !(Number.isSafeInteger(report.mountedCount)&&report.mountedCount>0)))state='unverified';
    const reason=state==='sidebar-missing'&&['limited-space','disabled','official-controls-priority','sidebar-unrecognized'].includes(report.sidebarReason)
      ?report.sidebarReason:null;
    const result={state,reason,updatedAt};
    if(state!=='stale'&&state!=='unverified')return result;
    fallback??=result;
  }
  return fallback??{state:'no-report',reason:null,updatedAt:null};
}

export async function inspectClaudeStatusline(settingsPath,expectedCommand,roots){
  const observations=await Promise.all([...new Set(roots.filter(Boolean))].map(readClaudeObservation));
  const latest=observations.filter(Boolean).sort((a,b)=>b.receivedAt-a.receivedAt)[0];
  const result=state=>({state,updatedAt:latest?.receivedAt??null});
  let unreadable=false;
  const settings=await readLocalJSON(dirname(settingsPath),basename(settingsPath),code=>{unreadable=code!=='ENOENT';});
  if(unreadable)return result('settings-unreadable');
  if(latest&&!latest.stale)return result('received');
  if(settings?.disableAllHooks===true)return result('hooks-disabled');
  const statusLine=settings?.statusLine;
  if(!statusLine)return result('not-configured');
  const command=statusLine.type==='command'&&statusLine.command;
  if(command===expectedCommand)return result(latest?'stale':'waiting');
  return result(typeof command==='string'&&/claude-statusline\.mjs['"]?\s+capture-desktop\b/i.test(command)?'old-path':'custom-command');
}

export function projectClaudeUsage(raw,now=Date.now()){
  const source=observationView(raw,now);
  if(!source||source.stale)return null;
  const window=(key,duration)=>{
    const w=source.windows[key];
    if(w.state!=='reported')return null;
    const minutes=(w.resetsAt*1000-now)/60000;
    return {value:Math.round(w.remaining),minutes:minutes<=duration?Math.ceil(minutes):null,
      reset:minutes<=duration?w.resetsAt:null};
  };
  const short=window('short',300),week=window('week',10080),c=source.context;
  const input=c.requestInputTokens,output=c.requestOutputTokens;
  return {id:'claude',experimental:true,observedAt:source.receivedAt,activityAvailable:false,missing:!short&&!week,stale:false,
    short:short?.value??null,week:week?.value??null,shortUnlimited:false,quotaReason:'windowUnavailable',
    shortMinutes:short?.minutes??null,weekReset:week?.reset??null,
    remainingHours:week?.minutes==null?null:Math.floor(week.minutes/60),
    elapsed:week?.minutes==null?null:Math.round((1-week.minutes/10080)*100),
    context:c.usedPercentage,sessionTokens:count(input===null||output===null?null:input+output),
    sessionCost:source.costEstimate};
}
export async function readDesktopUsage(root){
  const [codex,claude,status]=await Promise.all([readCodexUsage(root),readClaudeObservation(root),readLocalJSON(root,'status.json')]);
  return {codex,claude:projectClaudeUsage(claude),collector:collectorPhase(status)};
}
