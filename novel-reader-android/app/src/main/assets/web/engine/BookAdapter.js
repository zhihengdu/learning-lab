// Only text and known image resources cross the book/document boundary.
function chapterDocument(ch, source, txt) {
  const doc = document.implementation.createHTMLDocument('')
  doc.documentElement.lang = 'zh-CN'
  const policy = doc.createElement('meta')
  policy.httpEquiv = 'Content-Security-Policy'
  policy.content = `default-src 'none';script-src 'none';style-src 'unsafe-inline';img-src ${location.origin};font-src blob:;base-uri 'none'`
  doc.head.prepend(policy)
  doc.body.dataset.chapter = ch.chapterId
  if (ch.blocks[0]?.type !== 'heading') {
    const h = doc.createElement('h1')
    h.textContent = ch.title
    doc.body.append(h)
  }
  const candidate = (b) =>
    b?.type === 'paragraph' &&
    b.text.length >= 24 &&
    b.text.length <= 90 &&
    !/^[\s「“『《]|[。！？；：”」』…!?]$/u.test(b.text)
  const wrapped = (i) =>
    [i - 1, i, i + 1].every(
      (j) => candidate(ch.blocks[j]) && ch.blocks[j].text.length === ch.blocks[i].text.length,
    )
  ch.blocks.forEach((b, i) => {
    const n = doc.createElement({ heading: 'h1', image: 'img', separator: 'div' }[b.type] || 'p')
    n.dataset.blockId = b.id
    n.dataset.index = i
    if (b.type === 'image') {
      n.src = new URL(source.resource(b.resourceId), location.origin).href
      n.alt = b.text || '插图'
      if (b.width && b.height) {
        n.width = b.width
        n.height = b.height
      }
    } else if (b.type === 'separator') n.className = 'blank'
    else {
      n.textContent = b.text
      if (/^l\d+-[1-9]/.test(b.id)) n.classList.add('continued')
      if (txt && candidate(b) && (wrapped(i - 1) || wrapped(i) || wrapped(i + 1)))
        n.classList.add('wrapped')
    }
    doc.body.append(n)
  })
  return doc
}
export function adapt(source, book, toc) {
  const cache = new Map(),
    pending = new Map()
  let center = 0,
    preview
  async function get(i) {
    if (cache.has(i)) return cache.get(i)
    if (preview?.i === i) return preview.ch
    if (!pending.has(i))
      pending.set(
        i,
        source
          .getChapter(toc[i].chapterId)
          .then((ch) => {
            if (ch.contentVersion !== book.contentVersion)
              throw Object.assign(Error('分章已变化，请重新打开'), { status: 409 })
            if (Math.abs(i - center) <= 1) cache.set(i, ch)
            else preview = { i, ch }
            return ch
          })
          .finally(() => pending.delete(i)),
      )
    return pending.get(i)
  }
  function focus(i, ch) {
    center = i
    preview = null
    cache.set(i, ch)
    for (const j of cache.keys()) if (Math.abs(j - i) > 1) cache.delete(j)
  }
  const sections = toc.map(({ chapterId: id, chars }, i) => {
    let url
    const createDocument = async () => chapterDocument(await get(i), source, book.kind === 'TXT')
    return {
      id,
      size: chars,
      linear: 'yes',
      createDocument,
      async load() {
        if (!url) {
          const doc = await createDocument()
          url = URL.createObjectURL(
            new Blob(['<!doctype html>', doc.documentElement.outerHTML], {
              type: 'text/html;charset=utf-8',
            }),
          )
        }
        return url
      },
      unload() {
        if (url) URL.revokeObjectURL(url)
        url = null
      },
    }
  })
  return {
    get,
    focus,
    sections,
    dir: 'ltr',
    metadata: { title: book.title, author: book.author },
    toc: toc.map((x) => ({ label: x.title, href: x.chapterId })),
  }
}
