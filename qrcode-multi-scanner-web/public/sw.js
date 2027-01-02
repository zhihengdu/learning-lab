const scope = self.registration.scope
const prefix = 'qms-web-' + scope + '|'
const version = prefix + '__BUILD_ID__'
const build = __BUILD_META__
const resources = __PRECACHE__
const windows = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => c.url.startsWith(scope))

async function verify(cache) {
  for (const path of Object.keys(resources)) {
    if (!await cache.match(path)) throw new Error('缓存缺少 ' + path)
  }
}
async function install() {
  let path = ''
  try {
    const cache = await caches.open(version)
    for (path of Object.keys(resources)) {
      const response = await fetch(path, { cache: 'reload', integrity: resources[path] })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      await cache.put(path, response)
    }
    await verify(cache)
  } catch (error) {
    for (const client of await windows()) client.postMessage({ installError: path + ' ' + error.message })
    await caches.delete(version)
    throw error
  }
}
// Historical pages cannot acknowledge safe takeover. Never force them to reload.
self.addEventListener('install', event => event.waitUntil(install()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

function ask(client, type) {
  return new Promise(resolve => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => { channel.port1.close(); resolve(null) }, 3500)
    channel.port1.onmessage = ({ data }) => { clearTimeout(timer); channel.port1.close(); resolve(data) }
    client.postMessage({ type, buildId: build.buildId }, [channel.port2])
  })
}
let coordinating = false
async function activateSafely() {
  if (coordinating) return
  coordinating = true
  let clients = []
  try {
    await verify(await caches.open(version))
    clients = await windows()
    const replies = await Promise.all(clients.map(c => ask(c, 'QMS_PREPARE_UPDATE')))
    const current = await windows()
    const unchanged = current.length === clients.length && current.every(c => clients.some(old => old.id === c.id))
    if (!unchanged || replies.some(reply => !reply?.ready)) {
      for (const client of clients) client.postMessage({ type: 'QMS_ABORT_UPDATE', buildId: build.buildId, reason: replies.some(r => r === null) ? '旧窗口未响应，请保存任务后关闭其他旧窗口' : '正在扫码或有未保存数据，任务保存后自动更新' })
      return
    }
    await self.skipWaiting()
  } finally { coordinating = false }
}
async function cleanup() {
  const clients = await windows()
  const replies = await Promise.all(clients.map(c => ask(c, 'QMS_CLIENT_BUILD')))
  if (replies.some(r => r?.buildId !== build.buildId)) return
  for (const key of await caches.keys()) {
    // An older tab may reopen and signal READY while the next build is
    // installing or waiting for a busy tab. Its cache uses this same prefix.
    if (self.registration.installing || self.registration.waiting) return
    if (key.startsWith(prefix) && key !== version) await caches.delete(key)
    // 1.0.0 cached arbitrary same-origin fetches in a scope-less cache.
    // Delete only this project's entries and preserve entries from other paths.
    if (/^qms-web-[a-f0-9]{10}$/.test(key)) {
      const cache = await caches.open(key)
      if (!await cache.match(scope + 'index.html') || !await cache.match(scope + 'manifest.webmanifest')) continue
      for (const req of await cache.keys()) if (req.url.startsWith(scope)) await cache.delete(req)
      if (!(await cache.keys()).length) await caches.delete(key)
    }
  }
}
self.addEventListener('message', event => {
  if (event.data === 'verify' && event.ports.length) {
    event.waitUntil(caches.open(version).then(verify).then(
      () => event.ports[0].postMessage({ ok: true, build }),
      error => event.ports[0].postMessage({ error: error.message }),
    ))
  } else if (event.data?.type === 'QMS_APPLY_UPDATE') {
    event.waitUntil(activateSafely())
  } else if (event.data?.type === 'QMS_CLIENT_READY') {
    event.waitUntil(cleanup())
  }
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const relative = new URL(request.url).pathname.slice(new URL(scope).pathname.length)
  const path = './' + (relative === 'diagnostics/' ? 'diagnostics/index.html' : relative || 'index.html')
  if (relative === 'version.json' && new URL(request.url).searchParams.has('check')) {
    event.respondWith(fetch(request, { cache: 'no-store' }))
    return
  }
  event.respondWith((async () => {
    const cache = await caches.open(version)
    const hit = await cache.match(path)
    if (hit) return hit
    // Content-hashed assets of older clients remain until everyone has reloaded.
    if (relative.startsWith('assets/')) {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== version) {
          const old = await (await caches.open(key)).match(path)
          if (old) return old
        }
      }
    }
    const response = await fetch(request, resources[path] ? { integrity: resources[path] } : {})
    if (response.ok && resources[path]) await cache.put(path, response.clone())
    return response
  })())
})
