const pw=require('playwright'),assert=require('node:assert/strict'),url=process.env.READER_URL||'http://127.0.0.1:18888/'
const widths=[[360,800],[390,844],[430,932],[768,1024],[1366,768],[1920,1080],[3440,1440]]
;(async()=>{const b=(await(await fetch(url+'api/v1/books')).json()).find(b=>b.title==='river');for(const engine of ['chromium','webkit']){
 const browser=await pw[engine].launch();try{const errors=[]
 for(const [width,height] of widths){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<960});page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5500)
  let requests=0;page.on('request',r=>{if(!r.url().startsWith(url))errors.push(r.url());if(r.url().includes('/chapters/'))requests++})
  const start=Date.now();await page.goto(url+'?book='+b.bookId+'&resume=1');await page.waitForSelector('#paper span');await page.waitForFunction(()=>folio.innerText.includes('屏'));const ms=Date.now()-start
  await page.waitForTimeout(210)
  const shot=id=>page.screenshot({path:`docs/screenshots/${engine}-${width}-${id}.png`})
  if(width===390||width===3440)await shot('reader')
  const info=await page.evaluate(()=>[document.querySelector('#viewport').offsetWidth,folio.innerText,document.body.scrollWidth,document.getElementById('viewport').clientHeight]);assert.ok(info[2]<=width&&info[3]>height*.65&&info[0]<=756)
  for(const id of ['toc','layout','listen']){
   if(width<960)await page.touchscreen.tap(width/2,height/2);else await page.mouse.click(width/2,height/2)
   await page.click('#'+id);await page.waitForSelector('#panel button');await page.waitForTimeout(100)
   const sel={toc:'[data-toc].selected',listen:'.play',layout:'#panel input[type=range]'}[id];await page.waitForSelector(sel)
   assert.ok(await page.evaluate(()=>panel.scrollWidth<=panel.clientWidth+1),`${engine} ${width} ${id} overflow`)
   if((width===390||width===1366)&&engine==='chromium')await shot(id)
   await page.click('#close');await page.waitForTimeout(145)
  }
  console.log(engine,browser.version(),width,height,ms+'ms',requests,info,await page.evaluate(()=>document.querySelector('.voice')?.textContent));await page.close()
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)})
