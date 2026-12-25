const {chromium}=require('playwright'),assert=require('node:assert/strict')
const url=process.env.READER_URL||'http://127.0.0.1:18888/'
;(async()=>{
 const browser=await chromium.launch(),page=await browser.newPage();page.setDefaultTimeout(12000)
 try{
  await page.goto(url);await page.waitForSelector('#count:text("我的书架 ·")')
  const name='渡口'+Date.now(),text='序章\n风起。\n第1章 夜色\n江上灯影。\n第2章 回声\n月色。\n第3章\n天明。'+name
  await page.evaluate(({name,text})=>{const dataTransfer=new DataTransfer();for(const file of [new File([text],name+'.txt'),new File([text],'重复.txt'),new File(['broken'],'损坏.epub')])dataTransfer.items.add(file);window.dispatchEvent(new DragEvent('drop',{dataTransfer}))},{name,text})
  await page.waitForFunction(()=>document.querySelectorAll('#jobs a').length===2&&document.querySelector('#jobs').innerText.includes('重试'))
  const result=await page.innerText('#jobs');console.log(result);assert.match(result,/导入成功/);assert.match(result,/重复 ·/)
  const href=await page.locator('#jobs a').first().getAttribute('href');await page.waitForSelector(`#shelf a[href="${href}"]`);await page.locator('#jobs a').first().click();await page.waitForSelector('#paper span');console.log('直达',await page.innerText('#paper'))
 }finally{console.log(await page.innerText('#jobs'));await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
