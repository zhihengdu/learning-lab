const pw=require('playwright'),assert=require('node:assert/strict'),url=process.env.READER_URL||'http://127.0.0.1:18888/'
;(async()=>{
 const book=(await(await fetch(url+'api/v1/books')).json()).find(x=>x.title==='lake')
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch();try{
   const p=await browser.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6000)
   const errors=[];p.on('pageerror',e=>errors.push(e));const open=async()=>{await p.goto(url+'?book='+book.bookId);await p.waitForSelector('#paper span');await p.waitForTimeout(300);await p.mouse.click(190,400);await p.click('#toc');await p.click('[data-toc="0"]');await p.waitForTimeout(360);await p.mouse.click(190,400);await p.click('#listen')}
   await open();await p.waitForSelector('#panel select option',{state:'attached'});await p.locator('#panel select').first().selectOption({index:1})
   await p.locator('#panel input[type=range]').evaluate(n=>{n.value=2;n.dispatchEvent(new Event('input'))})
   await p.click('.play');await p.waitForFunction(()=>CSS.highlights.size&&speechSynthesis.speaking)
   for(let i=0;i<10;i++){await p.click('.play');assert.match(await p.innerText('.voice'),/暂停/);await p.click('.play')}
   console.log(engine,'pause/resume x10');await p.waitForFunction(()=>folio.innerText.startsWith('3 /'),null,{timeout:35000});await p.waitForFunction(()=>!speechSynthesis.speaking&&document.querySelector('.voice').innerText.includes('停止'),null,{timeout:12000})
   const pos=await(await fetch(url+'api/v1/books/'+book.bookId+'/progress')).json();assert.equal(pos.mode,'listen');console.log(engine,'3 chapters',pos.blockId,pos.anchorText)
   await p.addInitScript(()=>Object.defineProperty(window,'speechSynthesis',{value:undefined}));await open();assert.match(await p.innerText('.voice'),/没有本地朗读接口/);assert.deepEqual(errors,[]);console.log(engine,'no API fallback OK')
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)})
