// 抽選。使っている選択式の項目だけを引く。新しい項目を足すのは、個数を指定したときだけ。
import {fits,depthOf} from './dict.js';
import {getRec,ensureRec,setPicks,isActive} from './model.js';
import {check} from './rules.js';
export function whyNot(f,r){ // 引かない理由。引けるなら空文字
  if(!f.options)return'選択式ではない';if(!r)return'使っていない';if(r.use==='blocked')return'適用しないと決めている';if(!isActive(r))return'一時的に外してある';if(r.locked)return'固定している';
  if(r.state==='absent')return'「存在しない」と決めている';if(r.state==='undecided')return'「未決定」として残している';if(r.free?.trim())return'自由記入がある';if(!r.picks?.length)return'使っていない';return'';
}
// where: {scope,era} の範囲、または {entity}。cats: 対象カテゴリのID（空なら全部）。fieldIds: 項目を限る
export function targets(w,dict,{scope=null,era=null,entity=null,cats=null,all=false,fieldIds=null}={}){
  const o=[],skip=[];const add=(id,ctx,r)=>{const f=dict.fields.get(id);if(!f||(cats&&!cats.includes(dict.catOf.get(id).id))||(fieldIds&&!fieldIds.includes(id)))return;const y=whyNot(f,r);y?skip.push({f,ctx,why:y}):o.push({f,ctx});};
  if(!entity)for(const s of w.settings)if(all||((s.scope||null)===scope&&(s.era||null)===era))add(s.field,{scope:s.scope||null,era:s.era||null},s);
  for(const e of Object.values(w.entities))if((all&&isActive(e))||e.id===entity)for(const[id,r]of Object.entries(e.fields))add(id,{entity:e.id},r);
  return{targets:o,skipped:skip};
}
const shuffle=(a,rng)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
function drawOne(f,before,setup,rng){
  const pool=f.options.filter(o=>fits(f,o,setup)).map(o=>o.id);if(!pool.length)return null;
  const n=f.type==='single'?1:Math.max(1,Math.min(before.length||1,pool.length));const fresh=pool.filter(x=>!before.includes(x));
  return shuffle(fresh,rng).concat(shuffle(pool.filter(x=>before.includes(x)),rng)).slice(0,n);
}
export function draw(w,dict,{targets:list,add=0,addCats=null,scope=null,era=null,rng=Math.random,rules=null}){
  const setup=w.setup;let extra=[];
  if(add>0){const free=[...dict.fields.values()].filter(f=>!f.entity&&f.options&&f.density<=depthOf(setup)&&(!addCats||addCats.includes(dict.catOf.get(f.id).id))&&!getRec(w,f,{scope,era})&&f.options.some(o=>fits(f,o,setup)));extra=shuffle(free,rng).slice(0,add).map(f=>({f,ctx:{scope,era},isNew:true}));}
  const base=rules?new Set(check(w,rules).filter(x=>x.level==='A').map(x=>x.key)):null;let best=null;
  for(let i=0;i<(rules?20:1);i++){
    const ch=[...list,...extra].map(t=>{const before=getRec(w,t.f,t.ctx)?.picks||[];const after=drawOne(t.f,before,setup,rng);return after&&{...t,before,after};}).filter(Boolean);
    if(!rules)return ch;const c=structuredClone(w);applyDraw(c,dict,ch);const bad=check(c,rules).filter(x=>x.level==='A'&&!base.has(x.key));
    if(!bad.length)return ch;if(!best||bad.length<best.bad.length)best={ch,bad};
  }
  // 引き直しても矛盾が残るときは、関わる項目を変えずに返す
  const f=new Set(best.bad.flatMap(x=>x.used.map(u=>u.field)));return best.ch.filter(c=>!f.has(c.f.id));
}
export function applyDraw(w,dict,changes){let n=0;for(const c of changes){const r=getRec(w,c.f,c.ctx);if(r?.locked||(r&&!isActive(r)))continue;const x=r||ensureRec(w,c.f,c.ctx);x.state='set';setPicks(x,c.after,dict);x.origin='draw';n++;}return n;}
