import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
for(const [project,script] of [['qrcode-transfer-web','build'],['qrcode-multi-scanner-web','build:pages']]) execFileSync('npm',['run',script],{cwd:path.join(root,project),stdio:'inherit'})
const site=path.join(root,'qrcode-multi-scanner-web/site')
await fs.cp(path.join(root,'qrcode-transfer-web/dist'),path.join(site,'qrcode-transfer-web'),{recursive:true})
const index=path.join(site,'index.html')
await fs.writeFile(index,(await fs.readFile(index,'utf8')).replace('</html>','<p><a href="./qrcode-transfer-web/">大容量二维码文本传输工具</a></p></html>'))
console.log('Pages: preserved scanner path and added /learning-lab/qrcode-transfer-web/')
