import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmbeddedSidebar} from './embedded-sidebar.mjs';
test('only a verified local Codex is painted; disable removes owned sidebar',async()=>{
 const calls=[];const service=createEmbeddedSidebar({verify:async()=>true,targets:async()=>[{id:'main'}],paint:async(t,s)=>{calls.push(s);return {mounted:true,layout:{mode:'full'}};},remove:async()=>calls.push('removed'),read:async()=>({fetchedAt:123,buckets:[],usage:{lifetime:7}})});
 assert.equal((await service.enable()).state,'connected');
 assert.equal(calls[0].usage.lifetime,7);
 assert.equal((await service.disable()).state,'disabled');assert.equal(calls.at(-1),'removed');
});
test('unverified port never paints or fabricates success',async()=>{
 let painted=false;const s=createEmbeddedSidebar({verify:async()=>false,paint:async()=>painted=true});
 assert.equal((await s.enable()).state,'connection-required');assert.equal(painted,false);await s.disable();
});
test('disabled during pending read cannot remount',async()=>{
 let release,painted=false;const s=createEmbeddedSidebar({verify:async()=>true,targets:async()=>[{}],read:()=>new Promise(r=>release=r),paint:async()=>painted=true,remove:async()=>{}});
 const pending=s.enable();while(!release)await new Promise(r=>setImmediate(r));
 const stop=s.disable();release({buckets:[]});await pending;await stop;assert.equal(painted,false);
});
