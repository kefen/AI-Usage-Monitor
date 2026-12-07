import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workspaceReady} from './workspace-ack.mjs';
const win=(visible=true,frame=true)=>({isDestroyed:()=>false,isMinimized:()=>false,isVisible:()=>visible,
  webContents:{executeJavaScript:async()=>frame,getURL:()=>'aum-preview://demo8/docs/previews/dual-platform-v2/frosted.html'}});
test('no acknowledgement before visible workspace with verified renderer',async()=>{
  assert.equal(await workspaceReady(win(false),'0.16.16'),false);
  assert.equal(await workspaceReady(win(true,false),'0.16.16'),false);
  assert.equal(await workspaceReady(win(),'0.16.16'),true);
});
