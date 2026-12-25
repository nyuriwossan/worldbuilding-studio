// 原稿（source/）から配布用データ（data/）を生成する。依存ライブラリなし。
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {rules,rejected} from '../source/rules.mjs';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const rd=f=>fs.readFileSync(path.join(root,f),'utf8');
const wr=(f,o)=>{const p=path.join(root,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof o==='string'?o:JSON.stringify(o,null,1)+'\n');};
export const DICT_VERSION='0.2.1';
const MODE={R:'realistic',A:'alt_real',F:'fantasy',S:'sf'};
const TYPES=['single','multi','text','longtext','number','unitnumber','table'];
const errs=[];const cats=[];const cites={}; // 統合元の名前 → 対応先
const cite=(names,target)=>names.forEach(n=>(cites[n]??=[]).push(target));
// 表の列。「名前」だけなら文字の列（キーは c1, c2 …。公開後は順番を変えず、末尾にだけ足す）。「キー:名前:型」で型つき
const COLT=/^(text|num|money|ownunit|ref\.(nation|faith|species|organization|currency|era|scope)|pick(\.[^.]+)+)$/;
const column=(c,n,at)=>{const p=c.split(':');if(p.length===1)return{key:'c'+(n+1),label:c,type:'text'};const type=p[2]||'text';if(!COLT.test(type))errs.push(at+' 列の型が不正 '+type);
 const[t,...rest]=type.split('.');return{key:p[0],label:p[1],type:t,...(t==='ref'?{ref:rest[0]}:{}),...(t==='pick'?{options:rest}:{})};};
let cat,sub,field;
for(const f of fs.readdirSync(path.join(root,'source/dictionary')).sort()){
 rd('source/dictionary/'+f).split('\n').forEach((line,i)=>{
  const at=`${f}:${i+1}`;if(!line.trim())return;
  let from=[];const m=line.match(/\|<([^|]*)$/);if(m){from=m[1].split(',').map(s=>s.trim()).filter(Boolean);line=line.slice(0,m.index);}
  if(line.startsWith('##')){const[,id,label]=line.match(/^##(\S+) (.+)$/);sub={id:cat.id+'.'+id,label,fields:[]};cat.subcategories.push(sub);return;}
  if(line.startsWith('#')){const[,no,id,label]=line.match(/^#(\d+) (\S+) (.+)$/);cat={id,no,label,subcategories:[]};cats.push(cat);return;}
  if(line.startsWith('@')){
   const[slug,label,type,flags='',q='']=line.slice(1).split('|');if(!TYPES.includes(type))errs.push(at+' 型が不正 '+type);if(!q)errs.push(at+' 説明がない');
   field={id:cat.id+'.'+slug,label,type,density:2,question:q,allowFree:['single','multi'].includes(type),allowAbsent:false,allowUndecided:true};
   const cm=flags.match(/cols=(.+)$/);let fl=flags;if(cm){field.columns=cm[1].split(',').map((c,n)=>column(c,n,at));fl=flags.slice(0,cm.index);if(/\s(naming|of|unit)=/.test(cm[1]))errs.push(at+' 列名に属性が混入');}
   const um=fl.match(/units=(\S+)/);if(um){field.units=um[1].split(',');fl=fl.replace(um[0],'');}
   for(const t of fl.split(/\s+/).filter(Boolean)){if(/^d[123]$/.test(t))field.density=+t[1];else if(t==='abs')field.allowAbsent=true;else if(t==='tech')field.axis='tech';
    else if(t.startsWith('of='))field.entity=t.slice(3);else if(t.startsWith('naming='))field.naming=t.slice(7);else if(t.startsWith('unit='))field.unit=t.slice(5);else errs.push(at+' 不明な属性 '+t);}
   if(type==='table'&&!field.columns)errs.push(at+' 列がない');
   if(!field.axis&&field.allowFree)field.axis='era';if(field.allowFree)field.options=[];sub.fields.push(field);cite(from,field.id);return;}
  if(line.startsWith('-')){
   const[slug,label,desc,tags='']=line.slice(1).split('|');if(!desc)errs.push(at+' 説明がない');if(!field.options)errs.push(at+' 選択肢を持てない型');
   const o={id:field.id+'.'+slug,label,hint:desc};
   for(const t of tags.split(/\s+/).filter(Boolean)){let r;if(/^[RAFS]+$/.test(t))o.modes=[...t].map(c=>MODE[c]);
    else if(r=t.match(/^e(\d)-(\d)(\+9)?$/)){o.levels=[];for(let n=+r[1];n<=+r[2];n++)o.levels.push(n);if(r[3])o.levels.push(9);}else errs.push(at+' 不明なタグ '+t);}
   field.options?.push(o);cite(from,o.id);return;}
  errs.push(at+' 解釈できない行');
 });
}
// 名前を表す項目。画面では登録データの名前と一体にする
const NAME_FIELDS={nation:'nation.name',place:'nation.place_name',culture:'nation.cl_name',species:'species.sp_name',faith:'religion.faith_name',ability:'magic.ab_name',currency:'economy.cu_name',transport:'transport.tr_name',comm:'transport.co_name',facility:'housing.fa_name',festival:'arts.fe_name',era:'history.er_name',event:'history.ev_name',organization:'organization.or_name'};
const fields=cats.flatMap(c=>c.subcategories.flatMap(s=>s.fields)),options=fields.flatMap(f=>f.options||[]);
const F=new Map(fields.map(f=>[f.id,f])),O=new Map(options.map(o=>[o.id,o]));
for(const[t,id]of Object.entries(NAME_FIELDS)){if(!F.has(id)||F.get(id).entity!==t)errs.push('名前の項目が不正 '+id);else F.get(id).role='name';}
fields.forEach(f=>{if(f.entity&&!NAME_FIELDS[f.entity])errs.push('未知の登録種別 '+f.id);});
let means=0;rd('source/glossary.txt').split('\n').forEach((l,i)=>{if(!l||l[0]==='#')return;const[id,mean]=l.split('|');const t=O.get(id)||F.get(id);if(!t)errs.push(`glossary:${i+1} 不明なID ${id}`);else if(t.mean)errs.push('意味が二重 '+id);else{t.mean=mean;means++;}});
// 代表的な候補。最初に見せるものの印で、候補そのものは減らさない
let reps=0;rd('source/representative.txt').split('\n').forEach((l,i)=>{if(!l||l[0]==='#')return;const[id,s]=l.split('|'),f=F.get(id),at=`representative:${i+1} `;if(!f?.options)return errs.push(at+'選択式ではない '+id);
 const ids=s.trim().split(/\s+/).map(x=>id+'.'+x);ids.forEach(x=>f.options.some(o=>o.id===x)||errs.push(at+'不明な選択肢 '+x));if(ids.length<5||ids.length>8||new Set(ids).size!==ids.length)errs.push(at+'5〜8件にする '+id);f.rep=f.options.map(o=>o.id).filter(x=>ids.includes(x));reps++;});
fields.forEach(f=>{if((f.options?.length||0)>=8&&!f.rep)errs.push('代表的な候補がない '+f.id);});
// 名前が完全に一致する選択肢・項目は自動で対応づける
const byLabel={};options.forEach(o=>(byLabel[o.label]??=[]).push(o.id));fields.forEach(f=>(byLabel[f.label]??=[]).push(f.id));
// 種族
const species=rd('source/species.txt').split('\n').filter(l=>l&&l[0]!=='#').map(l=>{
 const[id,label,desc,modes,ty,ex,ask,fr='']=l.split('|');const suggestions=[];
 ty.split(/\s+/).filter(Boolean).forEach(t=>{const[f,v]=t.split(':');const fid='species.'+f;if(!F.has(fid))errs.push('種族'+id+' 不明な項目 '+f);
  v.split(',').forEach(s=>O.has(fid+'.'+s)||errs.push('種族'+id+' 不明な選択肢 '+f+'.'+s));suggestions.push({field:fid,options:v.split(',').map(s=>fid+'.'+s)});});
 ex.split(';').filter(Boolean).forEach(t=>{const[f,v]=t.split('=');if(!F.has('species.'+f))errs.push('種族'+id+' 不明な項目 '+f);suggestions.push({field:'species.'+f,text:v});});
 cite(fr.replace(/^</,'').split(',').filter(Boolean),'species:'+id);
 return{id,label,desc,...(modes?{modes:[...modes].map(c=>MODE[c])}:{}),suggestions,ask};});
const setup=JSON.parse(rd('source/setup.json')),presets=JSON.parse(rd('source/presets.json'));
setup.modes.forEach(x=>{cite(x.from||[],'setup:mode.'+x.id);delete x.from;});setup.levels.forEach(x=>{cite(x.from||[],'setup:level.'+x.id);delete x.from;});
presets.presets.forEach(p=>{cite(p.from,'preset:'+p.id);delete p.from;for(const[f,s]of Object.entries(p.picks)){if(!F.has(f))errs.push('プリセット'+p.id+' 不明 '+f);s.forEach(x=>O.has(f+'.'+x)||errs.push(`プリセット${p.id} 不明 ${f}.${x}`));if(F.get(f)?.type==='single'&&s.length>1)errs.push('プリセット単一選択に複数 '+f);}
 p.picks=Object.fromEntries(Object.entries(p.picks).map(([f,s])=>[f,s.map(x=>f+'.'+x)]));});
// ルールの参照検査
const walk=(c,r)=>{if(c.op==='entities'||c.op==='fn'){if(c.where)walk(c.where,r);if(c.op==='fn'&&c.field&&!F.has(c.field))errs.push(r+' 不明 '+c.field);return;}
 if(c.of)return(Array.isArray(c.of)?c.of:[c.of]).forEach(x=>walk(x,r));
 const fs_=[c.field,c.field2,...(c.left?[c.left[1],c.left[2],c.right]:[])].filter(Boolean);fs_.forEach(f=>F.has(f)||errs.push(r+' 不明な項目 '+f));
 if(c.any&&c.field)c.any.forEach(a=>O.has(c.field+'.'+a)||errs.push(`${r} 不明な選択肢 ${c.field}.${a}`));
 if(c.op==='state'&&c.is==='absent'&&F.get(c.field)&&!F.get(c.field).allowAbsent)errs.push(`${r} 「存在しない」を選べない項目 ${c.field}`);};
rules.forEach(r=>{walk(r.when,r.id);r.fields.forEach(f=>F.has(f)||errs.push(r.id+' 不明な移動先 '+f));});
const dup=a=>a.filter((x,i)=>a.indexOf(x)!==i);
dup([...fields.map(f=>f.id),...options.map(o=>o.id),...rules.map(r=>r.id),...species.map(s=>s.id)]).forEach(x=>errs.push('ID重複 '+x));
if(process.argv.includes('--check')||process.argv.includes('--strict')||true){if(errs.length){console.error(errs.join('\n'));process.exitCode=1;}}
fs.rmSync(path.join(root,'data/dictionary'),{recursive:true,force:true});
cats.forEach(c=>wr(`data/dictionary/${c.no}_${c.id}.json`,{schema:'wbs-dictionary',version:DICT_VERSION,basis:'creative',...c}));
wr('data/index.json',{schema:'wbs-index',version:DICT_VERSION,categories:cats.map(c=>({id:c.id,no:c.no,label:c.label,file:`dictionary/${c.no}_${c.id}.json`,subcategories:c.subcategories.map(s=>({id:s.id,label:s.label,fields:s.fields.length})),fields:c.subcategories.flatMap(s=>s.fields).length,options:c.subcategories.flatMap(s=>s.fields).reduce((n,f)=>n+(f.options?.length||0),0)}))});
wr('data/species.json',{schema:'wbs-species',version:DICT_VERSION,note:'suggestionsは編集できる候補。選んだだけでは確定しない。文化・信仰・価値観・道徳性・職業は提示しない。',species});
wr('data/setup.json',setup);wr('data/presets.json',presets);wr('data/price-samples.json',JSON.parse(rd('source/price-samples.json')));
wr('data/rules.json',{schema:'wbs-rules',version:DICT_VERSION,levels:{A:'明示的な設定矛盾',B:'確認が必要な組み合わせ',C:'深掘り提案'},rules});
const bundle={version:DICT_VERSION,cats:cats.map(c=>({id:c.id,no:c.no,label:c.label,subs:c.subcategories})),species,setup,presets:presets.presets,rules,priceSamples:JSON.parse(rd('source/price-samples.json')),nameFields:NAME_FIELDS};
fs.writeFileSync(path.join(root,'data/bundle.json'),JSON.stringify(bundle));
wr('work/cites.json',{cites,byLabel,rejected,ruleFrom:rules.map(r=>[r.id,r.from])});
console.log(`カテゴリ${cats.length} 小分類${cats.reduce((n,c)=>n+c.subcategories.length,0)} 項目${fields.length} 選択肢${options.length} 種族${species.length} ルール${rules.length}(${['A','B','C'].map(l=>l+rules.filter(r=>r.level===l).length)}) プリセット${presets.presets.length} 意味説明${means} 代表候補の指定${reps}項目 エラー${errs.length}`);
