import {S} from './state.js';
import {TYPES,HOME,SCOPE_TYPES,PARENTS,fits,methodOf,depthOf} from '../core/dict.js';
import {getRec,isActive,ofType,scopeList,parentChoices,linksOf,references,hasValue} from '../core/model.js';
import {esc,fieldHTML,sheetValue} from './field.js';
const cats=()=>S.dict.cats,byId=id=>cats().find(c=>c.id===id);
const catName=f=>S.dict.catOf.get(f.id).label;
// 使っている項目の数。海図の陸の大きさにだけ使い、目標や割合としては見せない
export function usedCount(c){let n=S.w.settings.filter(s=>S.dict.catOf.get(s.field)?.id===c.id).length;for(const e of Object.values(S.w.entities)){if(HOME[e.type]===c.id)n++;n+=Object.keys(e.fields).filter(k=>S.dict.catOf.get(k)?.id===c.id).length;}return n;}
export function side(cur){return cats().map(c=>`<a href="#c-${c.id}" ${cur===c.id?'aria-current="page"':''} class="${usedCount(c)?'on':''}"><i>${c.no}</i><b>${c.label}</b></a>`).join('');}
const title=()=>S.w.settings.find(s=>s.field==='foundation.name'&&!s.scope&&!s.era&&isActive(s))?.text?.trim()||'';
const sel=(l,cur)=>l.map(([v,t])=>`<option value="${esc(v)}" ${cur===v?'selected':''}>${esc(t)}</option>`).join('');
/* ---------- 設計方法 ---------- */
// 見せ方の切り替え。決めたことは、どの方法でも同じものを見ている
export const methodBar=()=>{const m=methodOf(S.w.setup),D=S.dict.setup.methods;return`<div class="mt"><div class="seg" role="group" aria-label="設計方法">${D.map(x=>`<button type="button" data-a="method" data-v="${x.id}" data-fk="mt${x.id}" aria-pressed="${m===x.id}" aria-label="${x.label}">${x.short}</button>`).join('')}</div><p class="s">${D.find(x=>x.id===m).desc}</p></div>`;};
const chooser=()=>`<section class="start"><h3>どう作り始めますか</h3><p class="s">あとから、いつでも変えられます。どの方法でも、書いたことは変わりません。</p><div class="ways">${S.dict.setup.methods.map(x=>`<button type="button" data-a="method" data-v="${x.id}"><b>${x.label}</b><span class="s">${x.desc}</span></button>`).join('')}</div><div class="row gap"><button type="button" class="b sm" data-a="opensample">見本を開く</button></div></section>`;
/* ---------- 海図 ---------- */
export function hits(q){if(!q)return[];const o=[];for(const f of S.dict.fields.values()){if(f.role==='name')continue;if((f.label+f.question+(f.mean||'')).includes(q))o.push([f,null]);for(const x of f.options||[])if((x.label+(x.mean||'')+x.hint).includes(q))o.push([f,x]);}return o;}
export function hitsHTML(){if(!S.q)return'';const h=hits(S.q),l=h.slice(0,40);return`<p class="s">${h.length?`${h.length}件${h.length>40?'のうち40件':''}`:'見つかりません。短い言葉や、別の言い方を試してください。'}</p>`+l.map(([f,x])=>`<a href="#c-${S.dict.catOf.get(f.id).id}" data-a="go" data-v="${f.id}"><b>${esc(x?x.label:f.label)}</b> <small>${esc(catName(f))} ＞ ${x?esc(f.label):f.entity?TYPES[f.entity]+'ごとの項目':'項目'}</small>${x?.mean?`<span class="mean">${esc(x.mean)}</span>`:''}<span class="${x?'hint':'s'}">${esc(x?x.hint:f.question)}</span></a>`).join('');}
export function atlas(){
  const C=matchMedia('(min-width:700px)').matches?6:3,R=Math.ceil(cats().length/C),n=cats().map(usedCount),E=k=>n.map((x,i)=>x?`<ellipse cx="${(i%C+.5)*100}" cy="${(Math.floor(i/C)+.5)*100}" rx="${Math.min(64,32+x*5)*k}" ry="${Math.min(58,28+x*4)*k}"/>`:'').join('');
  return`<div class="atlas"><svg viewBox="0 0 ${C*100} ${R*100}" preserveAspectRatio="none" aria-hidden="true"><defs><filter id="g" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="11"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 26 -11"/></filter></defs><g filter="url(#g)" style="fill:var(--shoal)">${E(1.32)}</g><g filter="url(#g)" style="fill:var(--land)">${E(1)}</g><g filter="url(#g)" style="fill:var(--hill)">${E(.62)}</g></svg><div class="grid">${cats().map(c=>`<a href="#c-${c.id}"><i>${c.no}</i><b>${c.label}</b></a>`).join('')}</div></div>`;
}
export function map(){
  const t=title(),any=cats().some(usedCount),con=S.w.settings.find(s=>s.field==='foundation.concept'&&!s.scope&&!s.era),fresh=!S.w.setup.method&&!any;
  return`<h2>${esc(t||'まだ名前のない世界')}</h2>${S.scope||S.era?`<div class="panel row"><span>いま選ぶと、<b>${[S.scope&&S.w.entities[S.scope]?.name,S.era&&S.w.entities[S.era]?.name].filter(Boolean).map(esc).join('・')}だけの設定</b>になります。</span><button type="button" class="b sm" data-a="common">世界共通に戻る</button></div>`:''}${fresh?chooser():methodBar()}${any?'':`<p class="s">${fresh?'選ばずに、下の海図から始めても構いません。':'どこから始めても構いません。'}一か所だけ決めて終わりにしても大丈夫です。</p>`}
  ${!fresh&&S.w.setup.method!=='easy'&&(!any||!t&&!con)?`<section class="start"><h3>はじめの一歩</h3><p class="s">この二つだけでも、「まとめ」で一枚の設定資料になります。</p><label class="l">世界の名前<input id="q-name" data-b="quick" data-v="foundation.name" data-fk="qn" value="${esc(t)}"></label><label class="l">どんな世界か、ひとこと<textarea data-b="quick" data-v="foundation.concept" data-fk="qc">${esc(con?.text)}</textarea></label><div class="row gap"><a class="b p" href="#sheet">まとめを見る</a><a class="b" href="#base">世界の基盤を選ぶ</a><button type="button" class="b" data-a="opensample">見本を開く</button></div></section>`:''}
  ${atlas()}
  <p class="s">決めたところから陸になります。海は海のままで、世界は成り立ちます。</p>
  <div class="row"><button type="button" class="b" data-a="lottery" data-v="all">おまかせで引く</button><a class="b" href="#sheet">まとめを見る</a></div>
  <h3>言葉から探す</h3><input id="q" type="search" data-b="q" data-fk="q" aria-label="項目と候補を探す" placeholder="例：水、葬、祭り、ギルド" value="${esc(S.q)}"><div class="hits" id="hits">${hitsHTML()}</div>`;
}
/* ---------- カテゴリ ---------- */
export const ctxBar=()=>{const era=ofType(S.w,'era').sort((a,b)=>(a.fields['history.er_order']?.num??0)-(b.fields['history.er_order']?.num??0));return`<label class="l ${era.length?'':'one'}">どこの話か<select data-b="scope" data-fk="scope"><option value="">世界共通</option>${SCOPE_TYPES.map(t=>{const l=ofType(S.w,t);return l.length?`<optgroup label="${TYPES[t]}">${sel(l.map(e=>[e.id,e.name+(isActive(e)?'':'（外してあります）')]),S.scope)}</optgroup>`:'';}).join('')}</select></label>${era.length?`<label class="l">いつの話か<select data-b="era" data-fk="era"><option value="">時代を限らない</option>${sel(era.map(e=>[e.id,e.name]),S.era)}</select></label>`:''}`;};
const usable=f=>S.w.setup.modes.length!==1||S.w.setup.modes[0]!=='realistic'||!f.options||f.options.some(o=>fits({...f,axis:null},{modes:o.modes},S.w.setup));
// 探す欄に打つたび、この一覧だけを入れ替える（入力欄を作り直すと、日本語の変換が途切れる）
export function categoryList(id){
  const c=byId(id),d=depthOf(S.w.setup),x={scope:S.scope,era:S.era},q=S.cq;
  const match=f=>!q||(f.label+f.question+(f.mean||'')).includes(q)||(f.options||[]).some(o=>(o.label+(o.mean||'')+o.hint).includes(q));
  return c.subs.map(s=>{const all=s.fields.filter(f=>!f.entity),rec=f=>getRec(S.w,f,x),more=S.more.has(s.id);let l=all.filter(f=>rec(f)||S.draft.has(f.id)||((f.density<=d||more||q)&&usable(f))).filter(match);if(S.used)l=l.filter(rec);
    const deep=!q&&!S.used?all.filter(f=>!rec(f)&&f.density>d&&usable(f)).length:0,odd=!S.used?all.filter(f=>!usable(f)&&!rec(f)).length:0,types=S.used||q?[]:[...new Set(s.fields.map(f=>f.entity).filter(Boolean))];
    if(!l.length&&!types.length&&!deep&&!odd)return'';
    return`<section><h3>${s.label}</h3>${l.map(f=>fieldHTML(f,x)).join('')}${types.map(t=>`<div class="gap"><p class="s">${TYPES[t]}は、いくつでも登録できます。</p><div class="row">${ofType(S.w,t).map(chip).join('')}<button type="button" class="b sm" data-a="addent" data-v="${t}">＋ ${TYPES[t]}を登録</button></div></div>`).join('')}${deep?`<p><button type="button" class="b sm q" data-a="more2" data-v="${s.id}">${more?'詳しい項目を閉じる':'詳しい項目も見る'}</button></p>`:''}${odd?`<p class="s">超常を前提とする項目は、現実準拠の間たたんでいます。</p>`:''}</section>`;}).join('')||'<p class="empty">ここにはまだ何もありません。</p>';
}
export function category(id){
  const c=byId(id);if(!c)return map();const i=cats().indexOf(c),q=S.cq;
  return`<h2>${c.label}</h2><p class="s">気になる項目だけ開いてください。${S.w.setup.modes.length?'':'候補を絞りたいときは、<a href="#base">基本</a>で世界の基盤を選べます。'}</p><div class="bar">${ctxBar()}</div>
  <div class="row gap"><button type="button" class="b sm" data-a="used" aria-pressed="${S.used}">使っている項目だけ</button><button type="button" class="b sm q" data-a="lottery" data-v="${c.id}">ここを引く</button><input type="search" style="flex:1 1 160px;width:auto" data-b="cq" data-fk="cq" aria-label="このカテゴリの中を探す" placeholder="この中を探す" value="${esc(q)}"></div>
  <div id="clist">${categoryList(id)}</div>
  <p class="s gap">${methodOf(S.w.setup)==='full'?'詳細設計：すべての項目と候補を、最初から見せています。':'代表的な項目と候補から見せています。残りは、それぞれの場所で開けます。'}</p><button type="button" class="b sm q" data-a="method" data-v="${methodOf(S.w.setup)==='full'?'free':'full'}">${methodOf(S.w.setup)==='full'?'じっくり設計に切り替える':'詳細設計に切り替える'}</button>
  <div class="row gap" style="justify-content:space-between;margin-top:32px">${i?`<a class="b sm" href="#c-${cats()[i-1].id}">← ${cats()[i-1].label}</a>`:'<span></span>'}${cats()[i+1]?`<a class="b sm" href="#c-${cats()[i+1].id}">${cats()[i+1].label} →</a>`:''}</div>`;
}
const chip=e=>`<a class="b sm q" href="#e-${e.id}">${esc(e.name)}${isActive(e)?'':'<small>（外してあります）</small>'}</a>`;
/* ---------- 基本 ---------- */
export function base(){
  const s=S.w.setup,D=S.dict.setup,c=(l,on,k,v,t='')=>`<button type="button" class="b sm" data-a="setup" data-k2="${k}" data-v="${v}" data-fk="su${k}${v}" aria-pressed="${on}" title="${esc(t)}">${esc(l)}</button>`;
  return`<h2>基本</h2><p class="s">候補を探しやすくするための目安です。何も選ばなくても使えます。変えても、書いた設定は消えません。</p>
  <h3>設計方法</h3>${methodBar()}
  <h3>世界の基盤（ジャンル）</h3><div class="op">${D.modes.map(m=>`<button type="button" data-a="setup" data-k2="modes" data-v="${m.id}" data-fk="sum${m.id}" aria-pressed="${s.modes.includes(m.id)}"><b>${m.label}</b><span class="s">${m.desc}</span></button>`).join('')}</div>
  ${D.levelAxes.map(a=>`<h3>${a.label}</h3><p class="s">${a.desc}いくつでも選べます。</p><div class="row">${[...D.levels.map(l=>[l.label,l.n]),...D.levelSpecial.map(l=>[l.label,l.id])].map(([l,v])=>c(l,s[a.id].includes(v),a.id,v)).join('')}</div>`).join('')}
  <h3>特殊な要素</h3><div class="row">${D.specials.map(x=>c(x,s.specials.includes(x),'specials',x)).join('')}</div><label class="l">ほかの要素や、組み合わせの説明<input data-b="note" data-fk="note" value="${esc(s.note)}" placeholder="例：現代の街に、第二の性と小さな魔法がある"></label>
  <h3>世界の規模</h3><div class="row">${D.scales.map(x=>c(x.label,s.scale===x.id,'scale',x.id)).join('')}</div>
  ${methodOf(s)==='free'?`<h3>設計密度</h3><p class="s">じっくり設計で、最初に見せる項目の多さです。どれを選んでも、必ず書く項目はありません。</p><div class="op">${D.densities.map(x=>`<button type="button" data-a="setup" data-k2="density" data-v="${x.n}" data-fk="sud${x.n}" aria-pressed="${s.density===x.n}"><b>${x.label}</b><span class="s">${x.desc}</span></button>`).join('')}</div>`:''}
  <h3>プリセットを重ねる</h3><p class="s">出発点の提案です。入れる前に中身を確かめられ、すでに決めたこととぶつかるときは一つずつ選べます。いくつ重ねても構いません。</p><div class="op">${S.dict.presets.map(p=>`<button type="button" data-a="preset" data-v="${p.id}"><b>${esc(p.label)}</b><span class="s">${esc(p.desc)}</span></button>`).join('')}</div>
  <h3>作品</h3><p class="s">自動でこのブラウザの中に保存します。ファイルへの書き出しとバックアップは、次の段階で加えます。</p><div class="row"><button type="button" class="b sm" data-a="newworld">新しい世界を始める</button><button type="button" class="b sm" data-a="opensample">見本を開く</button><button type="button" class="b sm" data-a="switch">保存してある世界を開く</button></div>`;
}
/* ---------- 登録 ---------- */
const WHY={nation:'国',place:'街・村・地方・大きな施設',culture:'国境や種族と重ならなくても構いません',species:'文化圏とは別のものです。後で結びつけられます',faith:'',organization:'',ability:'魔法や異能の流派',currency:'物価や賃金の計算に使います',transport:'',comm:'',facility:'宿、学校、神殿など',festival:'',era:'設定を時代ごとに変えられるようになります',event:''};
export const entries=()=>`<h2>登録</h2><p class="s">国や種族など、いくつもあるものを名前で登録します。必要なものだけで構いません。</p>${Object.entries(TYPES).map(([t,l])=>`<section><h3>${l}</h3>${WHY[t]?`<p class="s">${WHY[t]}</p>`:''}<div class="row">${ofType(S.w,t).map(chip).join('')}<button type="button" class="b sm" data-a="addent" data-v="${t}">＋ 登録</button></div></section>`).join('')}`;
export function entry(id){
  const e=S.w.entities[id];if(!e)return entries();const T=e.type,nf=S.dict.fields.get(S.dict.nameFields[T]),x={entity:id},d=depthOf(S.w.setup),par=PARENTS[T],pc=par?parentChoices(S.w,id):[],scope=SCOPE_TYPES.includes(T),more=S.more.has('ent'),links=linksOf(S.w,id),here=scope?S.w.settings.filter(s=>s.scope===id):T==='era'?S.w.settings.filter(s=>s.era===id):[];
  const subs=[];for(const f of S.dict.byEntity[T]||[]){const c=S.dict.catOf.get(f.id),s=c.subs.find(y=>y.fields.includes(f));let g=subs.find(y=>y.s===s);if(!g)subs.push(g={s,l:[]});g.l.push(f);}
  const show=f=>getRec(S.w,f,x)||f.density<=d||more,deep=(S.dict.byEntity[T]||[]).filter(f=>!getRec(S.w,f,x)&&f.density>d).length;
  return`<p class="s"><a href="#entries">登録</a> ＞ ${TYPES[T]}</p><h2>${esc(e.name)}</h2>${isActive(e)?'':'<p class="panel">この登録は一時的に外してあります。資料にも判定にも出ません。書いた内容は残っています。</p>'}
  <label class="l">名前<input data-b="ename" data-fk="ename" value="${esc(e.name)}"></label><p class="s">${esc(nf.question)}</p><div class="row"><button type="button" class="b sm q" data-a="names" data-v="${nf.naming}" data-e="${id}">名前の候補を見る</button><button type="button" class="b sm q" data-a="lottery" data-v="e:${id}">この登録を引く</button></div>
  ${par&&(pc.length||e.parent)?`<label class="l">${T==='organization'||T==='faith'?'上位の'+TYPES[T]:'含まれる国・地域'}<select data-b="parent" data-fk="parent"><option value="">なし</option>${sel(pc.map(y=>[y.id,TYPES[y.type]+'：'+y.name]),e.parent)}</select></label>`:''}
  ${scope?`<div class="panel gap"><b>「${esc(e.name)}」だけの暮らしや制度</b><p class="s">世界共通と違うところだけを決めます。書かなければ、上位の設定を引き継ぎます。</p>${here.length?`<p class="s">いま違うところ：${here.map(s=>esc(S.dict.fields.get(s.field)?.label||s.field)).join('、')}</p>`:''}<div class="row"><button type="button" class="b sm" data-a="there" data-v="${id}">違いを決める</button></div></div>`
   :T==='era'?`<div class="panel gap"><b>この時代だけの設定</b><p class="s">${here.length?'いま違うところ：'+here.map(s=>esc(S.dict.fields.get(s.field)?.label||s.field)).join('、'):'カテゴリの画面で「いつの話か」に選ぶと、この時代だけの設定にできます。'}</p><div class="row"><button type="button" class="b sm" data-a="there" data-v="${id}">この時代の設定を決める</button></div></div>`
   :`${scopeList(S.w).length?`<h4>使われる場所・人々</h4><p class="s">選ばなければ、世界共通です。</p><div class="row">${scopeList(S.w).map(y=>`<button type="button" class="b sm q" data-a="escope" data-v="${y.id}" data-fk="es${y.id}" aria-pressed="${e.scope.includes(y.id)}">${esc(y.name)}</button>`).join('')}</div>`:''}`}
  ${T!=='era'&&ofType(S.w,'era').length?`<h4>時代</h4><p class="s">選ばなければ、時代を限りません。</p><div class="row">${ofType(S.w,'era').map(y=>`<button type="button" class="b sm q" data-a="eera" data-v="${y.id}" data-fk="ee${y.id}" aria-pressed="${e.era.includes(y.id)}">${esc(y.name)}</button>`).join('')}</div>`:''}
  ${T==='species'?template(e):''}
  ${subs.map(({s,l})=>{const m=l.filter(show);return m.length?`<section><h3>${s.label.replace(/（.+?ごと）/,'')}</h3>${m.map(f=>fieldHTML(f,x)).join('')}</section>`:'';}).join('')}
  ${deep?`<p><button type="button" class="b sm q" data-a="more2" data-v="ent">${more?'詳しい項目を閉じる':'詳しい項目も見る'}</button></p>`:''}
  <h3>つながり</h3><p class="s">種族と文化圏、信仰と国など、自由に結べます。相手はいくつでも選べます。</p>${links.map(l=>`<div class="row" style="margin:6px 0"><a class="b sm q" href="#e-${l.id}">${TYPES[S.w.entities[l.id].type]}：${esc(S.w.entities[l.id].name)}</a><input style="flex:1 1 140px;width:auto" data-b="lkind" data-v="${l.from}|${l.from===id?l.id:id}" data-fk="lk${l.from}${l.id}" aria-label="どんなつながりか" placeholder="どんなつながりか" value="${esc(l.kind)}"><button type="button" class="b sm q" data-a="unlink" data-v="${l.from}|${l.from===id?l.id:id}">外す</button></div>`).join('')}
  <select data-b="link" data-fk="link" aria-label="つなげる相手"><option value="">つなげる相手を選ぶ</option>${Object.values(S.w.entities).filter(y=>y.id!==id&&!links.some(l=>l.id===y.id)).map(y=>`<option value="${y.id}">${TYPES[y.type]}：${esc(y.name)}</option>`).join('')}</select>
  <label class="l">メモ（資料には載せない）<textarea data-b="ememo" data-fk="ememo">${esc(e.memo)}</textarea></label>
  <div class="row" style="margin-top:28px"><button type="button" class="b sm" data-a="epark">${isActive(e)?'一時的に外しておく':'使う状態に戻す'}</button><button type="button" class="b sm" data-a="ecopy">複製する</button><button type="button" class="b sm" data-a="edel">消す</button></div>`;
}
function template(e){
  const L=S.dict.species.filter(s=>fits({},s,{modes:S.w.setup.modes})||s.id===e.template),t=S.dict.species.find(s=>s.id===e.template),rows=t?t.suggestions.flatMap(s=>{const f=S.dict.fields.get(s.field),r=e.fields[s.field];return(s.options||[null]).filter(o=>o?!r?.picks?.includes(o)&&(f.type==='multi'||!r):!hasValue(r)).map(o=>({f,o,t:o?S.dict.options.get(o).label:s.text}));}):[];
  return`<label class="l">よくある種族の特徴を、候補として見る<select data-b="tpl" data-fk="tpl"><option value="">見ない</option>${sel(L.map(s=>[s.id,s.label]),e.template)}</select></label>${t?`<div class="panel sug"><p>${esc(t.desc)}</p>${rows.length?`<p class="s">押したものだけが設定になります。文化・信仰・性格・仕事は、種族からは決めません。</p><div class="row">${rows.map(x=>`<button type="button" class="b sm q" data-a="sug" data-v="${x.o||''}" data-f="${x.f.id}" data-t="${esc(x.o?'':x.t)}">${esc(x.f.label)}：${esc(x.t)}</button>`).join('')}</div>`:''}<p class="s">考えたいこと：${esc(t.ask)}</p></div>`:''}`;
}
/* ---------- まとめ ---------- */
// 基本で選んだこと。作者が選んだ値だけを載せる
function setupRows(){
  const s=S.w.setup,D=S.dict.setup,lv=a=>a.filter(v=>v!=='free').map(v=>D.levels.find(l=>l.n===v)?.label||D.levelSpecial.find(l=>l.id===v)?.label).join('、'),same=s.era.length===s.tech.length&&s.era.every(v=>s.tech.includes(v));
  return[['ジャンル',D.modes.filter(x=>s.modes.includes(x.id)).map(x=>x.label).join('、')],...(same?[['文明水準',lv(s.era)]]:[['時代の雰囲気',lv(s.era)],['技術水準',lv(s.tech)]]),['舞台の広さ',s.scale&&s.scale!=='free'?D.scales.find(x=>x.id===s.scale)?.label:''],['特殊な要素',s.specials.join('、')],['補足',s.note.trim()]].filter(x=>x[1]);
}
export const hasSheet=()=>setupRows().length>0||S.w.settings.some(s=>isActive(s))||Object.values(S.w.entities).some(isActive);
export function sheet(){
  const live=e=>!e||isActive(S.w.entities[e]),D=S.dict,con=D.fields.get('foundation.concept'),t=title(),cr=getRec(S.w,con,{}),o=[];
  const line=(f,r)=>{if(!f)return'';if(r.use==='parked'||r.state==='set'&&r.use!=='blocked'&&!hasValue(r))return'';return`<dt>${esc(f.label)}</dt><dd>${r.use==='blocked'?'適用しない（上位の設定を使わない）':sheetValue(f,r)+(r.merge==='add'?' <small>（上位の設定に加えて）</small>':'')}</dd>`;};
  const dl=l=>l.join('')?`<dl>${l.join('')}</dl>`:'';
  for(const c of D.cats){
    const fs=c.subs.flatMap(s=>s.fields),b=[],set=(sc,er)=>fs.filter(f=>!f.entity&&!(!sc&&!er&&['foundation.name','foundation.concept'].includes(f.id))).map(f=>{const r=getRec(S.w,f,{scope:sc,era:er});return r?line(f,r):'';});
    b.push(dl(set(null,null)));
    const pairs=[...new Set(S.w.settings.filter(s=>(s.scope||s.era)&&D.catOf.get(s.field)===c&&live(s.scope)&&live(s.era)).map(s=>(s.scope||'')+'~'+(s.era||'')))];
    for(const p of pairs){const[sc,er]=p.split('~');const x=dl(set(sc||null,er||null));if(x)b.push(`<h4>${[sc&&S.w.entities[sc]?.name,er&&S.w.entities[er]?.name].filter(Boolean).map(esc).join('・')}では</h4>${x}`);}
    const names={};for(const e of Object.values(S.w.entities)){if(HOME[e.type]!==c.id||!isActive(e))continue;const n=i=>esc(S.w.entities[i]?.name),ln=linksOf(S.w,e.id).filter(l=>isActive(S.w.entities[l.id]));
      const x=dl([e.parent&&live(e.parent)?`<dt>${e.type==='organization'||e.type==='faith'?'上位':'含まれる場所'}</dt><dd>${n(e.parent)}</dd>`:'',e.scope.filter(live).length?`<dt>使われる場所・人々</dt><dd>${e.scope.filter(live).map(n).join('、')}</dd>`:'',e.era.filter(live).length?`<dt>時代</dt><dd>${e.era.filter(live).map(n).join('、')}</dd>`:'',...(D.byEntity[e.type]||[]).map(f=>e.fields[f.id]?line(f,e.fields[f.id]):''),ln.length?`<dt>つながり</dt><dd>${ln.map(l=>n(l.id)+(l.kind?`（${esc(l.kind)}）`:'')).join('、')}</dd>`:'']);if(x)b.push(`<h4>${TYPES[e.type]}：${esc(e.name)}</h4>${x}`);else(names[e.type]??=[]).push(esc(e.name));}
    // 名前だけの登録は、一行にまとめる
    b.push(dl(Object.entries(names).map(([k,l])=>`<dt>${TYPES[k]}</dt><dd>${l.join('、')}</dd>`)));
    const h=b.join('');if(h)o.push(`<section><h3><a href="#c-${c.id}">${c.label}</a></h3>${h}</section>`);
  }
  const lead=cr&&isActive(cr)?valueLead(con,cr):'';
  const head=setupRows();if(!o.length&&!t&&!lead&&!head.length)return`<h2>まとめ</h2><p class="empty">まだ何も決めていません。名前とひとことだけでも、ここに資料ができます。</p><p><a class="b" href="#map">海図へ</a></p>`;
  return`<article class="sheet"><p class="s">設定資料</p><h2>${esc(t||'まだ名前のない世界')}</h2>${lead?`<p class="lead">${lead}</p>`:''}${dl(head.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`))}${o.join('')}</article><p class="s gap">載るのは、選んだ名前と、書いた内容だけです。候補の意味やヒントは載りません。文章としての書き出しは、次の段階で加えます。</p>`;
}
const valueLead=(f,r)=>r.state==='set'||r.state==='undecided'?sheetValue(f,r):'';
export {references};
