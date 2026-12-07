import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {inspectCodexSidebar,inspectClaudeStatusline} from './usage.mjs';

const now=Date.UTC(2026,10,24,12);
test('sidebar status comes from a fresh collector report, never a quota snapshot',async()=>{
  const root=await mkdtemp(join(tmpdir(),'aum-sidebar-test-'));
  const explicit=join(root,'selected'), legacy=join(root,'legacy');
  try{
    await Promise.all([mkdir(explicit),mkdir(legacy)]);
    const write=(dir,stage,age=0,extras={})=>writeFile(join(dir,'status.json'),JSON.stringify(
      {stage,updatedAt:new Date(now-age).toISOString(),...extras}));
    await writeFile(join(explicit,'browser-state.json'),'{"quota":81}');
    assert.equal((await inspectCodexSidebar(explicit,legacy,now)).state,'no-report');
    await write(legacy,'mounted',2000,{mountedCount:1});
    assert.equal((await inspectCodexSidebar(explicit,legacy,now)).state,'attached');
    await write(explicit,'sidebar-missing',1000,{sidebarReason:'official-controls-priority'});
    assert.deepEqual(await inspectCodexSidebar(explicit,legacy,now),
      {state:'sidebar-missing',reason:'official-controls-priority',updatedAt:now-1000});
    await write(explicit,'mounted',100000,{mountedCount:1});
    assert.equal((await inspectCodexSidebar(explicit,legacy,now)).state,'attached');
    await write(legacy,'mounted',110000,{mountedCount:1});
    assert.equal((await inspectCodexSidebar(explicit,legacy,now)).state,'stale');
    await write(explicit,'mounted',1000,{mountedCount:0});
    assert.equal((await inspectCodexSidebar(explicit,legacy,now)).state,'unverified');
    await write(explicit,'mounted-quota-unavailable',1000,{mountedCount:1});
    assert.equal((await inspectCodexSidebar(explicit,legacy,now)).state,'quota-unavailable');
  }finally{await rm(root,{recursive:true,force:true});}
});

test('Claude distinguishes missing config, a custom command, an old install, and an observed callback',async()=>{
  const root=await mkdtemp(join(tmpdir(),'aum-claude-check-'));
  const settings=join(root,'settings.json');
  const command="node '/new/claude-statusline.mjs' capture-desktop '/profile'";
  const inspect=()=>inspectClaudeStatusline(settings,command,[root]);
  const configure=enabled=>writeFile(settings,JSON.stringify(enabled));
  try{
    assert.equal((await inspect()).state,'not-configured');
    await configure({statusLine:{type:'command',command:'MY_PRIVATE_CUSTOM_COMMAND'}});
    assert.deepEqual(await inspect(),{state:'custom-command',updatedAt:null});
    await configure({statusLine:{type:'command',command:command.replace('/new/','/old/')}});
    assert.equal((await inspect()).state,'old-path');
    await configure({statusLine:{type:'command',command}});
    assert.equal((await inspect()).state,'waiting');
    const receivedAt=Date.now()-1000;
    const observe=ms=>writeFile(join(root,'claude-observation.json'),JSON.stringify({
      version:1,source:'statusline-experimental',receivedAt:ms
    }));
    await observe(receivedAt-3600000);
    assert.equal((await inspect()).state,'stale');
    await observe(receivedAt);
    assert.deepEqual(await inspect(),{state:'received',updatedAt:receivedAt});
    await writeFile(settings,'{');
    assert.equal((await inspect()).state,'settings-unreadable');
  }finally{await rm(root,{recursive:true,force:true});}
});
