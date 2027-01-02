// Online generator UI -> actual PNG download -> independent pixel inspection
// -> online scanner's image/video UI -> final text and exported bytes.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { chromium, webkit } from 'playwright-core'
import { initializeDecoder, decodePixels } from '../../src/decode-engine.js'
import { ROOT } from './helpers.mjs'
import { fakeCamera } from './compat-helpers.mjs'
const require = createRequire(import.meta.url), { PNG } = require('pngjs')
const genUrl = process.env.QR_GENERATOR_URL || 'https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/'
const recvUrl = process.env.QR_PUBLIC_URL || 'https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/'
const records = [], builds = []
let seed = 20270102
const random = Array.from({ length: 5000 }, () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return String.fromCharCode(33 + (seed >>> 0) % 94) }).join('')
const example = '这是二维码压缩协议真实测试。\nAndroid 和 iOS PWA 必须自动解压。\n测试编号：QRT-PWA-20270102\nEnglish 1234567890\nEmoji：测试🙂🚀\n'
const cases = [
  { name: 'single-d', text: example.repeat(30), compression: 'd', single: true },
  { name: 'multi-d', text: random + example.repeat(80), compression: 'd', multi: true },
  { name: 'single-n', text: '\uFEFF  中文繁體🙂\r\n\tEND  ', smart: false, compression: 'n', single: true },
  { name: 'plain', text: '  普通文本🙂\n尾部  ', legacy: true, single: true },
]
const check = (engine, name, value) => { assert.ok(value, engine + ' ' + name); records.push({ id: 'A32', engine, name, ok: true }); console.log('PASS ' + engine + ' ' + name) }
await initializeDecoder(fs.readFileSync(path.join(ROOT, 'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')))
try {
  for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
    const browser = await launcher.launch({ headless: true })
    try {
      for (const item of cases) {
        const context = await browser.newContext()
        await context.addInitScript(fakeCamera)
        await context.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copied = text } } }) })
        const gen = await context.newPage(), recv = await context.newPage()
        await gen.goto(genUrl)
        check(engine, item.name + ' generator compression default on', await gen.locator('#smart-compression').isChecked())
        if (item.smart === false) await gen.uncheck('#smart-compression')
        if (item.legacy) await gen.check('#legacy-mode')
        await gen.evaluate(text => { const e = new Event('paste', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'clipboardData', { value: { getData: () => text } }); document.querySelector('#text-input').dispatchEvent(e) }, item.text)
        await gen.click('#btn-generate'); await gen.waitForSelector('#qr-display:not([hidden])')
        const count = Number(await gen.textContent('#chunk-total'))
        check(engine, item.name + ' actual QR count', item.multi ? count > 1 : count === 1)
        const pngs = []
        for (let i = 0; i < count; i++) {
          await gen.waitForFunction(index => Number(document.querySelector('#qr-index').textContent) === index, i + 1)
          await gen.locator('#qr-image').evaluate(img => img.decode())
          const download = gen.waitForEvent('download'); await gen.click('#btn-export')
          const png = fs.readFileSync(await (await download).path()); pngs.push(png)
          const pixels = PNG.sync.read(png)
          const wire = await decodePixels({ data: new Uint8ClampedArray(pixels.data), width: pixels.width, height: pixels.height })
          check(engine, item.name + ' exported PNG independent inspection ' + (i + 1), item.legacy ? wire.text === item.text : wire.text?.startsWith('QRT:1|') && wire.text.split('|')[2] === item.compression)
          if (i + 1 < count) await gen.click('#btn-next')
        }
        await recv.goto(recvUrl)
        await recv.waitForFunction(() => window.__qms?.state.updater?.info.offlineReady, undefined, { timeout: 90000 })
        const build = await recv.evaluate(() => window.__qms.build); builds.push({ engine, case: item.name, ...build })
        if (process.env.QR_EXPECT_COMMIT) check(engine, item.name + ' deployed commit', build.commit === process.env.QR_EXPECT_COMMIT)
        await recv.setInputFiles('#image-input', pngs.map((buffer, i) => ({ name: item.name + '-' + i + '.png', mimeType: 'image/png', buffer })))
        await recv.waitForFunction(count => {
          const rows = [...document.querySelectorAll('#image-results .image-result')]
          return rows.length === count && rows.every(row => row.textContent.includes('已识别')) && !document.querySelector('#image-input').disabled
        }, pngs.length, { timeout: 60000 })
        const selector = count === 1 ? '#single-content' : '#result-content'
        const actual = await recv.textContent(selector)
        check(engine, item.name + ' online image final text/bytes', actual === item.text && Buffer.from(actual).equals(Buffer.from(item.text)))
        await recv.click(count === 1 ? '#btn-single-copy' : '#btn-copy-all')
        check(engine, item.name + ' online clipboard exact original', await recv.evaluate(() => window.__copied) === item.text)
        const txt = recv.waitForEvent('download'); await recv.click('#btn-save-txt')
        check(engine, item.name + ' online TXT exact bytes', fs.readFileSync(await (await txt).path()).equals(Buffer.from(item.text)))
        await recv.reload(); await recv.click('#btn-stage-start')
        for (let i = 0; i < pngs.length; i++) {
          await recv.evaluate(data => window.__showCameraQR(data), 'data:image/png;base64,' + pngs[i].toString('base64'))
          await recv.waitForFunction(({ index, plain }) => plain ? !!window.__qms.state.singleResult : window.__qms.session.getProgress().received === index, { index: i + 1, plain: !!item.legacy }, { timeout: 30000 })
        }
        check(engine, item.name + ' online camera final text/bytes', await recv.textContent(selector) === item.text && Buffer.from(await recv.textContent(selector)).equals(Buffer.from(item.text)))
        await context.close()
      }
    } finally { await browser.close() }
  }
} catch (error) { records.push({ ok: false, error: error.stack }); throw error }
finally {
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'test-results/live-delivery.json'), JSON.stringify({ checkedAt: new Date().toISOString(), phoneTested: false, genUrl, recvUrl, builds, passed: records.filter(r => r.ok).length, failed: records.filter(r => !r.ok).length, skipped: 0, records }, null, 2) + '\n')
}
