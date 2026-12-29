// 点検。判定の結果に、作者の対応（意図どおり・あとで）を重ねる。設定は書き換えない。
import {check} from './rules.js';
import {makeView} from './resolve.js';
import {filledRows} from './model.js';
export const LEVELS={A:{label:'矛盾',desc:'決めたことどうしが、そのままでは両立しません。わざとなら「意図どおり」にできます。'},B:{label:'要確認',desc:'理由があれば成り立つ組み合わせです。'},C:{label:'深掘り提案',desc:'決めた設定から広げられる問いです。答えなくても構いません。'}};
const hash=s=>{let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=a*33^c;b=b*31+c|0;}return(a>>>0).toString(36)+(b>>>0).toString(36);};
const val=r=>r?[r.state,r.picks||0,r.free||'',r.text||'',r.num??'',r.unit||'',filledRows(r)]:0;
// 対応したときの値の要約。値が変われば別の文字列になり、もう一度知らせる
function basisOf(v,x){return hash(JSON.stringify([x.detail,x.used.map(u=>[u.field,u.scope,u.era,val(v.resolve(u.field,{entity:u.scope,era:u.era}).record)]),[...x.ents].sort(),x.rule==='B26'?v.world.setup.modes:0]));}
export function review(w,rules){
  const v=makeView(w),R=new Map(rules.map(r=>[r.id,r])),out=check(w,rules).map(x=>{const basis=basisOf(v,x),m=w.marks?.[x.key],same=m&&(!m.basis||m.basis===basis);return{...x,title:R.get(x.rule).title,r:R.get(x.rule),basis,note:m?.note||'',status:same?(m.status==='held'?'held':'ok'):'open',changed:!!m&&!same};});
  const o={A:[],B:[],C:[]};out.forEach(x=>o[x.level].push(x));return{items:out,open:Object.fromEntries(Object.entries(o).map(([k,l])=>[k,l.filter(x=>x.status==='open')])),held:out.filter(x=>x.status==='held'),ok:out.filter(x=>x.status==='ok')};
}
export function setMark(w,x,status,note){w.marks??={};if(!status){delete w.marks[x.key];return;}w.marks[x.key]={status,note:note??w.marks[x.key]?.note??'',basis:x.basis,at:new Date().toISOString()};}
/* 画面の操作では起こらず、読み込んだデータで起こるもの。直すのは、作者が押したときだけ */
export function duplicates(w){const g=new Map();for(const s of w.settings){const k=[s.field,s.scope||'',s.era||''].join('|');g.has(k)?g.get(k).push(s):g.set(k,[s]);}return[...g.values()].filter(l=>l.length>1);}
export function keepOnly(w,id){const s=w.settings.find(x=>x.id===id);if(!s)return;w.settings=w.settings.filter(x=>x===s||!(x.field===s.field&&(x.scope||null)===(s.scope||null)&&(x.era||null)===(s.era||null)));}
export function missing(w){ // 見つからない登録のIDと、使われ方から分かる種類
  const o=new Map(),see=(id,t)=>{if(id&&!w.entities[id]&&(!o.has(id)||t!=='place'))o.set(id,t);};
  for(const s of w.settings){see(s.scope,'place');see(s.era,'era');}
  for(const e of Object.values(w.entities)){see(e.parent,{organization:'organization',faith:'faith'}[e.type]||'place');e.scope.forEach(x=>see(x,'place'));e.era.forEach(x=>see(x,'era'));e.links.forEach(l=>see(l.to,'place'));}
  return[...o].map(([id,type])=>({id,type}));
}
export function remake(w){const l=missing(w);l.forEach((x,i)=>{w.entities[x.id]={id:x.id,type:x.type,name:`名前の分からない登録${l.length>1?i+1:''}`,use:'active',template:null,parent:null,links:[],scope:[],era:[],fields:{},memo:'読み込んだデータで、参照先が見つからなかったもの'};});return l.length;}
export function loops(w){const o=[];for(const e of Object.values(w.entities)){const s=new Set([e.id]);let p=e.parent;while(p&&w.entities[p]&&!s.has(p)){s.add(p);p=w.entities[p].parent;}if(p===e.id)o.push(e);}return o;}
// 依頼文に載せる「承知のうえの食い違い」
export const accepted=(w,rules,dict,doc,cats=null)=>review(w,rules).ok.filter(x=>x.level!=='C'&&(!x.entity||doc.included.has(x.entity))&&(!cats||!x.r.fields.length||x.r.fields.some(f=>cats.includes(dict.catOf.get(f)?.id)))).map(x=>({title:x.title,note:x.note,where:[x.entity,x.era].map(i=>i&&w.entities[i]?.name).filter(Boolean).join('・')}));

