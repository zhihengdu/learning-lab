import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { serveDir, launchBrowser } from '../qrcode-multi-scanner-web/tests/e2e/helpers.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const base=path.resolve(process.argv[2] || path.join(root,'qrcode-web-shared/release'))
const files={}
let passed=0
function check(name,condition){assert.ok(condition,name);passed++;console.log('PASS '+name)}
for(const project of ['qrcode-transfer-web','qrcode-multi-scanner-web']) {
  const {version}=JSON.parse(fs.readFileSync(path.join(root,project,'package.json')))
  const dir=path.join(base,project)
  const checksums=fs.readFileSync(path.join(dir,'SHA256SUMS.txt'),'utf8').trim().split('\n')
  for(const line of checksums) {
    const [hash,name]=line.split(/\s+/)
    assert.equal(path.basename(name),name)
    check(project+' SHA256 '+name,crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex')===hash)
  }
  files[project]={html:path.join(dir,project+'-'+version+'.html'),zip:path.join(dir,project+'-'+version+(project==='qrcode-multi-scanner-web'?'-pwa':'')+'.zip')}
}
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'qrt-published-'))
const entries=execFileSync('unzip',['-Z1',files['qrcode-multi-scanner-web'].zip],{encoding:'utf8'}).trim().split('\n')
assert.ok(entries.every(name=>!name.startsWith('/')&&!name.split('/').includes('..')))
execFileSync('unzip',['-q',files['qrcode-multi-scanner-web'].zip,'-d',temp])
const {server,origin}=await serveDir(temp)
const browser=await launchBrowser()
try {
  const context=await browser.newContext()
  const gen=await context.newPage(),recv=await context.newPage()
  const errors=[],external=[]
  for(const page of [gen,recv]) page.on('pageerror',error=>errors.push(error.message))
  context.on('request',req=>{if(!['file:','blob:','data:',origin].some(prefix=>req.url().startsWith(prefix))) external.push(req.url())})
  await gen.goto(pathToFileURL(files['qrcode-transfer-web'].html).href)
  check('Packaged generator defaults smart compression on',await gen.locator('#smart-compression').isChecked())
  const source='正式发布附件核验 😀 中文繁體\n'.repeat(500)
  await gen.fill('#text-input',source);await gen.click('#btn-generate')
  await gen.waitForSelector('#qr-display:not([hidden])',{timeout:120000})
  const total=Number(await gen.textContent('#chunk-total')),pngs=[]
  for(let i=0;i<total;i++) {
    await gen.waitForFunction(n=>Number(document.querySelector('#qr-index').textContent)===n,i+1)
    pngs.push({name:'release-'+i+'.png',mimeType:'image/png',buffer:Buffer.from((await gen.getAttribute('#qr-image','src')).split(',')[1],'base64')})
    if(i+1<total) await gen.click('#btn-next')
  }
  await recv.goto(pathToFileURL(files['qrcode-multi-scanner-web'].html).href)
  await recv.click('#mode-continuous');await recv.setInputFiles('#image-input',pngs)
  await recv.waitForSelector('#result-content[data-ok="1"]',{timeout:60000})
  check('Packaged HTML actual PNG end to end',await recv.textContent('#result-content')===source)
  const pwa=await context.newPage()
  await pwa.goto(origin)
  await pwa.waitForFunction(()=>document.querySelector('#offline-status').textContent.includes('已就绪'))
  await context.setOffline(true);await pwa.reload();await pwa.click('#mode-continuous')
  await pwa.setInputFiles('#image-input',pngs);await pwa.waitForSelector('#result-content[data-ok="1"]',{timeout:60000})
  check('Packaged PWA ZIP offline boot and actual decode',await pwa.textContent('#result-content')===source)
  check('Packaged apps no page errors or external requests',errors.length===0&&external.length===0)
  await context.close()
} finally {await browser.close();server.close();fs.rmSync(temp,{recursive:true,force:true})}
console.log(passed+' packaged artifact checks passed')
