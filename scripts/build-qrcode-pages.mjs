import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
for(const [project,script] of [['qrcode-transfer-web','build'],['qrcode-multi-scanner-web','build:pages']]) execFileSync('npm',['run',script],{cwd:path.join(root,project),stdio:'inherit'})
const site=path.join(root,'qrcode-multi-scanner-web/site')
await fs.cp(path.join(root,'qrcode-transfer-web/dist'),path.join(site,'qrcode-transfer-web'),{recursive:true})
if (process.env.QR_BUILD_TIME) {
  const metadata = await fs.readFile(path.join(site,'qrcode-multi-scanner-web/version.json'),'utf8')
  const release = await fs.readFile(path.join(root,'qrcode-multi-scanner-web/dist/version.json'),'utf8')
  if (metadata !== release) throw new Error('Pages and packaged scanner build metadata differ')
  console.log('PASS Pages and packaged scanner share Build ID and commit')
}
const index=path.join(site,'index.html')
await fs.writeFile(index,(await fs.readFile(index,'utf8')).replace('</html>','<p><a href="./qrcode-transfer-web/">大容量二维码文本传输工具（Web 生成端）</a></p></html>'))
console.log('Pages: preserved scanner path and added /learning-lab/qrcode-transfer-web/')
