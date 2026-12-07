import {FIELD_CATALOG,createPrefs,enabledIds,resolveLocale,renewalDate,readings,pace,tokenHistory,tokenMetrics as sampleTokenMetrics,observedActivity,desktopBackup,restoreDesktopBackup,desktopDiagnostics,validPlanChronology,segmentFills,DEMO_VERSION,samplePrefs,SAMPLE_PROFILES,SAMPLE_PREFIX,SAMPLE_DATE,SCENARIOS,PLAN_CHOICES,planModes} from './model.mjs';
import {translator} from './i18n.mjs';
import {sidebarReportState,SIDEBAR_REPORT_LIFETIME_MS} from './model.mjs';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const route=new URLSearchParams(location.search);
const liveUsage=location.protocol==='aum-preview:'&&document.documentElement.dataset.liveUsage==='true';
const nativeFeed=document.documentElement.dataset.nativeFeed==='true';
const independentPanel=nativeFeed&&route.get('codexPanel')==='1';
const desktopUpdates=location.protocol==='aum-preview:'&&typeof window.aumDesktop?.checkUpdates==='function';
let localReading=null,localClaude=null,collector='unknown',codexConnection='',refreshingUsage;
const integrationReport={claude:null},checkingIntegration=new Set();
let manualRefresh=false,initialRefresh=false;
let fitFrame;
let appliedReduction;
const requestedSample=route.get('sample');
const sampleId=liveUsage?null:Object.hasOwn(SAMPLE_PROFILES,requestedSample)?requestedSample:requestedSample==='workflow'||route.has('after')?null:'dual';
const design=document.documentElement.dataset.design,key=sampleId?'aum-d06-'+sampleId:'aum-dual-v2-preferences';
let saved,setupResult;try{saved=JSON.parse(localStorage.getItem(key));}catch{}
try{setupResult=JSON.parse(sessionStorage.getItem('aum-setup-result'));}catch{}
let prefs=sampleId?samplePrefs(sampleId,saved):createPrefs(saved),locale,t,chart,toastTimer,tipTarget,renderedContext,pendingNav,pendingRestore,modalAction;
let copyReceipt,saveProblem=false,planError='';
let previousHostFields=new Set(prefs.fields.codex.host),sidebarReport=null,sidebarExpiry,sidebarMessage='';
if(!saved){for(const id of ['codex','claude'])for(const scope of ['quick','workspace'])prefs.fields[id][scope]=[...FIELD_CATALOG[id]];}
if(sampleId){try{const visual=JSON.parse(localStorage.getItem('aum-d06-material'));if(visual)prefs=createPrefs({...prefs,...visual});}catch{}}
const state={page:'overview',os:'win',mode:'workspace',provider:'codex',surface:'quick',filter:'all',scenario:sampleId?SAMPLE_PROFILES[sampleId].scenario:'normal',pinLocked:route.get('locked')==='1',period:7,trend:'daily',settingsTab:'prefs',previewOpen:false,drafts:structuredClone(prefs.plans),dirty:{codex:false,claude:false}};
state.previewOpen=route.get('preview')==='open';
state.quickCodex=independentPanel;
if(!['new','add','upgrade'].includes(route.get('after')))setupResult=null;
state.update=desktopUpdates?'unchecked':!liveUsage&&['available','error','current'].includes(route.get('update'))?route.get('update'):'checking';
if(['overview','display','plans','activity','sources','settings','help','about'].includes(route.get('page')))state.page=route.get('page');
if(['codex','claude'].includes(route.get('provider')))state.provider=route.get('provider');
if(['host','quick','workspace'].includes(route.get('surface')))state.surface=route.get('surface');
for(const [name,choices] of Object.entries({os:['mac','win'],mode:['workspace','quick','widget'],scenario:SCENARIOS,filter:['all','codex','claude'],settingsTab:['prefs','data'],trend:['daily','cumulative']}))if(choices.includes(route.get(name)))state[name]=route.get(name);
if(nativeFeed&&!route.has('filter'))try{
  const previous=sessionStorage.getItem('aum-desktop-platform-filter');
  if(['all','codex','claude'].includes(previous))state.filter=previous;
}catch{}
if([7,30].includes(Number(route.get('period'))))state.period=Number(route.get('period'));if(route.get('period')==='month')state.period='month';
if(route.has('px')&&route.has('py')&&Number.isFinite(Number(route.get('px')))&&Number.isFinite(Number(route.get('py'))))state.pinPosition={left:Number(route.get('px')),top:Number(route.get('py'))};
function syncRoute(){
  if(nativeFeed)try{sessionStorage.setItem('aum-desktop-platform-filter',state.filter);}catch{}
  const url=new URL(location.href);
  for(const name of ['page','provider','surface','os','mode','scenario','filter','trend','period','settingsTab'])url.searchParams.set(name,state[name]);
  if(state.previewOpen)url.searchParams.set('preview','open');else url.searchParams.delete('preview');
  if(state.pinPosition){url.searchParams.set('px',state.pinPosition.left);url.searchParams.set('py',state.pinPosition.top);}
  if(sampleId)url.searchParams.set('sample',sampleId);else url.searchParams.set('sample','workflow');
  if(state.pinLocked)url.searchParams.set('locked','1');else url.searchParams.delete('locked');
  if(state.quickCodex)url.searchParams.set('codexPanel','1');else url.searchParams.delete('codexPanel');
  if(desktopUpdates)url.searchParams.delete('update');
  else url.searchParams.set('update',state.update==='checking'?'available':state.update);
  history.replaceState(null,'',url);
}
const names={codex:'Codex',claude:'Claude Code'};
const appLogo='logo-concept-a.png';
const assets={codex:'../dual-platform/vendor/codex-app-ga-logo.dfddfb85d7.png',claude:'../dual-platform/vendor/claude.png'};
const nav=[['overview','chart-no-axes-combined'],['display','panel-left'],['plans','calendar-days'],['activity','activity'],['sources','plug-zap'],['settings','sliders-horizontal'],['help','life-buoy']];
const rows=liveUsage?[]:[['claude','A','Sonnet','14:28',12.4],['codex','A','Codex','14:21',48.2],['codex','B','Codex','13:52',32.7],['claude','C','Sonnet','13:40',8.6],['codex','B','Codex','11:18',61.7],['claude','A','Opus','10:34',15.2]];
const icon=n=>`<i data-lucide="${n}"></i>`;
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brand=id=>`<span class="provider-icon ${id}"><img src="${assets[id]}" alt=""></span>`;
const button=(action,label,ic,cls='secondary')=>`<button class="button ${cls}" data-action="${action}">${ic?icon(ic):''}${action==='refresh'&&readingBusy()?ui('正在刷新…','Refreshing…','正在重新整理…'):t(label)}</button>`;
const option=(value,label,current)=>`<option value="${value}" ${value===current?'selected':''}>${label}</option>`;
const check=(id,checked,label,attrs='')=>`<label class="switch"><input id="${id}" type="checkbox" ${checked?'checked':''} aria-label="${escape(label)}" ${attrs}><span></span></label>`;
const resolvedTheme=()=>prefs.theme==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):prefs.theme;
function persist(){
  try{localStorage.setItem(key,JSON.stringify(prefs));}
  catch{saveProblem=true;toast(t('saveFailed'));return false;}
  saveProblem=false;
  if(false){
    const next=new Set(prefs.fields.codex.host);
    const changes=Object.fromEntries(FIELD_CATALOG.codex.filter(k=>next.has(k)!==previousHostFields.has(k)).map(k=>[k,next.has(k)]));
    previousHostFields=next;
    if(Object.keys(changes).length)void sendSidebarFields(changes);
  }
  if(sampleId){try{localStorage.setItem('aum-d06-material',JSON.stringify({theme:prefs.theme,language:prefs.language,reduceTransparency:prefs.reduceTransparency,glass:prefs.glass}));}catch{}}
  return true;
}
function samplePicker(){
  const edited=!!sampleId&&sampleEdited();
  return `<div class="sample-picker" data-edited="${edited}"><label>${t('sampleCases')}<select id="sampleCase">${Object.keys(SAMPLE_PROFILES).map(id=>option(id,t('sampleCase_'+id),sampleId)).join('')}<option value="workflow" ${sampleId?'':'selected'}>${t('workflowData')}</option></select></label>${edited?`<button class="icon-button sample-reset" data-action="resetSample" title="${t('sampleEdited')} · ${t('resetSample')}" aria-label="${t('resetSample')}">${icon('rotate-ccw')}<span aria-hidden="true"></span></button>`:''}</div>`;
}
function sampleEdited(){
  const baseline=samplePrefs(sampleId);
  return ['platforms','connections','fields','plans','access'].some(k=>JSON.stringify(prefs[k])!==JSON.stringify(baseline[k]));
}
function applyMaterial(){
  const html=document.documentElement,reduced=prefs.reduceTransparency||matchMedia('(prefers-reduced-transparency: reduce)').matches;
  html.dataset.transparency=reduced?'reduced':'normal';
  html.dataset.appearance=prefs.theme;
  const materialKey=prefs.theme+':'+reduced+':'+prefs.glass.transparency;
  if(window.aumDesktop&&appliedReduction!==materialKey){
    appliedReduction=materialKey;
    void window.aumDesktop.setReducedTransparency(reduced,prefs.theme,prefs.glass.transparency).catch(()=>{if(appliedReduction===materialKey)appliedReduction=undefined;});
  }
  html.style.setProperty('--glass-chrome-alpha',String(1-prefs.glass.transparency/100));
  html.style.setProperty('--glass-content-alpha',String(1-prefs.glass.transparency/100));
  html.style.setProperty('--glass-scene-opacity',String(prefs.glass.transparency/100));
  html.style.setProperty('--glass-blur',prefs.glass.blur+'px');
}
function textSetup(){locale=resolveLocale(prefs.language,navigator.language.startsWith("zh")?navigator.language:"zh-CN");const originalT=translator(locale);t=k=>({quickScope:ui("桌面侧栏","Desktop sidebar","桌面側欄"),quick:ui("桌面侧栏","Desktop sidebar","桌面側欄"),copyItems:ui("复制显示项","Copy fields","複製顯示項")})[k]??originalT(k);document.documentElement.lang=locale;}
const ui=(zh,en,tw=zh)=>locale==='en'?en:locale==='zh-TW'?tw:zh;
async function refreshUsage(force=false){
  if(!liveUsage||!d5Prefs().configured)return;
  if(refreshingUsage){if(!force)return refreshingUsage;await refreshingUsage;}
  const flags=new URLSearchParams({codex:prefs.directCodex&&prefs.platforms.codex?'1':'0',claude:prefs.platforms.claude&&d5Prefs().read.claude!==false?'1':'0'});
  flags.set('surface',route.has('desktopRail')?'rail':'workspace');if(force)flags.set('refresh','1');
  refreshingUsage=(async()=>{
    try{
      const result=await fetch('/readings.json?'+flags,{cache:'no-store',signal:AbortSignal.timeout(30000)});
      if(!result.ok)throw Error('Readings unavailable');const data=await result.json();
      localReading=data?.codex??null;localClaude=data?.claude??null;collector=data?.collector??'unknown';
      codexConnection=data?.codexConnection??'';
    }catch{localReading=prefs.directCodex&&prefs.platforms.codex&&localReading&&Date.now()-localReading.lastGoodAt<300000?{...localReading,stale:true}:null;localClaude=null;collector='unknown';codexConnection=localReading?'cached':'read-failed';}
  })().finally(()=>{refreshingUsage=null;});
  return refreshingUsage;
}
function readingBusy(){return manualRefresh||initialRefresh;}
function syncBusyButtons(){
  for(const [selector,busy] of [
    ['[data-action=refresh],[data-action=toggleNativeCodex]',readingBusy()],
    ['[data-action=updates]',state.update==='checking']
  ])for(const control of $$(selector)){
    control.disabled=busy;
    control.setAttribute('aria-busy',String(busy));
  }
}
const busyMinimum=()=>new Promise(resolve=>setTimeout(resolve,320));
async function refreshFromControl(target){
  if(!d5Prefs().configured){d5Show(2);return;}if(manualRefresh)return;
  const restoreFocus=document.activeElement===target;
  const footer=target.closest('.app-footer'),compact=target.classList.contains('quick-refresh'),
    central=target.closest('.connection-empty');
  manualRefresh=true;render();
  try{await Promise.all([refreshUsage(!initialRefresh),busyMinimum()]);}
  finally{manualRefresh=false;render();}
  if(restoreFocus){
    const replacement=compact?$('.quick-refresh'):footer?$('.app-footer [data-action=refresh]'):
      central?$('.connection-empty button')||$('.page-actions [data-action=refresh]'):$('.page-actions [data-action=refresh]');
    if(replacement?.getClientRects().length)replacement.focus();
  }
  if(liveUsage){
    const ids=state.quickCodex?['codex']:selectedIds();
    const message=ids.includes('codex')&&localReading?.stale?ui('本次刷新未取得新数据，显示上次有效读数','Refresh unavailable; showing the last successful reading','本次未取得新資料，顯示上次有效讀數'):ids.some(hasReading)?ui('读数已刷新','Readings refreshed','讀數已重新整理'):
      ids.includes('codex')?connectionLabel('codex'):
        ui('未收到新读数，请检查连接。','No readings received. Check the connection.','未收到新讀數，請檢查連線。');
    toast(message);
  }
}
function reading(id){if(id==='claude'&&d5Prefs().read[id]===false)return {...readings(id,"missing"),short:null,week:null,activityAvailable:false};
  if(liveUsage){const current=id==='codex'?localReading:localClaude;if(current)return current;}
  const scenario=prefs.access[id]==='api'?'api':id==='codex'&&state.scenario==='api'?'normal':state.scenario;
  const d=readings(id,scenario);
  return !liveUsage&&prefs.connections[id].status==='sample'?d:{...d,week:null,short:null,shortUnlimited:false,missing:true,stale:false,activityAvailable:false};
}
function activityReady(id){return reading(id).activityAvailable;}
function chartDays(){return state.period==='month'?(liveUsage?localReading?.days.length||1:22):state.period;}
function chartSeries(id,days=chartDays()){
  if(!liveUsage)return tokenHistory(id,days);
  const data=reading(id),anchor=Date.parse(data.date+'T00:00:00Z');
  if(!Number.isFinite(anchor))return Array(days).fill(null);
  return Array.from({length:days},(_,i)=>data.history?.[new Date(anchor-(days-1-i)*86400000).toISOString().slice(0,10)]??null);
}
function chartReady(id){return activityReady(id)&&chartSeries(id).some(Number.isFinite);}
function hasReading(id){const d=reading(id);return (id==='claude'&&!!localClaude?.observedAt)||d.activityAvailable||d.week!==null||d.short!==null||[d.context,d.sessionTokens,d.sessionCost].some(Number.isFinite);}
function sourceLabel(id){if(id!=='claude'&&localReading?.stale)return ui('上次有效读数','Last successful reading','上次有效讀數');return id==='claude'?ui('状态行读数','Status line readings','狀態列讀數'):ui('本机读数','Local readings','本機讀數');}
function connectionLabel(id){
  if(!prefs.platforms[id])return t('disabled');
  if(!liveUsage)return t(prefs.connections[id].status==='sample'?'notLive':'pendingConnection');
  if(id==='claude')return localClaude?.observedAt?ui('已连接','Connected','已連線'):t('pendingConnection');
  if(nativeFeed&&prefs.directCodex){
    if(codexConnection==='cached')return sourceLabel('codex');if(codexConnection==='desktop')return ui('已连接 · Codex 桌面版','Connected · Codex desktop','已連線 · Codex 桌面版');
    if(codexConnection==='desktop-not-found')return (state.os==='mac'?ui('未找到 Codex 读取程序，请到「平台与连接」选择 Codex 应用','Codex reader not found. Choose the Codex app under Connections.','找不到 Codex 讀取程式，請在平台與連線選擇 Codex 應用程式'):ui('未找到 Codex 桌面版','Codex desktop not found','找不到 Codex 桌面版'));
    if(codexConnection==='no-readings')return ui('Codex 本次未返回有效读数','No readings yet; check your Codex sign-in','桌面版未傳回讀數，請檢查登入');
    if(codexConnection==='read-failed')return ui('无法读取 Codex 桌面版，请重试','Could not read Codex desktop; retry','無法讀取 Codex 桌面版，請重試');
    return readingBusy()?ui('正在连接 Codex 桌面版','Connecting to Codex desktop','正在連線 Codex 桌面版'):
      ui('等待首次读取','Waiting for the first reading','等待首次讀取');
  }
  const labels={
    attached:ui('采集器已连接','Collector attached','採集器已連線'),
    'quota-unavailable':ui('已连接，额度未提供','Attached; quota unavailable','已連線，未提供額度'),
    'sidebar-missing':ui('未找到侧边栏','Sidebar not found','找不到側邊欄'),
    waiting:ui('等待 Codex 窗口','Waiting for Codex window','等待 Codex 視窗'),
    failed:ui('连接失败','Connection failed','連線失敗'),
    stopped:ui('采集器已停止','Collector stopped','採集器已停止'),
    stale:ui('采集器状态已过期','Collector status is stale','採集器狀態已過期')
  };
  return labels[collector]||(hasReading(id)?sourceLabel(id):t('pendingConnection'));
}
function freshnessLabel(scope=enabledIds(prefs)){if(!liveUsage&&scope.some(activityReady))return '示例读数 · 上次更新 '+(document.documentElement.dataset.d5Time||'14:32');if(liveUsage)return scope.some(hasReading)?sourceLabel():t('firstReading');const ids=scope.filter(activityReady);return !ids.length?t('firstReading'):t(ids.some(id=>reading(id).stale)?'staleText':'sampleTime');}
function tokenMetrics(id){return liveUsage?reading(id).metrics||{}:sampleTokenMetrics(id);}
function numberValue(amount){return !Number.isFinite(amount)?'—':amount>=1000?(amount/1000).toFixed(2)+'B':amount.toFixed(1)+'M';}
function fieldLabel(id,field,record=prefs.plans[id]){return field==='renewal'&&record.kind==='expiry'?t('expiry'):t(field);}
function setupHref(id){return `setup.html?intent=add&provider=${id}&os=${state.os}${sampleId?'&sampleId='+sampleId:''}`;}
function setupLink(id,label='connectSettings'){return `<a data-demo-setup class="button secondary" data-guard-link href="${setupHref(id)}">${icon('plug-zap')}${t(label)}</a>`;}
function selectedIds(){const ids=enabledIds(prefs);return state.filter==='all'?ids:ids.filter(id=>id===state.filter);}
function duration(hours){const d=Math.floor(hours/24),h=hours%24;return locale==='en'?`${d}d ${h}h`:`${d} ${t('days')} ${h} ${t('hours')}`;}
function shortDuration(minutes){const h=Math.floor(minutes/60),m=minutes%60;return locale==='en'?`${h}h ${m}m`:`${h} ${t('hours')} ${m} ${t('minutes')}`;}
function planName(id,record=prefs.plans[id]){if(record.plan==='Unknown')return (id==='codex'&&liveUsage&&localReading?.reportedPlan)||t('unknown');if(record.plan==='Other'&&record.tier)return record.tier;return record.tier.startsWith(record.plan)?record.tier:[record.plan,record.tier].filter(Boolean).join(' · ');}
function creditText(value,compact=false){
  return value===null||value===undefined?'—':new Intl.NumberFormat(locale,{maximumFractionDigits:2,...(compact?{notation:'compact'}:{})}).format(value);
}
function dateFor(id,record=prefs.plans[id]){return prefs.access[id]==='api'?null:renewalDate(record);}
function datePassed(date){
  const now=new Date(),today=sampleId?SAMPLE_DATE:[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  return !!date&&date<today;
}
function railLabel(field){if(field==='renewal'&&prefs.plans.codex.kind==='expiry')return locale==='en'?'Expiry':'到期';const short={short:['5h','5h','5h'],week:['周余','週餘','Weekly'],reset:['重置','重設','Reset'],resetCredits:['次数','次數','Resets'],renewal:['续费','續費','Renew'],credits:['额度','額度','Credits'],daily:['昨日','昨日','Yesterday'],average:['日均','日均','Avg'],weekly:['本周','本週','Week'],monthly:['本月','本月','Month'],lifetime:['累计','累計','Total']};return short[field]?.[locale==='en'?2:locale==='zh-TW'?1:0]||t(field);}
function railValue(field){if(field==='credits'&&liveUsage)return creditText(reading('codex').credits,true);if(field==='renewal'){const date=dateFor('codex');return date?date.slice(5).replace('-','/'):'—';}if(field==='reset'&&!liveUsage)return reading('codex').week===null?'—':'11/25';return value('codex',field);}
function status(id){const d=reading(id);return `<span class="status-label ${d.stale?'stale':id==='claude'?'pending':''}"><span class="status-dot"></span>${liveUsage&&hasReading(id)?sourceLabel(id):t(d.stale?'staleLabel':!d.activityAvailable?'unavailable':id==='claude'?'unverified':'notLive')}</span>`;}
function value(id,field){
  const d=reading(id),record=prefs.plans[id];
  if(field==='plan')return planName(id);
  if(field==='renewal')return dateFor(id)||t('notSet');
  if(field==='short'||field==='week')return d[field]===null?(field==='short'&&d.shortUnlimited?t('noShortCap'):'—'):`${d[field]}%`;
  if(liveUsage){
    if(field==='reset')return d.weekReset?new Intl.DateTimeFormat(locale,{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(d.weekReset*1000):'—';
    if(field==='credits')return creditText(d.credits);
    if(field==='resetCredits')return d[field]??'—';
    if(field==='context')return Number.isFinite(d.context)?`${d.context}%`:'—';
    if(field==='sessionTokens')return Number.isFinite(d.sessionTokens)?new Intl.NumberFormat(locale).format(d.sessionTokens):'—';
    if(field==='sessionCost')return Number.isFinite(d.sessionCost)?new Intl.NumberFormat(locale,{style:'currency',currency:'USD'}).format(d.sessionCost):'—';
    return numberValue(d.metrics?.[field]);
  }
  if(field==='reset')return d.week===null?'—':id==='codex'?'11/25 21:32':'11/26 16:32';
  if(!d.activityAvailable)return '—';
  if(prefs.access[id]==='api'&&['credits','resetCredits'].includes(field))return '—';
  if(['daily','average','weekly','monthly','lifetime'].includes(field)){const amount=tokenMetrics(id)[field];return amount>=1000?(amount/1000).toFixed(2)+'B':amount.toFixed(1)+'M';}
  return ({credits:'30',resetCredits:'2',model:'Sonnet',context:'28%',sessionTokens:'12.4K',sessionCost:'$0.08'})[field]||'—';
}
function empty(){return `<div class="empty-state">${icon('plug')}<h2>${t('noPlatform')}</h2><p>${t('noPlatformText')}</p>${button('manage','managePlatforms','sliders-horizontal')}</div>`;}
function providerTabs(){return `<div class="provider-tabs" role="group" aria-label="${t('platform')}">${enabledIds(prefs).map(id=>`<button data-provider="${id}" aria-pressed="${state.provider===id}">${brand(id)}${names[id]}</button>`).join('')}<button class="text-button provider-manage" data-page="sources" title="${t('managePlatforms')}" aria-label="${t('managePlatforms')}">${icon('plug-zap')}</button></div>`;}
function scopeFilter(){const ids=enabledIds(prefs);return ids.length>1?`<select id="platformFilter" aria-label="${t('platform')}">${option('all',t('all'),state.filter)}${ids.map(id=>option(id,names[id],state.filter)).join('')}</select>`:ids.length===1?`<span class="scope-single">${brand(ids[0])}${names[ids[0]]}</span>`:'';}
function quotaTrack(id,field,value,compact=false){
  const known=Number.isFinite(value),count=compact?5:20,d=reading(id);
  const label=`${names[id]} ${t(field)}`;
  return `<div class="quota-track ${compact?'compact-track':''} ${known&&value<=20?'low-track':''} ${known&&value===0?'empty-track':''} ${d.stale?'stale-track':''}" ${compact?'aria-hidden="true"':known?`role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}" aria-valuetext="${value}% ${t('remaining')}"`:`role="img" aria-label="${label} · ${t('unavailable')}"`} ${known?'':'data-unavailable'}>${segmentFills(value,count).map(fill=>`<span class="quota-segment"><i style="width:${fill}%"></i></span>`).join('')}</div>`;
}
function quota(id,field,presentation='normal'){
  const d=reading(id),val=d[field],available=val!==null;
  const countdown=field==='week'?d.remainingHours:d.shortMinutes;
  const foot=!available?t(field==='short'&&d.shortUnlimited?'shortUnlimited':(d.activityAvailable||id==='claude'&&localClaude?.observedAt)?d.quotaReason:'awaiting'):d.stale?t('staleText'):!Number.isFinite(countdown)?t('windowUnavailable'):`${t('resetIn')} ${field==='week'?duration(countdown):shortDuration(countdown)}`;
  const condensed=presentation!=='normal',label=condensed&&locale==='en'?(field==='week'?'Weekly':'5-hour'):t(field);
  return `<div class="quota ${d.stale?'expired':''}" data-quota="${field}"><div class="quota-label"><span class="name">${field==='week'?`<button data-tip="${id}" aria-label="${names[id]} ${t('week')}">${label}</button>`:label}</span><strong class="quota-number">${available?val:'—'}<small>${available?'%'+(condensed?'':' '+t('remaining')):t(field==='short'&&d.shortUnlimited?'noShortCap':'unavailable')}</small></strong></div>${field==='short'&&d.shortUnlimited?'<div class="quota-track" aria-hidden="true"></div>':quotaTrack(id,field,val)}<div class="quota-foot"><span>${foot}</span>${field==='week'&&pace(d)?`<span class="pace ${pace(d)==='fast'?'fast':''}">${t(pace(d))}</span>`:''}</div></div>`;
}
function readingLabel(id,field){
  if(locale!=='en')return fieldLabel(id,field);
  return ({daily:'Yesterday',average:'Daily avg',weekly:'This week',monthly:'This month',lifetime:'All time',reset:'Weekly reset',resetCredits:'Resets',sessionTokens:'Request tokens',sessionCost:'Est. session cost',context:'Context'})[field]||fieldLabel(id,field);
}
function provider(id,surface='workspace',presentation='normal'){
  const fields=prefs.fields[id][surface],d=reading(id),hidden=['short','week'].filter(f=>!fields.includes(f));
  const allDetails=fields.filter(f=>!['short','week'].includes(f)).filter(f=>f!=='renewal'||dateFor(id));
  const details=presentation==='compact'&&!nativeFeed?allDetails.slice(0,2):allDetails;
  const grouped=['overview','selection'].includes(presentation),activityKeys=id==='codex'?['daily','average','weekly','monthly','lifetime']:['model','context','sessionTokens','sessionCost'];
  const detailList=(items,cls='',label='')=>items.length?`<dl class="provider-details ${cls}" ${label?'aria-label="'+t(label)+'"':''}>${items.map(f=>`<div data-reading="${f}"><dt title="${fieldLabel(id,f)}">${grouped?readingLabel(id,f):fieldLabel(id,f)}</dt><dd>${escape(value(id,f))}${f==='renewal'?dateTags(id):''}</dd></div>`).join('')}</dl>`:'';
  const metrics=grouped?detailList(activityKeys.filter(f=>details.includes(f)),'usage-readings',id==='codex'?'groupsTokens':'groupsSession')+`<div class="provider-records">${detailList(details.filter(f=>['reset','resetCredits','credits'].includes(f)),'quota-readings','groupsQuota')+detailList(details.filter(f=>['plan','renewal'].includes(f)),'account-readings','groupsPlan')}</div>`:detailList(details);
  return `<article class="provider ${id}" data-presentation="${presentation}" data-provider-panel="${id}" data-visible-quotas="${['short','week'].filter(f=>fields.includes(f)).length}"><header class="provider-head"><div class="provider-title">${brand(id)}<div><h2>${names[id]}</h2><p>${liveUsage&&hasReading(id)?sourceLabel(id):t(d.activityAvailable?'sampleConfig':'pendingConnection')}</p></div></div><div class="provider-controls">${status(id)}${id==="codex"&&presentation==="overview"?`<button type="button" class="icon-button" data-d5-menu aria-haspopup="true" aria-label="Codex 更多操作" title="Codex 更多操作">${icon("ellipsis")}</button>`:""}${presentation==='overview'&&hidden.length?`<button class="icon-button" data-reveal-quota="${id}" data-scope="${surface}" title="${escape(t('quotaHidden')+' · '+hidden.map(f=>t(f)).join(' / '))}" aria-label="${escape(t('restoreQuota')+' · '+hidden.map(f=>t(f)).join(' / '))}">${icon('eye')}</button>`:''}${!d.activityAvailable&&presentation!=='normal'?`<a class="icon-button" data-guard-link href="${setupHref(id)}" title="${t('connectSettings')}" aria-label="${names[id]} ${t('connectSettings')}">${icon('plug-zap')}</a>`:''}${presentation==='compact'&&allDetails.length>details.length?`<button class="icon-button" data-readings="${id}" data-scope="${surface}" title="${t('moreData')} ${allDetails.length-details.length}" aria-label="${t('allReadings')}">${icon('ellipsis')}</button>`:''}${presentation==='selection'?'':`<button class="icon-button" data-configure-provider="${id}" data-scope="${surface}" aria-label="${names[id]} ${t('configure')}" title="${t('configure')}">${icon('sliders-horizontal')}</button>`}</div></header>${fields.includes('short')?quota(id,'short',presentation):''}${fields.includes('week')?quota(id,'week',presentation):''}${fields.length===0?`<p class="page-note">${t('noFields')}</p>`:''}${presentation!=='overview'&&hidden.length?`<div class="hidden-quota"><span>${t('quotaHidden')} · ${hidden.map(f=>t(f)).join(' / ')}</span><button class="text-button" data-reveal-quota="${id}" data-scope="${surface}">${icon('eye')}${t('restoreQuota')}</button></div>`:''}${metrics}${!d.activityAvailable&&presentation==='normal'?`<p class="unavailable-note">${t('unknownPace')} ${setupLink(id)}</p>`:''}</article>`;
}
function completion(){
  if(!setupResult)return '';
  const ids=enabledIds(prefs);
  return `<section class="setup-result" aria-label="${t('setupComplete')}"><div><strong>${t(setupResult.intent==='add'?'providerAdded':'setupComplete')}</strong><p>${ids.map(id=>`${names[id]} · ${t(prefs.connections[id].status==='sample'?'sample':'pendingConnection')}`).join(' / ')||t('noPlatform')}${setupResult.intent!=='new'?' · '+t('existingKept'):''}</p></div><div class="setup-result-actions"><button class="text-button" data-page="plans">${icon('calendar-days')}${t('choosePlan')}</button><button class="text-button" data-page="display">${icon('panel-left')}${t('display')}</button><button class="text-button" data-page="settings">${icon('bell')}${t('alerts')}</button><button class="icon-button" data-action="dismissSetup" title="${t('close')}" aria-label="${t('close')}">${icon('x')}</button></div></section>`;
}
function overviewWaiting(ids){
  const busy=liveUsage&&readingBusy(),hasData=liveUsage&&ids.some(hasReading);
  let title=t('firstReading'),detail=t('pendingNote'),actions=button('manage','connectSettings','plug-zap');
  if(busy){
    title=ui('正在读取本机用量…','Reading local usage…','正在讀取本機用量…');
    detail=ids.map(id=>names[id]).join(' · ');
  }else if(hasData){
    title=ui('所选时段没有用量记录','No usage records for this period','所選時段沒有用量記錄');
    detail='';
  }else if(nativeFeed&&ids.includes('codex')&&!prefs.directCodex){
    detail=ui('连接后可读取本机用量与额度。','Connect to read local usage and quotas.','連線後可讀取本機用量與額度。');
    actions=button('toggleNativeCodex',ui('连接 Codex','Connect Codex','連線 Codex'),'plug-zap');
  }else if(nativeFeed){
    detail=ids.includes('codex')?connectionLabel('codex'):
      ui('尚未收到 Claude Code 状态行读数。','No Claude Code status line readings received yet.','尚未收到 Claude Code 狀態列讀數。');
    actions=button('refresh','refresh','refresh-cw')+actions;
  }
  return `<div class="connection-empty" aria-busy="${busy}"><div class="connection-message" role="status">${icon(busy?'refresh-cw':'clock-3')}<strong>${title}</strong>${detail?`<p>${detail}</p>`:''}</div><div class="connection-next">${actions}</div></div>`;
}
function overview(){
  const ids=selectedIds();if(!enabledIds(prefs).length)return empty();
  return `${completion()}<div class="overview-toolbar"><span>${liveUsage?(localReading?.date?localReading.date+' UTC':'—'):t('date')}</span>${scopeFilter()}</div><div class="overview-grid"><section class="trend-section" aria-label="${t('tokenActivity')}"><header class="section-heading"><h2 title="${t('localActivityNote')}">${t('tokenActivity')}</h2><div><div class="segmented">${['daily','cumulative'].map(k=>`<button data-trend="${k}" aria-pressed="${state.trend===k}">${t(k==='daily'?'dailyTrend':k)}</button>`).join('')}</div><div class="segmented">${[7,30,'month'].map(n=>`<button data-period="${n}" aria-pressed="${state.period===n}">${t(n===7?'sevenDays':n==='month'?'monthTrend':'thirtyDays')}</button>`).join('')}</div></div></header><div class="trend-meta"><div class="legend">${ids.map(id=>`<span class="legend-key ${id}"><i></i>${names[id]}</span>`).join('')}</div><div class="today-summary">${ids.map(id=>`<div data-today="${id}"><span>${t('today')} · ${names[id]}</span><strong>${activityReady(id)?numberValue(tokenMetrics(id).today):'—'}<small>Token</small></strong></div>`).join('')}</div></div>${ids.some(chartReady)?`<div class="chart-wrap"><canvas id="usageChart" role="img" aria-label="${t('tokenActivity')}"></canvas></div>`:overviewWaiting(ids)}${liveUsage&&ids.some(id=>chartReady(id)&&chartSeries(id).includes(null))?`<p class="chart-gap-note">${ui('部分日期未返回读数；虚线为缺失区间。','Some dates have no readings; dashed lines span missing dates.','部分日期未傳回讀數；虛線為缺失區間。')}</p>`:''}<p class="chart-note">${t('localActivityNote')}</p></section><div class="provider-grid ${ids.length===1?'single-provider':''}">${ids.map(id=>provider(id,'workspace','overview')).join('')}</div></div>`;
}
function codexHost(){
  const fields=prefs.fields.codex.host.filter(f=>f!=='renewal'||dateFor('codex'));
  return `<div class="host-window codex-host"><header>${brand('codex')}<strong>Codex</strong><small>${t('hostSample')}</small></header><div class="codex-host-body"><aside class="codex-rail">${fields.length?fields.map(field=>field==='plan'?`<span class="rail-plan">${escape(value('codex',field))}</span>`:`<div class="rail-item"><${field==='week'?'button data-tip="codex"':'span'} class="rail-label" title="${t(field)}">${railLabel(field)}</${field==='week'?'button':'span'}><strong>${escape(railValue(field))}</strong>${field==='week'?quotaTrack('codex','week',reading('codex').week,true):''}</div>`).join(''):`<span class="empty-rail">${t('emptyHost')}</span>`}<span class="rail-account">K</span></aside><div class="host-projects"><strong>${t('projects')}</strong><span>${icon('folder')} ${t('sampleProject')} A</span><span>${icon('folder')} ${t('sampleProject')} B</span><span>${icon('plus')} ${t('newTask')}</span></div><div class="host-conversation"><h3>${t('hostTitle')}</h3><p>${t('hostMessage')}</p><div class="mock-prompt">${t('samplePrompt')}${icon('arrow-up')}</div></div></div></div>`;
}
function claudeHost(){
  const fields=prefs.fields.claude.host.filter(f=>f!=='renewal'||dateFor('claude'));
  const labels={model:'',context:locale==='en'?'Ctx used':'Ctx用',short:locale==='en'?'5h left':'5h余',week:locale==='en'?'7d left':'7d余',reset:'↻',plan:'',renewal:prefs.plans.claude.kind==='expiry'?'Expiry':'Renew',sessionTokens:'Tok',sessionCost:'Est'};
  return `<div class="host-window claude-host"><header>${brand('claude')}<strong>Claude Code</strong><small>${t('hostSample')}</small></header><div class="terminal-surface"><div class="terminal-welcome">Claude Code <span>· ${t('sampleProject')} A</span></div><p class="terminal-prompt">&gt; ${t('samplePrompt')}</p><p class="terminal-response">${t('hostMessage')}</p><div class="terminal-response terminal-dim">PASS&nbsp; tests/parser.test.ts<br>PASS&nbsp; tests/settings.test.ts</div><div class="terminal-input">&gt; <span class="terminal-caret"></span></div><div class="terminal-status" data-terminal-status>${fields.length?fields.map(f=>`<span data-terminal-field="${f}">${labels[f]?escape(labels[f])+' ':''}${escape(value('claude',f))}</span>`).join(''):t('emptyHost')}</div><div class="terminal-builtins"><span>accept edits on</span></div></div></div><p class="boundary-note">${t('statusLineBoundary')}</p><p class="boundary-note">${t('preserveStatus')}</p>`;
}
function surfaceTitle(){
  return scopeLabel(state.surface,state.provider,true);
}
function codexSidebarControl(){
  if(!nativeFeed||!prefs.platforms.codex)return '';
  const sidebarState=sidebarReportState(sidebarReport);
  const messages={
    attached:ui('采集器报告：侧栏已挂载','Collector reports sidebar mounted','採集器回報：側欄已掛載'),
    'quota-unavailable':ui('侧栏已挂载，暂无额度','Mounted; quota unavailable','側欄已掛載，暫無額度'),
    stale:ui('报告已过期，无法确认侧栏可见','Report expired; visibility unknown','報告已過期，無法確認側欄可見'),
    stopped:ui('侧栏采集器已停止','Sidebar collector stopped','側欄採集器已停止'),
    'no-report':ui('未找到侧栏运行报告','No sidebar report found','找不到側欄執行報告'),
    'sidebar-missing':({
      'limited-space':ui('侧栏空间不足，请加宽 Codex 窗口后再检测','Not enough room. Widen the Codex window and check again.','側欄空間不足，請加寬 Codex 視窗後再檢測'),
      disabled:ui('采集器报告：侧栏显示已关闭','Collector reports sidebar display is disabled','採集器回報：側欄顯示已關閉'),
      'official-controls-priority':ui('当前空间已留给 Codex 自带控件','Space is reserved for Codex controls','目前空間已留給 Codex 內建控制項'),
      'sidebar-unrecognized':ui('采集器未识别当前 Codex 的侧栏布局','Collector did not recognize the current Codex sidebar layout','採集器未辨識目前 Codex 的側欄版面')
    })[sidebarReport?.reason]||ui('采集器未找到 Codex 侧栏','Collector could not find the Codex sidebar','採集器找不到 Codex 側欄'),
    waiting:ui('正在等待 Codex 窗口','Waiting for Codex window','正在等待 Codex 視窗')
  };
  const status=sidebarState?(messages[sidebarState]||ui('未能验证侧栏状态','Sidebar status unverified','無法驗證側欄狀態')):ui('Codex 工具内侧栏','Codex in-app sidebar','Codex 工具內側欄');
  return `<div class="codex-sidebar-check"><output aria-live="polite">${escape(status)}</output>${button('checkCodexSidebar',ui('检测侧栏','Check sidebar','檢測側欄'),'refresh-cw')}${button('applyCodexSidebar',ui('同步显示项','Sync fields','同步顯示項'),'list-checks')}${button('chooseSidebarSettings',ui('选择侧栏配置','Choose sidebar settings','選擇側欄設定'),'folder-open','text-button')}<output class="integration-repair" aria-live="polite">${escape(sidebarMessage)}</output></div>`;
}
async function refreshSidebarReport(){
  try{sidebarReport=await window.aumDesktop.checkCodexSidebar()||{state:'error'};}
  catch{sidebarReport={state:'error'};}
  sidebarMessage=sidebarReport.path||'';
  clearTimeout(sidebarExpiry);
  const until=sidebarReport.updatedAt+SIDEBAR_REPORT_LIFETIME_MS+1-Date.now();
  if(until>0&&until<=SIDEBAR_REPORT_LIFETIME_MS+1)sidebarExpiry=setTimeout(()=>{
    if($('.codex-sidebar-check'))render();
  },until);
  render();
}
async function sendSidebarFields(changes){
  let result;
  try{result=await window.aumDesktop.syncSidebarFields(changes);}catch{}
  sidebarMessage=result==='saved'?ui('已写入侧栏配置。','Sidebar settings saved.','已寫入側欄設定。'):
    result==='not-found'?ui('未找到旧侧栏的 display.json，未写入。','Existing sidebar display.json not found; nothing written.','找不到舊側欄的 display.json，未寫入。'):
    ui('侧栏配置未更新，请检查文件格式和写入权限。','Sidebar settings unchanged. Check the file format and permissions.','側欄設定未更新，請檢查檔案格式與權限。');
  const out=$('.codex-sidebar-check .integration-repair[aria-live]');
  if(out)out.textContent=sidebarMessage;
  else if(result!=='saved')toast(sidebarMessage);
}
function codexQuickControl(){
  if(!nativeFeed||!prefs.platforms.codex)return '';
  const label=ui('打开 Codex 小窗','Open Codex quick view','開啟 Codex 小窗');
  return `<button class="icon-button" data-action="showCodexPanel" title="${label}" aria-label="${label}">${icon('picture-in-picture-2')}</button>`;
}
function previewCodexSidebar(){
  openDialog(ui('Codex 工具内侧栏预览','Codex in-app sidebar preview','Codex 工具內側欄預覽'),
    `<div class="tool-inspection"><p class="sidebar-preview-note">${ui('布局预览，不会修改 Codex 或在其中启用侧栏。','Layout preview only. No changes are made to Codex.','版面預覽，不會修改 Codex 或在其中啟用側欄。')}</p>${codexHost()}</div>`);
  $('#workflowDialog').dataset.kind='tool';
}
function codexLaunchLabel(result){
  if(result?.state==='requested')return ui('已发送打开请求','Open request sent','已傳送開啟請求');
  if(result?.state==='not-found')return ui('此用户下未找到已注册的 Codex 桌面版。','Codex desktop is not registered for this user.','此使用者下未找到已註冊的 Codex 桌面版。');
  return ui('系统未能激活 Codex，可从系统菜单打开后重试。','Could not activate Codex. Open it from the system menu and retry.','系統未能啟用 Codex，可從系統選單開啟後重試。');
}
function integrationHelp(id){
  const report=integrationReport[id];if(id==='claude'&&localClaude?.observedAt)return '';
  if(!report||report.state==='error')return '';
  const {state:phase}=report;
  let note,action,path;
  if(id==='claude'){
    path=report.settingsPath;
    const runNote=ui('在已信任的项目中打开一个 Claude Code 会话。仍无回调时，在同一个终端运行 node --version 检查 Node.js，然后再检测。','Open a Claude Code session in a trusted project. If there is still no callback, run node --version in that terminal, then check again.','在已信任的專案中開啟 Claude Code 工作階段。仍無回呼時，在同一終端執行 node --version 檢查 Node.js，再檢測。');
    const guidance={
      'not-configured':ui('点击一键接入，然后在已信任的项目中打开 Claude Code。','Click Connect, then open Claude Code in a trusted project.','點選一鍵接入，然後在已信任的專案中開啟 Claude Code。'),
      'old-path':ui('设置里的监测器命令与当前安装或配置路径不一致。复制当前配置，仅更新监测器的 statusLine 命令。','The monitor command differs from this install or profile. Copy the current setup and update only its statusLine command.','設定中的監測器命令與目前安裝或設定路徑不符。複製目前設定，只更新監測器的 statusLine 命令。'),
      'custom-command':ui('保留现有状态行；如需同时显示两者，请在现有脚本中转发输入，不要直接覆盖设置。','Keep your existing status line. To show both, forward the input from your existing script rather than overwriting the settings.','保留既有狀態列；若需同時顯示，請在現有指令碼中轉送輸入，不要直接覆寫設定。'),
      'hooks-disabled':ui('当前用户设置禁用了自定义钩子。确认不是组织策略后再调整，或联系管理员。','User settings disable custom hooks. Check organizational policy before changing them, or contact your administrator.','使用者設定停用了自訂掛鉤。請先確認組織政策，再調整或聯絡管理員。'),
      'settings-unreadable':ui('检查下方文件的读取权限和 JSON 格式。','Check that the file below is readable and contains valid JSON.','請檢查下方檔案是否可讀，且 JSON 格式有效。'),
      waiting:runNote,stale:runNote
    };
    note=guidance[phase];
    action=button('locateClaudeSettings',ui('打开设置位置','Open settings location','開啟設定位置'),'folder-open');
    if(['not-configured','old-path'].includes(phase))action+=button('claudeStatusline',(window.aumDesktop?.connectClaude?ui('一键接入 Claude','Connect Claude Code','一鍵接入 Claude'):ui('复制状态行设置','Copy status line setup','複製狀態列設定')),'copy');
  }
  return note?`<p>${escape(note)}</p>${path?`<code>${escape(path)}</code>`:''}<div>${action||''}</div>`:'';
}
function integrationResult(id){
  if(checkingIntegration.has(id))return ui('正在检测…','Checking…','正在檢測…');
  return ({
    'not-configured':ui('用户设置未配置状态行','Status line not configured in user settings','使用者設定未配置狀態列'),
    'custom-command':ui('已有其他状态行配置','Existing custom status line','已有其他狀態列設定'),
    'old-path':ui('监测器命令与当前配置不匹配','Monitor command differs from current setup','監測器命令與目前設定不符'),
    'hooks-disabled':ui('自定义钩子已停用','Custom hooks disabled','自訂掛鉤已停用'),
    'settings-unreadable':ui('无法读取用户设置','Could not read user settings','無法讀取使用者設定'),
    waiting:ui('配置已找到，等待首次回调','Configured; waiting for the first callback','已設定，等待首次回呼'),
    stale:ui('上次状态行回调已过期','Last status line callback expired','上次狀態列回呼已過期'),
    received:ui('已收到状态行回调','Status line callback received','已收到狀態列回呼'),
    error:ui('无法检测，请重试','Could not check; try again','無法檢測，請重試')
  })[localClaude?.observedAt?'received':integrationReport.claude?.state==='received'?'stale':integrationReport.claude?.state]||ui('尚未检测','Not checked yet','尚未檢測');
}
function sidebarCheck(id){
  if(!nativeFeed||!prefs.platforms[id])return '';
  return `<div class="codex-sidebar-check" data-integration="${id}"><output aria-live="polite">${escape(integrationResult(id))}</output>${button('checkClaudeStatusline',ui('检测 Claude 状态行','Check Claude status line','檢測 Claude 狀態列'),'activity')}<div class="integration-repair">${integrationHelp(id)}</div></div>`;
}
function syncIntegration(id){
  for(const block of $$(`[data-integration="${id}"]`)){
    block.querySelector('output').textContent=integrationResult(id);
    const control=block.querySelector('button'),busy=checkingIntegration.has(id);
    control.disabled=busy;
    control.setAttribute('aria-busy',String(busy));
    if(!checkingIntegration.has(id))block.querySelector('.integration-repair').innerHTML=integrationHelp(id);
  }
  icons();
}
function scopeLabel(scope,id=state.provider,specific=false){
  return t(scope==='host'?(specific?(id==='codex'?'codexHost':'claudeHost'):'host'):scope==='quick'?'quickScope':'workspaceScope');
}
function display(){if(state.surface==='host')state.surface='quick';
  if(!enabledIds(prefs).length)return empty();
  const id=state.provider,fields=prefs.fields[id][state.surface],catalog=FIELD_CATALOG[id];
  const quotaKeys=['short','week','reset','resetCredits','credits'];
  const groups=[['groupsQuota',catalog.filter(f=>quotaKeys.includes(f))],['groupsPlan',catalog.filter(f=>['plan','renewal'].includes(f))],[id==='codex'?'groupsTokens':'groupsSession',catalog.filter(f=>!quotaKeys.includes(f)&&!['plan','renewal'].includes(f))]];
return `<div class="display-controls">${providerTabs()}<div class="display-toolbar"><div class="segmented" aria-label="${t('displayLocation')}">${['quick','workspace'].map(s=>`<button data-surface="${s}" aria-pressed="${state.surface===s}">${t(s==='quick'?'quickScope':s==='workspace'?'workspaceScope':'host')}</button>`).join('')}</div><div class="display-tools"><select id="preset" aria-label="${t('preset')}"><option value="">${t('preset')}</option>${['minimal','balanced','complete'].map(k=>option(k,t(k),'')).join('')}</select>${button('copyFields','copyItems','copy').replace('<button ','<button id="copyFields" ')}</div></div></div><div class="display-workspace"><section class="field-editor" aria-label="${state.surface==='host'?surfaceTitle():names[id]+' · '+surfaceTitle()}"><div class="field-categories">${groups.filter(g=>g[1].length).map(([label,keys])=>`<fieldset><legend>${t(label)}</legend><div class="field-options">${keys.map(f=>`<label class="field-choice ${fields.includes(f)?'selected':''}"><input id="field-${f}" type="checkbox" data-field="${f}" ${fields.includes(f)?'checked':''}><span>${fieldLabel(id,f)}${f==='renewal'&&!dateFor(id)?`<small>${t(prefs.access[id]==='api'?'subscriptionUnavailable':'notSet')}</small>`:''}</span></label>`).join('')}</div>${label==='groupsPlan'&&fields.includes('renewal')&&prefs.access[id]!=='api'&&!dateFor(id)?`<button class="text-button date-settings-link" data-action="dateSetup">${icon('calendar-days')}${t('setDate')}</button>`:''}</fieldset>`).join('')}</div><div class="field-footer"><div class="field-actions">${button('toggleAll',fields.length===catalog.length?'selectNone':'selectAll','list-checks')}<span class="selected-count">${t('selected')} <strong>${fields.length} / ${catalog.length}</strong></span></div><p role="status" class="field-save-status">${saveProblem?t('saveFailed'):t('autoSaved')}</p>${copyStatus(id)}</div></section><aside class="live-selection-preview" aria-label="${t('selectedPreview')}"><header><strong>${t('selectedPreview')}</strong><span>${t('sample')}</span></header>${provider(id,state.surface,'selection')}${state.surface==='host'?(id==='codex'?'':sidebarCheck(id)):''}<footer>${state.surface==='host'?button('inspectTool','inspectTool','maximize-2'):`<button class="text-button" data-action="${state.surface==='quick'?'quick':'goOverview'}">${icon('arrow-up-right')}${t(state.surface==='quick'?'quick':'overview')}</button>`}</footer></aside></div>`;
}
function plans(){
  if(!enabledIds(prefs).length)return empty();
  const id=state.provider,p=state.drafts[id],date=dateFor(id,p);
  const choices=PLAN_CHOICES[id],modes=planModes(id,p.plan),isApi=prefs.access[id]==='api';
  const families=choices.includes(p.plan)?choices:[...choices,p.plan];
  const tierChoices=id==='codex'&&p.plan==='Pro'?['Pro 100','Pro 200','Pro 500']:id==='claude'&&p.plan==='Team'?['Standard','Premium']:[];
  const cycleChoices=modes.includes(p.mode)?modes:[...modes,p.mode];
  return `${providerTabs()}
    <section class="plan-summary"><div>${brand(id)}<div><h2 id="planHeading">${escape(planName(id,p))}</h2><p>${id==='codex'&&liveUsage&&localReading?.reportedPlan?escape(ui('桌面版识别：','Detected from desktop: ','桌面版辨識：')+localReading.reportedPlan):t('manualRecord')}</p></div></div>${id==='codex'||!nativeFeed?button('detect','detect','scan-line'):''}</section>
    ${isApi?`<p class="page-note">${t('apiPlanNote')}</p>`:''}
    <section class="plan-form" aria-label="${t('subscription')}">
      <label><span>${t('planFamily')}</span><select id="planFamily" data-plan="plan">${families.map(c=>option(escape(c),c==='Unknown'?t('unknown'):escape(c)+(choices.includes(c)?'':' · '+t('legacyCycle')),escape(p.plan))).join('')}</select></label>
      <label><span>${t('tier')}</span><input id="planTier" data-plan="tier" value="${escape(p.tier)}" maxlength="40" ${tierChoices.length?'list="planTiers"':''}>${tierChoices.length?`<datalist id="planTiers">${tierChoices.map(x=>option(x,x,'')).join('')}</datalist>`:''}</label>
    </section>
    ${isApi?'':`<fieldset class="plan-form plan-dates"><legend>${t('dateRecord')}</legend>
      <label><span>${t('cycleStart')}</span><input id="purchaseDate" data-plan="purchase" type="date" value="${p.purchase}"></label>
      <label><span>${t('cycleMode')}</span><select id="dateMode" data-plan="mode">${cycleChoices.map(m=>option(m,t(m+'Mode')+(modes.includes(m)?'':' · '+t('legacyCycle')),p.mode)).join('')}</select></label>
      <label><span>${t('dateKind')}</span><select id="dateKind" data-plan="kind">${option('renewal',t('renewal'),p.kind)}${option('expiry',t('expiry'),p.kind)}</select></label>
      <label><span>${fieldLabel(id,'renewal',p)}</span>${p.mode==='manual'?`<input id="renewalDate" data-plan="date" type="date" value="${p.date}">`:`<output class="date-output" id="estimatedDate">${date||t('notSet')}</output>`}</label>
      <p class="page-note plan-rule" id="planDateNote">${planDateNote(id,p)}</p>
    </fieldset>`}`;
}
function dateTags(id){
  const p=prefs.plans[id],date=dateFor(id,p);
  return [date&&p.mode!=='manual'?'estimated':null,datePassed(date)?'datePassed':null].filter(Boolean).map(k=>`<small class="date-tag ${k}">${t(k)}</small>`).join('');
}
function planDateNote(id,p){
  return [p.mode!=='manual'?t('dateRule'):'',datePassed(dateFor(id,p))?t('datePassed'):''].filter(Boolean).join(' · ');
}
function planActions(){
  return `<div class="form-actions plan-actions">${button('savePlan','save','check','primary')}<span class="muted" id="planSaveStatus" role="status">${planError||t(state.dirty[state.provider]?'unsaved':'saved')}</span></div>`;
}
function accessChoice(id){
  return `<dt>${t('accessMode')}</dt><dd><select data-access="${id}" aria-label="${names[id]} · ${t('accessMode')}" ${prefs.platforms[id]?'':'disabled'}>${['unknown','account','api'].map(x=>option(x,t(x==='api'?'apiAccess':x==='account'?'accountAccess':'unknown'),prefs.access[id])).join('')}</select></dd>`;
}
function sourcesComplete(){return `<div class="platform-grid">${['codex','claude'].map(id=>`<section class="platform-entry ${id}"><header><div class="provider-title">${brand(id)}<div><h2>${names[id]}</h2><p>${connectionLabel(id)}</p></div></div>${check('enable-'+id,prefs.platforms[id],names[id]+' '+t('enable'),`data-enable="${id}"`)}</header><dl class="source-detail"><dt>${t('source')}</dt><dd>${id==='codex'&&nativeFeed?ui('Codex 桌面版 · 只读','Codex desktop · read-only','Codex 桌面版 · 唯讀'):(id==='claude'?ui('Claude Code 官方状态行','Official Claude Code status line','Claude Code 官方狀態列'):t('codexSource'))}</dd><dt>${t('account')}</dt><dd>${t('noAccount')}</dd>${accessChoice(id)}<dt>${ui('使用位置','Display location','顯示位置')}</dt><dd>${prefs.platforms[id]?ui('工作台、桌面侧栏','Workbench, desktop sidebar','工作台、桌面側欄'):!prefs.platforms[id]?t('pausedDisplay'):nativeFeed&&id==='codex'?ui('侧栏仅预览','Sidebar preview only','側欄僅預覽'):prefs.connections[id].embed?t(prefs.connections[id].hostState==='sample'?'notLive':'pendingConnection'):t('disabled')}</dd></dl>${nativeFeed&&prefs.platforms[id]?`<p class="source-actions">${id==='codex'?button('toggleNativeCodex',prefs.directCodex?ui('断开桌面读取','Disconnect desktop readings','中斷桌面讀取'):ui('连接 Codex 桌面版','Connect Codex desktop','連線 Codex 桌面版'),'plug-zap'):button('claudeStatusline',(window.aumDesktop?.connectClaude?ui('一键接入 Claude','Connect Claude Code','一鍵接入 Claude'):ui('复制状态行设置','Copy status line setup','複製狀態列設定')),'copy')}</p>`:''}${id==='codex'?'':sidebarCheck(id)}${id==='codex'&&state.os==='mac'&&prefs.platforms.codex?button('chooseCodexBundle',ui('选择 Codex 应用','Choose Codex app','選擇 Codex 應用程式'),'folder-open'):''}<div class="platform-visibility">${['quick','workspace'].map(scope=>`<div data-scope-row="${scope}"><span>${t(scope==='quick'?'quickScope':scope==='workspace'?'workspaceScope':'host')}</span><strong>${prefs.fields[id][scope].length} / ${FIELD_CATALOG[id].length}</strong>${''}<button class="icon-button" data-configure-provider="${id}" data-scope="${scope}" ${prefs.platforms[id]?'':'disabled'} title="${t('configure')}" aria-label="${names[id]} ${t(scope==='quick'?'quickScope':scope==='workspace'?'workspaceScope':'host')} ${t('configure')}">${icon('sliders-horizontal')}</button></div>`).join('')}</div><div class="platform-actions">${setupLink(id,prefs.platforms[id]?'connectSettings':'addProvider')}${prefs.platforms[id]?`<button class="text-button" data-setup="${id}">${t('configure')}${icon('arrow-right')}</button>`:''}</div></section>`).join('')}</div><p class="page-note source-privacy">${icon('shield-check')}${t('privacy')}</p>`;}
function legacyRow(title,note,action,ic='arrow-right',disabled=false){return `<div class="legacy-row"><div><strong>${t(title)}</strong><p>${note?.startsWith('!')?escape(note.slice(1)):t(note)}</p></div>${disabled?button(action,title,ic).replace('<button ','<button disabled '):button(action,title,ic)}</div>`;}
function dataManagement(){return `<section class="settings-group legacy-settings"><h2>${t('dataManagement')}</h2>${desktopUpdates?legacyRow(ui('选择采集目录','Choose collector folder','選擇採集資料夾'),'!'+(liveUsage?ui('已选择本机采集目录，仅只读。','Local collector folder selected, read-only.','已選擇本機採集資料夾，僅唯讀。'):ui('选择已有采集器的快照目录。','Choose the folder where an existing collector writes snapshots.','選擇既有採集器寫入快照的資料夾。')),'chooseCollector','folder-open'):''}${legacyRow('backup','backupNote','backup','download')}${legacyRow('restore','restoreNote','restore','upload')}${legacyRow('clearObservation','clearNote','clearObservation','eraser',desktopUpdates)}${desktopUpdates?`<p class="page-note">${ui('本机快照为只读，应用不会删除采集器记录。','Local snapshots are read-only. Collector records are not deleted.','本機快照為唯讀，應用程式不會刪除採集器記錄。')}</p>`:''}</section>`;}
function settingsPage(){return `<div class="segmented settings-tabs"><button data-settings-tab="prefs" aria-pressed="${state.settingsTab==='prefs'}">${ui('偏好与提醒','Preferences & alerts','偏好與提醒')}</button><button data-settings-tab="data" aria-pressed="${state.settingsTab==='data'}">${t('dataManagement')}</button></div>`+(state.settingsTab==='data'?dataManagement():settings());}
function help(){return `<section class="settings-group">${legacyRow(liveUsage?'refresh':desktopUpdates?'sources':'reconnect',liveUsage?'!'+ui('重新读取本机采集器快照。','Reload the local collector snapshot.','重新讀取本機採集器快照。'):'reconnectNote',desktopUpdates&&!liveUsage?'manage':'reconnect',liveUsage?'refresh-cw':'plug-zap')}${legacyRow('diagnosticExport',desktopUpdates?'!'+ui('包含版本、平台、连接状态及读数是否可用。','Includes the version, platform, connection status, and reading availability.','包含版本、平台、連線狀態及讀數是否可用。'):'diagnosticNote','diagnostics','file-down')}<div class="legacy-row"><div><strong>${t('feedback')}</strong><p>${t('feedbackNote')}</p></div><a class="button secondary" href="https://github.com/kefen/AI-Usage-Monitor/issues/new" target="_blank" rel="noreferrer">${icon('external-link')}${t('feedback')}</a></div></section><p class="page-note">${desktopUpdates?ui('诊断不包含账号、聊天、文件路径或用量数值。','Diagnostics excludes accounts, chats, file paths and usage values.','診斷不包含帳戶、聊天、檔案路徑或用量數值。'):t('demoOnly')}</p>`;}
function updateLabel(){if(desktopUpdates&&state.update==='checking')return Number.isInteger(state.downloadPercent)?ui('正在下载','Downloading','正在下載')+' '+state.downloadPercent+'%':ui('正在检查更新…','Checking for updates…','正在檢查更新…');return t(state.update==='unchecked'?'checkUpdates':state.update==='available'?'updateAvailable':state.update==='error'?'updateError':state.update==='checking'?'checkingUpdates':'upToDate');}
function settings(){return `<section class="d5-start"><strong>默认打开界面</strong><span>${d5Prefs().mode==="rail"?"桌面侧栏":"工作台"}</span><button type="button" class="button secondary" data-d5-guide>设置向导</button></section><div class="preferences-grid"><div class="preference-main"><section class="settings-group"><h2>${t('preferences')}</h2><div class="setting-row"><strong>${t('language')}</strong><select id="language" aria-label="${t('language')}">${option('system',t('system'),prefs.language)}${option('zh-CN','简体中文',prefs.language)}${option('zh-TW','繁體中文',prefs.language)}${option('en','English',prefs.language)}</select></div><div class="setting-row"><strong>${t('appearance')}</strong><select id="appearance" aria-label="${t('appearance')}">${['system','light','dark'].map(c=>option(c,t(c),prefs.theme)).join('')}</select></div><div class="setting-row material-setting"><strong>${t('glassTransparency')}</strong><div class="range-control"><input id="glassTransparency" type="range" min="0" max="100" value="${prefs.glass.transparency}" ${prefs.reduceTransparency?'disabled':''} aria-label="${t('glassTransparency')}"><output id="glassTransparencyValue">${prefs.glass.transparency}%</output></div></div><div class="setting-row material-setting"><strong>${t('glassBlur')}</strong><div class="range-control"><input id="glassBlur" type="range" min="12" max="40" value="${prefs.glass.blur}" ${prefs.reduceTransparency?'disabled':''} aria-label="${t('glassBlur')}"><output id="glassBlurValue">${prefs.glass.blur} px</output></div></div><div class="setting-row"><div><strong>${t('reduceTransparency')}</strong><p>${t('reduceNote')}</p></div>${check('reduceTransparency',prefs.reduceTransparency,t('reduceTransparency'))}</div></section></div><div class="preference-side"><section class="settings-group"><h2>${t('alerts')}</h2><div class="setting-row"><div><strong>${t('weeklyAlert')}</strong><p>${t('alertNote')}</p></div>${check('alertEnabled',prefs.alerts.enabled,t('weeklyAlert'))}</div><div class="setting-row"><strong>${t('threshold')}</strong><div class="range-control"><input id="threshold" type="range" min="5" max="50" value="${prefs.alerts.threshold}" aria-label="${t('threshold')}"><output id="thresholdText">${prefs.alerts.threshold}%</output></div></div>${prefs.platforms.claude?`<p class="boundary-note">${t('claudeAlerts')}</p>`:''}</section><section class="settings-group update-settings"><h2>${t('softwareUpdates')}</h2><div class="setting-row"><strong class="update-state-label" role="status">${updateLabel()}</strong>${button('updates','checkUpdates','package-search')}</div></section></div></div><p class="page-note">${desktopUpdates?ui('偏好保存在本机。','Preferences are stored locally.','偏好儲存在本機。'):t('demoSettings')}</p>`;}
function activity(){
  if(liveUsage)return localActivityPage();
  if(!enabledIds(prefs).length)return empty();const active=selectedIds(),filtered=rows.filter(r=>active.includes(r[0])&&activityReady(r[0]));
  return `<div class="table-toolbar"><span class="muted">${liveUsage?localReading?.date||'—':'2026-11-22'}</span><div>${scopeFilter()}${button('export','export','download')}</div></div><table class="activity-table"><thead><tr>${['platform','project','model','time','tokens'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${filtered.length?filtered.map(r=>`<tr><td><span class="table-provider">${brand(r[0])}${names[r[0]]}</span></td><td>${t('sampleProject')} ${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}M</td></tr>`).join(''):`<tr><td colspan="5" class="empty-activity">${icon('clock-3')} ${t('firstReading')}</td></tr>`}</tbody></table>`;
}
function localActivityPage(){
  const range=state.activityRange??'week';
  if(!enabledIds(prefs).length)return empty();
  const events=observedActivity(localReading,localClaude,selectedIds(),state.activityRange);
const hint=selectedIds().includes('codex')&&codexConnection==='read-failed'?ui('读取 Codex 失败，请重试','Could not read Codex; retry','讀取 Codex 失敗，請重試'):selectedIds().some(hasReading)?ui('所选时段暂无活动','No activity in this period','所選時段暫無活動'):t('firstReading');
  return `<div class="table-toolbar"><span class="muted">UTC</span><div><select data-activity-range aria-label="${ui('时间范围','Date range','時間範圍')}"><option value="week" ${range==='week'?'selected':''}>${ui('近 7 天','Last 7 days','近 7 天')}</option><option value="month" ${range==='month'?'selected':''}>${ui('本月','This month','本月')}</option></select>${scopeFilter()}${events.length?button('export','export','download'):''}</div></div>
    <table class="activity-table"><thead><tr>${['platform','project','model','time','tokens'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead>
    <tbody>${events.length?events.map(event=>`<tr data-observed-activity="${event.evidence}"><td><span class="table-provider">${brand(event.id)}${names[event.id]}</span></td><td>—</td><td>—</td><td>${escape(event.when.replace('T',' ').replace(/\.\d{3}Z$/,' UTC'))}</td><td>${new Intl.NumberFormat(locale).format(event.tokens)}</td></tr>`).join(''):`<tr><td colspan="5" class="empty-activity">${icon('clock-3')} ${hint}</td></tr>`}</tbody></table>
    <p class="page-note">${ui('Codex 为本机日汇总；Claude 为最近一条实验读数。未采集项目和模型。','Codex is a local daily total; Claude is the latest experimental request. Projects and models are not collected.','Codex 為本機日彙總；Claude 為最近一筆實驗讀數。未收集專案和模型。')}</p>`;
}
document.addEventListener('change',e=>{if(e.target.matches('[data-activity-range]')){state.activityRange=e.target.value;render();}});
function exportLocalActivity(){
  const events=observedActivity(localReading,localClaude,selectedIds(),state.activityRange);
  if(!events.length)return;
  const body='\ufeffplatform,time_utc,tokens,evidence\n'+events.map(({id,when,tokens,evidence})=>[id,when,tokens,evidence].join(',')).join('\n')+'\n';
  const url=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
  a.href=url;a.download='ai-usage-monitor-activity.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);
}
function about(){return `<div class="about-brand"><img src="${appLogo}" alt=""><div><h2>AI Usage Monitor</h2><p>by KEFEN · ${DEMO_VERSION}</p></div></div><p class="about-copy">${t('aboutCopy')}</p><p class="about-copy">${t('disclaimer')}</p><a class="button secondary github-link" href="https://github.com/kefen/AI-Usage-Monitor" target="_blank" rel="noreferrer">${icon('external-link')}${t('github')}${icon('arrow-up-right')}</a>`;}
const pages={overview,display,plans,activity,sources:sourcesComplete,settings:settingsPage,help,about};
function quickPanel(){
  const ids=state.quickCodex&&prefs.platforms.codex?['codex']:selectedIds(),pinned=state.mode==='widget';
  return `<section class="quick-window" data-locked="${state.pinLocked}" aria-label="${t('quick')}" ${state.mode==='workspace'?'hidden':''}><header><div class="quick-brand"><img src="${appLogo}" alt=""><strong>AI Usage Monitor</strong></div><div><button class="icon-button" data-action="quickSettings" aria-label="${t('settings')}" title="${t('settings')}">${icon('sliders-horizontal')}</button>${pinned?`<button class="icon-button" data-action="lockPin" aria-pressed="${state.pinLocked}" aria-label="${t('lockPin')}" title="${t('lockPin')}">${icon(state.pinLocked?'lock-keyhole':'unlock-keyhole')}</button>`:''}<button class="icon-button" data-action="${pinned?'unpin':'pin'}" aria-label="${t(pinned?'unpin':'pin')}" title="${t(pinned?'unpin':'pin')}">${icon(pinned?'pin-off':'pin')}</button><button class="icon-button" data-action="closeQuick" aria-label="${t('close')}" title="${t('close')}">${icon('x')}</button></div></header><div class="quick-content">${ids.length?ids.map(id=>provider(id,'quick','compact')).join(''):empty()}</div><footer><div class="quick-health" data-status="${!ids.some(activityReady)?'pending':ids.some(id=>reading(id).stale)?'stale':'sample'}"><span class="status-dot"></span><small>${freshnessLabel(ids)}</small></div><div class="quick-footer-actions">${liveUsage?`<button class="icon-button button secondary quick-refresh" data-action="refresh" title="${t('refresh')}" aria-label="${t('refresh')}">${icon('refresh-cw')}</button>`:''}<button class="quick-open-workspace button secondary" data-action="workspace">${icon('panels-top-left')}<span>${t('openWorkspace')}</span></button></div></footer></section>`;
}
function fitDesktopContent(){
  if(!nativeFeed||!window.aumDesktop?.fitContent)return;
  cancelAnimationFrame(fitFrame);
  fitFrame=requestAnimationFrame(()=>{
    const compact=state.mode!=='workspace';
    const pane=$(compact?'.quick-content':'.app-main[data-page=overview] .content-scroll');
    if(!pane?.clientHeight||!pane.lastElementChild)return;
    if(!compact&&pane.scrollHeight<=pane.clientHeight+2)return;
    const extent=pane.lastElementChild.getBoundingClientRect().bottom-pane.getBoundingClientRect().top+
      pane.scrollTop+parseFloat(getComputedStyle(pane).paddingBottom);
    const height=innerHeight-pane.clientHeight+(compact?extent:pane.scrollHeight);
    void window.aumDesktop.fitContent(Math.ceil(height)).catch(()=>{});
  });
}
if(nativeFeed)window.addEventListener('resize',()=>{if(state.mode!=='workspace')fitDesktopContent();});
function render(){if(route.has('desktopRail')){renderRail();return;}localStorage.setItem('aum-dock-filter',state.filter);
  const focusId=document.activeElement?.id;
  const context=state.page+'/'+state.provider+'/'+state.surface+'/'+state.settingsTab;
  const preserve=renderedContext===context;
  const positions=preserve?Object.fromEntries(['.content-scroll','.codex-rail','.quick-content'].map(s=>[s,$(s)?.scrollTop||0])):{};
  const windowTop=scrollY;
  closeLauncher();hideTip();chart?.destroy();chart=null;textSetup();
  const html=document.documentElement;html.dataset.page=state.page;html.dataset.theme=resolvedTheme();html.dataset.os=state.os;html.dataset.mode=state.mode;html.dataset.locked=String(state.mode==='widget'&&state.pinLocked);applyMaterial();
  if(liveUsage)html.dataset.collectorPhase=collector;
  const ids=enabledIds(prefs);if(ids.length&&!ids.includes(state.provider))state.provider=ids[0];if(state.filter!=='all'&&!ids.includes(state.filter))state.filter='all';
  const setup=ids.length===2?'both':ids[0]||'none';
  const subtitles={overview:ids.map(id=>names[id]).join(' · '),display:t('displaySubtitle'),plans:t('planSubtitle'),sources:t('sourceSubtitle'),settings:t('preferences'),help:desktopUpdates?ui('连接、脱敏诊断与反馈','Connection, sanitized diagnostics, and feedback','連線、去識別診斷與回報'):t('diagnosticNote'),activity:t('localActivityNote'),about:'AI Usage Monitor by KEFEN'};
  $('#root').innerHTML=`<header class="reviewbar"><a class="reviewbrand" href="index.html"><img src="${appLogo}" alt=""><span>AI Usage Monitor <small>by KEFEN</small></span></a><span class="review-variant">${t('glass')}</span><div class="reviewtools"><div class="segmented">${['mac','win'].map(os=>`<button data-os="${os}" aria-pressed="${state.os===os}">${os==='mac'?'macOS':'Windows'}</button>`).join('')}</div><button class="icon-button" data-action="theme" aria-label="${t(resolvedTheme()==='dark'?'light':'dark')}" title="${t('appearance')}">${icon(resolvedTheme()==='dark'?'sun':'moon')}</button></div></header><div class="reviewnote"><span>${icon('flask-conical')}${t('sampleNote')}</span><div>${samplePicker()}<label>${t('usageSetup')}<select id="usageSetup">${['both','codex','claude','none'].map(c=>option(c,t(c==='codex'?'onlyCodex':c==='claude'?'onlyClaude':c),setup)).join('')}</select></label><label>${t('scenario')}<select id="scenario">${SCENARIOS.map(c=>option(c,t(c),state.scenario)).join('')}</select></label></div></div><div class="view-modebar"><div class="segmented">${['workspace','quick','widget'].map(mode=>`<button data-mode="${mode}" aria-pressed="${state.mode===mode}">${t(mode)}</button>`).join('')}</div><a class="button secondary setup-preview-link" href="setup.html?intent=new&os=${state.os}${sampleId?'&sampleId='+sampleId:''}">${icon('package-open')}${t('setupFlow')}</a><select id="updateScenario" aria-label="${t('updateScenario')}">${['available','current','error'].map(status=>option(status,t(status==='available'?'updateAvailable':status==='current'?'upToDate':'failedUpdates'),state.update==='checking'?'available':state.update)).join('')}</select><select id="demoPath" aria-label="${t('reviewPaths')}"><option value="">${t('reviewPaths')}</option>${['codex','claude','both'].map(id=>option(id,t(id==='codex'?'onlyCodex':id==='claude'?'onlyClaude':'both'),'')).join('')}<option value="add">${t('addClaudeLater')}</option></select></div><main class="desktop-stage"><div class="menubar" aria-hidden="true"><strong>AI Usage Monitor</strong><span class="menuright">${ids.map(id=>`${brand(id)} ${names[id]} <b>${value(id,'week')}</b>`).join('<span class="menudivider"></span>')}<span class="clock">14:32</span></span></div><section class="app-window" aria-label="AI Usage Monitor"><div class="titlebar"><span class="traffic-lights" aria-hidden="true"><b></b><b></b><b></b></span><span>AI Usage Monitor</span><span class="window-controls" aria-hidden="true">${icon('minus')}${icon('square')}${icon('x')}</span></div><div class="app-layout"><aside class="sidebar"><a class="app-brand" href="https://github.com/kefen/AI-Usage-Monitor" target="_blank" rel="noreferrer"><img src="${appLogo}" alt=""><div><strong>AI Usage Monitor</strong><small>by KEFEN</small></div></a><nav aria-label="${t('workspace')}">${nav.map(([page,ic])=>`<button data-page="${page}" ${state.page===page?'aria-current="page"':''}>${icon(ic)}<span>${t(page)}</span></button>`).join('')}</nav><div class="sidebar-bottom"><button data-page="about" ${state.page==='about'?'aria-current="page"':''}>${icon('info')}${t('about')}</button><div class="sidebar-version"><span>${state.os==='win'?'Windows':'macOS'}</span><strong>${DEMO_VERSION}</strong></div></div></aside><div class="app-main" data-page="${state.page}"><header class="page-heading"><div><h1>${t(state.page)}</h1><p>${subtitles[state.page]}</p></div><div class="page-actions">${enabledIds(prefs).length<2?`<button class="icon-button" data-action="manage" title="${t('addProvider')}" aria-label="${t('addProvider')}">${icon('plus')}</button>`:''}${button('refresh',ui('刷新读数','Refresh readings','重新整理讀數'),'refresh-cw')}<button class="button secondary d04-open" data-action="quick">${icon("panel-right-open")}${t("quick")}</button></div></header><div class="content-scroll" id="content">${pages[state.page]()}</div>${state.page==='plans'&&ids.length?planActions():''}<footer class="app-footer"><span class="footer-status"><span class="footer-version" hidden>${state.os==='win'?'Windows':'macOS'} · Demo ${DEMO_VERSION}</span><span class="footer-freshness"><span class="status-dot"></span>${freshnessLabel()}</span></span></footer></div></div></section>${quickPanel()}</main><footer class="reviewfooter"><span>AI Usage Monitor <span class="muted">by KEFEN</span></span><span>${t('footerNote')}</span></footer>`;
  document.title=`${t(state.page)} · AI Usage Monitor · ${DEMO_VERSION}`;
  icons();renderChart();bindDrag();restorePin();
  syncBusyButtons();
  for(const [selector,top] of Object.entries(positions))if($(selector))$(selector).scrollTop=top;
  if(preserve)scrollTo(0,windowTop);
  if(focusId)document.getElementById(focusId)?.focus({preventScroll:true});
  renderedContext=context;syncRoute();fitDesktopContent();
}
function icons(){window.lucide?.createIcons({attrs:{'stroke-width':1.65}});}
function renderChart(){
  const canvas=$('#usageChart');if(!canvas||!window.Chart)return;
  const days=chartDays();
  const anchor=liveUsage&&localReading?Date.parse(localReading.date+'T00:00:00Z'):Date.UTC(2026,10,22);
  const css=getComputedStyle(document.documentElement),color=k=>css.getPropertyValue(k).trim();
  chart=new Chart(canvas,{type:'line',data:{labels:Array.from({length:days},(_,i)=>{const day=new Date(anchor-(days-1-i)*86400000);return `${day.getUTCMonth()+1}/${day.getUTCDate()}`;}),datasets:selectedIds().filter(chartReady).map(id=>{let values=chartSeries(id,days);if(state.trend==='cumulative'){let sum=0;values=values.map(v=>v===null?null:sum+=v);}return {label:names[id],data:values,borderColor:color(id==='codex'?'--blue':'--claude'),backgroundColor:color(id==='codex'?'--blue':'--claude'),borderWidth:2,spanGaps:liveUsage,segment:{borderDash:ctx=>liveUsage&&ctx.p1DataIndex-ctx.p0DataIndex>1?[5,4]:undefined},pointRadius:ctx=>ctx.raw===0?3:state.period===7||values.filter(Number.isFinite).length===1?3:0,tension:.2,cubicInterpolationMode:'monotone'};})},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:{backgroundColor:color('--surface'),titleColor:color('--text'),bodyColor:color('--text'),borderColor:color('--line'),borderWidth:1,padding:12,callbacks:{label:c=>`${c.dataset.label}: ${c.parsed.y.toFixed(1)}M Token`}}},scales:{x:{grid:{display:false},border:{display:false},ticks:{color:color('--muted'),maxTicksLimit:7,maxRotation:0,font:{size:11}}},y:{beginAtZero:true,border:{display:false},grid:{color:color('--line'),tickLength:0},ticks:{color:color('--muted'),maxTicksLimit:4,padding:10,font:{size:11},callback:v=>Math.round(v)+'M'}}}}});
}
function hideTip(){if(tipTarget)tipTarget.removeAttribute('aria-describedby');tipTarget=null;$('#tooltip').hidden=true;}
function showTip(target){
  tipTarget=target;target.setAttribute('aria-describedby','tooltip');const d=reading(target.dataset.tip),el=$('#tooltip');
  el.innerHTML=`<strong>${names[d.id]} · ${t('week')}</strong>${!pace(d)?`<p>${t('unknownPace')}</p>`:`<p>${t('resetIn')} <span>${duration(d.remainingHours)}</span></p><p>${t('used')} <span>${100-d.week}%</span> · ${t('elapsed')} <span>${d.elapsed}%</span></p><p>${t(pace(d))} · ${t('paceNote')}</p>`}<p>${liveUsage?(hasReading(d.id)?sourceLabel(d.id):t('firstReading')):t('sample')}</p>`;
  el.hidden=false;const r=target.getBoundingClientRect();el.style.left=Math.max(8,Math.min(innerWidth-el.offsetWidth-8,r.left))+'px';el.style.top=Math.max(8,Math.min(innerHeight-el.offsetHeight-8,r.bottom+8))+'px';
}
function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,3000);}
function closeLauncher(){if($('#toolLauncher').matches(':popover-open'))$('#toolLauncher').hidePopover();$('#openTools')?.setAttribute('aria-expanded','false');}
function placeLauncher(){const panel=$('#toolLauncher');if(!panel.matches(':popover-open'))return;const r=$('#openTools').getBoundingClientRect();panel.style.left=Math.max(8,Math.min(innerWidth-panel.offsetWidth-8,r.right-panel.offsetWidth))+'px';panel.style.top=Math.max(8,r.top-panel.offsetHeight-10)+'px';}
function openLauncher(){
  if($('#toolLauncher').matches(':popover-open')){closeLauncher();return;}
  const panel=$('#toolLauncher');panel.setAttribute('aria-label',t('openTools'));panel.innerHTML=`<header><h2>${t('openTools')}</h2><button class="icon-button" data-action="closeLauncher" aria-label="${t('close')}">${icon('x')}</button></header><div class="launch-choices">${enabledIds(prefs).map(id=>`<button data-launch="${id}">${brand(id)}<span><strong>${names[id]}</strong><small>${t(id==='codex'?'desktopApp':'terminalTool')}</small></span>${icon(id==='codex'?'arrow-up-right':'terminal')}</button>`).join('')}</div><div id="launchDetail" class="launch-detail" hidden></div>`;icons();panel.showPopover();$('#openTools').setAttribute('aria-expanded','true');placeLauncher();panel.querySelector('[data-launch]')?.focus();
}
function openPage(page){
  if(independentPanel){void window.aumDesktop.showWorkspace(page);return;}
  guardNavigation(()=>{state.page=page;state.mode='workspace';state.quickCodex=false;render();});
}
function savePlan(){
  const id=state.provider,draft=state.drafts[id],before=prefs.plans[id];
  if(!validPlanChronology(draft)||$('#purchaseDate')?.validity.badInput||$('#renewalDate')?.validity.badInput){
    planError=t('dateInvalid');$('#planSaveStatus').textContent=planError;toast(planError);return false;
  }
  prefs.plans[id]={...draft,tier:draft.tier.trim()};
  if(!persist()){prefs.plans[id]=before;planError=t('saveFailed');$('#planSaveStatus').textContent=planError;return false;}
  state.drafts[id]={...prefs.plans[id]};state.dirty[id]=false;planError='';return true;
}
function updatePlanField(el){
  const id=state.provider,p=state.drafts[id],field=el.dataset.plan;
  if(p[field]===el.value&&!el.validity.badInput)return;
  const previousDate=renewalDate(p);
  p[field]=el.value;
  if(field==='plan'){
    p.tier='';
    if(!planModes(id,p.plan).includes(p.mode)){p.mode='manual';if(!p.date&&previousDate)p.date=previousDate;}
  }
  state.dirty[id]=true;planError='';
  if(el.matches('select')){render();return;}
  $('#planSaveStatus').textContent=t('unsaved');
  $('#planHeading').textContent=planName(id,p);
  if($('#estimatedDate'))$('#estimatedDate').textContent=dateFor(id,p)||t('notSet');
  if($('#planDateNote'))$('#planDateNote').textContent=planDateNote(id,p);
}
const matchesFields=(a,b)=>a.length===b.length&&a.every((field,i)=>field===b[i]);
function canUndoCopy(receipt){
  return receipt&&Object.keys(receipt.before).every(scope=>matchesFields(prefs.fields[receipt.id][scope],receipt.fields));
}
function copyStatus(id){
  if(copyReceipt?.id!==id||!canUndoCopy(copyReceipt))return '';
  return `<div class="copy-receipt" role="status"><span>${t('copied')} · ${Object.keys(copyReceipt.before).map(s=>scopeLabel(s,id,true)).join(' / ')}</span>${button('undoCopy','undoCopy','undo-2','neutral')}</div>`;
}
function copyDialog(){
  const id=state.provider,source=state.surface,fields=prefs.fields[id][source];
  openDialog(t('copyItems'),`<div class="copy-origin">${brand(id)}<strong>${names[id]} · ${scopeLabel(source,id,true)}</strong><span>${t('selected')} ${fields.length} / ${FIELD_CATALOG[id].length}</span></div><p>${t('copyOverwrite')}</p><div class="copy-scopes">${['quick','workspace'].filter(scope=>scope!==source).map(scope=>`<label><input type="checkbox" data-copy-scope="${scope}"><span>${scopeLabel(scope,id,true)}</span><small>${prefs.fields[id][scope].length} → ${fields.length}</small></label>`).join('')}</div>`,button('closeDialog','cancel',null,'neutral')+button('confirmCopyFields','replaceFields','check','primary').replace('<button ','<button disabled '));
  $('#workflowDialog').dataset.kind='copy';
}
function finishCopy(){
  const id=state.provider,source=state.surface,fields=prefs.fields[id][source];
  const scopes=$$('[data-copy-scope]:checked').map(el=>el.dataset.copyScope);
  if(!scopes.length)return;
  const before=Object.fromEntries(scopes.map(scope=>[scope,prefs.fields[id][scope]]));
  for(const scope of scopes)prefs.fields[id][scope]=[...fields];
  if(!persist()){Object.assign(prefs.fields[id],before);closeDialog();render();$('#copyFields')?.focus();return;}
  copyReceipt={id,before,fields:[...fields]};closeDialog();render();$('#copyFields')?.focus();
}
function undoCopy(){
  if(!canUndoCopy(copyReceipt))return;
  const {id,before,fields}=copyReceipt;
  Object.assign(prefs.fields[id],before);
  if(!persist()){for(const scope of Object.keys(before))prefs.fields[id][scope]=[...fields];render();return;}
  copyReceipt=null;render();$('#copyFields')?.focus();toast(t('copyUndone'));
}
function guardNavigation(run){if(state.page!=='plans'||!state.dirty[state.provider]){run();return;}pendingNav=run;openDialog(t('unsaved'),`<p>${t('unsavedNote')}</p>`,`${button('keepEditing','keepEditing',null,'neutral')}${button('discardChanges','discard',null,'neutral')}${button('saveContinue','saveContinue','check')}`);}
function openDialog(title,body,actions){let dialog=$('#workflowDialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='workflowDialog';document.body.append(dialog);}dialog.removeAttribute('data-kind');dialog.innerHTML=`<h2 id="workflowTitle">${title}</h2>${body}<footer>${actions||button('closeDialog','close',null)}</footer>`;dialog.setAttribute('aria-labelledby','workflowTitle');if(!dialog.open)dialog.showModal();icons();}
function closeDialog(){const dialog=$('#workflowDialog');if(dialog){dialog.close();dialog.innerHTML='';dialog.removeAttribute('data-kind');}}
function downloadJson(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),500);}
function reconnectDialog(){openDialog(t('reconnect'),`<p>${t('demoOnly')}</p><div class="reconnect-list">${enabledIds(prefs).map(id=>`<div>${brand(id)}<strong>${names[id]}</strong>${setupLink(id)}</div>`).join('')||t('noPlatform')}</div>`);}
async function checkDesktopUpdates(){
  if(state.update==='checking')return;
  state.update='checking';render();
  const progress=e=>{state.downloadPercent=e.detail;render();};
  window.addEventListener('desktop-update-progress',progress);
  let result;
  try{[result]=await Promise.all([window.aumDesktop.checkUpdates().catch(()=>null),busyMinimum()]);}catch{}
  window.removeEventListener('desktop-update-progress',progress);delete state.downloadPercent;
  state.update='unchecked';render();
  const updateTitle=result?.channel==='beta'?ui('检查 Beta 更新','Check Beta updates','檢查 Beta 更新'):t('checkUpdates');
  if(result?.state==='installing'||result?.state==='deferred')return;
  if(['current','channel-behind','available'].includes(result?.state)){
    const release=result.state==='available';
    const message=release?ui('发现新版本','Update available','發現新版本'):result.state==='current'?ui('已是最新版本','You are up to date','已是最新版本'):ui('签名更新渠道落后于本机，没有可用更新。','The signed update channel is behind your installed version.','簽章更新管道落後於本機，沒有可用更新。');
    openDialog(updateTitle,`<p>${message}</p><p>${ui('本机版本','Installed','本機版本')} <strong>${escape(result.current)}</strong></p>${release?'<p>'+ui('签名渠道版本','Signed channel version','簽章管道版本')+' '+escape(result.version)+'</p>':''}`);
  }else{
    const detail=result?.code&&/^E_UPDATE_[A-Z_]+$/.test(result.code)?` <code>${result.code}</code>`:'';
    openDialog(updateTitle,`<p>${result?.state==='unsupported'||result?.state==='missing-target'?
      ui('公开渠道没有适用版本。','No public build for this platform.','公開管道沒有適用版本。'):t('updateError')}${detail}</p>`);
  }
  $('#workflowDialog').dataset.updateResult=result?.state||'error';
}
function updateDialog(stage='available'){
  if(state.update==='current'){openDialog(t('checkUpdates'),`<p>${t('upToDate')}</p><p class="page-note">${t('demoOnly')}</p>`);return;}
  if(state.update==='error'){openDialog(t('checkUpdates'),`<p>${t('updateError')}</p><p class="page-note">${t('demoOnly')}</p>`);return;}
  state.update=stage==='complete'?'current':'available';render();
  openDialog(t('updateFlow'),`<p>${ui('原生基线 → 待定候选版（演示），不对应已发布安装包。','Native baseline → candidate (simulation), not a published installer.','原生基線 → 待定候選版（示範），不對應已發布安裝套件。')}</p><ol class="update-steps"><li>${ui('发现更新：右上角入口可见','Update found: header icon visible','發現更新：右上角入口可見')}</li><li>${stage==='available'?ui('等待用户同意下载','Waiting for download approval','等待使用者同意下載'):ui('下载与验签状态演示完成','Download and signature-check state simulated','下載與驗簽狀態示範完成')}</li><li>${stage==='complete'?ui('安装与重启流程示意完成','Install and restart flow illustrated','安裝與重新啟動流程示意完成'):ui('安装前再次确认；不关闭 Codex / Claude','Confirm before installation; Codex / Claude stays open','安裝前再次確認；不關閉 Codex / Claude')}</li></ol><p class="page-note">${t('demoOnly')}</p>`,stage==='available'?button('downloadUpdate','downloadDemo','download'):stage==='downloaded'?button('installUpdate','installDemo','package-check'):button('closeDialog','close',null));
}
function applyPreset(name){const id=state.provider;const sets={minimal:id==='codex'?['plan','week']:['model','week'],balanced:id==='codex'?['plan','short','week','reset','renewal']:['model','context','short','week'],complete:FIELD_CATALOG[id]};if(sets[name]){prefs.fields[id][state.surface]=[...sets[name]];persist();render();}}
document.addEventListener('click',async e=>{
  if(independentPanel&&e.target.closest('[data-guard-link]')){e.preventDefault();await window.aumDesktop.showWorkspace('sources');return;}
  const link=e.target.closest('a');if(link&&state.page==='plans'&&state.dirty[state.provider]&&(link.matches('[data-guard-link],.reviewbrand,.setup-preview-link'))){e.preventDefault();guardNavigation(()=>location.href=link.href);return;}
  const target=e.target.closest('button');if(!target)return;
  if(target.dataset.readings){openDialog(t('allReadings'),provider(target.dataset.readings,target.dataset.scope,'full'));return;}
  if(target.dataset.page){openPage(target.dataset.page);return;}
  if(target.dataset.os){state.os=target.dataset.os;render();return;}
  if(target.dataset.settingsTab){state.settingsTab=target.dataset.settingsTab;render();return;}
  if(target.dataset.mode){state.mode=target.dataset.mode;render();return;}
  if(target.dataset.configureProvider){
    if(independentPanel){await window.aumDesktop.showWorkspace('display');return;}
    guardNavigation(()=>{state.provider=target.dataset.configureProvider;state.surface=target.dataset.scope;state.page='display';state.mode='workspace';render();});return;
  }
  if(target.dataset.revealQuota){const id=target.dataset.revealQuota,surface=target.dataset.scope;prefs.fields[id][surface]=FIELD_CATALOG[id].filter(f=>['short','week'].includes(f)||prefs.fields[id][surface].includes(f));persist();render();return;}
  if(target.dataset.provider){guardNavigation(()=>{state.provider=target.dataset.provider;render();});return;}
  if(target.dataset.surface){state.surface=target.dataset.surface;render();return;}
  if(target.dataset.trend){state.trend=target.dataset.trend;render();return;}
  if(target.dataset.period){state.period=target.dataset.period==='month'?'month':Number(target.dataset.period);render();return;}
  if(target.dataset.setup){const id=target.dataset.setup;if(!prefs.platforms[id]){location.href=setupHref(id);return;}state.provider=id;openPage('display');return;}
  if(target.dataset.tip){showTip(target);return;}
  if(target.dataset.launch){const id=target.dataset.launch,detail=$('#launchDetail');detail.hidden=false;detail.innerHTML=`<strong>${names[id]}</strong><p>${t(id==='codex'?'notLaunched':'commandHint')}</p>${id==='claude'?`<div class="launch-command"><code>claude</code><button class="icon-button" data-action="copy" aria-label="${t('copy')}">${icon('copy')}</button></div>`:''}`;icons();placeLauncher();if(id==='codex'&&window.aumDesktop){detail.querySelector('p').textContent=ui('正在打开 Codex…','Opening Codex…','正在開啟 Codex…');const result=await window.aumDesktop.openCodex().catch(()=>null);detail.querySelector('p').textContent=codexLaunchLabel(result);}return;}
  switch(target.dataset.action){
    case 'goOverview':openPage('overview');break;
    case 'lockPin':state.pinLocked=!state.pinLocked;render();break;
    case 'unpin':state.mode='quick';state.pinLocked=false;render();if(independentPanel)await window.aumDesktop.panelPin(false);break;
    case 'previewCodexSidebar':await openDesktopRail();break;
    case 'applyCodexSidebar':{
      target.disabled=true;
      try{await sendSidebarFields(Object.fromEntries(FIELD_CATALOG.codex.map(k=>[k,prefs.fields.codex.host.includes(k)])));}finally{target.disabled=false;}
      break;
    }
    case 'checkCodexSidebar':{
      target.disabled=true;
      await refreshSidebarReport();break;
    }
    case 'chooseSidebarSettings':{
      try{
        const result=await window.aumDesktop.chooseSidebarSettings();
        if(result==='selected')await refreshSidebarReport();
        else if(result!=='cancelled')toast(ui('请选择采集目录中的 display.json','Select display.json from the collector folder','請選擇採集目錄中的 display.json'));
      }catch{toast(t('saveFailed'));}
      break;
    }
    case 'inspectTool':
      if(nativeFeed&&state.provider==='codex'){await openDesktopRail();break;}
      openDialog(nativeFeed?surfaceTitle()+' · '+ui('显示预览','Display preview','顯示預覽'):surfaceTitle(),`<div class="tool-inspection">${state.provider==='codex'?codexHost():claudeHost()}</div>`);
      $('#workflowDialog').dataset.kind='tool';break;
    case 'copyFields':copyDialog();break;
    case 'undoCopy':undoCopy();break;
    case 'resetSample':openDialog(t('resetSample'),`<p>${t('resetSampleNote')}</p>`,button('closeDialog','cancel',null,'neutral')+button('confirmResetSample','resetSample','rotate-ccw'));break;
    case 'confirmResetSample':{
      try{localStorage.removeItem(key);}catch{closeDialog();toast(t('saveFailed'));break;}
      const url=new URL(location.href);url.searchParams.delete('scenario');url.searchParams.delete('after');state.dirty={codex:false,claude:false};
      try{sessionStorage.removeItem('aum-setup-result');}catch{}
      location.href=url.href;break;
    }
    case 'confirmCopyFields':finishCopy();break;
    case 'dateSetup':openPage('plans');break;
    case 'dismissSetup':setupResult=null;sessionStorage.removeItem('aum-setup-result');render();break;
    case 'reconnect':if(liveUsage){await refreshUsage(true);render();toast(connectionLabel(state.provider));}else reconnectDialog();break;
    case 'checkClaudeStatusline':{
      const id='claude';
      if(!nativeFeed||checkingIntegration.has(id))break;
      checkingIntegration.add(id);syncIntegration(id);
      try{integrationReport[id]=await window.aumDesktop.checkClaudeStatusline()||{state:'error'};}
      catch{integrationReport[id]={state:'error'};}
      finally{await refreshUsage();checkingIntegration.delete(id);render();}
      break;
    }
    case 'locateClaudeSettings':{
      if(!await window.aumDesktop.locateIntegration('claude').catch(()=>false))
        toast(ui('无法打开位置，请检查检测结果中的路径。','Could not open the location. Check the path in the result.','無法開啟位置，請檢查結果中的路徑。'));
      break;
    }
    case 'showCodexPanel':{
      if(!nativeFeed||!prefs.platforms.codex)break;
      const visible=await window.aumDesktop.showCodexPanel().catch(()=>false);
      if(!visible)toast(ui('无法打开 Codex 速览小窗，请重试。','Could not open Codex quick view. Try again.','無法開啟 Codex 速覽小窗，請重試。'));
      break;
    }
    case 'updates':if(desktopUpdates)await checkDesktopUpdates();else updateDialog();break;
    case 'toggleNativeCodex':{
      if(!nativeFeed||!prefs.platforms.codex)break;
      prefs.directCodex=!prefs.directCodex;
      if(!persist()){prefs.directCodex=!prefs.directCodex;toast(t('saveFailed'));break;}
      if(!prefs.directCodex)localReading=null;
      await refreshFromControl(target);
      break;
    }
    case 'chooseCodexBundle':{const r=await window.aumDesktop.locateIntegration('codex');if(r===true){prefs.directCodex=true;persist();await refreshFromControl(target);}else if(r==='invalid')toast('请选择 Codex 桌面应用');break;}case 'claudeStatusline':{
      if(window.aumDesktop?.connectClaude){
        target.disabled=true;
        try{
          const result=await window.aumDesktop.connectClaude();
          const notes={
            added:['已添加采集配置。','Capture configured.','已加入採集設定。'],
            already:['已配置，无需重复接入。','Already configured.','已設定，無需重複接入。'],
            custom:['已保留现有状态行，本次没有接入。','Existing status line preserved. No changes made.','已保留現有狀態列，本次未接入。'],
            invalid:['无法安全读取 Claude 设置，未修改。','Cannot safely read Claude settings. No changes made.','無法安全讀取 Claude 設定，未修改。'],
            changed:['设置同时被修改，请稍后重试。','Settings changed concurrently. Try again.','設定同時被修改，請稍後重試。'],
            disabled:['Claude 已禁用回调，未修改设置。','Callbacks disabled. Settings unchanged.','Claude 已停用回呼，未修改設定。'],
            temporary:['请先把应用移到「应用程序」，从那里打开后再接入。','Move the app to Applications and reopen it first.','請將應用程式移至「應用程式」後重新開啟。'],
            failed:['未能写入 Claude 设置，请检查配置目录权限。','Could not write Claude settings. Check directory permissions.','未能寫入 Claude 設定，請檢查目錄權限。']
          };
          if(['added','already'].includes(result)){integrationReport.claude=await window.aumDesktop.checkClaudeStatusline();await refreshUsage();render();}
          const next=['added','already'].includes(result)&&!localClaude?.observedAt?ui('在已信任的项目中打开新的 Claude Code 会话，再检测状态行。','Open Claude Code in a trusted project, then check the status line.','在已信任的專案中開啟 Claude Code，再檢測狀態列。'):'';
          openDialog('Claude Code','<p>'+ui(...(notes[result]||notes.failed))+'</p>'+(next?'<p>'+next+'</p>':''),button('closeDialog','close','x'));
        }catch{toast(t('saveFailed'));}finally{target.disabled=false;}
        break;
      }
 
      if(!nativeFeed)break;
      try{
        const copied=await window.aumDesktop.copyClaudeStatusline();
        if(!copied){toast(t('saveFailed'));break;}
        openDialog(ui('已复制 Claude 状态行配置','Claude status line settings copied','已複製 Claude 狀態列設定'),
          '<p>'+ui('需要在终端运行 Node.js。把 statusLine 合并到 Claude Code 的用户设置。已有自定义状态行请保留，勿覆盖；接入后打开一个 Claude 会话产生读数。','Requires Node.js on PATH. Merge statusLine into Claude Code user settings, preserving any existing custom status line. Open a Claude Code session to receive readings.','需要在終端執行 Node.js。將 statusLine 合併至 Claude Code 使用者設定，請勿覆寫既有自訂狀態列。')+'</p>',
          button('closeDialog','close','x'));
      }catch{toast(t('saveFailed'));}
      break;
    }
    case 'downloadUpdate':updateDialog('downloaded');break;
    case 'installUpdate':updateDialog('complete');break;
    case 'closeDialog':case 'keepEditing':closeDialog();pendingNav=null;break;
    case 'saveContinue':{if(!savePlan())break;const run=pendingNav;pendingNav=null;closeDialog();run?.();break;}
    case 'discardChanges':{state.drafts[state.provider]={...prefs.plans[state.provider]};state.dirty[state.provider]=false;planError='';const run=pendingNav;pendingNav=null;closeDialog();run?.();break;}
    case 'backup':{if(desktopUpdates){downloadJson('AI-Usage-Monitor-settings.json',desktopBackup(prefs));break;}const {connections,...preferences}=prefs;downloadJson('AI-Usage-Monitor-demo-settings.json',{format:'aum-design-preview-v1',prefs:preferences,synthetic:true});toast(t('saved'));break;}
    case 'restore':{let input=$('#restoreFile');if(!input){input=document.createElement('input');input.type='file';input.id='restoreFile';input.accept='.json,application/json';input.hidden=true;document.body.append(input);}input.click();break;}
    case 'confirmRestore':if(pendingRestore){const before=prefs;prefs=pendingRestore;if(!persist()){prefs=before;closeDialog();break;}pendingRestore=null;state.drafts=structuredClone(prefs.plans);state.dirty={codex:false,claude:false};planError='';copyReceipt=null;closeDialog();render();toast(t('saved'));}break;
    case 'clearObservation':if(desktopUpdates)break;openDialog(t('clearObservation'),`<p>${t('clearNote')}</p><p class="page-note">${t('demoOnly')}</p>`,`${button('closeDialog','cancel',null,'neutral')}${button('confirmClear','confirm','eraser')}`);break;
    case 'confirmClear':closeDialog();toast(ui('示例观测时间已清除；额度、Token、聊天和提醒去重记录未改动。','Sample observation timestamps cleared; quotas, tokens, chats and alert deduplication are unchanged.','示例觀測時間已清除；額度、Token、聊天和提醒去重記錄未改動。'));break;
    case 'diagnostics':if(desktopUpdates){downloadJson('AI-Usage-Monitor-diagnostics.json',desktopDiagnostics(state.os,collector,hasReading('codex'),hasReading('claude')));break;}downloadJson('AI-Usage-Monitor-demo-diagnostics.json',{synthetic:true,os:state.os,sourceBaseline:state.os==='win'?'0.14.1':'0.6.0-alpha.1',status:Object.fromEntries(enabledIds(prefs).map(id=>[id,prefs.connections[id].status])),scenario:state.scenario});toast(t('exported'));break;
    case 'manage':openPage('sources');break;
    case 'quick':openDesktopRail();break;
    case 'workspace':case 'closeQuick':
      if(independentPanel){await window.aumDesktop.showWorkspace();break;}
      state.quickCodex=false;state.mode='workspace';render();break;
    case 'pin':
      state.mode=state.mode==='widget'?'quick':'widget';render();
      if(independentPanel)await window.aumDesktop.panelPin(state.mode==='widget');
      break;
    case 'quickSettings':openPage('settings');break;
    case 'theme':prefs.theme=resolvedTheme()==='dark'?'light':'dark';persist();render();break;
    case 'toggleAll':{const id=state.provider;prefs.fields[id][state.surface]=prefs.fields[id][state.surface].length===FIELD_CATALOG[id].length?[]:[...FIELD_CATALOG[id]];persist();render();break;}
    case 'savePlan':if(savePlan()){render();toast(t('planSaved'));}break;
    case 'detect':{
      if(!nativeFeed||state.provider!=='codex'){toast(t('detectNote'));break;}
      if(!prefs.platforms.codex||!prefs.directCodex){
        toast(ui('请先在「平台与连接」连接 Codex 桌面版。','Connect Codex desktop under Platforms & sources first.','請先在「平台與連線」連線 Codex 桌面版。'));break;
      }
      await refreshUsage(true);
      if(state.page!=='plans'||state.provider!=='codex')break;
      const found=localReading?.reportedPlan;
      if(found&&state.drafts.codex.plan==='Unknown'){
        state.drafts.codex.plan=found;
        state.dirty.codex=true;
      }
      render();
      toast(found?ui('已识别：','Detected: ','已辨識：')+found+ui('。具体档位和日期不会自动改写。','. Tier and dates were not changed.','。詳細級別和日期不會自動改寫。'):
        ui('Codex 未返回可识别的套餐。已保留手动记录。','Codex did not report a recognized plan. Manual entries were kept.','Codex 未傳回可辨識的方案。已保留手動記錄。'));
      break;
    }
    case 'refresh':await refreshFromControl(target);break;
    case 'exit':openDialog(desktopUpdates?ui('退出软件','Quit','退出軟體'):t('exit'),`<p>${ui('仅退出监测工具，不关闭 Codex 或 Claude Code。','Quit the monitor only; Codex and Claude Code remain open.','僅退出監測工具，不關閉 Codex 或 Claude Code。')}</p>${desktopUpdates?'':`<p class="page-note">${t('demoOnly')}</p>`}`,`${button('closeDialog','cancel',null,'neutral')}${button('confirmExit','confirm','power')}`);break;
    case 'confirmExit':closeDialog();window.aumDesktop?await window.aumDesktop.quit():toast(t('demoOnly'));break;
    case 'openTools':openLauncher();break;
    case 'closeLauncher':closeLauncher();$('#openTools')?.focus();break;
    case 'copy':try{if(window.aumDesktop){if(!await window.aumDesktop.copyClaude())throw new Error('Copy unavailable');}else await navigator.clipboard.writeText('claude');toast(t('copied'));}catch{toast(t('copyFailed'));}break;
    case 'export':{if(liveUsage){exportLocalActivity();break;}const filtered=rows.filter(r=>selectedIds().includes(r[0])&&activityReady(r[0]));const blob=new Blob(['\ufeffplatform,project,model,time,tokens_M,evidence\n'+filtered.map(r=>[...r,'synthetic'].join(',')).join('\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='AI-Usage-Monitor-demo.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);toast(t('exported'));break;}
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.dataset.copyScope){$('[data-action=confirmCopyFields]').disabled=!$('[data-copy-scope]:checked');return;}
  if(el.dataset.access){prefs.access[el.dataset.access]=el.value;persist();render();return;}
  if(el.id==='restoreFile'){const file=el.files?.[0];if(!file)return;if(file.size>65536){toast(ui('演示备份超过大小限制。','Demo backup is too large.','示範備份超過大小限制。'));return;}file.text().then(text=>{try{const data=JSON.parse(text);if(desktopUpdates){pendingRestore=restoreDesktopBackup(data,prefs);}else if(data.format!=='aum-design-preview-v1'||!data.synthetic||!data.prefs||typeof data.prefs!=='object')throw Error('format');if(!desktopUpdates)pendingRestore=createPrefs(data.prefs);pendingRestore.connections=structuredClone(prefs.connections);openDialog(t('restore'),`<p>${t('restoreNote')}</p><p>${desktopUpdates?ui('将替换当前桌面配置，不改动采集器或旧版软件。','Replace settings for this desktop profile only.','將取代目前桌面設定，不修改採集器或舊版軟體。'):ui('将覆盖此浏览器中的预览设置，不影响真实软件。','This replaces browser preview preferences only, not installed software.','將覆蓋此瀏覽器中的預覽設定，不影響真實軟體。')}</p>`,`${button('closeDialog','cancel',null,'neutral')}${button('confirmRestore','confirm','check')}`);}catch{toast(desktopUpdates?ui('备份格式不受支持，当前配置未更改。','Unsupported backup format. Current settings were not changed.','不支援此備份，現有設定未遭變更。'):ui('不是本 Demo 的备份。真实旧版迁移仍待原生验证。','Not a demo backup. Real legacy migration still needs native verification.','並非本 Demo 備份。真實舊版移轉仍待原生驗證。'));}});el.value='';return;}
  if(el.dataset.field){const fields=new Set(prefs.fields[state.provider][state.surface]);if(el.checked)fields.add(el.dataset.field);else fields.delete(el.dataset.field);prefs.fields[state.provider][state.surface]=FIELD_CATALOG[state.provider].filter(f=>fields.has(f));persist();render();return;}
  if(el.dataset.enable){const id=el.dataset.enable;if(el.checked&&prefs.connections[id].status!=='sample'){d5Show(1);draft5.enabled[id]=true;paint5();return;}prefs.platforms[id]=el.checked;persist();render();return;}
  if(el.dataset.plan){updatePlanField(el);return;}
  switch(el.id){
    case 'updateScenario':guardNavigation(()=>{state.update=el.value;render();});break;
    case 'sampleCase':guardNavigation(()=>{const url=new URL('frosted.html',location.href);for(const [k,v] of Object.entries({sample:el.value,page:state.page,os:state.os,mode:state.mode}))url.searchParams.set(k,v);location.href=url;});break;
    case 'glassTransparency':prefs.glass.transparency=Number(el.value);persist();applyMaterial();break;
    case 'glassBlur':prefs.glass.blur=Number(el.value);persist();applyMaterial();break;
    case 'demoPath':if(el.value){const href=el.value==='add'?`setup.html?intent=add&sample=codex&os=${state.os}`:`setup.html?intent=new&platforms=${el.value}&os=${state.os}`;guardNavigation(()=>location.href=href);}break;
    case 'usageSetup':guardNavigation(()=>{prefs.platforms={codex:el.value==='both'||el.value==='codex',claude:el.value==='both'||el.value==='claude'};persist();render();});break;
    case 'scenario':state.scenario=el.value;render();break;
    case 'platformFilter':state.filter=el.value;render();break;
    case 'preset':applyPreset(el.value);break;
    case 'language':prefs.language=el.value;persist();render();break;
    case 'appearance':prefs.theme=el.value;persist();render();break;
    case 'reduceTransparency':prefs.reduceTransparency=el.checked;persist();render();break;
    case 'alertEnabled':prefs.alerts.enabled=el.checked;persist();break;
    case 'threshold':prefs.alerts.threshold=Number(el.value);persist();break;
  }
});
document.addEventListener('input',e=>{if(e.target.matches('input[data-plan]')){updatePlanField(e.target);return;}if(['glassTransparency','glassBlur'].includes(e.target.id)){const field=e.target.id==='glassBlur'?'blur':'transparency';prefs.glass[field]=Number(e.target.value);$('#'+e.target.id+'Value').textContent=e.target.value+(field==='blur'?' px':'%');persist();applyMaterial();return;}if(e.target.id==='threshold'){$('#thresholdText').textContent=e.target.value+'%';prefs.alerts.threshold=Number(e.target.value);persist();}});
document.addEventListener('toggle',e=>{if(e.target.matches?.('.display-preview')&&e.target.isConnected){state.previewOpen=e.target.open;syncRoute();}},true);
addEventListener('beforeunload',e=>{if(Object.values(state.dirty).some(Boolean)){e.preventDefault();e.returnValue='';}});
document.addEventListener('pointerover',e=>{const target=e.target.closest('[data-tip]');if(target&&target!==tipTarget)showTip(target);});
document.addEventListener('pointerout',e=>{if(e.target.closest('[data-tip]')&&!e.relatedTarget?.closest('[data-tip]'))hideTip();});
document.addEventListener('focusin',e=>{if(e.target.matches('[data-tip]'))showTip(e.target);});
document.addEventListener('focusout',e=>{if(e.target.matches('[data-tip]'))hideTip();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideTip();if(!$('#workflowDialog')?.open&&state.mode!=='workspace'){state.mode='workspace';render();}}});
$('#toolLauncher').addEventListener('toggle',e=>$('#openTools')?.setAttribute('aria-expanded',String(e.newState==='open')));
function bindDrag(){
  if(document.documentElement.hasAttribute('data-desktop-app'))return;
  const panel=$('.quick-window'),handle=panel.querySelector(':scope > header');let drag;
  handle.addEventListener('pointerdown',e=>{if(state.mode!=='widget'||state.pinLocked||e.target.closest('button'))return;const r=panel.getBoundingClientRect(),s=$('.desktop-stage').getBoundingClientRect();drag={x:e.clientX,y:e.clientY,left:r.left-s.left,top:r.top-s.top};handle.setPointerCapture(e.pointerId);});
  handle.addEventListener('pointermove',e=>{if(!drag)return;state.pinPosition={left:drag.left+e.clientX-drag.x,top:drag.top+e.clientY-drag.y};restorePin();});
  const finishDrag=()=>{if(drag){drag=null;render();}};
  handle.addEventListener('pointerup',finishDrag);handle.addEventListener('pointercancel',finishDrag);
}
function restorePin(){if(document.documentElement.hasAttribute('data-desktop-app')||state.mode!=='widget'||!state.pinPosition)return;const panel=$('.quick-window'),stage=$('.desktop-stage');const left=Math.max(4,Math.min(stage.clientWidth-panel.offsetWidth-4,state.pinPosition.left)),top=Math.max(35,Math.min(stage.clientHeight-panel.offsetHeight-8,state.pinPosition.top));panel.style.left=left+'px';panel.style.top=top+'px';panel.style.right='auto';panel.style.transform='none';}
addEventListener('resize',()=>{hideTip();placeLauncher();restorePin();});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(prefs.theme==='system')render();});
matchMedia('(prefers-reduced-transparency: reduce)').addEventListener('change',applyMaterial);
addEventListener('storage',e=>{if(e.key!==key)return;try{prefs=createPrefs(JSON.parse(e.newValue));for(const id of ['codex','claude'])if(!state.dirty[id])state.drafts[id]={...prefs.plans[id]};render();}catch{}});
if(nativeFeed&&route.has('desktopRail')&&prefs.directCodex&&prefs.platforms.codex){
  const seed=document.querySelector('meta[name="rail-reading"]');
  if(seed){localReading=JSON.parse(decodeURIComponent(seed.content));codexConnection=localReading.stale?'cached':'desktop';seed.remove();}
}
if(liveUsage&&!nativeFeed)await refreshUsage();
initialRefresh=nativeFeed&&prefs.directCodex&&prefs.platforms.codex;
render();
if(nativeFeed)void refreshUsage().finally(()=>{
  initialRefresh=false;
  if(!$('dialog[open]'))render();else syncBusyButtons();
});
if(liveUsage)setInterval(async()=>{
  const visible=()=>['overview','sources','activity'].includes(state.page)||state.mode!=='workspace';
  if((document.hidden&&!route.has('desktopRail'))||$('dialog[open]')||!visible())return;
  const before=JSON.stringify([localReading,localClaude]);
  await refreshUsage();
  if(JSON.stringify([localReading,localClaude])!==before&&!$('dialog[open]')&&visible())render();
},30000);
else if(!desktopUpdates&&state.update==='checking')setTimeout(()=>{if(state.update==='checking'){state.update='available';render();}},450);


// Compiled with the workbench module to use exactly the same field formatting and read permissions.
function openDesktopRail(){return window.aumDesktop.dock('open');}
function renderRail(){
  if(renderRail.dragging)return;
  textSetup();applyMaterial();
  const html=document.documentElement;html.dataset.rail='true';html.dataset.theme=resolvedTheme();
  const ids=enabledIds(prefs),filter=localStorage.getItem('aum-dock-filter'),shown=ids.includes(filter)?[filter]:ids;
  const item=(id,k)=>{
    const n=reading(id)[k],bar=['week','short'].includes(k)&&Number.isFinite(n);
    return '<div class="rail-field"><span>'+escape(fieldLabel(id,k))+'</span><b>'+escape(value(id,k))+'</b>'+(bar?'<progress max="100" value="'+Math.min(100,Math.max(0,n))+'"></progress>':'')+'</div>';
  };
  const head='<header class="rail-head"><img src="'+appLogo+'" alt=""><strong>AI Usage Monitor</strong><button id="railGrip" title="拖动位置" aria-label="拖动位置">'+icon('grip-vertical')+'</button></header>';
  const fields=shown.map(id=>'<section class="'+id+'"><h2>'+brand(id)+names[id]+'</h2><div class="rail-fields">'+(prefs.fields[id].quick.map(k=>item(id,k)).join('')||'<p>'+t('noFields')+'</p>')+'</div></section>').join('');
  const home='<button id="railHome" title="打开工作台" aria-label="打开工作台">'+icon('panels-top-left')+'</button>';
  $('#root').innerHTML=head+'<main class="rail-data">'+fields+'</main><footer class="rail-foot"><span>'+escape(freshnessLabel(shown))+'</span><button data-action="refresh" title="刷新读数" aria-label="刷新读数">'+icon('refresh-cw')+'</button>'+home+'</footer>';
  const tool=(action,label,name,pressed)=>'<button data-rail-tool="'+action+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+pressed+'">'+icon(name)+'</button>';
  $('#railHome').insertAdjacentHTML('afterend',tool('above','总在最前','layers',html.dataset.above!=='false')+tool('lock','固定位置','pin',html.dataset.fixed==='true'));
  document.querySelectorAll('[data-rail-tool]').forEach(b=>b.onclick=()=>window.aumDesktop.dock(b.dataset.railTool));
  $('#railGrip').disabled=html.dataset.fixed==='true';
  $('#railGrip').title='拖动位置，靠近屏幕边缘时吸附';
  icons();syncBusyButtons();
  $('#railHome').onclick=()=>window.aumDesktop.dock('workspace');
  const grip=$('#railGrip');grip.onpointerdown=e=>{if(e.button!==0)return;renderRail.dragging=true;window.aumDesktop.dock('drag-start');grip.setPointerCapture(e.pointerId);};
  grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))window.aumDesktop.dock('drag-move');};
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=()=>{if(!renderRail.dragging)return;renderRail.dragging=false;window.aumDesktop.dock('drag-end');};
  if(html.dataset.open!=='false')
    requestAnimationFrame(()=>{
      const rows=[...document.querySelectorAll('.rail-data section')].map(node=>node.getBoundingClientRect().height);
      const height=$('.rail-head').offsetHeight+$('.rail-foot').offsetHeight+2+
        rows.reduce((a,b)=>a+b,0);
      return window.aumDesktop.dock('size',height);
    });
}

document.addEventListener('click',e=>{
  const link=e.target.closest('a[href*="setup.html"]');if(!link)return;
  e.preventDefault();e.stopImmediatePropagation();d5Show(2);
},true);

function d5Prefs(){
  try{const p=JSON.parse(localStorage.getItem('aum-d06-start'));if(p?.read&&['rail','workspace'].includes(p.mode))return p;}catch{}
  return {mode:'workspace',edge:'right',read:{},configured:false};
}
const d5=$('#d5wizard'),menu5=$('#d5menu'),steps5=['安装工具','平台与内容','读取与显示','确认配置'],edges5={left:'左',right:'右',top:'上',bottom:'下'};
let draft5,step5;
function d5Show(step=0){
  const p=d5Prefs();draft5={...p,os:state.os,read:{codex:true,claude:true,...p.read,...(p.configured?{codex:prefs.directCodex}:{})},enabled:{...prefs.platforms},fields:structuredClone(prefs.fields),editor:'codex',scope:'quick'};
  step5=step>1&&!Object.values(draft5.enabled).some(Boolean)?1:step;if(!d5.open)d5.showModal();paint5();
}
function paint5(){
  const d=draft5,ids=['codex','claude'].filter(id=>d.enabled[id]);
  const title=['安装 AI Usage Monitor','平台与展示内容','读取与显示','确认配置'][step5];
  const note=['只安装监视器，不安装或修改 Codex、Claude Code。','选择要显示的平台，再分别调整桌面侧栏和工作台的内容。','数据来源和打开界面是两项独立设置。','确认后进入选定的界面。'][step5];
  const radio=(name,v,label,checked)=>`<label class="d5pick"><input type="radio" name="${name}" value="${v}" ${checked?'checked':''}>${label}</label>`;
  const choices=(kind,ic,label,desc)=>`<label class="d5mode"><input type="radio" name="startMode" value="${kind}" ${d.mode===kind?'checked':''}><div>${icon(ic)}<b>${label}</b><small>${desc}</small></div></label>`;
  const platforms=ids.map(id=>names[id]).join('、');
  let content;
  if(step5===0)content=`<section><h3>安装环境</h3><div class="d5options">${d.os==='mac'?'macOS':'Windows'}</div><p>${d.os==='mac'?'使用 macOS 应用后，可从菜单栏返回工作台或退出监视器。':'使用 Windows 应用后，可从系统托盘返回工作台或退出监视器。'}</p></section><p class="d5note">选择展示内容并确认后，才会启用所选平台的本机读取。</p>`;
  if(step5===1)content=`<section class="d6-platforms"><h3>展示平台</h3>${['codex','claude'].map(id=>`<label class="d5provider">${brand(id)}<b>${names[id]}</b><input type="checkbox" data-d5-platform="${id}" ${d.enabled[id]?'checked':''}></label>`).join('')}</section>`;
  if(step5===1&&ids.length){if(!ids.includes(d.editor))d.editor=ids[0];content+=fields6(d,ids);}
  if(step5===2)content=`<section><h3>数据读取</h3>${ids.map(id=>`<label class="d5provider">${brand(id)}<div><b>${names[id]}</b><small>${id==='codex'?'本机用量与额度（只读）':'使用已有状态行回报，不覆盖 Claude 设置'}</small></div><input type="checkbox" aria-label="允许读取 ${names[id]}" data-d5-read="${id}" ${d.read[id]?'checked':''}></label>`).join('')}<p>可以暂不授权；未收到有效读数时显示「—」。</p></section><section><h3>默认打开界面</h3><div class="d5modes">${choices('workspace','panels-top-left','工作台','查看趋势、套餐与设置')}${choices('rail','panel-right','桌面侧栏','贴边收起，悬停看读数')}</div>${d.mode==='rail'?`<div class="d5position"><span>初始停靠</span><div class="d5options">${Object.entries(edges5).map(([v,l])=>radio('dockEdge',v,l,d.edge===v)).join('')}</div></div>`:''}</section>`;
  if(step5===3)content=`<section class="d5summary">${[['展示平台',platforms],...ids.map(id=>[names[id]+' 显示项','桌面侧栏 '+d.fields[id].quick.length+' 项 · 工作台 '+d.fields[id].workspace.length+' 项']),['允许读取',ids.filter(id=>d.read[id]).map(id=>names[id]).join('、')||'暂不读取'],['默认界面',d.mode==='rail'?'桌面侧栏 · 靠'+edges5[d.edge]:'工作台']].map(([k,v])=>`<p><span>${k}</span><strong>${v}</strong></p>`).join('')}</section><p class="d5note">关闭工作台不会停止监测。要完全退出，请从${d.os==='win'?' Windows 系统托盘':' macOS 菜单栏'}选择「退出 AI Usage Monitor」。</p>`;
  d5.innerHTML=`<div class="d5body"><aside><div class="d5brand"><img src="${appLogo}" alt=""><b>AI Usage Monitor</b></div><ol>${steps5.map((s,i)=>`<li ${i===step5?'aria-current="step"':''}><span>${i<step5?'✓':i+1}</span>${s}</li>`).join('')}</ol></aside><div class="d5main"><h2 id="d5title" tabindex="-1">${title}</h2><p>${note}</p>${content}</div></div><footer><small>${DEMO_VERSION} · 设置向导</small><button data-d5-close>关闭</button>${step5?'<button data-d5-prev>上一步</button>':''}<button class="d5primary" data-d5-next ${!ids.length&&step5===1?'disabled':''}>${step5===3?(d.mode==='rail'?'进入桌面侧栏':'进入工作台'):'继续'}</button></footer>`;
  window.lucide?.createIcons();d5.querySelector('.d5main').scrollTop=0;
}
d5.addEventListener('change',e=>{
  const el=e.target,d=draft5;if(el.hasAttribute('data-d6-field')){const box=d.fields[d.editor],f=el.dataset.d6Field;box[d.scope]=FIELD_CATALOG[d.editor].filter(k=>k===f?el.checked:box[d.scope].includes(k));updateCount6();return;}
  if(el.name==='system')d.os=el.value;else if(el.name==='startMode')d.mode=el.value;else if(el.name==='dockEdge')d.edge=el.value;
  else if(el.dataset.d5Platform)d.enabled[el.dataset.d5Platform]=el.checked;else if(el.dataset.d5Read)d.read[el.dataset.d5Read]=el.checked;
  const scroll=d5.querySelector('.d5main').scrollTop;paint5();d5.querySelector('.d5main').scrollTop=scroll;const next=el.name?d5.querySelector('[name="'+el.name+'"][value="'+el.value+'"]'):d5.querySelector(el.dataset.d5Platform?'[data-d5-platform="'+el.dataset.d5Platform+'"]':'[data-d5-read="'+el.dataset.d5Read+'"]');next?.focus();
});
d5.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;if(d6Choice(b))return;
  if(b.hasAttribute('data-d5-close'))d5.close();
  else if(b.hasAttribute('data-d5-prev')){step5--;paint5();$('#d5title').focus();}
  else if(b.hasAttribute('data-d5-next')&&step5<3){step5++;paint5();$('#d5title').focus();}
  else if(b.hasAttribute('data-d5-next')){
    const d=draft5,read={...d.read};for(const id of Object.keys(d.enabled))if(d.enabled[id])read[id]=!!read[id];
    try{localStorage.setItem('aum-d06-start',JSON.stringify({mode:d.mode,edge:d.edge,read,configured:true}));}catch{toast(t('saveFailed'));return;}
    prefs.directCodex=!!(d.enabled.codex&&d.read.codex);prefs.fields=structuredClone(d.fields);prefs.platforms={...d.enabled};state.os=d.os;state.filter='all';state.page='overview';persist();d5.close();render();void refreshUsage(true).finally(render);if(d.mode==='rail')window.aumDesktop.dock('start',d.edge);
  }
});
document.addEventListener('click',e=>{
  if(e.target.closest('[data-d5-guide]'))d5Show();
  const b=e.target.closest('[data-d5-menu]');
  if(b){const r=b.getBoundingClientRect();menu5.style.left=Math.max(4,Math.min(innerWidth-148,r.right-140))+'px';menu5.style.top=Math.min(innerHeight-52,r.bottom+4)+'px';menu5.showPopover();menu5.querySelector('button').focus();}
  if(e.target.closest('[data-demo-open]')){menu5.hidePopover();window.aumDesktop.openCodex().then(r=>toast(r?.state==='requested'?'已请求打开 Codex':'未能打开 Codex'));}
});
if(!route.has('desktopRail')&&route.has('boot')){if(!d5Prefs().configured)d5Show();else if(d5Prefs().mode==='rail')window.aumDesktop.dock('start');}


function fields6(d,ids){
 const id=d.editor,scope=d.scope,selected=d.fields[id][scope];
 const groups=[['额度与周期',['short','week','reset','resetCredits','credits']],['套餐与日期',['plan','renewal']],['Token 与会话',FIELD_CATALOG[id].filter(f=>!['short','week','reset','resetCredits','credits','plan','renewal'].includes(f))]];
 const tab=(key,v,label,active)=>`<button type="button" data-d6-${key}="${v}" aria-pressed="${v===active}">${label}</button>`;
 return `<section class="d6-editor"><div class="d6-row"><h3>展示内容</h3><div class="d6-tabs" aria-label="展示位置">${tab('scope','quick','桌面侧栏',scope)}${tab('scope','workspace','工作台',scope)}</div></div>
 <div class="d6-row"><div class="d6-tabs" aria-label="配置平台">${ids.map(v=>tab('editor',v,names[v],id)).join('')}</div><div class="d6-count"><output id="d6count">${selected.length} / ${FIELD_CATALOG[id].length}</output><button type="button" data-d6-all>${selected.length===FIELD_CATALOG[id].length?'全不选':'全选'}</button></div></div>
 <div class="d6-fields">${groups.map(([title,keys])=>`<fieldset><legend>${title}</legend>${keys.filter(f=>FIELD_CATALOG[id].includes(f)).map(f=>`<label><input type="checkbox" data-d6-field="${f}" ${selected.includes(f)?'checked':''}>${escape(fieldLabel(id,f))}</label>`).join('')}</fieldset>`).join('')}</div></section>`;
}
function updateCount6(){
 const d=draft5,n=d.fields[d.editor][d.scope].length,max=FIELD_CATALOG[d.editor].length;
 $('#d6count').textContent=n+' / '+max;d5.querySelector('[data-d6-all]').textContent=n===max?'全不选':'全选';
}
function d6Choice(b){
 const d=draft5;
 if(b.hasAttribute('data-d6-all')){
   const list=FIELD_CATALOG[d.editor],on=d.fields[d.editor][d.scope].length!==list.length;
   d.fields[d.editor][d.scope]=on?[...list]:[];d5.querySelectorAll('[data-d6-field]').forEach(el=>el.checked=on);updateCount6();return true;
 }
 if(!b.dataset.d6Scope&&!b.dataset.d6Editor)return false;
 if(b.dataset.d6Scope)d.scope=b.dataset.d6Scope;else d.editor=b.dataset.d6Editor;
 const pos=d5.querySelector('.d5main').scrollTop;const sel=b.dataset.d6Scope?'[data-d6-scope="'+d.scope+'"]':'[data-d6-editor="'+d.editor+'"]';
 paint5();d5.querySelector('.d5main').scrollTop=pos;d5.querySelector(sel)?.focus({preventScroll:true});return true;
}

if(route.has('desktopRail')){window.aumDesktop.onDock(({edge,expanded,locked,above})=>{const h=document.documentElement;const update=expanded&&(h.dataset.open!=='true'||h.dataset.edge!==edge||h.dataset.fixed!==String(locked)||h.dataset.above!==String(above));h.dataset.fixed=String(locked);h.dataset.above=String(above);h.dataset.edge=edge;h.dataset.open=String(expanded);if(update)render();});addEventListener('storage',e=>{if(e.key==='aum-dock-filter'||e.key==='aum-d06-start')render();});}

if(!route.has('desktopRail')&&nativeFeed)window.aumDesktop.onDock(async e=>{if(e.workspaceReturned){await refreshUsage();render();}});

// Shared renderer integration, appended by stage-desktop.cjs.
let embeddedReport={state:'disabled',enabled:false},embeddedBusy=false;
function embeddedLabel(){return ({disabled:'未启用',connected:'已连接',hidden:'已连接 · 当前布局收起','connection-required':'未能核验内嵌连接，请检查所选应用与监听进程','waiting-for-window':'等待 Codex 窗口','connection-error':'连接失败，请重新检测','preference-error':'内嵌偏好无法读取或保存，已停止自动接入','port-conflict':'9229 已被占用，但归属未通过核验；未改动 Codex','launch-failed':'启动失败，详情已记录到本机日志','launch-timeout':'启动后未连通，请重试；详情已记入日志','exit-timeout':'Codex 尚未退出，未启动第二个实例','instance-changed':'Codex 实例发生变化，请重新启用',unavailable:'当前环境不支持接入'})[embeddedReport.state]||'尚未检测';}
function integratedConnections(){
 const id=state.provider,c=id==='codex',active=prefs.platforms[id];
 const status=!active?t('disabled'):c?connectionLabel(id):localClaude?.observedAt?'已连接':integrationResult('claude');
 const row=scope=>`<div class="connection-location"><div>${icon(scope==='workspace'?'panels-top-left':'panel-right')}<strong>${t(scope==='workspace'?'workspaceScope':'quickScope')}</strong></div><span>${prefs.fields[id][scope].length} / ${FIELD_CATALOG[id].length}</span><button class="icon-button" data-configure-provider="${id}" data-scope="${scope}" aria-label="${names[id]} ${t('configure')} ${scope}" title="${t('configure')}">${icon('sliders-horizontal')}</button></div>`;
 return `<div class="provider-tabs connection-tabs" role="tablist" aria-label="平台">${['codex','claude'].map(p=>`<button role="tab" aria-selected="${id===p}" data-connection-platform="${p}">${brand(p)}${names[p]}</button>`).join('')}</div><section class="integrated-connection"><header><h2>${names[id]}</h2><output aria-live="polite">${escape(status)}</output><div class="monitor-control"><span>${t('enable')}</span>${check('enable-'+id,active,names[id]+' '+t('enable'),`data-enable="${id}"`)}</div></header>
 <div class="connection-columns"><section><h3>数据接入</h3><strong>${c?'Codex 本机账户':'Claude Code 官方状态行'}</strong><p>${c?'只读采集额度与 Token；与内嵌侧栏共用读取结果。':'配置就绪后仍需收到真实回调，才显示已连接。'}</p><div class="platform-actions">${active?(c?button('toggleNativeCodex',prefs.directCodex?'暂停读取':'连接读取','plug'):button('claudeStatusline','接入 Claude Code','plug')):''}${c&&active?button('refresh','检测读数','activity'):''}${c&&state.os==='mac'?button('chooseCodexBundle','选择 Codex 应用','folder-open'):''}</div>${!c?sidebarCheck(id):''}<dl class="source-detail">${accessChoice(id)}</dl></section>
 <section><h3>显示位置</h3>${row('workspace')}${row('quick')}${c?`<div class="connection-location"><div>${icon('panel-left')}<strong>Codex 内嵌侧栏</strong></div><button data-embedded-toggle ${embeddedBusy||!active?'disabled':''}>${icon(embeddedReport.enabled?'unplug':'plug')}${embeddedBusy?'处理中…':embeddedReport.enabled?'关闭':'启用'}</button></div><output class="embedded-status" role="status">${embeddedBusy?'正在检查 Codex 与本机连接…':escape(embeddedLabel())}</output><p>使用日用配置。需要重启时先确认，随后自动接回侧栏。</p><div class="platform-actions"><button data-embedded-check>${icon('activity')}检测内嵌连接</button><button class="text-button" data-configure-provider="codex" data-scope="host">${icon('sliders-horizontal')}${t('configure')}</button></div>`:'<div class="connection-location"><div><strong>Claude Code 工具内显示</strong></div><span>待适配</span></div><p>状态行当前仅回传读数。已有自定义命令保留，不自动替换。</p>'}</section></div></section>`;
}
pages.sources=integratedConnections;
document.addEventListener('keydown',event=>{
 if(!event.target.matches('[data-connection-platform]')||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();state.provider=event.key==='Home'?'codex':event.key==='End'?'claude':state.provider==='codex'?'claude':'codex';render();
 document.querySelector(`[data-connection-platform="${state.provider}"]`)?.focus();
});
document.addEventListener('click',async event=>{
 const fields=event.target.closest('[data-configure-provider="codex"][data-scope="host"]');
 if(fields){event.stopImmediatePropagation();openDialog('Codex 内嵌侧栏',`<div class="field-options">${FIELD_CATALOG.codex.map(f=>`<label class="field-choice"><input type="checkbox" data-embedded-field="${f}" ${prefs.fields.codex.host.includes(f)?'checked':''}><span>${fieldLabel('codex',f)}</span></label>`).join('')}</div>`);return;}
 const tab=event.target.closest('[data-connection-platform]');
 if(tab){event.stopImmediatePropagation();state.provider=tab.dataset.connectionPlatform;render();return;}
 const toggle=event.target.closest('[data-embedded-toggle]'),check=event.target.closest('[data-embedded-check]');
 if(!toggle&&!check)return;event.stopImmediatePropagation();
 if(embeddedBusy||!window.aumDesktop?.embeddedSidebar)return;
 embeddedBusy=true;render();
 try{embeddedReport=await window.aumDesktop.embeddedSidebar(toggle?!embeddedReport.enabled:undefined)||{state:'connection-error',enabled:false};}
 catch{embeddedReport={state:'connection-error',enabled:false};}
 finally{embeddedBusy=false;render();}
},true);
document.addEventListener('change',event=>{
 const el=event.target;if(!el.dataset.embeddedField)return;
 const selected=new Set(prefs.fields.codex.host);
 if(el.checked)selected.add(el.dataset.embeddedField);else selected.delete(el.dataset.embeddedField);
 prefs.fields.codex.host=FIELD_CATALOG.codex.filter(f=>selected.has(f));persist();
},true);
if(nativeFeed&&window.aumDesktop?.embeddedSidebar){
 const update=async()=>{if(embeddedBusy)return;try{embeddedReport=await window.aumDesktop.embeddedSidebar();if(state.page==='sources')render();}catch{}};
 void update();setInterval(()=>{if(state.page==='sources'&&!document.hidden&&!$('dialog[open]'))void update();},15000);
}
render();
