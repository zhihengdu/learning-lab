import { $, el, row, btn, toast, load, keep } from './ui.js'
import { layoutPanel, config as c } from './style.js'
import { api, native } from '../adapters/source.js'
import { link } from './shelf.js'
export function controls(flow, toc, src, speech) {
  const tools = $('tools'),
    box = $('viewport'),
    drawer = $('drawer'),
    panel = $('panel'),
    reader = $('reader'),
    wide = matchMedia('(min-width:960px)'),
    view = flow.view
  let hideTimer,
    autoTimer,
    selection,
    drag,
    scrollEnd = 0,
    lastWheel = 0,
    pinned = load('pinned', false),
    sheetId = 0
  function show(on) {
    tools.classList.toggle('quiet', !on)
    clearTimeout(hideTimer)
    if (on && wide.matches)
      hideTimer = setTimeout(() => {
        if (!tools.matches(':focus-within') && !tools.matches(':hover')) show(false)
        else show(true)
      }, 3000)
  }
  function close() {
    sheetId++
    drawer.hidden = true
    reader.classList.remove('catalog', 'docked', 'audio')
    panel.replaceChildren()
    show(false)
  }
  function open(name) {
    sheetId++
    stop()
    show(false)
    $('panelTitle').textContent = name
    drawer.hidden = false
    panel.replaceChildren()
    panel.scrollTop = 0
    reader.classList.add('docked')
    reader.classList.toggle('catalog', name === '目录与书签')
    reader.classList.toggle('audio', name === '听书')
    $('pin').classList.toggle('selected', pinned)
  }
  function stop() {
    clearInterval(autoTimer)
    autoTimer = null
  }
  function manual() {
    stop()
    speech.browse()
  }
  function auto() {
    close()
    stop()
    toast('轻触正文暂停')
    let fraction = 0
    autoTimer = setInterval(
      async () => {
        if (document.hidden || flow.busy) return
        if (c.mode === 'page') {
          if ((await flow.turn(1)) === false) stop()
        } else {
          fraction += c.speed / 25
          const pixels = Math.floor(fraction)
          if (!pixels) return
          fraction -= pixels
          flow.scrollIntent()
          if (view.viewSize - view.end <= 2) {
            if (!(await flow.turn(1))) stop()
          } else view.scrollBy(0, pixels)
        }
      },
      c.mode === 'page' ? c.interval * 1000 : 40,
    )
  }
  async function jump(i, a = null) {
    if (flow.busy) return
    if (!toc[i]) return toast(i < 0 ? '已到书首' : '已到书末')
    stop()
    speech.stop(false)
    if (!(pinned && wide.matches && reader.classList.contains('catalog'))) close()
    if (await flow.go(i, a, true)) focusChapter()
  }
  view.addEventListener('load', () => {
    if (pinned && reader.classList.contains('catalog')) focusChapter()
  })
  function focusChapter() {
    for (const n of panel.querySelectorAll('[data-toc]'))
      n.classList.toggle('selected', +n.dataset.toc === flow.current)
  }
  async function catalog(tab = 0) {
    open('目录与书签')
    const token = sheetId
    panel.append(
      row(
        ...['章节', '书签', '历史'].map((s, i) => btn(s, () => catalog(i), tab === i ? 'selected' : '')),
      ),
    )
    try {
      if (tab === 1) {
        const list = await src.listBookmarks()
        if (token !== sheetId) return
        if (!list.length) panel.append(el('p', '还没有书签'))
        for (const a of list) {
          const n = btn(a.name, () => jump(flow.index(a.chapterId), a), 'truncate')
          panel.append(
            row(
              n,
              btn('移除', async () => {
                try {
                  await src.removeBookmark(a.id)
                  if (token === sheetId) catalog(1)
                } catch (e) {
                  toast(e.message)
                }
              }),
            ),
          )
        }
        return
      }
      if (tab === 2) {
        const list = (await api('books'))
          .filter((b) => b.updatedAt)
          .sort((a, b) => b.updatedAt - a.updatedAt)
        if (token !== sheetId) return
        if (!list.length) panel.append(el('p', '还没有阅读记录'))
        for (const b of list)
          panel.append(
            btn(
              b.title + ' · ' + (b.percent * 100).toFixed(1) + '%',
              () => {
                if (native) native.openBook(b.bookId)
                else location.href = link(b)
              },
              'truncate',
            ),
          )
        return
      }
      let current
      toc.forEach((item, i) => {
        const n = btn(item.title, () => jump(i))
        n.dataset.toc = i
        if (i === flow.current) {
          current = n
          n.className = 'selected'
        }
        panel.append(n)
      })
      if (current) panel.scrollTop = Math.max(0, current.offsetTop - panel.clientHeight / 2)
    } catch (e) {
      toast(e.message)
    }
  }
  $('pin').onclick = () => {
    pinned = !pinned
    keep('pinned', pinned)
    $('pin').classList.toggle('selected', pinned)
  }
  $('toc').onclick = () => catalog()
  $('marks').onclick = () => catalog(1)
  $('history').onclick = () => catalog(2)
  $('close').onclick = close
  for (const [id, title] of Object.entries({ layout: '排版', theme: '主题', mode: '阅读方式' }))
    $(id).onclick = () => {
      open(title)
      layoutPanel(flow.reflow, auto, id)
    }
  $('listen').onclick = () => {
    open('听书')
    speech.panel(panel)
  }
  $('back').onclick = () => (native ? native.exit() : (location.href = '/'))
  $('mark').onclick = () =>
    src
      .addBookmark(flow.visible())
      .then(() => toast('已添加书签'))
      .catch(() => toast('添加失败，请检查连接'))
  $('prev').onclick = () => jump(flow.current - 1)
  $('next').onclick = () => jump(flow.current + 1)
  $('progress').onchange = async (e) => {
    const p = Math.min(0.999999, e.target.value / 1000) * toc.length,
      i = Math.floor(p)
    try {
      const ch = await flow.getChapter(i),
        j = Math.floor((p - i) * ch.blocks.length),
        b = ch.blocks[j]
      jump(i, {
        bookId: ch.bookId,
        contentVersion: ch.contentVersion,
        chapterId: ch.chapterId,
        paragraphIndex: j,
        blockId: b.id,
        charOffset: Math.floor(((p - i) * ch.blocks.length - j) * b.text.length),
      })
    } catch {
      toast('等待重连后跳转')
    }
  }
  async function turn(d) {
    manual()
    show(false)
    const ok = await flow.turn(d)
    focusChapter()
    return ok
  }
  window.turn = turn
  function scroll(d) {
    manual()
    flow.scrollIntent()
    show(false)
    if (flow.busy) return
    if ((d > 0 && view.viewSize - view.end <= 2) || (d < 0 && view.start <= 1)) {
      if (toc[flow.current + d]) turn(d)
    }
  }
  function wheel(e) {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
    const now = performance.now(),
      delta = e.deltaY,
      first = now - scrollEnd > 180
    scrollEnd = now
    if (c.mode === 'scroll') {
      if (first) scroll(Math.sign(delta))
      else flow.scrollIntent()
      return
    }
    e.preventDefault()
    if (first && now - lastWheel > 280 && Math.abs(delta) >= 1) {
      turn(Math.sign(delta))
      lastWheel = now
    }
  }
  async function full() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen()
      else toast('当前浏览器不支持全屏')
    } catch {
      toast('浏览器未允许全屏')
    }
  }
  $('full').onclick = full
  function keydown(e) {
    if (e.key === 'Escape') {
      if (!drawer.hidden) close()
      else if (document.fullscreenElement) full()
      else show(false)
      return
    }
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.repeat ||
      e.isComposing ||
      (e.shiftKey && e.key !== ' ') ||
      e.target.closest?.('input,select,button,textarea,[contenteditable]') ||
      !e.target.ownerDocument.getSelection().isCollapsed
    )
      return
    const key = e.key.toLowerCase()
    if (e.altKey) {
      if (!['arrowup', 'arrowdown'].includes(key)) return
      jump(flow.current + (key === 'arrowup' ? -1 : 1))
    } else if (key === 'f') full()
    else if (key === 't') speech.toggle()
    else if (['pageup', 'arrowleft', 'arrowright', 'pagedown', ' '].includes(key))
      turn(key === 'pageup' || key === 'arrowleft' || (key === ' ' && e.shiftKey) ? -1 : 1)
    else return
    e.preventDefault()
  }
  function edge(e) {
    if (
      e.pointerType === 'mouse' &&
      wide.matches &&
      drawer.hidden &&
      (e.clientY < 75 || e.clientY > innerHeight - 75 || e.clientX < 110 || e.clientX > innerWidth - 110)
    )
      show(true)
  }
  function bind(doc) {
    const root = doc === document ? box : doc
    const xy = (e) => {
      const rect = doc.defaultView.frameElement?.getBoundingClientRect()
      return { x: e.clientX + (rect?.left || 0), y: e.clientY + (rect?.top || 0) }
    }
    doc.addEventListener('keydown', keydown)
    doc.addEventListener('pointermove', (e) => {
      const { x, y } = xy(e)
      edge({ pointerType: e.pointerType, clientX: x, clientY: y })
    })
    root.addEventListener('wheel', wheel, { passive: false })
    root.addEventListener('pointerdown', (e) => {
      const { x, y } = xy(e),
        skip =
          !!autoTimer ||
          !e.isPrimary ||
          e.button !== 0 ||
          !doc.getSelection().isCollapsed ||
          visualViewport?.scale > 1 ||
          (e.pointerType === 'touch' && (x < 22 || x > innerWidth - 22))
      stop()
      drag = { x, y, t: Date.now(), skip }
    })
    root.addEventListener('pointercancel', () => (drag = null))
    root.addEventListener('pointerup', (e) => {
      const start = drag
      drag = null
      if (!start || start.skip || !doc.getSelection().isCollapsed || Date.now() - start.t > 500) return
      const { x, y } = xy(e),
        dx = x - start.x,
        dy = y - start.y
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6 && c.mode === 'page') {
        turn(dx < 0 ? 1 : -1)
        return
      }
      if (Math.abs(dx) + Math.abs(dy) > 10) return
      if (!drawer.hidden && !(pinned && wide.matches && reader.classList.contains('catalog'))) {
        close()
        return
      }
      const v = box.getBoundingClientRect(),
        ratio = (x - v.left) / v.width
      if (ratio < 0.33) turn(-1)
      else if (ratio > 0.67) turn(1)
      else show(tools.classList.contains('quiet'))
    })
    let startY
    root.addEventListener(
      'touchstart',
      (e) => {
        startY = e.touches[0].clientY
      },
      { passive: true },
    )
    root.addEventListener(
      'touchmove',
      (e) => {
        if (c.mode === 'scroll' && e.touches.length === 1) {
          const dy = startY - e.touches[0].clientY
          if (Math.abs(dy) > 36) {
            scroll(Math.sign(dy))
            startY = NaN
          } else flow.scrollIntent()
        }
      },
      { passive: true },
    )
    if (doc !== document)
      doc.addEventListener('selectionchange', () => {
        const sel = doc.getSelection()
        if (sel.rangeCount && !sel.isCollapsed) selection = flow.selected()
        $('from').hidden = sel.isCollapsed || !selection
      })
  }
  bind(document)
  if (view.getContents().length) bind(view.getContents()[0].doc)
  view.addEventListener('load', (e) => {
    $('from').hidden = true
    bind(e.detail.doc)
  })
  $('from').onclick = () => {
    view.getContents()[0].doc.getSelection().removeAllRanges()
    speech.playFrom(selection)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  show(wide.matches)
  const initial = new URLSearchParams(location.search).get('panel')
  if (initial === 'marks') catalog(1)
  else if (initial === 'listen') {
    $('listen').click()
    speech.resume()
  }
  return { close, show }
}
