import { initializeDecoder, decodePixels } from './decode-engine.js'
// WASM is embedded once in the main bundle and transferred during initialization.
let chain = Promise.resolve()
self.onmessage = ({ data: msg }) => {
  if (!msg || !['init', 'decode'].includes(msg.type)) return
  chain = chain.then(async () => {
    if (msg.type === 'init') {
      await initializeDecoder(new Uint8Array(msg.wasmBinary))
      self.postMessage({ type: 'ready', id: msg.id })
      return
    }
    const started = performance.now()
    const result = await decodePixels({ width: msg.width, height: msg.height, data: new Uint8Array(msg.data) }, msg.options)
    self.postMessage({ type: 'result', id: msg.id, ...result, ms: performance.now() - started })
  }).catch(error => self.postMessage({ type: 'error', id: msg.id, message: error.message || String(error) }))
}
