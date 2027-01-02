import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
let count=0
const check=(name,condition)=>{assert.ok(condition,name);count++;console.log('PASS '+name)}
for(const [project,file] of [['qrcode-transfer-web','index.html'],['qrcode-multi-scanner-web','single.html']]) {
  const html=await fs.readFile(path.join(root,project,'dist',file),'utf8')
  check(project+' no external script',!/<script[^>]+src=/i.test(html))
  check(project+' no external styles/manifest/icons',!/<link[^>]+(?:href|rel)=/i.test(html))
  check(project+' no build placeholders',!/__APP_VERSION__|__BUILD_ID__|__PRECACHE__|virtual:zxing-wasm-binary/.test(html))
  check(project+' no runtime CDN',!/https:\/\/[^\s"']*(?:jsdelivr|unpkg|cdnjs)/i.test(html))
  check(project+' dependency notices',html.includes('Third-party notices')&&html.includes('Permission'))
}
const base=path.join(root,'qrcode-multi-scanner-web/dist')
const sw=await fs.readFile(path.join(base,'sw.js'),'utf8')
const manifest=JSON.parse(sw.match(/const resources = (\{[^\n]+\})/)[1])
for(const [file,integrity] of Object.entries(manifest)) {
  const data=await fs.readFile(path.join(base,file))
  check('PWA integrity '+file,integrity==='sha256-'+crypto.createHash('sha256').update(data).digest('base64'))
}
const wasm=(await fs.readFile(path.join(root,'qrcode-multi-scanner-web/node_modules/zxing-wasm/dist/reader/zxing_reader.wasm'))).toString('base64')
const scripts=await Promise.all(Object.keys(manifest).filter(name=>name.endsWith('.js')).map(name=>fs.readFile(path.join(base,name),'utf8')))
check('WASM pre-cached in bundle',scripts.some(code=>code.includes(wasm)))
const build=JSON.parse(await fs.readFile(path.join(base,'version.json'),'utf8'))
check('Version metadata has actual commit/time/protocol', /^[a-f0-9]{40}$/.test(build.commit) && !Number.isNaN(Date.parse(build.builtAt)) && build.protocolVersions.includes('QRT/1'))
const head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()
const pkg=JSON.parse(await fs.readFile(path.join(base,'../package.json'),'utf8'))
check('Build matches checked-out commit and scanner version',build.commit===head && build.appVersion===pkg.version && build.buildId.startsWith(pkg.version+'-'+head.slice(0,8)+'-'))
check('SW metadata matches version.json', sw.includes(JSON.stringify(build)))
check('All runtime bundles share exact Build ID', scripts.some(code=>code.includes(build.buildId)&&code.includes(build.builtAt)))
check('Single HTML shares exact Build ID', (await fs.readFile(path.join(base,'single.html'),'utf8')).includes(build.buildId))
console.log(count+' artifact checks passed')
