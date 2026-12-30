import {S,on,change,setMethod,back,forward,flush,status,open,overwrite} from './state.js';
import {indexDict,TYPES,SCOPE_TYPES,HOME,depthOf} from '../core/dict.js';
import {hasInput,newWorld,migrate,getRec,ensureRec,dropRec,tidy,togglePick,setHandling,hasValue,isActive,addEntity,deleteEntity,references,toggleLink,ofType,uid,isBlankRow} from '../core/model.js';
import {targets,draw,applyDraw} from '../core/lottery.js';
import {plan,applyPlan} from '../core/preset.js';
import {pool,sample} from '../core/naming.js';
import {openStore,memoryStore,restore,dbName,adopt} from '../core/storage.js';
import {valueText} from '../core/text.js';
import {currencyUnits,viewOf} from '../core/quantity.js';
import {esc,ctxOf,headTag,headValue,tools,derive,isSpecific} from './field.js';
import {toggleLevel,toggleSpecies,addSpecies} from '../core/easy.js';
import * as V from './views.js';
import {easy,outHTML} from './easy.js';
import {exportPage,outRefresh,outNote,outActions} from './out.js';
import {checkPage,checkActions,note as checkNote} from './check.js';
import {helpPage} from './help.js';
import {dataPage,worksActions,loadList} from './works.js';
const $=s=>document.querySelector(s),main=$('#main'),dlg=$('#dlg');
/* ---------- 描画 ---------- */
let pendingGo=null,byTouch=false,openedAt=0,held=null;
const home=()=>S.w.setup.method==='easy'?'easy':'map';
// 押した場所を、画面の同じ高さに保つ。Safariは、上の表示が増えたときに自動で補正しない
const topOf=n=>n?.isConnected?n.getBoundingClientRect().top:null;
function steady(n,fn){const a=topOf(n);fn();const b=topOf(n);if(a!=null&&b!=null&&Math.abs(b-a)>=1)scrollBy(0,b-a);}
const byData=(k,v)=>v==null?null:[...main.querySelectorAll(`[data-${k}]`)].find(x=>x.dataset[k]===v);
function render(){
  const h=decodeURIComponent(location.hash.slice(1))||home(),fk=document.activeElement?.dataset?.fk,sc=[document.activeElement?.selectionStart,document.activeElement?.selectionEnd],y=scrollY,a=held?.isConnected&&main.contains(held)?held:null,aB=a?.closest('.f'),aK=a?.dataset.fk?['fk',a.dataset.fk]:aB?['k',aB.dataset.k]:null,aT=aK?topOf(aK[0]==='fk'?a:aB):null;
  if(S.scope&&!S.w.entities[S.scope])S.scope=null;if(S.era&&!S.w.entities[S.era])S.era=null;
  const c=h.startsWith('c-')?h.slice(2):null,e=h.startsWith('e-')?h.slice(2):null;
  main.innerHTML=c?V.category(c):e?V.entry(e):({map:V.map,easy,base:V.base,entries:V.entries,sheet:V.sheetPage,export:exportPage,check:checkPage,data:dataPage,works:dataPage,help:helpPage}[h]||V.map)();
  $('#side').innerHTML=V.side(c||(e&&S.w.entities[e]?HOME[S.w.entities[e].type]:null));
  const ez=S.w.setup.method==='easy',tab=c?'map':e?'entries':{export:'sheet',check:'sheet',works:'data',help:'base'}[h]||h;$('.dock').innerHTML=(ez?[['easy','かんたん'],['map','海図'],['base','基本'],['sheet','まとめ'],['data','データ']]:[['map','海図'],['base','基本'],['entries','登録'],['sheet','まとめ'],['data','データ']]).map(([v,l])=>`<a href="#${v}">${l}</a>`).join('');document.querySelectorAll('.dock a').forEach(a=>a.getAttribute('href')==='#'+tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('#undo').disabled=!S.undo.length;$('#redo').disabled=!S.redo.length;
  if(fk&&!byTouch){const n=[...main.querySelectorAll('[data-fk]')].find(x=>x.dataset.fk===fk);if(n){n.focus({preventScroll:true});if(sc[0]!=null&&n.setSelectionRange)try{n.setSelectionRange(...sc);}catch{}}}
  scrollTo(0,y);if(aT!=null){const b=topOf(byData(...aK));if(b!=null&&Math.abs(b-aT)>=1)scrollBy(0,b-aT);}
}
function patch(f,ctx,k){ // 入力中は、その項目の見出しと計算欄だけを直す（入力欄を作り直さない）
  const n=byData('k',k);if(n?.querySelector('.fh'))steady(main.contains(document.activeElement)&&document.activeElement!==main?document.activeElement:null,()=>{n.querySelector('.fh .t').innerHTML=headTag(f,ctx);n.querySelector('.fh .v').innerHTML=headValue(f,ctx);const t=n.querySelector('.tools'),d=n.querySelector('.derive');if(t&&!t.contains(document.activeElement))t.innerHTML=tools(f,ctx);if(d&&!d.contains(document.activeElement))d.innerHTML=derive(f,ctx);});
  $('#undo').disabled=!S.undo.length;$('#redo').disabled=true;
}
const onData=()=>['#data','#works'].includes(location.hash);
const works=()=>loadList().then(c=>{if(c&&onData())render();}).catch(()=>toast('一覧を読み込めませんでした'));
addEventListener('hashchange',()=>{if(dlg.open)dlg.close();S.cq='';const g=pendingGo;pendingGo=null;render();if(onData())works();if(g){const n=[...main.querySelectorAll('.f')].find(x=>x.dataset.k.startsWith(g+'@'));if(n){n.scrollIntoView({block:'center'});n.querySelector('.fh').focus({preventScroll:true});return;}}scrollTo(0,0);main.focus({preventScroll:true});});
let tt;function toast(m,undo=false){const b=$('#toast');b.innerHTML=`<div><span>${esc(m)}</span>${undo?`<button type="button" data-a="${undo===true?'undo':undo}">元に戻す</button>`:''}</div>`;clearTimeout(tt);tt=setTimeout(()=>b.innerHTML='',undo?8000:3500);}
// 小窓は見出しに焦点を置く。選択欄に当てると、iPhoneでは次のタップがその欄を閉じるのに使われてしまう
function modal(html,foot){dlg.innerHTML=`<div class="in">${html}</div><div class="foot row">${foot||''}<button type="button" class="b q" data-a="close">閉じる</button></div>`;const h=dlg.querySelector('h2');h.tabIndex=-1;h.autofocus=true;if(!dlg.open){dlg.showModal();openedAt=Date.now();}h.focus({preventScroll:true});dlg.scrollTop=0;}
const goTo=h=>{if(location.hash==='#'+h)render();else location.hash=h;};
/* ---------- 値の書き換え ---------- */
const toNum=s=>{const t=String(s).normalize('NFKC').replace(/[,\s]/g,'');return t===''?null:/^-?\d+(\.\d+)?$/.test(t)?Number(t):undefined;};
function editRow(r,i,k2,sub,v,col){
  r.rows??=[];while(r.rows.length<=i)r.rows.push({});const row=r.rows[i];
  if(col.type==='money'){const m={n:null,cur:'',unit:'',...row[k2]};if(sub==='n'){const n=toNum(v);if(n===undefined)return false;m.n=n;}else{[m.cur,m.unit]=v?v.split('|'):['',''];delete m.was;}if(m.n==null&&!m.cur)delete row[k2];else row[k2]=m;}
  else if(col.type==='num'){const n=toNum(v);if(n===undefined)return false;if(n===null)delete row[k2];else row[k2]=n;}
  else if(col.type==='ref'){if(sub==='text')row[k2]={text:v};else if(v==='__t')row[k2]={text:''};else if(v)row[k2]={id:v};else delete row[k2];}
  else if(v==='')delete row[k2];else row[k2]=v;return true;
}
function bind(t,ev){
  const b=t.dataset.b;if(!b)return;const sel=t.tagName==='SELECT',v=t.value;if(sel!==(ev==='change'))return;
  if(b==='q'){S.q=v.trim();$('#hits').innerHTML=V.hitsHTML();return;}if(b==='cq'){S.cq=v.trim();$('#clist').innerHTML=V.categoryList(location.hash.slice(3));return;}
  if(b==='scope'){S.scope=v||null;S.draft.clear();return render();}if(b==='era'){S.era=v||null;S.draft.clear();return render();}if(b==='wage'){S.wage=+v;return render();}
  if(b==='oextra'){S.out.extra=v;return outRefresh();}if(b==='onote')return outNote(t.dataset.k,v);if(b==='cknote')return checkNote(t.dataset.v,v);if(b==='impfile')return;
  if(b==='note')return change(w=>w.setup.note=v,{key:'note',render:false});
  if(b==='quick'){const f=S.dict.fields.get(t.dataset.v);return change(w=>{ensureRec(w,f,{}).text=v;tidy(w,f,{});},{key:'q'+f.id,render:false});}
  const id=location.hash.startsWith('#e-')?location.hash.slice(3):null;
  if(b==='ename')return change(w=>{w.entities[id].name=v.trim()||'名前のない'+TYPES[w.entities[id].type];},{key:'en'+id,render:false}),$('main h2').textContent=S.w.entities[id].name;
  if(b==='ememo')return change(w=>w.entities[id].memo=v,{key:'em'+id,render:false});
  if(b==='parent')return change(w=>w.entities[id].parent=v||null);if(b==='tpl')return change(w=>w.entities[id].template=v||null);if(b==='link'&&v)return change(w=>toggleLink(w,id,v));
  if(b==='lkind'){const[a,c]=t.dataset.v.split('|');return change(w=>{const l=w.entities[a].links.find(x=>x.to===c);if(l)l.kind=v;},{key:'lk'+a+c,render:false});}
  if(b.startsWith('nm-')){nm[b.slice(3)]=v;return namesBody();}if(b.startsWith('lo-')){lot[b.slice(3)]=v;return lotteryBody();}
  const box=t.closest('.f');if(!box)return;const k=box.dataset.k,{f,ctx}=ctxOf(k);
  if(b==='num'){const n=toNum(v);t.setAttribute('aria-invalid',n===undefined);if(n===undefined){status('数字で書いてください。言葉で書くときは、下の欄へ');return;}}
  let ok=true;change(w=>{const r=ensureRec(w,f,ctx);r.state='set';r.origin='author';
    if(b==='num')r.num=toNum(v);else if(b==='cell'){ok=editRow(r,+t.dataset.i,t.dataset.k2,t.dataset.s||'',v,f.columns.find(c=>c.key===t.dataset.k2));if(!r.rows.some(x=>!isBlankRow(x)))r.rows=r.rows.length>1?r.rows:[];}else r[b]=v;tidy(w,f,ctx);},{key:sel?'':k+b+(t.dataset.i||'')+(t.dataset.k2||'')+(t.dataset.s||''),render:sel});
  if(!sel)patch(f,ctx,k);t.setAttribute('aria-invalid',!ok);if(!ok)status('数字で書いてください');
}
main.addEventListener('input',e=>bind(e.target,'input'));main.addEventListener('change',e=>bind(e.target,'change'));dlg.addEventListener('input',e=>bind(e.target,'input'));dlg.addEventListener('change',e=>{if(e.target.dataset.b)bind(e.target,'change');});
main.addEventListener('change',e=>{const t=e.target;if(t.dataset.a!=='hand')return;held=t;const k=t.closest('.f').dataset.k,{f,ctx}=ctxOf(k),own=getRec(S.w,f,ctx),v=t.value;
  if(v==='active'&&!own){S.draft.add(k);return render();}S.draft.delete(k);if(v==='inherit'&&!own)return render();
  const had=own&&hasValue(own);change(w=>setHandling(w,f,ctx,v));if(v==='active'&&!getRec(S.w,f,ctx)){S.draft.add(k);render();}held=null;if(v==='inherit'&&had)toast('上位の設定を引き継ぐようにしました',true);});
/* ---------- 操作 ---------- */
const A={
  undo(){back();$('#toast').innerHTML='';},redo:forward,close(){dlg.close();},
  toggle(t,k){S.open.has(k)?S.open.delete(k):S.open.add(k);render();},
  go(t){const f=S.dict.fields.get(t.dataset.v);if(!f.entity){S.open.add(f.id+'@'+(S.scope||'')+'~'+(S.era||''));const s=S.dict.catOf.get(f.id).subs.find(x=>x.fields.includes(f));if(f.density>depthOf(S.w.setup))S.more.add(s.id);S.more.add('rep:'+f.id);pendingGo=f.id;}},
  // 点検から、その値を決めた場所へ移る
  jump(t){const f=S.dict.fields.get(t.dataset.f),s=t.dataset.s||null,e=t.dataset.e||null;S.more.add('rep:'+f.id);pendingGo=f.id;
    if(f.entity){if(!S.w.entities[s])return;S.open.add(f.id+'@'+s);S.more.add('ent');return goTo('e-'+s);}
    S.scope=s;S.era=e;S.open.add(f.id+'@'+(s||'')+'~'+(e||''));const c=S.dict.catOf.get(f.id);S.more.add(c.subs.find(x=>x.fields.includes(f)).id);S.used=false;goTo('c-'+c.id);},
  method(t){const v=t.dataset.v,at=location.hash.slice(1)||home();setMethod(v);if(v==='easy')goTo('easy');else if(at==='easy')goTo('map');else render();},
  flag(t){const v=t.dataset.v;S.more.has(v)?S.more.delete(v):S.more.add(v);render();},
  ezlevel(t){const v=t.dataset.v;change(w=>toggleLevel(w,/^\d$/.test(v)?+v:v));},
  ezsp(t){if(twice(t))return;species(t,{tpl:S.dict.species.find(x=>x.id===t.dataset.v)});},ezsp2(t){if(twice(t))return;species(t,{id:t.dataset.v});},
  ezspadd(){const n=$('#zsp').value;if(!n.trim())return $('#zsp').focus();change(w=>addSpecies(w,n));toast(`「${n.trim()}」を足しました`,true);},
  eznone(t,k,f,x){change(w=>{const r=ensureRec(w,f,x);r.state=r.state==='absent'?'set':'absent';r.origin='author';tidy(w,f,x);});},
  common(){S.scope=S.era=null;S.draft.clear();render();},
  used(){S.used=!S.used;render();},more2(t){const v=t.dataset.v;S.more.has(v)?S.more.delete(v):S.more.add(v);render();},
  more(t,k){S.more.has(k)?S.more.delete(k):S.more.add(k);render();},
  // 選ぶたびに画面を作り直さず、その項目の表示だけを直す（iPhoneで次のタップが効かなくなるのを避ける）
  pick(t,k,f,x){if(twice(t))return;const was=getRec(S.w,f,x)?.state,had=!!was;change(w=>togglePick(w,S.dict,f,x,t.dataset.v),{render:false});const r=getRec(S.w,f,x);if(had&&was!=='set')return render();
    if(isSpecific(x)&&!f.entity&&had!==!!r){if(!r)S.draft.add(k);return render();}
    steady(t,()=>{t.closest('.op,.chips').querySelectorAll('[data-a=pick]').forEach(b=>b.setAttribute('aria-pressed',!!r?.picks?.includes(b.dataset.v)));patch(f,x,k);});},
  state(t,k,f,x){change(w=>{const r=ensureRec(w,f,x);r.state=t.dataset.v;r.origin='author';tidy(w,f,x);});if(isSpecific(x)&&!f.entity&&!getRec(S.w,f,x)){S.draft.add(k);render();}},
  merge(t,k,f,x){change(w=>{getRec(w,f,x).merge=t.dataset.v;});},lock(t,k,f,x){change(w=>{const r=getRec(w,f,x);r.locked=!r.locked;tidy(w,f,x);});},
  park(t,k,f,x){change(w=>setHandling(w,f,x,'parked'));toast('値を残したまま外しました',true);},use(t,k,f,x){change(w=>setHandling(w,f,x,'active'));},
  clear(t,k,f,x){change(w=>dropRec(w,f,x));toast(`「${f.label}」を消しました`,true);},
  rowadd(t,k,f,x){change(w=>{const r=ensureRec(w,f,x);r.rows=r.rows?.length?[...r.rows,{}]:[{},{}];});},rowdel(t,k,f,x){change(w=>{const r=getRec(w,f,x);r.rows.splice(+t.dataset.i,1);tidy(w,f,x);});toast('行を消しました',true);},
  draw1(t,k,f,x){change(w=>{const c=draw(w,S.dict,{targets:[{f,ctx:x}],rules:S.dict.rules});if(!applyDraw(w,S.dict,c))toast('いまの条件では、引ける候補がありません');});},
  setup(t){const k=t.dataset.k2,v=['era','tech'].includes(k)&&/^\d$/.test(t.dataset.v)?+t.dataset.v:k==='density'?+t.dataset.v:t.dataset.v;change(w=>{const s=w.setup;if(Array.isArray(s[k]))s[k]=s[k].includes(v)?s[k].filter(x=>x!==v):[...s[k],v];else s[k]=k==='scale'&&s[k]===v?'':v;});},
  addent(t){const T=t.dataset.v;let id;change(w=>{id=addEntity(w,T,'新しい'+TYPES[T]).id;},{render:false});goTo('e-'+id);setTimeout(()=>{const n=main.querySelector('[data-b=ename]');n?.focus();n?.select();},60);},
  there(t){const e=S.w.entities[t.dataset.v];if(e.type==='era')S.era=e.id;else S.scope=e.id;goTo('c-'+(HOME[e.type]==='history'?'foundation':'housing'));toast(`「${e.name}」だけの設定を決めます`);},
  escope(t){change(w=>{const e=w.entities[location.hash.slice(3)],v=t.dataset.v;e.scope=e.scope.includes(v)?e.scope.filter(x=>x!==v):[...e.scope,v];});},eera(t){change(w=>{const e=w.entities[location.hash.slice(3)],v=t.dataset.v;e.era=e.era.includes(v)?e.era.filter(x=>x!==v):[...e.era,v];});},
  sug(t){const id=location.hash.slice(3),f=S.dict.fields.get(t.dataset.f);change(w=>{if(t.dataset.v){const r=getRec(w,f,{entity:id});if(!r?.picks?.includes(t.dataset.v))togglePick(w,S.dict,f,{entity:id},t.dataset.v);}else ensureRec(w,f,{entity:id})[f.type==='multi'||f.type==='single'?'free':'text']=t.dataset.t;});},
  unlink(t){const[a,b]=t.dataset.v.split('|');change(w=>toggleLink(w,a,b));},
  epark(){const id=location.hash.slice(3);change(w=>{const e=w.entities[id];e.use=isActive(e)?'parked':'active';});},
  ecopy(){const id=location.hash.slice(3);let n;change(w=>{const e=structuredClone(w.entities[id]);n=e.id=uid('e');e.name+='（写し）';w.entities[n]=e;},{render:false});goTo('e-'+n);toast('複製しました。「違い」の設定は、元の登録にだけ付いています');},
  edel(){const id=location.hash.slice(3),e=S.w.entities[id],r=references(S.w,id),own=r.filter(x=>['scope','era'].includes(x.kind)).reduce((n,x)=>n+x.count,0),o=ofType(S.w,e.type).filter(x=>x.id!==id);
    modal(`<h2 id="dlgt">「${esc(e.name)}」を消す</h2>${r.length?`<p>ほかの場所で使われています。</p><ul>${r.map(x=>`<li>${x.label}：${x.count}件${x.names?`（${esc(x.names.slice(0,5).join('、'))}${x.names.length>5?'など':''}）`:''}</li>`).join('')}</ul>${o.length?`<label class="l">使われていた場所を、別の登録に付け替える<select id="delto"><option value="">付け替えない</option>${o.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>`:''}<p class="s">付け替えないと、参照は外れ、表には名前だけが文字で残ります。${own?`ここだけの設定${own}件も一緒に消えます。`:''}迷うときは「一時的に外しておく」が安全です。</p>`:'<p>ほかの場所では使われていません。</p>'}`,`<button type="button" class="b p" data-a="edel2" data-v="${id}">消す</button>`);},
  edel2(t){const to=$('#delto')?.value||null,n=S.w.entities[t.dataset.v].name;change(w=>deleteEntity(w,t.dataset.v,{to}),{render:false});dlg.close();goTo('entries');toast(`「${n}」を消しました`,true);},
  /* 作品 */
  async newworld(){const kept=await open(newWorld(),{fresh:true});goTo('map');toast('新しい世界を始めました'+(kept?'。前の世界も残っています':''));},
  async opensample(){try{const w=migrate(await(await fetch('samples/mist.world.json')).json());w.id=uid('w');const kept=await open(w,{fresh:true});goTo('map');toast('見本を開きました'+(kept?'。前の世界も残っています':''));}catch{toast('見本を読み込めませんでした');}},
  homeseen(){try{localStorage.setItem(HOME_SEEN,'1');}catch{}$('#homenote')?.remove();main.focus({preventScroll:true});toast('「使い方と注意」で、いつでも読めます');},
  async overwrite(){await overwrite();$('#notice').innerHTML='';},reload(){location.reload();},
  /* プリセット */
  preset(t){const p=S.dict.presets.find(x=>x.id===t.dataset.v);pl=plan(S.w,S.dict,p);const lab=a=>a.map(x=>S.dict.options.get(x).label).join('、'),SL={modes:'世界の基盤',era:'時代の雰囲気',tech:'技術水準',scale:'世界の規模'},D=S.dict.setup,st=(k,v)=>[].concat(v).map(x=>k==='modes'?D.modes.find(m=>m.id===x)?.label:k==='scale'?D.scales.find(m=>m.id===x)?.label:D.levels.find(m=>m.n===x)?.label||D.levelSpecial.find(m=>m.id===x)?.label).join('、');
    const ch=(id,can,now,next)=>`<fieldset class="hand"><legend>${esc(id.t)}</legend>${can.map(c=>`<label><input type="radio" name="p:${id.k}" value="${c}" ${c==='keep'?'checked':''}><span><b>${{keep:'今のまま',replace:'置き換える',both:'両方入れる'}[c]}</b><br><span class="s">${esc({keep:now,replace:next,both:now+'、'+next}[c])}</span></span></label>`).join('')}${can.length===1?'<p class="s">固定してあるため、変えられません。</p>':''}</fieldset>`;
    const add=[...pl.setup.filter(s=>s.state==='add').map(s=>[SL[s.key],st(s.key,s.value)]),...pl.adds.map(a=>[a.f.label,lab(a.picks)])],con=pl.conflicts.map(c=>ch({k:c.f.id,t:c.f.label},c.can,(c.rec.use==='blocked'?'適用しない':c.rec.use==='parked'?'外してある：':'')+valueText(S.w,S.dict,c.f,c.rec),lab(c.picks))).concat(pl.setup.filter(s=>s.state==='conflict').map(s=>ch({k:'setup.'+s.key,t:SL[s.key]},Array.isArray(s.value)?['keep','replace','both']:['keep','replace'],st(s.key,s.current),st(s.key,s.value))));
    modal(`<h2 id="dlgt">${esc(p.label)}</h2><p>${esc(p.desc)}</p>${con.length?`<h4>すでに決めたこととぶつかる</h4><div class="rows">${con.join('')}</div>`:''}${add.length?`<h4>新しく入る</h4>${add.map(([a,b])=>`<div>${esc(a)}：<b>${esc(b)}</b></div>`).join('')}`:''}${!con.length&&!add.length?'<p>どれも、すでに同じ設定になっています。</p>':''}`,'<button type="button" class="b p" data-a="preset2">入れる</button>');},
  preset2(){const c={};dlg.querySelectorAll('input[type=radio]:checked').forEach(x=>c[x.name.slice(2)]=x.value);const n=change(w=>applyPlan(w,S.dict,pl,c));dlg.close();toast(n?`${n}か所に入れました`:'変わったところはありません',!!n);},
  /* 抽選 */
  lottery(t){const v=t.dataset.v;lot={v,add:'0',cat:v.startsWith('e:')||v==='all'?'':v};
    // まだ引ける項目がなければ、新しく足す数を3で見せる（入れるかどうかは一覧で選ぶ）
    if(v==='all'&&!targets(S.w,S.dict,{all:true}).targets.length)lot.add='3';lotteryOpen();},reroll(){lotteryBody();},
  lottery2(){const on=[...dlg.querySelectorAll('.li input')].map(x=>x.checked),c=lot.ch.filter((_,i)=>on[i]);if(!c.length)return dlg.close();const n=change(w=>applyDraw(w,S.dict,c));dlg.close();toast(`${n}項目を変えました`,true);},
  /* 命名 */
  async names(t,k,f,x){nm={target:t.dataset.v,source:'words',cat:'',lang:'',q:'',ent:t.dataset.e||null,f:t.dataset.e?null:f,x,k};modal('<h2 id="dlgt">名前の候補</h2><p class="s">辞書を読み込んでいます…</p>');try{S.names??=Object.fromEntries(await Promise.all(['targets','words','nature','family','myth'].map(async n=>[n,await(await fetch(`data/naming/${n}.json`)).json()])));}catch{modal('<h2 id="dlgt">名前の候補</h2><p>名前の辞書を読み込めませんでした。通信を確かめて、もう一度開いてください。</p>');return;}
    const T=S.names.targets.targets[nm.target],s=[['words','外国語の言葉から'],['nature','自然・古典の言葉から'],...(T.family?[['family','家名の候補']]:[]),...(T.myth?[['myth','神話の名（参考）']]:[])];
    modal(`<h2 id="dlgt">${esc(T.label)}の名前</h2><div class="g"><label class="l">探し方<select data-b="nm-source">${s.map(([a,b])=>`<option value="${a}">${b}</option>`).join('')}</select></label><div id="nmopt"></div><label class="l">意味や響きで探す<input type="search" data-b="nm-q" placeholder="例：希望、霧、鳥"></label></div><div id="nmlist"></div>`,'<button type="button" class="b" data-a="renames">別の候補を引く</button>');namesBody(true);},
  renames(){namesBody();},
  usename(t){const c=nm.list[+t.dataset.i];change(w=>{if(nm.ent)w.entities[nm.ent].name=c.name;else{const r=ensureRec(w,nm.f,nm.x);r.state='set';if(nm.f.type==='table'){r.rows=(r.rows||[]).filter(x=>!isBlankRow(x));const cs=nm.f.columns,o={[cs[0].key]:c.name};if(cs[1]?.label==='読み'&&c.reading)o[cs[1].key]=c.reading;r.rows.push(o);}else r.text=c.name;}});dlg.close();toast(`「${c.name}」を入れました`,true);},
  /* 参考の値段 */
  sample(t,k,f,x){const cur=ofType(S.w,'currency'),P=S.dict.priceSamples;sm={k,f,x};modal(`<h2 id="dlgt">参考の値段を入れる</h2><p class="s">${esc(P.notice)}</p>${cur.length?'':'<p class="panel">通貨が未登録のため、数だけを入れます。日給と比べるには、後で通貨を選んでください。</p>'}<label class="l">どんな街か<select id="smk">${P.samples.map((s,i)=>`<option value="${i}">${esc(s.label)}（${esc(s.desc)}）</option>`).join('')}</select></label><label class="l">日雇い一日分の賃金<input id="smw" inputmode="decimal" value="100"></label>${cur.length?`<label class="l">通貨と額面<select id="smc">${cur.flatMap(e=>{const u=currencyUnits(viewOf(S.w),e.id);return u.length?u.map(y=>[e.id+'|'+y.name,`${y.name}（${e.name}）`]):[[e.id+'|',e.name]];}).map(([a,b])=>`<option value="${esc(a)}">${esc(b)}</option>`).join('')}</select></label>`:''}<p class="s">物価表の最後に足します。すでにある行は変えません。</p>`,'<button type="button" class="b p" data-a="sample2">足す</button>');},
  sample2(){const s=S.dict.priceSamples.samples[+$('#smk').value],g=toNum($('#smw').value),[cur,unit]=($('#smc')?.value||'|').split('|');if(!(g>0)){toast('賃金は、0より大きい数で書いてください');return;}const r2=n=>n*g/s.wage>=10?Math.round(n*g/s.wage):+(n*g/s.wage).toPrecision(2);
    change(w=>{const r=ensureRec(w,sm.f,sm.x);r.state='set';r.rows=[...(r.rows||[]).filter(x=>!isBlankRow(x)),...s.items.map(([item,n])=>({item,price:{n:r2(n),cur,unit},note:'創作の参考例'}))];});dlg.close();toast(`${s.items.length}行を足しました`,true);},
};
// ホーム画面の注意を閉じたかどうか。作品の保存領域とは別に置くので、作品の切り替え・削除・リセットでは変わらない
const HOME_SEEN='worldbuildingStudio.homeNoteClosed',homeSeen=()=>{try{return localStorage.getItem(HOME_SEEN)==='1';}catch{return false;}};
const WK=worksActions({render,toast,modal,goTo,home,dlg,$});Object.assign(A,outActions({render,toast}),checkActions({toast}),WK.A);
main.addEventListener('change',e=>{if(e.target.id==='impfile')WK.file(e.target);});
let pl,lot,nm,sm;
// 同じ候補への、0.35秒以内の二度目は数えない。二度押しの癖や震えで、選んだものが外れるのを防ぐ
let lastPick={v:'',at:0};function twice(t){const n=Date.now(),v=(t.closest('.f')?.dataset.k||'')+t.dataset.v,d=lastPick.v===v&&n-lastPick.at<350;lastPick={v,at:n};return d;}
function species(t,o){const r=change(w=>toggleSpecies(w,o),{render:false});t.setAttribute('aria-pressed',r==='added');if(r==='parked')toast('書いた内容があるので、消さずに外しました',true);}
function lotteryOpen(){
  const ent=lot.v.startsWith('e:')?lot.v.slice(2):null,t=ent?`「${esc(S.w.entities[ent].name)}」を引く`:lot.v==='all'?'おまかせで引く':`${esc(S.dict.cats.find(c=>c.id===lot.v).label)}を引く`;
  modal(`<h2 id="dlgt">${t}</h2><p class="s">引き直すのは、いま使っている項目だけです。新しい項目を足したいときは、数を選んでください。</p>${ent?'':`<div class="${lot.v==='all'?'money':''}">${lot.v==='all'?`<label class="l">カテゴリ<select data-b="lo-cat"><option value="">すべて</option>${S.dict.cats.map(c=>`<option value="${c.id}">${c.label}</option>`).join('')}</select></label>`:''}<label class="l">新しく足す項目<select data-b="lo-add">${[0,1,3,5,8].map(n=>`<option value="${n}" ${+lot.add===n?'selected':''}>${n?n+'個':'足さない'}</option>`).join('')}</select></label></div>`}<div id="lolist"></div>`,'<button type="button" class="b p" data-a="lottery2" id="logo">選んだものを入れる</button><button type="button" class="b" data-a="reroll">引き直す</button>');lotteryBody();
}
// 一覧だけを入れ替える。上の選択欄は作り直さない
function lotteryBody(){
  const ent=lot.v.startsWith('e:')?lot.v.slice(2):null,here={scope:S.scope,era:S.era},cats=lot.cat?[lot.cat]:null;
  const o=ent?{entity:ent}:lot.v==='all'?{all:true,cats}:{...here,cats},T=targets(S.w,S.dict,o),add=ent?0:+lot.add;
  lot.ch=draw(S.w,S.dict,{targets:T.targets,add,addCats:cats,...(lot.v==='all'?{}:here),rules:S.dict.rules});
  const lab=a=>a.map(x=>S.dict.options.get(x)?.label||'').join('、')||'—',where=c=>c.ctx.entity?S.w.entities[c.ctx.entity].name:[c.ctx.scope&&S.w.entities[c.ctx.scope].name,c.ctx.era&&S.w.entities[c.ctx.era].name].filter(Boolean).join('・'),why={};T.skipped.forEach(x=>why[x.why]=(why[x.why]||0)+1);delete why['選択式ではない'];
  $('#logo').disabled=!lot.ch.length;
  $('#lolist').innerHTML=(lot.ch.length?lot.ch.map((c,i)=>`<label class="li"><input type="checkbox" checked data-i="${i}"><span><b>${esc(c.f.label)}</b>${where(c)?` <small>${esc(where(c))}</small>`:''}${c.isNew?' <span class="tag">新しく足す</span>':''}<br>${c.isNew?'':`<span class="s">${esc(lab(c.before))} → </span>`}${esc(lab(c.after))}</span></label>`).join(''):'<p class="empty">引ける項目がありません。新しく足す数を選ぶか、先に何か選んでください。</p>')
   +(Object.keys(why).length?`<p class="s">変えない項目：${Object.entries(why).map(([a,n])=>`${a}（${n}）`).join('、')}</p>`:'');
}
function namesBody(first){
  const D=S.names,w=nm.source==='words',opt=$('#nmopt');if(first||nm.last!==nm.source){nm.cat='';nm.lang='';opt.innerHTML=w?`<label class="l">意味のまとまり<select data-b="nm-cat"><option value="">${esc(D.targets.targets[nm.target].label)}に合うもの</option>${D.words.categories.map(c=>`<option value="${c.id}">${esc(c.label)}</option>`).join('')}</select></label><label class="l">言葉の種類<select data-b="nm-lang"><option value="">すべて</option>${Object.entries(D.words.languages).map(([k,l])=>`<option value="${k}">${l.label}</option>`).join('')}</select></label>`:nm.source==='nature'?`<label class="l">分類<select data-b="nm-cat"><option value="">${esc(D.targets.targets[nm.target].label)}に合うもの</option>${[...new Set(D.nature.entries.map(e=>e.cat))].map(c=>`<option>${esc(c)}</option>`).join('')}</select></label>`:nm.source==='family'?'<label class="l">系統<select data-b="nm-cat"><option value="">すべて</option><option value="japanese">現代の日本風</option><option value="wafu">和風</option><option value="western">西洋風</option></select></label>':'';nm.last=nm.source;}
  const p=pool(D,nm.target,nm),ref=nm.source==='myth';nm.list=ref?p.slice(0,30):sample(p,6);
  $('#nmlist').innerHTML=`<p class="s">${p.length}件から${nm.list.length}件。${w?D.words.notice.split('。')[1]+'。':esc((D[nm.source].notice||''))}</p>`+(nm.list.map((c,i)=>`<div class="nm"><span><b>${esc(c.name)}</b>${c.reading&&c.reading!==c.name?` <small>${esc(c.reading)}</small>`:''}<br><small>${esc(c.origin)}　${esc(c.gloss)}${c.overlap?'　'+esc(c.overlap):''}${c.verify?`　［${esc(c.verify)}］`:''}</small></span>${ref?'':`<button type="button" class="b sm" data-a="usename" data-i="${i}">使う</button>`}</div>`).join('')||'<p class="empty">見つかりません。別の言葉で探してください。</p>');
}
const act=t=>{const k=t.closest('.f')?.dataset.k,x=k?ctxOf(k):{};held=t;try{A[t.dataset.a]?.(t,k,x.f,x.ctx);}finally{held=null;}};
let done=null;// 指で確定した直後に、同じ場所へ遅れて届くclickは無視する（開いたばかりの小窓を閉じてしまうため）
document.addEventListener('click',e=>{if(done&&e.detail&&Date.now()-done.at<700&&Math.hypot(e.clientX-done.x,e.clientY-done.y)<25){e.preventDefault();return;}
  if(e.target===dlg){if(Date.now()-openedAt>400)dlg.close();return;}const t=e.target.closest('[data-a]');if(t&&t.dataset.a!=='hand')act(t);});
addEventListener('touchstart',()=>{byTouch=true;},{passive:true,capture:true});addEventListener('keydown',e=>{if(e.key==='Tab')byTouch=false;},true);addEventListener('mousemove',e=>{if(e.movementX||e.movementY)byTouch=false;},{passive:true});
/* 指でのタップは、離した時点で確定する。iPhoneでは、clickが届かず二度押しが必要になることがあるため。
   スクロール、長押し、複数の指、流れている画面を止めるための接触では動かさない */
let tp=null,scrolled=0;addEventListener('scroll',()=>{scrolled=Date.now();},{passive:true,capture:true});
document.addEventListener('touchstart',e=>{const b=e.target.closest?.('button[data-a]:not([data-native])');tp=b&&e.touches.length===1&&Date.now()-scrolled>120?{b,x:e.touches[0].clientX,y:e.touches[0].clientY,at:Date.now()}:null;},{passive:true});
document.addEventListener('touchmove',e=>{if(tp&&Math.hypot(e.touches[0].clientX-tp.x,e.touches[0].clientY-tp.y)>10)tp=null;},{passive:true});
document.addEventListener('touchcancel',()=>{tp=null;});
document.addEventListener('touchend',e=>{const p=tp;tp=null;
  // 触れている間に一覧が描き直されたら、同じ場所の同じボタンとして扱う
  if(p&&!p.b.isConnected){const n=document.elementFromPoint(p.x,p.y)?.closest('button[data-a]');if(n&&n.dataset.a===p.b.dataset.a&&n.dataset.v===p.b.dataset.v)p.b=n;}
  if(!p||!e.cancelable||p.b.disabled||!p.b.isConnected||Date.now()-p.at>600||scrolled>p.at)return;e.preventDefault();const a=document.activeElement;done={x:p.x,y:p.y,at:Date.now()};if(a!==p.b&&/^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName))a.blur();act(p.b);},{passive:false});
dlg.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.id==='wn'){e.preventDefault();dlg.querySelector('[data-a=wname2]').click();}});
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)){e.preventDefault();e.shiftKey?forward():back();}});
/* ---------- 起動 ---------- */
on({render,status(t){if(t)$('#saved').textContent=t;else if($('#ezout')){$('#ezout').innerHTML=outHTML();$('#ezmap').innerHTML=V.atlas();}$('#undo').disabled=!S.undo.length;},conflict(){status('保存を止めています');$('#notice').innerHTML=`<div class="w"><p><b>この作品は、別の画面で先に変更されています。</b> 上書きを防ぐため、この画面の保存を止めました。</p><div class="row"><button type="button" class="b sm" data-a="reload">別の画面の内容を開く</button><button type="button" class="b sm" data-a="overwrite">この画面の内容で上書きする</button></div></div>`;}});
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});
(async()=>{
  try{S.dict=indexDict(await(await fetch('data/bundle.json')).json());}catch{main.innerHTML='<h2>辞書を読み込めませんでした</h2><p>通信を確かめて、開き直してください。書いた設定は消えていません。</p>';return;}
  const note=[];
  try{S.store=await openStore(dbName(document.querySelector('meta[name=wbs-channel]')?.content));}catch(e){S.store=memoryStore();note.push(`このブラウザでは保存できません（${e.message}）。この画面を閉じると、書いた内容は消えます。`);}
  try{const n=await adopt(S.store,dbName('dev'));if(n)note.push(`これまでの検証版で作った${n}作品を引き継ぎました。`);}catch{}
  try{const r=await restore(S.store);if(r.world){S.w=r.world;S.rev=r.world.rev;}else S.w=newWorld();if(r.unreadable)note.push(`「${r.unreadable.title}」を開けませんでした。${r.unreadable.why}。消さずに残し、新しい世界を開いています。`);}catch{S.w=newWorld();note.push('保存してある作品を読み込めませんでした。元のデータには触れていません。');}
  // iPhoneのホーム画面から「Webアプリ」として開くと、保存場所がSafariと別になる。作品が消えたように見えるので知らせる
  const home=navigator.standalone===true&&!hasInput(S.w)&&!homeSeen();
  $('#notice').innerHTML=(note.length?`<div class="w">${note.map(x=>`<p>${esc(x)}</p>`).join('')}</div>`:'')+(home?`<div class="w shut" id="homenote" role="note"><p>ホーム画面から開いたときの保存場所は、Safariとは別です。Safariで作った作品は、消えていません。使いたいときは、Safariの「データ」でJSONを保存し、ここの「データ」で読み込んでください。</p><button type="button" class="x" data-a="homeseen" aria-label="この注意を閉じる">×</button></div>`:'');
  status(S.store.kind==='memory'?'この画面を閉じると消えます':'自動で保存します');render();window.__booted=true;if(onData())works();matchMedia('(min-width:700px)').addEventListener('change',render);
})();
