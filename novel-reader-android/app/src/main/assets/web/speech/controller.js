import { native } from '../adapters/source.js'
import { legacy } from '../reader/style.js'
import { safe } from '../engine/PositionMapper.js'
import { $, btn, row, el, range, select, toggle, toast, keep, load } from '../reader/ui.js'

export function split(ch) {
  const out = []
  ch.blocks.forEach((b, i) => {
    if (!['heading', 'paragraph'].includes(b.type)) return
    let start = 0
    function emit(end) {
      while (start < end) {
        const limit = Math.min(start + 96, end)
        const comma =
          limit < end ? Math.max(...['，', ',', '、'].map((s) => b.text.lastIndexOf(s, limit - 1))) : -1
        let next = safe(b.text, comma > start + 28 ? comma + 1 : limit)
        if (next <= start) next = end
        const text = b.text.slice(start, next)
        if (text.trim())
          out.push({
            text,
            at: {
              bookId: ch.bookId,
              contentVersion: ch.contentVersion,
              chapterId: ch.chapterId,
              blockId: b.id,
              charOffset: start,
              paragraphIndex: i,
              mode: 'listen',
            },
          })
        start = next
      }
    }
    for (const m of b.text.matchAll(
      /[。！？；!?;…]+[。！？；!?;…”’」』）】》"']*|\.+[”’」』）"']*(?=\s|$)/gu,
    ))
      emit(m.index + m[0].length)
    emit(b.text.length)
  })
  return out
}
function sentenceIndex(items, a) {
  if (!a) return 0
  const i = items.findIndex(
    (x) =>
      x.at.paragraphIndex > a.paragraphIndex ||
      (x.at.paragraphIndex === a.paragraphIndex && x.at.charOffset + x.text.length > a.charOffset),
  )
  return i < 0 ? items.length - 1 : i
}
export function controller(flow, toc, sync, initial) {
  const synth = native || !window.SpeechSynthesisUtterance ? null : window.speechSynthesis,
    options = {
      pitch: 1,
      rate: legacy.ttsRate || 1,
      voice: legacy.voice || '',
      timer: legacy.ttsStopAtChapterEnd ? -1 : 0,
      auto: legacy.imported ? legacy.ttsAutoNext : true,
      ...load('speech-v2', {}),
    }
  const send = (cmd, a = {}) =>
    native.speech(
      cmd,
      JSON.stringify({ ...options, ...a, baseRevision: sync.revision, revision: sync.revision }),
    )
  let pendingVoice,
    voiceTimeout,
    watchdog,
    retries = 0,
    voices = [],
    state = 'idle',
    message = '',
    follow = true,
    at = initial.blockId ? initial : null,
    length = 1,
    version = 0,
    items = [],
    index = 0,
    utterance,
    sleep,
    panelNode,
    lastNative,
    probe = false
  const active = () => ['playing', 'paused', 'loading'].includes(state)
  const refresh = () => {
    if (!panelNode?.isConnected) return
    panelNode.querySelector('.voice').textContent =
      message ||
      (!voices.length
        ? probe
          ? '正在检查本地声音…'
          : '未找到离线中文声音，请在系统语音设置中安装后重试。'
        : '在本机朗读 · 可关闭外网后试听')
    panelNode.querySelector('.play').textContent =
      state === 'playing' || state === 'loading'
        ? '暂停'
        : state === 'paused' || at?.mode === 'listen'
          ? '继续'
          : '播放'
  }
  function set(s, m) {
    state = s
    message = m
    refresh()
  }
  function list(v) {
    voices = v
    probe = false
    if (v.length && pendingVoice && !document.hidden) {
      const a = pendingVoice
      pendingVoice = null
      clearTimeout(voiceTimeout)
      playFrom(a)
    }
    if (panelNode?.isConnected) panel($('panel'), false)
  }
  if (native) {
    window.localVoices = (names) => list(names.map((name) => ({ name })))
    const poll = () => {
      if (document.hidden) return
      const raw = native.playback()
      if (raw === lastNative) return
      lastNative = raw
      const info = JSON.parse(raw)
      if (info.book !== initial.bookId || (info.state === 'idle' && state === 'idle')) return
      set(info.state, info.message)
      if (info.at && info.at.contentVersion === initial.contentVersion) {
        at = info.at
        sync.acceptNative(at)
        length = info.length || at.anchorText.length || 1
        if (active()) flow.highlight(at, length, follow)
      }
      if (state === 'idle') {
        flow.highlight(null)
        $('follow').hidden = true
        toast(message)
        sync.check()
      }
    }
    setInterval(poll, 350)
    poll()
  } else if (synth) {
    const discover = () =>
      list(synth.getVoices().filter((v) => v.localService && /^(zh|cmn|yue)(-|_|$)/i.test(v.lang)))
    synth.addEventListener('voiceschanged', discover)
    discover()
  } else message = '此浏览器没有本地朗读接口，可继续阅读或更换浏览器。'
  function invalidate() {
    pendingVoice = null
    clearTimeout(voiceTimeout)
    clearTimeout(watchdog)
    version++
    synth?.cancel()
    utterance = null
  }
  function timer() {
    clearTimeout(sleep)
    if (options.timer > 0) sleep = setTimeout(() => stop(), options.timer * 60000)
  }
  function speak(test = false) {
    const voice = voices.find((v) => v.name === options.voice) || voices[0]
    if (!voice || !window.SpeechSynthesisUtterance) {
      set('idle', '请安装离线中文声音后重试')
      toast(message)
      return
    }
    invalidate()
    const token = version,
      sentence = items[index]
    if (!test && !sentence) return stop()
    const u = (utterance = new SpeechSynthesisUtterance(
      test ? '拾阅，试一试现在的语速和声音。' : sentence.text,
    ))
    u.voice = voice
    u.lang = voice.lang
    u.rate = options.rate
    u.pitch = options.pitch
    set(test ? 'testing' : 'playing', test ? '正在试听' : '正在朗读')
    u.onstart = () => {
      if (token !== version || test) return
      at = sentence.at
      length = sentence.text.length
      flow.highlight(at, length, follow)
      sync.write(at, true)
    }
    u.onend = () => {
      if (token !== version) return
      clearTimeout(watchdog)
      retries = 0
      if (test) {
        set('idle', '试听结束')
        return
      }
      step(1, true)
    }
    u.onerror = () => {
      if (token !== version) return
      pause()
      set(test ? 'idle' : 'paused', '本地语音播放失败，请检查语音包，点击继续重试。')
    }
    watchdog = setTimeout(
      () => {
        if (token !== version) return
        if (!test && !retries++ && !document.hidden) speak()
        else {
          pause()
          set(test ? 'idle' : 'paused', '系统朗读中断，可从本句继续')
        }
      },
      Math.max(18000, (u.text.length * 750) / options.rate + 8000),
    )
    synth.speak(u)
  }
  async function chapter(i, a, last = false, d = 1) {
    invalidate()
    const token = version
    set('loading', '正在准备朗读')
    try {
      while (toc[i]) {
        const ch = flow.chapter?.chapterId === toc[i].chapterId ? flow.chapter : await flow.getChapter(i)
        if (token !== version) return
        items = split(ch)
        if (items.length) {
          index = last ? items.length - 1 : sentenceIndex(items, a)
          speak()
          return
        }
        if (!options.auto || options.timer === -1) break
        i += d
        a = null
      }
      stop()
      toast('朗读结束')
    } catch (e) {
      if (token === version) {
        set('paused', '本章暂不可用，连接后请继续')
        toast(message)
      }
    }
  }
  async function playFrom(a) {
    if (!a) return
    follow = true
    $('follow').hidden = true
    if (native) {
      await sync.flush()
      if (sync.pending) return toast('请先处理阅读位置同步')
      send('play', a)
      set('loading', '正在准备朗读')
      return
    }
    if (!synth) return toast(message || '此浏览器不支持朗读')
    if (!voices.length) {
      invalidate()
      pendingVoice = a
      at = a
      set('loading', '正在检查本地声音…')
      voiceTimeout = setTimeout(() => {
        pendingVoice = null
        set('idle', '请先在系统中安装离线中文声音')
        toast(message)
      }, 2500)
      return
    }
    timer()
    chapter(flow.index(a.chapterId), a)
  }
  function pause() {
    if (native) return send('pause')
    invalidate()
    sync.flush()
    set('paused', '已暂停 · 点击继续从本句开始')
  }
  function resume() {
    retries = 0
    if (native && state === 'paused') send('resume')
    else if (!native && state === 'paused' && items[index]) speak()
    else playFrom(at || flow.visible())
  }
  function stop(save = true) {
    if (native) {
      version++
      if (active() || state === 'testing') send('stop')
    } else {
      invalidate()
      clearTimeout(sleep)
      if (save) sync.flush()
    }
    if (save && at && !follow) flow.go(flow.index(at.chapterId), at)
    if (!save) at = null
    flow.highlight(null)
    $('follow').hidden = true
    set('idle', '已停止')
    items = []
  }
  function step(d, automatic = false, chapterOnly = false) {
    if (native && active()) return send((d < 0 ? 'prev' : 'next') + (chapterOnly ? 'Chapter' : ''))
    const current = at || flow.visible()
    if (!current) return
    if (!chapterOnly && !items.length && flow.chapter) {
      const here = split(flow.chapter),
        target = here[sentenceIndex(here, current) + d]
      if (target) return playFrom(target.at)
    }
    if (!chapterOnly && items[index + d]) {
      index += d
      speak()
      return
    }
    if (automatic && (!options.auto || options.timer === -1)) return stop()
    const i = flow.index(current.chapterId) + d
    if (!toc[i] && !automatic) return toast('没有更多章节')
    if (native || !active()) {
      if (d < 0 && !chapterOnly) {
        const token = ++version
        flow
          .getChapter(i)
          .then((ch) => {
            if (token === version) playFrom(split(ch).at(-1)?.at)
          })
          .catch(() => toast('暂时无法读取上一章'))
        return
      }
      return playFrom({
        ...current,
        chapterId: toc[i].chapterId,
        paragraphIndex: 0,
        charOffset: 0,
        blockId: '',
      })
    }
    chapter(i, null, d < 0 && !chapterOnly, d)
  }
  function change(k, v) {
    options[k] = v
    keep('speech-v2', options)
    if (native) {
      if (active()) send('settings')
      return
    }
    if (k === 'timer' && active()) timer()
    else if (state === 'playing' && ['rate', 'pitch', 'voice'].includes(k)) speak()
  }
  function browse() {
    if (active()) {
      follow = false
      $('follow').hidden = false
    } else at = null
  }
  $('follow').onclick = () => {
    follow = true
    $('follow').hidden = true
    if (at) flow.highlight(at, length, true)
  }
  function startPause() {
    if (['loading', 'playing'].includes(state)) pause()
    else resume()
  }
  function panel(root, discover = true) {
    if (native && discover) {
      probe = true
      send('voices')
    }
    const container = (panelNode = el('div')),
      play = btn('播放', startPause, 'accent play'),
      player = row(
        btn('上句', () => step(-1)),
        play,
        btn('下句', () => step(1)),
      )
    player.classList.add('player')
    root.replaceChildren(container)
    container.append(
      el('p', '', 'voice'),
      player,
      row(
        btn('上章', () => step(-1, false, true)),
        btn('停止', () => stop()),
        btn('下章', () => step(1, false, true)),
      ),
      select(
        '本地声音',
        Object.fromEntries(voices.map((v) => [v.name, v.name])),
        voices.some((v) => v.name === options.voice) ? options.voice : voices[0]?.name,
        (v) => change('voice', v),
      ),
      range('语速', options.rate, 0.5, 2.5, 0.05, (v) => change('rate', v)),
      Object.assign(
        row(
          ...[0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) =>
            btn(
              String(rate),
              () => {
                change('rate', rate)
                panel(root, false)
              },
              rate === options.rate ? 'selected' : '',
            ),
          ),
        ),
        { className: 'row rates' },
      ),
      range('音调', options.pitch, 0.5, 2, 0.05, (v) => change('pitch', v)),
      toggle('连续播放', options.auto, (v) => change('auto', v)),
      select(
        '定时停止',
        { 0: '关闭', 15: '15 分钟', 30: '30 分钟', 60: '60 分钟', '-1': '本章结束' },
        options.timer,
        (v) => change('timer', +v),
      ),
      btn('离线试听', () => {
        if (active()) stop()
        if (native) send('test')
        else speak(true)
      }),
      el('p', '选中文字，可从该句开始听。'),
    )
    if (native) container.append(btn('安装系统语音包', () => send('install')))
    refresh()
  }
  if (!native) {
    const background = () => {
      if (state === 'testing') stop()
      else if (state === 'playing' || state === 'loading') {
        pause()
        $('tools').classList.remove('quiet')
      }
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) background()
    })
    addEventListener('pagehide', background)
  }
  return {
    panel,
    playFrom,
    pause,
    resume,
    stop,
    browse,
    restore(a) {
      at = a
      follow = true
      refresh()
    },
    toggle: startPause,
    prevSentence: () => step(-1),
    nextSentence: () => step(1),
    setRate: (v) => change('rate', v),
    selectVoice: (v) => change('voice', v),
    setSleepTimer: (v) => change('timer', v),
    get active() {
      return active()
    },
  }
}
