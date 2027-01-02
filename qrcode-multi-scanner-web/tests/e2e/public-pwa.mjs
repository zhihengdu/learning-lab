// Run only after successful deployment. All QR images come from frozen Release 1.1.0.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { chromium, webkit } from 'playwright-core'
import { ROOT, chromePath } from './helpers.mjs'
import { fixtures, importImages } from './compat-helpers.mjs'
const url = process.env.QR_PUBLIC_URL || 'https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/'
const records = [], metadata = []
const expectedVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'))).version
const check = (name, value) => { assert.ok(value, name); records.push({ name, ok: true }); console.log('PASS ' + name) }
try {
  for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
    const browser = await launcher.launch({ headless: true, ...(engine === 'chromium' ? { executablePath: chromePath() } : {}) })
    try {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
      await context.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copied = text } } }) })
      const page = await context.newPage(), errors = []
      page.on('response', response => {
        if (response.url().startsWith(url) && response.status() >= 400) errors.push(response.status() + ' ' + response.url())
      })
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(url)
      await page.waitForFunction(() => window.__qms?.state.updater?.info.offlineReady, undefined, { timeout: 90000 })
      const details = await page.evaluate(async () => {
        const response = await fetch('./version.json?check=' + Date.now(), { cache: 'no-store' })
        const version = await response.json()
        const registration = await navigator.serviceWorker.getRegistration()
        return { version, cacheControl: response.headers.get('cache-control'), etag: response.headers.get('etag'), scope: registration.scope, sw: registration.active.scriptURL, manifest: await (await fetch('./manifest.webmanifest')).json(), runtime: window.__qms.build }
      })
      metadata.push({ engine, ...details })
      check(engine + ' public version/JS/Build ID actual match', details.version.buildId === details.runtime.buildId && details.version.appVersion === expectedVersion)
      if (process.env.QR_EXPECT_COMMIT) check(engine + ' public commit matches deployed target', details.version.commit === process.env.QR_EXPECT_COMMIT)
      check(engine + ' public SW/manifest existing installation scope', details.scope === url && details.sw === url + 'sw.js' && details.manifest.start_url === './' && details.manifest.scope === './' && !details.manifest.id)
      const samples = await context.newPage()
      const response = await samples.goto(url + 'diagnostics/')
      check(engine + ' diagnostics images and original text', response.ok() && await samples.evaluate(async () => {
        const images = [...document.images], texts = [...document.querySelectorAll('a[href$=".txt"]')]
        return images.length === 8 && images.every(img => img.naturalWidth > 0) && texts.length === 3 &&
          (await Promise.all(texts.map(async a => (await (await fetch(a.href)).text()).length > 0))).every(Boolean)
      }))
      await samples.close()
      await page.click('#btn-settings'); await page.click('#btn-check-update')
      await page.waitForFunction(() => document.querySelector('#update-status').textContent.includes('已联网核实'))
      check(engine + ' real network latest-build result', true)
      await page.click('#btn-protocol-test')
      check(engine + ' public self-test 8 checks', await page.evaluate(() => window.__qms.state.selfTest.ok))
      await page.click('#btn-settings-close')
      for (const item of fixtures().filter(f => ['A-', 'B-', 'C-', 'D-', 'E-'].some(prefix => f.name.startsWith(prefix)))) {
        await page.reload()
        await importImages(page, item)
        check(engine + ' public actual PNG ' + item.name, await page.textContent(item.files.length === 1 ? '#single-content' : '#result-content') === item.text)
        await page.click(item.files.length === 1 ? '#btn-single-copy' : '#btn-copy-all')
        check(engine + ' public original copy ' + item.name, await page.evaluate(() => window.__copied) === item.text)
        const download = page.waitForEvent('download'); await page.click('#btn-save-txt')
        check(engine + ' public original export ' + item.name, fs.readFileSync(await (await download).path()).equals(Buffer.from(item.text)))
      }
      if (engine === 'chromium') {
        // Browser-wide context offline blocks SW network as well as page fetches.
        await context.setOffline(true)
        await page.reload()
        await page.waitForFunction(() => window.__qms?.state.updater?.info.offlineReady)
        const multi = fixtures().find(f => f.multi)
        await importImages(page, multi)
        check(engine + ' public offline restart and compressed PNG', await page.textContent('#result-content') === multi.text)
      }
      // WebKit offline is validated by stopping the real local origin in
      // pwa-upgrade.mjs, avoiding its automation FileReader/offline-flag defect.
      assert.deepEqual(errors, [])
      check(engine + ' public no script or HTTP errors', errors.length === 0)
      await context.close()
    } finally { await browser.close() }
  }
} catch (error) { records.push({ ok: false, error: error.stack }); throw error }
finally { fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'test-results/public-pwa.json'), JSON.stringify({ checkedAt: new Date().toISOString(), url, metadata, passed: records.filter(r => r.ok).length, failed: records.filter(r => !r.ok).length, records }, null, 2)) }
