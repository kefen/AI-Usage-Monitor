import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyEmbeddedOwner} from './embedded-sidebar.mjs';
const main='/Applications/ChatGPT.app/Contents/MacOS/ChatGPT';
const helper='/Users/test/.codex/computer-use/Codex Computer Use.app/Contents/MacOS/SkyComputerUseService';
function verify({listeners='p25757\nn127.0.0.1:9229\np25824\nn127.0.0.1:9229\n',parent=25757,child=helper,extra='',bundle='/Applications/ChatGPT.app'}={}){
 return verifyEmbeddedOwner({platform:'darwin',bundle,home:'/Users/test',execute:async(file,args)=>{
  if(file.endsWith('plutil'))return {stdout:'ChatGPT\n'};
  if(file.endsWith('lsof'))return {stdout:listeners};
  assert.equal(file,'/bin/ps');
  return {stdout:args.includes('-axo')?`25757 1 ${main}\n25824 ${parent} ${child}\n${extra}`:main};
 }});
}
test('Mac allows the identified computer-use child to inherit a loopback listener',async()=>assert.equal(await verify(),true));
test('Mac still supports one verified main listener',async()=>assert.equal(await verify({listeners:'p25757\nn127.0.0.1:9229\n'}),true));
test('Mac rejects an unrelated helper even with the expected executable path',async()=>assert.equal(await verify({parent:1}),false));
test('Mac rejects an arbitrary child listener',async()=>assert.equal(await verify({child:'/tmp/SkyComputerUseService'}),false));
test('Mac rejects a different selected application',async()=>assert.equal(await verify({bundle:'/Applications/Codex.app'}),false));
test('Mac rejects wildcard binding',async()=>assert.equal(await verify({listeners:'p25757\nn*:9229\n'}),false));
test('Mac rejects missing endpoint records',async()=>assert.equal(await verify({listeners:'p25757\nn127.0.0.1:9229\np25824\n'}),false));
test('Mac rejects additional unknown listener PID',async()=>assert.equal(await verify({listeners:'p25757\nn127.0.0.1:9229\np999\nn127.0.0.1:9229\n'}),false));
test('Mac accepts a verified helper with an intermediate ancestor',async()=>assert.equal(await verify({parent:25800,extra:'25800 25757 /Applications/ChatGPT.app/Contents/Frameworks/Helper\n'}),true));
test('Mac rejects cyclic ancestry',async()=>assert.equal(await verify({parent:25824}),false));
test('Mac rejects a non-loopback additional listener',async()=>assert.equal(await verify({listeners:'p25757\nn127.0.0.1:9229\np25824\nn192.168.0.10:9229\n'}),false));
