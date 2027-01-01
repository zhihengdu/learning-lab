import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import pako from 'pako'
import QRCode from 'qrcode'
import { protocol, planTransfer } from '../src/transfer.js'
import { ScanSession, ACCEPT_INVALID, ACCEPT_CONFLICT, ACCEPT_DUPLICATE, ACCEPT_OTHER_TASK } from '../../qrcode-multi-scanner-web/src/session.js'
import { parseQrPayload, KIND_PLAIN, md5Hex, encodeGzipBase64 } from '../../qrcode-multi-scanner-web/src/protocol.js'
import { createProtocol, frameString, parseFrame, crc32, toBase64URL, fromBase64URL, inflateBounded, MAX_ORIGINAL_BYTES, MAX_ENCODED_BYTES, MAX_RECEIVED_BYTES, MAX_SESSIONS, MAX_PARTS } from '../../qrcode-web-shared/protocol.js'
import { createPlanner, MODES, segments, splitPlain } from '../../qrcode-web-shared/planner.js'

const id = '0123456789abcdef'
function framed(candidate, cap = 900) {
  const total = Math.max(1, Math.ceil(candidate.data.length / cap))
  return Array.from({ length: total }, (_, i) => frameString(candidate, i + 1, total, candidate.data.slice(i * cap, (i + 1) * cap)))
}
function roundTrip(text, compress) {
  const candidates = protocol.candidates(text, { compress, id })
  const candidate = compress ? candidates.compressed : candidates.original
  const frames = framed(candidate)
  const session = new ScanSession()
  for (const frame of frames.reverse()) session.accept(frame)
  const result = session.getResult()
  assert.equal(result.ok, true, result.error)
  assert.equal(result.text, text)
  assert.deepEqual(Buffer.from(result.bytes), Buffer.from(text))
  return session
}
const samples = {
  English: 'Hello World! 123', Chinese: '中文传输测试', Traditional: '繁體中文與简体中文', Emoji: '😀🎉👨‍👩‍👧‍👦🏳️‍🌈', Symbols: '&<>"\'|%:/?+=-_\\', Spaces: '  start and end  ', Lines: 'a\nb\n', CRLF: 'a\r\nb\r\n', Tab: '\tkey\tvalue\t', Mixed: '\ufeff中😀\r\n Ελληνικά\t日本語 café e\u0301\u0000 ', JSON: JSON.stringify({ 中文: ['😀', 1, false] }), XML: '<xml>中文&amp;😀</xml>', HTML: '<script>alert("text only")</script>', CSS: 'body { color: #fff; }', JavaScript: 'const x = "中文😀";\n', SQL: 'SELECT * FROM test WHERE id = 1;\r\n', Log: '2027-01-01 INFO 本地启动\n', Config: 'key=value\nname=中文', Repeated: '重复内容😀\n'.repeat(2000), Random: crypto.randomBytes(5000).toString('base64url'), CompressedEncoding: toBase64URL(pako.deflateRaw(crypto.randomBytes(2000))), Empty: '', Short: 'x', Long: '长文本😀\r\n'.repeat(10000),
}
for (const [name, text] of Object.entries(samples)) for (const compress of [false, true]) {
  test('跨端无损 ' + name + ' / ' + (compress ? 'DEFLATE' : '无压缩'), () => roundTrip(text, compress))
}
for (const bytes of [1024, 10*1024, 100*1024, 500*1024, 1024*1024]) {
  for (const compress of [false, true]) test('数据体积 ' + bytes + ' bytes / ' + compress, () => roundTrip('A'.repeat(bytes), compress))
}
test('CRC32 与固定标准向量一致', () => assert.equal(crc32(new TextEncoder().encode('123456789')), 'cbf43926'))
test('Base64URL 规范与填充位检查', () => {
  for (let n=0;n<100;n++) { const bytes=crypto.randomBytes(n); assert.deepEqual(Buffer.from(fromBase64URL(toBase64URL(bytes))), bytes) }
  for (const s of ['A', 'Zh', 'AB==', 'a b', '*', 'é']) assert.throws(() => fromBase64URL(s))
})
test('明确前缀识别，不按 Base64 外观猜测', () => {
  assert.equal(parseQrPayload('SGVsbG8').kind, KIND_PLAIN)
  assert.equal(parseQrPayload(' QRT:1|anything').kind, KIND_PLAIN)
  assert.match(parseQrPayload('QRT:9|anything').error, /版本/)
})
test('关闭压缩和旧模式从不调用压缩器', () => {
  const noCompress = createProtocol({ deflateRaw() { throw new Error('不应压缩') } })
  assert.ok(noCompress.candidates('text', { compress: false, id }).original)
  const plan = createPlanner(QRCode, noCompress)
  assert.equal(plan('text', { smart: false, id }).compression, 'n')
  assert.equal(plan('旧格式😀', { legacy: true }).frames.join(''), '旧格式😀')
})
test('策略采用实际 QR 数量和密度，短数据无收益时回退', () => {
  assert.equal(planTransfer('x', { id }).compression, 'n')
  const plan=planTransfer('中文压缩😀'.repeat(2000), { id })
  assert.equal(plan.compression, 'd')
  assert.ok(plan.frames.length < plan.baselineCount)
  for(const mode of Object.keys(MODES)) {
    const p=planTransfer(samples.Random, { id, mode, smart: false })
    p.frames.forEach((f,i) => {
      const qr=QRCode.create(segments(f), {errorCorrectionLevel:MODES[mode].ecc})
      assert.equal(qr.version, p.versions[i]); assert.ok(qr.version <= MODES[mode].maxVersion)
    })
  }
})
test('实际二维码容量失败后自动减小分片', () => {
  let failed=false
  const mock={ create(data, opts) {
    if (!opts.version && data[0]?.data?.startsWith('QRT:') && data[0].data.length > 650) { failed=true; throw new Error('模拟实际容量失败') }
    return QRCode.create(data,opts)
  } }
  const p=createPlanner(mock,protocol)(samples.Random,{smart:false,id})
  assert.ok(failed); assert.ok(p.frames.every(f=>f.length<=650)); assert.ok(p.frames.length>1)
})
test('乱序、去重、缺片和补扫', () => {
  const fs=framed(protocol.candidates(samples.Random,{compress:false,id}).original,200)
  const s=new ScanSession()
  for(const f of fs.slice(1).reverse()) s.accept(f)
  assert.equal(s.getResult().ok,false); assert.deepEqual(s.getProgress().missing,[1])
  assert.equal(s.accept(fs[1]).status,ACCEPT_DUPLICATE)
  s.accept(fs[0]); assert.equal(s.getResult().text,samples.Random)
})
test('会话隔离、相同编号冲突、元数据冲突', () => {
  const a=framed(protocol.candidates('A'.repeat(2000),{compress:false,id}).original)
  const b=framed(protocol.candidates('B'.repeat(2000),{compress:false,id:'fedcba9876543210'}).original)
  const s=new ScanSession(); s.accept(a[0]); const active=s.activeTaskId
  assert.equal(s.accept(b[0]).status,ACCEPT_OTHER_TASK); assert.equal(s.activeTaskId,active)
  const bad=a[0].split('|'); bad[8]='BB'+bad[8].slice(2)
  assert.equal(s.accept(bad.join('|')).status,ACCEPT_CONFLICT)
  bad[8]=a[0].split('|')[8]; bad[2]='d'
  assert.equal(s.accept(bad.join('|')).status,ACCEPT_CONFLICT)
})
test('字段类型、格式、版本、算法、范围与安全上限', () => {
  const f=framed(protocol.candidates('text',{compress:false,id}).original)[0]
  for(const [index, value] of [[0,'QRT:2'],[1,'__plain__'],[2,'g'],[3,'b'],[4,'0'],[4,'2'],[4,'01'],[5,(MAX_PARTS+1).toString(36)],[6,(MAX_ORIGINAL_BYTES+1).toString(36)],[7,'00000'],[8,'bad space']]) {
    const parts=f.split('|'); parts[index]=value
    const s=new ScanSession(); assert.equal(s.accept(parts.join('|')).status,ACCEPT_INVALID); assert.equal(s.isEmpty(),true)
  }
  assert.equal(new ScanSession().accept(null).status,ACCEPT_INVALID)
  assert.equal(new ScanSession().accept('a'.repeat(4097)).status,ACCEPT_INVALID)
  assert.throws(()=>protocol.candidates('A'.repeat(MAX_ORIGINAL_BYTES+1),{id}))
})
test('CRC、原始长度、UTF-8、损坏压缩流均不得输出文本', () => {
  for(const compression of ['n','d']) {
    const candidate=protocol.candidates('校验😀',{id})[compression==='n'?'original':'compressed']
    const bad={...candidate,checksum:'00000000'}
    assert.equal(protocol.recover(bad,bad.data).ok,false)
    assert.equal(protocol.recover({...candidate,size:1},candidate.data).ok,false)
  }
  const invalid=new Uint8Array([0xff,0xfe,0x00]); const meta={id,compression:'n',size:3,checksum:crc32(invalid)}
  assert.equal(protocol.recover(meta,toBase64URL(invalid)).ok,false)
  assert.equal(protocol.recover({...meta,compression:'d'},'AAAA').ok,false)
})
test('拒绝压缩炸弹，按实际流式输出限制而非信任声明', () => {
  const bomb=pako.deflateRaw(new Uint8Array(MAX_ORIGINAL_BYTES+1024*1024))
  assert.throws(()=>inflateBounded(pako,bomb,{raw:true,limit:32}), /上限|长度/)
  assert.throws(()=>inflateBounded(pako,bomb,{raw:true}), /上限|长度/)
  const legacy=pako.gzip(new Uint8Array(MAX_ORIGINAL_BYTES+1))
  assert.throws(()=>inflateBounded(pako,legacy), /上限|长度/)
})
test('截断和尾随压缩数据拒绝', () => {
  const bytes=pako.deflateRaw(new TextEncoder().encode('测试'.repeat(100)))
  assert.throws(()=>inflateBounded(pako,bytes.slice(0,-1),{raw:true}))
  assert.throws(()=>inflateBounded(pako,new Uint8Array([...bytes,1,2,3]),{raw:true}))
})
test('总会话数和累计数据量限制', () => {
  const s=new ScanSession()
  for(let i=0;i<MAX_SESSIONS;i++) assert.notEqual(s.accept(framed(protocol.candidates('x',{compress:false,id:i.toString(16).padStart(16,'0')}).original)[0]).status,ACCEPT_INVALID)
  assert.equal(s.accept(framed(protocol.candidates('y',{compress:false,id:'9999999999999999'}).original)[0]).status,ACCEPT_INVALID)
  const task=s.activeTask; task.receivedBytes=MAX_ENCODED_BYTES
  const data=frameString({id:task.id.slice(4),compression:'n',size:1,checksum:task.checksum},1,2,'eA')
  assert.equal(s.accept(data).status,ACCEPT_CONFLICT)
  const target=new ScanSession(); const candidate=protocol.candidates('A'.repeat(3000),{id,compress:false}).original
  const fs=framed(candidate); target.accept(fs[0]); target.activeTask.receivedBytes=MAX_RECEIVED_BYTES
  assert.equal(target.accept(fs[1]).status,ACCEPT_INVALID)
})
test('历史纯文本与 JSON gzip 兼容', () => {
  const text='旧版😀\r\n文本'.repeat(300)
  const s=new ScanSession(); for(const p of splitPlain(text)) s.accept(p,{force:true}); assert.equal(s.getResult().text,text)
  const b64=encodeGzipBase64(text); const old=new ScanSession()
  old.accept(JSON.stringify({app:'large-qrcode-transfer',version:'1.0',id:'old',index:1,total:1,checksum:md5Hex(b64),data:b64}))
  assert.equal(old.getResult().text,text)
})
test('进度恢复重新验证分片；不持久化完成结果或纯文本', () => {
  const fs=framed(protocol.candidates(samples.Random,{id,compress:false}).original)
  const s=new ScanSession(); s.accept(fs[0]); const snapshot=s.snapshot()
  const next=new ScanSession(); next.restore(snapshot); assert.equal(next.getProgress().received,1)
  for(const f of fs.slice(1)) next.accept(f)
  assert.equal(next.getResult().text,samples.Random); assert.deepEqual(next.snapshot().frames,[])
  assert.throws(()=>next.restore({version:1,frames:['QRT:2|invalid']}))
  const plain=new ScanSession(); plain.accept('秘密文本'); assert.deepEqual(plain.snapshot().frames,[])
})

test('共享固定向量：pako 编码与独立 Node zlib oracle 一致', async () => {
  const {readFile}=await import('node:fs/promises')
  const {vectors}=JSON.parse(await readFile(new URL('../../qrcode-web-shared/vectors.json',import.meta.url),'utf8'))
  for(const v of vectors) {
    const candidates=protocol.candidates(v.text,{id})
    assert.equal(candidates.original.data,v.rawBase64URL)
    assert.equal(candidates.compressed.data,v.deflateBase64URL)
    for(const frame of [v.uncompressedFrame,v.compressedFrame]) {
      const s=new ScanSession();s.accept(frame);assert.equal(s.getResult().text,v.text)
    }
  }
})

test('明确 raw DEFLATE，拒绝 gzip/zlib 封装混用',()=>{
  const bytes=Buffer.from('不可混用的封装😀')
  const meta={id,compression:'d',size:bytes.length,checksum:crc32(bytes)}
  for(const encoded of [pako.gzip(bytes),pako.deflate(bytes)]) assert.equal(protocol.recover(meta,toBase64URL(encoded)).ok,false)
})
test('原文自身像新协议时只识别外层，恢复文本不二次解析',()=>{
  const text='QRT:1|0123456789abcdef|n|u|1|1|9|cbf43926|MTIzNDU2Nzg5'
  roundTrip(text,false);roundTrip(text,true)
})
