import {$,el,frame,toast} from './ui.js'
import {config as c,style} from './style.js'
const box=$('viewport'),paper=$('paper')
const paged=()=>!box.classList.contains('scroll')
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
const graphemes=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null
export function safe(text,n){
 n=clamp(n,0,text.length);if(!n||n===text.length)return n
 if(graphemes)return graphemes.segment(text).containing(n).index
 while(n>0&&(/[\uDC00-\uDFFF\u200d\uFE0F\p{M}]/u.test(text[n])||text[n-1]==='\u200d'||/[\u{1F3FB}-\u{1F3FF}]/u.test(text.slice(n,n+2))))n--
 return n
}
function rect(node,i){
 const t=node.firstChild;if(!t||t.nodeType!==3)return node.getBoundingClientRect()
 const r=document.createRange(),n=clamp(i,0,t.length-1);r.setStart(t,n);r.setEnd(t,n+1);return r.getBoundingClientRect()
}
function joinable(a,b,d){
 return [a,b,d].every(x=>x?.type==='paragraph'&&x.text.length>=24&&x.text.length<=90&&!/^[\s「“『《]|[。！？；：”」』…!?]$/u.test(x.text))&&a.text.length===b.text.length&&b.text.length===d.text.length
}
function render(ch,src,txt){
 const section=el('section');section.dataset.chapter=ch.chapterId;section.dataset.ordinal=ch.ordinal
 if(ch.blocks[0]?.type!=='heading')section.append(el('h2',ch.title))
 let previous,paragraph
 ch.blocks.forEach((b,i,list)=>{
  let n,cut=0
  if(b.type==='image'){
   n=el('img');Object.assign(n,{width:b.width,height:b.height,loading:'lazy',decoding:'async',alt:b.text||'插图',src:src.resource(b.resourceId)});section.append(n)
  }else if(b.type==='separator'){
   if(c.compress&&previous?.type==='separator')return
   n=el('div',null,'blank');section.append(n)
  }else{
   const h=b.type==='heading',text=c.trim?b.text.replace(/^[ \t]+/,''):b.text
   cut=b.text.length-text.length
   const join=txt&&c.repair&&(joinable(list[i-2],previous,b)||joinable(previous,b,list[i+1]))
   if(!join){paragraph=el(h?'h2':'p');if(text.startsWith('　')||/^l\d+-[1-9]/.test(b.id))paragraph.className='flat';section.append(paragraph)}
   n=el('span',text);paragraph.append(n)
  }
  n.dataset.block=b.id;n.point={bookId:ch.bookId,contentVersion:ch.contentVersion,chapterId:ch.chapterId,blockId:b.id,paragraphIndex:i,cut,count:list.length,raw:b.text}
  previous=b
 });return section
}
function point(n,offset=0){
 const {cut,count,raw,...p}=n.point,k=safe(raw,offset+cut)
 return {...p,charOffset:k,anchorText:raw.slice(k,safe(raw,k+40)),chapterRatio:(p.paragraphIndex+k/Math.max(1,raw.length))/count,mode:'read'}
}
export function createFlow(src,book,toc,changed,offline){
 const cache=new Map(),inflight=new Map();let current=0,page=0,pages=1,epoch=0,layoutId=0,locked=false,anchor,scrollTimer,animation,waiting
 const index=id=>toc.findIndex(x=>x.chapterId===id)
 const stride=()=>box.getBoundingClientRect().width+48
 function fetchChapter(i){
  if(cache.has(i))return Promise.resolve(cache.get(i))
  if(!inflight.has(i))inflight.set(i,src.getChapter(toc[i].chapterId).then(ch=>{
   if(ch.contentVersion!==book.contentVersion)throw Error('分章已更新，请重新打开本书')
   if(Math.abs(i-current)<=1||(current===0&&i===2))cache.set(i,ch);return ch
  }).finally(()=>inflight.delete(i)))
  return inflight.get(i)
 }
 function section(i){return paper.querySelector(`[data-ordinal="${i}"]`)}
 function neighbours(){
  const center=current
  for(const i of cache.keys())if(Math.abs(i-center)>1&&!(center===0&&i===2))cache.delete(i)
  for(const n of [...paper.children])if(Math.abs(+n.dataset.ordinal-center)>1){
   const before=+n.dataset.ordinal<center,top=section(center)?.getBoundingClientRect().top;n.remove();if(before&&top!=null)box.scrollTop+=section(center).getBoundingClientRect().top-top
  }
  for(const i of [center+1,center>0?center-1:center+2])if(toc[i])fetchChapter(i).then(ch=>{
   if(Math.abs(i-center)>1||paged()||center!==current||section(i)||!section(center))return
   const n=render(ch,src,book.kind==='TXT')
   if(i<center){const top=section(center).getBoundingClientRect().top;paper.prepend(n);box.scrollTop+=section(center).getBoundingClientRect().top-top}
   else paper.append(n)
  }).catch(e=>{if(!e.status)offline(e)})
 }
 function nodes(){return paper.querySelectorAll('[data-block]')}
 function visible(){
  const v=box.getBoundingClientRect()
  for(const n of nodes()){
   const r=n.getBoundingClientRect()
   if(r.bottom<=v.top||r.right<=v.left||r.top>=v.bottom||r.left>=v.right||!r.width)continue
   let lo=0,hi=(n.firstChild?.length||1)-1
   while(lo<hi){const mid=(lo+hi)>>1,t=rect(n,mid);if(paged()?t.right<=v.left+.5:t.bottom<=v.top+1)lo=mid+1;else hi=mid}
   const first=rect(n,lo)
   if(first.right>v.left&&first.left<v.right&&first.bottom>v.top&&first.top<v.bottom)return {...point(n,lo),y:first.top-v.top}
  }
  return anchor
 }
 function locate(a){
  const list=[...(section(index(a.chapterId))?.querySelectorAll('[data-block]')||[])]
  let n=list.find(x=>x.point.blockId===a.blockId),offset=a.charOffset||0
  if(!n&&a.anchorText){n=list.sort((x,y)=>Math.abs(x.point.paragraphIndex-a.paragraphIndex)-Math.abs(y.point.paragraphIndex-a.paragraphIndex)).find(x=>x.point.raw.includes(a.anchorText));if(n)offset=n.point.raw.indexOf(a.anchorText);list.sort((x,y)=>x.point.paragraphIndex-y.point.paragraphIndex)}
  n??=list.find(x=>!a.blockId&&x.point.paragraphIndex===a.paragraphIndex)??list[Math.floor((a.chapterRatio||0)*Math.max(0,list.length-1))]
  return n?{n,offset:safe(n.point.raw,offset)-n.point.cut}:null
 }
 function status(){
  const info=toc[current];$('running').textContent=info.title
  $('folio').textContent=`${current+1} / ${toc.length} 章　·　${paged()?`${page+1} / ${pages} 屏`:Math.round(100*(anchor?.chapterRatio||0))+'%'}`
  $('progress').value=Math.round(1000*(current+(anchor?.chapterRatio||0))/toc.length)
  $('prev').disabled=current===0;$('next').disabled=current===toc.length-1
  document.querySelectorAll('[data-toc]').forEach(n=>n.classList.toggle('selected',+n.dataset.toc===current))
 }
 function setPage(i,animate=false){
  const old=page;page=clamp(i,0,pages-1);const transform=`translateX(${-page*stride()}px)`
  animation?.cancel();paper.style.transform=transform;box.scrollLeft=0
  if(animate&&c.slide&&old!==page&&!matchMedia('(prefers-reduced-motion: reduce)').matches)animation=paper.animate([{transform:`translateX(${(-page*stride()+Math.sign(page-old)*24)}px)`,opacity:.75},{transform,opacity:1}],{duration:150,easing:'ease-out'})
 }
 function restore(a,last=false,resize=false){
  const loc=locate(a),v=box.getBoundingClientRect()
  if(paged()){
   setPage(0);pages=Math.max(1,Math.ceil((paper.scrollWidth+47)/stride()))
   const left=loc?rect(loc.n,loc.offset).left-v.left:0
   setPage(last?pages-1:Math.floor((left+1)/stride()))
  }else if(last)box.scrollTop=section(current).offsetTop+section(current).offsetHeight-box.clientHeight
  else if(loc){const top=rect(loc.n,loc.offset).top-v.top;box.scrollTop+=top-(resize?clamp(a.y||0,-15,v.height*.65):a.charOffset||a.paragraphIndex?12:top)}
  anchor=visible()||a;status()
 }
 async function draw(a,last=false,resize=false){
  const serial=++layoutId;locked=true;userScroll=false;animation?.cancel();style()
  const ch=cache.get(current);if(!ch){locked=false;return}
  paper.replaceChildren(render(ch,src,book.kind==='TXT'));paper.style.transform='none';box.scrollTop=0;box.scrollLeft=0;page=0
  await document.fonts.ready;await frame();if(serial!==layoutId)return
  restore(a,last,resize);neighbours();await frame();if(serial===layoutId)locked=false
 }
 async function go(i,a=null,write=false,last=false){
  if(!toc[i]){toast(i<0?'已是开篇':'全书完');return false}
  clearTimeout(timer);pinned=null;locked=false
  const serial=++epoch
  try{
   const ch=await fetchChapter(i);if(serial!==epoch)return false
   current=i;cache.set(i,ch);waiting=null
   await draw(a||{chapterId:ch.chapterId,paragraphIndex:0},last)
   if(serial===epoch&&write&&anchor)changed(a?.blockId?a:anchor,true)
   return true
  }catch(e){if(e.status)toast(e.message);else{waiting=[i,a,write,last];offline(e)}return false}
 }
 function capture(write=false,now=false){
  if(locked)return
  const v=visible();if(!v)return
  const i=index(v.chapterId),moved=i!==current;anchor=v
  if(moved){current=i;neighbours()}
  status();if(write)changed(v,now||moved)
 }
 function turn(d){
  if(locked)return
  animation?.cancel()
  if(paged()){
   if(page+d<0||page+d>=pages)return go(current+d,null,true,d<0)
   setPage(page+d);capture(true,true);if(c.slide){page-=d;setPage(page+d,true)}
  }else{
   const old=box.scrollTop;box.scrollTop+=d*box.clientHeight
   if(Math.abs(old-box.scrollTop)<1)return go(current+d,null,true,d<0)
   capture(true,true)
  }
 }
 let timer,pinned,userScroll=false
 function reflow(external=false){
  if(!cache.has(current))return
  pinned??=external?anchor:visible();locked=true;clearTimeout(timer)
  timer=setTimeout(()=>{const a=pinned;pinned=null;if(a)draw(a,false,true);else locked=false},45)
 }
 function scrollIntent(){userScroll=true;clearTimeout(scrollTimer)}
 box.addEventListener('scroll',()=>{
  if(locked||paged())return
  capture(userScroll);clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>userScroll=false,180)
 },{passive:true})
 let size='';new ResizeObserver(()=>{const k=box.clientWidth+':'+box.clientHeight;if(size&&k!==size&&!locked)reflow(true);size=k}).observe(box)
 for(const target of [window,window.visualViewport])target?.addEventListener('resize',()=>reflow(true))
 document.addEventListener('fullscreenchange',()=>reflow(true))
 // 已知插图比例预占位置；解码后比例不符时仅触发一次校正。
 const measured=new Set()
 paper.addEventListener('load',e=>{
  const img=e.target;if(img.tagName!=='IMG'||measured.has(img.src))return
  measured.add(img.src)
  if(!locked&&img.naturalWidth*img.getAttribute('height')!==img.naturalHeight*img.getAttribute('width'))reflow(true)
 },true)
 async function highlight(a,length,follow){
  CSS.highlights?.delete('speaking');paper.querySelector('.voiced')?.classList.remove('voiced')
  if(!a)return
  let loc=locate(a);const v=box.getBoundingClientRect()
  const r=loc&&rect(loc.n,loc.offset)
  if(follow&&(!r||r.top<v.top||r.bottom>v.bottom||r.left<v.left||r.right>v.right)){
   if(!await go(index(a.chapterId),a))return
   loc=locate(a)
  }
  if(!loc||loc.n.point.blockId!==a.blockId||!loc.n.firstChild)return
  const t=loc.n.firstChild,range=document.createRange()
  range.setStart(t,Math.max(0,loc.offset));range.setEnd(t,clamp(loc.offset+length,0,t.length))
  if(CSS.highlights)CSS.highlights.set('speaking',new Highlight(range));else loc.n.classList.add('voiced')
 }
 function selected(){const s=getSelection();if(!s.rangeCount)return null;const r=s.getRangeAt(0),n=r.startContainer.parentElement?.closest('[data-block]');return n?point(n,r.startOffset):null}
 return {highlight,go,turn,index,visible,locate,selected,reflow,scrollIntent,capture,neighbours,get current(){return current},get anchor(){return anchor},get chapter(){return cache.get(current)},get busy(){return locked},getChapter:fetchChapter,reconnect(){if(waiting)go(...waiting);else neighbours()}}
}
