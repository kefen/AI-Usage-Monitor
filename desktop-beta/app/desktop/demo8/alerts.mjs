import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {weekPace} from '../../src/core.mjs';

export async function notifyWeeklyCodex(root,reading,prefs,show,now=Date.now()){
  if(prefs?.enabled!==true||!Number.isInteger(prefs.threshold)||prefs.threshold<5||prefs.threshold>50||
    reading?.id!=='codex'||reading.stale||reading.weekRemaining>prefs.threshold||typeof show!=='function'||
    !weekPace({minutes:10080,remaining:reading.weekRemaining,resetsAt:reading.weekReset},now))return false;
  try{await writeFile(join(root,'weekly-claimed-'+reading.weekReset),'',{flag:'wx',mode:0o600});}
  catch(error){if(error.code==='EEXIST')return false;throw error;}
  await show(reading.weekRemaining);
  return true;
}
