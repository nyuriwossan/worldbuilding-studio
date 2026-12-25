// 機械的検証。意味的な検査（人が読む検査）は docs/QA.md に別に記録する。
import fs from 'node:fs';
const J=f=>JSON.parse(fs.readFileSync('data/'+f,'utf8'));const out=[],ok=(n,c,d='')=>out.push([c?'OK':'NG',n,d]);
const idx=J('index.json'),cats=idx.categories.map(c=>J(c.file)),fields=cats.flatMap(c=>c.subcategories.flatMap(s=>s.fields.map(f=>({...f,cat:c.id})))),opts=fields.flatMap(f=>(f.options||[]).map(o=>({...o,f})));
ok('JSONの構文：全ファイルが読める',true,fs.readdirSync('data',{recursive:true}).filter(f=>f.endsWith('.json')).map(J).length+'ファイル');
ok('カテゴリが22',cats.length===22);
const ids=[...fields.map(f=>f.id),...opts.map(o=>o.id)];ok('IDが一意',new Set(ids).size===ids.length,ids.length+'件');ok('IDの形式',ids.every(i=>/^[a-z]+(\.[a-z0-9_]+){1,2}$/.test(i)));
ok('選択肢が2つ以上ある',fields.filter(f=>f.options).every(f=>f.options.length>=2));
ok('全項目に問いかけ文がある',fields.every(f=>f.question));ok('選択式はすべて自由記入を併用できる',fields.filter(f=>f.options).every(f=>f.allowFree));
const same=opts.filter(o=>opts.some(p=>p!==o&&p.hint===o.hint));ok('説明文の完全重複がない',!same.length,same.map(o=>o.id).join());
const strip=o=>o.hint.replaceAll(o.label,'◯');const tpl={};opts.forEach(o=>(tpl[strip(o)]??=[]).push(o.id));ok('名前だけ差し替えた定型文がない',Object.values(tpl).every(a=>a.length===1));
const bg=s=>new Set([...s].slice(0,-1).map((c,i)=>c+s[i+1]));const near=[];for(let i=0;i<opts.length;i++)for(let j=i+1;j<opts.length;j++){const a=opts[i].bg??=bg(opts[i].hint),b=opts[j].bg??=bg(opts[j].hint);let n=0;for(const x of a)if(b.has(x))n++;const s=2*n/(a.size+b.size);if(s>=.7)near.push(opts[i].id+'〜'+opts[j].id+' '+s.toFixed(2));}
ok('説明文のほぼ同文（類似度0.7以上）がない',!near.length,near.join(' / '));
const mean=[...opts,...fields].filter(o=>o.mean);const sim=(a,b)=>{const x=bg(a),y=bg(b);let n=0;for(const c of x)if(y.has(c))n++;return 2*n/(x.size+y.size);};const mx=mean.filter(o=>o.hint&&sim(o.mean,o.hint)>=.5);
ok('意味説明が、ヒントの言い換えになっていない',!mx.length,mx.map(o=>o.id).join());ok('意味説明が80字以内で、「。」で終わる',mean.every(o=>o.mean.length<=80&&o.mean.endsWith('。')),mean.filter(o=>o.mean.length>80||!o.mean.endsWith('。')).map(o=>o.id).join());
ok('名前の項目が、登録14種すべてにある',new Set(fields.filter(f=>f.role==='name').map(f=>f.entity)).size===14);ok('表の列キーが、同じ表の中で重ならない',fields.filter(f=>f.columns).every(f=>new Set(f.columns.map(c=>c.key)).size===f.columns.length));
const dl=fields.filter(f=>f.options&&new Set(f.options.map(o=>o.label)).size!==f.options.length);ok('同じ項目の中に同名の選択肢がない',!dl.length,dl.map(f=>f.id).join());
const long=opts.filter(o=>o.label.length>18);ok('選択肢名が18字以内',!long.length,long.map(o=>o.label).join(' / '));
const lvls=opts.filter(o=>o.levels&&(o.levels.some(n=>n<0||n>9)));ok('時代タグの範囲',!lvls.length);
const real=opts.filter(o=>!o.modes||o.modes.includes('realistic'));const zero=fields.filter(f=>f.options&&f.cat!=='magic'&&!f.options.some(o=>!o.modes||o.modes.includes('realistic')));
const allow=['foundation.passage','foundation.supernatural','foundation.fusion','species.sp_power'];// 超常を前提とする項目。現実準拠では項目ごと折りたたむ
ok('現実準拠で候補が空になるのは、超常を前提とする項目だけ',zero.every(f=>allow.includes(f.id)),zero.map(f=>f.id).join());
const words=/魔法|魔力|(?<!技)術で|術による|精霊|竜|呪い/,belief=['religion.practice.spirit','medicine.mental.spirit'];// 人々がそう信じている、という設定なので現実準拠でも使う
const leak=opts.filter(o=>(!o.modes||o.modes.includes('realistic'))&&words.test(o.label)&&!belief.includes(o.id));ok('超常の語を名前に含む候補が現実準拠に混ざらない',!leak.length,leak.map(o=>o.id+':'+o.label).join(' / '));
const hum=J('species.json').species.filter(s=>!s.modes||s.modes.includes('realistic')).map(s=>s.id);ok('現実準拠の種族候補は人間と白紙だけ',hum.join()==='human,original',hum.join());
const ban=/sp_(culture|values|faith|status|naming)/;const det=J('species.json').species.flatMap(s=>s.suggestions.filter(x=>ban.test(x.field)).map(x=>s.id+':'+x.field));ok('種族の候補に文化・信仰・地位を含めない',!det.length,det.join(' / '));
const led=J('ledger.json').items;const all=new Set([...ids,...J('species.json').species.map(s=>'species:'+s.id),...J('presets.json').presets.map(p=>'preset:'+p.id),...J('setup.json').modes.map(m=>'setup:mode.'+m.id),...J('setup.json').levels.map(m=>'setup:level.'+m.id)]);
ok('統合台帳：662件すべてに行き先がある',led.length===662&&led.every(i=>i.target.length&&i.target.every(t=>all.has(t))),led.length+'件');
const n=J('naming/targets.json');ok('命名対象13種の参照カテゴリが実在',(()=>{const w=new Set(J('naming/words.json').categories.map(c=>c.id)),k=new Set(J('naming/nature.json').entries.map(e=>e.cat));return Object.values(n.targets).every(t=>t.words.cats.every(c=>w.has(c))&&(t.nature.cats||[]).every(c=>k.has(c)));})());
ok('命名の指定をもつ項目の対象が実在',fields.filter(f=>f.naming).every(f=>n.targets[f.naming]),[...new Set(fields.map(f=>f.naming).filter(Boolean))].join());
fs.mkdirSync('work',{recursive:true});fs.writeFileSync('work/validate.json',JSON.stringify(out));
out.forEach(r=>console.log(r[0],r[1],r[2]&&r[2].length<400?'— '+r[2]:r[2]?'— '+r[2].slice(0,900):''));
const hl=opts.map(o=>o.hint.length).sort((a,b)=>a-b);console.log('説明の長さ 最短',hl[0],'中央',hl[hl.length>>1],'最長',hl.at(-1),'| 現実準拠で使える候補',real.length,'| 時代タグつき',opts.filter(o=>o.levels).length,'| モード限定',opts.filter(o=>o.modes).length);
console.log(idx.categories.map(c=>`${c.no}${c.label} ${c.fields}/${c.options}`).join(' '));process.exitCode=out.some(r=>r[0]==='NG')?1:0;
