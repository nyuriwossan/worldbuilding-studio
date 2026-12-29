// 作品データの形と、書き換えの操作。画面から独立していて、Nodeでも動く。
import {SCOPE_TYPES,PARENTS} from './dict.js';
export const FORMAT='worldbuilding-studio.world',SCHEMA_VERSION=2;
let seq=0;
export const uid=p=>`${p}-${Date.now().toString(36)}${(seq++%1296).toString(36).padStart(2,'0')}${Math.random().toString(36).slice(2,6)}`;
const now=()=>new Date().toISOString();
export function newWorld(title=''){
  return{format:FORMAT,schemaVersion:SCHEMA_VERSION,dictionaryVersion:'',id:uid('w'),rev:0,meta:{title,memo:'',createdAt:now(),updatedAt:now()},
    setup:{modes:[],era:[],tech:[],specials:[],scale:'',density:1,method:'',note:''},settings:[],entities:{},marks:{},outputs:[],ext:{}};
}
// 何か入力してあるか。作品名と設計方法は、入力に数えない
export const hasInput=w=>!isUntouched({...w,meta:{...w.meta,title:''}});
// 入力をすべて消す。作品そのもの（番号・作品名・作った日時）と、見せ方の選択は残す
export function resetWorld(w){const n=newWorld();Object.assign(w,{settings:[],entities:{},marks:{},outputs:[],ext:{},setup:{...n.setup,method:w.setup.method,density:w.setup.density}});w.meta.memo='';}
// 何も書いていない作品。別の作品へ移るときに、一覧へ残さない
export const isUntouched=w=>!w.settings.length&&!Object.keys(w.entities).length&&!w.meta.title&&!w.meta.memo&&!w.setup.note.trim()&&!w.setup.scale&&[w.setup.modes,w.setup.era,w.setup.tech,w.setup.specials].every(a=>!a.length);
export const isBlankRow=r=>!r||!Object.values(r).some(v=>v&&typeof v==='object'?Object.values(v).some(x=>x!==''&&x!=null):v!==''&&v!=null);
export const filledRows=r=>(r?.rows||[]).filter(x=>!isBlankRow(x));
export const hasValue=r=>!!r&&(r.picks?.length>0||!!r.free?.trim()||!!r.text?.trim()||typeof r.num==='number'||filledRows(r).length>0);
// 何も書かれていない「設定する」は、記録しない
export const isBlank=r=>!r||(r.state==='set'&&!hasValue(r)&&(r.use||'active')==='active'&&!r.locked);
export const isActive=x=>!!x&&(x.use||'active')==='active';
const same=(s,f,c)=>s.field===f.id&&(s.scope||null)===(c.scope||null)&&(s.era||null)===(c.era||null);
// ctx: 登録データの項目は {entity}、それ以外は {scope,era}
export function getRec(w,f,ctx={}){return f.entity?w.entities[ctx.entity]?.fields[f.id]||null:w.settings.find(s=>same(s,f,ctx))||null;}
export function ensureRec(w,f,ctx={}){
  const r=getRec(w,f,ctx);if(r)return r;
  const n={state:'set',use:'active',origin:'author'};
  if(f.entity){const e=w.entities[ctx.entity];if(!e)throw new Error('登録が見つかりません');return e.fields[f.id]=n;}
  const s={id:uid('s'),field:f.id,scope:ctx.scope||null,era:ctx.era||null,...n};w.settings.push(s);return s;
}
export function dropRec(w,f,ctx={}){if(f.entity){if(w.entities[ctx.entity])delete w.entities[ctx.entity].fields[f.id];}else w.settings=w.settings.filter(s=>!same(s,f,ctx));}
export function tidy(w,f,ctx){if(isBlank(getRec(w,f,ctx)))dropRec(w,f,ctx);}
export function setPicks(r,ids,dict){r.picks=[...ids];r.labels=Object.fromEntries(ids.map(i=>[i,dict.options.get(i)?.label??r.labels?.[i]??i]));}
export function togglePick(w,dict,f,ctx,id){
  const r=ensureRec(w,f,ctx);const p=r.state==='set'?r.picks||[]:[];r.state='set';r.origin='author';
  setPicks(r,p.includes(id)?p.filter(x=>x!==id):f.type==='single'?[id]:[...p,id],dict);tidy(w,f,ctx);
}
/* 適用範囲での扱い。4つの操作を、必ずここを通して行う（docs/PHASE2_DESIGN.md 1.2） */
export function setHandling(w,f,ctx,how){
  if(how==='inherit'){dropRec(w,f,ctx);return;}
  if(!['active','blocked','parked'].includes(how))throw new Error('不明な扱い: '+how);
  if(how==='blocked'&&(f.entity||(!ctx.scope&&!ctx.era)))throw new Error('上位の設定がない場所では「適用しない」を使えません');
  const r=getRec(w,f,ctx);if(!r&&how==='parked')return;// 外しておく値がない
  (r||ensureRec(w,f,ctx)).use=how;tidy(w,f,ctx);
}
/* ---------- 登録データ ---------- */
export function addEntity(w,type,name,o={}){const e={id:uid('e'),type,name,use:'active',template:null,parent:null,links:[],scope:[],era:[],fields:{},memo:'',...o};w.entities[e.id]=e;return e;}
export const ofType=(w,t)=>Object.values(w.entities).filter(e=>e.type===t);
// 親子の輪を作らない候補だけを返す
export function parentChoices(w,id){const e=w.entities[id],t=PARENTS[e.type]||[];
  const under=x=>{const s=new Set();while(x&&!s.has(x)){if(x===id)return true;s.add(x);x=w.entities[x]?.parent;}return false;};
  return Object.values(w.entities).filter(x=>t.includes(x.type)&&!under(x.id));}
const cells=function*(w){const recs=[...w.settings.map(s=>[s,{scope:s.scope,era:s.era}]),...Object.values(w.entities).flatMap(e=>Object.entries(e.fields).map(([k,r])=>[{...r,field:k,rows:r.rows},{entity:e.id}]))];
  for(const[r,ctx]of recs)for(const row of r.rows||[])for(const[k,v]of Object.entries(row))if(v&&typeof v==='object')yield{row,k,v,field:r.field,ctx};};
export function references(w,id){
  const o=[];const n=w.settings.filter(s=>s.scope===id).length;if(n)o.push({kind:'scope',count:n,label:'ここだけの設定'});
  const era=w.settings.filter(s=>s.era===id).length;if(era)o.push({kind:'era',count:era,label:'この時代だけの設定'});
  const E=Object.values(w.entities);const add=(kind,l,label)=>{if(l.length)o.push({kind,count:l.length,label,names:l.map(e=>e.name)});};
  add('parent',E.filter(e=>e.parent===id),'この下にある登録');add('scope-of',E.filter(e=>e.scope?.includes(id)),'使われる場所にしている登録');
  add('era-of',E.filter(e=>e.era?.includes(id)),'この時代に属する登録');add('link',E.filter(e=>e.id!==id&&e.links?.some(l=>l.to===id)),'つながりのある登録');
  const c=[...cells(w)].filter(x=>x.ctx.entity!==id&&(x.v.id===id||x.v.cur===id));if(c.length)o.push({kind:'cell',count:c.length,label:'表の中での参照'});
  return o;
}
// how: {to:付け替え先のID} または {}（参照を外す。ここだけの設定は一緒に消える）
export function deleteEntity(w,id,{to=null}={}){
  const gone=w.entities[id];if(!gone)return{settings:0};if(to&&(!w.entities[to]||to===id))throw new Error('付け替え先が正しくありません');
  let removed=0;const key=s=>[s.field,s.scope||'',s.era||''].join('|');
  if(to){const have=new Set(w.settings.filter(s=>s.scope!==id&&s.era!==id).map(key));
    w.settings=w.settings.filter(s=>{if(s.scope!==id&&s.era!==id)return true;const m={...s,scope:s.scope===id?to:s.scope,era:s.era===id?to:s.era};if(have.has(key(m))){removed++;return false;}Object.assign(s,m);have.add(key(m));return true;});}
  else{const b=w.settings.length;w.settings=w.settings.filter(s=>s.scope!==id&&s.era!==id);removed=b-w.settings.length;}
  for(const e of Object.values(w.entities)){if(e.id===id)continue;
    if(e.parent===id)e.parent=to&&to!==e.id&&(PARENTS[e.type]||[]).includes(w.entities[to].type)&&parentChoices(w,e.id).some(x=>x.id===to)?to:null;
    const sw=a=>[...new Set((a||[]).flatMap(x=>x===id?(to?[to]:[]):[x]))];e.scope=sw(e.scope);e.era=sw(e.era);
    e.links=(e.links||[]).flatMap(l=>l.to===id?(to&&to!==e.id?[{...l,to}]:[]):[l]);}
  // 表の中では、名前を文字として残し、情報が消えないようにする
  for(const{row,k,v}of cells(w)){if(v.id===id)row[k]=to?{id:to}:{text:gone.name};else if(v.cur===id)row[k]=to?{...v,cur:to,unit:''}:{...v,cur:'',unit:'',was:gone.name};}
  delete w.entities[id];return{settings:removed};
}
export function toggleLink(w,a,b,kind=''){const e=w.entities[a];e.links??=[];const i=e.links.findIndex(l=>l.to===b);if(i>=0)e.links.splice(i,1);else e.links.push({to:b,kind});}
export const linksOf=(w,id)=>[...(w.entities[id]?.links||[]).map(l=>({id:l.to,kind:l.kind,from:id})),...Object.values(w.entities).flatMap(e=>e.id===id?[]:(e.links||[]).filter(l=>l.to===id).map(l=>({id:e.id,kind:l.kind,from:e.id})))].filter(l=>w.entities[l.id]);
/* ---------- 読み込みと版の移行 ---------- */
const COLS_V1={'economy.prices':['item','@price','@unit','quality','note'],'economy.wages':['job','@pay','@per','inkind','note'],'economy.cu_units':['name','#ratio','form','use'],'economy.cu_rate':['@to','@amount','@fee','note'],'nation.diplomacy':['=a','=b','rel','front','real'],'religion.relation':['=a','=b','rel','why'],'organization.relation':['=a','=b','rel','why','known'],'species.sp_relation':['=to','rel','why','except'],'economy.living_tiers':['tier','@cost','home','meal','face'],'transport.tr_fare':['section','@price','@cur','cond'],'medicine.fee':['item','@price','@days','cant'],'work.job_status':['job','view','income','pride']};
function rowV1(field,r){ // 配列の行を、列キーの行へ。型の合わない値は備考へ移し、捨てない
  const m=COLS_V1[field],o={},rest=[];r.forEach((v,i)=>{if(v===''||v==null)return;const k=m?m[i]:'c'+(i+1);if(!k)return rest.push(v);
    if(k[0]==='@'){const n=Number(String(v).normalize('NFKC'));if(['@price','@pay','@cost'].includes(k)&&Number.isFinite(n))o[k.slice(1)]={n,cur:'',unit:''};else if(k==='@per'&&/^(時間|日|週|月|年)/.test(v))o.per=v.match(/^(時間|日|週|月|年)/)[1];else rest.push(v);}
    else if(k[0]==='#'){const n=Number(v);if(Number.isFinite(n))o[k.slice(1)]=n;else rest.push(v);}else if(k[0]==='=')o[k.slice(1)]={text:String(v)};else o[k]=v;});
  if(rest.length)o.note=[o.note,...rest].filter(Boolean).join('／');return o;}
export class UnsupportedWorld extends Error{}
export function migrate(raw){
  if(!raw||typeof raw!=='object'||raw.format!==FORMAT)throw new UnsupportedWorld('この工房の作品データではありません');
  if(!Number.isInteger(raw.schemaVersion)||raw.schemaVersion>SCHEMA_VERSION)throw new UnsupportedWorld('新しい版で作られた作品です。この版では開かず、データはそのまま残します');
  const base=newWorld(),w={...base,...structuredClone(raw)};w.meta={...base.meta,...raw.meta};w.setup={...base.setup,...raw.setup};
  const fix=(field,r)=>{if(!('use'in r))r.use=r.enabled===false?'parked':'active';delete r.enabled;if(Array.isArray(r.rows))r.rows=r.rows.map(x=>Array.isArray(x)?rowV1(field,x):x);return r;};
  w.settings=(Array.isArray(raw.settings)?w.settings:[]).filter(s=>s&&typeof s.field==='string').map(s=>({id:s.id||uid('s'),scope:null,era:null,state:'set',...fix(s.field,s)}));
  for(const[id,e]of Object.entries(w.entities||{})){Object.assign(e,{id,use:e.use||'active',template:e.template??null,parent:e.parent??null,links:e.links||[],scope:e.scope||[],era:e.era||[],fields:e.fields||{},memo:e.memo||''});for(const[k,r]of Object.entries(e.fields))e.fields[k]={state:'set',...fix(k,r)};}
  w.schemaVersion=SCHEMA_VERSION;w.rev=Number.isInteger(raw.rev)?raw.rev:0;return w;
}
export const scopeList=w=>Object.values(w.entities).filter(e=>SCOPE_TYPES.includes(e.type));
