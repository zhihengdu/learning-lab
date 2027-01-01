// Opt-in, expiring storage; never persists completed or plain-text tasks.
export const RESUME_TTL = 30 * 60 * 1000
const MAX_RECORD_BYTES = 12 * 1024 * 1024
let chain = Promise.resolve()
async function database() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('当前浏览器不支持本地进度恢复'))
    const req = indexedDB.open('qms-resume-v1-' + new URL('./', location.href).pathname, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('progress')
    req.onerror = () => reject(new Error('浏览器禁止本地存储'))
    req.onsuccess = () => resolve(req.result)
  })
}
function transaction(action, mode = 'readwrite') {
  const op = chain.catch(() => {}).then(async () => {
    const db = await database()
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('progress', mode)
        const req = action(tx.objectStore('progress'))
        tx.oncomplete = () => resolve(req?.result)
        tx.onerror = tx.onabort = () => reject(new Error('本地进度存储失败'))
      })
    } finally { db.close() }
  })
  chain = op
  return op
}
export function clearProgress() { return transaction(store => store.delete('current')) }
export async function saveProgress(snapshot) {
  if (!snapshot.frames.length) return clearProgress()
  if (JSON.stringify(snapshot).length > MAX_RECORD_BYTES) throw new Error('恢复记录超过安全上限')
  return transaction(store => store.put({ expires: Date.now() + RESUME_TTL, snapshot }, 'current'))
}
export async function loadProgress() {
  const record = await transaction(store => store.get('current'), 'readonly')
  if (!record) return null
  if (!Number.isFinite(record.expires) || record.expires <= Date.now() || record.expires > Date.now() + RESUME_TTL || JSON.stringify(record).length > MAX_RECORD_BYTES) { await clearProgress(); return null }
  return record.snapshot
}
