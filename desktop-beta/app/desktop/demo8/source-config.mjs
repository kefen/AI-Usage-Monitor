import {writeFile,readFile,rename,realpath,lstat,unlink} from 'node:fs/promises';
import {join,isAbsolute} from 'node:path';
import {randomUUID} from 'node:crypto';

const collectorFiles=['browser-state.json','status.json','claude-observation.json'];
const configName='collector-source.json';
const file=async(path)=>{
  try{return (await lstat(path)).isFile();}
  catch{return false;}
};
export async function collectorDirectory(selected){
  if(typeof selected!=='string'||!isAbsolute(selected))return null;
  try{
    const root=await realpath(selected);
    if(!(await lstat(root)).isDirectory())return null;
    return (await Promise.all(collectorFiles.map(name=>file(join(root,name))))).some(Boolean)?root:null;
  }catch{return null;}
}
export async function storeCollectorSource(profile,path){
  const root=await collectorDirectory(path);
  if(!root)return null;
  const dest=join(profile,configName),temp=dest+'.'+randomUUID()+'.tmp';
  try{
    await writeFile(temp,JSON.stringify({version:1,path:root}),{flag:'wx',mode:0o600});
    await rename(temp,dest);
    return root;
  }finally{await unlink(temp).catch(()=>{});}
}
export async function loadCollectorSource(profile){
  const config=join(profile,configName);
  try{
    const stat=await lstat(config);
    if(!stat.isFile()||stat.size>32768)return null;
    const data=JSON.parse(await readFile(config,'utf8'));
    return data.version===1?await collectorDirectory(data.path):null;
  }catch{return null;}
}
