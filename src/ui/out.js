// 書き出しの画面。作るのは文章だけで、作品のデータは変えない。
import {S} from './state.js';
import {esc} from './field.js';
import {buildDoc,toMarkdown,toText,toRequest,fileName,workTitle,ASKS} from '../core/document.js';
import {accepted} from '../core/review.js';
import {toJSON} from '../core/io.js';
import {SCOPE_TYPES,TYPES} from '../core/dict.js';
import {isActive} from '../core/model.js';
const FMT=[['md','設定資料（Markdown）','見出しつきの文章。メモアプリやAIへの資料に。'],['txt','設定資料（テキスト）','記号の少ない文章。どこにでも貼れます。'],['ask','AIへの依頼文','整理・補完・発展を頼む文章に、設定を添えます。'],['json','再編集用JSON','この工房で開き直すためのファイル。控えや、別の端末への引っ越しに。']];
const chip=(a,v,l,p)=>`<button type="button" data-a="${a}" data-v="${esc(v)}" data-fk="o${a}${esc(v)}" aria-pressed="${!!p}">${esc(l)}</button>`;
const opt=()=>({cats:S.out.cats,targets:S.out.targets,common:S.out.common});
export function output(){
  const o=S.out,t=workTitle(S.w);if(o.fmt==='json')return{text:toJSON(S.w),name:fileName(t,'再編集用','json',new Date()),mime:'application/json'};
  const d=buildDoc(S.w,S.dict,opt());
  if(o.fmt==='ask')return{d,text:toRequest(d,{asks:o.asks,extra:o.extra,todo:o.todo,accepted:accepted(S.w,S.dict.rules,S.dict,d,o.cats)}),name:fileName(t,'AIへの依頼文','md'),mime:'text/markdown'};
  return o.fmt==='md'?{d,text:toMarkdown(d,{todo:o.todo}),name:fileName(t,'設定資料','md'),mime:'text/markdown'}:{d,text:toText(d,{todo:o.todo}),name:fileName(t,'設定資料','txt'),mime:'text/plain'};
}
const count=t=>`${[...t].length.toLocaleString()}字`;
export function outRefresh(){const t=output().text;document.querySelector('#outtext').value=t;document.querySelector('#outn').textContent=count(t);}
function range(full){
  const o=S.out,open=S.more.has('out-range'),have=full.sections,ents=Object.values(S.w.entities).filter(e=>SCOPE_TYPES.includes(e.type)&&isActive(e)),sum=[o.cats?`${have.filter(s=>o.cats.includes(s.id)).length}カテゴリ`:'',o.targets.map(i=>S.w.entities[i]?.name).filter(Boolean).join('・')].filter(Boolean).join('、')||'すべて';
  if(have.length<2&&!ents.length&&!full.todo.length)return'';
  return`<button type="button" class="b sm gap" data-a="flag" data-v="out-range" aria-expanded="${open}">載せる範囲：${esc(sum)}${open?'（閉じる）':'（選ぶ）'}</button>${open?`<div class="panel gap">${have.length>1?`<b>カテゴリ</b><p class="s">押すと、載せる・載せないが切り替わります。</p><div class="chips">${have.map(s=>chip('ocat',s.id,s.label,!o.cats||o.cats.includes(s.id))).join('')}</div>${o.cats?'<div class="row gap"><button type="button" class="b sm" data-a="ocatall">すべて載せる</button></div>':''}`:''}
  ${ents.length?`<h4>国・地域・種族など</h4><p class="s">選ぶと、それに関わる設定だけに絞ります。選ばなければ、すべて載せます。</p><div class="chips">${ents.map(e=>chip('otgt',e.id,`${e.name}（${TYPES[e.type]}）`,o.targets.includes(e.id))).join('')}</div>${o.targets.length?`<div class="chips">${chip('oflag','common','世界共通の設定も載せる',o.common)}</div>`:''}`:''}
  ${full.todo.length?`<h4>未決定にした項目</h4><p class="s">設定とは分けて、最後に項目名だけを並べます。</p><div class="chips">${chip('oflag','todo','「まだ決めていないこと」も載せる',o.todo)}</div>`:''}</div>`:''}`;
}
export function exportPage(){
  const o=S.out,full=buildDoc(S.w,S.dict),r=output(),none=o.fmt!=='json'&&r.d.empty;
  return`<p class="s"><a href="#sheet">まとめ</a> ＞ 書き出す</p><h2>書き出す</h2><p class="s">決めたことだけを書き出します。飛ばした項目は載りません。作品の内容は変わりません。</p>
  <div class="op gap">${FMT.map(([v,l,d])=>`<button type="button" data-a="ofmt" data-v="${v}" data-fk="of${v}" aria-pressed="${o.fmt===v}"><b>${l}</b><span class="s">${d}</span></button>`).join('')}</div>
  ${o.fmt==='ask'?`<h3>頼みたいこと</h3><div class="op">${ASKS.map(a=>`<button type="button" data-a="oask" data-v="${a.id}" data-fk="oa${a.id}" aria-pressed="${o.asks.includes(a.id)}"><b>${a.label}</b><span class="s">${a.desc}</span></button>`).join('')}</div><label class="l">ほかに頼みたいこと<textarea data-b="oextra" data-fk="oextra" placeholder="例：北の国の冬の食事を、もう少し考えたい">${esc(o.extra)}</textarea></label><p class="s">確定した設定を守り、AIの案は「補完案」と分けて書くよう、依頼文の中で頼みます。AIが必ず守るとは限りません。</p>`:''}
  ${o.fmt==='json'?'<p class="s gap">メモ、外してある値、点検での対応も含めて、作品のすべてが入ります。</p>':range(full)}
  ${none?'<p class="empty">この範囲には、まだ決めたことがありません。</p>':`<div class="row gap acts"><button type="button" class="b p" data-native data-a="ocopy">全文コピー</button><button type="button" class="b" data-native data-a="osave">ファイルに保存</button></div><label class="l">書き出す中身（<span id="outn">${count(r.text)}</span>）<textarea id="outtext" readonly spellcheck="false">${esc(r.text)}</textarea></label>`}`;
}
// 保存。リンクを一度だけ押す形にする
export function saveFile(name,mime,text){const u=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}
export async function copyText(text,box){
  try{await navigator.clipboard.writeText(text);return true;}catch{}
  const b=box||document.createElement('textarea');if(!box){b.value=text;b.style.cssText='position:fixed;opacity:0';document.body.append(b);}b.focus({preventScroll:true});b.select();b.setSelectionRange?.(0,text.length);let ok=false;try{ok=document.execCommand('copy');}catch{}if(!box)b.remove();return ok;
}
export const outActions=({render,toast})=>({
  ofmt(t){S.out.fmt=t.dataset.v;render();},
  oask(t){const o=S.out,v=t.dataset.v;o.asks=o.asks.includes(v)?o.asks.filter(x=>x!==v):[...o.asks,v];render();},
  ocat(t){const o=S.out,v=t.dataset.v,all=buildDoc(S.w,S.dict).sections.map(s=>s.id),c=o.cats||all;o.cats=c.includes(v)?c.filter(x=>x!==v):[...c,v];if(all.every(x=>o.cats.includes(x)))o.cats=null;render();},ocatall(){S.out.cats=null;render();},
  otgt(t){const o=S.out,v=t.dataset.v;o.targets=o.targets.includes(v)?o.targets.filter(x=>x!==v):[...o.targets,v];if(!o.targets.length)o.common=true;render();},
  oflag(t){const v=t.dataset.v;S.out[v]=!S.out[v];render();},
  async ocopy(){const t=output().text,ok=await copyText(t,document.querySelector('#outtext'));toast(ok?`全文をコピーしました（${count(t)}）`:'コピーできませんでした。下の文章を長押しして、「すべてを選択」からコピーしてください');},
  osave(){const r=output();saveFile(r.name,r.mime,r.text);toast(`「${r.name}」を保存します。始まらないときは、全文コピーを使ってください`);},
});
