import QRCode from 'qrcode'
import PlanWorker from './plan.worker.js?worker&inline'
import { planTransfer } from './transfer.js'
import { segments } from '../../qrcode-web-shared/planner.js'
import { MAX_ORIGINAL_BYTES } from '../../qrcode-web-shared/protocol.js'

const $ = id => document.getElementById(id)
const els = Object.fromEntries(['text-input', 'char-count', 'byte-size', 'status-line', 'btn-generate', 'btn-clipboard', 'btn-clear', 'control-panel', 'orig-size', 'chunk-total', 'btn-prev', 'btn-play', 'btn-next', 'chunk-index', 'chunk-total-2', 'placeholder', 'qr-display', 'qr-image', 'qr-index', 'qr-total', 'progress-fill', 'btn-export', 'smart-compression', 'legacy-mode', 'capacity-mode', 'transfer-stats', 'btn-copy', 'compat-note'].map(id => [id, $(id)]))
const SETTINGS_KEY = 'qrt-web-options-v1'
function readSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {} } catch { return {} }
}
const saved = readSettings()
els['smart-compression'].checked = saved.smart !== false
els['legacy-mode'].checked = saved.legacy === true
els['capacity-mode'].value = ['stable', 'balanced', 'high'].includes(saved.mode) ? saved.mode : 'balanced'
const state = { chunks: [], plan: null, index: 0, isPlaying: false, playSpeed: 1000, qrSize: 500, playTimer: null, job: 0, view: 0, worker: null, cancel: null, cache: new Map(), exactSource: null }
const speedBtns = [...document.querySelectorAll('.speed-btn[data-speed]')]
const sizeBtns = [...document.querySelectorAll('.speed-btn[data-size]')]
const normalizeLines = text => text.replace(/\r\n?/g, '\n')
function sourceText() {
  return state.exactSource !== null && normalizeLines(state.exactSource) === els['text-input'].value ? state.exactSource : els['text-input'].value
}
function formatSize(bytes) {
  if (bytes == null) return '未执行'
  if (bytes < 1024) return bytes + ' B'
  return (bytes / 1024).toFixed(2) + ' KiB (' + bytes + ' B)'
}
function setStatus(msg) { els['status-line'].textContent = msg }
function stopPlay() {
  state.isPlaying = false
  clearInterval(state.playTimer)
  state.playTimer = null
  renderPanel()
}
function prevChunk() {
  if (state.index > 0) { state.index--; renderViewer(); renderPanel() }
}
function nextChunk() {
  if (state.index < state.chunks.length - 1) { state.index++; renderViewer(); renderPanel() }
}
function togglePlay() {
  if (state.isPlaying) return stopPlay()
  if (state.chunks.length <= 1) return
  state.isPlaying = true
  state.playTimer = setInterval(() => {
    state.index = (state.index + 1) % state.chunks.length
    renderViewer(); renderPanel()
  }, state.playSpeed)
  renderPanel()
}
async function renderViewer() {
  const view = ++state.view
  if (!state.chunks.length) { els.placeholder.hidden = false; els['qr-display'].hidden = true; return }
  const index = state.index
  const key = index + ':' + state.qrSize
  try {
    let dataURL = state.cache.get(key)
    if (!dataURL) {
      const text = state.chunks[index]
      dataURL = await QRCode.toDataURL(state.plan.legacy ? text : segments(text), { errorCorrectionLevel: state.plan.ecc, margin: 4, width: state.qrSize, color: { dark: '#000000', light: '#ffffff' } })
      if (view !== state.view) return
      state.cache.set(key, dataURL)
      while (state.cache.size > 3) state.cache.delete(state.cache.keys().next().value)
    }
    if (view !== state.view) return
    els['qr-image'].src = dataURL
    els.placeholder.hidden = true
    els['qr-display'].hidden = false
    els['qr-index'].textContent = index + 1
    els['qr-total'].textContent = state.chunks.length
    els['progress-fill'].style.width = ((index + 1) / state.chunks.length) * 100 + '%'
  } catch (error) {
    if (view !== state.view) return
    stopPlay()
    els['qr-display'].hidden = true
    setStatus('二维码图片生成失败：' + error.message)
  }
}
function renderPanel() {
  const total = state.chunks.length
  els['control-panel'].hidden = total === 0
  els['orig-size'].textContent = formatSize(state.plan?.originalBytes ?? 0)
  els['chunk-total'].textContent = total
  els['chunk-total-2'].textContent = total
  els['chunk-index'].textContent = state.index + 1
  els['btn-prev'].disabled = state.index === 0
  els['btn-next'].disabled = state.index >= total - 1
  els['btn-play'].textContent = state.isPlaying ? '⏸ 暂停' : '▶ 播放'
  els['btn-play'].disabled = total <= 1 && !state.isPlaying
  for (const btn of speedBtns) btn.classList.toggle('active', Number(btn.dataset.speed) === state.playSpeed)
  for (const btn of sizeBtns) btn.classList.toggle('active', Number(btn.dataset.size) === state.qrSize)
}
function invalidate() {
  state.job++
  state.worker?.terminate()
  state.worker = null
  state.cancel?.()
  state.cancel = null
  stopPlay()
  state.chunks = []; state.plan = null; state.index = 0; state.cache.clear()
  renderViewer(); renderPanel()
  els['btn-generate'].disabled = false
}
function updateStats() {
  invalidate()
  const source = sourceText()
  els['char-count'].textContent = source.length
  els['byte-size'].textContent = new TextEncoder().encode(source).length
  setStatus(source ? '文本已更新，请生成二维码' : '')
}
function options() {
  return { smart: els['smart-compression'].checked && !els['legacy-mode'].checked, legacy: els['legacy-mode'].checked, mode: els['capacity-mode'].value }
}
function updateOptions() {
  invalidate()
  const opts = options()
  els['smart-compression'].disabled = opts.legacy
  els['compat-note'].textContent = opts.legacy ? '旧版兼容：不执行压缩，输出历史纯文本；请按顺序扫码。' : '新版 QRT/1 需新版接收端；旧扫码程序不能自动解压。'
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...opts, smart: els['smart-compression'].checked })) } catch { /* Private mode */ }
}
function runPlan(text, opts) {
  return new Promise((resolve, reject) => {
    let settled = false, fallbackStarted = false
    const fallback = () => {
      if (settled || fallbackStarted) return
      fallbackStarted = true
      state.worker?.terminate(); state.worker = null
      setStatus('当前环境无法使用 Worker，正在本地处理，请稍候…')
      setTimeout(() => { if (!settled) { try { finish(planTransfer(text, opts)) } catch (error) { finish(null, error) } } }, 0)
    }
    const finish = (result, error) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      state.worker?.terminate(); state.worker = null; state.cancel = null
      if (error) reject(error); else resolve(result)
    }
    const timeout = setTimeout(fallback, 120000)
    state.cancel = () => finish(null, new Error('任务已取消'))
    try {
      state.worker = new PlanWorker()
      state.worker.onmessage = ({ data }) => finish(data.plan, data.error ? new Error(data.error) : null)
      state.worker.onerror = event => { event.preventDefault(); fallback() }
      state.worker.postMessage({ text, options: opts })
    } catch { fallback() }
  })
}
function renderStats(plan) {
  const savedBytes = plan.compressedBytes == null ? 0 : plan.originalBytes - plan.compressedBytes
  const items = [
    ['压缩后数据', formatSize(plan.compressedBytes)],
    ['实际编码后', formatSize(plan.encodedBytes)],
    ['协议开销', formatSize(plan.protocolBytes)],
    ['压缩率 / 节省字节', plan.compressedBytes == null ? '未执行压缩' : (plan.originalBytes ? (plan.compressedBytes / plan.originalBytes * 100).toFixed(1) + '%' : '不适用（空文本）') + ' / ' + savedBytes + ' B'],
    ['压缩前二维码', plan.baselineCount + ' 张'],
    ['优化后 / 减少', plan.frames.length + ' 张 / ' + (plan.baselineCount - plan.frames.length) + ' 张'],
    ['实际采用', plan.legacy ? '旧版纯文本（无压缩）' : plan.compression === 'd' ? 'raw DEFLATE · level 6 / Base64URL' : '无压缩 / Base64URL（关闭或无数量/密度收益）'],
    ['二维码版本 / 纠错', 'V' + Math.min(...plan.versions) + '–V' + plan.maxVersion + ' / ' + plan.ecc],
  ]
  els['transfer-stats'].replaceChildren(...items.map(([label, value]) => {
    const row = document.createElement('div')
    row.textContent = label + '：' + value
    return row
  }))
}
async function handleGenerate() {
  invalidate()
  const job = state.job
  const source = sourceText()
  if (new TextEncoder().encode(source).length > MAX_ORIGINAL_BYTES) { setStatus('原文超过 2 MiB 安全上限'); return }
  if (!source && options().legacy) { setStatus('旧版纯文本二维码无法表示空文本，请关闭旧版模式'); return }
  els['btn-generate'].disabled = true
  setStatus('正在分析压缩与实际二维码容量…')
  try {
    const plan = await runPlan(source, options())
    if (job !== state.job) return
    state.plan = plan; state.chunks = plan.frames; state.index = 0
    await renderViewer()
    if (job !== state.job) return
    renderPanel(); renderStats(plan)
    if (!els['qr-display'].hidden) setStatus('已生成 ' + plan.frames.length + ' 张二维码；' + (plan.compression === 'd' ? '已采用智能压缩' : '未采用压缩'))
  } catch (error) { if (job === state.job) setStatus('处理失败：' + error.message) }
  finally { if (job === state.job) els['btn-generate'].disabled = false }
}
async function handleLoadClipboard() {
  try {
    const text = await navigator.clipboard.readText()
    state.exactSource = text
    els['text-input'].value = text
    updateStats()
    setStatus('已读取原始文本（保留换行）；' + formatSize(new TextEncoder().encode(text).length))
  } catch { setStatus('浏览器限制剪贴板读取，请直接粘贴文本') }
}
async function copyOriginal() {
  try { await navigator.clipboard.writeText(sourceText()); setStatus('原始文本已复制') }
  catch {
    els['text-input'].focus(); els['text-input'].select()
    let copied = false
    try { copied = document.execCommand('copy') } catch { /* Manual selection remains available. */ }
    setStatus(copied ? '已复制' : '请长按或按 Ctrl/Cmd+C 手动复制所选文本')
  }
}
function setSpeed(speed) {
  const playing = state.isPlaying
  stopPlay(); state.playSpeed = speed
  if (playing) togglePlay()
  renderPanel()
}
function setSize(size) { state.qrSize = size; state.cache.clear(); renderViewer(); renderPanel() }
async function exportPng() {
  if (!state.chunks.length || els['qr-display'].hidden) return
  const a = document.createElement('a')
  a.href = els['qr-image'].src
  a.download = 'transfer-' + String(state.index + 1).padStart(3, '0') + '.png'
  a.click()
  setStatus('已请求保存 PNG；若系统未下载，可长按二维码保存或分享')
}
els['text-input'].addEventListener('input', updateStats)
// Capture clipboard bytes before textarea normalizes Windows CRLF to LF.
els['text-input'].addEventListener('paste', event => {
  const raw = event.clipboardData?.getData('text/plain')
  const input = els['text-input']
  if (raw != null && input.selectionStart === 0 && input.selectionEnd === input.value.length) {
    event.preventDefault(); state.exactSource = raw; input.value = raw; updateStats()
  }
})
els['btn-generate'].addEventListener('click', handleGenerate)
els['btn-clipboard'].addEventListener('click', handleLoadClipboard)
els['btn-copy'].addEventListener('click', copyOriginal)
els['btn-clear'].addEventListener('click', () => { state.exactSource = null; els['text-input'].value = ''; updateStats() })
els['btn-prev'].addEventListener('click', prevChunk)
els['btn-next'].addEventListener('click', nextChunk)
els['btn-play'].addEventListener('click', togglePlay)
els['btn-export'].addEventListener('click', exportPng)
for (const btn of speedBtns) btn.addEventListener('click', () => setSpeed(Number(btn.dataset.speed)))
for (const btn of sizeBtns) btn.addEventListener('click', () => setSize(Number(btn.dataset.size)))
for (const id of ['smart-compression', 'legacy-mode', 'capacity-mode']) els[id].addEventListener('change', updateOptions)
document.addEventListener('keydown', event => {
  if (event.target.matches('textarea, input, select') || state.chunks.length <= 1) return
  if (event.key === 'ArrowLeft') prevChunk()
  if (event.key === 'ArrowRight') nextChunk()
})
window.addEventListener('pagehide', () => { stopPlay(); invalidate() })
updateOptions(); renderViewer(); renderPanel()
