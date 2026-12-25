// Lorebook Lab の実際の読み込み処理（複製せず、手元のクローンを参照）で往復を確かめる技術検証。
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import fs from 'node:fs';
import {toLorebookMarkdown,toLorebookJSON,splitKeywords} from '../tools/export-lorebook.mjs';
const lab=process.env.LOREBOOK_LAB;const P=lab&&fs.existsSync(lab)?createRequire(import.meta.url)(lab+'/js/core/parser.js'):null;
const book={name:'霧の三国',version:'v0.1',entries:[
 {title:'銀河通貨／リラ',category:'通貨',keywords:['リラ','銀貨'],body:'この国で使われる銀貨。\n### 見出しに見える行\n10枚で金貨1枚。',approved:true},
 {title:'白霧教',category:'宗教',keywords:['白霧教','司祭','A/B','「祈り」','霧の日','六つ目'],body:'霧を神の息とみなす信仰。\n---\n祈りの日は週に一度。\n**補足：** 司祭は結婚できる。',approved:true},
 {title:'未承認の項目',category:'用語',keywords:['秘密'],body:'出力しない',approved:false}]};
test('キーワードは5語ずつの項目に分け、黙って捨てない',()=>assert.deepEqual(splitKeywords(['a','b','c','d','e','f']),[['a','b','c','d','e'],['f']]));
for(const[name,fn,parse]of[['Markdown',toLorebookMarkdown,t=>P.parseMarkdown(t)],['JSON',toLorebookJSON,t=>P.parseJSON(t).lorebooks[0]]])
test(`${name}：Lorebook Lab で読み込んで、項目・キーワード・本文が一致`,{skip:!P&&'LOREBOOK_LAB が未指定'},()=>{
 const{text,notes}=fn(book);const r=parse(text);assert.equal(r.name,'霧の三国');assert.equal(r.version,'v0.1');assert.equal(r.entries.length,name==='JSON'?3:2);// 「A/B」はMarkdownでは区切りと解釈されるため除外し、注意を出す

 assert.ok(!text.includes('未承認'));assert.deepEqual(r.entries[0].keywords,['リラ','銀貨']);assert.ok(r.entries.every(e=>e.keywords.length<=5));
 assert.deepEqual(r.entries.slice(1).flatMap(e=>e.keywords),name==='JSON'?['白霧教','司祭','A/B','祈り','霧の日','六つ目']:['白霧教','司祭','祈り','霧の日','六つ目']);
 assert.ok(r.entries[0].body.includes('10枚で金貨1枚'));assert.ok(r.entries[1].body.includes('司祭は結婚できる'));assert.ok(notes.length);if(name!=='JSON')assert.ok(notes.some(n=>n.includes('A/B')));
 if(name==='JSON')assert.equal(r.entries[0].body,book.entries[0].body);});
