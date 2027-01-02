import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const reports=path.join(root,'qrcode-web-shared/test-results')
await fs.mkdir(reports,{recursive:true})
// Both Vite targets belong to a single tested release build.
process.env.QR_BUILD_TIME ||= new Date().toISOString()
const jobs=[
  ['published-fixtures','.', ['node','scripts/prepare-qrcode-compat.mjs']],
  ['generator-unit','qrcode-transfer-web',['npm','test']],
  ['receiver-unit','qrcode-multi-scanner-web',['npm','test']],
  ['release-notes-unit','.', ['python3','scripts/test-qrcode-release-notes.py']],
  ['generator-build','qrcode-transfer-web',['npm','run','build']],
  ['receiver-build','qrcode-multi-scanner-web',['npm','run','build']],
  ['artifact-audit','.', ['node','scripts/check-qrcode-artifacts.mjs']],
  ['generator-smoke','qrcode-transfer-web',['npm','run','test:smoke']],
  ['receiver-image','qrcode-multi-scanner-web',['npm','run','test:e2e']],
  ['legacy-generator','qrcode-multi-scanner-web',['npm','run','test:real-generator']],
  ['camera-simulation','qrcode-multi-scanner-web',['npm','run','test:camera']],
  ['permission','qrcode-multi-scanner-web',['npm','run','test:permission']],
  ['single-html','qrcode-multi-scanner-web',['npm','run','test:single']],
  ['offline-pwa','qrcode-multi-scanner-web',['npm','run','test:offline']],
  ['compression-browsers','qrcode-multi-scanner-web',['node','tests/e2e/compression.mjs']],
  ['pwa-compression-compat','qrcode-multi-scanner-web',['node','tests/e2e/pwa-compat.mjs']],
  ['delivery-original-text','qrcode-multi-scanner-web',['node','tests/e2e/delivery.mjs']],
  ['installed-pwa-upgrade','qrcode-multi-scanner-web',['node','tests/e2e/pwa-upgrade.mjs']],
  ['benchmark','qrcode-transfer-web',['npm','run','benchmark']],
  ['pages-build','.', ['node','scripts/build-qrcode-pages.mjs']],
  ['pages-offline','qrcode-multi-scanner-web',['node','tests/e2e/offline.mjs','--pages']],
  ['pages-camera','qrcode-multi-scanner-web',['node','tests/e2e/camera.mjs','--pages']],
  ['pages-update','qrcode-multi-scanner-web',['node','tests/e2e/lifecycle.mjs']],
  ['package','.', ['node','scripts/package-qrcode-web.mjs']],
  ['packaged-validation','.', ['node','scripts/verify-qrcode-release.mjs']],
  ['packaged-pwa-compat','.', ['node','scripts/verify-qrcode-pwa-release.mjs']],
]
const summary={node:process.version,platform:process.platform,jobs:[],passed:0,failed:0,skipped:0}
for(const [name,dir,[cmd,...args]] of jobs) {
  console.log('\nRunning '+name)
  const started=Date.now()
  const {code,log}=await new Promise((resolve,reject)=>{
    const child=spawn(cmd,args,{cwd:path.join(root,dir),env:process.env,stdio:['ignore','pipe','pipe']})
    const timeout=setTimeout(()=>child.kill('SIGTERM'),300000)
    let log=''
    child.stdout.on('data',chunk=>{log+=chunk;process.stdout.write(chunk)})
    child.stderr.on('data',chunk=>{log+=chunk;process.stderr.write(chunk)})
    child.on('error',reject)
    child.on('close',code=>{clearTimeout(timeout);resolve({code,log})})
  })
  await fs.writeFile(path.join(reports,name+'.log'),log)
  const tap=log.match(/^(?:#|ℹ) pass (\d+)/m)
  const passed=tap?Number(tap[1]):(log.match(/^\s*PASS(?:\s|$)/gm)||[]).length
  const failedTap=log.match(/^(?:#|ℹ) fail (\d+)/m)
  const skippedTap=log.match(/^(?:#|ℹ) skipped (\d+)/m)
  const failed=failedTap?Number(failedTap[1]):code!==0?Math.max(1,(log.match(/^\s*FAIL(?:\s|$)/gm)||[]).length):0
  const skipped=skippedTap?Number(skippedTap[1]):0
  summary.jobs.push({name,command:[cmd,...args].join(' '),cwd:dir,code,passed,failed,skipped,elapsedMs:Date.now()-started})
  summary.passed+=passed;summary.failed+=failed;summary.skipped+=skipped
  await fs.writeFile(path.join(reports,'summary.json'),JSON.stringify(summary,null,2)+'\n')
  if(code!==0) {process.exitCode=1;break}
}
console.log(JSON.stringify(summary,null,2))
