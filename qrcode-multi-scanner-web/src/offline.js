export const BUILD = __BUILD_INFO__

export function setupOffline({ isBusy = () => false, lock = () => {}, onChange = () => {} } = {}) {
  const status = document.querySelector('#offline-status')
  const guide = document.querySelector('#install-guide')
  const updateStatus = document.querySelector('#update-status')
  const applyButton = document.querySelector('#btn-apply-update')
  let registration
  const info = { build: BUILD, offlineReady: false, automatic: true, waiting: null, remote: null, lastCheck: null, error: null, checkStatus: 'not-checked' }
  const notify = message => {
    if (message) updateStatus.textContent = message
    document.querySelector('#remote-version').textContent = info.remote ? 'v' + info.remote.appVersion + ' · ' + info.remote.buildId : '尚未联网核实'
    document.querySelector('#sw-state').textContent = navigator.serviceWorker?.controller ? navigator.serviceWorker.controller.state + (registration?.waiting ? ' · 新版等待激活' : registration?.installing ? ' · 新版下载中' : '') : '当前页面未被控制'
    onChange(info)
  }
  document.querySelector('#app-version').textContent = BUILD.appVersion
  document.querySelector('#build-id').textContent = BUILD.buildId
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  document.querySelector('#runtime-environment').textContent = (standalone ? 'PWA · ' : '') + (/Edg\//.test(navigator.userAgent) ? 'Edge' : /Chrome|Chromium/.test(navigator.userAgent) ? 'Chrome' : /Safari/.test(navigator.userAgent) ? 'Safari' : '浏览器')
  document.querySelector('#camera-support').textContent = navigator.mediaDevices?.getUserMedia ? '支持' : '不可用'
  const singleFile = !document.querySelector('link[rel=manifest]') || location.protocol === 'file:'
  if (singleFile) {
    guide.hidden = true; info.offlineReady = true
    status.textContent = '单文件版，资源已内联。'
    notify('单文件版请从正式 Release 下载更新；当前文件可离线运行。')
    return { info, check: async () => notify('单文件版请从正式 Release 下载更新。'), apply: async () => {}, activityChanged() {} }
  }
  if (import.meta.env.DEV || !navigator.serviceWorker || !window.isSecureContext) {
    status.textContent = '离线安装需要 HTTPS 或 localhost 上的生产版本。'
    return { info, check: async () => notify('当前环境不支持 PWA 更新。'), apply: async () => {}, activityChanged() {} }
  }
  const sw = navigator.serviceWorker
  const scope = new URL('./', location.href).href
  const reloadKey = 'qms-update-reload|' + scope
  let pending, lastAttempt = 0, lockTimer, installTimer, reloadStarted = false
  let previousController = sw.controller
  const fail = reason => { info.error = reason; status.textContent = '离线准备失败：' + reason; notify(reason) }
  function unlock() { clearTimeout(lockTimer); lock(false) }
  function message(worker, data, timeout = 5000) {
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel()
      const timer = setTimeout(() => { channel.port1.close(); reject(new Error('Service Worker 响应超时')) }, timeout)
      channel.port1.onmessage = ({ data }) => { clearTimeout(timer); channel.port1.close(); data.ok ? resolve(data) : reject(new Error(data.error || '离线资源校验失败')) }
      worker.postMessage(data, [channel.port2])
    })
  }
  async function verifyActive() {
    const worker = sw.controller
    if (worker?.scriptURL !== scope + 'sw.js') return
    if (worker.state === 'activating') {
      worker.addEventListener('statechange', () => verifyActive().catch(error => fail(error.message)), { once: true })
      return
    }
    if (worker.state !== 'activated') return
    let data
    try { data = await message(worker, 'verify') }
    catch (error) { if (worker === sw.controller) throw error; return }
    if (worker !== sw.controller) return
    if (!data.build) {
      notify('页面已加载新版，仍由历史 Service Worker 控制，正在等待安全更新。')
      return
    }
    if (data.build && data.build.buildId !== BUILD.buildId) {
      info.error = 'E11：页面与 Service Worker 构建不一致，保存当前任务后重新打开。'
      notify(info.error); return
    }
    clearTimeout(installTimer)
    info.offlineReady = true
    if (!registration?.waiting) { info.waiting = null; applyButton.hidden = true }
    status.textContent = '离线资源已就绪，可以断网使用。'
    if (!registration?.waiting && !pending) notify('当前构建离线资源已就绪。')
    worker.postMessage({ type: 'QMS_CLIENT_READY', buildId: BUILD.buildId })
    onChange(info)
  }
  async function apply() {
    const worker = registration?.waiting
    if (!worker) return
    if (isBusy()) { notify('正在扫码或有未保存数据，暂停并复制/导出结果后自动更新。'); return }
    try {
      const data = await message(worker, 'verify')
      if (!data.build) { notify('旧版更新已就绪，请保存任务后关闭本项目所有窗口再打开。'); return }
      // A historical controller can serve the new HTML during takeover. Its
      // waiting worker may already match this page, but still needs activation.
      if (data.build.buildId === BUILD.buildId && info.offlineReady) return
      info.waiting = data.build
      notify('新版资源完整，正在协调其他窗口安全更新……')
      worker.postMessage({ type: 'QMS_APPLY_UPDATE', buildId: data.build.buildId })
    } catch (error) { info.error = error.message; notify('无法应用更新：' + error.message) }
  }
  async function observeWaiting() {
    const worker = registration?.waiting
    if (!worker) return
    try {
      const data = await message(worker, 'verify')
      if (worker !== registration.waiting) return
      if (data.build?.buildId === BUILD.buildId && info.offlineReady) {
        info.waiting = null; applyButton.hidden = true
        notify(info.remote?.buildId === BUILD.buildId ? '已联网核实当前为最新构建：v' + BUILD.appVersion + '（' + BUILD.buildId + '）' : '当前构建离线资源已就绪。')
        return
      }
      info.waiting = data.build || { buildId: 'legacy' }
      applyButton.hidden = false
      notify('新版离线资源已准备完成。')
      await apply()
    } catch (error) { info.error = error.message; notify('新版尚未就绪：' + error.message) }
  }
  function watch(worker) {
    if (!worker) return
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') observeWaiting()
      if (worker.state === 'redundant') notify('新版下载或校验失败，保留当前离线版本。')
    })
  }
  async function check({ manual = false } = {}) {
    if (pending) return pending
    if (!manual && (document.hidden || Date.now() - lastAttempt < 30000)) return
    if (!navigator.onLine) { info.checkStatus = 'offline'; notify('当前离线，无法检查远端版本。当前版本：' + BUILD.appVersion); return }
    lastAttempt = Date.now()
    pending = (async () => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 15000)
      try {
        info.checkStatus = 'checking'
        notify('正在联网检查版本……')
        const response = await fetch(new URL('version.json?check=' + Date.now(), scope), { cache: 'no-store', signal: controller.signal })
        if (!response.ok) throw new Error('版本查询 HTTP ' + response.status)
        const remote = await response.json()
        if (typeof remote.buildId !== 'string' || !remote.appVersion || !Array.isArray(remote.protocolVersions) || !remote.commit) throw new Error('远端版本信息无效')
        info.remote = remote; info.lastCheck = new Date().toISOString(); info.error = null
        info.checkStatus = remote.buildId === BUILD.buildId ? 'current' : 'update-found'
        if (!registration) throw new Error('Service Worker 尚未注册')
        await registration.update()
        if (registration.waiting) await observeWaiting()
        else if (registration.installing) notify('发现构建 ' + remote.buildId + '，正在完整下载离线资源……')
        else if (remote.buildId === BUILD.buildId) notify('已联网核实当前为最新构建：v' + remote.appVersion + '（' + remote.buildId + '）')
        else notify('远端构建 ' + remote.buildId + ' 已发现，等待浏览器准备更新；当前继续使用已安装版本。')
      } catch (error) {
        info.checkStatus = navigator.onLine ? 'failed' : 'offline'
        info.error = error.message
        notify((navigator.onLine ? '检查更新失败：' + error.message : '当前离线，无法检查远端版本。') + ' 保留当前离线版本。')
      } finally { clearTimeout(timer); pending = null; onChange(info) }
    })()
    return pending
  }
  sw.addEventListener('message', event => {
    if (event.source?.scriptURL !== scope + 'sw.js') return
    const data = event.data
    if (data?.installError) { notify('新版下载失败：' + data.installError + '；保留当前离线版本。'); if (!info.offlineReady) fail(data.installError) }
    if (data?.type === 'QMS_CLIENT_BUILD') event.ports[0]?.postMessage({ buildId: BUILD.buildId })
    if (data?.type === 'QMS_PREPARE_UPDATE') {
      const ready = !isBusy()
      if (ready) { lock(true); clearTimeout(lockTimer); lockTimer = setTimeout(unlock, 15000) }
      event.ports[0]?.postMessage({ ready, buildId: BUILD.buildId })
    }
    if (data?.type === 'QMS_ABORT_UPDATE') { unlock(); notify(data.reason) }
  })
  sw.addEventListener('controllerchange', async () => {
    const changed = previousController && previousController !== sw.controller
    previousController = sw.controller
    if (changed && !reloadStarted) {
      try {
        const data = await message(sw.controller, 'verify')
        if (data.build && data.build.buildId !== BUILD.buildId && !isBusy()) {
          let repeated = false
          try { repeated = sessionStorage.getItem(reloadKey) === data.build.buildId } catch {}
          if (!repeated) {
            reloadStarted = true
            try { sessionStorage.setItem(reloadKey, data.build.buildId) } catch {}
            location.reload(); return
          }
          notify('已阻止重复刷新，请保存任务后重新打开。')
        }
      } catch (error) { notify(error.message) }
    }
    unlock(); verifyActive().catch(error => fail(error.message))
  })
  installTimer = setTimeout(() => { if (!info.offlineReady) fail('等待安装或缓存校验超时，请检查网络和存储空间。') }, 90000)
  sw.register('./sw.js', { scope, updateViaCache: 'none' }).then(reg => {
    registration = reg
    reg.addEventListener('updatefound', () => watch(reg.installing)); watch(reg.installing)
    verifyActive().catch(error => fail(error.message))
    observeWaiting(); check()
  }).catch(error => fail(error.message))
  const resume = () => { if (!document.hidden) { check(); if (registration?.waiting) apply() } }
  document.addEventListener('visibilitychange', resume)
  window.addEventListener('pageshow', resume)
  window.addEventListener('online', () => { lastAttempt = 0; resume() })
  return { info, check, apply, activityChanged: () => { if (registration?.waiting && !isBusy()) apply() } }
}
