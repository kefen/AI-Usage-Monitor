import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {connectClaude} from './claude-connect.mjs';

const config={statusLine:{type:'command',command:'fixture collector'}};
for(const [name,before,expected] of [
  ['fresh',undefined,'added'],['merge','{"permissions":{},"large":123456789012345678901}','added'],
  ['existing','{"statusLine":{"command":"personal"}}','custom'],['explicit null','{"statusLine":null}','custom'],
  ['already',JSON.stringify(config),'already'],['malformed','{bad','invalid'],['array','[]','invalid'],
  ['disabled','{"disableAllHooks":true}','disabled']
])test(name,async t=>{
  const root=await mkdtemp(join(tmpdir(),'aum-connect-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const file=join(root,'settings.json');
  if(before!==undefined)await writeFile(file,before);
  assert.equal(await connectClaude(file,config),expected);
  const after=await readFile(file,'utf8');
  if(expected!=='added'){assert.equal(after,before);assert.deepEqual(await readdir(root),['settings.json']);return;}
  assert.deepEqual(JSON.parse(after).statusLine,config.statusLine);
  if(before){assert.ok(after.includes('"large":123456789012345678901'));const bak=(await readdir(root)).find(f=>f.endsWith('.bak'));assert.equal(await readFile(join(root,bak),'utf8'),before);}
  assert.equal(await connectClaude(file,config),'already');
  assert.equal(await readFile(file,'utf8'),after);
});
