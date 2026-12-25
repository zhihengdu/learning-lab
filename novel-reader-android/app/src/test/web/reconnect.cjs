// 关闭一次页面加载期间的浏览器网络，恢复时仍请求真实 Android 书库。
const pw=require('playwright'),assert=require('node:assert/strict')
const url=process.env.READER_URL||'http://127.0.0.1:18888/'
;(async()=>{
 const book=(await(await fetch(url+'api/v1/books')).json()).find(b=>b.title==='river')
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch()
  try{
   const p=await browser.newPage();p.setDefaultTimeout(12000)
   const path=url+'api/v1/books/'+book.bookId+'/progress',get=async()=>await(await fetch(path)).json()
   const before=await get();let disrupted=false
   await p.route(path,async route=>{
    if(!disrupted){disrupted=true;await p.context().setOffline(true);return route.abort('internetdisconnected')}
    return route.continue()
   })
   await p.goto(url+'?book='+book.bookId+'&resume=1');await p.waitForSelector('#connection');assert.ok(disrupted)
   await p.context().setOffline(false);await p.waitForSelector('#paper span');await p.waitForTimeout(500)
   assert.equal(await p.getAttribute('#paper section','data-chapter'),before.chapterId)
   assert.equal((await get()).revision,before.revision)
   console.log(engine,'interrupted opening recovered without reload or writing progress',before.revision)
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)})
