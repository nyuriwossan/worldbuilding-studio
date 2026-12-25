import fs from 'node:fs';import {indexDict} from '../src/core/dict.js';
export const J=f=>JSON.parse(fs.readFileSync(new URL('../'+f,import.meta.url)));
export const dict=indexDict(J('data/bundle.json'));export const rules=dict.rules;
let n=0;const P=(k,v)=>Array.isArray(v)?{picks:v.map(x=>k+'.'+x)}:v;
export const S=(field,o={})=>({id:'s'+(++n),field,scope:null,era:null,state:'set',use:'active',...(o.p?{picks:o.p.map(x=>field+'.'+x)}:{}),...o});
export const E=(id,type,fields={},o={})=>({id,type,name:id,use:'active',template:null,parent:null,links:[],scope:[],era:[],fields:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,{state:'set',use:'active',...P(k,v)}])),...o});
export const W=(settings=[],ents=[],setup={})=>({format:'worldbuilding-studio.world',schemaVersion:2,id:'w',rev:0,meta:{title:''},setup:{modes:['fantasy'],era:[],tech:[],scale:'',density:3,...setup},settings,entities:Object.fromEntries(ents.map(e=>[e.id,e])),marks:{},outputs:[],ext:{}});
export const seeded=s=>()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff;
export const F=id=>dict.fields.get(id);
