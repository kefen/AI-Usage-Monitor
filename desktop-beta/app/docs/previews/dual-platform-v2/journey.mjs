import {createPrefs,FIELD_CATALOG} from './model.mjs';

export function legacyFixture(){
  const p=createPrefs();p.platforms={codex:true,claude:false};p.language='zh-CN';p.theme='system';p.alerts={enabled:true,threshold:15};
  const selected=['plan','week','reset','renewal','daily','weekly','monthly','lifetime'];
  for(const surface of ['host','workspace','quick'])p.fields.codex[surface]=[...selected];
  p.plans.codex={plan:'Pro',tier:'Pro 100',purchase:'2026-11-13',mode:'monthly',date:'',show:true,kind:'renewal'};
  p.connections.codex={status:'sample',embed:true,hostState:'sample'};p.connections.claude={status:'pending',embed:false,hostState:'pending'};
  p.plans.claude={plan:'Unknown',tier:'',purchase:'',mode:'monthly',date:'',show:false,kind:'renewal'};
  return p;
}
export function createJourney(intent='new',base,provider='claude'){
  const p=createPrefs(base);
  if(intent==='new'){
    p.platforms={codex:true,claude:false};p.alerts={enabled:false,threshold:20};
    const initial=createPrefs();
    for(const id of ['codex','claude'])initial.fields[id].host=[...FIELD_CATALOG[id]];
    Object.assign(p,{fields:initial.fields,plans:initial.plans,connections:initial.connections,access:initial.access});
  }
  const selected={...p.platforms};if(intent==='add')selected[provider]=true;
  const suggested=id=>intent==='new'||(intent==='add'&&id===provider&&p.connections[id].status==='pending');
  const read={},embed={};
  for(const id of ['codex','claude']){
    read[id]=suggested(id)||p.connections[id].status==='sample';
    embed[id]=suggested(id)||p.connections[id].embed;
    if(intent!=='new'&&typeof p.connections[id].readChoice==='boolean'){
      read[id]=p.connections[id].readChoice;
      embed[id]=p.connections[id].embed;
    }
  }
  return {intent,provider,base:p,selected,read,embed,merge:{codex:false,claude:false},connections:structuredClone(p.connections),restart:false,environment:'codex',step:intent==='add'?1:0};
}
export function checkProvider(j,id){
  const available=j.environment==='both'||j.environment==='conflict'||(id==='codex'&&['codex','loggedout'].includes(j.environment))||(id==='claude'&&j.environment==='claude');
  const permitted=j.read[id]&&(id!=='claude'||j.environment!=='conflict'||j.merge.claude);
  j.connections[id]={status:available&&permitted?'sample':'pending',embed:j.embed[id],hostState:available&&permitted&&j.embed[id]&&(id!=='codex'||j.restart)?'sample':'pending'};
  return j.connections[id];
}
export function finishJourney(j){
  const p=createPrefs(j.base),ids=j.intent==='add'?[j.provider]:['codex','claude'];
  for(const id of ids){p.platforms[id]=j.selected[id];if(j.intent==='new'&&!j.selected[id])continue;p.connections[id]={...j.connections[id],embed:j.embed[id]};if(!j.read[id])p.connections[id].status='pending';if(!j.read[id]||!j.embed[id])p.connections[id].hostState='pending';}
  for(const id of ids)if(j.selected[id])p.connections[id].readChoice=j.read[id];
  return p;
}
