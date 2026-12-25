// 創作OCメーカーの世界観タブへ渡せるかの技術検証。本体のcore.jsを参照するだけで、変更しない。
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import fs from 'node:fs';
const dir=process.env.OC_MAKER,C=dir&&fs.existsSync(dir)?createRequire(import.meta.url)(dir+'/js/studio/core.js'):null;
const MAP={nation:['geography','国家'],place:['geography','地域'],culture:['society','文化'],faith:['society','宗教'],organization:['organization','派閥'],ability:['special','能力'],species:['special','種族'],event:['history','事件'],era:['history','年表']};
test('登録データを、新しい作品として書き出し、OCメーカーが読める',{skip:!C&&'OC_MAKER が未指定'},()=>{
 const p=C.newProject('霧の三国','');for(const[t,[sec,kind]]of Object.entries(MAP)){const s=p.world.sections.find(x=>x.key===sec);assert.ok(s,sec);const e=C.newEntry(t+'の例',kind,'');e.body='本文';s.entries.push(e);}
 const b=JSON.parse(JSON.stringify(C.exportBundle(p,[],[])));const v=C.validateBundle(b);assert.ok(v===true||v===null||v===undefined||v.ok!==false,JSON.stringify(v)?.slice(0,200));
 const r=C.importBundle(b);assert.equal(r.project.name.includes('霧の三国'),true);assert.equal(r.project.world.sections.flatMap(s=>s.entries).length,9);});
