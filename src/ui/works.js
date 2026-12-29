// 作品の一覧、控え、読み込み。
import {S,flush,open,halt,change} from './state.js';
import {esc} from './field.js';
import {workTitle,worldName,fileName} from '../core/document.js';
import {newWorld,migrate} from '../core/model.js';
import {parse,bring,duplicate,toJSON,toBackup,ImportError} from '../core/io.js';
import {saveFile} from './out.js';
const when=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleString('ja-JP',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});};
const all=()=>(S.list||[]).map(w=>w.id===S.w.id?S.w:w).sort((a,b)=>String(b.meta?.updatedAt||'').localeCompare(String(a.meta?.updatedAt||'')));
const by=id=>all().find(w=>w.id===id),readable=w=>{try{migrate(w);return true;}catch{return false;}};
// 保存領域の一覧を読み直す。変わっていれば真
export async function loadList(){await flush();const l=await S.store.list(),k=x=>JSON.stringify((x||[]).map(w=>[w.id,w.rev,w.meta?.title]));const c=k(l)!==k(S.list)||!S.list;S.list=l;return c;}
const title=w=>{try{return workTitle(w);}catch{return w.meta?.title||'名前のない作品';}};
function item(w){
  const cur=w.id===S.w.id,ok=readable(w),k='wk:'+w.id,more=S.more.has(k),n=ok?worldName(w):'',v=`data-v="${esc(w.id)}"`;
  return`<section class="wk"><h3>${esc(title(w))}</h3><p class="s">${cur?'<span class="tag">いま開いている</span> ':''}${n&&n!==title(w)?`世界の名前：${esc(n)}　`:''}${esc(when(w.meta?.updatedAt))}${ok?'':'　この版では開けません。データは残しています。'}</p>
  <div class="row">${cur?'<a class="b sm" href="#map">続きを作る</a>':ok?`<button type="button" class="b sm" data-a="wopen" ${v}>開く</button>`:''}<button type="button" class="b sm q" data-a="flag" data-v="${esc(k)}" aria-expanded="${more}">${more?'操作を閉じる':'ほかの操作'}</button></div>
  ${more?`<div class="row gap">${ok?`<button type="button" class="b sm" data-a="wname" ${v}>作品名を変える</button><button type="button" class="b sm" data-a="wcopy" ${v}>複製する</button>`:''}<button type="button" class="b sm" data-native data-a="wsave" ${v}>JSONで保存</button><button type="button" class="b sm" data-a="wdel" ${v}>削除する</button></div>`:''}</section>`;
}
export function worksPage(){
  const imp=S.more.has('imp');return`<p class="s"><a href="#base">基本</a> ＞ 作品の一覧と控え</p><h2>作品の一覧と控え</h2>
  <div class="row"><button type="button" class="b" data-a="newworld">新しい世界を始める</button></div>
  <div id="wlist">${S.list?all().map(item).join('')||'<p class="empty">まだ保存した作品はありません。</p>':'<p class="empty">読み込んでいます…</p>'}</div>
  <h3>控えを取る</h3><p class="s">作品は、このブラウザの中だけにあります。閲覧データを消したときや、長く開かなかったときに、消えることがあります。大切な作品は、ファイルにも残してください。</p><div class="row"><button type="button" class="b sm" data-native data-a="wbackup" ${S.list?.length?'':'disabled'}>すべての作品を一つのファイルに保存</button></div>
  <h3>控えから戻す・取り込む</h3><p class="s">この工房で書き出したJSONを読み込みます。いまある作品には上書きしません。</p><div class="row"><button type="button" class="b sm" data-a="flag" data-v="imp" aria-expanded="${imp}">${imp?'閉じる':'JSONを読み込む'}</button></div>
  ${imp?`<div class="panel gap"><label class="l">ファイルを選ぶ<input type="file" id="impfile" accept=".json,application/json,text/plain" data-b="impfile"></label><label class="l">または、JSONの全文を貼り付ける<textarea id="imptext" spellcheck="false"></textarea></label><div class="row gap"><button type="button" class="b sm" data-a="imptext">中身を確かめる</button></div></div>`:''}`;
}
let got=null,gone=null;
export const worksActions=({render,toast,modal,goTo,home,dlg,$})=>{
  const reload=async()=>{await loadList();render();};
  const list=(l,h)=>l.length?`<h4>${h}</h4><ul>${l.slice(0,8).map(x=>`<li>${esc(x.where?`${x.where}：${x.why}`:x)}</li>`).join('')}${l.length>8?`<li>ほか${l.length-8}件</li>`:''}</ul>`:'';
  function preview(text){
    try{got=parse(text,S.dict);}catch(e){got=null;modal(`<h2 id="dlgt">読み込めませんでした</h2><p>${esc(e instanceof ImportError?e.message:'データの形が壊れています')}。</p><p class="s">いまの作品には、何も起きていません。</p>`);return;}
    const back=got.kind==='backup',have=x=>x.world&&(S.list||[]).some(w=>w.id===x.world.id);
    modal(`<h2 id="dlgt">${back?`控えの中の作品（${got.items.length}）`:'取り込む作品'}</h2>${back&&got.at?`<p class="s">${esc(when(got.at))}に保存した控え</p>`:''}${got.items.map((x,i)=>`<div class="li ${back?'':'solo'}"><input type="checkbox" id="g${i}" data-i="${i}" ${x.error?'disabled':'checked'} ${back?'':'hidden'}><div><label for="g${i}"><b>${esc(x.title)}</b></label>${x.error?`<p class="s">取り込めません：${esc(x.error)}</p>`:`<p class="s">設定${x.settings}件・登録${x.entities}件${x.updatedAt?`・${esc(when(x.updatedAt))}`:''}${have(x)?'。同じ作品があります。内容が違えば、上書きせず「（読み込み）」を付けて別に足します':''}</p>${list(x.notes,'知らせておくこと')}${list(x.fixes,'直したところ')}${list(x.drops,'取り込めないもの')}${x.drops.length?'<p class="s">取り込めないものは、元のファイルには残っています。</p>':''}`}</div></div>`).join('')}`,`<button type="button" class="b p" data-a="impgo" ${got.items.some(x=>x.world)?'':'disabled'}>取り込む</button>`);
  }
  return{
    A:{
      async wopen(t){try{const w=migrate(await S.store.load(t.dataset.v));await open(w);goTo(home());toast(`「${title(w)}」を開きました`);}catch(e){toast(e.message||'開けませんでした');}},
      wname(t){const w=by(t.dataset.v);modal(`<h2 id="dlgt">作品名を変える</h2><p class="s">一覧とファイル名に使う名前です。世界の名前とは別に付けられます。空にすると、世界の名前を使います。</p><label class="l">作品名<input id="wn" maxlength="80" value="${esc(w.meta?.title)}" placeholder="${esc(worldName(w))}"></label>`,`<button type="button" class="b p" data-a="wname2" data-v="${esc(w.id)}">変える</button>`);},
      async wname2(t){const id=t.dataset.v,v=$('#wn').value.trim();dlg.close();if(id===S.w.id)change(w=>{w.meta.title=v;});else{const w=await S.store.load(id);w.meta={...w.meta,title:v};await putBack(w);}await reload();toast('作品名を変えました');},
      async wcopy(t){await flush();const w=by(t.dataset.v),n=duplicate(migrate(structuredClone(w)));await S.store.add(n);await reload();toast(`「${title(n)}」を作りました`);},
      wsave(t){const w=by(t.dataset.v);saveFile(fileName(title(w),'再編集用','json',new Date()),'application/json',toJSON(w));toast('JSONを保存します');},
      wbackup(){saveFile(fileName('世界観設計工房','全作品の控え','json',new Date()),'application/json',toBackup(all()));toast(`${all().length}作品の控えを保存します`);},
      wdel(t){const w=by(t.dataset.v);modal(`<h2 id="dlgt">「${esc(title(w))}」を削除する</h2><p>この作品の設定と登録が、すべて消えます。直後なら取り消せますが、画面を閉じると戻せません。</p><div class="row"><button type="button" class="b sm" data-native data-a="wsave" data-v="${esc(w.id)}">先にJSONで保存する</button></div>`,`<button type="button" class="b p" data-a="wdel2" data-v="${esc(w.id)}">削除する</button>`);},
      async wdel2(t){const id=t.dataset.v,cur=id===S.w.id;dlg.close();await halt();gone={w:await S.store.load(id)||structuredClone(S.w),cur};await S.store.remove(id);S.more.delete('wk:'+id);await loadList0();
        if(cur){const n=all().find(readable);await open(n?migrate(structuredClone(n)):newWorld(),{fresh:!n});}await reload();toast(`「${title(gone.w)}」を削除しました`,'undel');},
      async undel(){if(!gone)return;const w=gone.w,c=gone.cur;gone=null;$('#toast').innerHTML='';await S.store.add(w);if(c)await open(migrate(w));await reload();toast('削除を取り消しました');},
      imptext(){preview($('#imptext').value);},
      async impgo(){const on=[...dlg.querySelectorAll('.li input')].filter(x=>x.checked).map(x=>got.items[+x.dataset.i]?.world).filter(Boolean),one=got.kind==='world';if(!on.length)return dlg.close();dlg.close();await flush();
        const r=await bring(S.store,on);S.more.delete('imp');if(one){const w=migrate(await S.store.load((r.added[0]||r.same[0]).id));await open(w);await loadList();goTo(home());toast(r.added.length?`「${title(w)}」を取り込みました`:'同じ内容の作品がすでにあるので、それを開きました');}
        else{await reload();toast(`${r.added.length}作品を足しました${r.same.length?`。同じ内容の${r.same.length}作品は、そのままです`:''}`);}},
    },
    async file(input){const f=input.files?.[0];if(!f)return;try{if(f.size>20e6)throw 0;preview(await f.text());}catch{modal('<h2 id="dlgt">読み込めませんでした</h2><p>ファイルを開けないか、大きすぎます（20MBまで）。</p>');}input.value='';},
  };
  async function loadList0(){S.list=await S.store.list();}
  // 開いていない作品の書き換え。いま開いている作品の印は動かさない
  async function putBack(w){await S.store.put({...w,rev:(w.rev||0)+1});}
};
