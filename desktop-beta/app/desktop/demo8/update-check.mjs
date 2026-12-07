import {readFile} from 'node:fs/promises';
import {publicUpdateFeedURL,updateBytes,verifyFeed,validateAsset,updateError,newer} from '../../src/update.mjs';

export async function checkPreviewUpdate({
  platform=process.platform,arch=process.arch,fetcher=fetch,now=Date.now(),key,onAvailable,current
}={}){
  const target=platform==='win32'&&arch==='x64'?'windows-x64':
    platform==='darwin'&&['arm64','x64'].includes(arch)?'macos-'+arch:null;
  if(!target)return {state:'unsupported',installable:false};
  let channel;
  try{
    current??=JSON.parse(await readFile(new URL('../../package.json',import.meta.url),'utf8')).version;
    newer(current,'0.0.0');
    channel=/-(alpha|beta)\.\d+$/.test(current)?'beta':'stable';
    const feed=channel==='beta'?
      'https://raw.githubusercontent.com/kefen/AI-Usage-Monitor/beta-updates/docs/updates/desktop-beta.json':
      new URL('desktop.json',publicUpdateFeedURL).href;
    const publicKey=key??await readFile(new URL('../../src/update-public-key.pem',import.meta.url),'utf8');
    const bytes=await updateBytes(feed,100000,false,fetcher,()=>Promise.resolve());
    const manifest=verifyFeed(JSON.parse(bytes.toString('utf8')),publicKey,now);
    if((manifest.channel??'stable')!==channel)throw Error('E_UPDATE_CHANNEL');
    if(!manifest.releases[target])return {state:'missing-target',channel,installable:false};
    const entry=validateAsset(manifest.releases[target]);
    if(/-(alpha|beta)\.\d+$/.test(entry.version)!==(channel==='beta'))throw Error('E_UPDATE_CHANNEL');
    if(newer(entry.version,current)&&onAvailable)return {...await onAvailable(entry,current),channel};
    return {state:newer(entry.version,current)?'available':newer(current,entry.version)?'channel-behind':'current',
      version:entry.version,current,channel,installable:false};
  }catch(error){return {state:'error',channel,code:updateError(error).error};}
}
