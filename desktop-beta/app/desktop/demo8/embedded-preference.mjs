import {readFile,writeFile,rename} from 'node:fs/promises';

export function embeddedPreference({file,ensure,enable,disable}){
 let queue=Promise.resolve(),boot;
 const off={state:'disabled',enabled:false};
 const save=async enabled=>{
  const temp=file+'.'+process.pid+'.tmp';
  await writeFile(temp,JSON.stringify({enabled}),{mode:0o600});
  await rename(temp,file);
 };
 const serial=operation=>{
  const result=queue.then(operation).catch(()=>({state:'preference-error',enabled:false}));
  queue=result;return result;
 };
 async function apply(enabled){
  // Persist explicit opt-out before attempting to remove the visible widget.
  await save(enabled);
  if(!enabled)return disable();
  let result;try{result=await ensure();}catch{return {state:'connection-error',enabled:false};}
  if(result.state==='cancelled'){await save(false);await disable();return {...off};}
  if(result.state!=='ready')return {...result,enabled:false};
  try{return await enable();}catch{return {state:'connection-error',enabled:false};}
 }
 return {
  boot(){return boot??=serial(async()=>{
   let enabled;
   try{const stored=JSON.parse(await readFile(file,'utf8'));if(typeof stored?.enabled!=='boolean')throw Error('Invalid preference');enabled=stored.enabled;}
   catch(error){if(error.code!=='ENOENT')throw error;enabled=true;}
   return enabled?apply(true):{...off};
  });},
  set(enabled){if(typeof enabled!=='boolean')throw TypeError('Expected boolean');return serial(()=>apply(enabled));}
 };
}
