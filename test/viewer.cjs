// Requires Playwright and Chrome. Run with a local HTTP server or pass the deployed URL.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const url = process.argv[2] || 'http://127.0.0.1:8136/'

async function verify(browser, phone) {
  const errors = []
  const viewport = phone ? { width: 390, height: 844 } : { width: 1365, height: 825 }
  const page = await browser.newPage({ viewport, isMobile: phone, hasTouch: phone })
  page.setDefaultTimeout(14000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().includes('GL_INVALID')) errors.push(msg.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  const at = (s) => page.locator(s)
  const click = async (s) => at(s).click()
  const snap = async (name) => {
    if (process.env.SNAPSHOT_DIR) {
      await page.waitForTimeout(350)
      await page.screenshot({
        path: process.env.SNAPSHOT_DIR + '/' + (phone ? 'phone' : 'desktop') + name + '.jpg',
        quality: 92,
      })
    }
  }
  const view = async (mode) => assert.equal(await at('body').getAttribute('data-view'), mode)
  const value = async (s) => (await at(s).textContent()).trim()
  const bearing = () => at('#bearing').getAttribute('transform')
  const change = async (s, val) =>
    at(s).evaluate((el, v) => {
      el.value = v
      el.dispatchEvent(new Event('input'))
    }, val)
  const download = async (s) => {
    const [d] = await Promise.all([page.waitForEvent('download'), click(s)])
    const file = await d.path()
    assert.ok(fs.statSync(file).size > 5000)
    return fs.readFileSync(file)
  }
  const drag = async (x, y, dx, dy) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y + dy, { steps: 5 })
    await page.mouse.up()
  }
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#loading', { state: 'hidden' })
    await view('walk')
    await snap('Walk')
    let before = await bearing()
    await drag(190, 340, 60, 40)
    await page.waitForTimeout(280)
    assert.notEqual(before, await bearing())
    before = await bearing()
    if (phone) {
      const box = await at('#stick').boundingBox()
      await page.mouse.move(box.x + 51, box.y + 52)
      await page.mouse.down()
      await page.mouse.move(box.x + 51, box.y + 10)
      await page.waitForTimeout(550)
      await page.mouse.up()
    } else {
      await page.keyboard.down('w')
      await page.waitForTimeout(650)
      await page.keyboard.up('w')
    }
    assert.notEqual(before, await bearing(), 'The camera must move')
    await click('#locations')
    await click('#help')
    assert(await at('#guide').isVisible())
    await click('#guide .close')
    await click('#day')
    assert.equal(await at('#day').getAttribute('aria-label'), 'Switch to day')
    await snap('Night')
    await click('#day')
    await click('#sound')
    assert.equal(await at('#sound').getAttribute('aria-pressed'), 'true')
    await click('#sound')
    if (!phone) assert.equal((await download('#photo')).slice(1, 4).toString(), 'PNG')
    await click('#play')
    assert(await at('#tour').isVisible())
    await click('#next')
    assert.equal(await value('#stop'), 'Lotus fountain')
    await click('#play')
    assert.equal(await at('#play').getAttribute('aria-label'), 'Resume guided tour')
    await click('#previous')
    await click('#exitTour')
    assert(await at('#tour').isHidden())
    await click('[data-mode=model]')
    await view('model')
    await snap('Model')
    await click('#in')
    await drag(195, 300, 65, 70)
    await click('#reset')
    await change('#height', '16')
    assert.equal(await value('#cutLabel'), 'Full')
    await snap('Full')
    await click('#settings')
    for (const n of [0, 3, 6]) {
      await click('[data-count="' + n + '"]')
      assert.equal(await value('#count'), n + ' / 6')
    }
    await click('[data-layer=water]')
    assert.equal(await value('#count'), '5 / 6')
    await change('#sequence', '2')
    assert.equal(await value('#count'), '2 / 6')
    await click('[data-page=lighting]')
    await change('#time', '7.5')
    assert.equal(await value('#clock'), '7:30 am')
    await change('#clouds', '81')
    await change('#glow', '0')
    await at('#quality').selectOption('0')
    await click('#restore')
    assert.equal(await value('#clock'), '4:18 pm')
    await click('#inspector .close')
    await click('[data-mode=plan]')
    await view('plan')
    await snap('Plan')
    const overlap = await at('.lc-tag').evaluateAll((nodes) => {
      const tags = nodes.map((n) => n.getBoundingClientRect())
      return tags.some((a, i) =>
        tags
          .slice(i + 1)
          .some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom),
      )
    })
    assert(!overlap, 'Overlapping place tags')
    const transform = () => at('.lc-model').getAttribute('transform')
    const orig = await transform()
    await click('#in')
    assert.notEqual(orig, await transform())
    await click('#reset')
    assert.equal(orig, await transform())
    if (!phone) {
      const svg = (await download('#save')).toString()
      assert(svg.includes('Lotus Court'))
      assert(
        await page.evaluate(
          (s) => !new DOMParser().parseFromString(s, 'image/svg+xml').querySelector('parsererror'),
          svg,
        ),
        'Download must be valid SVG',
      )
    }
    for (const [i, name] of [
      'South gallery',
      'Lotus fountain',
      'Lily pool',
      'West arcade',
      'Lake terrace',
      'East arcade',
    ].entries()) {
      await click('.lc-place[data-index="' + i + '"] .lc-tag')
      await view('walk')
      assert.equal(await value('#current'), name)
      await click('#minimap')
    }
    await click('[data-mode=walk]')
    await view('walk')
    assert.deepEqual(errors, [])
    console.log(
      'PASS',
      phone ? 'phone' : 'desktop',
      'navigation, tour, lighting, layers, cutaway, zoom, six plan links' +
        (phone ? '' : ', PNG and SVG export'),
    )
  } finally {
    if (errors.length) console.log(errors)
    await page.close()
  }
}

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
  try {
    await verify(browser, false)
    await verify(browser, true)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
