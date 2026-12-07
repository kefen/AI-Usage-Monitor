import {link,lstat,mkdir,readFile,rename,unlink,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';

export async function connectClaude(file,config){
  const tmp=file+'.aum-'+randomUUID(),backup=tmp+'.bak';
  try{
    await mkdir(dirname(file),{recursive:true,mode:0o700});
    const info=await lstat(file).catch(e=>{if(e.code!=='ENOENT')throw e;return null;});
    if(info&&(!info.isFile()||info.size>1024*1024))return 'invalid';
    const raw=info?await readFile(file,'utf8'):'{}';
    const obj=JSON.parse(raw);
    if(!obj||typeof obj!=='object'||Array.isArray(obj))return 'invalid';
    if(Object.hasOwn(obj,'statusLine'))return obj.statusLine?.type==='command'&&obj.statusLine.command===config.statusLine.command?'already':'custom';
    if(obj.disableAllHooks===true)return 'disabled';
    // Insert just the missing member; preserve all other values and number literals verbatim.
    const close=raw.lastIndexOf('}');
    const next=raw.slice(0,close)+(Object.keys(obj).length?',':'')+'\n  "statusLine": '+JSON.stringify(config.statusLine)+'\n'+raw.slice(close);
    await writeFile(tmp,next,{flag:'wx',mode:0o600});
    if(!info){await link(tmp,file);return 'added';}
    await writeFile(backup,raw,{flag:'wx',mode:0o600});
    const current=await lstat(file);
    if(!current.isFile()||current.ino!==info.ino||await readFile(file,'utf8')!==raw)return 'changed';
    await rename(tmp,file);
    return 'added';
  }catch(e){return e.code==='EEXIST'?'changed':e instanceof SyntaxError?'invalid':'failed';}
  finally{await unlink(tmp).catch(()=>{});}
}
