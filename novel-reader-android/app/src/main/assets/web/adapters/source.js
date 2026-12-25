export const native = window.Shiyue
const pending = new Map()
let sequence = 0
window.reply = (seq, status, data) => {
  pending.get(seq)?.({ status, json: () => JSON.parse(data) })
  pending.delete(seq)
}
export async function api(path, method = 'GET', value) {
  const url = '/api/v1/' + path,
    body = JSON.stringify(value)
  const abort = new AbortController(),
    timeout = setTimeout(() => abort.abort(), 6500)
  try {
    const response =
      native && method !== 'GET'
        ? await new Promise((resolve) => {
            const seq = ++sequence
            pending.set(seq, resolve)
            abort.signal.onabort = () => {
              pending.delete(seq)
              resolve({ status: 408, json: () => ({ error: '本机保存超时，请重试' }) })
            }
            native.write(seq, url, method, body || '')
          })
        : await fetch(url, {
            method,
            body,
            signal: abort.signal,
            headers: body ? { 'Content-Type': 'application/json' } : {},
            cache: path.includes('/chapters/') ? 'no-cache' : 'no-store',
            keepalive: method === 'PUT',
          })
    const result = await response.json()
    if (response.status >= 400)
      throw Object.assign(new Error(result.error || '位置冲突'), { status: response.status, result })
    return result
  } finally {
    clearTimeout(timeout)
  }
}
export class ReaderDataSource {
  constructor(id) {
    this.base = 'books/' + encodeURIComponent(id)
  }
  getBook() {
    return api(this.base)
  }
  getToc() {
    return api(this.base + '/toc')
  }
  getChapter(id) {
    return api(this.base + '/chapters/' + id)
  }
  resource(id) {
    return '/api/v1/' + this.base + '/resources/' + id
  }
  getProgress() {
    return api(this.base + '/progress')
  }
  saveProgress(a) {
    return api(this.base + '/progress', 'PUT', a)
  }
  listBookmarks() {
    return api(this.base + '/bookmarks')
  }
  addBookmark(a) {
    return api(this.base + '/bookmarks', 'POST', a)
  }
  removeBookmark(id) {
    return api(this.base + '/bookmarks/' + id, 'DELETE')
  }
}
