// 設定を、読める文字にする。候補の意味・ヒントはここに入れない。
import {filledRows} from './model.js';
export function money(w,m){if(!m)return'';const e=m.cur&&w.entities[m.cur],c=e?e.name:m.was||'';return[typeof m.n==='number'?m.n.toLocaleString():'',m.unit||'',c&&(m.unit?`（${c}）`:c)].filter(Boolean).join(m.unit?'':' ');}
export function cell(w,c,v){if(v==null||v==='')return'';if(c.type==='money')return money(w,v);if(c.type==='ref')return v.id?w.entities[v.id]?.name||'（見つからない登録）':v.text||'';return typeof v==='number'?v.toLocaleString():String(v);}
export const pickLabel=(dict,r,id)=>dict.options.get(id)?.label??r.labels?.[id]??id;
export function rowText(w,f,row){return f.columns.map(c=>[c,cell(w,c,row[c.key])]).filter(([,t])=>t);}
export function valueText(w,dict,f,r){
  if(!r)return'';if(r.state==='absent')return'存在しない';if(r.state==='undecided')return'未決定';const a=[];
  if(r.picks?.length)a.push(r.picks.map(p=>pickLabel(dict,r,p)).join('、'));
  if(typeof r.num==='number')a.push(r.num.toLocaleString()+(r.unit&&r.unit!=='独自の単位'?r.unit:f.unit||''));
  if(r.text?.trim())a.push(r.text.trim());if(r.free?.trim())a.push(r.free.trim());
  const rows=filledRows(r);if(rows.length&&f.columns)a.push(rows.map(x=>rowText(w,f,x)[0]?.[1]).filter(Boolean).join('、'));
  return a.join('、');
}
