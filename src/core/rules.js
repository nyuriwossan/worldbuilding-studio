// 整合性の判定。三値論理で、確実に成り立つときだけ知らせる。
// 値は必ず view.active() を通して読む。外してある設定・登録と「適用しない」は、不明として扱う。
import {SCOPE_TYPES} from './dict.js';
import {filledRows,isActive} from './model.js';
import {makeView} from './resolve.js';
import {rateEdges} from './quantity.js';
const T=true,F=false,U=null;
const and=a=>a.includes(F)?F:a.includes(U)?U:T,or=a=>a.includes(T)?T:a.includes(U)?U:F;
const slugs=r=>r&&r.state==='set'&&r.picks?r.picks.map(p=>p.split('.').pop()):null;
const numv=r=>r&&r.state==='set'&&typeof r.num==='number'&&Number.isFinite(r.num)?r.num:null;
const rown=r=>r&&r.state==='set'&&Array.isArray(r.rows)?filledRows(r).length:null;
const cmp=(a,o,b)=>({'>':a>b,'>=':a>=b,'<':a<b,'<=':a<=b,'=':a===b,'!=':a!==b})[o];
function here(v,e,ctx){ // 同じ範囲・時代にある登録か。時代つきは同じ時代で、時代なしは時代を限らない判定でだけ数える
  if(e.era?.length?!(ctx.era&&e.era.includes(ctx.era)):!!ctx.era)return false;const sc=e.scope||[];
  return!sc.length||!!ctx.entity&&v.chain(ctx.entity).some(id=>sc.includes(id));
}
function evaluate(c,v,ctx,used){
  const get=f=>{const r=v.resolve(f,ctx);used.push({field:f,from:r.from,scope:r.scope,era:r.era});return r.record;};
  switch(c.op){
    case'all':return and(c.of.map(x=>evaluate(x,v,ctx,used)));
    case'any':return or(c.of.map(x=>evaluate(x,v,ctx,used)));
    case'not':{const r=evaluate(c.of,v,ctx,used);return r===U?U:!r;}
    case'state':{const r=get(c.field);return r?r.state===c.is:U;}
    case'has':{const r=get(c.field);if(!r||r.state==='undecided')return U;if(r.state==='absent')return F;const s=slugs(r)||[];if(c.any.some(a=>s.includes(a)))return T;return r.free?U:s.length?F:U;}
    case'only':{const r=get(c.field),s=slugs(r);return!s||!s.length||r.free?U:s.every(a=>c.any.includes(a));}
    case'count':{const s=slugs(get(c.field));return s?cmp(s.length,c.cmp,c.value):U;}
    case'num':{const a=get(c.field),b='value'in c?null:get(c.field2),x=numv(a),y='value'in c?c.value:numv(b);if(x===null||y===null)return U;if(b&&(a.unit||'')!==(b.unit||''))return U;return cmp(x,c.cmp,y);}
    case'rows':{const a=rown(get(c.field)),b='value'in c?c.value:numv(get(c.field2));return a===null||b===null?U:cmp(a,c.cmp,b);}
    case'calc':{const[a,b,r]=[c.left[1],c.left[2],c.right].map(f=>numv(get(f)));return a===null||b===null||r===null?U:cmp(a*b,c.cmp,r);}
    case'mode':{const m=v.world.setup?.modes||[];return m.length===1&&m[0]===c.only;}
    case'entities':return v.live.filter(e=>e.type===c.type&&(!c.where||evaluate(c.where,v,{entity:e.id},[])===T)).length>=c.min;
    case'fn':return FN[c.name](c,v,ctx,used);
  }
  throw new Error('未知の条件: '+c.op);
}
const FN={
  entityHere:(c,v,ctx)=>v.live.filter(e=>e.type===c.type&&here(v,e,ctx)&&!(c.exceptTemplate&&e.template===c.exceptTemplate)
    &&(!c.where||evaluate(c.where,v,{entity:e.id},[])===T)
    &&(!c.whereNot||(()=>{const s=slugs(v.active(c.whereNot.field,{entity:e.id}));return s?.length?!s.every(x=>c.whereNot.only.includes(x))||!!e.template:!!e.template;})())).length>=(c.min||1),
  scopeEntityHas(c,v,ctx){if(!ctx.entity)return U;for(const id of v.chain(ctx.entity)){const s=slugs(v.active(c.field,{entity:id}));if(s)return c.any.some(a=>s.includes(a));}return U;},
  duplicateKey(c,v){const seen=new Map();for(const s of v.world.settings||[]){if(s.state!=='set'||!isActive(s))continue;const k=[s.field,s.scope||'',s.era||''].join('|'),val=JSON.stringify([s.picks||null,s.num??null,s.unit||null,s.free||null,s.text||null,s.rows||null]);if(seen.has(k)&&seen.get(k)!==val)return{hit:T,detail:s.field};seen.set(k,val);}return F;},
  parentCycle:(c,v)=>Object.values(v.ents).some(e=>{const s=new Set([e.id]);let p=e.parent;while(p&&v.ents[p]){if(s.has(p))return true;s.add(p);p=v.ents[p].parent;}return false;}),
  danglingRef(c,v){const ok=id=>!id||!!v.ents[id];return Object.values(v.ents).some(e=>!ok(e.parent)||(e.scope||[]).some(x=>!ok(x))||(e.era||[]).some(x=>!ok(x))||(e.links||[]).some(l=>!ok(l.to)))||(v.world.settings||[]).some(s=>!ok(s.scope)||!ok(s.era));},
  duplicateNumber(c,v){const a=v.live.filter(e=>e.type===c.type).map(e=>numv(v.active(c.field,{entity:e.id}))).filter(x=>x!==null);return new Set(a).size<a.length;},
  // 時代・地域・相場の種類が同じ、固定比率どうしだけを一周させる。手数料なしの公定と明記されていなければ、矛盾ではなく確認にとどめる
  rateCycle(c,v){
    const g=new Map();for(const e of rateEdges(v)){if(e.type!=='fixed')continue;const k=[e.era||'',e.place||'',e.kind||''].join('|');g.has(k)?g.get(k).push(e):g.set(k,[e]);}
    const found=[];
    for(const es of g.values()){
      // 通貨ごとの値を、最初にたどった道から決める。別の道で合わなければ、二つの道に使った比率を証拠とする
      const adj={};es.forEach((e,i)=>{(adj[e.a]??=[]).push([e.b,e.q,i]);(adj[e.b]??=[]).push([e.a,1/e.q,i]);});const val={},path={};
      for(const s of Object.keys(adj)){if(s in val)continue;val[s]=1;path[s]=[];const q=[s];while(q.length){const n=q.shift();for(const[t,k,i]of adj[n]){if(path[n].includes(i))continue;
        if(!(t in val)){val[t]=val[n]*k;path[t]=[...path[n],i];q.push(t);continue;}
        if(Math.abs(val[n]*k/val[t]-1)<=.02)continue;
        const a=new Set(path[n]),b=new Set(path[t]);const ring=[...new Set([...path[n].filter(x=>!b.has(x)),...path[t].filter(x=>!a.has(x)),i])].map(x=>es[x]);
        const strict=ring.every(e=>e.kind==='公定'&&e.fee==='なし')&&(ring[0].place||new Set(ring.map(e=>e.home)).size===1);
        found.push({hit:T,level:strict?'A':'B',detail:[...new Set(ring.flatMap(e=>[e.a,e.b]))].map(x=>v.ents[x].name).join('・')});}}}
    }
    return found.find(x=>x.level==='A')||found[0]||F;
  },
};
const types=c=>c.op==='fn'&&c.type?[c.type]:Array.isArray(c.of)?c.of.flatMap(types):c.of?types(c.of):[];
// 判定のもとになった登録
const every=c=>[...(c.type&&(c.op==='fn'||c.op==='entities')?[c.type]:[]),...(Array.isArray(c.of)?c.of:c.of?[c.of]:[]).flatMap(every)];
const kin=(c,v,ctx)=>{const t=every(c);return t.length?v.live.filter(e=>t.includes(e.type)&&(!('era'in ctx)||here(v,e,ctx))).map(e=>e.id):[];};
export function check(w,rules){
  const v=makeView(w),out=[],eras=[null,...v.live.filter(e=>e.type==='era').map(e=>e.id)],scopes=v.live.filter(e=>SCOPE_TYPES.includes(e.type));
  const placed=(c,id)=>{const t=types(c);return v.live.some(e=>t.includes(e.type)&&(e.scope||[]).includes(id));},dated=(c,era)=>{const t=types(c);return v.live.some(e=>t.includes(e.type)&&(e.era||[]).includes(era));};
  for(const r of rules){
    const ctxs=r.subject==='world'?[{}]:r.subject==='scope'?[null,...scopes.map(e=>e.id)].flatMap(entity=>eras.map(era=>({entity,era}))):v.live.filter(e=>e.type===r.subject.split(':')[1]).map(e=>({entity:e.id}));
    for(const ctx of ctxs){
      const used=[];const res=evaluate(r.when,v,ctx,used);const hit=res===T||res?.hit===T;if(!hit)continue;const seen=used.filter(u=>u.from);
      let level=res?.level||r.level,inherited=false;
      if(r.subject==='scope'){
        // 上位で出した知らせを、引き継いだだけの範囲や時代で繰り返さない
        if(ctx.era&&!(seen.some(u=>u.era===ctx.era)||(!seen.length&&dated(r.when,ctx.era))))continue;
        if(ctx.entity&&!(seen.some(u=>u.scope===ctx.entity)||placed(r.when,ctx.entity)))continue;
        // Aは同じ範囲で明示した値どうしに限る。引き継いだ値が混ざれば確認に下げる
        inherited=!!ctx.entity&&seen.some(u=>u.scope!==ctx.entity)||!!ctx.era&&seen.some(u=>u.era!==ctx.era);if(level==='A'&&inherited)level='B';
      }
      out.push({key:[r.id,ctx.entity||'',ctx.era||''].join('@'),rule:r.id,level,inherited,entity:ctx.entity||null,era:ctx.era||null,used:seen,detail:res?.detail||'',ents:kin(r.when,v,ctx)});
    }
  }
  return out;
}
