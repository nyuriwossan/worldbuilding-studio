// 全ルールについて「条件を満たす世界」を自動で組み立て、実際に発火するかを確かめる。発火しえないルールを見つけるための検査。
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {check} from '../tools/engine.mjs';
const J=f=>JSON.parse(fs.readFileSync(new URL('../data/'+f,import.meta.url)));const rules=J('rules.json').rules;
const F=new Map(J('index.json').categories.flatMap(c=>J(c.file).subcategories.flatMap(s=>s.fields)).map(f=>[f.id,f]));
function build(r){const w={setup:{modes:['fantasy']},settings:[],entities:{}};let k=0;const mk=(type,ctx)=>{const e={id:type+(++k),type,name:type+k,parent:null,scope:[],era:[],fields:{}};w.entities[e.id]=e;return e;};
 const put=(field,val,ent)=>{const f=F.get(field);const holder=f.entity?ent:null;if(f.entity&&!ent)throw Error('登録データの項目を範囲で参照 '+field);
  let rec=holder?(holder.fields[field]??={state:'set'}):w.settings.find(s=>s.field===field);if(!rec){rec={field,scope:null,era:null,state:'set'};w.settings.push(rec);}
  if(val.picks&&rec.picks&&f.type==='single'&&!val.picks.some(p=>rec.picks.includes(p)))throw Error('単一選択に二つの値が必要 '+field);
  if(val.picks)rec.picks=[...new Set([...(rec.picks||[]),...val.picks])];const{picks,...rest}=val;Object.assign(rec,rest);};
 const sat=(c,ent)=>{switch(c.op){case'all':return c.of.forEach(x=>sat(x,ent));case'any':{for(const x of c.of){try{return sat(x,ent);}catch(e){var last=e;}}throw last;}
  case'not':{const x=c.of;if(x.op!=='has')return;return put(x.field,{picks:[F.get(x.field).options.find(o=>!x.any.includes(o.id.split('.').pop())).id]},ent);}case'has':return put(c.field,{picks:[c.field+'.'+c.any[0]]},ent);case'only':return put(c.field,{picks:[c.field+'.'+c.any[0]]},ent);
  case'count':return put(c.field,{picks:F.get(c.field).options.slice(0,c.value).map(o=>o.id)},ent);
  case'state':return put(c.field,c.is==='absent'?{state:'absent'}:{picks:F.get(c.field).options?[F.get(c.field).options[0].id]:undefined,text:'例'},ent);
  case'num':put(c.field2,{num:10},ent);return put(c.field,{num:c.cmp.includes('>')?11:9},ent);
  case'rows':{const base=c.field2?(put(c.field2,{num:3},ent),3):c.value;const n=c.cmp==='>'?base+1:c.cmp==='<'?base-1:base;const cur=ent&&F.get(c.field).entity?ent.fields[c.field]:w.settings.find(s=>s.field===c.field);if(cur?.rows&&cur.rows.length>n)return;return put(c.field,{rows:Array.from({length:n},(_,i)=>['x'+i])},ent);}
  case'calc':put(c.left[1],{num:12},ent);put(c.left[2],{num:30},ent);return put(c.right,{num:365},ent);
  case'mode':w.setup.modes=[c.only];return;
  case'entities':for(let i=0;i<c.min;i++){const e=mk(c.type);if(c.where)sat(c.where,e);}return;
  case'fn':{if(c.name==='entityHere'){for(let i=0;i<(c.min||1);i++){const e=mk(c.type);if(c.where)sat(c.where,e);}return;}
   if(c.name==='duplicateKey'){w.settings.push({field:'calendar.week_days',state:'set',num:7},{field:'calendar.week_days',state:'set',num:8});return;}
   if(c.name==='parentCycle'){const a=mk('place'),b=mk('place');a.parent=b.id;b.parent=a.id;return;}if(c.name==='danglingRef'){mk('place').parent='gone';return;}
   if(c.name==='duplicateNumber'){[0,1].forEach(()=>{mk('era').fields[c.field]={state:'set',num:1};});return;}
   if(c.name==='rateCycle'){const a=mk('currency'),b=mk('currency');for(const[x,y,q]of[[a,b,10],[b,a,1]])x.fields={'economy.cu_rate_type':{state:'set',picks:['economy.cu_rate_type.fixed']},'economy.cu_rate':{state:'set',rows:[[y.id,q]]}};return;}
   if(c.name==='scopeEntityHas')throw Error('他の枝で確認');}}throw Error('未対応 '+c.op);};
 const m=r.subject.match(/^entity:(.+)/);sat(r.when,m?mk(m[1]):null);return w;}
for(const r of rules)test(`${r.id} ${r.title}`,()=>{const w=build(r);assert.ok(check(w,[r]).length,'発火しない');});
test('参照先が見つかる：移動先の項目がすべて存在',()=>rules.forEach(r=>r.fields.forEach(f=>assert.ok(F.has(f)))));
