import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const output=path.join(root,'qrcode-web-shared/release')
const manifest={commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),scanner:JSON.parse(await fs.readFile(path.join(root,'qrcode-multi-scanner-web/dist/version.json'),'utf8')),projects:{}}
await fs.rm(output,{recursive:true,force:true})
for(const project of ['qrcode-transfer-web','qrcode-multi-scanner-web']) {
  const base=path.join(root,project)
  const {version}=JSON.parse(await fs.readFile(path.join(base,'package.json'),'utf8'))
  const dest=path.join(output,project)
  await fs.mkdir(dest,{recursive:true})
  const html=project+'-'+version+'.html'
  await fs.copyFile(path.join(base,'dist',project==='qrcode-transfer-web'?'index.html':'single.html'),path.join(dest,html))
  const zip=project+'-'+version+(project==='qrcode-multi-scanner-web'?'-pwa':'')+'.zip'
  if(project==='qrcode-multi-scanner-web') execFileSync('zip',['-qr',path.join(dest,zip),'.'],{cwd:path.join(base,'dist')})
  else execFileSync('zip',['-qj',path.join(dest,zip),path.join(dest,html),path.join(base,'THIRD_PARTY_NOTICES.txt')])
  const names=[html,zip]
  const checksums=[]
  for(const name of names) {
    const data=await fs.readFile(path.join(dest,name))
    checksums.push(crypto.createHash('sha256').update(data).digest('hex')+'  '+name)
    console.log(project,name,data.length,'bytes')
  }
  await fs.writeFile(path.join(dest,'SHA256SUMS.txt'),checksums.join('\n')+'\n')
  manifest.projects[project]={}
  for(const name of [...names,'SHA256SUMS.txt']) manifest.projects[project][name]=crypto.createHash('sha256').update(await fs.readFile(path.join(dest,name))).digest('hex')
}
await fs.writeFile(path.join(output,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n')
