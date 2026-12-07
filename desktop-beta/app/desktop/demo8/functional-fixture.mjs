import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]);
await mkdir(root,{recursive:true});
const now=Date.now(), clock=new Date(now).toISOString().slice(0,10);
const days=Array(Number(clock.slice(8))).fill(null);
for(let i=0;i<Math.min(3,days.length);i++)days[days.length-1-i]=(i+1)*12000000;
assert.ok(days.length>=3);
days[days.length-2]=0;
const previousMonth=new Date(Date.parse(clock.slice(0,7)+'-01T00:00:00Z')-86400000).toISOString().slice(0,10);
await writeFile(resolve(root,'browser-state.json'),JSON.stringify({
  schema:1,generatedAt:now,quotaAt:now,usageAt:now,
  windows:[{minutes:300,remaining:0,resetsAt:now/1000+7200},{minutes:10080,remaining:33,resetsAt:now/1000+120000}],
  monthTrend:{month:clock.slice(0,7),days},monthTotal:72000000,week:72000000,
  creditBalance:'30.8182995000',history:[{date:previousMonth,value:7000}]
}));
const input={version:'2.1.0',rate_limits:{seven_day:{used_percentage:100,resets_at:Math.floor(now/1000)+86400}},
  context_window:{used_percentage:24,current_usage:{input_tokens:1200,output_tokens:330}},cost:{total_cost_usd:0.03},
  session_id:'fixture-not-retained',cwd:'fixture-not-retained'};
const result=spawnSync(process.execPath,[process.argv[3],'capture-desktop',root],{input:JSON.stringify(input),encoding:'utf8'});
assert.equal(result.status,0,result.stderr);
assert.match(result.stdout,/7d 0% left/);
assert.doesNotMatch(await readFile(resolve(root,'claude-observation.json'),'utf8'),/fixture-not-retained/);
console.log('Claude status-line capture passed (test fixture)');
