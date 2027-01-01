import { readBarcodes, prepareZXingModule } from 'zxing-wasm/reader'
let ready = null
export function initializeDecoder(wasmBinary) {
  if (!ready) {
    if (!wasmBinary) return Promise.reject(new Error('缺少本地 WASM 数据'))
    ready = prepareZXingModule({ overrides: { wasmBinary, locateFile: path => path }, fireImmediately: true })
    ready.catch(() => { ready = null })
  }
  return ready
}
export const BASE_OPTIONS = {
  formats: ['QRCode'], maxNumberOfSymbols: 1,
  tryHarder: true, tryRotate: true, tryInvert: false, tryDownscale: false,
  tryDenoise: false, binarizer: 'LocalAverage', textMode: 'Plain', characterSet: 'UTF8', returnErrors: false,
}
export async function decodePixels(imageData, options) {
  await initializeDecoder()
  const results = await readBarcodes(imageData, { ...BASE_OPTIONS, ...options })
  const hit = results.find(result => typeof result.text === 'string' && result.text.length > 0 && !result.error)
  return { text: hit?.text ?? null, format: hit?.format ?? null }
}
