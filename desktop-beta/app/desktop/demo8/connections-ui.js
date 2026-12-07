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
