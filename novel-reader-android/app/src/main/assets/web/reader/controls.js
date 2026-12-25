import {$,el,btn,row,toast} from './ui.js'
import {layoutPanel,config as c} from './style.js'
import {native} from '../adapters/source.js'
export function controls(flow,toc,src,speech){
 const tools=$('tools'),box=$('viewport'),drawer=$('drawer'),panel=$('panel'),wide=matchMedia('(min-width:960px)')
 let hideTimer,autoTimer,selection,drag,scrollEnd=0,lastWheel=0,activePanel=''
 function show(on){
  tools.hidden=!on;clearTimeout(hideTimer)
  if(on&&wide.matches)hideTimer=setTimeout(()=>{if(drawer.hidden&&!tools.matches(':focus-within'))tools.hidden=true},2600)
 }
 function close(){drawer.hidden=true;activePanel='';$('reader').classList.remove('catalog');show(false)}
 function open(name){
  stop();show(false);activePanel=name;$('panelTitle').textContent=name;drawer.hidden=false;panel.replaceChildren();panel.scrollTop=0
  $('reader').classList.toggle('catalog',name==='目录与书签')
 }
 function stop(){clearInterval(autoTimer);autoTimer=null}
 function manual(){stop();speech.browse()}
 function auto(){
  close();stop();toast('轻触正文暂停')
  let fraction=0
  autoTimer=setInterval(async()=>{
   if(document.hidden||flow.busy)return
   if(c.mode==='page'){if(await flow.turn(1)===false)stop()}
   else {
    fraction+=c.speed/25
    const pixels=Math.floor(fraction);if(!pixels)return
    fraction-=pixels;const y=box.scrollTop;flow.scrollIntent();box.scrollTop+=pixels
    if(y===box.scrollTop&&flow.current===toc.length-1)stop()
   }
  },c.mode==='page'?c.interval*1000:40)
 }
 function jump(i,a=null){manual();close();flow.go(i,a,true)}
 function catalog(marks=false){
  open('目录与书签');panel.append(row(btn('章节',()=>catalog(),!marks?'selected':''),btn('书签',()=>catalog(true),marks?'selected':'')))
  if(marks){src.listBookmarks().then(list=>{
   if(activePanel!=='目录与书签')return
   if(!list.length)panel.append(el('p','还没有书签'))
   for(const a of list){const n=btn(a.name,()=>jump(flow.index(a.chapterId),a),'truncate');panel.append(row(n,btn('移除',async()=>{await src.removeBookmark(a.id);catalog(true)})))}
  }).catch(e=>toast(e.message));return}
  let current
  toc.forEach((item,i)=>{const n=btn(item.title,()=>jump(i));n.dataset.toc=i;if(i===flow.current){current=n;n.className='selected'}panel.append(n)})
  if(current)panel.scrollTop=Math.max(0,current.offsetTop-panel.clientHeight/2)
 }
 $('toc').onclick=()=>catalog();$('close').onclick=close
 $('layout').onclick=()=>{open('排版');layoutPanel(()=>flow.reflow(),auto)}
 $('listen').onclick=()=>{open('听书');speech.panel(panel)}
 $('back').onclick=()=>native?native.exit():location.href='/'
 $('mark').onclick=()=>src.addBookmark(flow.visible()).then(()=>toast('已添加书签')).catch(()=>toast('添加失败，请检查连接'))
 $('prev').onclick=()=>jump(flow.current-1);$('next').onclick=()=>jump(flow.current+1)
 $('progress').onchange=async e=>{
  const p=Math.min(.999999,e.target.value/1000)*toc.length,i=Math.floor(p)
  try {const ch=await flow.getChapter(i),j=Math.floor((p-i)*ch.blocks.length),b=ch.blocks[j]
   jump(i,{bookId:ch.bookId,contentVersion:ch.contentVersion,chapterId:ch.chapterId,paragraphIndex:j,blockId:b.id,charOffset:Math.floor(((p-i)*ch.blocks.length-j)*b.text.length)})
  }catch{toast('等待重连后跳转')}
 }
 function turn(d){manual();show(false);return flow.turn(d)}
 window.turn=turn
 box.addEventListener('pointerdown',e=>{
  const pause=!!autoTimer;stop();drag={x:e.clientX,y:e.clientY,t:Date.now(),skip:pause||!e.isPrimary||!getSelection().isCollapsed,edge:e.pointerType==='touch'&&(e.clientX<22||e.clientX>innerWidth-22)}
 })
 box.addEventListener('pointercancel',()=>drag=null)
 box.addEventListener('pointerup',e=>{
  if(!drag||drag.skip||drag.edge||!getSelection().isCollapsed||Date.now()-drag.t>450)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null
  if(!drawer.hidden){close();return}
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.6&&c.mode==='page'){turn(dx<0?1:-1);return}
  if(Math.abs(dx)+Math.abs(dy)>10)return
  const x=e.clientX/innerWidth
  if(x<.33)turn(-1);else if(x>.67)turn(1);else show(wide.matches&&e.pointerType==='mouse'||tools.hidden)
 })
 box.addEventListener('touchmove',()=>{if(c.mode==='scroll'){manual();flow.scrollIntent();show(false)}},{passive:true})
 document.addEventListener('selectionchange',()=>{
  if(!getSelection().isCollapsed)selection=flow.selected()
  $('from').hidden=getSelection().isCollapsed||!selection
 })
 $('from').onclick=()=>{getSelection().removeAllRanges();speech.playFrom(selection)}
 box.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return
  manual();if(c.mode==='scroll'){flow.scrollIntent();return}
  e.preventDefault();const now=performance.now(),delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
  if(now-scrollEnd>175&&now-lastWheel>340&&Math.abs(delta)>=2){turn(Math.sign(delta));lastWheel=now}scrollEnd=now
 },{passive:false})
 document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&wide.matches&&drawer.hidden)show(true)})
 async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else toast('本机请使用浏览器全屏')}catch{toast('浏览器未允许全屏')}}
 $('full').onclick=full
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(!drawer.hidden)close();else if(document.fullscreenElement)full();else show(false);return}
  if(e.ctrlKey||e.metaKey||e.repeat||e.isComposing||e.shiftKey&&e.key!==' '||e.target.closest('input,select,button,textarea,[contenteditable]')||!getSelection().isCollapsed)return
  const key=e.key.toLowerCase()
  if(e.altKey){if(!['arrowup','arrowdown'].includes(key))return;jump(flow.current+(key==='arrowup'?-1:1))}
  else if(key==='f')full();else if(key==='t')speech.toggle()
  else if(['pageup','arrowleft','arrowright','pagedown',' '].includes(key))turn(key==='pageup'||key==='arrowleft'||(key===' '&&e.shiftKey)?-1:1)
  else return;e.preventDefault()
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 return {close,show}
}
