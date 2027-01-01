// Shared by both Web applications. Compression is injected to reuse each app's pako.
export const PREFIX = 'QRT:'
export const VERSION = '1'
export const MAX_ORIGINAL_BYTES = 2 * 1024 * 1024
export const MAX_ENCODED_BYTES = 3 * 1024 * 1024
export const MAX_RECEIVED_BYTES = 8 * 1024 * 1024
export const MAX_FRAME_BYTES = 4096
export const MAX_PARTS = 8192
export const MAX_SESSIONS = 4
export const encoder = new TextEncoder()
const table = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  table[n] = c >>> 0
}
export function crc32(bytes) {
  let c = 0xffffffff
  for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8)
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0')
}
export function toBase64URL(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary).split('+').join('-').split('/').join('_').replace(/=+$/, '')
}
export function fromBase64URL(text) {
  if (typeof text !== 'string' || text.length > MAX_ENCODED_BYTES || !/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) throw new Error('无效 Base64URL 编码')
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4))
  const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0))
  if (toBase64URL(bytes) !== text) throw new Error('非规范 Base64URL 编码')
  return bytes
}
export function sessionId() {
  const bytes = new Uint8Array(8)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('')
}
function integer(text, max, min = 0) {
  if (!/^(0|[1-9a-z][0-9a-z]*)$/.test(text)) throw new Error('无效的 base36 数值')
  const n = parseInt(text, 36)
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error('协议数值超出安全上限')
  return n
}
export function frameString(meta, index, total, payload) {
  return ['QRT:1', meta.id, meta.compression, 'u', index.toString(36), total.toString(36), meta.size.toString(36), meta.checksum, payload].join('|')
}
export function parseFrame(text) {
  if (typeof text !== 'string' || !text.startsWith(PREFIX)) return null
  if (text.length > MAX_FRAME_BYTES) throw new Error('二维码内容超过安全上限')
  const fields = text.split('|')
  if (fields[0] !== 'QRT:1') throw new Error('不支持的 QRT 协议版本')
  if (fields.length !== 9) throw new Error('协议字段数量错误')
  const [, id, compression, encoding, i, n, s, checksum, data] = fields
  if (!/^[0-9a-f]{16}$/.test(id)) throw new Error('无效传输会话标识')
  if (!['n', 'd'].includes(compression)) throw new Error('不支持的压缩格式')
  if (encoding !== 'u') throw new Error('不支持的传输编码')
  const index = integer(i, MAX_PARTS, 1)
  const total = integer(n, MAX_PARTS, 1)
  const size = integer(s, MAX_ORIGINAL_BYTES)
  if (index > total) throw new Error('分片编号超出总数')
  if (!/^[0-9a-f]{8}$/.test(checksum)) throw new Error('无效 CRC32 校验值')
  if (!/^[A-Za-z0-9_-]*$/.test(data) || (!data && !(total === 1 && size === 0 && compression === 'n'))) throw new Error('无效分片数据')
  return { id, compression, encoding, index, total, size, checksum, data }
}
// Streaming pako output: enforce the actual output size before retaining any chunk.
// Throws on truncation, trailing bytes, format errors, or any declared/global limit.
export function inflateBounded(pako, input, { raw = false, limit = MAX_ORIGINAL_BYTES } = {}) {
  if (!Number.isInteger(limit) || limit < 0 || limit > MAX_ORIGINAL_BYTES) throw new Error('无效解压上限')
  const inflator = new pako.Inflate({ raw, windowBits: raw ? -15 : 31, chunkSize: Math.min(16384, limit + 1) })
  let size = 0
  const chunks = []
  inflator.onData = chunk => {
    size += chunk.length
    if (size > limit) throw new Error('解压实际输出超过安全上限或声明长度')
    chunks.push(chunk)
  }
  inflator.push(input, true)
  if (inflator.err || !inflator.ended || inflator.strm.avail_in !== 0) throw new Error('压缩数据无效、不完整或包含尾随数据')
  const out = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length }
  return out
}
export function createProtocol(pako) {
  return {
    candidates(text, { compress = true, id = sessionId() } = {}) {
      if (typeof text !== 'string') throw new Error('输入必须为文本')
      const bytes = encoder.encode(text)
      if (bytes.length > MAX_ORIGINAL_BYTES) throw new Error('原文超过 2 MiB 安全上限')
      const meta = { id, size: bytes.length, checksum: crc32(bytes) }
      const original = { ...meta, compression: 'n', data: toBase64URL(bytes), bytes: bytes.length }
      // The disabled path never invokes the compressor.
      if (!compress) return { original, compressed: null, compressionMs: 0 }
      const started = performance.now()
      const packed = pako.deflateRaw(bytes, { level: 6 })
      return { original, compressed: { ...meta, compression: 'd', data: toBase64URL(packed), bytes: packed.length }, compressionMs: performance.now() - started }
    },
    recover(meta, data) {
      const checksumExpected = meta.checksum
      let checksumActual = null
      try {
        // Validate metadata even when invoked outside the QR parser.
        parseFrame(frameString(meta, 1, 1, data.slice(0, 100) || (meta.compression === 'd' ? 'AA' : '')))
        const packed = fromBase64URL(data)
        const bytes = meta.compression === 'd' ? inflateBounded(pako, packed, { raw: true, limit: meta.size }) : packed
        if (bytes.length !== meta.size || bytes.length > MAX_ORIGINAL_BYTES) throw new Error('原始 UTF-8 字节长度不匹配')
        checksumActual = crc32(bytes)
        if (checksumActual !== checksumExpected) throw new Error('CRC32 校验失败')
        const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
        return { ok: true, text, bytes, checksumExpected, checksumActual, checksumVerified: true }
      } catch (error) {
        return { ok: false, error: error.message, checksumExpected, checksumActual, checksumVerified: false }
      }
    },
  }
}
