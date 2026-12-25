// 仅对 book.py 生成的测试书操作；用真实字形坐标核对分页边界。
const pw=require('playwright'),assert=require('node:assert/strict')
const url=process.env.READER_URL||'http://127.0.0.1:18888/'
;(async()=>{
 const book=(await (await fetch(url+'api/v1/books')).json()).find(b=>b.title==='river')
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch(),p=await browser.newPage({viewport:{width:390,height:844}})
  p.setDefaultTimeout(8000)
  const center=()=>p.mouse.click(195,400),settle=()=>p.waitForTimeout(350)
  try{
   await p.addInitScript(()=>localStorage['layout-v2']=JSON.stringify({slide:false,speed:8,interval:3}))
   await p.goto(url+'?book='+book.bookId);await p.waitForSelector('#paper span');await settle()
   for(let chapter=0;chapter<3;chapter++){
    await center();await p.click('#toc');await p.click(`[data-toc="${chapter}"]`);await settle()
    const stats=await p.evaluate(chapter=>{
     const box=document.querySelector('#viewport'),v=box.getBoundingClientRect(),range=document.createRange()
     if(+paper.firstChild.dataset.ordinal!==chapter)throw Error('wrong chapter')
     const pages=+folio.innerText.match(/(\d+) 屏/)[1],counts=Array(pages).fill(0),stride=v.width+48
     for(const n of paper.querySelectorAll('span')){
      const t=n.firstChild
      for(let j=0;j<t.length;j++){
       range.setStart(t,j);range.setEnd(t,j+1)
       const r=range.getBoundingClientRect(),i=Math.floor((r.left+r.right-2*v.left)/2/stride)
       if(i<0||i>=pages||r.top<v.top-1||r.bottom>v.bottom+1||r.left-i*stride<v.left-1||r.right-i*stride>v.right+1)throw Error(`${t.data[j]} outside ${i+1}/${pages}: ${JSON.stringify(r)} vs ${JSON.stringify(v)}`)
       counts[i]++
      }
     }
     const check=i=>{
      const x=paper.getBoundingClientRect().left
      if(!counts[i]||Math.abs(x-v.left+stride*i)>1)throw Error(`blank or displaced ${i+1}/${pages} at ${x}`)
     }
     check(0);for(let i=1;i<pages;i++){turn(1);check(i)}
     for(let i=pages-2;i>=0;i--){turn(-1);check(i)}
     return {pages,units:counts.reduce((a,b)=>a+b),last:counts.at(-1)}
    },chapter)
    console.log(engine,chapter+1,stats)
   }
   await center();await p.click('#layout');await p.getByText('开始定时翻屏').click();await p.waitForFunction(()=>/·\s*2 \//.test(folio.innerText));await center()
   await center();await p.click('#layout');await p.locator('#panel select').first().selectOption('scroll');await settle();await p.getByText('开始自动滚动').click()
   const y=()=>p.locator('#viewport').evaluate(n=>n.scrollTop),start=await y();await p.waitForTimeout(1100);assert.ok(await y()>start+3);await center();const stopped=await y();await settle();assert.equal(await y(),stopped)
   console.log(engine,'3s timer, 8px/s scroll, tap to pause OK')
  }catch(e){await p.screenshot({path:'docs/screenshots/'+engine+'-pages-failure.png'});throw e}finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)})
