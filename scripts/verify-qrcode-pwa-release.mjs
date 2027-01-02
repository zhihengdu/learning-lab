import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { serveDir, chromePath } from '../qrcode-multi-scanner-web/tests/e2e/helpers.mjs'
import { fixtures, importImages } from '../qrcode-multi-scanner-web/tests/e2e/compat-helpers.mjs'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(path.join(root, 'qrcode-multi-scanner-web/package.json'))
const { chromium, webkit } = require('playwright-core')
const dir = path.resolve(process.argv[2] || path.join(root, 'qrcode-web-shared/release/qrcode-multi-scanner-web'))
const records = []
const check = (name, value) => { assert.ok(value, name); records.push({ name, ok: true }); console.log('PASS ' + name) }
const lines = fs.readFileSync(path.join(dir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n')
for (const line of lines) {
  const [hash, name] = line.split(/\s+/)
  assert.equal(name, path.basename(name))
  check('Downloaded scanner SHA256 ' + name, crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, name))).digest('hex') === hash)
}
const zip = fs.readdirSync(dir).find(n => n.endsWith('-pwa.zip'))
const html = fs.readdirSync(dir).find(n => n.endsWith('.html'))
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'qms-released-'))
assert.ok(execFileSync('unzip', ['-Z1', path.join(dir, zip)], { encoding: 'utf8' }).split('\n').every(n => !n.startsWith('/') && !n.split('/').includes('..')))
execFileSync('unzip', ['-q', path.join(dir, zip), '-d', temp])
const meta = JSON.parse(fs.readFileSync(path.join(temp, 'version.json')))
try {
  for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
    const service = await serveDir(temp)
    const browser = await launcher.launch({ headless: true, ...(engine === 'chromium' ? { executablePath: chromePath() } : {}) })
    try {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
      await context.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copied = text } } }) })
      const page = await context.newPage()
      for (const item of fixtures().filter(f => /^[ABC]-/.test(f.name))) {
        await page.goto(pathToFileURL(path.join(dir, html)).href)
        await importImages(page, item)
        check(engine + ' downloaded single HTML compressed recovery ' + item.name, await page.textContent(item.files.length === 1 ? '#single-content' : '#result-content') === item.text)
        check(engine + ' downloaded HTML Build ID matches ZIP', await page.evaluate(id => window.__qms.build.buildId === id, meta.buildId))
      }
      await page.goto(service.origin)
      await page.waitForFunction(() => window.__qms?.state.updater?.info.offlineReady)
      await page.click('#btn-settings'); await page.click('#btn-protocol-test')
      check(engine + ' downloaded PWA self-test', await page.evaluate(() => window.__qms.state.selfTest.ok))
      await page.click('#btn-settings-close')
      // Actual loss of the serving origin works in WebKit without its FileReader
      // defect triggered by the automation protocol's offline flag.
      await new Promise(r => service.server.close(r))
      await page.close()
      const offline = await context.newPage(); await offline.goto(service.origin)
      await offline.waitForFunction(() => window.__qms?.state.updater?.info.offlineReady)
      const multi = fixtures().find(f => f.multi)
      await importImages(offline, multi)
      check(engine + ' downloaded PWA ZIP offline cold boot and compressed PNG', await offline.textContent('#result-content') === multi.text)
      await offline.click('#btn-copy-all')
      check(engine + ' downloaded offline original copy', await offline.evaluate(() => window.__copied) === multi.text)
      await context.close()
    } finally { await browser.close(); if (service.server.listening) service.server.close() }
  }
} catch (error) { records.push({ ok: false, error: error.stack }); throw error }
finally {
  fs.rmSync(temp, { recursive: true, force: true })
  fs.writeFileSync(path.join(root, 'qrcode-web-shared/test-results/pwa-release-validation.json'), JSON.stringify({ checkedAt: new Date().toISOString(), directory: dir, build: meta, passed: records.filter(r => r.ok).length, failed: records.filter(r => !r.ok).length, records }, null, 2))
}
