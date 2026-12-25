// プリセット。適用前に、増えるもの・同じもの・競合するものへ分ける。競合は本人の選択に従う。
import {getRec,ensureRec,setPicks,isActive} from './model.js';
const eq=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
export function plan(w,dict,preset,{scope=null,era=null}={}){
  const o={preset,scope,era,adds:[],same:[],conflicts:[],setup:[]};
  for(const[id,picks]of Object.entries(preset.picks)){const f=dict.fields.get(id);if(!f)continue;const r=getRec(w,f,{scope,era});
    if(!r)o.adds.push({f,picks});else if(r.state==='set'&&isActive(r)&&!r.free&&eq(r.picks||[],picks))o.same.push({f,picks});
    else o.conflicts.push({f,picks,rec:r,locked:!!r.locked,can:r.locked?['keep']:f.type==='multi'&&r.state==='set'&&isActive(r)?['keep','replace','both']:['keep','replace']});}
  if(!scope&&!era)for(const[k,v]of Object.entries(preset.setup||{})){const a=[].concat(v),b=[].concat(w.setup[k]??[]).filter(x=>x!=='');o.setup.push({key:k,value:v,current:w.setup[k],state:!b.length?'add':eq(a,b)?'same':'conflict'});}
  return o;
}
// choices: {項目ID:'keep'|'replace'|'both', 'setup.modes':'keep'|'replace'|'both'}。指定がなければ、今のまま
export function applyPlan(w,dict,p,choices={}){
  let n=0;const ctx={scope:p.scope,era:p.era},put=(f,ids)=>{const r=ensureRec(w,f,ctx);r.state='set';r.use='active';setPicks(r,ids,dict);r.origin='preset';n++;};
  for(const a of p.adds)if(!getRec(w,a.f,ctx))put(a.f,a.picks);
  for(const c of p.conflicts){const how=choices[c.f.id]||'keep',r=getRec(w,c.f,ctx);if(how==='keep'||!r||r.locked)continue;if(!c.can.includes(how))continue;put(c.f,how==='both'?[...new Set([...(r.picks||[]),...c.picks])]:c.picks);if(how==='replace')delete r.free;}
  for(const s of p.setup){const how=s.state==='add'?'replace':choices['setup.'+s.key]||'keep';if(how==='keep'||s.state==='same')continue;w.setup[s.key]=how==='both'&&Array.isArray(s.value)?[...new Set([...(w.setup[s.key]||[]),...s.value])]:structuredClone(s.value);n++;}
  return n;
}
