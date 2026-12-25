// かんたん設計の操作。書き込む先は、ほかの設計方法とまったく同じ場所。
import {addEntity,ofType,references,isActive} from './model.js';
export const LEVELS=[1,2,3,4,6,7,8];// 最初に見せる文明水準
export const SPECIALS=['魔法','異能','神・精霊','怪異・呪術','超科学','人工生命'];
export const SPECIES=['human','elf','dwarf','beastfolk','dragonkin','demonkin','spirit','vampire','machine','alien'];
const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
// 文明水準は、時代の雰囲気と技術水準へ同時に入れる。別々に決めてある世界では触らない
export const levelSplit=w=>!same(w.setup.era,w.setup.tech);
export function toggleLevel(w,v){if(levelSplit(w))return false;const s=w.setup,n=s.era.includes(v)?s.era.filter(x=>x!==v):[...s.era,v];s.era=n;s.tech=[...n];return true;}
export const plainSpecies=(w,t)=>ofType(w,'species').find(e=>e.template===t.id&&e.name===t.label);
// 主な種族。押すと登録し、もう一度押すと外す。何か書いてある登録は、消さずに一時的に外す
export function toggleSpecies(w,{tpl=null,id=null}){
  const e=id?w.entities[id]:plainSpecies(w,tpl);if(!e){addEntity(w,'species',tpl.label,{template:tpl.id});return'added';}
  if(!isActive(e)){e.use='active';return'added';}
  const plain=!Object.keys(e.fields).length&&!e.memo&&!e.links.length&&!e.scope.length&&!e.era.length&&!references(w,e.id).length;
  if(plain){delete w.entities[e.id];return'removed';}e.use='parked';return'parked';
}
export function addSpecies(w,name){const n=name.trim();if(!n)return false;const e=ofType(w,'species').find(x=>x.name===n);if(e){const was=isActive(e);e.use='active';return!was;}addEntity(w,'species',n);return true;}
