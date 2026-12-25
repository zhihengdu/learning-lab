import { Paginator } from '../vendor/foliate-js/paginator.js'
import { Overlayer } from '../vendor/foliate-js/overlayer.js'
import { adapt } from './BookAdapter.js'
import { position, locate } from './PositionMapper.js'
import { style } from '../reader/style.js'
import { $, toast } from '../reader/ui.js'

export function createFlow(src, book, toc, changed, offline) {
  const data = adapt(src, book, toc),
    view = new Paginator(),
    box = $('viewport')
  box.append(view)
  view.open(data)
  let current = 0,
    ch,
    anchor,
    busy = false,
    layout = 0,
    scrollUntil = 0,
    waiting,
    visibleRange,
    highlightId = 0,
    spoken,
    disposed = false
  const content = () => view.getContents()[0]
  const index = (id) => toc.findIndex((x) => x.chapterId === id)
  function prefetch() {
    if (toc[current + 1]) data.get(current + 1).catch(offline)
  }
  view.addEventListener('create-overlayer', (e) => e.detail.attach(new Overlayer()))
  view.addEventListener('load', (e) => style(view, e.detail.doc, ch))
  view.addEventListener('relocate', ({ detail: { range, index: i, reason } }) => {
    if (
      i !== current ||
      !ch ||
      range.startContainer.ownerDocument?.body?.dataset.chapter !== ch.chapterId
    )
      return
    visibleRange = range
    const point = position(ch, range)
    if (
      !busy &&
      reason === 'scroll' &&
      performance.now() < scrollUntil &&
      !document.hidden &&
      point &&
      (anchor?.chapterId !== point.chapterId ||
        anchor?.blockId !== point.blockId ||
        anchor?.charOffset !== point.charOffset)
    ) {
      anchor = point
      changed(point)
    }
    const pct = (100 * (i + (point?.chapterRatio || 0))) / toc.length
    $('top').dataset.chapter = $('running').textContent = toc[i].title
    $('folio').textContent =
      `${view.scrolled ? `${i + 1} / ${toc.length} 章` : `${view.page} / ${view.pages - 2} 页`}　 ·　${pct.toFixed(1)}%`
    $('progress').value = Math.round(pct * 10)
    if ($('percent')) $('percent').textContent = pct.toFixed(1) + '%'
  })
  function commit() {
    if (visibleRange) {
      anchor = position(ch, visibleRange)
      if (!document.hidden) changed(anchor, true)
    }
  }
  async function go(i, a, user = false) {
    if (busy || !toc[i]) return false
    busy = true
    scrollUntil = 0
    waiting = null
    layout++
    try {
      const next = await data.get(i)
      if (disposed) return false
      current = i
      ch = next
      data.focus(i, ch)
      visibleRange = null
      await view.goTo({ index: i, anchor: (doc) => (a === 1 ? 1 : locate(doc, a)) })
      anchor = a?.blockId ? a : position(ch, visibleRange)
      if (user && !document.hidden) changed(anchor, true)
      prefetch()
      return true
    } catch (e) {
      if (!e.status) waiting = [i, a, user]
      offline(e)
      return false
    } finally {
      busy = false
    }
  }
  async function turn(d) {
    if (busy || !ch) return false
    const edge = view.scrolled
      ? d > 0
        ? view.viewSize - view.end <= 2
        : view.start <= 1
      : d > 0
        ? view.page >= view.pages - 2
        : view.page <= 1
    if (edge) {
      if (!toc[current + d]) {
        toast(d > 0 ? '已到书末' : '已到书首')
        return false
      }
      return go(current + d, d < 0 ? 1 : 0, true)
    }
    busy = true
    layout++
    scrollUntil = 0
    try {
      await (d > 0 ? view.next() : view.prev())
      commit()
      return true
    } finally {
      busy = false
    }
  }
  function reflow() {
    scrollUntil = 0
    const id = ++layout
    requestAnimationFrame(() => {
      if (disposed || layout !== id) return
      if (busy) {
        reflow()
        return
      }
      style(view, content()?.doc, ch)
      view.render()
      if (anchor) view.scrollToAnchor(locate(content().doc, anchor))
      // Trimming leading spaces replaces text nodes. Rebuild the live speech range too.
      if (spoken) paint(...spoken)
    })
  }
  function paint(a, length) {
    const { doc, overlayer } = content()
    overlayer?.remove('voice')
    if (index(a.chapterId) !== current) return
    const range = locate(doc, a, length)
    if (range.getClientRects) overlayer?.add('voice', range, Overlayer.highlight, { color: '#dfa235' })
  }
  async function highlight(a, length, follow) {
    spoken = a ? [a, length] : null
    const token = ++highlightId
    content()?.overlayer?.remove('voice')
    if (!a) return
    if (follow && index(a.chapterId) !== current) {
      if (!(await go(index(a.chapterId), a))) return
    }
    if (token !== highlightId || index(a.chapterId) !== current) return
    const { doc } = content(),
      range = locate(doc, a, length)
    if (!range.getClientRects) return
    if (follow) {
      anchor = a
      scrollUntil = 0
      if (
        !visibleRange?.isPointInRange(range.startContainer, range.startOffset) ||
        !visibleRange?.isPointInRange(range.endContainer, range.endOffset)
      )
        await view.scrollToAnchor(range)
    }
    if (token === highlightId) paint(a, length)
  }
  addEventListener('paperchange', reflow)
  const resize = new ResizeObserver(reflow)
  resize.observe(box)
  style(view)
  addEventListener('pagehide', (e) => {
    if (!e.persisted) {
      disposed = true
      resize.disconnect()
      removeEventListener('paperchange', reflow)
      if (content()) view.destroy()
      data.sections.forEach((s) => s.unload())
    }
  })
  return {
    view,
    go,
    index,
    turn,
    reflow,
    highlight,
    getChapter: data.get,
    visible: () => anchor,
    selected: () => position(ch, content().doc.getSelection().getRangeAt(0)),
    scrollIntent() {
      scrollUntil = performance.now() + 1500
    },
    reconnect() {
      if (waiting) go(...waiting)
      else prefetch()
    },
    get current() {
      return current
    },
    get busy() {
      return busy
    },
    get chapter() {
      return ch
    },
  }
}
