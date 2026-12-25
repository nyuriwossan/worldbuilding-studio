// 検証用プロトタイプに渡すデータを一つにまとめる
import fs from 'node:fs';const J=f=>JSON.parse(fs.readFileSync('data/'+f,'utf8'));const idx=J('index.json');
const cats=idx.categories.map(c=>{const d=J(c.file);return{id:d.id,no:d.no,label:d.label,subs:d.subcategories};});
fs.writeFileSync('prototype/data.json',JSON.stringify({version:idx.version,cats,species:J('species.json').species,setup:J('setup.json'),presets:J('presets.json').presets,rules:J('rules.json').rules}));
const w=J('naming/words.json'),t=J('naming/targets.json').targets;fs.writeFileSync('prototype/names.json',JSON.stringify({commit:w.origin.commit,targets:Object.fromEntries(Object.entries(t).map(([k,v])=>[k,{label:v.label,cats:v.words.cats}])),words:w.words.map(x=>[x.cats,x.lemma,w.languages[x.lang].label,x.meaning,x.names.map(n=>n.name)])}));
fs.copyFileSync('tools/engine.mjs','prototype/engine.js');
