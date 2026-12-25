// Run only against a disposable library. EGO_PORT must be from a fresh, isolated Ego profile.
const { chromium, webkit } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('fs'),
  path = require('path')
const url = process.env.READER_URL || 'http://127.0.0.1:18888/',
  folder = process.argv[2],
  phase = process.argv[3] || 'visual',
  shots = process.env.SHOTS || 'docs/screenshots-v3'
const book = '雾中的渡口',
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  books = async () => await (await fetch(url + 'api/v1/books')).json()
async function run() {
  const mobile = phase === 'mobile' || phase === 'rotate',
    browser = mobile
      ? await webkit.launch()
      : await chromium.connectOverCDP('http://127.0.0.1:' + process.env.EGO_PORT, { noDefaults: true })
  const p = mobile
    ? await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    : await browser.contexts()[0].newPage()
  const errors = [],
    requests = []
  p.setDefaultTimeout(7000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error('ERROR', e)
  })
  p.on('request', (r) => {
    if (r.url().includes('/chapters/')) requests.push(r.url().split('/').pop())
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 180))
  })
  const size = async (width, height) => {
    await p.setViewportSize({ width, height })
    await wait(360)
  }
  const click = async (selector) => {
    await p.click(selector)
    await wait(380)
  }
  const shot = async (name) => {
    await wait(400)
    await p.screenshot({ path: path.join(shots, name + '.png') })
    console.log(
      name,
      await p.innerText('#folio'),
      await p.evaluate(() => [innerWidth, document.body.scrollWidth]),
    )
  }
  const ready = async () => {
    await p.waitForFunction(
      () => document.querySelector('foliate-paginator')?.getContents()[0]?.doc?.body?.dataset.chapter,
    )
    await wait(520)
  }
  const edge = async () => {
    if (mobile) {
      await p.touchscreen.tap(196, 400)
    } else await p.mouse.move(10, 290)
    await wait(240)
  }
  const panel = async (id) => {
    await edge()
    await click('#' + id)
  }
  const opt = async (text) => {
    await p.locator('#panel button').getByText(text, { exact: true }).first().click()
    await wait(440)
  }
  const turn = async (key) => {
    await p.keyboard.press(key || 'ArrowRight')
    await wait(320)
  }
  const drop = async () => {
    const file = book + '.txt'
    await p.evaluate(
      ({ data, file }) => {
        const bytes = Uint8Array.from(atob(data), (x) => x.charCodeAt(0)),
          dt = new DataTransfer()
        dt.items.add(new File([bytes], file, { type: 'text/plain' }))
        for (const type of ['dragover', 'drop'])
          window.dispatchEvent(new DragEvent(type, { dataTransfer: dt, cancelable: true }))
      },
      { data: fs.readFileSync(path.join(folder, file)).toString('base64'), file },
    )
    await p.waitForSelector('#jobs a')
  }
  const report = async () =>
    p.evaluate(() => {
      const v = document.querySelector('foliate-paginator'),
        d = v.getContents()[0].doc
      return [
        v.getContents()[0].index,
        v.page,
        v.pages,
        v.scrolled,
        d.body.innerText.slice(0, 22),
        v.heads?.length,
      ]
    })
  const slider = async (text, value) => {
    await p
      .locator('#panel label')
      .filter({ hasText: text })
      .locator('input')
      .evaluate((n, v) => {
        n.value = v
        n.dispatchEvent(new Event('input'))
      }, value)
    await wait(340)
  }
  const choose = async (i) => {
    await panel('toc')
    await click(`[data-toc="${i}"]`)
  }
  try {
    if (!mobile) await size(1440, 900)
    await p.goto(url)
    await p.waitForSelector('#library')
    await wait(480)
    let base = url + 'api/v1/books/' + (await books()).find((b) => b.title === book)?.bookId
    const progress = async () => await (await fetch(base + '/progress')).json()
    const visible = async (a) => {
      const result = await p.evaluate(async (a) => {
        const v = document.querySelector('foliate-paginator'),
          d = v.getContents()[0].doc
        const { locate } = await import('/engine/PositionMapper.js'),
          r = locate(d, a).getBoundingClientRect()
        const x = v.scrolled ? r.top - v.start + 8 : r.left - v.start + v.size
        return {
          x,
          w: v.size,
          columns: v.scrolled ? 0 : v.heads.length,
          overflow: document.body.scrollWidth > innerWidth,
          block: a.blockId,
          offset: a.charOffset,
          chapter: d.body.dataset.chapter === a.chapterId,
        }
      }, a)
      console.log('anchor', result)
      assert.ok(result.chapter && !result.overflow && result.x >= -1 && result.x < result.w)
    }
    if (phase === 'anchor') {
      const title = '沿河漫记'
      base = url + 'api/v1/books/' + (await books()).find((b) => b.title === title).bookId
      await click(`.book[title="${title}"]`)
      await ready()
      await panel('layout')
      await opt('恢复默认排版')
      await click('#close')
      await choose(0)
      for (const key of ['PageDown', 'Space', 'ArrowRight', 'Shift+Space']) await turn(key)
      const a = await progress()
      console.log('mid-paragraph', a)
      assert.ok(a.charOffset > 0 && a.anchorText)
      await visible(a)
      await p.reload()
      await ready()
      await visible(a)
      for (const mode of ['双页', '滚动', '单页']) {
        await panel('mode')
        await opt(mode)
        await click('#close')
        await visible(a)
      }
      await panel('layout')
      await slider('字号', 27)
      await slider('行高', 2.1)
      await opt('显示原始段落')
      await visible(a)
      await opt('恢复默认排版')
      await click('#close')
      await visible(a)
      assert.deepEqual(await progress(), a)
      return
    }
    if (phase === 'font') {
      await click(`.book[title="${book}"]`)
      await ready()
      const a = await progress()
      await panel('layout')
      await p.setInputFiles('#panel input[type=file]', process.env.TEST_FONT)
      for (let j = 0; j < 2; j++) {
        if (j === 1) {
          await p.reload()
          await ready()
        }
        await p.waitForFunction(() => {
          const d = document.querySelector('foliate-paginator').getContents()[0].doc
          return (
            Array.from(d.fonts).some((f) => f.family === 'ReaderLocal' && f.status === 'loaded') &&
            d.defaultView.getComputedStyle(d.body).fontFamily.includes('ReaderLocal')
          )
        })
        await visible(a)
      }
      await panel('layout')
      await opt('恢复默认排版')
      await click('#close')
      assert.equal((await progress()).revision, a.revision)
      return
    }
    if (phase === 'conflict') {
      await click(`.book[title="${book}"]`)
      await ready()
      const a = await progress()
      const res = await fetch(base + '/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...a, operationId: require('node:crypto').randomUUID() }),
      })
      assert.ok(res.ok)
      await turn()
      await p.waitForSelector('#remote')
      await wait(300)
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector('#remote').getBoundingClientRect().bottom <=
            document.querySelector('#viewport').getBoundingClientRect().top,
        ),
      )
      await click('#remote button:last-child')
      await visible(a)
      assert.equal((await progress()).revision, a.revision + 1)
      return
    }
    if (phase === 'samples') {
      await click('#grid')
      await click('#grid')
      await p.click('.book[title="静夜来客"]', { button: 'right' })
      await p.waitForSelector('dialog[open]')
      await click('#dismiss')
      for (const [title, expected] of [
        ['静夜来客', '沿河的小街'],
        ['时间的回声', '<script>throw 1</script>'],
        ['沿河漫记', '渡口'],
        ['三千里路', '第1章'],
      ]) {
        await click(`.book[title="${title}"]`)
        await ready()
        if (title === '三千里路') await choose(0)
        console.log(title, await report())
        assert.ok(
          await p.evaluate((t) => {
            const d = document.querySelector('foliate-paginator').getContents()[0].doc
            return !d.scripts.length && d.body.textContent.includes(t)
          }, expected),
        )
        if (title === '三千里路') {
          await panel('toc')
          assert.equal(await p.locator('[data-toc]').count(), 1500)
          await click('[data-toc="1499"]')
          assert.equal((await report())[0], 1499)
        }
        await p.goto(url)
        await p.waitForSelector('#library')
        await wait(400)
      }
      return
    }
    if (phase === 'matrix' || phase === 'rotate') {
      await click(`.book[title="${book}"]`)
      await ready()
      const a = await progress()
      await visible(a)
      if (mobile) {
        for (const dim of [
          [844, 390],
          [390, 715],
          [390, 844],
          [360, 740],
        ]) {
          await size(...dim)
          await visible(a)
        }
      } else {
        for (const mode of ['单页', '双页']) {
          await panel('mode')
          await opt(mode)
          await click('#close')
          for (const dim of [
            [1280, 720],
            [1366, 768],
            [1440, 900],
            [1920, 1080],
            [2560, 1440],
            [3440, 1440],
          ]) {
            await size(...dim)
            console.log(dim, await report())
            assert.equal((await report())[5], mode === '双页' ? 2 : 1)
            await visible(a)
          }
        }
        await panel('mode')
        await opt('单页')
        await click('#close')
        await panel('layout')
        await slider('字号', 25)
        await visible(a)
        await slider('行高', 2.1)
        await visible(a)
        await slider('行宽', 33)
        await visible(a)
        await opt('恢复默认排版')
        await click('#close')
        await visible(a)
      }
      assert.equal((await progress()).revision, a.revision)
      return
    }
    if (phase === 'network') {
      await click(`.book[title="${book}"]`)
      await ready()
      const a = await progress()
      await visible(a)
      const cd = await p.context().newCDPSession(p)
      const network = (offline) =>
        cd.send('Network.emulateNetworkConditions', {
          offline,
          latency: 0,
          downloadThroughput: -1,
          uploadThroughput: -1,
        })
      try {
        await network(true)
        const old = await report()
        await turn()
        await wait(700)
        assert.equal((await report())[1], old[1] + 1)
        assert.equal((await progress()).revision, a.revision)
        console.log('offline', await report(), await p.innerText('#connection'))
      } finally {
        await network(false)
        await cd.detach()
      }
      await p.waitForSelector('#connection', { state: 'hidden' })
      await wait(1300)
      const b = await progress()
      console.log('recovered', b)
      assert.equal(b.revision, a.revision + 1)
      const conflict = await fetch(base + '/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...a, operationId: require('node:crypto').randomUUID() }),
      })
      console.log('stale write', conflict.status)
      assert.equal(conflict.status, 409)
      assert.deepEqual(await progress(), b)
      await p.reload()
      await ready()
      await visible(b)
      const beforeWheel = (await report())[1]
      await p.mouse.move(600, 430)
      for (const dy of [45, 20, 12, 9, 4, 1]) await p.mouse.wheel(0, dy)
      await wait(700)
      assert.equal((await report())[1], beforeWheel + 1)
      return
    }
    if (phase === 'addEpub') {
      await p.setInputFiles('#files', path.join(folder, '山中纪事·图本.epub'))
      await p.waitForSelector('#jobs a')
      console.log(await p.innerText('#jobs'))
      return
    }
    if (phase === 'upload') {
      await drop()
      console.log('drop', await p.innerText('#jobs'))
      await shot('15-局域网文件上传')
      await click('#jobs a')
      await ready()
      await panel('layout')
      await opt('恢复默认排版')
      await click('#close')
      await choose(0)
      console.log(await report())
      requests.length = 0
      for (let i = 0; i < 30; i++) {
        await turn()
        console.log(i + 1, await p.innerText('#folio'))
      }
      assert.equal((await report())[1], 31)
      assert.equal(requests.length, 0)
      await turn('ArrowLeft')
      assert.equal((await report())[1], 30)
      await turn('Alt+ArrowDown')
      console.log('next chapter', await report())
      await choose(3)
      console.log('choose', await report())
      await turn()
      await turn()
      await turn()
      console.log('before settings', await report())
      await panel('layout')
      await slider('字号', 23)
      await slider('行高', 2)
      await slider('行宽', 32)
      await click('#close')
      console.log('after settings', await report())
      await panel('theme')
      await opt('深灰')
      await click('#close')
      await panel('mode')
      await opt('双页')
      await click('#close')
      console.log('spread', await report())
      await panel('mode')
      await opt('滚动')
      await click('#close')
      console.log('scroll', await report())
      await p.mouse.move(620, 420)
      await p.mouse.wheel(0, 420)
      await wait(1500)
      await edge()
      await click('#mark')
      await wait(450)
      base = url + 'api/v1/books/' + (await books()).find((b) => b.title === book).bookId
      const a = await progress()
      console.log('before reload', a)
      assert.ok((await (await fetch(base + '/bookmarks')).json()).length)
      await p.reload()
      await ready()
      await visible(a)
      console.log('after reload', await report(), await progress())
      assert.equal((await progress()).revision, a.revision)
      console.log(
        'restored rect',
        await p.evaluate((a) => {
          const v = document.querySelector('foliate-paginator'),
            d = v.getContents()[0].doc,
            n = d.querySelector(`[data-block-id="${a.blockId}"]`)
          return [n.getBoundingClientRect().top, v.start, v.size]
        }, a),
      )
      await panel('listen')
      console.log('voices', await p.innerText('.voice'))
      await click('.play')
      await wait(530)
      await opt('1.5')
      await wait(480)
      console.log('playing', await p.innerText('.voice'))
      await p.waitForFunction(
        () =>
          document
            .querySelector('foliate-paginator')
            .getContents()[0]
            .overlayer.element.querySelector('rect') != null,
      )
      assert.equal((await progress()).mode, 'listen')
      console.log('voice highlight + position OK')
      await click('.play')
      console.log('pause', await p.innerText('.voice'))
      await click('.play')
      await wait(480)
      console.log('resume', await p.innerText('.voice'))
      await opt('停止')
      await click('#close')
      await choose(1)
      await panel('listen')
      await click('.play')
      await wait(5300)
      await p.waitForFunction(
        () => document.querySelector('foliate-paginator').getContents()[0].index === 3,
      )
      console.log('auto', await report(), await p.innerText('.voice'))
      await opt('停止')
      await click('#close')
      await panel('layout')
      await opt('恢复默认排版')
      await click('#close')
      await choose(0)
      await turn()
      await turn()
      console.log('handoff', await progress())
      return
    }
    if (phase === 'more') {
      await p.setInputFiles(
        '#files',
        fs
          .readdirSync(folder)
          .filter((x) => !x.startsWith(book) && x !== 'illustrated.epub')
          .map((x) => path.join(folder, x)),
      )
      await p.waitForFunction(() => document.querySelectorAll('#jobs a').length === 5, null, {
        timeout: 30000,
      })
      console.log(await p.innerText('#jobs'))
      await shot('15-局域网文件上传')
      return
    }
    if (phase === 'epub') {
      base = url + 'api/v1/books/' + (await books()).find((b) => b.title === '山中纪事·图本').bookId
      await click('.book[title="山中纪事·图本"]')
      await ready()
      await choose(0)
      console.log(await report())
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector('foliate-paginator').getContents()[0].doc.querySelectorAll('p')
              .length > 200,
        ),
      )
      assert.equal(
        await p.evaluate(
          () => document.querySelector('foliate-paginator').getContents()[0].doc.images[0].naturalWidth,
        ),
        640,
      )
      assert.equal(await p.evaluate(() => document.querySelector('foliate-paginator').getContents()[0].doc.scripts.length), 0)
      await shot('16-EPUB插图')
      await turn()
      await turn()
      await panel('layout')
      await slider('字号', 22)
      await click('#close')
      await edge()
      await click('#mark')
      await wait(500)
      const a = await progress()
      const marks = await (await fetch(base + '/bookmarks')).json()
      assert.ok(marks.some(m => m.blockId === a.blockId && m.charOffset === a.charOffset))
      await p.reload()
      await ready()
      await visible(a)
      await panel('mode')
      await opt('双页')
      await click('#close')
      await visible(a)
      await panel('layout')
      await opt('恢复默认排版')
      await click('#close')
      console.log(await report())
      await turn('Alt+ArrowDown')
      assert.equal((await report())[0], 1)
      console.log(await report())
      await choose(0)
      return
    }
    await shot(mobile ? '08-手机书架' : '01-电脑书架')
    await click(`.book[title="${book}"]`)
    await ready()
    console.log('book', await report())
    if (mobile) {
      await shot('09-手机阅读')
      await panel('layout')
      await shot('10-手机排版面板')
      await click('#close')
      await panel('listen')
      await shot('11-手机听书')
      await click('#close')
      await p.touchscreen.tap(336, 425)
      await wait(550)
      console.log('tap', await report())
      return
    }
    await edge()
    await shot('02-电脑阅读单栏')
    await size(1920, 1080)
    await panel('mode')
    await opt('双页')
    await click('#close')
    console.log('dual', await report())
    await shot('03-电脑双页阅读')
    await panel('mode')
    await opt('单页')
    await click('#close')
    await size(1440, 900)
    for (const [id, name] of [
      ['toc', '04-电脑章节目录'],
      ['layout', '05-电脑排版设置'],
      ['listen', '06-电脑听书'],
    ]) {
      await panel(id)
      if (id === 'listen') {
        await opt('下句')
        await p.waitForFunction(
          () =>
            document
              .querySelector('foliate-paginator')
              .getContents()[0]
              .overlayer.element.querySelector('rect') != null,
        )
      }
      await shot(name)
      if (id === 'listen') await opt('停止')
      await click('#close')
    }
    await panel('theme')
    await opt('深灰')
    await click('#close')
    await shot('07-电脑深色主题')
    await panel('theme')
    await opt('米白')
    await click('#close')
  } finally {
    console.log('requests', requests.length, 'errors', errors)
    await p.close()
    if (mobile) await browser.close()
    assert.deepEqual(errors, [])
  }
}
run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
