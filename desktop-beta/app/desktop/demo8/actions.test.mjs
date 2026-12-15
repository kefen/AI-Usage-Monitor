import assert from 'node:assert/strict';
import {test} from 'node:test';
import {desktopActionAllowed,codexLaunchCommand,openCodex} from './actions.mjs';

test('Windows launches the registered desktop app via activation, not Explorer exit status',async()=>{
  const options={platform:'win32',systemRoot:'C:\\Windows'};
  const [program,args]=codexLaunchCommand(options.platform,options.systemRoot);
  assert.match(program,/WindowsPowerShell.*powershell\.exe$/i);
  assert.match(args.at(-1),/ActivateApplication/);
  assert.match(args.at(-1),/Get-AppxPackage -Name OpenAI\.Codex/);
  assert.equal((await openCodex({...options,execute:async()=>({stdout:'requested\n'})})).state,'requested');
  assert.equal((await openCodex({...options,execute:async()=>({stdout:'not-found\n'})})).state,'not-found');
  assert.equal((await openCodex({...options,execute:async()=>{throw Error('permission');}})).state,'activation-failed');
});
test('normal activation never requests a debug port, even with legacy options',()=>{
  for(const platform of ['win32','darwin']){
    const [,args]=codexLaunchCommand(platform,'C:\\Windows',{debug:true});
    assert.doesNotMatch(args.join(' '),/remote-debugging|9229|--user-data-dir/);
  }
});
test('the workbench cannot invoke retired sidebar actions',()=>{
  const frame='aum-preview://demo8/docs/previews/dual-platform-v2/frosted.html';
  for(const action of ['embedded-sidebar','check-codex-sidebar','sync-sidebar-fields','choose-sidebar-settings'])
    assert.equal(desktopActionAllowed(frame,true,action),false,action);
  for(const action of ['open-codex','connect-claude','show-workspace','check-updates'])
    assert.equal(desktopActionAllowed(frame,true,action),true,action);
});
