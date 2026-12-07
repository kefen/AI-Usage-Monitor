import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localCodexReader,desktopCodexExecutable} from './local-codex.mjs';
import {readSnapshot} from '../../src/rpc.mjs';

test('finds the Windows Store bundle without relying on PATH',async()=>{
  const root='C:\\Program Files\\WindowsApps\\OpenAI.Codex_1.2.3_x64__2p2nqsd0c76g0';
  const executable=root+'\\app\\resources\\codex.exe';
  assert.equal(await desktopCodexExecutable({platform:'win32',windowsPackage:async()=>root,
    isExecutable:async file=>file===executable}),executable);
});

test('finds Codex.app in the user Applications directory',async()=>{
  const executable='/Users/test/Applications/Codex.app/Contents/Resources/codex';
  assert.equal(await desktopCodexExecutable({platform:'darwin',home:'/Users/test',
    isExecutable:async file=>file===executable}),executable);
});

test('finds relocated macOS app via registration or explicit selection',async()=>{
  const app='/Volumes/Tools/Codex.app',cli=app+'/Contents/Resources/bin/codex';
  for(const opts of [{bundle:app},{bundles:async()=>[app]}]){
    assert.equal(await desktopCodexExecutable({platform:'darwin',...opts,isExecutable:async f=>f===cli}),cli);
  }
});

test('maps native Codex data and coalesces concurrent refreshes',async()=>{
  let calls=0;
  const now=Date.UTC(2026,10,23,12);
  const read=localCodexReader({clock:()=>now,load:async()=>{
    calls++;
    return {limits:{rateLimits:{limitId:'codex',planType:'pro',primary:{usedPercent:32,windowDurationMins:300,resetsAt:now/1000+3600},secondary:{usedPercent:61,windowDurationMins:10080,resetsAt:now/1000+86000}}},usage:{dailyUsageBuckets:[{startDate:'2026-11-23',tokens:12000000},{startDate:'2026-10-31',tokens:0}]}};
  }});
  const [a,b]=await Promise.all([read(),read()]);
  assert.equal(calls,1);
  assert.equal(a,b);
  assert.equal(a.short,68);
  assert.equal(a.week,39);
  assert.equal(a.metrics.today,12);
  assert.equal(a.reportedPlan,'Pro');
  assert.equal(a.history['2026-10-31'],0);
  assert.equal(a.history['2026-11-01'],undefined);
  assert.equal(read.sidebarPeek().usage.fetchedAt,now);
  assert.equal(read.sidebarPeek().fetchedAt,now);
});

test('embedded snapshot expires with the shared cache and keeps its original timestamp on failure',async()=>{
 let now=Date.UTC(2026,10,23,12),fail=false;
 const read=localCodexReader({clock:()=>now,load:async()=>{if(fail)throw Error('timeout');return {limits:{rateLimits:{primary:{usedPercent:32,windowDurationMins:300}}}};}});
 await read();const stamp=read.sidebarPeek().fetchedAt;fail=true;now+=1000;await read(true);
 assert.equal(read.sidebarPeek().fetchedAt,stamp);assert.ok(read.sidebarPeek().error);
 now+=300000;assert.equal(read.sidebarPeek(),null);
});

test('does not interpret a missing CLI as zero or a connection',async()=>{
  const read=localCodexReader({load:async()=>{throw Error('unavailable');}});
  assert.equal(await read(),null);
});

test('empty response and failed read cannot erase a recent quota across windows',async()=>{
  let now=Date.now(),input;
  const good=used=>({limits:{rateLimits:{limitId:'codex',secondary:{usedPercent:used,windowDurationMins:10080,resetsAt:Math.floor(now/1000)+86400}}}});
  const read=localCodexReader({clock:()=>now,load:async()=>{if(input instanceof Error)throw input;return input;}});
  input=good(35);assert.equal((await read(true)).week,65);
  now+=1000;input={limitsError:'unavailable',usageError:'unavailable'};
  assert.equal((await read(true))?.week,65);
  assert.equal((await read()).stale,true);
  input=new Error('unavailable');assert.equal((await read(true)).week,65);
  assert.equal(read.state(),'cached');
  now+=300001;assert.equal(await read(),null);
  input=good(37);assert.equal((await read(true)).week,63);assert.equal(read.state(),'desktop');
});

test('uses the child-process RPC protocol for a quota-only account',async()=>{
  const mock=`require('readline').createInterface({input:process.stdin}).on('line',line=>{
    const message=JSON.parse(line);
    if(message.method==='initialize')console.log(JSON.stringify({id:message.id,result:{}}));
    if(message.method==='account/rateLimits/read')console.log(JSON.stringify({id:message.id,result:{
      rateLimits:{limitId:'codex',secondary:{usedPercent:75,windowDurationMins:10080,resetsAt:Math.floor(Date.now()/1000)+86400}}
    }}));
    if(message.method==='account/usage/read')console.log(JSON.stringify({id:message.id,error:{code:-32601}}));
  })`;
  const read=localCodexReader({load:stages=>readSnapshot({command:process.execPath,args:['-e',mock],timeoutMs:3000,stages})});
  const trace={},data=await read(true,trace);
  assert.equal(trace.quota.status,'data');
  assert.equal(trace.token.status,'rpc-error');
  assert.equal(trace.token.code,-32601);
  assert.equal(data.week,25);
  assert.equal(data.metrics.today,null);
});

test('quota timeout does not skip token lookup; zero lifetime is real data',async()=>{
  const mock=`require('readline').createInterface({input:process.stdin}).on('line',line=>{
    const {id}=JSON.parse(line);if(id===1||id===3)console.log(JSON.stringify({id,result:{summary:{lifetimeTokens:0}}}));
  })`;
  const read=localCodexReader({load:stages=>readSnapshot({command:process.execPath,args:['-e',mock],timeoutMs:800,stages})});
  const trace={};await read(true,trace);
  assert.equal(trace.quota.status,'timeout');assert.equal(trace.token.status,'data');
});

test('null responses are empty, not errors',async()=>{
  const read=localCodexReader({load:async stages=>{
    stages.quota=stages.token={status:'response',ms:1};
    stages.token={...stages.token};return {limits:null,usage:null};
  }});
  const trace={};assert.equal(await read(true,trace),null);
  assert.equal(trace.quota.status,'empty');assert.equal(trace.token.status,'empty');
});

test('rail handoff serves the last successful quota without waiting for a pending refresh',async()=>{
  let now=Date.now(),next;
  const result=used=>({limits:{rateLimits:{secondary:{usedPercent:used,windowDurationMins:10080}}}});
  const read=localCodexReader({clock:()=>now,load:()=>next});
  assert.equal(read.peek(),null);
  next=result(36);await read(true);
  let finish;next=new Promise(resolve=>{finish=resolve;});
  const pending=read(true);
  assert.equal(read.peek().week,64);
  finish(result(37));await pending;
  assert.equal(read.peek().week,63);
  now+=300000;assert.equal(read.peek(),null);
});
