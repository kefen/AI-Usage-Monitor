import {readFile} from 'node:fs/promises';
import {publicUpdateFeedURL,updateBytes,verifyFeed,validateAsset,updateError,newer} from '../../src/update.mjs';

export async function checkPreviewUpdate({
  platform=process.platform,arch=process.arch,fetcher=fetch,now=Date.now(),key,onAvailable
}={}){
  const target=platform==='win32'&&arch==='x64'?'windows-x64':
    platform==='darwin'&&['arm64','x64'].includes(arch)?'macos-'+arch:null;
  if(!target)return {state:'unsupported',installable:false};
  try{
    const publicKey=key??await readFile(new URL('../../src/update-public-key.pem',import.meta.url),'utf8');
    const bytes=await updateBytes(new URL('desktop.json',publicUpdateFeedURL).href,100000,false,fetcher,()=>Promise.resolve());
    const manifest=verifyFeed(JSON.parse(bytes.toString('utf8')),publicKey,now);
    if(!manifest.releases[target])return {state:'missing-target',installable:false};
    const entry=validateAsset(manifest.releases[target]);
    const {version:current}=JSON.parse(await readFile(new URL('../../package.json',import.meta.url),'utf8'));
    if(newer(entry.version,current)&&onAvailable)return await onAvailable(entry,current);
    return {state:newer(entry.version,current)?'available':newer(current,entry.version)?'channel-behind':'current',
      version:entry.version,current,installable:false};
  }catch(error){return {state:'error',code:updateError(error).error};}
}
