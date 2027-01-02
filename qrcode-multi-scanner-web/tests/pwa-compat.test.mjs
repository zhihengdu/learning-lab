import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ScanSession } from '../src/session.js'
import { runProtocolSelfTest, protocolError } from '../src/self-test.js'
const vectors = JSON.parse(fs.readFileSync(new URL('../../qrcode-web-shared/vectors.json', import.meta.url)))
for (const vector of vectors.vectors) {
  test('independent compressed vector through production session: ' + vector.crc32, () => {
    const session = new ScanSession()
    const result = session.accept(vector.compressedFrame)
    assert.equal(result.recovery.status, 'ok')
    assert.equal(session.getResult().text, vector.text)
  })
}
test('runtime protocol self-test uses all 8 production checks', () => {
  const result = runProtocolSelfTest()
  assert.equal(result.results.length, 8)
  assert.equal(result.ok, true)
  assert.equal(result.cameraTested, false)
})
for (const [message, code] of [['无效 Base64URL 编码', 'E05'], ['压缩数据无效', 'E06'], ['CRC32 校验失败', 'E07'], ['原始 UTF-8 字节长度不匹配', 'E07'], ['分片内容冲突', 'E04'], ['协议字段数量错误', 'E03']]) {
  test('diagnostic error stage ' + code + ': ' + message, () => assert.equal(protocolError(message).code, code))
}
test('restored protocol-looking original is never parsed again', () => {
  // Ordinary text inputs stay plain; already recovered results are returned as values.
  const session = new ScanSession()
  session.accept(vectors.vectors[2].compressedFrame)
  assert.equal(session.getResult().text, vectors.vectors[2].text)
  assert.equal(session.tasks.size, 1)
})
