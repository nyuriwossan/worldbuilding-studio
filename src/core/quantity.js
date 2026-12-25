// 金額・期間・速さの比較。条件がそろわないときは計算せず、足りないものを返す（{ok:false,why}）。
import {filledRows,isActive} from './model.js';
import {makeView} from './resolve.js';
const no=why=>({ok:false,why}),num=x=>typeof x==='number'&&Number.isFinite(x);
const slug=r=>r?.state==='set'?(r.picks||[]).map(p=>p.split('.').pop()):[];
export function currencyUnits(v,cur){const r=v.active('economy.cu_units',{entity:cur});return r?.state==='set'?filledRows(r).filter(x=>x.name).map(x=>({name:String(x.name),ratio:num(x.ratio)&&x.ratio>0?x.ratio:null})):[];}
function ratio(v,cur,unit){
  const u=currencyUnits(v,cur),name=v.ents[cur].name;
  if(!unit)return u.length===0?{ok:true,value:1}:u.length===1&&u[0].ratio?{ok:true,value:u[0].ratio}:no(`「${name}」のどの額面か、選ばれていません`);
  const x=u.find(y=>y.name===unit);if(!x)return no(`「${unit}」が「${name}」の額面に見つかりません`);
  return x.ratio?{ok:true,value:x.ratio}:no(`「${unit}」が最小単位のいくつ分か、決まっていません`);
}
// 金額を、その通貨の最小単位の数に直す
export function toBase(v,m){
  if(!m||!num(m.n))return no('金額が書かれていません');if(!m.cur)return no('通貨が選ばれていません');
  const e=v.ents[m.cur];if(!e)return no('通貨の登録が見つかりません');if(!isActive(e))return no(`「${e.name}」は一時的に外してあります`);
  const r=ratio(v,m.cur,m.unit);return r.ok?{ok:true,value:m.n*r.value,cur:m.cur}:r;
}
/* 交換比率を、条件つきの一覧にする。外してある登録・項目は含めない。
   q: 相手の最小単位 ÷ こちらの最小単位。時代は、行・両方の通貨の指定がすべて重なる時代だけ */
export function rateEdges(v){
  const out=[];
  for(const e of v.live.filter(x=>x.type==='currency')){
    const rec=v.active('economy.cu_rate',{entity:e.id});if(rec?.state!=='set')continue;const type=slug(v.active('economy.cu_rate_type',{entity:e.id}))[0]||null;
    filledRows(rec).forEach((r,i)=>{if(r.use&&r.use!=='active')return;const to=r.to,t=to&&v.ents[to.cur];if(!t||!isActive(t)||t.id===e.id)return;
      const a=ratio(v,e.id,r.from||''),b=toBase(v,to);if(!a.ok||!b.ok||!(b.value>0))return;
      const lim=[r.era?.id?[r.era.id]:[],e.era||[],t.era||[]].filter(x=>x.length);if(lim.flat().some(id=>v.ents[id]&&!isActive(v.ents[id])))return;
      const eras=lim.length?lim.reduce((p,q)=>p.filter(x=>q.includes(x))):[null];
      for(const era of eras)out.push({a:e.id,b:t.id,q:b.value/a.value,kind:r.kind||null,fee:r.fee||null,era,place:r.place?.id||null,type,home:[...(e.scope||[])].sort().join(),row:i});});
  }
  return out;
}
// 直接の公定・固定の比率だけで換算する。時代と地域が合うものに限る
export function convert(v,m,to,ctx={}){
  const x=toBase(v,m);if(!x.ok)return x;if(x.cur===to)return{...x,notes:[]};
  const places=ctx.entity?[null,...v.chain(ctx.entity)]:[null];
  const c=rateEdges(v).filter(r=>r.kind==='公定'&&r.type==='fixed'&&r.era===(ctx.era||null)&&places.includes(r.place)&&(r.a===x.cur&&r.b===to||r.a===to&&r.b===x.cur)).map(r=>({q:r.a===x.cur?r.q:1/r.q,fee:r.fee}));
  if(!c.length)return no(`「${v.ents[x.cur].name}」と「${v.ents[to]?.name||'不明な通貨'}」を換算できる、固定の公定比率がありません`);
  if(c.some(r=>Math.abs(r.q/c[0].q-1)>.02))return no('使える公定比率が複数あり、食い違っています');
  return{ok:true,value:x.value*c[0].q,cur:to,notes:c.some(r=>r.fee!=='なし')?['両替の手数料は含みません']:[]};
}
const CAL={週:['calendar.week_days','一週間の日数'],月:['calendar.month_days','一か月の日数'],年:['calendar.year_days','一年の日数']};
// 期間を日数に直す。現実の暦を勝手に当てはめない
export function periodDays(v,per,ctx={}){
  if(!per)return no('賃金の期間（日・週・月など）が選ばれていません');if(per==='日')return{ok:true,value:1,notes:[]};
  if(per==='時間')return no('一日に何時間働くかが分かりません');if(per==='一仕事')return no('一仕事に何日かかるかが分かりません');
  const c=CAL[per];if(!c)return no('期間の単位が分かりません');const r=v.active(c[0],ctx);
  if(r?.state==='absent')return no(`この範囲には${per}の区切りが存在しません`);
  return r?.state==='set'&&num(r.num)&&r.num>0?{ok:true,value:r.num,notes:['休みの日も含めて、日割りにした額です']}:no(`${c[1]}が決まっていません`);
}
// 値段は、その賃金の何日分か
export function daysOfWork(v,price,wage,ctx={}){
  const p=periodDays(v,wage?.per,ctx);if(!p.ok)return p;const w=toBase(v,wage.pay);if(!w.ok)return no('賃金：'+w.why);if(!(w.value>0))return no('賃金が0のため割れません');
  const c=convert(v,price,w.cur,ctx);if(!c.ok)return no('値段：'+c.why);
  return{ok:true,value:c.value/(w.value/p.value),notes:[...p.notes,...c.notes]};
}
export function fmtDays(d){const r=x=>x>=100?Math.round(x).toLocaleString():x>=10?String(+x.toFixed(1)):String(+x.toPrecision(2));return d===0?'無料':`約${r(d)}日分`;}
// 同じ単位の速さだけを、速い順に並べる。単位が違うものは比べない
export function speedGroups(v){
  const g={},out=[];for(const e of v.live.filter(x=>x.type==='transport')){const r=v.active('transport.tr_speed',{entity:e.id});if(!r)continue;
    if(r.state!=='set'||!num(r.num)||!r.unit||r.unit==='独自の単位'){out.push({name:e.name,why:r.state==='set'&&num(r.num)?'共通の単位ではありません':'数値か単位がありません'});continue;}(g[r.unit]??=[]).push({name:e.name,num:r.num});}
  for(const l of Object.values(g))l.sort((a,b)=>b.num-a.num);return{groups:g,unknown:out};
}
export const viewOf=w=>makeView(w);
