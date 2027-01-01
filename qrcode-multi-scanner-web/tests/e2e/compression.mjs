// Real generator UI -> PNG -> bundled ZXing WASM -> receiver UI.
// No camera/physical iOS claims; both engines use desktop automation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright-core'
import { ROOT, serveDir, chromePath, qrPngBuffer } from './helpers.mjs'

const engines=process.env.QR_TEST_ENGINE ? [process.env.QR_TEST_ENGINE] : ['chromium','webkit']
const generator=path.resolve(ROOT,'../qrcode-transfer-web')
const genServer=await serveDir(path.join(generator,'dist'))
const recvServer=await serveDir(path.join(ROOT,'dist'))
let seed=123456789
const random=Array.from({length:5000},()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return String.fromCharCode(33+(seed>>>0)%94)}).join('')
let passed=0, failed=0
const auxiliaryServers=[]
const results=[]
function check(name,fn) { fn(); passed++; results.push({name,ok:true}); console.log('PASS '+name) }
async function importPNGs(page, pngs) {
  const before=await page.locator('#image-results .image-row').count()
  await page.setInputFiles('#image-input',pngs.map((buffer,i)=>({name:'frame-'+i+'.png',mimeType:'image/png',buffer})))
  await page.waitForFunction(n=>{
    const rows=[...document.querySelectorAll('#image-results .image-row .image-result')]
    return rows.length===n && rows.every(row=>/已识别|未识别|失败/.test(row.textContent)) && !document.querySelector('#image-input').disabled
  },before+pngs.length,{timeout:120000})
  const rows=await page.locator('#image-results .image-result').allTextContents()
  assert.ok(rows.every(row=>row.includes('已识别')),rows.filter(row=>!row.includes('已识别')).join(';'))
}
async function generate(page,text,opts={}) {
  if(opts.legacy) await page.check('#legacy-mode')
  if(opts.smart===false) await page.uncheck('#smart-compression')
  if(opts.mode) await page.selectOption('#capacity-mode',opts.mode)
  if(opts.paste) {
    await page.fill('#text-input','')
    await page.evaluate(text=>{
      const event=new Event('paste',{bubbles:true,cancelable:true})
      Object.defineProperty(event,'clipboardData',{value:{getData:()=>text}})
      document.querySelector('#text-input').dispatchEvent(event)
    },text)
  } else await page.fill('#text-input',text)
  await page.click('#btn-generate')
  await page.waitForSelector('#qr-display:not([hidden])',{timeout:120000})
  const total=Number(await page.textContent('#chunk-total'))
  const pngs=[]
  for(let i=0;i<total;i++) {
    await page.waitForFunction(n=>Number(document.querySelector('#qr-index').textContent)===n,i+1)
    await page.locator('#qr-image').evaluate(img=>img.decode())
    pngs.push(Buffer.from((await page.getAttribute('#qr-image','src')).split(',')[1],'base64'))
    if(i+1<total) await page.click('#btn-next')
  }
  return {pngs,total,stats:await page.textContent('#transfer-stats')}
}
try {
  for(const engine of engines) {
    const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'&&chromePath()?{executablePath:chromePath()}: {})})
    try {
      for(const mode of ['balanced','stable','high']) {
        const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1})
        const errors=[],external=[]
        ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
        ctx.on('request',req=>{if(![genServer.origin,recvServer.origin,'data:','blob:','file:'].some(prefix=>req.url().startsWith(prefix))) external.push(req.url())})
        await ctx.addInitScript(()=>{ for(const key of ['CompressionStream','DecompressionStream','BarcodeDetector']) Object.defineProperty(globalThis,key,{value:undefined,configurable:true}) })
        const gen=await ctx.newPage(),recv=await ctx.newPage()
        await gen.goto(genServer.origin)
        const smartEnabled=await gen.locator('#smart-compression').isChecked()
        check(engine+'/'+mode+' 首次智能压缩开启',()=>assert.equal(smartEnabled,true))
        const source='  简体中文與繁體😀\t\n'.repeat(120)+random.slice(0,2200)+'\n END  '
        const output=await generate(gen,source,{mode})
        check(engine+'/'+mode+' 实际压缩及统计',()=>assert.match(output.stats,/raw DEFLATE/))
        await recv.goto(recvServer.origin)
        await recv.click('#mode-continuous')
        if(output.total>1) {
          await importPNGs(recv,output.pngs.slice(1).reverse())
          const missing=[await recv.locator('#result-panel').isHidden(),await recv.textContent('#stat-missing')]
          check(engine+'/'+mode+' 缺片不提前完成',()=>assert.deepEqual(missing,[true,'1']))
        }
        await importPNGs(recv,[output.pngs[0],output.pngs[0]])
        await recv.waitForSelector('#result-content[data-ok="1"]')
        const restored=await recv.textContent('#result-content')
        check(engine+'/'+mode+' 真实PNG乱序/去重/无损',()=>assert.equal(restored,source))
        const received=Number(await recv.textContent('#stat-received'))
        check(engine+'/'+mode+' 接收数量准确',()=>assert.equal(received,output.total))
        assert.match(await recv.textContent('#result-meta'),/CRC32/)
        check(engine+'/'+mode+' 无外部请求/页面异常',()=>assert.deepEqual([errors,external],[[],[]]))
        await ctx.close()
      }
      for(const item of [
        {name:'未压缩单文件',text:'  首尾 😀 繁體\t\n'+random.slice(0,2100)+'  ',smart:false,file:true},
        {name:'无收益回退',text:'x'},
        {name:'HTML作为原文',text:'<img src=x onerror=window.__qrInjected=1><script>window.__qrInjected=1</script>'},
        {name:'空文本',text:''},
        {name:'接收端Worker降级',text:'接收端本地降级😀',workerBlocked:true},
        {name:'CRLF模拟粘贴保真',text:' \r\n中文\t😀\r\n繁體  ',paste:true},
        {name:'旧版模式',text:random.slice(0,2800),legacy:true,mode:'high'},
      ]) {
        const ctx=await browser.newContext({viewport:{width:1280,height:900}})
        if(item.workerBlocked) await ctx.addInitScript(()=>{window.Worker=class{constructor(){throw new Error('blocked')}}})
        if(item.file) await ctx.route(/^https?:/,route=>route.abort())
        const gen=await ctx.newPage(),recv=await ctx.newPage()
        await gen.goto(item.file?pathToFileURL(path.join(generator,'大容量二维码文本传输工具.html')).href:genServer.origin)
        const output=await generate(gen,item.text,item)
        await recv.goto(item.file?pathToFileURL(path.join(ROOT,'二维码接收工具-单文件版.html')).href:recvServer.origin)
        // HTTP(S) is blocked for single-file tests. WebKit 18's protocol offline
        // flag also blocks FileReader(new File(...)), so it does not model local
        // file access correctly. PWA tests below still use the real offline flag.
        await recv.click('#mode-continuous')
        await importPNGs(recv,item.legacy?output.pngs:output.pngs.slice().reverse())
        assert.equal(await recv.textContent('#result-content'),item.text)
        if(item.legacy) {
          await importPNGs(recv,[output.pngs[0]])
          assert.equal(Number(await recv.textContent('#stat-received')),output.total)
        }
        assert.equal(await recv.evaluate(()=>window.__qrInjected),undefined)
        check(engine+'/'+item.name+' 实际图像跨端还原',()=>assert.ok(output.total>=1))
        if(!item.legacy) assert.match(await recv.textContent('#result-meta'),/CRC32/)
        await ctx.close()
      }
      const largeCtx=await browser.newContext(),largeGen=await largeCtx.newPage(),largeRecv=await largeCtx.newPage()
      await largeGen.goto(genServer.origin)
      const largeText='A'.repeat(1024*1024)
      const largeOutput=await generate(largeGen,largeText)
      await largeRecv.goto(recvServer.origin);await largeRecv.click('#mode-continuous')
      await importPNGs(largeRecv,largeOutput.pngs.slice().reverse())
      await largeGen.click('[data-speed="500"]');await largeGen.click('#btn-play')
      await largeGen.waitForFunction(()=>document.querySelector('#qr-index').textContent==='1')
      await largeGen.click('#btn-play')
      const loopIndex=await largeGen.textContent('#qr-index')
      check(engine+' 播放末帧自动回到第一帧',()=>assert.equal(loopIndex,'1'))
      const largeRestored=await largeRecv.textContent('#result-content')
      check(engine+' 1MiB真实生成/PNG接收/无损恢复',()=>assert.equal(largeRestored,largeText))
      await largeCtx.close()
      const raceCtx=await browser.newContext(),raceGen=await raceCtx.newPage(),raceRecv=await raceCtx.newPage()
      await raceGen.goto(genServer.origin)
      await raceGen.fill('#text-input','B'.repeat(1024*1024));await raceGen.click('#btn-generate')
      const latest='更新后的任务😀'
      const latestOutput=await generate(raceGen,latest)
      await raceRecv.goto(recvServer.origin);await raceRecv.click('#mode-continuous')
      await importPNGs(raceRecv,latestOutput.pngs)
      await raceGen.waitForTimeout(100)
      const latestRestored=await raceRecv.textContent('#result-content')
      check(engine+' 快速修改取消旧任务',()=>assert.equal(latestRestored,latest))
      await raceCtx.close()
      // Default Worker failure fallback, stale task cancellation, and settings reset.
      const ctx=await browser.newContext(),page=await ctx.newPage()
      await page.addInitScript(()=>{window.Worker=class{constructor(){throw new Error('blocked')}}})
      await page.goto(genServer.origin)
      const fallback=await generate(page,'Worker 降级😀'.repeat(400))
      check(engine+' Worker不可用时可离线生成',()=>assert.match(fallback.stats,/raw DEFLATE/))
      await page.uncheck('#smart-compression'); await page.reload()
      assert.equal(await page.locator('#smart-compression').isChecked(),false)
      await page.evaluate(()=>localStorage.clear()); await page.reload()
      assert.equal(await page.locator('#smart-compression').isChecked(),true)
      const reset=await page.locator('#smart-compression').isChecked()
      check(engine+' 设置记忆与清除后恢复默认开启',()=>assert.equal(reset,true))
      await ctx.close()
      const offlineServer=await serveDir(path.join(ROOT,'dist'))
      auxiliaryServers.push(offlineServer.server)
      const offlineCtx=await browser.newContext(),offlineGen=await offlineCtx.newPage(),offlineRecv=await offlineCtx.newPage()
      await offlineGen.goto(genServer.origin)
      const offlineText='离线 PWA 压缩😀\r\n'.repeat(1000)
      const offlineOutput=await generate(offlineGen,offlineText,{paste:true})
      await offlineRecv.goto(offlineServer.origin)
      await offlineRecv.waitForFunction(()=>document.querySelector('#offline-status').textContent.includes('已就绪'))
      await offlineGen.close()
      // Actual network loss: stop the origin before reload. WebKit 18's protocol
      // offline flag also breaks local FileReader/Cache APIs (verified separately).
      // Chromium's existing offline.mjs additionally tests setOffline(true).
      await new Promise(resolve=>offlineServer.server.close(resolve))
      await offlineRecv.reload()
      await offlineRecv.click('#mode-continuous')
      await importPNGs(offlineRecv,offlineOutput.pngs.slice().reverse())
      const offlineRestored=await offlineRecv.textContent('#result-content')
      check(engine+' PWA断网重启并识别压缩PNG',()=>assert.equal(offlineRestored,offlineText))
      await offlineCtx.close()
      // Persist only incomplete validated protocol fragments, then clear on completion.
      const storageCtx=await browser.newContext(),gen=await storageCtx.newPage(),recv=await storageCtx.newPage()
      await gen.goto(genServer.origin)
      const source=random.slice(0,3200)
      const output=await generate(gen,source,{smart:false})
      await recv.goto(recvServer.origin); await recv.click('#mode-continuous')
      await recv.click('#btn-settings'); await recv.check('#setting-resume'); await recv.click('#btn-settings-close')
      await importPNGs(recv,[output.pngs[0]]); await recv.waitForTimeout(450); await recv.reload()
      await recv.waitForFunction(()=>document.querySelector('#stat-received').textContent==='1')
      await importPNGs(recv,output.pngs.slice(1)); assert.equal(await recv.textContent('#result-content'),source)
      await recv.waitForTimeout(450); await recv.reload()
      const remaining=await recv.textContent('#stat-received')
      check(engine+' 自愿恢复进度/完成后清缓存',()=>assert.equal(remaining,'0'))
      await storageCtx.close()
    } finally { await browser.close() }
  }
} catch(error) { failed++; results.push({ok:false,error:error.message}); throw error
} finally {
  genServer.server.close();recvServer.server.close()
  for(const server of auxiliaryServers) if(server.listening) server.close()
  fs.mkdirSync(path.join(ROOT,'test-results'),{recursive:true})
  fs.writeFileSync(path.join(ROOT,'test-results/compression-'+(process.env.QR_TEST_ENGINE||'all')+'.json'),JSON.stringify({passed,failed,skipped:0,results},null,2))
}
console.log(passed+' 通过，0 失败，0 跳过')
