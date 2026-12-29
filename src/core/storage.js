// 保存。この工房のデータベースの外には触れない。別のタブが先に保存していたら、上書きせずに知らせる。
import {migrate,UnsupportedWorld} from './model.js';
export class Conflict extends Error{}
export const dbName=channel=>'worldbuildingStudio'+(channel==='release'||!channel?'':'-'+channel);
const wrap=r=>new Promise((ok,ng)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error);});
export async function openStore(name,idb=globalThis.indexedDB,timeout=4000){
  if(!idb)throw new Error('この環境では保存領域を使えません');
  const db=await Promise.race([new Promise((ok,ng)=>{const r=idb.open(name,1);r.onupgradeneeded=()=>{r.result.createObjectStore('worlds',{keyPath:'id'});r.result.createObjectStore('meta',{keyPath:'key'});};r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error);r.onblocked=()=>ng(new Error('別のタブが古い版を開いています'));}),new Promise((_,ng)=>setTimeout(()=>ng(new Error('保存領域の応答がありません')),timeout))]);
  db.onversionchange=()=>db.close();const done=t=>new Promise((ok,ng)=>{t.oncomplete=ok;t.onabort=()=>ng(t.error||new Error('保存が中断されました'));t.onerror=()=>{};});
  return{kind:'idb',
    // baseRevは、こちらが最後に読んだ／書いた版。食い違えばConflict。forceは本人が上書きを選んだときだけ
    async save(w,{baseRev=0,force=false}={}){const t=db.transaction(['worlds','meta'],'readwrite'),s=t.objectStore('worlds'),fin=done(t);fin.catch(()=>{});const cur=await wrap(s.get(w.id));
      if(cur&&!force&&(cur.rev||0)!==baseRev){t.abort();throw new Conflict('別の画面で、この作品が先に保存されています');}
      const rev=Math.max(cur?.rev||0,baseRev)+1;s.put({...structuredClone(w),rev});t.objectStore('meta').put({key:'current',id:w.id});await fin;return rev;},
    // 開いている作品を変えずに、一つ足す・消す。同じIDがあれば足さない
    async add(w){const t=db.transaction('worlds','readwrite'),fin=done(t);fin.catch(()=>{});t.objectStore('worlds').add({...structuredClone(w),rev:w.rev||1});await fin;},
    async put(w){const t=db.transaction('worlds','readwrite'),fin=done(t);fin.catch(()=>{});t.objectStore('worlds').put(structuredClone(w));await fin;},
    async remove(id){const t=db.transaction(['worlds','meta'],'readwrite'),fin=done(t);fin.catch(()=>{});t.objectStore('worlds').delete(id);const m=t.objectStore('meta'),c=await wrap(m.get('current'));if(c?.id===id)m.delete('current');await fin;},
    async load(id){return wrap(db.transaction('worlds').objectStore('worlds').get(id));},
    async currentId(){return(await wrap(db.transaction('meta').objectStore('meta').get('current')))?.id||null;},
    async list(){return wrap(db.transaction('worlds').objectStore('worlds').getAll());},
    close(){db.close();}};
}
export function memoryStore(){const m=new Map();let cur=null;return{kind:'memory',async save(w,{baseRev=0,force=false}={}){const c=m.get(w.id);if(c&&!force&&c.rev!==baseRev)throw new Conflict('別の画面で、この作品が先に保存されています');const rev=Math.max(c?.rev||0,baseRev)+1;m.set(w.id,{...structuredClone(w),rev});cur=w.id;return rev;},async add(w){if(m.has(w.id))throw new Error('同じIDの作品があります');m.set(w.id,{...structuredClone(w),rev:w.rev||1});},async put(w){m.set(w.id,structuredClone(w));},async remove(id){m.delete(id);if(cur===id)cur=null;},async load(id){return structuredClone(m.get(id));},async currentId(){return cur;},async list(){return[...m.values()].map(x=>structuredClone(x));},close(){}};}
// 最後に開いていた作品を読む。読めない作品は、消さずに理由を返す
export async function restore(store){const id=await store.currentId();if(!id)return{world:null};const raw=await store.load(id);if(!raw)return{world:null};
  try{return{world:migrate(raw)};}catch(e){return{world:null,unreadable:{id,title:raw.meta?.title||'名前のない作品',why:e instanceof UnsupportedWorld?e.message:'データの形が壊れています'}};}}
// 検証版の保存領域に残っている作品を、一度だけ写す。元のデータは消さない
export async function adopt(store,oldName,idb=globalThis.indexedDB){
  if(store.kind!=='idb'||!idb?.databases)return 0;if((await store.list()).length)return 0;
  if(!(await idb.databases()).some(d=>d.name===oldName))return 0;
  const old=await openStore(oldName,idb),l=await old.list(),cur=await old.currentId();let n=0;old.close();
  for(const w of l.sort((a,b)=>(a.id===cur)-(b.id===cur))){if(w.id===cur){await store.save(w,{baseRev:w.rev||0,force:true});}else await store.add(w);n++;}return n;
}
