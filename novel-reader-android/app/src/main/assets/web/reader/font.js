// One local font per origin. Never send the file through the LAN API.
let url
function store(file) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('shiyue-font', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('face')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result,
        tx = db.transaction('face', file ? 'readwrite' : 'readonly'),
        faces = tx.objectStore('face')
      const op = file ? faces.put(file, 'local') : faces.get('local')
      tx.oncomplete = () => {
        db.close()
        resolve(file || op.result)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}
export async function font(file) {
  if (file) {
    if (file.size > 40 * 1024 * 1024 || !/\.(ttf|otf|woff2?)$/i.test(file.name))
      throw Error('请选择 40 MB 以内的字体')
    await new FontFace('ReaderLocal', await file.arrayBuffer()).load()
  }
  const saved = await store(file)
  if (!saved) return false
  if (url) URL.revokeObjectURL(url)
  url = URL.createObjectURL(saved)
  return true
}
export function face() {
  return url ? `@font-face{font-family:ReaderLocal;src:url("${url}")}` : ''
}
addEventListener('pagehide', (e) => {
  if (!e.persisted && url) URL.revokeObjectURL(url)
})
