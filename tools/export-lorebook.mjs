// 技術検証：Lorebook Lab が読める Markdown / JSON を作る。
export const MAX=5;
export const splitKeywords=k=>{const o=[];for(let i=0;i<k.length;i+=MAX)o.push(k.slice(i,i+MAX));return o.length?o:[[]];};
const clean=k=>String(k).trim().replace(/^[「『"'`“”‘’]+|[」』"'`“”‘’]+$/g,'').trim();
function expand(book,forMd){const notes=[],out=[];
 for(const e of book.entries){if(!e.approved)continue;let kw=e.keywords.map(clean).filter(Boolean);kw=[...new Set(kw)];
  if(forMd){const bad=kw.filter(k=>/[、,，;；/／|｜\t]/.test(k));if(bad.length){notes.push(`${e.title}：「${bad.join('」「')}」は区切り文字を含むため、Markdownでは出力できません。JSONを使ってください。`);kw=kw.filter(k=>!bad.includes(k));}}
  if(!kw.length)notes.push(`${e.title}：キーワードがありません。`);
  const g=splitKeywords(kw);if(g.length>1)notes.push(`${e.title}：キーワードが${kw.length}語あるため、同じ本文の${g.length}項目に分けました。`);
  g.forEach((k,i)=>out.push({...e,title:g.length>1?`${e.title}（${i+1}/${g.length}）`:e.title,keywords:k}));}
 return{out,notes};}
// 本文中の見出し・区切り線・「太字：」は、読み込み側で項目の区切りと解釈されるため、意味を変えずに記号だけ避ける
const safe=b=>String(b).split('\n').map(l=>l.replace(/^(#{1,4})\s+/,'■').replace(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/,'――').replace(/^\s*(?:[-*・]\s*)?(?:\*\*|__)([^*_：:]{1,12})(?:\*\*|__)?\s*[：:]\s*(?:\*\*|__)?\s*/,'・$1＝').replace(/^\s*(?:```|~~~).*$/,'')).join('\n');
export function toLorebookMarkdown(book){const{out,notes}=expand(book,true);const L=['# '+[book.name,book.version].filter(Boolean).join(' '),''];let cat=null,changed=0;
 out.forEach((e,i)=>{if(e.category!==cat){cat=e.category;if(cat)L.push('## '+cat,'');}const b=safe(e.body);if(b!==e.body)changed++;
  L.push(`### ${String(i+1).padStart(2,'0')}｜${e.title}`,'','**キーワード：** '+e.keywords.join('、'),'','**本文：** '+b,'');});
 if(changed)notes.push(`${changed}項目で、本文中の見出し記号などを読み込みに支障のない記号へ置き換えました（JSONでは置き換えません）。`);return{text:L.join('\n'),notes};}
export function toLorebookJSON(book,platform='zeta'){const{out,notes}=expand(book,false);
 return{text:JSON.stringify({format:'lorebook-lab',formatVersion:1,lorebook:{name:book.name,version:book.version||'',notes:'',platform,entries:out.map((e,i)=>({no:String(i+1).padStart(2,'0'),title:e.title,category:e.category||'',keywords:e.keywords,body:e.body}))}},null,2),notes};}
