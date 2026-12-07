import {readWorkspace} from '../../src/workspace-settings.mjs';
import {createPrefs,PLAN_CHOICES} from '../../docs/previews/dual-platform-v2/model.mjs';

export async function readLegacyPreferences(path) {
  const old=await readWorkspace(path);
  const fields={},plans={},platforms={};
  for(const id of ['codex','claude']){
    const provider=old.providers[id], r=provider.record;
    const plan=PLAN_CHOICES[id].find(name=>name.toLowerCase()===r.plan?.toLowerCase())||r.plan||'Unknown';
    const tier=id==='codex'&&plan==='Pro'&&/^\d+$/.test(r.tier||'')?'Pro '+r.tier:r.tier||'';
    const estimate=!r.date||r.estimated===true;
    plans[id]={plan,tier,purchase:r.purchaseDate||'',date:r.date||'',
      mode:estimate&&r.monthlyEstimate?'monthly':estimate&&r.annualEstimate?'annual':'manual',
      kind:r.kind,show:r.enabled!==false};
    fields[id]=Object.fromEntries([['host','tool'],['quick','quick'],['workspace','workspace']].map(([next,prev])=>
      [next,Object.keys(provider.display[prev]).filter(key=>provider.display[prev][key]===true)]));
    platforms[id]=provider.enabled;
  }
  return createPrefs({language:old.language,alerts:old.alerts,platforms,plans,fields});
}
