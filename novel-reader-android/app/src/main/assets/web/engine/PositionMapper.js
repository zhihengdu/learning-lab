const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
const graphemes =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null
export function safe(text, n) {
  n = clamp(n, 0, text.length)
  if (!n || n === text.length) return n
  if (graphemes) return graphemes.segment(text).containing(n).index
  while (
    n > 0 &&
    (/[\uDC00-\uDFFF\u200d\uFE0F\p{M}]/u.test(text[n]) ||
      text[n - 1] === '\u200d' ||
      /[\u{1F3FB}-\u{1F3FF}]/u.test(text.slice(n, n + 2)))
  )
    n--
  return n
}
export function position(ch, range) {
  const node = range.startContainer
  const element = node.nodeType === 3 ? node.parentElement : node
  const i = +(element.dataset.index ?? 0),
    b = ch.blocks[i]
  if (!b) return null
  const k = safe(b.text, node.nodeType === 3 ? range.startOffset + (+element.dataset.cut || 0) : 0)
  return {
    bookId: ch.bookId,
    contentVersion: ch.contentVersion,
    chapterId: ch.chapterId,
    blockId: b.id,
    paragraphIndex: i,
    charOffset: k,
    anchorText: b.text.slice(k, safe(b.text, k + 40)),
    chapterRatio: (i + k / Math.max(b.text.length, 1)) / ch.blocks.length,
    mode: 'read',
  }
}
export function locate(doc, a, length = 1) {
  if (!a?.blockId && !a?.anchorText && !a?.paragraphIndex && !a?.charOffset) return 0
  let n = a.blockId && doc.querySelector(`[data-block-id="${CSS.escape(a.blockId)}"]`),
    offset = a.charOffset || 0
  if (!n && a.anchorText) {
    n = [...doc.querySelectorAll('[data-index]')].find((x) => x.textContent.includes(a.anchorText))
    if (n) offset = n.textContent.indexOf(a.anchorText) + Number(n.dataset.cut || 0)
  }
  n ??= doc.querySelector(`[data-index="${Number(a.paragraphIndex)}"]`)
  if (!n) return a.chapterRatio || 0
  if (!n.firstChild?.data) return n
  const text = n.firstChild,
    cut = Number(n.dataset.cut || 0),
    range = doc.createRange()
  const start = safe(text.data, Math.min(text.length - 1, offset - cut))
  range.setStart(text, start)
  range.setEnd(text, Math.min(text.length, Math.max(start + 1, offset + length - cut)))
  return range
}
