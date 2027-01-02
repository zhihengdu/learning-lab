// Read-only observations of frozen published software. Never use these as
// assertions that the new release works, or infer a phone's state from them.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright-core'
import { ROOT, serveDir } from './helpers.mjs'
import { published, fixtures, importImages, fakeCamera, cameraImage } from './compat-helpers.mjs'
const records = []
const servers = []
try {
  for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
    const browser = await launcher.launch({ headless: true })
    try {
      for (const version of ['1.0.0', '1.2.0', '1.2.1']) {
        const service = await serveDir(path.join(published, 'scanner-' + version, 'pwa'))
        servers.push(service)
        const context = await browser.newContext()
        await context.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copied = text } } }) })
        const page = await context.newPage()
        const cases = fixtures().filter(f => /^[ABCDE]-/.test(f.name))
        for (const item of cases) {
          await page.goto(service.origin)
          await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
          await page.reload()
          await importImages(page, item)
          const output = await page.evaluate(() => ({ single: document.querySelector('#single-content').textContent, result: document.querySelector('#result-content').textContent, mode: window.__qms.state.mode, paused: window.__qms.state.paused, received: window.__qms.session.getProgress().received }))
          records.push({ engine, version, source: 'cached-PWA-images', case: item.name, equal: output.single === item.text || output.result === item.text, displayedProtocol: output.single.startsWith('QRT:'), mode: output.mode, received: output.received })
        }
        if (version === '1.2.1') {
          // Four valid isolated tasks already exist; the next multi-frame
          // transfer must fail explicitly, never show its wire text as success.
          await page.goto(service.origin)
          for (const item of fixtures().filter(f => f.files.length === 1 && !f.legacy).slice(0, 4)) {
            await importImages(page, item)
            if (await page.locator('#confirm-backdrop').isVisible()) await page.click('#btn-confirm-cancel')
          }
          const multi = fixtures().find(f => f.multi)
          await importImages(page, multi, [multi.files[0]])
          records.push({ engine, version, source: 'task-capacity-rejection', displayedProtocol: (await page.textContent('#single-content')).startsWith('QRT:'), copyEnabled: await page.locator('#btn-single-copy').isEnabled(), taskCount: await page.evaluate(() => window.__qms.session.tasks.size) })
          await page.goto(service.origin)
          await importImages(page, fixtures().find(f => f.single))
          const second = fixtures().find(f => f.name === 'C-uncompressed')
          await importImages(page, second); await page.click('#btn-confirm-cancel')
          await page.click('#btn-copy-all')
          const download = page.waitForEvent('download'); await page.click('#btn-save-txt')
          records.push({ engine, version, source: 'second-single-result-outputs', displayEqual: await page.textContent('#single-content') === second.text, copyAllEqual: await page.evaluate(() => window.__copied) === second.text, exportedBytesEqual: fs.readFileSync(await (await download).path()).equals(Buffer.from(second.text)) })
        }
        await context.close()
        for (const mode of ['single', 'continuous']) {
          const camera = await browser.newContext()
          await camera.addInitScript(fakeCamera)
          const cp = await camera.newPage()
          await cp.goto(service.origin)
          if (mode === 'continuous') await cp.click('#mode-continuous')
          await cp.click('#btn-stage-start')
          const item = fixtures().find(f => f.single)
          try {
            await cp.evaluate(data => window.__showCameraQR(data), cameraImage(item.files[0]))
            await cp.waitForFunction(() => !document.querySelector('#single-panel').hidden || !document.querySelector('#result-panel').hidden, undefined, { timeout: 20000 })
            const output = await cp.textContent(mode === 'single' ? '#single-content' : '#result-content')
            records.push({ engine, version, source: 'camera-' + mode, equal: output === item.text, displayedProtocol: output.startsWith('QRT:') })
          } catch (error) { records.push({ engine, version, source: 'camera-' + mode, unavailable: error.message }) }
          await camera.close()
        }
        console.log('Observed ' + engine + ' published ' + version)
      }
    } finally { await browser.close() }
  }
} finally {
  for (const { server } of servers) server.close()
  const report = { checkedAt: new Date().toISOString(), realPhone: false, records }
  fs.writeFileSync(path.join(ROOT, '../qrcode-web-shared/test-results/delivery-baseline.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
}
