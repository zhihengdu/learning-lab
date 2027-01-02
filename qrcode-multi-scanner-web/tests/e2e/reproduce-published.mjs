// Run before fixes to preserve observed failures of the published artifacts.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright-core'
import { ROOT, serveDir, chromePath } from './helpers.mjs'
import { published, fixtures, importImages, fakeCamera, cameraImage } from './compat-helpers.mjs'
const artifacts = await serveDir(path.join(published, 'scanner-1.2.0/pwa'))
const old = await serveDir(path.join(published, 'scanner-1.0.0/pwa'))
const local = await serveDir(path.join(ROOT, 'dist'))
const records = []
try {
  for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
    const browser = await launcher.launch({ headless: true, ...(engine === 'chromium' ? { executablePath: chromePath() } : {}) })
    try {
      for (const [target, url] of [
        ['Release HTML 1.2.0', pathToFileURL(path.join(published, 'scanner-1.2.0/qrcode-multi-scanner-web-1.2.0.html')).href],
        ['Release PWA 1.2.0', artifacts.origin], ['local baseline', local.origin],
        ['public Pages', 'https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/'],
        ['cached PWA 1.0.0', old.origin],
      ]) {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
        const page = await context.newPage()
        await page.goto(url)
        if (target === 'cached PWA 1.0.0') { await page.waitForFunction(() => !!navigator.serviceWorker.controller); await page.reload() }
        for (const item of fixtures()) {
          await page.click('#mode-continuous')
          // Fresh session without clearing the real SW or Cache Storage.
          await page.evaluate(() => { window.__qms.session.reset(); window.__qms.state.switchPrompted?.clear() })
          await importImages(page, item)
          const text = await page.textContent('#result-content')
          records.push({ engine, target, case: item.name, mode: 'continuous-images', ok: text === item.text, code: text === item.text ? null : 'E02', version: await page.evaluate(() => document.querySelector('#app-version')?.textContent || '1.0.0') })
        }
        await page.reload()
        const multi = fixtures().find(f => f.multi)
        await importImages(page, multi)
        records.push({ engine, target, case: multi.name, mode: 'single-images', code: await page.textContent('#single-content') === multi.text ? null : 'E08/E13', received: await page.textContent('#stat-received'), displayedProtocol: (await page.textContent('#single-content')).startsWith('QRT:') })
        if (engine === 'chromium' && target === 'Release PWA 1.2.0') {
          await context.addInitScript(fakeCamera); await page.reload(); await page.click('#btn-stage-start')
          await page.evaluate(data => window.__showCameraQR(data), cameraImage(multi.files[0]))
          await page.waitForSelector('#single-panel:not([hidden])')
          records.push({ engine, target, mode: 'single-camera', code: 'E13', firstFrameStored: await page.evaluate(() => window.__qms.session.tasks.size > 0), paused: await page.evaluate(() => window.__qms.state.paused), display: (await page.textContent('#single-content')).slice(0, 6) })
        }
        await context.close()
        console.log('Observed ' + engine + ' ' + target)
      }
    } finally { await browser.close() }
  }
} finally {
  for (const s of [artifacts, old, local]) s.server.close()
  fs.writeFileSync(path.join(ROOT, '../qrcode-web-shared/test-results/published-reproduction.json'), JSON.stringify({ checkedAt: new Date().toISOString(), records }, null, 2) + '\n')
}
