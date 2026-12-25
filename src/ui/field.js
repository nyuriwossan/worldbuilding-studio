// 一つの項目の表示と編集。
import {S} from './state.js';
import {fits,leading,TYPES} from '../core/dict.js';
import {getRec,isActive,filledRows,ofType,scopeList,hasValue} from '../core/model.js';
import {makeView} from '../core/resolve.js';
import {valueText,rowText} from '../core/text.js';
import {currencyUnits,daysOfWork,fmtDays,speedGroups} from '../core/quantity.js';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const ctxKey=(f,c)=>f.id+'@'+(f.entity?c.entity:(c.scope||'')+'~'+(c.era||''));
export const ctxOf=key=>{const[id,r]=key.split('@'),f=S.dict.fields.get(id);if(f.entity)return{f,ctx:{entity:r}};const[scope,era]=r.split('~');return{f,ctx:{scope:scope||null,era:era||null}};};
const V=()=>makeView(S.w);const rctx=(f,c)=>f.entity?{entity:c.entity}:{entity:c.scope,era:c.era};
export const placeName=r=>r.scope?`「${S.w.entities[r.scope]?.name}」${r.era?'の「'+S.w.entities[r.era]?.name+'」':''}`:r.era?`「${S.w.entities[r.era]?.name}」の世界共通`:'世界共通';
export const isSpecific=c=>!!(c.scope||c.era);
const HAND={active:'ここだけの設定にする',blocked:'ここでは適用しない',parked:'一時的に外しておく'};
export function headTag(f,c){
  const own=getRec(S.w,f,c),r=V().resolve(f.id,rctx(f,c)),t=[];
  if(own&&!isActive(own))t.push(`<span class="tag out">${own.use==='blocked'?'適用しない':'外してある'}</span>`);
  else if(own)t.push(isSpecific(c)&&!f.entity?'<span class="tag own">ここだけ</span>':'');
  else if(r.status==='active')t.push(`<span class="tag">${esc(placeName(r))}から</span>`);
  else if(r.status!=='none')t.push(`<span class="tag out">${esc(placeName(r))}で${r.status==='blocked'?'適用しない':'外してある'}</span>`);
  else t.push('<span class="plus" aria-hidden="true">＋</span>');
  if(own?.locked)t.push('<span class="tag">固定</span>');return t.join(' ');
}
export function headValue(f,c){const own=getRec(S.w,f,c);if(own&&!isActive(own))return own.use==='parked'&&hasValue(own)?`<span class="s">控え：${esc(valueText(S.w,S.dict,f,own))}</span>`:'';
  const r=V().resolve(f.id,rctx(f,c));return r.record?esc(valueText(S.w,S.dict,f,r.record)):'';}
export function fieldHTML(f,c){const k=ctxKey(f,c),o=S.open.has(k);
  return`<div class="f" data-k="${esc(k)}"><button type="button" class="fh" data-a="toggle" aria-expanded="${o}" data-fk="h:${esc(k)}"><b>${esc(f.label)}</b><span class="t">${headTag(f,c)}</span><span class="v">${headValue(f,c)}</span></button>${o?editor(f,c,k):''}</div>`;}
const btn=(a,l,on,x='')=>`<button type="button" class="b sm ${on===undefined?'q':''}" data-a="${a}" ${on===undefined?'':`aria-pressed="${on}"`} ${x}>${l}</button>`;
/* 適用範囲での扱い。4つの違いを、選ぶ前に読めるようにする */
function handling(f,c,own,k){
  const up=V().upper(f.id,rctx(f,c)),pl=placeName(up),cur=own?own.use||'active':S.draft.has(k)?'active':'inherit';
  const upT=up.status==='active'?`いまは${esc(pl)}の「${esc(valueText(S.w,S.dict,f,up.record))}」`:up.status==='none'?'いまは上位にも設定がありません':`いまは${esc(pl)}で${up.status==='blocked'?'「適用しない」':'一時的に外してある'}`;
  const L=[['inherit','上位の設定を引き継ぐ',upT+(own&&hasValue(own)?'。ここに書いた値は消えます（元に戻せます）':'')],['active',HAND.active,'上位の設定の代わりに、ここで決めた値を使います'],['blocked',HAND.blocked,'上位の設定も使わない、という決定です。資料に「適用しない」と書きます'],...(own&&(hasValue(own)||cur==='parked')?[['parked',HAND.parked,'書いた値は残します。資料にも判定にも出しません。上位の設定も戻りません']]:[])];
  return`<fieldset class="hand"><legend>${esc(S.w.entities[c.scope||c.era]?.name)}での扱い</legend>${L.map(([v,l,d])=>`<label><input type="radio" name="h:${esc(k)}" data-a="hand" value="${v}" data-fk="h${v}:${esc(k)}" ${cur===v?'checked':''}><span><b>${l}</b><br><span class="s">${d}</span></span></label>`).join('')}</fieldset>`
   +(cur==='active'&&own&&(f.type==='multi'||f.type==='table')&&up.status==='active'?`<div class="row" role="group" aria-label="上位との合わせ方">${btn('merge','上位と置き換える',own.merge!=='add','data-v="replace"')}${btn('merge','上位に付け足す',own.merge==='add','data-v="add"')}</div>`:'');
}
export function tools(f,c){const own=getRec(S.w,f,c),spec=isSpecific(c)&&!f.entity;if(!own)return'';
  return[own.use==='parked'?(spec?'':btn('use','使う状態に戻す')):!spec&&hasValue(own)?btn('park','一時的に外しておく'):'',own.use!=='parked'&&own.use!=='blocked'?btn('lock',own.locked?'固定を外す':'固定する',!!own.locked):'',spec?'':btn('clear','この項目を消す')].join('');}
function editor(f,c,k){
  const own=getRec(S.w,f,c),spec=isSpecific(c)&&!f.entity,o=[`<p class="s">${f.mean?`<span class="mean">${esc(f.mean)}</span>`:''}${esc(f.question)}</p>`];
  if(spec)o.push(handling(f,c,own,k));
  const show=own?isActive(own):!spec||S.draft.has(k);
  if(own?.use==='parked'&&!spec)o.push(`<p class="panel s">一時的に外してあります。値は残っていて、資料と判定には出ません。</p>`);
  if(show){const r=own||{state:'set'};
    o.push(`<div class="row" role="group" aria-label="内容">${btn('state','設定する',r.state==='set','data-v="set"')}${f.allowAbsent?btn('state','存在しない',r.state==='absent','data-v="absent"'):''}${btn('state','未決定',r.state==='undecided','data-v="undecided"')}</div>`);
    if(r.state==='absent')o.push('<p class="s">「無い」と決めたことを、資料に書きます。</p>');if(r.state==='undecided')o.push('<p class="s">まだ決めていないことを、資料に残します。</p>');
    if(r.state==='set')o.push(input(f,c,r,k));}
  o.push(`<div class="row tools">${tools(f,c)}</div>`);return`<div class="ed">${o.join('')}</div>`;
}
export const moreBtn=(f,n)=>`<div class="row"><button type="button" class="b sm" data-a="flag" data-v="rep:${f.id}">${S.more.has('rep:'+f.id)?'代表的な候補だけ見る':`ほかの候補も見る（${n}）`}</button></div>`;
function input(f,c,r,k){
  const o=[],fk=x=>`data-fk="${x}:${esc(k)}"`;
  if(f.options){
    const all=S.more.has(k),q=S.cq,m=x=>!q||(x.label+(x.mean||'')+x.hint).includes(q)||(f.label+f.question).includes(q),on=x=>r.picks?.includes(x.id);
    const lead=new Set(leading(f,S.w.setup)),wide=all||!!q||S.more.has('rep:'+f.id),rest=f.options.filter(x=>!on(x)&&fits(f,x,S.w.setup)&&!lead.has(x)).length;
    const list=f.options.filter(x=>on(x)||((all||fits(f,x,S.w.setup))&&(wide||lead.has(x))&&m(x))),out=f.options.filter(x=>!on(x)&&!fits(f,x,S.w.setup)).length,gone=(r.picks||[]).filter(p=>!S.dict.options.has(p));
    o.push(`<div class="op">${list.map(x=>{const ok=fits(f,x,S.w.setup);return`<button type="button" data-a="pick" data-v="${x.id}" data-fk="${x.id}:${esc(k)}" aria-pressed="${!!on(x)}" class="${ok?'':'off'}"><b>${esc(x.label)}${ok?'':'<small>（いまの条件の外）</small>'}</b>${x.mean?`<span class="mean">${esc(x.mean)}</span>`:''}<span class="hint">${esc(x.hint)}</span></button>`;}).join('')}${gone.map(p=>`<button type="button" data-a="pick" data-v="${esc(p)}" aria-pressed="true"><b>${esc(r.labels?.[p]||p)}</b><span class="s">いまの辞書にはない候補です。設定はそのまま使えます</span></button>`).join('')}</div>`);
    if(rest&&!all&&!q)o.push(moreBtn(f,rest));
    o.push(`<div class="row">${btn('draw1','この項目だけ引く',undefined,r.locked?'disabled':'')}${out?btn('more',all?'条件に合う候補だけ見る':`条件の外の候補も見る（${out}）`):''}</div>`);
    o.push(`<label class="l">自由に書く<input data-b="free" ${fk('free')} value="${esc(r.free)}"></label>`);
  }else if(f.type==='longtext')o.push(`<textarea data-b="text" ${fk('text')} aria-label="${esc(f.label)}">${esc(r.text)}</textarea>`);
  else if(f.type==='text')o.push(`<input data-b="text" ${fk('text')} aria-label="${esc(f.label)}" value="${esc(r.text)}">`);
  else if(f.type==='number')o.push(`<label class="l">数（${esc(f.unit||'単位なし')}）<input inputmode="decimal" data-b="num" ${fk('num')} value="${esc(r.num)}"></label><label class="l">数字にしない場合や、補足<input data-b="free" ${fk('free')} value="${esc(r.free)}"></label>`);
  else if(f.type==='unitnumber')o.push(`<div class="money"><label class="l">数<input inputmode="decimal" data-b="num" ${fk('num')} value="${esc(r.num)}"></label><label class="l">単位<select data-b="unit" ${fk('unit')}><option value="">選ぶ</option>${f.units.map(u=>`<option ${r.unit===u?'selected':''}>${u}</option>`).join('')}</select></label></div><label class="l">自由に書く<input data-b="free" ${fk('free')} value="${esc(r.free)}"></label>`);
  else if(f.type==='table')o.push(table(f,c,r,k));
  if(f.naming)o.push(`<div>${btn('names','名前の候補を見る',undefined,`data-v="${f.naming}"`)}</div>`);
  o.push(`<div class="derive">${derive(f,c)}</div>`);return o.join('');
}
function cellHTML(f,c,k,row,i,col){
  const v=row[col.key],at=`data-b="cell" data-i="${i}" data-k2="${col.key}" data-fk="c${i}${col.key}`,e=`:${esc(k)}"`,L=x=>`<label class="l">${esc(col.label)}${x}</label>`,opt=(list,cur)=>list.map(([a,l])=>`<option value="${esc(a)}" ${cur===a?'selected':''}>${esc(l)}</option>`).join('');
  if(col.type==='num')return L(`<input inputmode="decimal" ${at}${e} value="${esc(v)}">`);
  if(col.type==='pick')return L(`<select ${at}${e}><option value="">決めていない</option>${opt(col.options.map(x=>[x,x]),v)}</select>`);
  if(col.type==='ownunit')return L(`<select ${at}${e}><option value="">選ぶ</option>${opt(currencyUnits(V(),c.entity).map(u=>[u.name,u.name]),v)}</select>`);
  if(col.type==='ref'){const l=col.ref==='scope'?scopeList(S.w):ofType(S.w,col.ref),free=!['era','scope','currency'].includes(col.ref),txt=v&&!v.id&&'text'in v;
    return L(`<select ${at}${e}><option value="">決めていない</option>${opt(l.map(x=>[x.id,(col.ref==='scope'?TYPES[x.type]+'：':'')+x.name]),v?.id)}${free?`<option value="__t" ${txt?'selected':''}>登録せずに書く</option>`:''}</select>`)+(txt&&free?`<input aria-label="${esc(col.label)}の名前" data-b="cell" data-i="${i}" data-k2="${col.key}" data-s="text" data-fk="t${i}${col.key}${e} value="${esc(v.text)}">`:'');}
  if(col.type==='money'){const cur=ofType(S.w,'currency').filter(x=>col.key!=='to'||x.id!==c.entity),u=v?.cur&&S.w.entities[v.cur]?currencyUnits(V(),v.cur):[];const sel=v?.cur?v.cur+'|'+(v.unit||''):'';
    const list=cur.flatMap(x=>{const us=currencyUnits(V(),x.id);return us.length?us.map(y=>[x.id+'|'+y.name,`${y.name}（${x.name}）`]):[[x.id+'|',x.name]];});if(sel&&!list.some(x=>x[0]===sel))list.push([sel,(S.w.entities[v.cur]?.name||'不明な通貨')+'（額面を選び直す）']);
    return`<div><span class="s" style="display:block;margin-top:8px">${esc(col.label)}</span><div class="money"><input inputmode="decimal" aria-label="${esc(col.label)}の数" ${at}n${e} data-s="n" value="${esc(v?.n)}"><select aria-label="${esc(col.label)}の通貨と額面" ${at}u${e} data-s="cu"><option value="">${cur.length?'通貨を選ぶ':'通貨は未登録'}</option>${opt(list,sel)}</select></div></div>`;}
  return L(`<input ${at}${e} value="${esc(v)}">`);
}
function table(f,c,r,k){const rows=r.rows?.length?r.rows:[{}];
  return`<div class="rows">${rows.map((x,i)=>`<fieldset class="rw"><legend>${i+1}行目</legend><div class="g">${f.columns.map(col=>cellHTML(f,c,k,x,i,col)).join('')}</div>${r.rows?.length?`<div class="row gap">${btn('rowdel','この行を消す',undefined,`data-i="${i}"`)}</div>`:''}</fieldset>`).join('')}</div><div class="row">${btn('rowadd','行を足す')}${f.id==='economy.prices'?btn('sample','参考の値段を入れる'):''}${['economy.prices','economy.wages'].includes(f.id)&&!ofType(S.w,'currency').length?btn('addent','通貨を登録する',undefined,'data-v="currency"'):''}</div>`;}
/* 設定した数値から計算できるもの。作者の設定ではないので、資料には出さない */
export function derive(f,c){
  if(f.id==='economy.prices'||f.id==='economy.wages'){
    const v=V(),x=rctx(f,c),P=v.active('economy.prices',x),W=v.active('economy.wages',x),p=P?.state==='set'?filledRows(P).filter(r=>r.item):[],w=W?.state==='set'?filledRows(W).filter(r=>r.job):[];if(!p.length||!w.length)return p.length?'<p class="s">賃金表も決めると、値段が働いた何日分かを比べられます。</p>':'';
    const i=Math.min(S.wage||0,w.length-1),g=w[i];
    return`<div class="panel"><b>働いて何日分か</b><label class="l">比べる仕事<select data-b="wage" data-fk="wage">${w.map((r,j)=>`<option value="${j}" ${j===i?'selected':''}>${esc(r.job)}</option>`).join('')}</select></label><table>${p.map(r=>{const d=daysOfWork(v,r.price,g,x);return`<tr><td>${esc(r.item)}</td><td>${d.ok?`${fmtDays(d.value)}${d.notes.length?`<br><small>${esc(d.notes.join('。'))}</small>`:''}`:`<span class="un">未確認<br><small>${esc(d.why)}</small></span>`}</td></tr>`;}).join('')}</table><p class="s">計算した目安です。設定資料には載りません。</p></div>`;}
  if(f.id==='transport.tr_speed'){const g=speedGroups(V()),n=Object.values(g.groups).flat().length;if(n+g.unknown.length<2)return'';
    return`<div class="panel"><b>速さ比べ</b>${Object.entries(g.groups).map(([u,l])=>`<p class="s">${u}</p><table>${l.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.num.toLocaleString()}${u}</td></tr>`).join('')}</table>`).join('')}${g.unknown.length?`<p class="s">比べられないもの：${g.unknown.map(x=>esc(x.name+'（'+x.why+'）')).join('、')}</p>`:''}${Object.keys(g.groups).length>1?'<p class="s">時速と日速は、一日に何時間進むかが分からないため、並べて比べません。</p>':''}</div>`;}
  return'';
}
export function sheetValue(f,r){ // まとめ用。表は行ごとに
  if(r.state==='set'&&r.rows&&filledRows(r).length)return`<ul>${filledRows(r).map(x=>{const t=rowText(S.w,f,x);return`<li>${t.map(([c,v],i)=>i?`<small>${esc(c.label)}</small> ${esc(v)}`:`<b>${esc(v)}</b>`).join('／')}</li>`;}).join('')}</ul>`;
  return esc(valueText(S.w,S.dict,f,r)).replace(/\n/g,'<br>');
}
