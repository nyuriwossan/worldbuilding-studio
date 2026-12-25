// 適用範囲と時代をたどって、いま効いている設定を求める。
// status: active=効いている / blocked=適用しないと決めた / parked=一時的に外してある / none=どこにも設定がない
import {isActive} from './model.js';
export function makeView(w){
  const ents=w.entities||{},by=new Map();for(const s of w.settings||[]){const k=s.field;by.has(k)?by.get(k).push(s):by.set(k,[s]);}
  const chain=id=>{const o=[],seen=new Set();let e=ents[id];while(e&&!seen.has(e.id)){seen.add(e.id);o.push(e.id);e=e.parent?ents[e.parent]:null;}return o;};
  // 近い順に並べた記録。同じ範囲では、時代を指定した設定が先
  function trail(field,{entity=null,era=null}={}){
    const own=entity&&ents[entity]?.fields?.[field];if(own)return[{rec:own,scope:entity,era:null}];
    const all=by.get(field)||[],o=[];for(const sc of[...(entity?chain(entity):[]),null])for(const er of era?[era,null]:[null]){const r=all.find(s=>(s.scope||null)===sc&&(s.era||null)===er);if(r)o.push({rec:r,scope:sc,era:er});}return o;
  }
  function eff(t,i){
    const c=t[i];if(!c)return{record:null,status:'none',from:null,scope:null,era:null};
    const at={scope:c.scope,era:c.era};if(!isActive(c.rec))return{record:null,status:c.rec.use,...at,held:c.rec};
    if(c.rec.merge==='add'&&c.rec.state==='set'){const up=eff(t,i+1);if(up.record?.state==='set'){const m={...c.rec};
      if(up.record.picks||m.picks){m.picks=[...new Set([...(up.record.picks||[]),...(m.picks||[])])];m.labels={...up.record.labels,...m.labels};}
      if(up.record.rows||m.rows)m.rows=[...(up.record.rows||[]),...(m.rows||[])];
      if(up.record.free&&m.free)m.free=up.record.free+'、'+m.free;else if(up.record.free)m.free=up.record.free;
      return{record:m,status:'active',...at,added:true};}}
    return{record:c.rec,status:'active',...at};
  }
  const from=(r,ctx)=>r.status==='none'?null:r.scope===(ctx.entity||null)&&r.era===(ctx.era||null)?'own':r.scope===(ctx.entity||null)?'same':r.scope?'parent':'world';
  function resolve(field,ctx={}){const r=eff(trail(field,ctx),0);r.from=from(r,ctx);return r;}
  // 個別の記録を除いたとき（＝引き継いだとき）に効くもの
  function upper(field,ctx={}){const t=trail(field,ctx),i=t[0]&&t[0].scope===(ctx.entity||null)&&t[0].era===(ctx.era||null)?1:0;const r=eff(t,i);r.from=from(r,ctx);return r;}
  const active=(field,ctx)=>resolve(field,ctx).record;
  return{world:w,ents,chain,resolve,upper,active,live:Object.values(ents).filter(isActive)};
}
