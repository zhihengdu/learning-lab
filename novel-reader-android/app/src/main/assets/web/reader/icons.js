// Original 24-unit line icons. Paths are constants, never book content.
const paths = {
  logo: 'M3 4Q8 3 12 6Q16 3 21 4V19Q17 18 12 21Q7 18 3 19ZM12 6V21M16 4V11L18 9L20 11V4',
  grid: 'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z',
  list: 'M4 6H5M4 12H5M4 18H5M9 6H21M9 12H21M9 18H21',
  add: 'M12 5V19M5 12H19',
  close: 'M6 6L18 18M18 6L6 18',
  back: 'M10 5L3 12L10 19M3 12H21',
  mark: 'M6 3H18V21L12 17L6 21Z',
  history: 'M3 10A9 9 0 1 1 5 18M3 5V10H8M12 7V12L16 14',
  full: 'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
  layout: 'M2 19L8 5L14 19M4 14H12M16 11Q21 8 21 13V19M21 14Q15 13 16 17Q17 20 21 17',
  theme: 'M20 15A9 9 0 0 1 9 4A9 9 0 1 0 20 15Z',
  listen: 'M3 16V12A9 9 0 0 1 21 12V16M3 14H7V20H5Q3 20 3 18ZM21 14H17V20H19Q21 20 21 18Z',
  prev: 'M16 6L9 12L16 18M5 6V18',
  next: 'M8 6L15 12L8 18M19 6V18',
  pin: 'M8 4H16M9 4V11L5 15H19L15 11V4M12 15V21',
  settings:
    'M3 7H7M11 7H21M3 17H13M17 17H21M7 7A2 2 0 1 1 11 7A2 2 0 1 1 7 7M13 17A2 2 0 1 1 17 17A2 2 0 1 1 13 17',
  mode: 'M3 5H21V19H3ZM12 5V19',
  upload: 'M5 10L12 3L19 10M12 3V16M4 16V21H20V16',
}
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  p.setAttribute('d', paths[name])
  svg.append(p)
  return svg
}
export function label(button, name, text) {
  button.title = text
  button.setAttribute('aria-label', text)
  button.replaceChildren(icon(name))
}
for (const b of document.querySelectorAll('[data-icon]')) {
  if (b.title) label(b, b.dataset.icon, b.title)
  else b.prepend(icon(b.dataset.icon))
}
