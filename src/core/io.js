// JSONの書き出し・読み込み。読み込みは、形を確かめ、危険な値を通さず、取り込めないものは黙って捨てずに理由を返す。
import {FORMAT,SCHEMA_VERSION,migrate,uid,UnsupportedWorld} from './model.js';
import {TYPES} from './dict.js';
import {workTitle} from './document.js';
import {duplicates,missing,loops} from './review.js';
export const BACKUP='worldbuilding-studio.backup',BACKUP_VERSION=1,MAX_BYTES=20e6;
export const toJSON=w=>JSON.stringify(w,null,1);
export const toBackup=(list,at=new Date())=>JSON.stringify({format:BACKUP,formatVersion:BACKUP_VERSION,exportedAt:at.toISOString(),worlds:list},null,1);
const ID=/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,119}$/,BAD=new Set(['__proto__','constructor','prototype']);
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),str=x=>typeof x==='string',okId=x=>str(x)&&ID.test(x)&&!BAD.has(x),fin=x=>typeof x==='number'&&Number.isFinite(x);
const STATE=['set','absent','undecided'],USE=['active','blocked','parked'],ORIGIN=['author','draw','preset','suggestion','import'];
export class ImportError extends Error{}
/* 一つの作品を確かめて、使える形にする。fixes=直した点、drops=取り込めないもの、notes=知らせておくこと */
export function readWorld(raw,dict){
  if(!obj(raw))throw new ImportError('作品データの形をしていません');
  for(const[k,t]of[['settings',Array.isArray],['entities',obj],['meta',obj],['setup',obj]])if(raw[k]!==undefined&&!t(raw[k]))throw new ImportError(`「${k}」の形が正しくありません。書き出したときの状態から変わっている可能性があります`);
  let w;const src={...raw,settings:raw.settings||[],entities:raw.entities||{}};
  // 移行の前に、形の壊れた記録を分けておく
  const drops=[],fixes=[],notes=[],drop=(where,why)=>drops.push({where,why});
  src.settings=src.settings.filter((s,i)=>obj(s)&&okId(s.field)||(drop(`設定の${i+1}件目`,'どの項目の設定か分かりません'),false));
  const ents={};for(const[id,e]of Object.entries(src.entities)){if(!obj(e)||!Object.hasOwn(TYPES,e.type))drop(`登録「${obj(e)&&str(e.name)?e.name:id}」`,'種類が分かりません');else ents[id]={...e,links:Array.isArray(e.links)?e.links:[],scope:Array.isArray(e.scope)?e.scope:[],era:Array.isArray(e.era)?e.era:[],fields:obj(e.fields)?Object.fromEntries(Object.entries(e.fields).filter(([k,r])=>okId(k)&&obj(r)||(drop(`登録「${e.name}」の項目`,'形が正しくありません'),false))):{}};}
  src.entities=ents;
  try{w=migrate(src);}catch(e){throw e instanceof UnsupportedWorld?new ImportError(e.message):new ImportError('データの形が壊れていて、開けませんでした');}
  if(raw.schemaVersion<SCHEMA_VERSION)notes.push('前の版で作られた作品です。いまの形に直して取り込みます。元のファイルは変わりません。');
  // IDは画面の部品にも使うので、決まった文字だけを通す。合わないものは付け直し、参照もそろえる
  const map=new Map();for(const id of Object.keys(w.entities))if(!okId(id))map.set(id,uid('e'));
  if(map.size){w.entities=Object.fromEntries(Object.entries(w.entities).map(([k,e])=>{const id=map.get(k)||k;return[id,{...e,id}];}));fixes.push(`使えない文字を含む内部番号${map.size}件を付け直しました`);}
  const ref=x=>str(x)?map.get(x)||(okId(x)?x:null):null;
  const text=(o,k)=>{if(o[k]===undefined||o[k]===null){delete o[k];return;}if(!str(o[k]))o[k]=fin(o[k])?String(o[k]):'';};
  const name=(f,e)=>(e?`「${e.name}」の`:'')+(dict.fields.get(f)?.label||f);
  const rec=(r,f,e)=>{
    if(!STATE.includes(r.state)){drop(name(f,e),'設定の状態が分かりません');return false;}if(!USE.includes(r.use)){r.use='active';}
    if(r.origin!==undefined&&!ORIGIN.includes(r.origin))r.origin='import';for(const k of['free','text','unit','note'])text(r,k);
    if(r.num!=null&&!fin(r.num)){const n=Number(r.num);if(str(r.num)&&r.num.trim()&&Number.isFinite(n))r.num=n;else{drop(name(f,e),'数字として読めない値がありました');delete r.num;}}
    if(r.picks!==undefined){if(!Array.isArray(r.picks)){drop(name(f,e),'選んだ候補の形が正しくありません');delete r.picks;}else{const p=[...new Set(r.picks.filter(okId))];if(p.length<r.picks.length)drop(name(f,e),'読めない候補がありました');r.picks=p;}}
    if(!r.picks)delete r.labels;else if(r.labels!==undefined)r.labels=obj(r.labels)?Object.fromEntries(Object.entries(r.labels).filter(([k,v])=>okId(k)&&str(v))):{};
    if(r.rows!==undefined){if(!Array.isArray(r.rows)){drop(name(f,e),'表の形が正しくありません');delete r.rows;}else r.rows=r.rows.map((x,i)=>{if(!obj(x)){drop(`${name(f,e)}の${i+1}行目`,'行の形が正しくありません');return null;}
      return Object.fromEntries(Object.entries(x).flatMap(([k,v])=>{if(!okId(k))return[];if(v==null||str(v)||fin(v))return[[k,v]];
        if(obj(v)){if('id'in v){const id=ref(v.id);return id?[[k,{id}]]:[];}if('text'in v)return str(v.text)?[[k,{text:v.text}]]:[];if('n'in v)return[[k,{n:fin(v.n)?v.n:null,cur:v.cur?ref(v.cur)||'':'',unit:str(v.unit)?v.unit:'',...(str(v.was)?{was:v.was}:{})}]];}
        drop(`${name(f,e)}の${i+1}行目`,'読めない欄がありました');return[];}));}).filter(Boolean);}
    if(r.locked!==undefined&&typeof r.locked!=='boolean')delete r.locked;if(!['add','replace',undefined].includes(r.merge))delete r.merge;return true;};
  const ids=new Set();w.settings=w.settings.filter(s=>{for(const k of['scope','era']){if(s[k]!=null){const v=ref(s[k]);if(!v){drop(name(s.field),'どの場所・時代の設定か分かりません');return false;}s[k]=v;}else s[k]=null;}if(!okId(s.id)||ids.has(s.id))s.id=uid('s');ids.add(s.id);return rec(s,s.field);});
  for(const e of Object.values(w.entities)){e.name=str(e.name)&&e.name.trim()?e.name:'名前のない'+TYPES[e.type];e.use=e.use==='parked'?'parked':'active';e.template=okId(e.template)?e.template:null;e.parent=e.parent==null?null:ref(e.parent);e.memo=str(e.memo)?e.memo:'';
    e.scope=[...new Set(e.scope.map(ref).filter(Boolean))];e.era=[...new Set(e.era.map(ref).filter(Boolean))];e.links=e.links.filter(obj).map(l=>({...l,to:ref(l.to),kind:str(l.kind)?l.kind:''})).filter(l=>l.to&&l.to!==e.id);
    for(const[k,r]of Object.entries(e.fields))if(!rec(r,k,e))delete e.fields[k];}
  const D=dict.setup,s=w.setup,lv=a=>Array.isArray(a)?[...new Set(a.filter(v=>D.levels.some(l=>l.n===v)||D.levelSpecial.some(l=>l.id===v)))]:[];
  w.setup={...s,modes:Array.isArray(s.modes)?[...new Set(s.modes.filter(v=>D.modes.some(m=>m.id===v)))]:[],era:lv(s.era),tech:lv(s.tech),specials:Array.isArray(s.specials)?[...new Set(s.specials.filter(str))]:[],scale:D.scales.some(x=>x.id===s.scale)?s.scale:'',density:[1,2,3].includes(s.density)?s.density:1,method:['easy','free','full'].includes(s.method)?s.method:'',note:str(s.note)?s.note:''};
  for(const k of['title','memo','createdAt','updatedAt'])if(!str(w.meta[k]))w.meta[k]='';
  w.marks=obj(w.marks)?Object.fromEntries(Object.entries(w.marks).filter(([k,m])=>!BAD.has(k)&&obj(m)&&['ignored','held','resolved'].includes(m.status)).map(([k,m])=>[map.size?k.split('@').map(x=>map.get(x)||x).join('@'):k,{...m,note:str(m.note)?m.note:'',basis:str(m.basis)?m.basis:''}])):{};
  w.outputs=Array.isArray(w.outputs)?w.outputs.filter(obj):[];w.ext=obj(w.ext)?w.ext:{};w.dictionaryVersion=str(w.dictionaryVersion)?w.dictionaryVersion:'';if(!okId(w.id))w.id=uid('w');
  const unk=w.settings.filter(x=>!dict.fields.has(x.field)).length+Object.values(w.entities).reduce((n,e)=>n+Object.keys(e.fields).filter(k=>!dict.fields.has(k)).length,0);
  if(unk)notes.push(`いまの辞書にない項目が${unk}件あります。画面には出ませんが、消さずに残します。`);
  const m=missing(w).length,d=duplicates(w).length,l=loops(w).length;if(m)notes.push(`見つからない登録を指しているところがあります（${m}件）。取り込んだ後、「点検」で直せます。`);if(d)notes.push(`同じ項目が二重に入っているところがあります（${d}件）。取り込んだ後、「点検」で選べます。`);if(l)notes.push('親子の関係が輪になっている登録があります。取り込んだ後、「点検」で確かめられます。');
  return{world:w,title:workTitle(w),settings:w.settings.length,entities:Object.keys(w.entities).length,updatedAt:str(raw.meta?.updatedAt)?raw.meta.updatedAt:'',drops,fixes,notes};
}
// 貼り付けた文章からも読めるように、前後の囲み（```json など）を外す
export function parse(text,dict){
  if(!str(text)||!text.trim())throw new ImportError('中身がありません');if(text.length>MAX_BYTES)throw new ImportError('ファイルが大きすぎます（20MBまで）');
  let t=text.replace(/^\ufeff/,'').trim();const f=t.match(/^```[a-z]*\s*\n([\s\S]*?)\n?```$/i);if(f)t=f[1];
  let raw;try{raw=JSON.parse(t);}catch{throw new ImportError(/^\s*[{[]/.test(t)?'JSONとして読めませんでした。途中で切れているか、一部が書き換わっている可能性があります':'JSONではありません。この工房で「再編集用JSON」として書き出したファイルを選んでください');}
  if(raw?.format===BACKUP){if(!Number.isInteger(raw.formatVersion)||raw.formatVersion>BACKUP_VERSION)throw new ImportError('新しい版で作られたバックアップです。工房を開き直して、最新の版で試してください');if(!Array.isArray(raw.worlds))throw new ImportError('バックアップの中に作品がありません');
    const items=raw.worlds.map((x,i)=>{try{return readWorld(x,dict);}catch(e){return{error:e instanceof ImportError?e.message:'データの形が壊れています',title:str(x?.meta?.title)&&x.meta.title||`${i+1}つめの作品`};}});
    if(!items.length)throw new ImportError('バックアップの中に作品がありません');return{kind:'backup',at:str(raw.exportedAt)?raw.exportedAt:'',items};}
  if(raw?.format!==FORMAT)throw new ImportError('この工房の作品データではありません');
  return{kind:'world',items:[readWorld(raw,dict)]};
}
/* 取り込む。すでにある作品には上書きせず、中身が違えば別の作品として足す */
const same=(a,b)=>{const k=x=>{const w=migrate(x);return JSON.stringify({...w,rev:0,dictionaryVersion:'',meta:[w.meta.title||'',w.meta.memo||'']});};try{return k(a)===k(b);}catch{return false;}};
export async function bring(store,worlds){
  const have=new Map((await store.list()).map(w=>[w.id,w])),o={added:[],same:[]};
  for(const x of worlds){const w=structuredClone(x),cur=have.get(w.id);if(cur&&same(cur,w)){o.same.push(w);continue;}
    if(cur){w.meta.copiedFrom=w.id;w.id=uid('w');w.meta.title=`${workTitle(w)}（読み込み）`;}w.rev=1;await store.add(w);have.set(w.id,w);o.added.push(w);}
  return o;
}
export function duplicate(w){const n=structuredClone(w),t=new Date().toISOString();n.id=uid('w');n.rev=0;n.meta={...n.meta,title:`${workTitle(w)}（写し）`,copiedFrom:w.id,createdAt:t,updatedAt:t};return n;}
