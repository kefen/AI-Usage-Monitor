import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fetchInstaller} from './install-update.mjs';
import {checkPreviewUpdate} from './update-check.mjs';
import {generateKeyPairSync,sign} from 'node:crypto';
import {readFileSync} from 'node:fs';

const bytes=Buffer.from('installer fixture');
const asset={version:'1.2.3',url:'https://github.com/kefen/AI-Usage-Monitor/releases/download/test/setup.exe',
  size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
test('requires matching installer digest and size before installation',async()=>{
  const get=async()=>new Response(bytes);
  assert.deepEqual(await fetchInstaller(asset,get),bytes);
  await assert.rejects(fetchInstaller({...asset,sha256:'0'.repeat(64)},get),/CHECKSUM/);
  await assert.rejects(fetchInstaller({...asset,size:1},get));
  await assert.rejects(fetchInstaller({...asset,url:'https://example.com/setup.exe'},get),/Untrusted/);
});
test('only a verified newer platform release reaches the installer',async()=>{
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const {version}=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url)));
  for(const [advertised,valid,state] of [[version,true,'current'],['0.0.1',true,'channel-behind'],['99.0.0',false,'error'],['99.0.0',true,'deferred']]){
    const data=Buffer.from(JSON.stringify({schema:1,expiresAt:Date.now()+10000,releases:{'macos-arm64':{...asset,version:advertised}}}));
    const signature=sign(null,data,privateKey);if(!valid)signature[0]^=1;
    let calls=0;
    const r=await checkPreviewUpdate({platform:'darwin',arch:'arm64',key:publicKey,
      fetcher:async()=>new Response(JSON.stringify({payload:data.toString('base64'),signature:signature.toString('base64')})),
      onAvailable:async entry=>{calls++;assert.equal(entry.version,advertised);return {state:'deferred'};}});
    assert.equal(r.state,state);assert.equal(calls,state==='deferred'?1:0);
  }
});
