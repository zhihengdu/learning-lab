import fs from 'node:fs/promises'
import path from 'node:path'
export async function notices(root, packages, scanner = false) {
  const sections=[]
  for(const name of packages) {
    const dir=path.join(root,'node_modules',name)
    const pkg=JSON.parse(await fs.readFile(path.join(dir,'package.json'),'utf8'))
    const files=(await fs.readdir(dir)).filter(f=>/^licen[cs]e|^notice/i.test(f)).sort()
    if(!files.length) throw new Error('Missing license: '+name)
    for(const file of files) sections.push(name+' '+pkg.version+' / '+file+'\n\n'+await fs.readFile(path.join(dir,file),'utf8'))
  }
  if(scanner) for(const file of ['zxing-cpp.txt','zxing-wasm-cpp.txt']) sections.push(await fs.readFile(new URL('./licenses/'+file,import.meta.url),'utf8'))
  const text=sections.join('\n\n'+ '='.repeat(72)+'\n\n')
  await fs.writeFile(path.join(root,'THIRD_PARTY_NOTICES.txt'),text)
  return text
}
export function inlineNotices(html,text) {
  return html.replace('</html>','<!-- Third-party notices\n'+text.replace(/-->/g,'-- >')+'\n-->\n</html>')
}
