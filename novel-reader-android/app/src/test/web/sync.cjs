const {chromium}=require('playwright'),assert=require('node:assert/strict')
const url=process.env.READER_URL||'http://127.0.0.1:18888/'
;(async()=>{
 const b=await chromium.launch(),base=url+'api/v1/books/',book=(await(await fetch(base.slice(0,-1))).json()).find(x=>x.title==='river'),path=base+book.bookId+'/progress',get=async()=>await(await fetch(path)).json()
 try{
  const [a,z]=await Promise.all([390,1366].map(async width=>{
   const p=await b.newPage({viewport:{width,height:844}});p.setDefaultTimeout(9500);p.on('pageerror',console.error)
   await p.goto(url+'?book='+book.bookId);await p.waitForSelector('#paper span');await p.waitForTimeout(300);return p
  }))
  const old=await get();await a.setViewportSize({width:430,height:932});await a.waitForTimeout(250);assert.equal((await get()).revision,old.revision)
  await z.context().setOffline(true);await z.keyboard.press('ArrowRight');await z.waitForSelector('#connection');const local=await z.innerText('#folio')
  await a.evaluate(()=>{for(let i=0;i<9;i++)turn(1)});await a.waitForTimeout(1000);const next=await get();assert.ok(next.revision>old.revision);assert.equal(await a.isVisible('#remote'),false)
  await z.waitForTimeout(30000);await z.context().setOffline(false);await z.waitForSelector('#connection',{state:'hidden',timeout:20000});await z.waitForSelector('#remote');assert.equal(await z.innerText('#folio'),local);assert.equal((await get()).revision,next.revision)
  await z.getByText('接着另一设备读').click();await z.waitForSelector('#remote',{state:'hidden'});await z.waitForTimeout(250);assert.equal((await get()).revision,next.revision)
  await z.keyboard.press('ArrowLeft');await z.waitForTimeout(550);assert.ok((await get()).revision>next.revision)
  console.log('OK resize, burst, 30s offline, conflict, remote, backwards',old.revision,next.revision,(await get()).revision)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
