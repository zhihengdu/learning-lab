import { controller } from './speech/controller.js'
import { progress } from './sync/progress.js'
import { connection } from './sync/connection.js'
import { controls } from './reader/controls.js'
import { shelf } from './reader/shelf.js'
import { ReaderDataSource, native } from './adapters/source.js'
import { $, btn, toast } from './reader/ui.js'
import { createFlow } from './engine/FoliateEngine.js'
import { font } from './reader/font.js'
import { config } from './reader/style.js'
const id = new URLSearchParams(location.search).get('book')
async function start() {
  if (!id) {
    const reconnect = connection(() => shelf().catch(reconnect))
    addEventListener('pageshow', (e) => {
      if (e.persisted) shelf().catch(reconnect)
    })
    return shelf().catch(reconnect)
  }
  if (config.font === 'local' && !(await font().catch(() => false))) {
    config.font = 'serif'
    toast('本地字体不可用，已使用系统字体')
  }
  const src = new ReaderDataSource(id)
  let flow, sync, book, toc, p
  const offline = connection(() => {
    if (!flow) return openBook().catch(failed)
    flow.reconnect()
    sync.check()
  })
  async function openBook() {
    try {
      ;[book, toc, p] = await Promise.all([src.getBook(), src.getToc(), src.getProgress()])
    } catch (e) {
      if (native || e.status) throw e
      offline(e)
      return
    }
    document.title = book.title + ' · 拾阅'
    $('title').textContent = book.title
    $('reader').hidden = false
    let speech
    flow = createFlow(
      src,
      book,
      toc,
      (a, now) => {
        if (!speech?.active) sync.write(a, now)
      },
      offline,
    )
    sync = progress(src, p, flow, offline, (a) => {
      speech?.stop(false)
      speech?.restore(a)
    })
    await flow.go(Math.max(0, flow.index(sync.resume.chapterId)), sync.resume)
    speech = controller(flow, toc, sync, sync.resume)
    controls(flow, toc, src, speech)
  }
  await openBook()
}
function failed(e) {
  toast(e.message)
  $('library').hidden = false
  $('shelf').append(btn('返回书架', () => (native ? native.exit() : (location.href = '/'))))
}
start().catch(failed)
