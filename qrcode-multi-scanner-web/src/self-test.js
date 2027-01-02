import vectors from '../../qrcode-web-shared/vectors.json' with { type: 'json' }
import { fromBase64URL, toBase64URL, crc32 } from '../../qrcode-web-shared/protocol.js'
import { ScanSession } from './session.js'

export function protocolError(error = '') {
  if (/Base64|编码/.test(error)) return { code: 'E05', stage: 'Base64URL 解码' }
  if (/压缩|解压/.test(error)) return { code: 'E06', stage: 'Raw DEFLATE / GZIP 解压' }
  if (/CRC|长度|校验|UTF-8/.test(error)) return { code: 'E07', stage: '完整性或 UTF-8 校验' }
  if (/冲突|分片|任务/.test(error)) return { code: 'E04', stage: '会话与分片组装' }
  return { code: 'E03', stage: '协议字段检查' }
}
export function runProtocolSelfTest() {
  const results = []
  function test(name, fn) {
    try { fn(); results.push({ name, ok: true, code: null, stage: '通过' }) }
    catch (error) { results.push({ name, ok: false, ...protocolError(error.message) }) }
  }
  function equal(actual, expected) { if (actual !== expected) throw new Error('完整性校验失败') }
  function receive(frames, text) {
    const session = new ScanSession()
    let last
    for (const frame of frames) {
      last = session.accept(frame)
      if (['invalid', 'conflict'].includes(last.status)) throw new Error(last.reason)
    }
    const result = session.getResult(last.taskId)
    if (!result.ok) throw new Error(result.error || '分片不完整')
    equal(result.text, text)
  }
  test('普通文本', () => receive(['  plain text  '], '  plain text  '))
  test('UTF-8 中文与 Emoji', () => receive([vectors.vectors[2].uncompressedFrame], vectors.vectors[2].text))
  test('Base64URL -/_ 无损', () => {
    for (const vector of vectors.vectors) equal(toBase64URL(fromBase64URL(vector.rawBase64URL)), vector.rawBase64URL)
    equal(toBase64URL(fromBase64URL('-_8')), '-_8')
  })
  test('Raw DEFLATE / QRT/1 单帧压缩', () => { for (const vector of vectors.vectors) receive([vector.compressedFrame], vector.text) })
  test('QRT/1 多帧压缩（乱序和去重）', () => {
    const vector = vectors.vectors[2]
    const fields = vector.compressedFrame.split('|')
    const data = fields.pop(), cut = Math.floor(data.length / 2)
    const first = [...fields.slice(0, 4), '1', '2', ...fields.slice(6), data.slice(0, cut)].join('|')
    const second = [...fields.slice(0, 4), '2', '2', ...fields.slice(6), data.slice(cut)].join('|')
    receive([second, second, first], vector.text)
  })
  test('QRT/1 未压缩', () => { for (const vector of vectors.vectors) receive([vector.uncompressedFrame], vector.text) })
  test('CRC32 独立向量', () => { for (const vector of vectors.vectors) equal(crc32(new TextEncoder().encode(vector.text)), vector.crc32) })
  test('历史 JSON/GZIP 协议', () => {
    const { base64, md5, text } = vectors.legacy
    const cut = Math.floor(base64.length / 2)
    const frames = [base64.slice(0, cut), base64.slice(cut)].map((data, i) => JSON.stringify({ app: 'large-qrcode-transfer', version: '1.0', id: 'self-test', index: i + 1, total: 2, checksum: md5, data }))
    receive(frames.reverse(), text)
  })
  return { ok: results.every(r => r.ok), results, protocolVersion: 'QRT/1', cameraTested: false, checkedAt: new Date().toISOString() }
}
