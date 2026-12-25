import { $, el, row, btn, keep, load } from '../reader/ui.js'
import { native } from '../adapters/source.js'
const uuid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(16).padStart(8, '0')).join('')
export function progress(src, initial, flow, offline, onAccept) {
  let tab = 'android'
  if (!native)
    try {
      tab = sessionStorage.readerTab ||= uuid()
    } catch {
      tab = uuid()
    }
  const key = `pending:${initial.bookId}:${tab}`,
    bar = $('remote')
  let rev = initial.revision,
    remote = null,
    busy = false,
    timer,
    last = 0,
    queued = load(key, null),
    inflight = null
  // Reserve space for the conflict choices without covering the first lines.
  const observer = new ResizeObserver(() => {
    $('reader').style.setProperty('--alert', bar.offsetHeight + 'px')
  })
  observer.observe(bar)
  const resume = queued?.contentVersion === initial.contentVersion ? queued : initial
  function conflict(p) {
    if (p.revision < rev || remote?.revision > p.revision) return
    remote = p
    bar.hidden = false
    if (p.contentVersion !== initial.contentVersion) {
      bar.replaceChildren(
        btn('分章已更新 · 重新打开', () => {
          keep(key, null)
          location.reload()
        }),
      )
      return
    }
    const other = btn('接着另一设备读', async () => {
      const target = remote
      if (flow.busy) return
      onAccept(target)
      if (!(await flow.go(flow.index(target.chapterId), target)) || target !== remote) return
      rev = target.revision
      remote = queued = inflight = null
      keep(key, null)
      bar.hidden = true
    })
    const here = btn('继续本机', () => {
      rev = remote.revision
      remote = inflight = null
      bar.hidden = true
      write(queued || flow.visible(), true)
    })
    bar.replaceChildren(el('span', `另一设备读到第 ${flow.index(p.chapterId) + 1} 章`), row(here, other))
  }
  async function flush() {
    clearTimeout(timer)
    timer = null
    if (busy || remote || !queued) return
    busy = true
    last = Date.now()
    inflight ??= queued
    const sent = inflight
    try {
      const saved = await src.saveProgress(sent)
      // A previous session can have committed a PUT before losing its response.
      // Never rebase later edits on top of another reader's newer revision.
      if (saved.revision < rev) {
        inflight = null
        if (queued === sent) {
          queued = null
          keep(key, null)
        }
        conflict(await src.getProgress())
        return
      }
      rev = Math.max(rev, saved.revision)
      inflight = null
      if (queued === sent) queued = null
      else if (queued) queued = { ...queued, revision: rev, baseRevision: rev }
      keep(key, queued)
    } catch (e) {
      if (e.status === 409) conflict(e.result)
      else offline(e)
      return
    } finally {
      busy = false
    }
    if (queued && !timer) flush()
  }
  function write(a, immediate = false) {
    if (!a?.blockId) return
    queued = { ...a, revision: rev, baseRevision: rev, operationId: uuid() }
    keep(key, queued)
    if (immediate) flush()
    else timer ??= setTimeout(flush, Math.max(0, last + 1000 - Date.now()))
  }
  async function check() {
    if (document.hidden || busy || remote) return
    if (queued && !remote) return flush()
    try {
      const p = await src.getProgress()
      if (!busy && !remote && p.revision > rev) conflict(p)
    } catch (e) {
      offline(e)
    }
  }
  function acceptNative(p) {
    if (!p || p.revision <= rev) return
    rev = p.revision
    if (remote?.revision <= rev) {
      remote = null
      bar.hidden = true
    }
  }
  addEventListener('focus', check)
  addEventListener('pageshow', check)
  addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => (document.hidden ? flush() : check()))
  setInterval(check, 5000)
  if (queued) {
    if (queued.contentVersion !== initial.contentVersion) conflict(initial)
    else flush()
  }
  return {
    resume,
    write,
    flush,
    check,
    acceptNative,
    get revision() {
      return rev
    },
    get pending() {
      return busy || queued || remote
    },
  }
}
