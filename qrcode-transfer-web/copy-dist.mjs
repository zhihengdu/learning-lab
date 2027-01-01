import { readFile, writeFile } from 'node:fs/promises'
import { notices, inlineNotices } from '../qrcode-web-shared/notices.mjs'
const text = await notices(process.cwd(), ['qrcode', 'dijkstrajs', 'pako'])
const html = inlineNotices(await readFile('dist/index.html', 'utf8'), text)
await writeFile('dist/index.html', html)
await writeFile('大容量二维码文本传输工具.html', html)
console.log('已生成自包含 HTML（含第三方许可）: 大容量二维码文本传输工具.html')
