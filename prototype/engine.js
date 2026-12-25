// 技術検証用の判定エンジン。値の解決（継承）と、三値論理の条件評価だけを行う純粋関数。
// 原則：未設定は「不明」。not(不明)も不明。真のときだけ警告を出す。
export const LAYERS=['nation','place','culture','species','organization'];
const T=true,F=false,U=null;
const and=a=>a.includes(F)?F:a.includes(U)?U:T, or=a=>a.includes(T)?T:a.includes(U)?U:F;
export function makeView(world){
  const settings=(world.settings||[]).filter(s=>s.enabled!==false), ents=world.entities||{};
  const chain=id=>{const out=[],seen=new Set();let e=ents[id];while(e&&!seen.has(e.id)){seen.add(e.id);out.push(e.id);e=e.parent?ents[e.parent]:null;}return out;};
  // ctx={entity:null|id, era:null|id}。戻り値は {record, from:'own'|'parent'|'world'|null, period}
  // 複数選択と表は、個別設定を「置き換え」ではなく「追加」にできる（merge:'add'）
  function resolve(field,ctx={}){
    const r=base(field,ctx);if(!r.record||r.record.merge!=='add'||!r.scope)return r;
    const par=ents[r.scope]?.parent||null,up=resolve(field,{entity:par,era:ctx.era}).record;
    if(!up||up.state!=='set'||r.record.state!=='set')return r;
    const m={...r.record};if(up.picks||m.picks)m.picks=[...new Set([...(up.picks||[]),...(m.picks||[])])];if(up.rows||m.rows)m.rows=[...(up.rows||[]),...(m.rows||[])];
    return{...r,record:m,added:true};
  }
  function base(field,ctx){
    const e=ctx.entity?ents[ctx.entity]:null;
    if(e&&e.fields&&e.fields[field]){const r=e.fields[field];return r.enabled===false?{record:null,from:null}:{record:r,from:'own'};}
    const ids=ctx.entity?chain(ctx.entity):[];
    const pick=scope=>{const c=settings.filter(s=>s.field===field&&(s.scope||null)===scope);
      return (ctx.era&&c.find(s=>s.era===ctx.era))||c.find(s=>!s.era)||null;};
    for(let i=0;i<ids.length;i++){const s=pick(ids[i]);if(s)return{record:s,from:i?'parent':'own',scope:ids[i]};}
    const w=pick(null);return w?{record:w,from:'world',scope:null}:{record:null,from:null};
  }
  return{world,ents,settings,chain,resolve};
}
const slugs=r=>r&&r.state==='set'&&r.picks?r.picks.map(p=>p.split('.').pop()):null;
const numv=r=>r&&r.state==='set'&&typeof r.num==='number'&&Number.isFinite(r.num)?r.num:null;
const rown=r=>r&&r.state==='set'&&Array.isArray(r.rows)?r.rows.filter(x=>x.some(c=>String(c??'').trim())).length:null;
const cmp=(a,o,b)=>({'>':a>b,'>=':a>=b,'<':a<b,'<=':a<=b,'=':a===b,'!=':a!==b})[o];
// 適用範囲の重なり。登録データの適用範囲が空なら世界共通。
function here(v,e,ctx){
  // 時代つきのデータは同じ時代でだけ、時代なしのデータは時代を限らない判定でだけ数える
  const sc=e.scope||[];const eraOk=e.era&&e.era.length?!!ctx.era&&e.era.includes(ctx.era):!ctx.era;
  if(!eraOk)return false;
  if(!sc.length)return true;
  if(!ctx.entity)return false; // 地域限定のデータは、世界共通の判定では数えない
  return v.chain(ctx.entity).some(id=>sc.includes(id));
}
export function evaluate(c,v,ctx,used=[]){
  const get=f=>{const r=v.resolve(f,ctx);used.push({field:f,from:r.from,scope:r.scope??null});return r.record;};
  switch(c.op){
    case'all':return and(c.of.map(x=>evaluate(x,v,ctx,used)));
    case'any':return or(c.of.map(x=>evaluate(x,v,ctx,used)));
    case'not':{const r=evaluate(c.of,v,ctx,used);return r===U?U:!r;}
    case'state':{const r=get(c.field);return r?r.state===c.is:U;}
    case'has':{const r=get(c.field);if(!r||r.state==='undecided')return U;if(r.state==='absent')return F;
      const s=slugs(r)||[];if(c.any.some(a=>s.includes(a)))return T;return r.free?U:s.length?F:U;}
    case'only':{const r=get(c.field);const s=slugs(r);if(!s||!s.length||r.free)return U;return s.every(a=>c.any.includes(a));}
    case'count':{const s=slugs(get(c.field));return s?cmp(s.length,c.cmp,c.value):U;}
    case'num':{const a=numv(get(c.field)),b='value'in c?c.value:numv(get(c.field2));return a===null||b===null?U:cmp(a,c.cmp,b);}
    case'rows':{const a=rown(get(c.field)),b='value'in c?c.value:numv(get(c.field2));return a===null||b===null?U:cmp(a,c.cmp,b);}
    case'calc':{const a=numv(get(c.left[1])),b=numv(get(c.left[2])),r=numv(get(c.right));return a===null||b===null||r===null?U:cmp(a*b,c.cmp,r);}
    case'mode':{const m=v.world.setup?.modes||[];return m.length===1&&m[0]===c.only;}
    case'entities':{const n=Object.values(v.ents).filter(e=>e.type===c.type&&(!c.where||evaluate(c.where,v,{entity:e.id})===T)).length;return n>=c.min;}
    case'fn':return FN[c.name](c,v,ctx,used);
  }
  throw new Error('未知の条件: '+c.op);
}
const FN={
  entityHere(c,v,ctx){
    const n=Object.values(v.ents).filter(e=>e.type===c.type&&here(v,e,ctx)
      &&!(c.exceptTemplate&&e.template===c.exceptTemplate)
      &&(!c.where||evaluate(c.where,v,{entity:e.id})===T)
      &&(!c.whereNot||(()=>{const s=slugs(e.fields?.[c.whereNot.field]);return!s||!s.every(x=>c.whereNot.only.includes(x))||!!e.template;})()));
    return n.length>=(c.min||1);
  },
  scopeEntityHas(c,v,ctx,used){if(!ctx.entity)return U;for(const id of v.chain(ctx.entity)){const s=slugs(v.ents[id].fields?.[c.field]);if(s)return c.any.some(a=>s.includes(a));}return U;},
  duplicateKey(c,v){const seen=new Map();for(const s of v.settings){if(s.state!=='set')continue;const k=[s.field,s.scope||'',s.era||''].join('|');
    const val=JSON.stringify([s.picks||null,s.num??null,s.unit||null,s.free||null,s.text||null,s.rows||null]);if(seen.has(k)&&seen.get(k)!==val)return T;seen.set(k,val);}return F;},
  parentCycle(c,v){return Object.values(v.ents).some(e=>{const s=new Set([e.id]);let p=e.parent;while(p&&v.ents[p]){if(s.has(p))return true;s.add(p);p=v.ents[p].parent;}return false;});},
  danglingRef(c,v){const ok=id=>!id||!!v.ents[id];return Object.values(v.ents).some(e=>!ok(e.parent)||(e.scope||[]).some(x=>!ok(x))||(e.era||[]).some(x=>!ok(x)))||v.settings.some(s=>!ok(s.scope)||!ok(s.era));},
  duplicateNumber(c,v){const a=Object.values(v.ents).filter(e=>e.type===c.type).map(e=>numv(e.fields?.[c.field])).filter(x=>x!==null);return new Set(a).size<a.length;},
  rateCycle(c,v){ // 通貨の交換比率。行: [相手のID, この通貨1に対する量]
    const g={};for(const e of Object.values(v.ents)){if(e.type!=='currency')continue;const t=slugs(e.fields?.['economy.cu_rate_type']);
      if(c.fixedOnly&&!(t&&t.includes('fixed')))continue;for(const r of e.fields?.['economy.cu_rate']?.rows||[]){const q=Number(r[1]);if(v.ents[r[0]]&&q>0)(g[e.id]??=[]).push([r[0],q]);}}
    const val={};const walk=(id,x)=>{if(id in val)return Math.abs(val[id]/x-1)>0.02;val[id]=x;return(adj[id]||[]).some(([to,q])=>walk(to,x*q));};
    const adj={};for(const[a,l]of Object.entries(g))for(const[b,q]of l){(adj[a]??=[]).push([b,q]);(adj[b]??=[]).push([a,1/q]);}
    return Object.keys(adj).some(id=>!(id in val)&&walk(id,1));
  },
};
export function check(world,rules){
  const v=makeView(world),out=[],eras=[null,...Object.values(v.ents).filter(e=>e.type==='era').map(e=>e.id)];
  const scopeEnts=Object.values(v.ents).filter(e=>LAYERS.includes(e.type));
  for(const r of rules){
    const ctxs=r.subject==='world'?[{}]:r.subject==='scope'?[null,...scopeEnts.map(e=>e.id)].flatMap(entity=>eras.map(era=>({entity,era})))
      :Object.values(v.ents).filter(e=>e.type===r.subject.split(':')[1]).map(e=>({entity:e.id}));
    const fired=[];
    for(const ctx of ctxs){
      const used=[];if(evaluate(r.when,v,ctx,used)!==T)continue;
      if(r.subject==='scope'){
        // 上位で出した警告を、継承しただけの下位や別の時代で繰り返さない
        const vals=used.map(u=>v.resolve(u.field,ctx).record).filter(Boolean);
        const eraSpecific=ctx.era&&(vals.some(x=>x.era===ctx.era)||(!vals.length&&hasEraEntity(v,r.when,ctx.era)));
        if(ctx.era&&!eraSpecific)continue;
        if(ctx.entity){const par=v.ents[ctx.entity].parent||null;const own=used.some(u=>u.from==='own')||hasScopedEntity(v,r.when,ctx.entity);
          if(!own&&fired.some(f=>f.entity===par||f.entity===null))continue;if(!own)continue;}
      }
      fired.push(ctx);
      // Aは「同じ適用範囲で明示的に確定した値どうし」に限る。片方が継承値なら確認（B）に下げる
      const src=new Set(used.filter(u=>u.from).map(u=>u.from));
      const inherited=r.subject==='scope'&&!!ctx.entity&&[...src].some(x=>x!=='own');
      const level=r.level==='A'&&inherited?'B':r.level;
      out.push({key:[r.id,ctx.entity||'',ctx.era||''].join('@'),rule:r.id,level,inherited,title:r.title,entity:ctx.entity||null,era:ctx.era||null,used:used.filter(u=>u.from)});
    }
  }
  return out;
}
const types=c=>c.op==='fn'&&c.type?[c.type]:Array.isArray(c.of)?c.of.flatMap(types):c.of?types(c.of):[];
const hasScopedEntity=(v,c,id)=>{const t=types(c);return Object.values(v.ents).some(e=>t.includes(e.type)&&(e.scope||[]).includes(id));};
const hasEraEntity=(v,c,era)=>{const t=types(c);return Object.values(v.ents).some(e=>t.includes(e.type)&&(e.era||[]).includes(era));};
