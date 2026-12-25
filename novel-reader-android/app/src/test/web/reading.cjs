// 在专用测试书库运行；只读写 book.py 生成的 river。
const pw=require('playwright'),assert=require('node:assert/strict')
const url=process.env.READER_URL||'http://127.0.0.1:18888/'
const json=async path=>(await fetch(path)).json()
;(async()=>{
 const book=(await json(url+'api/v1/books')).find(b=>b.title==='river'),base=url+'api/v1/books/'+book.bookId+'/',toc=await json(base+'toc')
 const path=base+'chapters/'+toc[0].chapterId,res=await fetch(path),ch=await res.json()
 assert.equal(res.headers.get('content-encoding'),'gzip');assert.equal((await fetch(path,{headers:{'If-None-Match':res.headers.get('etag')}})).status,304)
 assert.equal((await fetch(base+'chapters/missing')).status,404);assert.equal((await fetch(base+'progress')).headers.get('cache-control'),'no-store')
 console.log('HTTP gzip / ETag 304 / 404 / progress no-store OK')
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch(),p=await browser.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6000)
  let hits=0;const errors=[];p.on('pageerror',e=>errors.push(e));p.on('request',r=>{if(r.url().includes('/chapters/'))hits++})
  const settle=()=>p.waitForTimeout(330),folio=()=>p.innerText('#folio'),center=()=>p.mouse.click(190,410)
  try{
   await p.addInitScript(()=>{if(!localStorage['layout-v2'])localStorage['layout-v2']=JSON.stringify({slide:false})})
   await p.goto(url+'?book='+book.bookId);await p.waitForSelector('#paper span');await settle()
   await center();await p.click('#toc');await p.click('[data-toc="0"]');await settle()
   const first=await folio();assert.match(first,/·\s*1 \//)
   const count=await p.evaluate(()=>{
    const viewport=document.querySelector('#viewport'),v=viewport.getBoundingClientRect(),starts=[]
    for(let i=0;i<21;i++){
     const node=[...paper.querySelectorAll('span')].find(n=>[...n.getClientRects()].some(r=>r.left<v.right&&r.right>v.left&&r.bottom<=v.bottom+1));starts.push(node?.dataset.block)
     if(i<20)turn(1)
    }
    for(let i=0;i<20;i++)turn(-1)
    return new Set(starts.filter(Boolean)).size
   });assert.equal(count,21);assert.equal(await folio(),first);assert.equal(hits,3)
   await p.evaluate(()=>document.activeElement.blur());const stamp=Date.now();await p.keyboard.press('Alt+ArrowDown');await p.waitForFunction(()=>folio.innerText.startsWith('2 /'));console.log(engine,'preloaded cross chapter ms',Date.now()-stamp);await settle();assert.match(await folio(),/^2 /)
   await p.keyboard.press('ArrowLeft');await settle();assert.match(await folio(),/^1 .*·\s*(\d+) \/ \1 屏/)
   await p.keyboard.press('PageDown');await settle();assert.match(await folio(),/^2 .*·\s*1 \//)
   await p.keyboard.press('Alt+ArrowUp');await settle();await p.keyboard.press('Space');const before=await folio()
   await p.evaluate(()=>getSelection().selectAllChildren(paper.querySelector('span')));await p.keyboard.press('ArrowRight');assert.equal(await folio(),before)
   await p.evaluate(()=>getSelection().removeAllRanges());await p.keyboard.press('Shift+Space');assert.equal(await folio(),first)
   const n=(await json(base+'bookmarks')).length;await center();await p.click('#mark');await p.waitForSelector('#notice');await settle();assert.equal((await json(base+'bookmarks')).length,n+1)
   await p.click('#toc');await p.getByText('书签',{exact:true}).click();await p.getByText('移除',{exact:true}).first().click();await settle();assert.equal((await json(base+'bookmarks')).length,n);await p.click('#close')
   await center();await p.click('#layout');await p.getByText(/宽屏双页/).locator('input').check();await p.setViewportSize({width:1366,height:768});await settle();assert.equal(await p.getAttribute('#viewport','data-cols'),'2')
   await p.setViewportSize({width:390,height:844});await settle();assert.equal(await p.getAttribute('#viewport','data-cols'),'1')
   await p.locator('#panel select').first().selectOption('scroll');await p.click('#close');await settle()
   await p.mouse.move(170,380);await p.mouse.wheel(0,2800);await p.waitForTimeout(1300)
   const a=await json(base+'progress');assert.ok(a.paragraphIndex>3)
   const visible=()=>p.evaluate(a=>{const t=document.querySelector(`[data-block="${a.blockId}"]`).firstChild,r=document.createRange();r.setStart(t,a.charOffset);r.setEnd(t,a.charOffset+1);const b=r.getBoundingClientRect(),v=document.querySelector('#viewport').getBoundingClientRect();return b.bottom>v.top&&b.top<v.bottom},a)
   await center();await p.click('#layout');await p.getByText('宽松',{exact:true}).click();await p.click('#close');await settle();assert.ok(await visible(),'font')
   for(const [width,height] of [[844,390],[390,844],[844,390],[390,844]]){await p.setViewportSize({width,height});await settle();assert.ok(await visible(),'rotate')}
   await p.reload();await p.waitForSelector('#paper span');await settle();assert.ok(await visible(),'reload');assert.equal((await json(base+'progress')).revision,a.revision)
   await center();await p.click('#back');await p.waitForSelector('.book');await p.goBack();await p.waitForSelector('#paper span');await settle();assert.ok(await visible(),'history');assert.deepEqual(errors,[])
   console.log(engine,'OK 20+20, requests=3, chapter boundary, keyboard, selection, bookmark, dual, font, rotate x4, reload, history',a.blockId,a.charOffset)
  }catch(e){await p.screenshot({path:'docs/screenshots/'+engine+'-reading-failure.png'});console.error(engine,await folio(),hits,errors);throw e}finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)})
