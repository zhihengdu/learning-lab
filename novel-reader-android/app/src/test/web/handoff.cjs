// 从一台 Android 上已有的进度开始，双栏和小屏的视口均必须包含定位处。
const pw=require('playwright'),assert=require('node:assert/strict')
const url=process.env.READER_URL||'http://127.0.0.1:18888/'
;(async()=>{
 const book=(await(await fetch(url+'api/v1/books')).json()).find(b=>b.title==='river')
 const get=async()=>await(await fetch(url+'api/v1/books/'+book.bookId+'/progress')).json()
 const initial=await get(),b=await pw.chromium.launch(),w=await pw.webkit.launch()
 async function open(browser,width,height,anchor){
  const p=await browser.newPage({viewport:{width,height}});p.setDefaultTimeout(8500)
  if(width>960)await p.addInitScript(()=>localStorage['layout-v2']=JSON.stringify({double:true}))
  await p.goto(url+'?book='+book.bookId+'&resume=1');await p.waitForSelector('#paper span');await p.waitForTimeout(400)
  assert.equal(await p.getAttribute('#viewport','data-cols'),width>960?'2':'1')
  assert.ok(await p.evaluate(a=>{
   const t=document.querySelector(`[data-block="${a.blockId}"]`).firstChild,range=document.createRange();range.setStart(t,a.charOffset);range.setEnd(t,a.charOffset+1)
   const r=range.getBoundingClientRect(),v=document.querySelector('#viewport').getBoundingClientRect()
   return r.left>=v.left-1&&r.right<=v.right+1&&r.top>=v.top-1&&r.bottom<=v.bottom+1
  },anchor));assert.equal((await get()).revision,anchor.revision);return p
 }
 try{
  const desktop=await open(b,1366,768,initial);console.log('dual column visible',initial.blockId,initial.charOffset,initial.revision)
  await desktop.mouse.click(680,380);await desktop.click('#listen');await desktop.waitForSelector('#panel select option',{state:'attached'})
  await desktop.click('.play');await desktop.waitForFunction(()=>CSS.highlights.size&&speechSynthesis.speaking);await desktop.click('.play');await desktop.waitForTimeout(400)
  const a=await get();assert.equal(a.mode,'listen');assert.equal(a.blockId,initial.blockId);assert.ok(a.charOffset<=initial.charOffset);assert.ok(!/[。！？；]/.test(a.anchorText.slice(0,initial.charOffset-a.charOffset)));assert.ok(a.revision>initial.revision)
  const phone=await open(w,390,844,a);assert.equal(await phone.evaluate(()=>speechSynthesis.speaking),false)
  await phone.mouse.click(193,403);await phone.click('#listen');await phone.waitForFunction(()=>document.querySelector('.play').innerText==='继续')
  console.log('WebKit single column, paused, same sentence',a.blockId,a.charOffset,a.anchorText)
  await phone.click('.play');await phone.waitForFunction(()=>CSS.highlights.size&&speechSynthesis.speaking);await phone.click('.play');await phone.waitForTimeout(450)
  const resumed=await get();assert.equal(resumed.blockId,a.blockId);assert.equal(resumed.charOffset,a.charOffset);assert.ok(resumed.revision>a.revision)
  console.log('manual resume matched',resumed.revision)
 }finally{await b.close();await w.close()}
})().catch(e=>{console.error(e);process.exit(1)})
