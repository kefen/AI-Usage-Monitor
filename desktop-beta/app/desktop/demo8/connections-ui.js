// Shared renderer integration, appended by stage-desktop.cjs.
function integratedConnections(){
 const id=state.provider,c=id==='codex',active=prefs.platforms[id];
 const status=!active?t('disabled'):c?connectionLabel(id):localClaude?.observedAt?'已连接':integrationResult('claude');
 const row=scope=>`<div class="connection-location"><div>${icon(scope==='workspace'?'panels-top-left':'panel-right')}<strong>${t(scope==='workspace'?'workspaceScope':'quickScope')}</strong></div><span>${prefs.fields[id][scope].length} / ${FIELD_CATALOG[id].length}</span><button class="icon-button" data-configure-provider="${id}" data-scope="${scope}" aria-label="${names[id]} ${t('configure')} ${scope}" title="${t('configure')}">${icon('sliders-horizontal')}</button></div>`;
 return `<div class="provider-tabs connection-tabs" role="tablist" aria-label="平台">${['codex','claude'].map(p=>`<button role="tab" aria-selected="${id===p}" data-connection-platform="${p}">${brand(p)}${names[p]}</button>`).join('')}</div><section class="integrated-connection"><header><h2>${names[id]}</h2><output aria-live="polite">${escape(status)}</output><div class="monitor-control"><span>${t('enable')}</span>${check('enable-'+id,active,names[id]+' '+t('enable'),`data-enable="${id}"`)}</div></header>
 <div class="connection-columns"><section><h3>数据接入</h3><strong>${c?'Codex 本机账户':'Claude Code 官方状态行'}</strong><p>${c?'只读采集额度与 Token，工作台与桌面侧栏共用读数。':'保留已有自定义状态行，收到真实回调后才显示已连接。'}</p><div class="platform-actions">${active?(c?button('toggleNativeCodex',prefs.directCodex?'暂停读取':'连接读取','plug'):button('claudeStatusline','接入 Claude Code','plug')):''}${c&&active?button('refresh','检测读数','activity'):''}${c&&state.os==='mac'?button('chooseCodexBundle','选择 Codex 应用','folder-open'):''}</div>${!c?sidebarCheck(id):''}<dl class="source-detail">${accessChoice(id)}</dl></section>
 <section><h3>显示位置</h3>${row('workspace')}${row('quick')}</section></div></section>`;
}
pages.sources=integratedConnections;
document.addEventListener('keydown',event=>{
 if(!event.target.matches('[data-connection-platform]')||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();state.provider=event.key==='Home'?'codex':event.key==='End'?'claude':state.provider==='codex'?'claude':'codex';render();
 document.querySelector(`[data-connection-platform="${state.provider}"]`)?.focus();
});
document.addEventListener('click',event=>{
 const tab=event.target.closest('[data-connection-platform]');
 if(tab){event.stopImmediatePropagation();state.provider=tab.dataset.connectionPlatform;render();}
},true);
render();
