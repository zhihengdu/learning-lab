import {uploads} from './upload.js'
import {api} from '../adapters/source.js'
import {$,btn,el,load,keep} from './ui.js'
export const link=b=>'/?book='+encodeURIComponent(b.bookId)+'&resume=1'
export async function shelf(){
 $('library').hidden=false
 if(!$('upload').onclick)uploads(shelf,link)
 const books=await api('books'),sort=$('sort'),list=$('shelf'),grid=$('grid')
 $('count').textContent=`我的书架 · ${books.length}`;sort.selectedIndex=load('sort',0);let rows=load('rows',false)
 const latest=books.slice().sort((a,b)=>b.updatedAt-a.updatedAt)[0],resume=$('resume');resume.replaceChildren()
 if(latest?.updatedAt){const t=el('div');t.append(el('small','继续阅读'),el('h2',latest.title));resume.append(t,btn('接着读 ›',()=>location.href=link(latest),'accent'))}
 function render(){
  grid.textContent=rows?'网格':'列表';list.classList.toggle('list',rows);list.replaceChildren()
  const i=sort.selectedIndex;keep('sort',i);keep('rows',rows)
  books.sort((a,b)=>i===2?a.title.localeCompare(b.title,'zh'):i===1?b.createdAt-a.createdAt:b.updatedAt-a.updatedAt||b.createdAt-a.createdAt)
  if(!books.length)list.append(el('p','还没有书，导入一本开始阅读。'))
  for(const b of books){
   const a=el('a',null,'book'),cover=el('div',null,'cover'),text=el('div');a.href=link(b)
   if(b.cover){const img=el('img');img.loading='lazy';img.alt=b.title;img.src=`/api/v1/books/${b.bookId}/resources/cover`;img.onerror=()=>cover.textContent=b.title.slice(0,10);cover.append(img)}else cover.append(el('span',b.title.slice(0,12)))
   text.append(el('b',b.title),el('small',`${b.author||b.kind} · ${Math.floor(b.percent*100)}%`),el('small',b.updatedAt?new Date(b.updatedAt).toLocaleString():'未读'));a.append(cover,text);list.append(a)
  }
 }
 grid.onclick=()=>{rows=!rows;render()};sort.onchange=render;render()
}
