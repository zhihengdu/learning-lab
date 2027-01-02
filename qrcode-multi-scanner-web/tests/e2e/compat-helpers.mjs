import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './helpers.mjs'
export const published = path.resolve(ROOT, '../qrcode-web-shared/test-results/published')
export const fixturesDir = path.resolve(ROOT, '../qrcode-web-shared/test-results/compat-fixtures')
export const fixtures = () => JSON.parse(fs.readFileSync(path.join(fixturesDir, 'manifest.json'))).cases
export async function importImages(page, item, files = item.files) {
  const before = await page.locator('#image-results .image-row').count()
  await page.setInputFiles('#image-input', files.map(file => typeof file === 'string' ? path.join(fixturesDir, file) : file))
  await page.waitForFunction(n => {
    const rows = [...document.querySelectorAll('#image-results .image-result')]
    return rows.length === n && rows.every(row => /已识别|未识别|失败/.test(row.textContent)) && !document.querySelector('#image-input').disabled
  }, before + files.length, { timeout: 60000 })
  const rows = await page.locator('#image-results .image-result').allTextContents()
  if (rows.some(row => !row.includes('已识别'))) throw new Error('E01: ' + rows.join('; '))
}
// Real pixels -> MediaStream -> video capture -> scanner Worker -> business handler.
export function fakeCamera() {
  const canvas = document.createElement('canvas')
  canvas.width = 1280; canvas.height = 1280
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 1280, 1280)
  let stream
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
    getUserMedia: async () => { stream = canvas.captureStream(15); return stream },
    enumerateDevices: async () => [{ kind: 'videoinput', deviceId: 'compat-back', label: 'Back', groupId: 'compat' }],
    addEventListener() {}, removeEventListener() {},
  } })
  window.__showCameraQR = async data => {
    const img = new Image(); img.src = data; await img.decode()
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 1280, 1280)
    ctx.drawImage(img, 140, 140, 1000, 1000)
    stream?.getVideoTracks()[0].requestFrame?.()
  }
}
export const cameraImage = file => 'data:image/png;base64,' + fs.readFileSync(path.join(fixturesDir, file)).toString('base64')
