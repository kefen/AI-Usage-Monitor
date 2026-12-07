import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {embeddedPreference} from './embedded-preference.mjs';
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'aum-embedded-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'embedded-sidebar.json'),calls=[];
 const create=(overrides={})=>embeddedPreference({file,ensure:async()=>{calls.push('ensure');return {state:'ready'};},enable:async()=>{calls.push('enable');return {state:'connected',enabled:true};},disable:async()=>{calls.push('disable');return {state:'disabled',enabled:false};},...overrides});
 return {file,calls,create,stored:async()=>JSON.parse(await readFile(file,'utf8'))};
}
test('first boot enables and persists intent; repeated boot does not connect twice',async t=>{
 const f=await fixture(t),s=f.create();assert.equal((await s.boot()).state,'connected');await s.boot();
 assert.deepEqual(f.calls,['ensure','enable']);assert.equal((await f.stored()).enabled,true);
});
test('manual disable persists across a new process/controller',async t=>{
 const f=await fixture(t),s=f.create();await s.boot();await s.set(false);f.calls.length=0;
 assert.equal((await f.create().boot()).enabled,false);assert.deepEqual(f.calls,[]);
});
test('legacy explicit false remains off and legacy true reconnects',async t=>{
 const f=await fixture(t);await writeFile(f.file,'{"enabled":false}');await f.create().boot();assert.equal(f.calls.length,0);
 await writeFile(f.file,'{"enabled":true}');await f.create().boot();assert.deepEqual(f.calls,['ensure','enable']);
});
test('cancelling restart opts out until manually re-enabled',async t=>{
 const f=await fixture(t),s=f.create({ensure:async()=>({state:'cancelled'})});
 assert.equal((await s.boot()).enabled,false);assert.equal((await f.stored()).enabled,false);
 f.calls.length=0;await f.create().boot();assert.deepEqual(f.calls,[]);
 await f.create().set(true);assert.equal((await f.stored()).enabled,true);
});
test('corrupt preferences never cause an automatic restart or overwrite',async t=>{
 const f=await fixture(t);for(const raw of ['broken','{}','null','{"enabled":"false"}']){
 await writeFile(f.file,raw);assert.equal((await f.create().boot()).state,'preference-error');assert.equal(await readFile(f.file,'utf8'),raw);
 }assert.deepEqual(f.calls,[]);
});
test('connection failure stays unconnected; manual off remains sticky',async t=>{
 const f=await fixture(t),s=f.create({ensure:async()=>({state:'port-conflict'})});
 assert.equal((await s.boot()).state,'port-conflict');assert.equal(f.calls.length,0);
 await s.set(false);assert.equal((await f.create().boot()).enabled,false);
});
test('manual off during a pending boot wins before the next startup',async t=>{
 const f=await fixture(t);let release;
 const s=f.create({ensure:()=>new Promise(r=>release=r)});const boot=s.boot();
 while(!release)await new Promise(r=>setImmediate(r));const off=s.set(false);release({state:'ready'});
 await boot;await off;assert.equal((await f.stored()).enabled,false);assert.equal((await f.create().boot()).enabled,false);
});
