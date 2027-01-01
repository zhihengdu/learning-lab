import DecodeWorker from './decode.worker.js?worker&inline'
import wasmBase64 from 'virtual:zxing-wasm-binary'
import { initializeDecoder, decodePixels } from './decode-engine.js'
function wasmBytes() {
  const binary = atob(wasmBase64)
  return Uint8Array.from(binary, ch => ch.charCodeAt(0))
}

// One decoder / one in-flight image. file:// WebKit can reject inline Workers;
// that environment uses the same engine and local WASM on the main thread.
export class Scanner {
  constructor() {
    this.worker = null
    this.seq = 0
    this.pending = new Map()
    this.ready = null
    this.busy = false
    this.mainThread = false
    this.closed = false
    try {
      this.worker = new DecodeWorker()
      this.worker.addEventListener('message', event => this.#onMessage(event.data))
      this.worker.addEventListener('error', event => {
        event.preventDefault()
        for (const { reject } of this.pending.values()) reject(new Error(event.message || '解码 Worker 出错'))
        this.pending.clear()
        this.worker?.terminate()
        this.worker = null
        this.ready = null
        this.mainThread = true
      })
    } catch { this.mainThread = true }
  }
  #onMessage(msg) {
    const entry = this.pending.get(msg?.id)
    if (!entry) return
    this.pending.delete(msg.id)
    if (msg.type === 'error') entry.reject(new Error(msg.message || '解码失败'))
    else if (msg.type === 'ready') entry.resolve(true)
    else if (msg.type === 'result') entry.resolve({ text: msg.text, format: msg.format, ms: msg.ms })
  }
  init() {
    if (this.closed) return Promise.reject(new Error('解码器已关闭'))
    if (this.ready) return this.ready
    const workerReady = this.worker ? new Promise((resolve, reject) => {
      const id = ++this.seq
      const timeout = setTimeout(() => { this.pending.delete(id); reject(new Error('Worker 初始化超时')) }, 12000)
      this.pending.set(id, { resolve: value => { clearTimeout(timeout); resolve(value) }, reject: error => { clearTimeout(timeout); reject(error) } })
      const bytes = wasmBytes()
      this.worker.postMessage({ type: 'init', id, wasmBinary: bytes.buffer }, [bytes.buffer])
    }) : Promise.reject(new Error('Worker 不可用'))
    this.ready = workerReady.catch(async error => {
      if (this.closed) throw error
      this.worker?.terminate(); this.worker = null
      this.mainThread = true
      await initializeDecoder(wasmBytes())
      return true
    })
    return this.ready
  }
  get isBusy() { return this.busy }
  async decode(imageData, options) {
    if (this.busy) return { text: null, format: null, ms: 0 }
    this.busy = true
    try {
      await this.init()
      if (!this.worker) {
        const started = performance.now()
        const result = await decodePixels(imageData, options)
        return { ...result, ms: performance.now() - started }
      }
      return await new Promise((resolve, reject) => {
        const id = ++this.seq
        this.pending.set(id, { resolve, reject })
        const buffer = imageData.data.buffer
        this.worker.postMessage({ type: 'decode', id, width: imageData.width, height: imageData.height, data: buffer, options }, [buffer])
      })
    } finally { this.busy = false }
  }
  destroy() {
    this.closed = true
    this.worker?.terminate()
    this.worker = null
    for (const { reject } of this.pending.values()) reject(new Error('解码器已关闭'))
    this.pending.clear()
    this.ready = null
    this.busy = false
  }
}
