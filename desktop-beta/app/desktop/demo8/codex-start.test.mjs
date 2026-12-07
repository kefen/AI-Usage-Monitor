import test from 'node:test';
import assert from 'node:assert/strict';
import {createCodexStarter} from './codex-start.mjs';
function fixture(overrides={}){
 const calls=[];let running=true,ready=false;
 const starter=createCodexStarter({verify:async()=>ready,available:async()=>true,
 inspect:async()=>({executable:'/Codex',processes:running?[{pid:12,startedAt:'a'}]:[]}),
 confirm:async()=>{calls.push('confirm');return true;},stop:async()=>{calls.push('stop');running=false;},
 launch:async()=>{calls.push('launch');ready=true;},delay:async()=>{},log:async()=>{},...overrides});
 return {starter,calls};
}
test('verified listener attaches without restart or confirmation',async()=>{const {starter,calls}=fixture({verify:async()=>true});assert.equal((await starter.ensure()).state,'ready');assert.deepEqual(calls,[]);});
test('one confirmation then stop launch and verify; concurrent enables join',async()=>{const {starter,calls}=fixture();const results=await Promise.all([starter.ensure(),starter.ensure()]);assert.equal(results[0].state,'ready');assert.deepEqual(calls,['confirm','stop','launch']);});
test('declining leaves daily Codex untouched',async()=>{const {starter,calls}=fixture({confirm:async()=>false});assert.equal((await starter.ensure()).state,'cancelled');assert.deepEqual(calls,[]);});
test('foreign port fails closed before confirmation',async()=>{const {starter,calls}=fixture({available:async()=>false});assert.equal((await starter.ensure()).state,'port-conflict');assert.deepEqual(calls,[]);});
test('stopped application starts without a confirmation',async()=>{const {starter,calls}=fixture({inspect:async()=>({executable:'/Codex',processes:[]})});assert.equal((await starter.ensure()).state,'ready');assert.deepEqual(calls,['launch']);});
test('stop failure never starts a second instance',async()=>{const {starter,calls}=fixture({stop:async()=>{throw Error('identity changed')}});assert.equal((await starter.ensure()).state,'launch-failed');assert.deepEqual(calls,['confirm']);});
test('startup timeout is not connected',async()=>{const {starter}=fixture({verify:async()=>false,attempts:2});assert.equal((await starter.ensure()).state,'launch-timeout');});
test('an application that will not exit cannot be relaunched',async()=>{const {starter,calls}=fixture({stop:async()=>{},attempts:2});assert.equal((await starter.ensure()).state,'exit-timeout');assert.deepEqual(calls,['confirm']);});
test('a new instance appearing before launch is not duplicated',async()=>{let count=0;const {starter,calls}=fixture({inspect:async()=>({executable:'/Codex',processes:++count===1?[]:[{pid:99}]})});assert.equal((await starter.ensure()).state,'instance-changed');assert.deepEqual(calls,[]);});
test('failed native operation is logged with its phase',async()=>{const events=[];const {starter}=fixture({inspect:async()=>{throw Object.assign(Error('denied'),{code:'EACCES'})},log:async e=>events.push(e)});assert.equal((await starter.ensure()).state,'launch-failed');assert.ok(events.some(e=>e.phase==='inspect'&&e.code==='EACCES'));});

test('persists each restart boundary before native operations',async()=>{
 const events=[];const {starter}=fixture({log:async e=>events.push(e)});
 assert.equal((await starter.ensure()).state,'ready');
 for(const [phase,state] of [['inspect','begin'],['confirm','requested'],['confirm','accepted'],['stop','confirmed'],['launch','requested'],['launch','started'],['verify','ready']])
  assert.ok(events.some(e=>e.phase===phase&&e.state===state),phase+':'+state);
 assert.ok(events.every(e=>typeof e.elapsedMs==='number'));
});
