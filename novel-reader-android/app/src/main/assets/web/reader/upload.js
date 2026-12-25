import { api } from '../adapters/source.js'
import { $, el, btn, row, toast } from './ui.js'
export function uploads(refresh, link) {
  const files = $('files'),
    lib = $('library'),
    queue = []
  let active = 0
  function pump() {
    while (active < 2 && queue.length) {
      active++
      queue
        .shift()()
        .finally(() => {
          active--
          pump()
        })
    }
  }
  function enqueue(file) {
    const status = el('span'),
      action = btn('取消'),
      line = row(el('span', file.name), status, action)
    $('jobs').append(line)
    function run() {
      let cancelled = false,
        xhr,
        job
      status.textContent = '等待上传'
      action.textContent = '取消'
      action.disabled = false
      action.onclick = () => {
        cancelled = true
        action.disabled = true
        status.textContent = '正在取消'
        xhr?.abort()
        if (job) api('imports?cancel=' + job, 'POST').catch(() => toast('连接中断，请刷新确认导入结果'))
      }
      queue.push(async () => {
        try {
          if (cancelled) throw Error('已取消')
          let result = await new Promise((resolve, reject) => {
            xhr = new XMLHttpRequest()
            xhr.open('POST', '/api/v1/imports?name=' + encodeURIComponent(file.name))
            xhr.responseType = 'json'
            xhr.timeout = 600000
            xhr.upload.onprogress = (e) =>
              (status.textContent = `上传 ${Math.round((100 * e.loaded) / file.size)}%`)
            xhr.onload = () =>
              xhr.status === 202
                ? resolve(xhr.response)
                : reject(Error(xhr.response?.error || '上传失败'))
            xhr.onerror = xhr.ontimeout = () => reject(Error('上传中断'))
            xhr.onabort = () => reject(Error('已取消'))
            xhr.send(file)
          })
          job = result.jobId
          status.textContent = '解析中…'
          while (result.state === 'parsing') {
            await new Promise((r) => setTimeout(r, 350))
            result = await api('imports/' + job)
          }
          if (!result.result) throw Error(result.error || '已取消')
          status.textContent = result.state === 'duplicate' ? '重复 · 已在书架' : '导入成功'
          const a = el('a', '立即阅读')
          a.href = link(result.result)
          action.replaceWith(a)
          refresh().catch((e) => toast(e.message))
        } catch (e) {
          status.textContent = cancelled ? '已取消' : e.message
          action.disabled = false
          action.textContent = '重试'
          action.onclick = run
        }
      })
      pump()
    }
    run()
  }
  $('upload').onclick = () => files.click()
  files.onchange = () => {
    Array.from(files.files).forEach(enqueue)
    files.value = ''
  }
  window.ondragover = (e) => {
    e.preventDefault()
    lib.classList.add('drag')
  }
  window.ondragleave = (e) => {
    if (!e.relatedTarget) lib.classList.remove('drag')
  }
  window.ondrop = (e) => {
    e.preventDefault()
    lib.classList.remove('drag')
    Array.from(e.dataTransfer.files).forEach(enqueue)
  }
}
