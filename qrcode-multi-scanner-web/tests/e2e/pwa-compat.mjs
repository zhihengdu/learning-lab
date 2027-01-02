import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright-core'
import { ROOT, serveDir, chromePath, qrPngBuffer } from './helpers.mjs'
import { fixtures, importImages, fakeCamera, cameraImage } from './compat-helpers.mjs'
const service = await serveDir(path.join(ROOT, 'dist'))
const records = []
const check = (name, value) => { assert.ok(value, name); records.push({ name, ok: true }); console.log('PASS ' + name) }
try {
  for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
    const browser = await launcher.launch({ headless: true, ...(engine === 'chromium' ? { executablePath: chromePath() } : {}) })
    try {
      for (const file of [false, true]) {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
        await context.addInitScript(() => {
          Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copied = text } } })
          for (const key of ['CompressionStream', 'DecompressionStream', 'BarcodeDetector']) Object.defineProperty(globalThis, key, { configurable: true, value: undefined })
          window.matchMedia = new Proxy(window.matchMedia, { apply: (fn, self, args) => args[0] === '(display-mode: standalone)' ? { matches: true } : Reflect.apply(fn, self, args) })
        })
        const page = await context.newPage()
        const url = file ? pathToFileURL(path.join(ROOT, 'dist/single.html')).href : service.origin
        if (!file) {
          await page.goto(url)
          await page.waitForFunction(() => window.__qms?.state.updater?.info.offlineReady)
          await page.click('#btn-settings'); await page.click('#btn-check-update')
          await page.waitForFunction(() => /已联网核实/.test(document.querySelector('#update-status').textContent))
          check(engine + ' fresh install hides same-build apply button', await page.locator('#btn-apply-update').isHidden())
          await page.click('#btn-settings-close')
        }
        for (const item of fixtures()) {
          await page.goto(url)
          await importImages(page, item, [item.files[0]])
          if (item.files.length > 1) {
            check(engine + '/' + file + '/' + item.name + ' auto continuous keeps first frame', await page.evaluate(() => window.__qms.state.mode === 'continuous' && window.__qms.session.getProgress().received === 1))
            await importImages(page, item, [...item.files.slice(1).reverse(), item.files[0]])
          }
          const text = await page.textContent(item.files.length === 1 ? '#single-content' : '#result-content')
          check(engine + '/' + file + '/' + item.name + ' actual release PNG lossless', text === item.text)
          await page.click(item.files.length === 1 ? '#btn-single-copy' : '#btn-copy-all')
          check(engine + '/' + file + '/' + item.name + ' copy original', await page.evaluate(() => window.__copied) === item.text)
          if (item.name.startsWith('A-') || item.name.startsWith('B-') || item.name.startsWith('C-')) {
            const download = page.waitForEvent('download')
            await page.click('#btn-save-txt')
            check(engine + '/' + file + '/' + item.name + ' export bytes', fs.readFileSync(await (await download).path()).equals(Buffer.from(item.text)))
          }
          const diag = await page.evaluate(() => window.__qms.diagnostics())
          check(engine + '/' + file + '/' + item.name + ' diagnostics exclude payload', !JSON.stringify(diag).includes(item.text) && !('tasks' in diag))
        }
        await page.click('#btn-settings'); await page.click('#btn-protocol-test')
        check(engine + '/' + file + ' UI protocol self-test', await page.evaluate(() => window.__qms.state.selfTest.ok && window.__qms.state.selfTest.results.length === 8))
        await page.click('#btn-copy-diagnostics')
        check(engine + '/' + file + ' diagnostics version and build', await page.evaluate(() => { const d = JSON.parse(window.__copied); return d.appVersion === document.querySelector('#app-version').textContent && d.buildId === document.querySelector('#build-id').textContent }))
        await context.close()
      }
      // Worker constructor failure must preserve the same production protocol path.
      const fallback = await browser.newContext()
      await fallback.addInitScript(() => { window.Worker = class { constructor() { throw new Error('Worker restricted') } } })
      const page = await fallback.newPage(); await page.goto(service.origin)
      const single = fixtures().find(f => f.single)
      await importImages(page, single)
      check(engine + ' Worker fallback real compressed PNG', await page.textContent('#single-content') === single.text)
      await fallback.close()
      const isolated = await browser.newContext()
      await isolated.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } }) })
      const isolatedPage = await isolated.newPage(); await isolatedPage.goto(service.origin)
      await importImages(isolatedPage, fixtures().find(f => f.single))
      const originalTask = await isolatedPage.evaluate(() => window.__qms.session.activeTaskId)
      await importImages(isolatedPage, fixtures().find(f => f.name.startsWith('C-')))
      await isolatedPage.click('#btn-confirm-cancel')
      await isolatedPage.click('#btn-single-copy')
      check(engine + ' copying another session never marks original result saved', await isolatedPage.evaluate(id => { const s = window.__qms.state; return s.session.activeTaskId === id && !s.savedTasks.has(id + ':' + s.session.tasks.get(id).updates) }, originalTask))
      await isolated.close()
      const failures = await browser.newContext()
      const failedPage = await failures.newPage()
      const baseline = fixtures().find(f => f.single).frames[0].split('|')
      for (const [code, field, value] of [['E03', 5, '0'], ['E05', 8, 'AR'], ['E06', 8, 'AA'], ['E07', 7, '00000000']]) {
        await failedPage.goto(service.origin)
        const broken = [...baseline]; broken[field] = value
        await failedPage.setInputFiles('#image-input', { name: code + '.png', mimeType: 'image/png', buffer: await qrPngBuffer(broken.join('|'), 700) })
        await failedPage.waitForFunction(() => !document.querySelector('#image-input').disabled)
        check(engine + ' actual PNG failure stage ' + code, await failedPage.evaluate(expected => window.__qms.diagnostics().lastError?.code === expected, code))
        check(engine + ' failed recovery never copies wire payload ' + code, await failedPage.locator('#btn-single-copy').isDisabled() && !(await failedPage.textContent('#single-content')).startsWith('QRT:'))
      }
      await failures.close()
      if (engine === 'chromium') {
        for (const multi of [false, true]) {
          const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
          await context.addInitScript(fakeCamera)
          const page = await context.newPage(); await page.goto(service.origin); await page.click('#btn-stage-start')
          const item = fixtures().find(f => multi ? f.multi : f.single)
          for (let i = 0; i < item.files.length; i++) {
            await page.evaluate(data => window.__showCameraQR(data), cameraImage(item.files[i]))
            await page.waitForFunction(n => window.__qms.session.getProgress().received === n, i + 1, { timeout: 30000 })
            if (multi && i === 0) check('Chromium camera first frame kept and auto continuous', await page.evaluate(() => window.__qms.state.mode === 'continuous' && !window.__qms.state.paused))
          }
          check('Chromium camera compressed ' + (multi ? 'multi' : 'single'), await page.textContent(multi ? '#result-content' : '#single-content') === item.text)
          await context.close()
        }
      }
    } finally { await browser.close() }
  }
} catch (error) { records.push({ ok: false, error: error.message }); throw error }
finally { service.server.close(); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'test-results/pwa-compat.json'), JSON.stringify({ passed: records.filter(r => r.ok).length, failed: records.filter(r => !r.ok).length, records }, null, 2)) }
