import { uploads } from './upload.js'
import { api, ReaderDataSource } from '../adapters/source.js'
import { $, btn, el, row, load, keep, toast } from './ui.js'
import { icon, label } from './icons.js'
import { themes, config, theme } from './style.js'
export const link = (b) => '/?book=' + encodeURIComponent(b.bookId) + '&resume=1'
const pct = (b) => (b.percent * 100).toFixed(1) + '%'
const colors = ['#49685e', '#596980', '#8f6056', '#867354', '#635c70', '#386570']
function jacket(b) {
  const cover = el('div', null, 'cover')
  cover.style.backgroundColor = colors[(parseInt(b.bookId.slice(0, 6), 16) || 0) % colors.length]
  const fallback = () =>
    cover.replaceChildren(el('span', Array.from(b.title).slice(0, 14).join('')), el('i', '拾 阅'))
  if (b.cover) {
    const img = el('img')
    img.loading = 'lazy'
    img.alt = b.title
    img.src = `/api/v1/books/${encodeURIComponent(b.bookId)}/resources/cover`
    img.onerror = fallback
    cover.append(img)
  } else fallback()
  return cover
}
function dialog(title, ...children) {
  $('infoTitle').textContent = title
  $('details').replaceChildren(...children)
  $('info').showModal()
  $('dismiss').onclick = () => $('info').close()
}
async function info(b) {
  const src = new ReaderDataSource(b.bookId)
  dialog(
    b.title,
    el('p', `${b.author || '佚名'} · ${b.kind} · ${pct(b)}`),
    el('small', '导入于 ' + new Date(b.createdAt).toLocaleDateString()),
    btn('管理书签', () => (location.href = link(b) + '&panel=marks')),
    el(
      'small',
      b.kind === 'TXT' ? '重新分章与移出书架请在 Android 本机操作' : '移出书架请在 Android 本机操作',
    ),
  )
  try {
    const toc = await src.getToc()
    if ($('infoTitle').textContent === b.title) $('details').firstChild.append(` · ${toc.length} 章`)
  } catch (e) {
    toast(e.message)
  }
}
export async function shelf() {
  $('library').hidden = false
  if (!$('upload').onclick) uploads(shelf, link)
  $('settings').onclick = () =>
    dialog(
      '书架主题',
      ...Object.entries(themes).map(([key, text]) =>
        btn(
          text,
          () => {
            config.ink = config.paper = ''
            config.theme = key
            keep('layout-v3', config)
            theme()
            $('info').close()
          },
          key === config.theme ? 'selected' : '',
        ),
      ),
    )
  const books = await api('books'),
    sort = $('sort'),
    list = $('shelf'),
    grid = $('grid')
  $('count').replaceChildren('我的书架 ', el('small', books.length + ' 本'))
  sort.selectedIndex = load('sort', 0)
  let rows = load('rows', false)
  const latest = books.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0],
    resume = $('resume')
  resume.replaceChildren()
  if (latest?.updatedAt) {
    const b = latest,
      t = el('div'),
      line = el('div', null, 'meter'),
      fill = el('div')
    fill.style.width = pct(b)
    line.append(fill)
    const listen = btn('继续听书', () => (location.href = link(b) + '&panel=listen'))
    listen.prepend(icon('listen'))
    t.append(
      el(
        'small',
        '上次阅读 · ' +
          new Date(b.updatedAt).toLocaleString('zh-CN', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
      ),
      el('h2', b.title),
      el('small', `${b.author || '佚名'}　${b.chapter || ''} · ${pct(b)}`),
      line,
      row(
        btn('继续阅读', () => (location.href = link(b)), 'accent'),
        listen,
      ),
    )
    const actions = t.lastElementChild
    resume.append(jacket(b), t, actions)
  }
  function render() {
    label(grid, rows ? 'grid' : 'list', rows ? '网格视图' : '列表视图')
    list.classList.toggle('list', rows)
    list.replaceChildren()
    const i = sort.selectedIndex
    keep('sort', i)
    keep('rows', rows)
    books.sort((a, b) =>
      i === 2
        ? a.title.localeCompare(b.title, 'zh')
        : i === 1
          ? b.createdAt - a.createdAt
          : b.updatedAt - a.updatedAt || b.createdAt - a.createdAt,
    )
    if (!books.length) {
      const empty = el('div', null, 'empty')
      empty.append(
        icon('logo'),
        el('h2', '从第一本书开始'),
        el('p', '将 TXT 或 EPUB 拖到这里'),
        btn('选择书籍', () => $('files').click(), 'accent'),
      )
      list.append(empty)
    }
    for (const b of books) {
      const a = el('a', null, 'book'),
        text = el('div')
      a.href = link(b)
      a.title = b.title
      a.oncontextmenu = (e) => {
        e.preventDefault()
        info(b)
      }
      let timer
      a.ontouchstart = () => (timer = setTimeout(() => info(b), 550))
      a.ontouchmove = a.ontouchend = a.ontouchcancel = () => clearTimeout(timer)
      text.append(
        el('b', b.title),
        el('small', `${b.author || b.kind} · ${b.updatedAt ? pct(b) : '未读'}`),
      )
      a.append(jacket(b), text)
      list.append(a)
    }
  }
  grid.onclick = () => {
    rows = !rows
    render()
  }
  sort.onchange = render
  render()
}
