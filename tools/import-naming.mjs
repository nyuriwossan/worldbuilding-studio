// 創作OCメーカーの命名辞書を、出典情報つきで複製・変換する（元リポジトリは読むだけ）。
// 使い方: node tools/import-naming.mjs <creative-oc-makerのフォルダ> <コミットID>
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const[src,commit]=process.argv.slice(2);const files=['dictionary-v1.7.json','word-naming-v3.json','kanji-myth-v1.5.json','names-v1.4.json'];
const raw=Object.fromEntries(files.map(f=>[f,fs.readFileSync(path.join(src,'data',f))]));const J=f=>JSON.parse(raw[f]);
const D=J(files[0]),W=J(files[1]),K=J(files[2]),N=J(files[3]);
const nature=D.entries.map(e=>({id:e.id,name:e.display,reading:e.reading,cat:e.majorCategory,gloss:e.description,use:Object.entries(e.usageFlags).filter(([,v])=>v===1).map(([k])=>k),imp:e.impressionTags,src:e.source?.url||'',verify:e.verification,review:e.reviewRequired}));
const words=W.words.map(w=>({id:w.id,lemma:w.lemma,lang:w.lang,meaning:w.meaningJa,cats:w.categories,note:w.nuanceNote,src:w.source,verify:w.verification,names:w.candidates.map(c=>({id:c.id,name:c.name,method:c.method,imp:c.impressions,note:c.note,overlap:c.overlap}))}));
const myth=K.myth.map(m=>({id:m.id,name:m.display,spelling:m.sourceSpelling,type:m.entityType,gloss:m.description,traditions:m.traditions}));
const family=N.entries.filter(e=>/surnames|familyNames|nobleNames/.test(e.pool)).map((e,i)=>({id:`NM-${String(i+1).padStart(3,'0')}`,pool:e.pool,name:e.kanji||e.kana||e.display,reading:e.reading||e.kana||'',roman:e.roman||'',meaning:e.meaning,derivation:e.derivation,src:e.sources||e.source||null}));
// 命名対象ごとの候補源（本ツールの編集判断）。元データのcodeフラグは675件すべてに付いていて絞り込みに使えないため、分類で選ぶ。
// flagは名前辞典に元からある「おすすめ用途」、catsは言葉から名付けの意味カテゴリ
const targets={
 world:{label:'世界・大陸',nature:{flag:['place']},words:{cats:['eternity','fate','harmony','hope','silence','memory']}},
 nation:{label:'国家',nature:{flag:['place','family']},words:{cats:['order','power','freedom','courage','harmony','trust']}},
 city:{label:'首都・都市・地域',nature:{flag:['place']},words:{cats:['hope','bless','silence','solitude','harmony','accept','freedom']}},
 house:{label:'王家・家名',nature:{flag:['family']},words:{cats:['power','trust','courage','fate','order','grief']},family:true},
 species:{label:'種族',nature:{cats:['鳥類','蝶・蛾・昆虫','海洋生物','香木・香料']},words:{cats:['change','eternity','silence','love','desire']}},
 faith:{label:'宗教・信仰',nature:{cats:['香木・香料','月・暦・季語','古語・雅語','日本の伝統文様']},words:{cats:['bless','eternity','fate','sacrifice','thanks','silence']}},
 deity:{label:'神々',nature:{cats:['気象・自然現象','月・暦・季語','古語・雅語','鉱物・宝石']},words:{cats:['bless','eternity','fate','wrath','love','power']},myth:'reference'},
 organization:{label:'組織・勢力',nature:{cats:['鳥類','日本の伝統文様','金属・工芸素材','日本の伝統色']},words:{cats:['courage','secret','order','trust','refusal','wrath','freedom']}},
 currency:{label:'通貨',nature:{cats:['金属・工芸素材','鉱物・宝石','日本の伝統色']},words:{cats:['trust','thanks','order','power']}},
 ability:{label:'魔法・特殊能力',nature:{cats:['気象・自然現象','鉱物・宝石']},words:{cats:['change','power','sacrifice','silence','desire','eternity','secret']}},
 facility:{label:'施設',nature:{flag:['place']},words:{cats:['memory','secret','solitude','bless','accept']}},
 term:{label:'用語・その他',nature:{cats:['古語・雅語','和楽器・雅楽','月・暦・季語']},words:{cats:['memory','change','fate','secret','obsession']}},
 person:{label:'人名',nature:{flag:['name']},words:{cats:['love','hope','courage','solitude','trust','freedom']}}};
const pick=t=>({nature:nature.filter(e=>(t.nature.flag||[]).some(f=>e.use.includes(f))||(t.nature.cats||[]).includes(e.cat)),words:words.filter(w=>w.cats.some(c=>t.words.cats.includes(c)))});
const stat=Object.fromEntries(Object.entries(targets).map(([k,t])=>{const p=pick(t);return[k,{label:t.label,nature:p.nature.length,words:p.words.length,names:p.words.reduce((n,w)=>n+w.names.length,0),...(t.family?{family:family.length}:{}),...(t.myth?{myth:myth.length}:{})}];}));
fs.mkdirSync('data/naming',{recursive:true});
const head={schema:'wbs-naming',version:1,origin:{repository:'nyuriwossan/creative-oc-maker',commit,files:files.map(f=>({file:'data/'+f,sha256:crypto.createHash('sha256').update(raw[f]).digest('hex')}))}};
const w=(f,o)=>fs.writeFileSync('data/naming/'+f,JSON.stringify(o));
w('nature.json',{...head,notice:D.notice,entries:nature});w('words.json',{...head,notice:W.notice,languages:W.languages,categories:W.categories.map(({id,label,group})=>({id,label,group})),groups:W.groups,access:W.access,words});
w('myth.json',{...head,notice:'実在の神話の固有名。架空の神の名としてそのまま使うと、元の神話を指すことになる。参考表示とし、抽選には含めない。',sources:K.sources,entries:myth});
w('family.json',{...head,notice:'創作用の家名候補。実在の家系との関係は示さない。',sources:N.sources,entries:family});
w('targets.json',{...head,targets});
console.log(JSON.stringify(stat,null,0).replace(/\},/g,'},\n'));
