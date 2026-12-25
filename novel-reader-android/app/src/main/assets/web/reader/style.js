import { font, face } from './font.js'
import { $, toast, el, btn, row, select, range, toggle, load, keep } from './ui.js'
const desktop = matchMedia('(min-width:960px)'),
  dark = matchMedia('(prefers-color-scheme: dark)')
const defaults = {
  size: desktop.matches ? 21 : 19,
  leading: 1.9,
  space: 0.6,
  margin: 22,
  vertical: 8,
  ink: '',
  paper: '',
  tracking: 0.02,
  width: 36,
  indent: true,
  align: 'justify',
  weight: 400,
  font: 'serif',
  theme: 'paper',
  trim: true,
  compress: true,
  repair: false,
  mode: 'page',
  double: false,
  slide: true,
  speed: 32,
  interval: 15,
}
export const legacy = window.Shiyue ? JSON.parse(window.Shiyue.preferences()) : {}
const prior = legacy.imported
  ? {
      size: legacy.font,
      leading: legacy.lineHeight,
      margin: legacy.margin,
      space: legacy.spacing / legacy.font,
      theme: ['paper', 'green', 'dark', 'black'][legacy.theme] || 'paper',
      mode: legacy.paged ? 'page' : 'scroll',
      interval: legacy.autoSeconds,
    }
  : {}
export const config = { ...defaults, ...load('layout-v3', load('layout-v2', prior)) }

// 部分 Android WebView 宣称支持 dvh，但初始计算结果为 0。
function fit() {
  if (!innerHeight || window.visualViewport?.scale > 1) return
  const height = window.visualViewport?.height || innerHeight
  const root = document.documentElement
  root.style.setProperty('--height', height + 'px')
  // Older WebViews also report zero height in CSS media queries.
  root.classList.toggle('wide-phone', height <= 500 && innerWidth >= 620 && innerWidth > height)
}
fit()
window.addEventListener('resize', fit)
window.visualViewport?.addEventListener('resize', fit)
export const themes = {
  white: '纯白',
  paper: '米白',
  green: '浅绿',
  grey: '暖灰',
  dark: '深灰',
  black: '纯黑',
  auto: '跟随系统',
}
export function theme() {
  const root = document.documentElement
  root.dataset.theme = config.theme === 'auto' ? (dark.matches ? 'dark' : 'paper') : config.theme
  for (const name of ['paper', 'ink']) root.style.setProperty('--' + name, config[name] || '')
}
dark.addListener(() => {
  theme()
  window.dispatchEvent(new Event('paperchange'))
})
theme()
export function layoutPanel(reflow, startAuto, tab = 'layout') {
  const c = config,
    p = $('panel')
  p.replaceChildren()
  function edit(key, value, redraw = false) {
    c[key] = value
    keep('layout-v3', c)
    reflow()
    if (redraw) {
      const scroll = p.scrollTop
      layoutPanel(reflow, startAuto, tab)
      p.scrollTop = scroll
    } else if (key === 'width') {
      for (const b of p.querySelectorAll('[data-width]'))
        b.classList.toggle('selected', +b.dataset.width === value)
    }
  }
  const pick = (key, label, options) => select(label, options, c[key], (v) => edit(key, v, true))
  const slider = (key, label, min, max, step = 1) =>
    range(label, c[key], min, max, step, (v) => edit(key, v))
  const check = (key, label) => toggle(label, c[key], (v) => edit(key, v))
  const modes = row(
    ...['单页', '双页', '滚动'].map((name, i) => {
      const button = btn(
        name,
        () => {
          c.double = i === 1
          edit('mode', i === 2 ? 'scroll' : 'page', true)
        },
        (c.mode === 'scroll' ? 2 : Number(c.double)) === i ? 'selected' : '',
      )
      if (i === 1) button.disabled = !desktop.matches
      return button
    }),
  )
  if (tab !== 'theme') p.append(modes)
  if (tab === 'mode') {
    p.append(
      check('slide', '轻滑动动画'),
      c.mode === 'page' ? slider('interval', '间隔 / 秒', 3, 120) : slider('speed', '像素 / 秒', 8, 120),
      btn(c.mode === 'page' ? '开始定时翻屏' : '开始自动滚动', startAuto, 'accent'),
    )
    return
  }
  if (tab === 'layout') {
    const fonts = { 'sans-serif': '系统黑体', serif: '系统宋体 / 衬线' }
    if (face()) fonts.local = '导入的字体'
    const input = el('input')
    input.type = 'file'
    input.accept = '.ttf,.otf,.woff,.woff2'
    input.hidden = true
    input.onchange = async () => {
      if (!input.files.length) return
      try {
        await font(input.files[0])
        edit('font', 'local', true)
      } catch (e) {
        toast(e.message || '无法载入字体')
      }
    }
    p.append(
      el('h3', '文字'),
      pick('font', '字体', fonts),
      slider('size', '字号', 12, 40),
      slider('leading', '行高', 1.3, 2.4, 0.05),
      slider('space', '段距', 0, 1.6, 0.05),
      slider('tracking', '字距', 0, 0.15, 0.01),
      slider('weight', '字重', 300, 800, 100),
      input,
      btn('导入本地字体', () => input.click()),
      el('h3', '版心'),
      row(
        ...[30, 36, 42].map((n, i) => {
          const preset = btn(
            ['窄版', '标准', '宽版'][i],
            () => edit('width', n, true),
            n === c.width ? 'selected' : '',
          )
          preset.dataset.width = n
          return preset
        }),
      ),
      slider('width', '行宽 / 字', 24, 52),
      slider('margin', '左右边距', 6, 64),
      slider('vertical', '上下边距', 0, 48),
      pick('align', '对齐', { left: '左对齐', justify: '两端对齐' }),
      check('indent', '首行缩进两字'),
      el('h3', '纸张'),
    )
  }
  const swatches = el('div', null, 'swatches')
  Object.entries(themes).forEach(([key, name], i) => {
    const button = btn(
      name,
      () => {
        c.ink = c.paper = ''
        edit('theme', key, true)
      },
      key === c.theme ? 'selected' : '',
    )
    const sample = el('i')
    sample.style.background = [
      'white',
      '#faf7ef',
      '#e7f0e1',
      '#e9e6de',
      '#222726',
      '#000',
      'linear-gradient(135deg,#fff 50%,#222 50%)',
    ][i]
    button.prepend(sample)
    swatches.append(button)
  })
  p.append(swatches)
  for (const key of ['paper', 'ink']) {
    const label = el('label', key === 'paper' ? '自定义纸色' : '自定义字色'),
      color = el('input')
    color.type = 'color'
    color.value =
      c[key] ||
      getComputedStyle(document.documentElement)
        .getPropertyValue('--' + key)
        .trim()
    color.oninput = () => edit(key, color.value)
    label.append(color)
    p.append(label)
  }
  if (tab === 'layout')
    p.append(
      el('h3', '文本整理'),
      check('compress', '压缩连续空行'),
      check('trim', '去行首多余空格'),
      check('repair', '合并 TXT 等宽断行'),
      btn('显示原始段落', () => {
        c.compress = c.trim = c.repair = false
        edit('indent', false, true)
      }),
      btn(
        '恢复默认排版',
        () => {
          Object.assign(c, defaults)
          edit('theme', 'paper', true)
        },
        'selected',
      ),
    )
}
export function style(view, doc, ch) {
  fit()
  theme()
  const c = config,
    box = $('viewport'),
    preferred = c.size * c.width
  // Foliate splits the page gap between the outer grid and iframe padding.
  // In scroll flow the iframe spans the grid and gets the entire padding.
  const spread = c.double && c.mode === 'page' && desktop.matches
  const gutter = Math.max(44, 2 * c.margin)
  $('reader').style.setProperty('--sheet',
    (spread ? 2 * preferred + 3 * gutter : preferred + 2 * c.margin) + 'px')
  const w = box.clientWidth
  const dual = spread && w >= Math.max(840, 44 * c.size + 3 * gutter)
  const margin = Math.min(c.margin, w / 6)
  box.dataset.cols = dual ? 2 : 1
  const gap = dual ? gutter : margin
  const max =
    c.mode === 'scroll'
      ? preferred
      : dual
        ? Math.min(preferred + gap, Math.floor(w * 0.65))
        : preferred + gap
  for (const [key, value] of Object.entries({
    flow: c.mode === 'scroll' ? 'scrolled' : 'paginated',
    margin: (c.vertical ?? 8) + 'px',
    gap: (100 * gap) / ((c.mode === 'scroll' ? w + gap : w) || 1) + '%',
    'max-column-count': dual ? 2 : 1,
    'max-inline-size': max + 'px',
  }))
    if (view.getAttribute(key) !== value) view.setAttribute(key, value)
  view.toggleAttribute('animated', c.slide && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  if (doc && ch && doc.body.dataset.trim !== String(c.trim)) {
    doc.body.dataset.trim = c.trim
    for (const p of doc.querySelectorAll('p')) {
      const raw = ch.blocks[p.dataset.index].text,
        text = c.trim ? raw.trimStart() : raw
      if (p.textContent !== text) p.textContent = text
      p.dataset.cut = raw.length - text.length
    }
  }
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink')
  const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper')
  view.setStyles(`${face()}html{background:${paper};touch-action:${c.mode === 'page' ? 'pan-y pinch-zoom' : 'auto'};-webkit-text-size-adjust:100%}body{font-family:${c.font === 'local' ? 'ReaderLocal,serif' : c.font === 'serif' ? '"Songti SC",STSong,"Noto Serif CJK SC",serif' : 'system-ui,sans-serif'};font-size:${c.size}px;font-weight:${c.weight};line-height:${c.leading};letter-spacing:${c.tracking}em;color:${ink};line-break:strict;overflow-wrap:anywhere;word-break:normal;orphans:2;widows:2}
 h1{font-size:1.38em;line-height:1.5;margin:.6em 0 1.2em;break-after:avoid;font-weight:600}
 p{margin:0 0 ${c.space}em;text-align:${c.align};text-indent:${c.indent ? '2em' : 0};white-space:${c.trim ? 'normal' : 'pre-wrap'}}p.continued{ text-indent:0 }
 .blank{height:.7em}${c.compress ? '.blank+.blank{display:none}' : ''}
 ${c.repair ? 'p.wrapped{display:inline}p.wrapped+p:not(.wrapped){margin-top:.6em}' : ''}
 img{display:block;margin:1em auto;max-width:100%;height:auto;object-fit:contain;break-inside:avoid}`)
}
