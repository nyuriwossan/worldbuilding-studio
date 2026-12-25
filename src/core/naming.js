// 命名候補。元の辞書の意味・確認状況をそのまま添えて返す。
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60));
export function pool(data,target,{source='words',cat='',lang='',q=''}={}){
  const t=data.targets.targets[target];if(!t)return[];const k=norm(q.trim());const hit=(...a)=>!k||a.some(x=>norm(x).includes(k));
  if(source==='words')return data.words.words.filter(x=>(cat?x.cats.includes(cat):k?true:x.cats.some(c=>t.words.cats.includes(c)))&&(!lang||x.lang===lang)&&hit(x.lemma,x.meaning,...x.names.map(n=>n.name)))
    .flatMap(x=>x.names.map(n=>({id:n.id,name:n.name,reading:'',origin:`${x.lemma}（${data.words.languages[x.lang].label}）`,gloss:x.meaning,note:n.note,verify:x.verify?.status==='verified'?'もとの語の意味は辞書で確認済み。名前は創作':'未確認',overlap:n.overlap||''})));
  if(source==='nature')return data.nature.entries.filter(x=>(cat?x.cat===cat:k?true:(t.nature.flag||[]).some(f=>x.use.includes(f))||(t.nature.cats||[]).includes(x.cat))&&hit(x.name,x.reading,x.gloss)).map(x=>({id:x.id,name:x.name,reading:x.reading,origin:x.cat,gloss:x.gloss,note:'',verify:x.review?'出典を再確認中':'',overlap:''}));
  if(source==='family')return data.family.entries.filter(x=>(!cat||x.pool.startsWith(cat))&&hit(x.name,x.reading,x.roman)).map(x=>({id:x.id,name:x.name,reading:x.reading,origin:x.roman,gloss:x.meaning,note:'',verify:'創作用の候補',overlap:''}));
  if(source==='myth')return data.myth.entries.filter(x=>hit(x.name,x.spelling,x.gloss)).map(x=>({id:x.id,name:x.name,reading:'',origin:x.spelling,gloss:x.gloss,note:'',verify:'実在の神話の名。参考用',overlap:'',reference:true}));
  return[];
}
// 同じ語から出た名前が並ばないように、もとの語をばらして引く。参考用の名は引かない
export function sample(list,n=6,rng=Math.random,avoid=new Set()){
  const a=list.filter(x=>!x.reference&&!avoid.has(x.id));for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  const seen=new Set(),o=[];for(const x of a){if(o.length>=n)break;const k=x.origin+x.gloss;if(seen.has(k))continue;seen.add(k);o.push(x);}return o;
}
