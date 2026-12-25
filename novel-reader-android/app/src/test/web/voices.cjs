const assert=require('node:assert/strict'),pw=require('playwright'),url=process.env.READER_URL||'http://127.0.0.1:18888/'
;(async()=>{const b=(await(await fetch(url+'api/v1/books')).json()).find(b=>b.title==='lake');for(const engine of ['chromium','webkit']){
 const browser=await pw[engine].launch();try{const p=await browser.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(5000)
 p.on('pageerror',e=>console.log('error',e));await p.goto(url+'?book='+b.bookId);await p.waitForSelector('#paper span');await p.waitForTimeout(300);await p.mouse.click(190,420);await p.click('#toc');await p.click('[data-toc=\"0\"]');await p.waitForTimeout(420);await p.mouse.click(190,420);await p.click('#listen');console.log(engine,await p.locator('#panel select').first().evaluate(s=>Array.from(s.options).map(o=>o.text)))
 await p.context().setOffline(true);await p.click('.play');await p.waitForTimeout(1400);console.log('offline',await p.innerText('.voice'),await p.evaluate(()=>[CSS.highlights?.size,speechSynthesis.speaking]))
 assert.ok(await p.evaluate(()=>CSS.highlights?.size===1&&speechSynthesis.speaking));await p.click('.play');assert.match(await p.innerText('.voice'),/暂停/);await p.context().setOffline(false);await p.waitForTimeout(1800);console.log('after',await p.innerText('.voice'));await p.getByText('停止',{exact:true}).click()
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)})
