import assert from 'node:assert/strict';
import {test} from 'node:test';
import {codexLaunchCommand,openCodex} from './actions.mjs';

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
test('debug startup retains Windows Store activation and loopback arguments',()=>{
  const [file,args]=codexLaunchCommand('win32','C:\\Windows',{debug:true});
  assert.match(file,/powershell\.exe$/);
  assert.match(args.at(-1),/ActivateApplication/);
  assert.match(args.at(-1),/--remote-debugging-address=127\.0\.0\.1 --remote-debugging-port=9229/);
  assert.doesNotMatch(args.at(-1),/--user-data-dir/);
  assert.doesNotMatch(codexLaunchCommand('win32','C:\\Windows')[1].at(-1),/--remote-debugging-port/);
});
