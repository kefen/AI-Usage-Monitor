import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {checkPreviewUpdate} from './update-check.mjs';

const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const stable='https://raw.githubusercontent.com/kefen/AI-Usage-Monitor/main/docs/updates/desktop.json';
const beta='https://raw.githubusercontent.com/kefen/AI-Usage-Monitor/beta-updates/docs/updates/desktop-beta.json';
function envelope(channel,version='0.16.19-beta.6',target='windows-x64'){
  const payload=Buffer.from(JSON.stringify({schema:1,channel,expiresAt:Date.now()+60000,releases:{[target]:{
    version,url:`https://github.com/kefen/AI-Usage-Monitor/releases/download/v${version}/setup.exe`,
    size:10,sha256:'a'.repeat(64)
  }}}));
  return {payload:payload.toString('base64'),signature:sign(null,payload,privateKey).toString('base64')};
}
for(const [platform,arch,target] of [['win32','x64','windows-x64'],['darwin','arm64','macos-arm64'],['darwin','x64','macos-x64']]){
  test(`beta channel routes and installs verified ${target}`,async()=>{
    let installs=0;
    const result=await checkPreviewUpdate({platform,arch,current:'0.16.19-beta.5',key:publicKey,
      fetcher:async url=>{assert.equal(url,beta);return Response.json(envelope('beta','0.16.19-beta.6',target));},
      onAvailable:async(asset,current)=>{installs++;assert.equal(asset.version,'0.16.19-beta.6');assert.equal(current,'0.16.19-beta.5');return {state:'deferred'};}});
    assert.equal(result.state,'deferred');assert.equal(result.channel,'beta');assert.equal(installs,1);
  });
}
test('stable version stays on original feed and accepts legacy signed manifest',async()=>{
  const result=await checkPreviewUpdate({platform:'win32',arch:'x64',current:'0.16.18',key:publicKey,
    fetcher:async url=>{assert.equal(url,stable);return Response.json(envelope(undefined,'0.16.18'));}});
  assert.equal(result.state,'current');assert.equal(result.channel,'stable');
});
for(const [current,channel,version] of [
  ['0.16.18','beta','0.16.19-beta.6'],['0.16.18',undefined,'0.16.19-beta.6'],
  ['0.16.19-beta.5','stable','0.16.19'],['0.16.19-beta.5',undefined,'0.16.19-beta.6'],
  ['0.16.19-beta.5','beta','0.16.19']
])test(`rejects channel crossover ${current}/${channel}/${version}`,async()=>{
  let installs=0;
  const r=await checkPreviewUpdate({platform:'win32',arch:'x64',current,key:publicKey,
    fetcher:async()=>Response.json(envelope(channel,version)),onAvailable:()=>{installs++;}});
  assert.equal(r.state,'error');assert.equal(r.code,'E_UPDATE_CHANNEL');assert.equal(installs,0);
});
test('beta failure never falls back to stable',async()=>{
  const urls=[];
  const r=await checkPreviewUpdate({platform:'win32',arch:'x64',current:'0.16.19-beta.5',key:publicKey,
    fetcher:async url=>{urls.push(url);throw Error('network');}});
  assert.equal(r.state,'error');assert.ok(urls.length);assert.ok(urls.every(url=>url===beta));
});
test('tampered beta signature never installs',async()=>{
  const payload=envelope('beta');payload.signature='A'.repeat(88);
  const r=await checkPreviewUpdate({platform:'win32',arch:'x64',current:'0.16.19-beta.5',key:publicKey,
    fetcher:async()=>Response.json(payload),onAvailable:()=>assert.fail('must not install')});
  assert.equal(r.code,'E_UPDATE_SIGNATURE');
});
test('older beta never invokes installer',async()=>{
  const r=await checkPreviewUpdate({platform:'win32',arch:'x64',current:'0.16.19-beta.5',key:publicKey,
    fetcher:async()=>Response.json(envelope('beta','0.16.19-beta.4')),onAvailable:()=>assert.fail('must not downgrade')});
  assert.equal(r.state,'channel-behind');
});
