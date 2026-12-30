// データ。作品の一覧・切り替え、控え、読み込み、新規作成、リセット。
import {S,flush,open,halt,change,clearView} from './state.js';
import {esc} from './field.js';
import {workTitle,worldName,fileName} from '../core/document.js';
import {newWorld,migrate,hasInput,resetWorld} from '../core/model.js';
import {parse,bring,duplicate,toJSON,toBackup,ImportError} from '../core/io.js';
import {saveFile,copyText} from './out.js';
const when=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleString('ja-JP',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});};
const all=()=>(S.list||[]).map(w=>w.id===S.w.id?S.w:w).sort((a,b)=>(b.id===S.w.id)-(a.id===S.w.id)||String(b.meta?.updatedAt||'').localeCompare(String(a.meta?.updatedAt||'')));
const by=id=>all().find(w=>w.id===id),readable=w=>{try{migrate(w);return true;}catch{return false;}};
// 保存領域の一覧を読み直す。変わっていれば真
export async function loadList(){await flush();const l=await S.store.list(),k=x=>JSON.stringify((x||[]).map(w=>[w.id,w.rev,w.meta?.title]));const c=k(l)!==k(S.list)||!S.list;S.list=l;return c;}
const title=w=>{try{return workTitle(w);}catch{return w.meta?.title||'名前のない作品';}};
function item(w){
  const cur=w.id===S.w.id,ok=readable(w),k='wk:'+w.id,more=S.more.has(k),n=ok?worldName(w):'',v=`data-v="${esc(w.id)}"`;
  return`<section class="wk"><h3>${esc(title(w))}</h3><p class="s">${cur?'<span class="tag">いま開いている</span> ':''}${n&&n!==title(w)?`世界の名前：${esc(n)}　`:''}${esc(when(w.meta?.updatedAt))}${ok?'':'　この版では開けません。データは残しています。'}</p>
  <div class="row">${cur?`<button type="button" class="b sm" data-native data-a="wsave" ${v}>JSONで保存</button>`:ok?`<button type="button" class="b sm" data-a="wopen" ${v}>開く</button>`:''}<button type="button" class="b sm q" data-a="flag" data-v="${esc(k)}" aria-expanded="${more}">${more?'操作を閉じる':'ほかの操作'}</button></div>
  ${more?`<div class="row gap">${ok?`<button type="button" class="b sm" data-a="wname" ${v}>作品名を変える</button><button type="button" class="b sm" data-a="wcopy" ${v}>複製する</button>`:''}${cur?`<button type="button" class="b sm" data-native data-a="wjson">JSONを全文コピー</button>`:`<button type="button" class="b sm" data-native data-a="wsave" ${v}>JSONで保存</button>`}<button type="button" class="b sm" data-a="wdel" ${v}>削除する</button></div>`:''}</section>`;
}
export function dataPage(){
  const imp=S.more.has('imp'),has=hasInput(S.w);return`<h2>データ</h2><p class="s">作品の切り替えと、控えの出し入れをする場所です。作品は、このブラウザの中に自動で保存しています。</p>
  <h3>作品</h3><div id="wlist">${S.list?all().map(item).join('')||'<p class="empty">まだ保存した作品はありません。</p>':'<p class="empty">読み込んでいます…</p>'}</div>
  <div class="row gap"><button type="button" class="b" data-a="newworld">新しい世界を始める</button></div><p class="s">白紙の作品を一つ増やします。いまの作品は、一覧に残ります。</p>
  <h3>控えを取る</h3><p class="s">閲覧データを消したときや、長く開かなかったときに、作品が消えることがあります。大切な作品は、ファイルにも残してください。<a href="#help">保存について詳しく</a></p><div class="row"><button type="button" class="b sm" data-native data-a="wbackup" ${S.list?.length?'':'disabled'}>すべての作品を一つのファイルに保存</button></div>
  <h3>読み込む・控えから戻す</h3><p class="s">この工房で保存したJSONを読み込みます。いまある作品には上書きしません。</p><div class="row"><button type="button" class="b sm" data-a="flag" data-v="imp" aria-expanded="${imp}">${imp?'閉じる':'JSONを読み込む'}</button></div>
  ${imp?`<div class="panel gap"><label class="l">ファイルを選ぶ<input type="file" id="impfile" accept=".json,application/json,text/plain" data-b="impfile"></label><label class="l">または、JSONの全文を貼り付ける<textarea id="imptext" spellcheck="false"></textarea></label><div class="row gap"><button type="button" class="b sm" data-a="imptext">中身を確かめる</button></div></div>`:''}
  <section class="reset"><h3>いまの世界を白紙に戻す</h3><p class="s">「${esc(title(S.w))}」に入力した内容を、すべて消します。作品は増えません。ほかの作品には影響しません。</p><div class="row"><button type="button" class="b sm" data-a="wreset" ${has?'':'disabled'}>入力をすべてリセット</button></div>${has?'':'<p class="s">いまの世界には、まだ何も入力していません。</p>'}</section>`;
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
      wsave(t){const w=t.dataset.v===S.w.id?S.w:by(t.dataset.v);saveFile(fileName(title(w),'再編集用','json',new Date()),'application/json',toJSON(w));toast('JSONを保存します');},
      wbackup(){saveFile(fileName('世界観設計工房','全作品の控え','json',new Date()),'application/json',toBackup(all()));toast(`${all().length}作品の控えを保存します`);},
      async wjson(){const t=toJSON(S.w),ok=await copyText(t);toast(ok?`JSONを全文コピーしました（${[...t].length.toLocaleString()}字）`:'コピーできませんでした。「JSONで保存」を使ってください');},
      // 開いている作品の中身だけを消す。保存されている、ほかの作品には触れない
      wreset(){const w=S.w,n=w.settings.length+Object.values(w.entities).reduce((a,e)=>a+Object.keys(e.fields).length,0),e=Object.keys(w.entities).length;
        modal(`<h2 id="dlgt">「${esc(title(w))}」の入力をすべて消す</h2><p>設定${n}件、登録${e}件、基本で選んだこと、点検での対応が消えて、白紙に戻ります。</p><ul><li>${w.meta.title?`作品名「${esc(w.meta.title)}」と`:''}設計方法の選択は残ります。</li><li>ほかの作品は、そのままです。</li><li>直後なら「元に戻す」で取り消せます。画面を閉じたり、別の作品を開いたりすると、戻せません。</li></ul><div class="row"><button type="button" class="b sm" data-native data-a="wsave" data-v="${esc(w.id)}">先にJSONで保存する</button></div>`,`<button type="button" class="b p" data-a="wreset2" data-v="${esc(w.id)}">すべて消す</button>`);},
      async wreset2(t){dlg.close();if(t.dataset.v!==S.w.id)return;clearView();change(resetWorld);await reload();toast('入力をすべて消しました',true);},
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
