// Independent acceptance tests: exported generator PNGs -> real file/video
// entry -> production Worker/WASM -> visible result, clipboard, TXT and share.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { chromium, webkit } from 'playwright-core'
import { ROOT, serveDir, qrPngBuffer } from './helpers.mjs'
import { fixtures, importImages, fakeCamera, cameraImage } from './compat-helpers.mjs'
const records = []
const service = await serveDir(path.join(ROOT, 'dist'))
const items = fixtures()
const single = items.find(f => f.single), multi = items.find(f => f.name.startsWith('B-'))
function check(id, engine, name, value) {
  assert.ok(value, id + ' ' + engine + ' ' + name)
  records.push({ id, engine, name, ok: true }); console.log('PASS ' + id + ' ' + engine + ' ' + name)
}
async function setup(context) {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copied = text } } })
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
    Object.defineProperty(navigator, 'share', { configurable: true, value: async data => {
      if (window.__cancelShare) throw new DOMException('cancelled', 'AbortError')
      window.__shared = { title: data.title, files: await Promise.all(data.files.map(async file => ({ type: file.type, bytes: [...new Uint8Array(await file.arrayBuffer())] }))) }
    } })
  })
}
async function equalResult(page, item, engine, id) {
  const text = await page.textContent(item.files.length === 1 ? '#single-content' : '#result-content')
  check(id, engine, item.name + ' final text', text === item.text)
  check(id, engine, item.name + ' UTF-8 bytes', Buffer.from(text).equals(Buffer.from(item.text)))
  check(id, engine, item.name + ' no HTML execution', await page.evaluate(() => window.__qrInjected === undefined))
}
async function outputs(page, item, engine) {
  await page.click(item.files.length === 1 ? '#btn-single-copy' : '#btn-copy-all')
  check('A18', engine, item.name + ' clipboard actual value', await page.evaluate(() => window.__copied) === item.text)
  await page.click('#btn-copy-all')
  check('A18', engine, item.name + ' one-click clipboard actual value', await page.evaluate(() => window.__copied) === item.text)
  const download = page.waitForEvent('download')
  await page.click('#btn-save-txt')
  check('A19', engine, item.name + ' TXT bytes', fs.readFileSync(await (await download).path()).equals(Buffer.from(item.text)))
  await page.click('#btn-share-file')
  await page.waitForFunction(() => !!window.__shared)
  const shared = await page.evaluate(() => window.__shared)
  check('A20', engine, item.name + ' actual share file bytes', shared.files.length === 1 && Buffer.from(shared.files[0].bytes).equals(Buffer.from(item.text)))
}
try {
  for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
    const browser = await launcher.launch({ headless: true })
    try {
      check('A01', engine, 'published generator selected raw DEFLATE', single.frames.every(f => f.split('|')[2] === 'd') && multi.frames.every(f => f.split('|')[2] === 'd'))
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
      await setup(context)
      const page = await context.newPage()
      for (const item of items) {
        await page.goto(service.origin)
        const id = item.name.startsWith('A-') ? 'A08' : item.name.startsWith('B-') ? 'A09' : item.name.startsWith('C') ? 'A10' : item.legacy ? 'A11' : item.gzip ? 'A12' : 'A21'
        const order = item.legacy ? item.files : [...item.files].reverse()
        await importImages(page, item, order)
        await equalResult(page, item, engine, id)
        if (/^[ABC]-/.test(item.name)) await outputs(page, item, engine)
        const diag = await page.evaluate(() => window.__qms.diagnostics())
        check(id, engine, item.name + ' completed diagnostic', diag.receive.resultFromCompletedTask && diag.receive.source === 'image')
        check(id, engine, item.name + ' diagnostic excludes text/payload', !JSON.stringify(diag).includes(item.text) && !JSON.stringify(diag).includes(item.frames[0]))
      }
      // The second single result is not necessarily the session's active task.
      // Every output must follow the displayed result, never an earlier task.
      await page.goto(service.origin)
      await importImages(page, single)
      const second = items.find(f => f.name === 'C-uncompressed')
      await importImages(page, second)
      await page.click('#btn-confirm-cancel')
      await equalResult(page, second, engine, 'A18')
      await outputs(page, second, engine)
      await page.goto(service.origin)
      await importImages(page, items.find(f => f.name === 'D-plain'))
      const plainSecond = items.find(f => f.name === 'D2-plain')
      await importImages(page, plainSecond)
      await equalResult(page, plainSecond, engine, 'A11')
      await outputs(page, plainSecond, engine)
      // Reproduce the published 1.2.1 capacity bug exclusively via image UI.
      await page.goto(service.origin)
      for (const item of items.filter(f => f.files.length === 1 && !f.legacy).slice(0, 4)) {
        await importImages(page, item)
        if (await page.locator('#confirm-backdrop').isVisible()) await page.click('#btn-confirm-cancel')
      }
      await importImages(page, multi, [multi.files[0]])
      check('A07', engine, 'rejected multi frame never displayed as wire success', !(await page.textContent('#single-content')).startsWith('QRT:') && await page.locator('#btn-single-copy').isDisabled() && await page.locator('#btn-save-txt').isDisabled())
      check('A07', engine, 'rejection diagnostic', await page.evaluate(() => window.__qms.diagnostics().receive.state === 'PROTOCOL_ERROR' && !window.__qms.diagnostics().receive.resultFromCompletedTask))
      await page.goto(service.origin)
      await importImages(page, multi, [multi.files.at(-1), multi.files.at(-1)])
      check('A07', engine, 'missing frames withhold all outputs', await page.locator('#result-panel').isHidden() && await page.textContent('#result-content') === '')
      check('A06', engine, 'duplicate first frame deduplicated', await page.evaluate(() => window.__qms.session.getProgress().received === 1))
      await importImages(page, multi, [...multi.files.slice(0, -1)].reverse())
      await equalResult(page, multi, engine, 'A05')
      const base = single.frames[0].split('|')
      for (const [id, field, value] of [['A13', 7, '00000000'], ['A14', 6, (parseInt(base[6], 36) + 1).toString(36)], ['A15', 8, 'AR'], ['A16', 8, 'AA'], ['A17', 0, 'QRT:2']]) {
        await page.goto(service.origin)
        const broken = [...base]; broken[field] = value
        await page.setInputFiles('#image-input', { name: id + '.png', mimeType: 'image/png', buffer: await qrPngBuffer(broken.join('|'), 700) })
        await page.waitForFunction(() => !document.querySelector('#image-input').disabled)
        check(id, engine, 'invalid protocol cannot be copied/exported/shared', await page.locator('#btn-single-copy').isDisabled() && await page.locator('#btn-save-txt').isDisabled() && await page.locator('#btn-share-file').isDisabled())
        const d = await page.evaluate(() => window.__qms.diagnostics().receive)
        check(id, engine, 'explicit error state and diagnostic code', !d.resultFromCompletedTask && !!d.error?.code && d.state === (id === 'A17' ? 'UNSUPPORTED_PROTOCOL' : 'PROTOCOL_ERROR'))
        check(id, engine, 'no wire text in output', !(await page.textContent('#single-content')).includes(broken.join('|')))
      }
      await page.goto(service.origin); await importImages(page, single)
      await page.evaluate(() => { window.__cancelShare = true })
      await page.click('#btn-share-file')
      check('A20', engine, 'cancelled share keeps unsaved result protected', await page.evaluate(() => !window.__qms.state.savedSingle && window.__qms.state.savedTasks.size === 0))
      await context.close()
      const fallback = await browser.newContext(); await setup(fallback)
      await fallback.addInitScript(() => { window.Worker = class { constructor() { throw new Error('synthetic Worker unavailable') } }; globalThis.createImageBitmap = undefined })
      const fp = await fallback.newPage(); await fp.goto(service.origin); await importImages(fp, single)
      await equalResult(fp, single, engine, 'A22')
      check('A22', engine, 'same protocol after Worker and image fallback', await fp.evaluate(() => window.__qms.diagnostics().decoder.mode === 'main-thread' && window.__qms.diagnostics().receive.crc32Verified === true))
      await fallback.close()
      for (const [mode, item, id] of [['single', single, 'A02'], ['continuous', single, 'A03'], ['single', multi, 'A04']]) {
        const camera = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(camera)
        await camera.addInitScript(fakeCamera)
        const cp = await camera.newPage(); await cp.goto(service.origin)
        if (mode === 'continuous') await cp.click('#mode-continuous')
        await cp.click('#btn-stage-start')
        const order = item.files.length > 1 ? [item.files[0], ...item.files.slice(1).reverse()] : item.files
        for (let i = 0; i < order.length; i++) {
          await cp.evaluate(data => window.__showCameraQR(data), cameraImage(order[i]))
          await cp.waitForFunction(n => window.__qms.session.getProgress().received === n, i + 1, { timeout: 30000 })
          if (i === 0 && item.files.length > 1) {
            check(id, engine, 'first video frame stored before automatic continuous', await cp.evaluate(() => window.__qms.state.mode === 'continuous' && !window.__qms.state.paused))
            const build = await cp.evaluate(() => window.__qms.build.buildId)
            await cp.evaluate(() => window.__qms.state.updater.check({ manual: true }))
            check('A28', engine, 'update check while scanning preserves frame/build', await cp.evaluate(id => window.__qms.build.buildId === id && window.__qms.session.getProgress().received === 1, build))
            await cp.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
            await cp.waitForFunction(() => !window.__qms.state.camera.isRunning)
            await cp.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')) })
            await cp.waitForFunction(() => window.__qms.state.camera.isRunning)
            check('A29', engine, 'foreground resumes video without losing task', await cp.evaluate(() => window.__qms.session.getProgress().received === 1))
          }
        }
        const selector = mode === 'single' && item.files.length === 1 ? '#single-content' : '#result-content'
        const text = await cp.textContent(selector)
        check(id, engine, 'actual video capture final original bytes', text === item.text && Buffer.from(text).equals(Buffer.from(item.text)))
        check(id, engine, 'camera diagnostic and CRC verified', await cp.evaluate(() => window.__qms.diagnostics().receive.source === 'camera' && window.__qms.diagnostics().receive.crc32Verified))
        await camera.close()
      }
      const offlineService = await serveDir(path.join(ROOT, 'dist'))
      const offline = await browser.newContext(); await setup(offline)
      const op = await offline.newPage(); await op.goto(offlineService.origin)
      await op.waitForFunction(() => window.__qms.state.updater.info.offlineReady)
      await new Promise(r => offlineService.server.close(r)); await op.reload()
      await importImages(op, multi); await equalResult(op, multi, engine, 'A23'); await outputs(op, multi, engine)
      await offline.close()
    } finally { await browser.close() }
  }
} catch (error) { records.push({ ok: false, error: error.stack }); throw error }
finally {
  service.server.close()
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'test-results/delivery.json'), JSON.stringify({ phoneTested: false, passed: records.filter(r => r.ok).length, failed: records.filter(r => !r.ok).length, skipped: 0, records }, null, 2) + '\n')
}
