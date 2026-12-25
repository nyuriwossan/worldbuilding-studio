// 統合台帳：5者の候補を1件ずつ、統合先に対応づける。使い方: node tools/ledger.mjs <展開した資料のフォルダ>
import fs from 'node:fs';import path from 'node:path';
const src=process.argv[2];const J=f=>JSON.parse(fs.readFileSync(path.join(src,f),'utf8').replace(/^\uFEFF/,''));
const ls=d=>fs.readdirSync(path.join(src,d)).filter(f=>f.endsWith('.json')).sort().map(f=>d+'/'+f);
const {cites,byLabel}=JSON.parse(fs.readFileSync('work/cites.json','utf8'));
const manual=JSON.parse(fs.readFileSync('source/ledger-manual.json','utf8'));
const items=[];const add=(s,k,id,name,cat)=>items.push({source:s,kind:k,id,name,category:cat});
ls('01_muse/worldbuilding_dictionary').forEach(f=>J(f).candidates.forEach(c=>add('Muse','候補',c.id,c.name,c.category)));
ls('02_grok/worldbuilding_dictionary').forEach(f=>{const j=J(f);j.options.forEach(c=>add('Grok','候補',c.id,c.name,j.category_name));});
[['ECO-CUR-001','重量連動型・多段階貴金属貨'],['INF-UTL-003','重力式導水＋区画別排水溝']].forEach(([i,n])=>add('Gemini','候補',i,n,''));
ls('04_copilot/worldbuilding_dictionary').forEach(f=>J(f).entries.forEach(c=>add('Copilot','候補',c.id,c.name,c.category)));
ls('05_manus/worldbuilding_dictionary').forEach(f=>J(f).items.forEach(c=>add('Manus','候補',c.id,c['選択肢名'],c['大分類'])));
J('01_muse/species_dictionary.json').species.forEach(s=>add('Muse','種族',s.id,s.name,''));
J('02_grok/species_dictionary.json').species.forEach(s=>add('Grok','種族',s.id,s.name,''));
add('Gemini','種族','SPC-HUM-001','人間（汎用基準）','');
J('04_copilot/species_dictionary.json').species.forEach(s=>add('Copilot','種族',s.id,s.name,''));
J('05_manus/species_dictionary.json').entries.forEach(s=>add('Manus','種族',s.id,s.name,''));
const un=[];for(const it of items){let t=[...(cites[it.name]||[])];if(it.kind==='種族')t=t.filter(x=>x.startsWith('species:'));else t=t.filter(x=>!x.startsWith('species:'));
 const man=manual[it.source+':'+it.name]||manual[it.name];
 if(man&&!t.length){it.target=man.to;it.action=man.action;it.note=man.note||'';}
 else{if(!t.length)t=byLabel[it.name]||[];it.target=[...new Set(t)];it.action=!t.length?'未対応':t.every(x=>x.startsWith('preset:'))?'プリセットへ変換':t.every(x=>x.startsWith('setup:'))?'基本設定へ移動':t.some(x=>x.split('.').length===3||x.startsWith('species:'))?'選択肢へ統合':'設定項目へ分解';}
 if(it.action==='未対応')un.push(it);}
const names=new Set([...items.map(i=>i.name)]);const ghost=Object.keys(cites).filter(n=>!names.has(n));
fs.writeFileSync('data/ledger.json',JSON.stringify({schema:'wbs-ledger',note:'5者の候補がどこへ入ったかの記録。名称は対応づけのための参照で、各資料の説明文は転載していない。',items},null,0).replace(/\},\{/g,'},\n{')+'\n');
const cnt={};items.forEach(i=>{(cnt[i.source+' '+i.kind]??={})[i.action]=(cnt[i.source+' '+i.kind][i.action]||0)+1;});
console.log('合計',items.length,cnt);console.log('未対応',un.map(u=>u.source+':'+u.name+'('+u.category+')').join(' / '));console.log('資料に無い名前',ghost.join(' / '));
