// 画面の状態、変更の記録（元に戻す）、自動保存。
import {Conflict} from '../core/storage.js';
import {newWorld,isUntouched} from '../core/model.js';
export const S={w:newWorld(),dict:null,store:null,rev:0,scope:null,era:null,open:new Set(),draft:new Set(),more:new Set(),q:'',cq:'',used:false,names:null,list:null,out:null,undo:[],redo:[]};
let listeners={render(){},status(){},conflict(){}},timer=null,last='',lastAt=0,saving=Promise.resolve(),pending=false,stopped=false;
// 書き出しの選び方。作品を替えたら、はじめに戻す
export const freshOut=()=>({fmt:'md',cats:null,targets:[],common:true,todo:true,asks:['fill'],extra:'',use:'',useNote:'',lore:'',loreNote:''});S.out=freshOut();
export const on=o=>Object.assign(listeners,o);
export const status=t=>listeners.status(t);
const LIMIT=60;
/* すべての変更はここを通す。同じ入力欄への続けての入力は、一回分の「元に戻す」にまとめる */
export function change(fn,{key='',render=true}={}){
  const t=Date.now();if(!key||key!==last||t-lastAt>4000){S.undo.push(structuredClone(S.w));if(S.undo.length>LIMIT)S.undo.shift();S.redo=[];}last=key;lastAt=t;
  const r=fn(S.w);touch();if(render)listeners.render();else listeners.status();return r;
}
// 設計方法は見せ方なので、「元に戻す」の対象にしない
export function setMethod(v){S.w.setup.method=v;touch();}
const swap=w=>{const m=S.w.setup.method;S.w=w;w.setup.method=m;};
export function back(){if(!S.undo.length)return;S.redo.push(S.w);swap(S.undo.pop());last='';touch();listeners.render();}
export function forward(){if(!S.redo.length)return;S.undo.push(S.w);swap(S.redo.pop());last='';touch();listeners.render();}
function touch(){S.w.meta.updatedAt=new Date().toISOString();S.w.dictionaryVersion=S.dict.version;schedule();}
export function schedule(){pending=true;status('保存中…');clearTimeout(timer);timer=setTimeout(flush,500);}
export function flush(){
  clearTimeout(timer);if(!pending||stopped)return saving;pending=false;const w=S.w;
  return saving=saving.then(async()=>{if(stopped)return;try{S.rev=await S.store.save(w,{baseRev:S.rev});status(S.store.kind==='memory'?'この画面を閉じると消えます':'保存しました');}
    catch(e){pending=true;if(e instanceof Conflict){stopped=true;listeners.conflict();}else status('保存できませんでした。'+(e?.name==='QuotaExceededError'?'保存領域がいっぱいです':'少し待って、もう一度変更してください'));}});
}
// 表示の選び方だけを、はじめに戻す
export function clearView(){Object.assign(S,{scope:null,era:null,q:'',cq:'',out:freshOut()});S.open.clear();S.draft.clear();}
// 開いている作品を消す前に、自動保存の予約を取り消す
export async function halt(){await flush();clearTimeout(timer);pending=false;}
export async function overwrite(){stopped=false;pending=false;S.rev=await S.store.save(S.w,{baseRev:S.rev,force:true});status('この画面の内容で保存しました');}
// 別の作品へ切り替える。いまの作品を保存し終えてから替える
export async function open(w,{fresh=false}={}){await flush();const old=S.w,drop=old.id!==w.id&&isUntouched(old);S.w=w;S.rev=fresh?0:w.rev||0;S.undo=[];S.redo=[];last='';stopped=false;clearView();pending=true;await flush();if(drop)await S.store.remove(old.id);return!drop;}
