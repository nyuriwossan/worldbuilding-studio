import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {indexDict,leading,depthOf,methodOf,fits} from '../src/core/dict.js';
import {newWorld,migrate,ofType,togglePick,getRec} from '../src/core/model.js';
import {toggleLevel,levelSplit,toggleSpecies,addSpecies,LEVELS,SPECIALS,SPECIES} from '../src/core/easy.js';
const D=indexDict(JSON.parse(fs.readFileSync('data/bundle.json'))),T=i=>D.species.find(s=>s.id===i),su=(o={})=>({...newWorld().setup,...o});
const opt=[...D.fields.values()].filter(f=>f.options);
test('代表的な候補は、どの基盤・時代でも5件以上（候補がそれ未満なら全部）。詳細設計では全部',()=>{
  for(const modes of [[],['realistic'],['alt_real'],['fantasy'],['sf'],['fantasy','sf'],['mixed']])for(const lv of [[],[0],[1],[2],[4],[6],[8],[9],['mixed']])for(const f of opt){
    const s=su({modes,era:lv,tech:lv}),ok=f.options.filter(o=>fits(f,o,s)),l=leading(f,s);assert.ok(l.length>=Math.min(5,ok.length)&&l.every(o=>ok.includes(o)),f.id);assert.ok(l.length<=8,f.id);
    assert.equal(leading(f,{...s,method:'full'}).length,ok.length);}});
test('設計方法で変わるのは、見せる項目の深さだけ',()=>{assert.deepEqual(['','easy','free','full'].map(m=>depthOf(su({method:m,density:2}))),[2,1,2,3]);assert.equal(methodOf(su()),'free');});
test('古い作品は、設計方法が空のまま開ける',()=>{const w=newWorld();delete w.setup.method;assert.equal(migrate(w).setup.method,'');});
test('文明水準は時代と技術の両方に入り、別々に決めた世界では触らない',()=>{const w=newWorld();toggleLevel(w,2);assert.deepEqual([w.setup.era,w.setup.tech],[[2],[2]]);toggleLevel(w,2);assert.deepEqual(w.setup.tech,[]);w.setup.tech=[4];assert.ok(levelSplit(w));assert.equal(toggleLevel(w,2),false);assert.deepEqual(w.setup.era,[]);});
test('種族：押すと登録、もう一度で消える。書いた内容があれば消さずに外す',()=>{const w=newWorld();toggleSpecies(w,{tpl:T('elf')});assert.equal(ofType(w,'species').length,1);assert.equal(toggleSpecies(w,{tpl:T('elf')}),'removed');assert.equal(ofType(w,'species').length,0);
  toggleSpecies(w,{tpl:T('elf')});const e=ofType(w,'species')[0];e.memo='森の民';assert.equal(toggleSpecies(w,{tpl:T('elf')}),'parked');assert.equal(w.entities[e.id].memo,'森の民');assert.equal(toggleSpecies(w,{tpl:T('elf')}),'added');assert.equal(e.use,'active');});
test('種族：ほかの場所から参照されていれば、消さずに外す',()=>{const w=newWorld();toggleSpecies(w,{tpl:T('elf')});const e=ofType(w,'species')[0];togglePick(w,D,D.fields.get('food.staple'),{scope:e.id},'food.staple.fish');assert.equal(toggleSpecies(w,{tpl:T('elf')}),'parked');});
test('種族を自由に足す：同じ名前は二重にしない。空は足さない',()=>{const w=newWorld();assert.ok(addSpecies(w,' 霧の民 '));addSpecies(w,'霧の民');assert.equal(ofType(w,'species').length,1);assert.equal(addSpecies(w,'  '),false);});
test('かんたん設計で最初に見せる候補が、辞書に実在する',()=>{assert.ok(LEVELS.every(n=>D.setup.levels.some(l=>l.n===n))&&SPECIALS.every(x=>D.setup.specials.includes(x))&&SPECIES.every(T));});
test('「存在しない」のあとに選ぶと、選んだものだけになる',()=>{const w=newWorld(),f=D.fields.get('magic.exists'),o=f.options[0].id;togglePick(w,D,f,{},o);getRec(w,f,{}).state='absent';togglePick(w,D,f,{},o);const r=getRec(w,f,{});assert.equal(r.state,'set');assert.deepEqual(r.picks,[o]);});
