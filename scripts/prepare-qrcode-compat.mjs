// Frozen, downloaded releases are the compatibility oracle, never a rebuild.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { launchBrowser, qrPngBuffer } from '../qrcode-multi-scanner-web/tests/e2e/helpers.mjs'
import { buildFrames } from '../qrcode-multi-scanner-web/tests/e2e/frame-fixtures.mjs'
import { initializeDecoder, decodePixels } from '../qrcode-multi-scanner-web/src/decode-engine.js'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(path.join(root, 'qrcode-multi-scanner-web/package.json'))
const { PNG } = require('pngjs')
export const published = path.join(root, 'qrcode-web-shared/test-results/published')
export const fixturesDir = path.join(root, 'qrcode-web-shared/test-results/compat-fixtures')
const releases = [
  ['generator-1.1.0', 'qrcode-transfer-web-v1.1.0', {
    'qrcode-transfer-web-1.1.0.html': 'dc6a1222b01ec6f8d67542b4a7bfb26f5c809f193337d201d44bc17558440a99',
    'qrcode-transfer-web-1.1.0.zip': 'e341a2ec3a7f3dace6b4bafe79b156fcc7ef4490bdc3f2ec33d3064457cd4e98',
  }],
  ['scanner-1.2.0', 'qrcode-multi-scanner-web-v1.2.0', {
    'qrcode-multi-scanner-web-1.2.0.html': 'ac9508fccc4be6ee9e1593f29cd7e6d022ebe95fff5f2ccb7e288bb259a7569a',
    'qrcode-multi-scanner-web-1.2.0-pwa.zip': '85a28ec1514ecace408ced9da56598dfebf7513e20f6b52c8a2a27ff6de150d1',
  }],
  ['scanner-1.2.1', 'qrcode-multi-scanner-web-v1.2.1', {
    'qrcode-multi-scanner-web-1.2.1.html': '71213c209391d99793eef4a4decdfcf326d2cdb755768ca349e1d4c5a07be069',
    'qrcode-multi-scanner-web-1.2.1-pwa.zip': '6de02d24f1457b13562a49de32968f7bda6c0150db94913d2759d35846cea7c4',
  }],
  ['scanner-1.0.0', 'qrcode-multi-scanner-web-v1.0.0', {
    'qrcode-multi-scanner-web-v1.0.0-dist.zip': '4f1e0602bae40f4fb2d8639476905f00431f03d8989461115f35d0581b64ab80',
    'qrcode-multi-scanner-web-v1.0.0-single.html': 'cf8dc7c3b08072e1514635e1a44f94643bb64919538cc7c69cd2af612bb0e7e4',
  }],
]
for (const [dir, tag, assets] of releases) {
  const target = path.join(published, dir)
  fs.mkdirSync(target, { recursive: true })
  // Retired receiver releases are no longer downloadable. Verify the original
  // ZIP before extracting the exact single.html shipped in that same build.
  const retired = dir.startsWith('scanner-')
  const zip = Object.keys(assets).find(name => name.endsWith('.zip'))
  const names = retired ? [zip, ...Object.keys(assets).filter(name => name !== zip)] : Object.keys(assets)
  for (const name of names) {
    const hash = assets[name]
    const file = path.join(target, name)
    if (retired) {
      const bytes = name === zip
        ? execFileSync('tar', ['-xOf', path.join(root, 'scripts/fixtures/qr-upgrade.tar'), name], { maxBuffer: 8 << 20 })
        : fs.readFileSync(path.join(target, 'pwa/single.html'))
      if (crypto.createHash('sha256').update(bytes).digest('hex') !== hash) throw new Error('Invalid upgrade fixture: ' + name)
      fs.writeFileSync(file, bytes)
    } else if (!fs.existsSync(file)) {
      for (let attempt = 0; ; attempt++) {
        try { execFileSync('gh', ['release', 'download', tag, '--repo', 'zhihengdu/learning-lab', '-p', name, '-D', target], { stdio: 'inherit', timeout: 90000 }); break }
        catch (error) { if (attempt === 2) throw error; await new Promise(r => setTimeout(r, 2000 * (attempt + 1))) }
      }
    }
    if (crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== hash) throw new Error('Frozen release SHA256 mismatch: ' + name)
    console.log('PASS published SHA256 ' + name)
    if (name.endsWith('.zip') && (retired || !fs.existsSync(path.join(target, 'pwa/index.html')))) {
      const entries = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).trim().split('\n')
      if (entries.some(n => n.startsWith('/') || n.split('/').includes('..'))) throw new Error('Unsafe archive')
      execFileSync('unzip', ['-qo', file, '-d', path.join(target, 'pwa')])
    }
  }
}
if (process.argv.includes('--download-only')) process.exit(0)
if (fs.existsSync(path.join(fixturesDir, 'manifest.json')) && JSON.parse(fs.readFileSync(path.join(fixturesDir, 'manifest.json'))).fixtureVersion === 3) process.exit(0)
fs.mkdirSync(fixturesDir, { recursive: true })
let seed = 123456789
const random = Array.from({ length: 5000 }, () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return String.fromCharCode(33 + (seed >>> 0) % 94) }).join('')
const cases = [
  { name: 'A-single-compressed', text: '  English 中文 😀\r\n'.repeat(80) + ' END  ', compression: 'd', single: true },
  { name: 'B-multi-compressed', text: random + '\r\n高重复文本😀'.repeat(400), compression: 'd', multi: true },
  { name: 'C-uncompressed', text: '  中文 😀\r\n\tEND  ', smart: false, compression: 'n' },
  { name: 'C2-uncompressed-multi', text: random, smart: false, compression: 'n', multi: true },
  { name: 'english', text: 'English text and punctuation! '.repeat(70) },
  { name: 'chinese', text: '简体中文與繁體，保留原始数据。'.repeat(70) },
  { name: 'emoji', text: '😀👨‍👩‍👧‍👦🧪🚀'.repeat(70) },
  { name: 'multiline', text: 'line 1\nline 2\n\tline 3\n'.repeat(70) },
  { name: 'spaces', text: '  leading and trailing  ' },
  { name: 'crlf', text: ' \r\n中文😀\r\nEND  ' },
  { name: 'json', text: JSON.stringify(Array.from({ length: 100 }, (_, i) => ({ i, text: '中文😀' })), null, 2) },
  { name: 'javascript', text: 'const greeting = "你好😀";\r\nconsole.log(greeting);\r\n'.repeat(70) },
  { name: 'sql', text: "SELECT '繁體🙂' AS text;\r\n\t-- SQL 原文  \n".repeat(80) },
  { name: 'html-bom', text: '\uFEFF  <script>window.__qrInjected=1</script>\r\n<img src=x onerror=window.__qrInjected=1>\t繁體🙂\n  '.repeat(60) },
  { name: 'repeated', text: 'A'.repeat(20000), compression: 'd' },
  { name: 'random', text: random },
  { name: 'D-plain', text: '  历史纯文本 😀\r\nEND  ', legacy: true },
  { name: 'D2-plain', text: '  第二张普通二维码 繁體🙂\n\tEND  ', legacy: true },
  { name: 'E-json-gzip', text: '  历史 JSON/GZIP 😀\r\n'.repeat(70), gzip: true },
  { name: 'protocol-looking-text', text: 'QRT:1|original text must never be parsed twice'.repeat(10) },
]
await initializeDecoder(fs.readFileSync(path.join(root, 'qrcode-multi-scanner-web/node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')))
const browser = await launchBrowser()
try {
  for (const item of cases) {
    const context = await browser.newContext()
    const page = await context.newPage()
    const images = [], frames = []
    if (item.gzip) {
      for (const frame of buildFrames(item.text, 80, 'compat-legacy-gzip')) images.push(await qrPngBuffer(frame, 700))
    } else {
      await page.goto(pathToFileURL(path.join(published, 'generator-1.1.0/qrcode-transfer-web-1.1.0.html')).href)
      if (item.legacy) await page.check('#legacy-mode')
      if (item.smart === false) await page.uncheck('#smart-compression')
      // The published UI's paste handler preserves CRLF; textarea.value does not.
      await page.evaluate(text => { const e = new Event('paste', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'clipboardData', { value: { getData: () => text } }); document.querySelector('#text-input').dispatchEvent(e) }, item.text)
      await page.click('#btn-generate')
      await page.waitForSelector('#qr-display:not([hidden])', { timeout: 60000 })
      const total = Number(await page.textContent('#chunk-total'))
      for (let i = 0; i < total; i++) {
        await page.waitForFunction(n => Number(document.querySelector('#qr-index').textContent) === n, i + 1)
        await page.locator('#qr-image').evaluate(img => img.decode())
        images.push(Buffer.from((await page.getAttribute('#qr-image', 'src')).split(',')[1], 'base64'))
        if (i + 1 < total) await page.click('#btn-next')
      }
    }
    item.files = []
    for (const [i, image] of images.entries()) {
      const png = PNG.sync.read(image)
      const result = await decodePixels({ data: new Uint8ClampedArray(png.data), width: png.width, height: png.height })
      if (!result.text) throw new Error('Fixture image not readable: ' + item.name)
      frames.push(result.text)
      const name = item.name + '-' + (i + 1) + '.png'
      fs.writeFileSync(path.join(fixturesDir, name), image); item.files.push(name)
    }
    if (item.compression && frames.some(f => f.split('|')[2] !== item.compression)) throw new Error('Fixture compression mismatch: ' + item.name)
    if ((item.single && frames.length !== 1) || (item.multi && frames.length < 2)) throw new Error('Fixture frame count mismatch')
    await context.close()
    item.frames = frames
    console.log('PASS published generator real PNG ' + item.name + ' (' + frames.length + ' frames)')
  }
} finally { await browser.close() }
fs.writeFileSync(path.join(fixturesDir, 'manifest.json'), JSON.stringify({ fixtureVersion: 3, generator: releases[0][1], cases }, null, 2) + '\n')
