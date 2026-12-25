// 辞書の参照口。読み込んだデータは書き換えない。
export function indexDict(b){
  const fields=new Map(),options=new Map(),catOf=new Map();
  for(const c of b.cats)for(const s of c.subs)for(const f of s.fields){fields.set(f.id,f);catOf.set(f.id,c);for(const o of f.options||[])options.set(o.id,o);}
  const byEntity={};for(const f of fields.values())if(f.entity&&f.role!=='name')(byEntity[f.entity]??=[]).push(f);
  return{...b,fields,options,catOf,byEntity};
}
export const TYPES={nation:'国家',place:'地域・都市',culture:'文化圏',species:'種族',faith:'信仰・宗教',organization:'組織・勢力',ability:'力の体系',currency:'通貨',transport:'移動手段',comm:'通信手段',facility:'施設',festival:'行事',era:'時代',event:'出来事'};
// 個別設定の適用先になれる登録
export const SCOPE_TYPES=['nation','place','culture','species','organization'];
export const PARENTS={place:['nation','place'],organization:['organization'],faith:['faith'],nation:['nation']};
export const HOME={nation:'nation',place:'nation',culture:'nation',species:'species',faith:'religion',organization:'organization',ability:'magic',currency:'economy',transport:'transport',comm:'transport',facility:'housing',festival:'arts',era:'history',event:'history'};
export function fits(f,o,setup){
  const m=setup.modes||[];if(o.modes&&m.length&&!m.includes('mixed')&&!m.some(x=>o.modes.includes(x)))return false;
  const lv=(f.axis==='tech'?setup.tech:setup.era)||[];
  return!(o.levels&&lv.length&&!lv.includes('mixed')&&!lv.includes('free')&&!lv.some(n=>o.levels.includes(n)));
}
