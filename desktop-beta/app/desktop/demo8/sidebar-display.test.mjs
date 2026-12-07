import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {watchDisplay,readDisplay} from '../../src/display-settings.mjs';
import {syncSidebarFields} from './sidebar-display.mjs';

test('field changes reach the original sidebar watcher, preserving unrelated settings',{timeout:3000},async t=>{
  const root=await mkdtemp(join(tmpdir(),'aum-fields-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const file=join(root,'display.json');
  await writeFile(file,JSON.stringify({plan:false,extra:42}));
  let done;
  const observed=new Promise(resolve=>{done=resolve;});
  const stop=watchDisplay(root,done);
  try{
    assert.equal(await syncSidebarFields(root,{short:false}),'saved');
    await observed;
    const fields=await readDisplay(pathToFileURL(root+sep));
    assert.equal(fields.visible.short,false);
    assert.equal(fields.visible.plan,false);
    assert.equal(JSON.parse(await readFile(file)).extra,42);
  }finally{stop();}
});

test('does not create a missing installation or replace an unreadable config',async t=>{
  const root=await mkdtemp(join(tmpdir(),'aum-fields-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const file=join(root,'display.json');
  assert.equal(await syncSidebarFields(root,{week:false}),'not-found');
  await writeFile(file,'{');
  assert.equal(await syncSidebarFields(root,{week:false}),'invalid-config');
  assert.equal(await syncSidebarFields(root,{other:false}),'invalid-fields');
  assert.equal(await readFile(file,'utf8'),'{');
});
