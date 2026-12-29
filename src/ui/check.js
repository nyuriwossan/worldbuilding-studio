// 点検の画面。知らせるだけで、設定は書き換えない。
import {S,change} from './state.js';
import {esc} from './field.js';
import {review,setMark,duplicates,keepOnly,missing,remake,loops,LEVELS} from '../core/review.js';
import {makeView} from '../core/resolve.js';
import {valueText} from '../core/text.js';
import {getRec} from '../core/model.js';
const nm=i=>S.w.entities[i]?.name||'',where=(a,b)=>[a,b].map(i=>i&&nm(i)).filter(Boolean).join('・');
const jump=(f,s,e,l)=>`<button type="button" class="b sm q" data-a="jump" data-f="${f}" data-s="${esc(s||'')}" data-e="${esc(e||'')}">${l}</button>`;
function values(x){
  const v=makeView(S.w),seen=new Set();return x.used.map(u=>{const f=S.dict.fields.get(u.field),k=[u.field,u.scope,u.era].join('|');if(!f||seen.has(k))return'';seen.add(k);
    const r=v.resolve(u.field,{entity:u.scope,era:u.era}).record,w=where(u.scope,u.era);return`<div class="ckv"><span><small>${esc(f.label)}（${esc(w||'世界共通')}）</small><br>${esc(valueText(S.w,S.dict,f,r))||'—'}</span>${jump(u.field,u.scope,u.era,'見に行く')}</div>`;}).join('');
}
// 読み込んだデータでだけ起こるものには、選んで直すための操作を付ける
function repair(x){
  if(x.rule==='A01')return duplicates(S.w).map(l=>{const f=S.dict.fields.get(l[0].field);return`<p><b>${esc(f?.label||l[0].field)}</b>${where(l[0].scope,l[0].era)?`（${esc(where(l[0].scope,l[0].era))}）`:''}</p>${l.map(s=>`<div class="ckv"><span>${f?esc(valueText(S.w,S.dict,f,s))||'（空）':'（辞書にない項目）'}</span><button type="button" class="b sm" data-a="ckkeep" data-v="${esc(s.id)}">こちらを残す</button></div>`).join('')}`;}).join('');
  if(x.rule==='A14')return`<p class="s">仮の名前で登録を作り直すと、書いた内容を失わずに、後から名前を付けたり、付け替えたりできます。</p><button type="button" class="b sm" data-a="ckremake">見つからない登録${missing(S.w).length}件を作り直す</button>`;
  if(x.rule==='A10')return`<p class="s">どれかの「含まれる国・地域」や「上位」を選び直してください。</p>${links(loops(S.w).map(e=>e.id))}`;
  if(x.rule==='B26')return'<div class="row"><a class="b sm q" href="#base">世界の基盤を見る</a></div>';return'';
}
const links=ids=>ids.length?`<div class="row">${ids.slice(0,6).map(i=>`<a class="b sm q" href="#e-${i}">${esc(nm(i))}</a>`).join('')}${ids.length>6?`<span class="s">ほか${ids.length-6}件</span>`:''}</div>`:'';
function card(x){
  const C=x.level==='C',w=where(x.entity,x.era),q=x.r.questions,ctx=f=>f.entity?(S.w.entities[x.entity]?.type===f.entity?{s:x.entity}:null):x.r.subject.startsWith('entity')?{s:null,e:null}:{s:x.entity,e:x.era};
  const next=C?x.r.fields.map(i=>S.dict.fields.get(i)).filter(f=>f&&ctx(f)&&!x.used.some(u=>u.field===f.id)).map(f=>({f,c:ctx(f)})).filter(({f,c})=>!getRec(S.w,f,f.entity?{entity:c.s}:{scope:c.s,era:c.e})):[];
  return`<article class="ck ${x.level}" data-ck="${esc(x.key)}"><p class="lv">${LEVELS[x.level].label}${w?`　<span>${esc(w)}</span>`:''}</p><h4>${esc(x.title)}${x.detail&&x.rule==='A08'?`（${esc(x.detail)}）`:''}</h4>${x.changed?'<p class="tag own">前に対応したあとで、設定が変わりました</p>':''}
  <p>${esc(x.r.reason)}</p>${x.inherited&&x.r.level==='A'?'<p class="s">上位から引き継いだ値を含むため、矛盾ではなく確認として知らせています。</p>':''}${C?'':values(x)}${repair(x)}${x.rule==='A10'?'':links(x.ents)}
  <ul>${q.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${next.length?`<p class="s">書き留めるなら</p><div class="row">${next.map(({f,c})=>jump(f.id,c.s,c.e,esc(f.label))).join('')}</div>`:''}
  ${x.status==='ok'&&!C?`<label class="l">意図のメモ（AIへの依頼文に添えます）<input data-b="cknote" data-v="${esc(x.key)}" data-fk="cn${esc(x.key)}" value="${esc(x.note)}" placeholder="例：禁じられているのは表向きだけ"></label>`:''}
  <div class="row gap">${x.status==='open'?`<button type="button" class="b sm" data-a="mark" data-v="${esc(x.key)}" data-s="ignored">${C?'この提案は見送る':'意図どおりにする'}</button><button type="button" class="b sm q" data-a="mark" data-v="${esc(x.key)}" data-s="held">あとで考える</button>`:`<button type="button" class="b sm" data-a="mark" data-v="${esc(x.key)}" data-s="">もう一度知らせる</button>${x.status==='held'?`<button type="button" class="b sm q" data-a="mark" data-v="${esc(x.key)}" data-s="ignored">${C?'この提案は見送る':'意図どおりにする'}</button>`:''}`}</div></article>`;
}
const fold=(k,label,l)=>l.length?`<section class="gap"><button type="button" class="b sm" data-a="flag" data-v="${k}" aria-expanded="${S.more.has(k)}">${label}（${l.length}）${S.more.has(k)?'を閉じる':'を見る'}</button>${S.more.has(k)?l.map(card).join(''):''}</section>`:'';
export function checkPage(){
  const r=review(S.w,S.dict.rules),o=r.open,part=k=>{if(!o[k].length)return'';const all=k!=='C'||S.more.has('ck-c'),l=all?o[k]:o[k].slice(0,3);return`<section><h3>${LEVELS[k].label}</h3><p class="s">${LEVELS[k].desc}</p>${l.map(card).join('')}${k==='C'&&o[k].length>3?`<p><button type="button" class="b sm q" data-a="flag" data-v="ck-c">${all?'提案を3つに戻す':'ほかの提案も見る'}</button></p>`:''}</section>`;};
  return`<p class="s"><a href="#sheet">まとめ</a> ＞ 点検する</p><h2>点検する</h2><p class="s">決めたことどうしの関係だけを見ます。決めていない項目は、不備として数えません。自動で直すこともありません。</p>
  ${!o.A.length&&!o.B.length?`<p class="panel gap">矛盾や、確かめたい組み合わせは見つかっていません。</p>`:''}${part('A')}${part('B')}${part('C')}
  ${fold('ck-held','あとで考えるもの',r.held)}${fold('ck-ok','意図どおり・見送ったもの',r.ok)}
  <p class="s gap">選んだ候補と数値から判定しています。自由に書いた文章の意味までは読みません。</p>`;
}
const find=k=>review(S.w,S.dict.rules).items.find(x=>x.key===k);
export const note=(k,v)=>{const x=find(k);if(x)change(w=>setMark(w,x,w.marks[k]?.status||'ignored',v),{key:'cn'+k,render:false});};
export const checkActions=({toast})=>({
  mark(t){const x=find(t.dataset.v),s=t.dataset.s;if(!x)return;change(w=>setMark(w,x,s));toast({ignored:x.level==='C'?'この提案を見送りました':'意図どおりとして残しました',held:'「あとで考えるもの」に移しました'}[s]||'もう一度知らせます',true);},
  ckkeep(t){change(w=>keepOnly(w,t.dataset.v));toast('選んだほうを残しました',true);},
  ckremake(){const n=change(w=>remake(w));toast(`${n}件を「名前の分からない登録」として作り直しました`,true);},
});
