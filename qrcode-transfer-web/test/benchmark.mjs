import fs from 'node:fs/promises'
import os from 'node:os'
import { planTransfer, protocol } from '../src/transfer.js'
import { ScanSession } from '../../qrcode-multi-scanner-web/src/session.js'

let seed=0x12345678
function random() { seed ^= seed<<13; seed ^= seed>>>17; seed ^= seed<<5; return seed>>>0 }
const randomText=Array.from({length:32768},()=>String.fromCharCode(33+random()%94)).join('')
const samples={
  '中文文章': await fs.readFile(new URL('../../docs/qrcode-web-protocol.md',import.meta.url),'utf8'),
  JSON: JSON.stringify(Array.from({length:400},(_,i)=>({id:i,name:'用户'+i,active:i%2===0,tags:['本地','传输'],message:'Hello😀'}))),
  JavaScript: await fs.readFile(new URL('../src/main.js',import.meta.url),'utf8'),
  SQL: Array.from({length:400},(_,i)=>"INSERT INTO events (id,message) VALUES ("+i+",'二维码传输😀');\n").join(''),
  HTML: '<section class="panel"><h2>二维码传输😀</h2><p>所有内容只在本地处理。</p></section>\n'.repeat(400),
  '日志': Array.from({length:400},(_,i)=>'2027-01-01T00:00:'+String(i%60).padStart(2,'0')+' INFO session='+i+' transfer complete 字节校验通过\n').join(''),
  '高重复文本': '重复文本 ABC😀\t\r\n'.repeat(2000),
  '随机字符串': randomText,
}
const rows=[]
for(const [name,text] of Object.entries(samples)) {
  const plan=planTransfer(text,{id:'0123456789abcdef'})
  const original=planTransfer(text,{smart:false,id:'0123456789abcdef'})
  const candidate=protocol.candidates(text,{id:'0123456789abcdef'}).compressed
  // Measure decoder alone, then verify the full receiver session independently.
  const start=performance.now(); const decoded=protocol.recover(candidate,candidate.data); const decompressionMs=performance.now()-start
  if(!decoded.ok || decoded.text!==text) throw new Error(name+' 解压失败')
  const session=new ScanSession(); for(const f of plan.frames.slice().reverse()) session.accept(f)
  if(session.getResult().text!==text) throw new Error(name+' 跨端还原失败')
  rows.push({name,originalBytes:plan.originalBytes,compressedBytes:candidate.bytes,compressedEncodedBytes:candidate.data.length,selectedEncodedBytes:plan.encodedBytes,protocolOverheadBytes:plan.protocolBytes,originalQrCount:original.frames.length,compressedQrCount:plan.compressedCount,selectedQrCount:plan.frames.length,reductionPercent:Number(((1-plan.frames.length/original.frames.length)*100).toFixed(2)),qrVersionMin:Math.min(...plan.versions),qrVersionMax:plan.maxVersion,ecc:plan.ecc,compressionMs:Number(plan.compressionMs.toFixed(3)),decompressionMs:Number(decompressionMs.toFixed(3)),lossless:true})
}
const report={schema:1,environment:{platform:os.platform(),arch:os.arch(),node:process.version,cpu:os.cpus()[0]?.model},parameters:{baseline:'QRT/1 uncompressed, same capacity mode and ECC; not historical 1200-byte plain text',datasets:'Chinese: repository protocol document; JavaScript: generator source; remaining cases: reproducible synthetic fixtures',deflate:'raw',level:6,encoding:'Base64URL',mode:'balanced',maxVersion:25,ecc:'M',seed:'0x12345678'},rows}
const dir=new URL('../../docs/qrcode-web-reports/',import.meta.url)
await fs.mkdir(dir,{recursive:true})
await fs.writeFile(new URL('benchmark.json',dir),JSON.stringify(report,null,2)+'\n')
const header='| 数据 | 原文 B | DEFLATE B | 编码 B | 协议 B | 原始 QR | 压缩 QR | 选中 QR | 减少 | 版本 / ECC | 压缩 ms | 解压 ms |'
const markdown=['# 二维码压缩实测','', '环境：'+report.environment.platform+' '+report.environment.arch+'，'+report.environment.cpu+'，Node '+process.version+'。raw DEFLATE level 6，Base64URL，均衡模式 M / ≤V25。二维码数量与版本由 qrcode 库实际创建矩阵验证；耗时为本次一次运行，非设备扫码耗时。','', '原始 QR 指同一 QRT/1 协议关闭压缩的候选，与开启压缩使用相同档位、纠错和白边，不是历史 1200 字节纯文本版本。中文文章取本仓库中文协议技术文档，JavaScript 取生成端源码；其余为脚本内可复现合成数据。高重复样本的高收益不代表所有真实文件。', '',header,'|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|',...rows.map(r=>'| '+[r.name,r.originalBytes,r.compressedBytes,r.selectedEncodedBytes,r.protocolOverheadBytes,r.originalQrCount,r.compressedQrCount,r.selectedQrCount,r.reductionPercent+'%','V'+r.qrVersionMin+'–'+r.qrVersionMax+' / '+r.ecc,r.compressionMs,r.decompressionMs].join(' | ')+' |'),'','全部用例通过生成端→接收端逐字节还原。短文本 x 无数量/密度收益时回退（由单元测试验证）。结果不代表物理摄像头识别率；未通过降低纠错等级获得收益。',''].join('\n')
await fs.writeFile(new URL('benchmark.md',dir),markdown)
console.table(rows)
