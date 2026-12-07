import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {trackWorkspaceDock} from './mac-dock-visibility.mjs';

test('only a visible, non-minimized workspace owns the Dock icon', async()=>{
  const win=new EventEmitter(), calls=[];
  let visible=true,min=false,shown=true;
  Object.assign(win,{isDestroyed:()=>false,isVisible:()=>visible,isMinimized:()=>min});
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  trackWorkspaceDock(win,{isVisible:()=>shown,hide:()=>{shown=false;calls.push('hide');},
    show:async()=>{await tick();shown=true;calls.push('show');}});
  min=true;win.emit('minimize');await tick();
  min=false;win.emit('restore');await tick();
  visible=false;win.emit('hide');await tick();await tick();
  assert.equal(shown,false);
  visible=true;win.emit('show');await tick();await tick();
  assert.equal(shown,true);
  assert.deepEqual(calls,['hide','show','hide','show']);
});
