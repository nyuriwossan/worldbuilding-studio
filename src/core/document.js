// 設定資料の組み立て。まとめ画面・Markdown・テキスト・AIへの依頼文は、どれもここで作った同じ中身を使う。
// 載せるのは作者が決めたことだけ。候補の意味・ヒント・計算した目安・登録のメモは入れない。
import {TYPES,HOME,SCOPE_TYPES} from './dict.js';
import {getRec,isActive,hasValue,filledRows,linksOf} from './model.js';
import {valueText,rowText} from './text.js';
import {useOf,loreOf,useText,loreText,LORE_ASK} from './purpose.js';
export const NONAME='まだ名前のない世界';
export const worldName=w=>(w.settings||[]).find(s=>s.field==='foundation.name'&&!s.scope&&!s.era&&isActive(s)&&(s.state||'set')==='set')?.text?.trim()||'';
// 作品名：一覧で見分けるための名前。付けていなければ世界の名前を使う
export const workTitle=w=>w.meta?.title?.trim()||worldName(w)||NONAME;
// 基本で選んだこと
export function setupRows(w,dict){
  const s=w.setup,D=dict.setup,lv=a=>a.filter(v=>v!=='free').map(v=>D.levels.find(l=>l.n===v)?.label||D.levelSpecial.find(l=>l.id===v)?.label).filter(Boolean).join('、'),same=s.era.length===s.tech.length&&s.era.every(v=>s.tech.includes(v));
  return[['ジャンル',D.modes.filter(x=>s.modes.includes(x.id)).map(x=>x.label).join('、')],...(same?[['文明水準',lv(s.era)]]:[['時代の雰囲気',lv(s.era)],['技術水準',lv(s.tech)]]),['舞台の広さ',s.scale&&s.scale!=='free'?D.scales.find(x=>x.id===s.scale)?.label:''],['特殊な要素',s.specials.join('、')],['補足',s.note.trim()]].filter(x=>x[1]);
}
// 選んだ国や地域に関わる登録。含まれる場所と、含んでいる場所の両方をたどる
export function around(w,targets){
  const E=w.entities,o=new Set();for(const t of targets){if(!E[t])continue;o.add(t);let p=E[t].parent;while(p&&E[p]&&!o.has(p)){o.add(p);p=E[p].parent;}
    const down=[t];while(down.length){const x=down.pop();for(const e of Object.values(E))if(e.parent===x&&!o.has(e.id)){o.add(e.id);down.push(e.id);}}}
  return o;
}
/* opt.cats: 載せるカテゴリのID（nullなら全部）／opt.targets: 載せる国・地域など（空なら全部）／opt.common: 世界共通の設定も載せる */
export function buildDoc(w,dict,{cats=null,targets=[],common=true}={}){
  const E=w.entities,live=id=>!id||!!E[id]&&isActive(E[id]),pick=targets.filter(live),near=pick.length?around(w,pick):null,all=!near||common,nm=id=>E[id]?.name||'';
  const places=e=>linksOf(w,e.id).map(l=>l.id).filter(i=>SCOPE_TYPES.includes(E[i]?.type));
  const shown=e=>{if(!isActive(e))return false;if(!near||near.has(e.id))return true;
    if(e.type==='nation'||e.type==='place')return false;
    if(SCOPE_TYPES.includes(e.type)){const p=places(e);return p.some(i=>near.has(i))||common&&!p.length;}
    return e.scope.length?e.scope.some(i=>near.has(i)):common;};
  const at=new Map();for(const s of w.settings){const k=[s.field,s.scope||'',s.era||''].join('|');if(!at.has(k))at.set(k,s);}
  const inc=new Set(Object.values(E).filter(shown).map(e=>e.id)),todo=[],secs=[];
  const row=(f,r,where)=>{if(!r||r.use==='parked')return null;if(r.use==='blocked')return{f,label:f.label,text:'適用しない（上位の設定を使わない）',rows:[]};
    if(r.state==='undecided'){todo.push({where,cat:dict.catOf.get(f.id),label:f.label});return null;}if(r.state==='set'&&!hasValue(r))return null;
    let t=r.state==='set'&&f.columns&&filledRows(r).length?filledRows(r).map(x=>rowText(w,f,x).map(([c,v])=>[c.label,v])):[];
    if(t.length&&t.every(x=>x.length===1&&x[0][0]===f.columns[0].label))t=[];// 名前だけの表は、一行に並べる
    return{f,label:f.label+(r.merge==='add'?'（上位の設定に加えて）':''),text:t.length?[r.free?.trim(),r.text?.trim()].filter(Boolean).join('、'):valueText(w,dict,f,r),rows:t};};
  for(const c of dict.cats){
    if(cats&&!cats.includes(c.id))continue;
    const fs=c.subs.flatMap(s=>s.fields),groups=[],add=(title,rows)=>{rows=rows.filter(Boolean);if(rows.length)groups.push({title,rows});return rows.length;};
    const set=(sc,er,where)=>fs.filter(f=>!f.entity&&!(!sc&&!er&&['foundation.name','foundation.concept'].includes(f.id))).map(f=>row(f,at.get([f.id,sc||'',er||''].join('|')),where));
    if(all)add('',set(null,null,''));
    const pairs=[...new Set(w.settings.filter(s=>(s.scope||s.era)&&dict.catOf.get(s.field)===c&&live(s.scope)&&live(s.era)&&(s.scope?inc.has(s.scope):all)).map(s=>(s.scope||'')+'~'+(s.era||'')))];
    for(const p of pairs){const[sc,er]=p.split('~'),n=[sc&&nm(sc),er&&nm(er)].filter(Boolean).join('・');add(n+'では',set(sc||null,er||null,n));}
    const only={};for(const e of Object.values(E)){if(HOME[e.type]!==c.id||!inc.has(e.id))continue;
      const names=a=>a.filter(live).map(nm).join('、'),ln=linksOf(w,e.id).filter(l=>isActive(E[l.id])),t=(label,text)=>text?{label,text,rows:[]}:null;
      const n=add(`${TYPES[e.type]}：${e.name}`,[t(e.type==='organization'||e.type==='faith'?'上位':'含まれる場所',e.parent&&live(e.parent)?nm(e.parent):''),t('使われる場所・人々',names(e.scope)),t('時代',names(e.era)),...(dict.byEntity[e.type]||[]).map(f=>row(f,e.fields[f.id],e.name)),t('つながり',ln.map(l=>nm(l.id)+(l.kind?`（${l.kind}）`:'')).join('、'))]);
      if(!n)(only[e.type]??=[]).push(e.name);}
    add('',Object.entries(only).map(([k,l])=>({label:TYPES[k],text:l.join('、'),rows:[]})));// 名前だけの登録は、一行にまとめる
    if(groups.length)secs.push({id:c.id,label:c.label,groups});
  }
  const cf=dict.fields.get('foundation.concept'),cr=getRec(w,cf,{});let lead='';if(all&&cr&&isActive(cr)){if(cr.state==='undecided')todo.unshift({where:'',cat:dict.catOf.get(cf.id),label:cf.label});else if(cr.state==='set')lead=cr.text?.trim()||'';}
  const head=all?setupRows(w,dict):[],name=worldName(w);
  return{name,partial:!!cats||!!near,title:name||w.meta?.title?.trim()||NONAME,lead,head,sections:secs,todo,included:inc,empty:!name&&!lead&&!head.length&&!secs.length&&!todo.length};
}
/* ---------- 文章にする ---------- */
// 作者の書いた記号が、見出しや強調に化けないようにする
const md=s=>String(s).replace(/[\\`*_<\[\]]/g,'\\$&').replace(/^(\s*)(#+|[>+-]|\d+[.)])(?=\s)/gm,(m,a,b)=>a+(/\d/.test(b)?b.slice(0,-1)+'\\'+b.slice(-1):'\\'+b));
const one=s=>String(s).replace(/\s*\n\s*/g,' ').trim(),lines=(s,ind)=>String(s).replace(/\r\n?/g,'\n').split('\n').map(x=>x.trimEnd()).join('\n'+ind);
const todoText=x=>[x.where,x.label].filter(Boolean).join('：');
export function toMarkdown(d,{level=1,todo=true,title=true}={}){
  const h=n=>'#'.repeat(level+n),o=[],item=r=>{const a=`- **${md(one(r.label))}**`,t=r.text?'：'+lines(md(r.text),'  '):'';return[a+t,...r.rows.map(x=>'  - '+x.map(([l,v])=>`${md(one(l))}：${md(one(v))}`).join('／'))].join('\n');};
  if(title)o.push(`${h(0)} ${md(one(d.title))}`);if(d.lead)o.push(lines(md(d.lead),''));if(d.head.length)o.push(d.head.map(([a,b])=>item({label:a,text:b,rows:[]})).join('\n'));
  for(const s of d.sections){o.push(`${h(1)} ${s.label}`);for(const g of s.groups){if(g.title)o.push(`${h(2)} ${md(one(g.title))}`);o.push(g.rows.map(item).join('\n'));}}
  if(todo&&d.todo.length)o.push(`${h(1)} まだ決めていないこと`,d.todo.map(x=>'- '+md(one(todoText(x)))).join('\n'));
  return o.join('\n\n')+'\n';
}
export function toText(d,{todo=true}={}){
  const o=[],item=r=>[`・${one(r.label)}${r.text?'：'+lines(r.text,'　　'):''}`,...r.rows.map(x=>'　　- '+x.map(([l,v])=>`${one(l)}：${one(v)}`).join('／'))].join('\n');
  o.push(one(d.title)+'\n'+'='.repeat(Math.min(40,Math.max(8,[...one(d.title)].length*2))));if(d.lead)o.push(lines(d.lead,''));if(d.head.length)o.push(d.head.map(([a,b])=>item({label:a,text:b,rows:[]})).join('\n'));
  for(const s of d.sections)o.push(`■ ${s.label}\n\n`+s.groups.map(g=>(g.title?`【${one(g.title)}】\n`:'')+g.rows.map(item).join('\n')).join('\n\n'));
  if(todo&&d.todo.length)o.push('■ まだ決めていないこと\n\n'+d.todo.map(x=>'・'+one(todoText(x))).join('\n'));
  return o.join('\n\n')+'\n';
}
/* ---------- AIへの依頼文 ---------- */
export const ASKS=[
  {id:'organize',label:'整理する',desc:'並べ直し、食い違いと分かりにくい所を知らせてもらう',text:'【整理】確定設定を、読みやすい順に並べ直してください。意味は変えず、分かりにくい所と、食い違って見える所を別に挙げてください。'},
  {id:'fill',label:'足りないところを補う',desc:'まだ書いていないことの案を、いくつか出してもらう',text:'【補完】書かれていない事柄のうち、この世界を使ううえで先に決めたほうがよいものを選び、それぞれに方向の違う案を2〜3個出してください。'},
  {id:'grow',label:'発展させる',desc:'暮らしの場面、対立、物語の種を出してもらう',text:'【発展】確定設定どうしの組み合わせから生まれる、暮らしの場面・人々の利害の対立・物語の種を挙げてください。どの確定設定から考えたかも添えてください。'}];
export function toRequest(d,{asks=['fill'],extra='',todo=true,accepted=[],use='',useNote='',lore='',loreNote=''}={}){
  const U=useOf(use,useNote),R=loreOf(lore,loreNote),say=s=>md(one(s));
  const o=['# 依頼',`これは、作者が作っている創作世界「${md(one(d.title))}」の設定です。下の「頼みたいこと」に沿って、手伝ってください。`,'## 守ってほしいこと',
   ['「確定設定」は、作者が決めたことです。書き換えたり、省いたり、別の意味に言い換えたりしないでください。',
    '確定設定に書かれていないことは、まだ決まっていません。よくある設定で埋めて、決まったこととして扱わないでください。',
    'あなたが新しく考えたことは、すべて「補完案」と明記し、確定設定とは別の欄に書いてください。採用するかどうかは作者が決めます。',
    '確定設定どうしが食い違って見えても、直さずに、どこが食い違うかだけを知らせてください。作者が意図している場合があります。',
    '「存在しない」は、無いと決めたという意味です。「適用しない」は、その土地や時代では、上位の設定を使わないと決めたという意味です。',
    ...(todo&&d.todo.length?['「まだ決めていないこと」は、作者が保留にしている事柄です。勝手に決めず、案を出すときも「補完案」としてください。']:[]),
    ...(accepted.length?['「承知のうえの食い違い」は、作者がわざと残しているものです。誤りとして扱わないでください。']:[])].map(x=>'- '+x).join('\n'),
   '## 頼みたいこと',[...ASKS.filter(a=>asks.includes(a.id)).map(a=>a.text),...(R?[LORE_ASK]:[]),...(extra.trim()?[md(extra.trim())]:[])].map((x,i)=>`${i+1}. ${lines(x,'   ')}`).join('\n')||'1. この設定を読み、作者が次に決めるとよいことを質問してください。',
   ...(U?['## 利用目的',useText(U,say)]:[]),...(R?['## ロアブックの作り方',loreText(R,say)]:[]),
   '## 答え方',['確定設定（言い換えずに使ったもの）','補完案（関係する確定設定と、採用すると変わることを一行ずつ添える）',...(R?['ロアブック（ほかの文章と混ぜず、ここだけを写して使えるようにする）']:[]),'作者に確かめたいこと'].map((x,i)=>`${i+1}. ${x}`).join('\n'),'## 確定設定'];
  if(d.partial)o.push('ここに載せたのは、設定の一部です。ほかにも決めたことがあるかもしれません。');
  const body=toMarkdown(d,{level:2,todo:false,title:false}).trim(),nm=d.name?`- **世界の名前**：${md(one(d.name))}`:'';o.push([nm,body].filter(Boolean).join('\n\n')||'（まだありません）');
  if(todo&&d.todo.length)o.push('## まだ決めていないこと',d.todo.map(x=>'- '+md(one(todoText(x)))).join('\n'));
  if(accepted.length)o.push('## 承知のうえの食い違い',accepted.map(x=>`- ${md(one([x.where,x.title].filter(Boolean).join('：')))}${x.note?`（作者のメモ：${md(one(x.note))}）`:''}`).join('\n'));
  return o.join('\n\n')+'\n';
}
// ファイル名に使えない文字を除く
export function fileName(title,suffix,ext,date=null){const t=String(title).replace(/[\\/:*?"<>|#%&{}$!'`@+=\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g,' ').replace(/\s+/g,' ').replace(/^[.\s]+|[.\s]+$/g,'');const s=[...t].slice(0,40).join('')||'世界';
  const p=n=>String(n).padStart(2,'0');return`${s}_${suffix}${date?`_${date.getFullYear()}-${p(date.getMonth()+1)}-${p(date.getDate())}`:''}.${ext}`;}
