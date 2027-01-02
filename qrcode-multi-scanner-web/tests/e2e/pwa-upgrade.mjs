import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import http from 'node:http'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { chromium, webkit } from 'playwright-core'
import { ROOT } from './helpers.mjs'
import { published, fixtures, importImages } from './compat-helpers.mjs'
const mount = '/learning-lab/qrcode-multi-scanner-web/'
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'qms-real-upgrade-'))
const next = path.join(temp, 'next')
execFileSync('node', ['scripts/build.mjs'], { cwd: ROOT, env: { ...process.env, QR_BUILD_OUT: next, QR_BUILD_TIME: '2027-01-02T00:00:01.000Z' }, stdio: 'pipe' })
const current = path.join(ROOT, 'dist')
const currentBuild = JSON.parse(fs.readFileSync(path.join(current, 'version.json')))
const nextBuild = JSON.parse(fs.readFileSync(path.join(next, 'version.json')))
assert.notEqual(currentBuild.buildId, nextBuild.buildId)
const state = { dir: current, fail: null, offline: false, versionQueries: 0 }
const server = http.createServer((req, res) => {
  if (state.offline) { req.socket.destroy(); return }
  const url = new URL(req.url, 'http://test')
  if (url.pathname === mount + 'version.json' && url.searchParams.has('check')) state.versionQueries++
  if (url.pathname === '/upgrade-observer.html') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Native lifecycle observer outside project scope</title>')
  if (!url.pathname.startsWith(mount)) return res.writeHead(404).end()
  const rel = url.pathname.slice(mount.length) || 'index.html'
  if (rel === 'unresponsive.html') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Legacy client without update coordination</title>')
  if (state.fail === rel) return res.writeHead(503).end('download failed')
  const full = path.join(state.dir, rel)
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return res.writeHead(404).end()
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' }
  res.writeHead(200, { 'Content-Type': types[path.extname(full)] || 'text/plain', 'Cache-Control': 'max-age=600' })
  res.end(fs.readFileSync(full))
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const origin = 'http://127.0.0.1:' + server.address().port
const url = origin + mount
const records = []
const check = (name, value) => { assert.ok(value, name); records.push({ name, ok: true }); console.log('PASS ' + name) }
const ready = page => page.waitForFunction(() => window.__qms?.state.updater?.info.offlineReady, undefined, { timeout: 45000 })
// Playwright 1.47 polls the truthiness of the predicate before resolving a
// Promise. Keep waitForFunction predicates synchronous and inspect live objects.
async function waiting(page) {
  await page.evaluate(async () => { window.__registration = await navigator.serviceWorker.ready })
  await page.waitForFunction(() => window.__registration.waiting?.state === 'installed', undefined, { timeout: 45000 })
}
const buildIs = async (page, build) => { try { await page.waitForFunction(id => window.__qms?.build?.buildId === id && window.__qms?.state.updater?.info.offlineReady, build.buildId, { timeout: 15000 }) } catch (error) { console.log('UPGRADE DIAGNOSTICS', await page.evaluate(async () => ({ build: window.__qms?.build, offline: document.querySelector('#offline-status')?.textContent, update: document.querySelector('#update-status')?.textContent, controlled: navigator.serviceWorker.controller?.state, registration: { active: (await navigator.serviceWorker.getRegistration())?.active?.state, waiting: (await navigator.serviceWorker.getRegistration())?.waiting?.state }, scripts: [...document.scripts].map(s => s.src), caches: await caches.keys() }))); throw error } }
const nativeCheck = page => page.evaluate(async () => { window.__previousController = navigator.serviceWorker.controller; await (await navigator.serviceWorker.getRegistration()).update() })
async function seedOtherCaches(page) {
  await page.evaluate(async () => {
    await (await caches.open('other-project-cache')).put('/other/index.html', new Response('keep'))
    await (await caches.open('qms-web-' + location.origin + '/other/|keep')).put('/other/asset.js', new Response('keep'))
  })
}
async function retained(page) {
  return page.evaluate(async () => {
    for (const [cacheName, url] of [['other-project-cache', '/other/index.html'], ['qms-web-' + location.origin + '/other/|keep', '/other/asset.js']]) {
      if (!await caches.has(cacheName)) return false
      const response = await caches.match(url, { cacheName })
      if (response?.status !== 200 || await response.text() !== 'keep') return false
    }
    return true
  })
}
async function offlineDecode(page) {
  state.offline = true
  await page.reload(); await ready(page)
  const item = fixtures().find(f => f.multi)
  await importImages(page, item)
  assert.equal(await page.textContent('#result-content'), item.text)
  state.offline = false
}
function pwaContext(browser) {
  return browser.newContext({ viewport: { width: 390, height: 844 } }).then(async context => {
    await context.addInitScript(() => {
      const now = Date.now.bind(Date); window.__clockOffset = 0; Date.now = () => now() + window.__clockOffset
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copied = text } } })
      window.matchMedia = new Proxy(window.matchMedia, { apply: (fn, self, args) => args[0] === '(display-mode: standalone)' ? { matches: true } : Reflect.apply(fn, self, args) })
    }); return context
  })
}
try {
  for (const [engine, launcher] of Object.entries({ chromium, webkit }).filter(([name]) => !process.env.QR_TEST_ENGINE || name === process.env.QR_TEST_ENGINE)) {
    const browser = await launcher.launch({ headless: true })
    try {
      for (const version of ['1.0.0', '1.2.0', '1.2.1']) {
        state.dir = path.join(published, 'scanner-' + version, 'pwa'); state.offline = false; state.fail = null
        const context = await pwaContext(browser)
        let page = await context.newPage()
        // Keep the historical installation entry (1.0.0 used index.html).
        await page.goto(url + (version === '1.0.0' ? 'index.html' : ''))
        // 1.0.0 deletes all other qms-web-* entries during activate.
        // Seed the migration scenario only after that historical step finishes.
        await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
        await page.reload()
        const before = await page.evaluate(() => caches.keys())
        check(engine + ' ' + version + ' real old installed SW and Cache Storage', before.some(k => k.startsWith('qms-web-')))
        await seedOtherCaches(page)
        check(engine + ' ' + version + ' other project caches populated before update', await retained(page))
        const multi = fixtures().find(f => f.multi)
        await importImages(page, multi, [multi.files[0]])
        const oldController = await page.evaluate(() => navigator.serviceWorker.controller.scriptURL)
        state.dir = current
        // This calls the browser lifecycle API, not any newly-added application UI.
        await nativeCheck(page); await waiting(page)
        check(engine + ' ' + version + ' old client held safely, no forced takeover', await page.evaluate(() => window.__previousController === navigator.serviceWorker.controller))
        if (version === '1.2.1') {
          check(engine + ' 1.2.1 pending first frame protected', await page.evaluate(() => window.__qms.session.getProgress().received === 1 && window.__qms.build.appVersion === '1.2.1'))
          await importImages(page, multi, multi.files.slice(1))
          assert.equal(await page.textContent('#result-content'), multi.text)
          await page.click('#btn-copy-all')
          await buildIs(page, currentBuild)
          check(engine + ' 1.2.1 saved task safely upgrades in place', true)
          check(engine + ' 1.2.1 other project caches retained', await retained(page))
          await offlineDecode(page)
          check(engine + ' 1.2.1 updated offline original bytes', Buffer.from(await page.textContent('#result-content')).equals(Buffer.from(multi.text)))
          await context.close()
          continue
        }
        await page.reload()
        check(engine + ' ' + version + ' reload still uses cached historical HTML while window open', await page.evaluate(() => !window.__qms?.build))
        // A same-origin observer outside the app scope watches the browser's
        // actual registration. It cannot keep the old app controller in use.
        const observer = await context.newPage()
        await observer.goto(origin + '/upgrade-observer.html')
        await observer.evaluate(async scope => {
          const reg = await navigator.serviceWorker.getRegistration(scope)
          window.__registration = reg
          window.__candidate = reg.waiting
          if (!reg.active || !reg.waiting) throw new Error('Missing historical controller or waiting update')
        }, url)
        await page.close()
        await observer.waitForFunction(() => {
          const reg = window.__registration
          return reg.active === window.__candidate && reg.active.state === 'activated' && !reg.waiting
        }, undefined, { timeout: 20000 })
        page = await context.newPage(); await page.goto(url); await buildIs(page, currentBuild)
        await observer.close()
        check(engine + ' ' + version + ' same origin/scope reopen upgraded', await page.evaluate(() => navigator.serviceWorker.controller.scriptURL) === oldController)
        // Await each asynchronous CacheStorage read, including a failed first poll.
        const deadline = Date.now() + 30000
        let cleaned = false
        do {
          cleaned = await page.evaluate(async () => {
            const prefix = 'qms-web-' + new URL('./', location.href).href + '|'
            const keys = await caches.keys()
            return keys.filter(k => k.startsWith(prefix)).length === 1 &&
              keys.includes(prefix + window.__qms.build.buildId) && !keys.includes('qms-web-5e80b4056e')
          })
          if (!cleaned) await new Promise(resolve => setTimeout(resolve, 100))
        } while (!cleaned && Date.now() < deadline)
        check(engine + ' ' + version + ' owned old cache cleaned after new clients ready', cleaned)
        check(engine + ' ' + version + ' other project caches retained', await retained(page))
        await offlineDecode(page)
        check(engine + ' ' + version + ' offline restart actual compressed PNG', await page.textContent('#result-content') === multi.text)
        await context.close()
      }
      state.dir = current; state.offline = false
      const context = await pwaContext(browser)
      const idle = await context.newPage(), busy = await context.newPage()
      await idle.goto(url); await ready(idle); await busy.goto(url); await ready(busy)
      await seedOtherCaches(idle)
      const multi = fixtures().find(f => f.multi)
      await importImages(busy, multi, [multi.files[0]])
      let navigations = 0
      for (const page of [idle, busy]) page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++ })
      state.dir = next; state.fail = 'icons/icon-512.png'
      await idle.evaluate(() => window.__qms.state.updater.check({ manual: true }))
      await idle.waitForFunction(() => /失败/.test(document.querySelector('#update-status').textContent))
      check(engine + ' failed new download keeps old build and incomplete session', await busy.evaluate(() => window.__qms.session.getProgress().received === 1 && window.__qms.state.updater.info.offlineReady))
      state.offline = true; await idle.reload(); await ready(idle)
      check(engine + ' failed new download old remains offline usable', await idle.evaluate(id => window.__qms.build.buildId === id, currentBuild.buildId))
      await idle.evaluate(() => window.__qms.state.updater.check({ manual: true }))
      state.offline = false; state.fail = null
      // Foreground event triggers a real version fetch, with repeated events throttled.
      const queries = state.versionQueries
      await idle.evaluate(() => {
        window.__clockOffset += 31000
        for (let i = 0; i < 10; i++) document.dispatchEvent(new Event('visibilitychange'))
      })
      await waiting(idle)
      await idle.waitForFunction(() => !!window.__qms.state.updater.info.lastCheck)
      check(engine + ' foreground update check is throttled', state.versionQueries - queries <= 1 && state.versionQueries > queries)
      await idle.waitForFunction(() => /正在扫码|未保存/.test(document.querySelector('#update-status').textContent))
      check(engine + ' another window receiving delays activation and retains first frame', await busy.evaluate(id => window.__qms.build.buildId === id && window.__qms.session.getProgress().received === 1, currentBuild.buildId))
      // Reopening an old client sends QMS_CLIENT_READY to the active worker.
      // Its cache cleanup must spare the verified update while another tab is busy.
      await idle.reload(); await ready(idle)
      await idle.waitForFunction(() => /正在扫码|未保存/.test(document.querySelector('#update-status').textContent))
      check(engine + ' reopening old client preserves waiting cache', await idle.evaluate(async id => {
        const cacheName = 'qms-web-' + new URL('./', location.href).href + '|' + id
        return (await caches.match('./version.json', { cacheName }))?.ok
      }, nextBuild.buildId))
      const legacy = await context.newPage(); await legacy.goto(url + 'unresponsive.html')
      await importImages(busy, multi, multi.files.slice(1))
      await busy.click('#btn-copy-all')
      await idle.waitForFunction(() => /旧窗口未响应/.test(document.querySelector('#update-status').textContent), undefined, { timeout: 15000 })
      check(engine + ' unresponsive client blocks forced activation', await idle.evaluate(id => window.__qms.build.buildId === id, currentBuild.buildId))
      await legacy.close()
      // Online event also checks, and completed/copied tasks release the update lock.
      await idle.evaluate(() => window.dispatchEvent(new Event('online')))
      await Promise.all([buildIs(idle, nextBuild), buildIs(busy, nextBuild)])
      check(engine + ' task completed/copied then all windows safely update', true)
      check(engine + ' new HTML/JS/SW/version coherent', await idle.evaluate(async () => {
        const meta = await (await fetch('./version.json')).json()
        return meta.buildId === window.__qms.build.buildId && document.querySelector('#build-id').textContent === meta.buildId
      }))
      const after = navigations
      await idle.evaluate(() => { for (let i = 0; i < 10; i++) { window.dispatchEvent(new Event('pageshow')); document.dispatchEvent(new Event('visibilitychange')) } })
      await idle.evaluate(() => window.__qms.state.updater.check({ manual: true }))
      check(engine + ' no reload loop or repeated activation', navigations === after && navigations < 7)
      check(engine + ' no other same-origin project deleted', await retained(idle))
      await busy.close(); await offlineDecode(idle)
      check(engine + ' updated PWA cold offline compressed recovery', await idle.textContent('#result-content') === multi.text)
      await context.close()
    } finally { await browser.close() }
  }
} catch (error) { records.push({ ok: false, error: error.stack }); throw error }
finally {
  state.offline = false; server.close(); fs.rmSync(temp, { recursive: true, force: true })
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'test-results/pwa-upgrade.json'), JSON.stringify({ currentBuild, nextBuild, passed: records.filter(r => r.ok).length, failed: records.filter(r => !r.ok).length, records }, null, 2))
}
