import { frameString, MAX_PARTS, MAX_ORIGINAL_BYTES, encoder } from './protocol.js'

export const MODES = {
  stable: { label: '稳定', maxVersion: 20, ecc: 'Q' },
  balanced: { label: '均衡', maxVersion: 25, ecc: 'M' },
  high: { label: '高容量', maxVersion: 35, ecc: 'M' },
}
// Explicit byte mode keeps capacity accounting identical to image generation.
export const segments = text => [{ data: text, mode: 'byte' }]
export function splitPlain(text, maxBytes = 1200) {
  const parts = []
  let part = '', size = 0
  for (const ch of text) {
    const bytes = encoder.encode(ch).length
    if (size + bytes > maxBytes && part) { parts.push(part); part = ''; size = 0 }
    part += ch; size += bytes
  }
  if (part || !parts.length) parts.push(part)
  return parts
}
export function createPlanner(QRCode, protocol) {
  const capacities = new Map()
  function capacity(mode) {
    const key = mode.maxVersion + mode.ecc
    if (capacities.has(key)) return capacities.get(key)
    let lo = 1, hi = 2953, best = 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      try { QRCode.create(segments('a'.repeat(mid)), { version: mode.maxVersion, errorCorrectionLevel: mode.ecc }); best = mid; lo = mid + 1 }
      catch { hi = mid - 1 }
    }
    capacities.set(key, best)
    return best
  }
  function pack(candidate, mode) {
    let frameCapacity = capacity(mode)
    for (;;) {
      // Use largest allowed indices to reserve an upper bound for all headers.
      const overhead = frameString(candidate, MAX_PARTS, MAX_PARTS, '').length
      const payloadCapacity = frameCapacity - overhead
      if (payloadCapacity < 32) throw new Error('无法生成二维码：容量不足')
      const total = Math.max(1, Math.ceil(candidate.data.length / payloadCapacity))
      if (total > MAX_PARTS) throw new Error('分片数量超过安全上限')
      const frames = Array.from({ length: total }, (_, i) => frameString(candidate, i + 1, total, candidate.data.slice(i * payloadCapacity, (i + 1) * payloadCapacity)))
      try {
        const versions = frames.map(text => {
          const qr = QRCode.create(segments(text), { errorCorrectionLevel: mode.ecc })
          if (qr.version > mode.maxVersion) throw new Error('容量超限')
          return qr.version
        })
        return { frames, versions, maxVersion: Math.max(...versions), ecc: mode.ecc, encodedBytes: candidate.data.length, protocolBytes: frames.reduce((n, f) => n + f.length, 0) - candidate.data.length, compression: candidate.compression, payloadBytes: candidate.bytes }
      } catch (error) {
        frameCapacity = Math.floor(frameCapacity * 0.9)
        if (frameCapacity < 100) throw new Error('二维码生成失败：' + error.message)
      }
    }
  }
  return function plan(text, { smart = true, legacy = false, mode: modeName = 'balanced', id } = {}) {
    const mode = MODES[modeName]
    if (!mode) throw new Error('未知容量模式')
    const originalBytes = encoder.encode(text).length
    if (originalBytes > MAX_ORIGINAL_BYTES) throw new Error('原文超过 2 MiB 安全上限')
    if (legacy) {
      // Keep historical 1200-byte maximum, optionally reduce for a stable mode.
      let cap = Math.min(1200, capacity(mode))
      for (;;) {
        const frames = splitPlain(text, cap)
        try {
          const versions = frames.map(f => QRCode.create(f || segments(' '), { errorCorrectionLevel: mode.ecc }).version)
          if (versions.some(v => v > mode.maxVersion)) throw new Error('容量超限')
          return { frames, versions, maxVersion: Math.max(...versions), ecc: mode.ecc, originalBytes, compressedBytes: null, encodedBytes: originalBytes, protocolBytes: 0, baselineCount: frames.length, compression: 'n', legacy: true, compressionMs: 0 }
        } catch (error) { cap = Math.floor(cap * 0.9); if (cap < 100) throw error }
      }
    }
    const candidates = protocol.candidates(text, { compress: smart, ...(id ? { id } : {}) })
    const original = pack(candidates.original, mode)
    // Validate both real matrix candidates, including protocol overhead.
    const compressed = candidates.compressed ? pack(candidates.compressed, mode) : null
    const chosen = compressed && (compressed.frames.length < original.frames.length || (compressed.frames.length === original.frames.length && compressed.maxVersion < original.maxVersion)) ? compressed : original
    return { ...chosen, originalBytes, compressedBytes: candidates.compressed?.bytes ?? null, baselineCount: original.frames.length, rawCount: original.frames.length, compressedCount: compressed?.frames.length ?? original.frames.length, legacy: false, compressionMs: candidates.compressionMs }
  }
}
