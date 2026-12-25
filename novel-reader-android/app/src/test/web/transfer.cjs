const pw=require('playwright'),assert=require('node:assert/strict'),url=process.env.READER_URL||'http://127.0.0.1:18888/'
;(async()=>{
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch(),p=await browser.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(22000)
  try{
   await p.goto(url);await p.waitForSelector('.book');await p.setInputFiles('#files',process.argv[2]);await p.waitForSelector('#jobs a')
   await p.route('**/resources/*.png',async route=>{await new Promise(r=>setTimeout(r,500));await route.continue()})
   await p.click('#jobs a');await p.waitForSelector('#paper img');const before=await p.locator('#paper img').boundingBox();await p.waitForFunction(()=>paper.querySelector('img').naturalWidth===640);const after=await p.locator('#paper img').boundingBox();assert.ok(Math.abs(before.height-after.height)<2);assert.ok(Math.abs(after.width/after.height-640/360)<.02)
   assert.match(await p.innerText('#paper'),/风又起了/);console.log(engine,'EPUB loaded',before,after);await p.screenshot({path:`docs/screenshots/${engine}-epub.png`})
   if(engine==='chromium'){
    p.on('response',async r=>{if(r.url().includes('/imports'))console.log(r.status(),r.url(),await r.text().catch(()=>''))})
    await p.goto(url);await p.waitForSelector('.book');const name='撤销测试'+Date.now()
    await p.evaluate(name=>{
     const jobs=document.querySelector('#jobs'),observer=new MutationObserver(()=>{
      if(!jobs.innerText.includes('解析中'))return
      observer.disconnect();jobs.querySelector('button').click()
     });observer.observe(jobs,{subtree:true,childList:true});const dataTransfer=new DataTransfer();dataTransfer.items.add(new File([('山'.repeat(1024)+'\n').repeat(10240),name],name+'.txt'));window.dispatchEvent(new DragEvent('drop',{dataTransfer}))},name)
    await p.waitForSelector('#jobs :text("已取消")');await p.reload();await p.waitForSelector('.book');assert.equal(await p.getByText(name,{exact:true}).count(),0)
    await p.evaluate(name=>{const dt=new DataTransfer();dt.items.add(new File(['短文。'+name],name+'.txt'));document.querySelector('#files').files=dt.files},name)
    await p.context().setOffline(true);await p.dispatchEvent('#files','change');await p.waitForSelector('#jobs :text("重试")');await p.context().setOffline(false);await p.getByText('重试',{exact:true}).click();await p.waitForSelector('#jobs a');await p.waitForSelector('#shelf :text("'+name+'")');console.log('cancel during 30 MiB parsing; retry after offline OK')
   }
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)})
