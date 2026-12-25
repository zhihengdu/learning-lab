export const $ = (id) => document.getElementById(id)
export function el(tag, text, cls) {
  const n = document.createElement(tag)
  if (text != null) n.textContent = text
  if (cls) n.className = cls
  return n
}
export function btn(label, action, cls) {
  const n = el('button', label, cls)
  n.onclick = action
  return n
}
export function row(...children) {
  const n = el('div', null, 'row')
  n.append(...children)
  return n
}
export function select(label, values, current, change) {
  const n = el('label', label),
    s = el('select')
  for (const [key, title] of Object.entries(values)) s.add(new Option(title, key))
  s.value = current
  s.onchange = () => change(s.value)
  n.append(s)
  return n
}
export function range(label, value, min, max, step, change) {
  const n = el('label', label + ' '),
    v = el('span', value),
    slider = el('input')
  Object.assign(slider, { type: 'range', min, max, step, value })
  slider.oninput = () => {
    v.textContent = slider.value
    change(+slider.value)
  }
  n.append(v, slider)
  return n
}
export function toggle(label, value, change) {
  const n = el('label', label),
    box = el('input')
  box.type = 'checkbox'
  box.checked = value
  box.onchange = () => change(box.checked)
  n.append(box)
  return n
}
let timeout
export function toast(text) {
  $('notice').textContent = text
  $('notice').hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => ($('notice').hidden = true), 2600)
}
export function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
export function keep(key, value) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    toast('浏览器存储不可用，关闭页面前请保持连接')
  }
}
