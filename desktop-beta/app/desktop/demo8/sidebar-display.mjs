import {lstat,readFile,rename,unlink,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {displayKeys} from '../../src/display-settings.mjs';

export async function syncSidebarFields(root,changes){
  if(!changes||typeof changes!=='object'||Array.isArray(changes)||
    !Object.keys(changes).length||Object.entries(changes).some(([k,v])=>!displayKeys.includes(k)||typeof v!=='boolean'))return 'invalid-fields';
  const file=join(root,'display.json'),temp=file+'.'+randomUUID()+'.tmp';
  try{
    const stat=await lstat(file);
    if(!stat.isFile()||stat.size>32768)return 'invalid-config';
    const prior=JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''));
    if(!prior||typeof prior!=='object'||Array.isArray(prior))return 'invalid-config';
    await writeFile(temp,JSON.stringify({...prior,...changes}),{flag:'wx',mode:0o600});
    await rename(temp,file);
    return 'saved';
  }catch(e){return e.code==='ENOENT'?'not-found':e instanceof SyntaxError?'invalid-config':'write-failed';}
  finally{await unlink(temp).catch(()=>{});}
}
