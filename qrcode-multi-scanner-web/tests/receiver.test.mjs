import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ReceiveController, PLAIN_TEXT } from '../src/receiver.js'
import { ScanSession, ACCEPT_DUPLICATE } from '../src/session.js'

test('单次普通图片输出当前原文，同时为连续模式保留所有分片', () => {
  const session = new ScanSession()
  const receiver = new ReceiveController(session)
  const first = '  第一张🙂\r\n'
  const second = '\uFEFF第二张繁體🚀\n\tEND  '
  for (const text of [first, second, first]) {
    const received = receiver.receive(text, { source: 'image', singlePlain: true })
    assert.equal(received.state, PLAIN_TEXT)
    assert.equal(received.complete, true)
    assert.equal(received.decodedText, text)
    assert.deepEqual(received.result.bytes, new TextEncoder().encode(text))
  }
  assert.equal(receiver.last.acceptance.status, ACCEPT_DUPLICATE)
  assert.equal(session.getProgress().received, 2)
  assert.equal(session.getResult().text, first + second)
  assert.equal(receiver.receive('第三片', { source: 'image' }).decodedText, first + second + '第三片')
})

test('单次普通摄像头结果不提前加入连续任务', () => {
  const session = new ScanSession()
  const receiver = new ReceiveController(session)
  assert.equal(receiver.receive('camera 🙂', { source: 'camera', singlePlain: true }).decodedText, 'camera 🙂')
  assert.equal(session.isEmpty(), true)
})
