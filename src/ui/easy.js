// かんたん設計。8つの問いを一画面に並べる。値の入る先は、ほかの設計方法と同じ項目。
import {S} from './state.js';
import {fits,leading} from '../core/dict.js';
import {getRec,isActive,ofType} from '../core/model.js';
import {LEVELS,SPECIALS,SPECIES,levelSplit,plainSpecies} from '../core/easy.js';
import {esc,ctxKey,moreBtn} from './field.js';
import {atlas,methodBar,sheet,hasSheet} from './views.js';
const F=id=>S.dict.fields.get(id),on=k=>S.more.has(k);
const chip=(a,v,l,p,x='')=>`<button type="button" data-a="${a}" data-v="${esc(v)}" data-fk="z${a}${esc(v)}" aria-pressed="${!!p}" ${x}>${esc(l)}</button>`;
const flag=(k,open,close)=>`<button type="button" class="b sm" data-a="flag" data-v="${k}">${on(k)?close:open}</button>`;
const q=(t,s,body)=>`<section class="ez"><h3>${t}</h3><p class="s">${s}</p>${body}</section>`;
// 辞書の項目につながる入力。外してある値は、黙って書き換えずに知らせる
function box(id,body){const f=F(id),r=getRec(S.w,f,{});return`<div class="f ezf" data-k="${ctxKey(f,{})}">${r&&!isActive(r)?`<p class="s">「${esc(f.label)}」は、一時的に外してあります。</p><button type="button" class="b sm" data-a="use">使う状態に戻す</button>`:body(f,r)}</div>`;}
const free=(r,ph)=>`<label class="l">自由に書く<input data-b="free" data-fk="zfree${ph}" value="${esc(r?.free)}" placeholder="${ph}"></label>`;
function picks(f,r,extra=''){
  const s=S.w.setup,lead=new Set(leading(f,s)),sel=x=>r?.state==='set'&&r.picks?.includes(x.id),l=f.options.filter(x=>sel(x)||fits(f,x,s)&&(lead.has(x)||on('rep:'+f.id))),rest=f.options.filter(x=>!sel(x)&&fits(f,x,s)&&!lead.has(x)).length,why=on('why:'+f.id);
  return`<div class="${why?'op':'chips'}">${l.map(x=>`<button type="button" data-a="pick" data-v="${x.id}" data-fk="z${x.id}" aria-pressed="${!!sel(x)}"><b>${esc(x.label)}</b>${why?`${x.mean?`<span class="mean">${esc(x.mean)}</span>`:''}<span class="hint">${esc(x.hint)}</span>`:''}</button>`).join('')}${extra}</div><div class="row gap">${rest?moreBtn(f,rest).replace(/^<div class="row">|<\/div>$/g,''):''}${l.length?flag('why:'+f.id,'説明も見る','説明をたたむ'):''}</div>`;
}
function levels(){
  const s=S.w.setup,D=S.dict.setup,lab=v=>D.levels.find(l=>l.n===v)?.label||D.levelSpecial.find(l=>l.id===v)?.label;
  if(levelSplit(S.w))return`<p class="panel">時代の雰囲気（${s.era.map(lab).join('、')||'まだ'}）と、技術水準（${s.tech.map(lab).join('、')||'まだ'}）を別々に決めてあります。変えるときは、<a href="#base">基本</a>で選べます。</p>`;
  const all=[...D.levels.map(l=>l.n),'mixed'];return`<div class="chips">${all.filter(v=>on('lv')||LEVELS.includes(v)||s.era.includes(v)).map(v=>chip('ezlevel',v,lab(v),s.era.includes(v))).join('')}</div><div class="row gap">${flag('lv',`ほかの候補も見る（${all.filter(v=>!LEVELS.includes(v)&&!s.era.includes(v)).length}）`,'代表的な候補だけ見る')}</div>`;
}
function species(){
  const T=S.dict.species.filter(t=>t.id!=='original'&&(fits({},t,{modes:S.w.setup.modes})||plainSpecies(S.w,t))),show=T.filter(t=>on('sp')||SPECIES.includes(t.id)||plainSpecies(S.w,t)),plain=new Set(T.map(t=>plainSpecies(S.w,t)?.id)),own=ofType(S.w,'species').filter(e=>!plain.has(e.id)),rest=T.length-show.length;
  return`<div class="chips">${show.map(t=>{const e=plainSpecies(S.w,t);return chip('ezsp',t.id,t.label,e&&isActive(e));}).join('')}${own.map(e=>chip('ezsp2',e.id,e.name,isActive(e))).join('')}</div>${rest||on('sp')?`<div class="row gap">${flag('sp',`ほかの候補も見る（${rest}）`,'代表的な候補だけ見る')}</div>`:''}
  <label class="l" for="zsp">自由に書く</label><div class="add"><input id="zsp" data-fk="zsp" placeholder="例：霧を食べる人々"><button type="button" class="b" data-a="ezspadd">足す</button></div>`;
}
export function outHTML(){return hasSheet()?sheet():'<p class="empty">上で何か一つ決めると、ここに設定資料ができていきます。</p>';}
export function easy(){
  const s=S.w.setup,D=S.dict.setup,none=getRec(S.w,F('magic.exists'),{})?.state==='absent',real=!fitsAny(F('magic.exists'));
  return`<h2>かんたん設計</h2><p>答えたいところだけで構いません。この一画面で、基本の設定資料になります。</p>${methodBar()}
  ${q('世界の名前','あとで変えられます。名前のない世界のままでも構いません。',box('foundation.name',(f,r)=>`<input data-b="text" data-fk="zname" aria-label="世界の名前" value="${esc(r?.text)}"><div class="row gap"><button type="button" class="b sm" data-a="names" data-v="${f.naming}">名前の候補を見る</button></div>`))}
  ${q('どんな世界か、ひとこと','いちばん見せたい景色や、変わったところを一つ。',box('foundation.concept',(f,r)=>`<textarea data-b="text" data-fk="zcon" aria-label="どんな世界か、ひとこと" placeholder="例：灯りを売って暮らす、霧の島">${esc(r?.text)}</textarea>`))}
  ${q('ジャンル','いくつ選んでも構いません。下の候補が、選んだものに合わせて変わります。',`<div class="chips">${D.modes.map(m=>chip('setup',m.id,m.label,s.modes.includes(m.id),'data-k2="modes"')).join('')}</div><label class="l">自由に書く<input data-b="note" data-fk="note" value="${esc(s.note)}" placeholder="例：現代の街に、小さな魔法がある"></label>`)}
  ${q('文明水準','人々の暮らしは、いつごろの感じですか。混ざっていても構いません。',levels()+box('technology.level_note',(f,r)=>`<label class="l">自由に書く<input data-b="text" data-fk="zlv" value="${esc(r?.text)}" placeholder="例：中世風だが、鉄道だけは走っている"></label>`))}
  ${q('舞台','物語で主に描く広さと、土地の姿。',`<h4>広さ</h4><div class="chips">${D.scales.filter(x=>x.id!=='free'||s.scale==='free').map(x=>chip('setup',x.id,x.label,s.scale===x.id,'data-k2="scale"')).join('')}</div><h4>土地の姿</h4>${box('geography.terrain',(f,r)=>picks(f,r)+free(r,'例：干潮のときだけ現れる道'))}`)}
  ${q('主な種族','押したものを「登録」に加えます。もう一度押すと外れます。',species())}
  ${q('魔法・特殊能力','どんな力があり、どのくらい広まっているか。',`${real&&!none?'<p class="s">現実準拠だけを選んでいるので、力の候補は出していません。入れたいときは、ジャンルを足すか、自由に書いてください。</p>':`<h4>力の種類</h4><div class="chips">${D.specials.filter(x=>on('sc')||SPECIALS.includes(x)||s.specials.includes(x)).map(x=>chip('setup',x,x,s.specials.includes(x),'data-k2="specials"')).join('')}</div><div class="row gap">${flag('sc',`ほかの候補も見る（${D.specials.filter(x=>!SPECIALS.includes(x)&&!s.specials.includes(x)).length}）`,'代表的な候補だけ見る')}</div><h4>広まり方</h4>`}${box('magic.exists',(f,r)=>picks(f,r,chip('eznone','x','この世界には無い',none))+(none?'':free(r,'例：歌える人だけが使える')))}`)}
  ${q('世界の雰囲気','暮らしている人が感じている、時代の空気。',box('foundation.tone',(f,r)=>picks(f,r)+free(r,'例：祭りの前の夜のような')))}
  <section class="ez"><h3>できている設定資料</h3><div id="ezout">${outHTML()}</div><div class="row gap"><a class="b p" href="#export">書き出す</a></div></section>
  <section class="ez"><h3>もっと決めたくなったら</h3><p class="s">ここで決めたことは、海図の島になっています。島でも海でも、押すと細かく決められます。</p><div id="ezmap">${atlas()}</div><div class="row"><button type="button" class="b" data-a="method" data-v="free">じっくり設計で続ける</button><button type="button" class="b" data-a="method" data-v="full">詳細設計で続ける</button></div></section>`;
}
const fitsAny=f=>f.options.some(o=>fits(f,o,S.w.setup));
