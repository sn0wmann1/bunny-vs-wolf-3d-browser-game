import { devices, expect, test } from '@playwright/test'
import { DEV, SITE, VETERAN, open, rules, stopDrawing } from './game'

const small = { viewport: { width: 640, height: 420 } }

test.describe('playing', () => {
  test.use(small)

  test('a new player gets through the introduction and plays', async ({ page }) => {
    const { calls, errors } = await open(page, SITE)
    const start = page.locator('.start .btn-big')
    await expect(start).toHaveText('Play', { timeout: 120_000 })
    // The button pulses for ever, so don't wait for it to hold still. This is still a real click.
    await start.click({ force: true })
    await expect(page.locator('.intro')).toBeVisible()
    // Story, name, fur, then four cards about the controls. Each step replaces the button before it.
    const next = page.locator('.intro .btn-big, .tut .btn-big')
    const playing = page.locator('.hud:not(.hud-off)')
    await expect(async () => {
      if (await next.count()) await next.first().dispatchEvent('click')
      await expect(playing).toBeVisible({ timeout: 1000 })
    }).toPass({ timeout: 90_000 })
    await page.keyboard.press('Escape')
    await expect(page.locator('.hud-off')).toHaveCount(1)
    expect(errors).toEqual([])
    expect(calls).toEqual([])
  })

  test('a level-up is a note, and the game keeps going', async ({ page }) => {
    const { errors } = await open(page, DEV, { ...VETERAN, 'bvw.profile': JSON.stringify({ nick: 'Tester', pace: 3, xp: 999, shown: 1, awards: ['first'], eggs: [] }) })
    await rules(page)
    await page.evaluate(() => { window.rules.start(); window.rules.eat() })
    await expect(page.locator('.notice.n-level')).toContainText('Level 2!')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/level.png` })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.hud:not(.hud-off)')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('waves bring more wolves and a bigger island, and powers show up', async ({ page }) => {
    const { calls, errors } = await open(page, DEV, VETERAN)
    await rules(page)
    await page.evaluate(() => window.rules.start())
    await expect(page.locator('.wave')).toHaveText('Wave 1 of 3')
    const sizes: number[] = []
    for (const wave of [2, 3]) {
      await page.evaluate(() => window.rules.next())
      await expect(page.locator('.wave')).toHaveText(`Wave ${wave} of 3`)
      await expect.poll(() => page.evaluate(() => window.rules.state()), { timeout: 30_000 }).toMatchObject({ phase: 'playing', wave, wolves: wave })
      await expect(page.locator('.wolf-hp')).toHaveCount(wave)
      sizes.push((await page.evaluate(() => window.rules.state())).radius)
    }
    expect(sizes[1]).toBeGreaterThan(sizes[0])
    await page.evaluate(() => { for (const p of ['friends', 'shield', 'magnet', 'frost']) window.rules.power(p) })
    await expect(page.locator('.power')).toHaveCount(4)
    // Let every new thing be drawn.
    await page.waitForTimeout(1500)
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/waves.png` })
    expect(calls).toEqual([])
    expect(errors).toEqual([])
  })
})

test.describe('best runs', () => {
  test.use(small)
  const OLD = { ...VETERAN, 'bvw.best': '17140', 'bvw.runs': '[{"id":"old"}]', 'bvw.unsent': '[{"p_run":"x"}]', 'bvw.s2.best': '14800', 'bvw.s2.runs': '[{"id":"new"}]' }

  test('old scores are deleted, and a win is kept on this device only', async ({ page }) => {
    const { calls, errors } = await open(page, SITE, OLD)
    await expect(page.locator('.test-note')).toHaveText('Test version')
    await expect(page.locator('.test-note')).toBeVisible()
    const left = await page.evaluate((keys) => keys.filter((k) => localStorage.getItem(k) !== null), Object.keys(OLD).filter((k) => !(k in VETERAN)))
    expect(left).toEqual([])
    await page.goto(DEV)
    await expect(page.locator('.start .btn-big')).toBeVisible({ timeout: 60_000 })
    await rules(page)
    await page.evaluate(() => { window.rules.start(); window.rules.end('victory', 60, 22) })
    await expect(page.locator('.ending .panel')).toBeVisible()
    await expect(page.locator('.record')).toHaveText('New best run!')
    await expect(page.locator('.ending .panel')).not.toContainText(/score/i)
    await page.evaluate(() => { window.rules.start(); window.rules.end('gameover', 90, 5) })
    await expect(page.locator('.ending.lose .panel')).toBeVisible()
    await expect(page.locator('.record')).toHaveCount(0)
    // Still there after closing and opening the game.
    await page.reload()
    await expect(page.locator('.start .btn-big')).toBeVisible({ timeout: 60_000 })
    await page.locator('.tiles button').first().click({ force: true })
    await expect(page.locator('.ranks li')).toHaveCount(2)
    await expect(page.locator('.ranks li').first()).toContainText('Bunny wins!')
    await expect(page.locator('.ranks li').first()).toContainText('1:00')
    await expect(page.locator('.ranks li').last()).toContainText('Wave 1 of 3')
    await page.waitForTimeout(1000)
    expect(calls).toEqual([])
    expect(errors).toEqual([])
  })
})

const { defaultBrowserType: _a, ...phone } = devices['iPhone 13']
const { defaultBrowserType: _b, ...sideways } = devices['iPhone 13 landscape']
const SCREENS = { phone, sideways, tiny: { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true }, desktop: { viewport: { width: 1280, height: 720 } } }
for (const [name, device] of Object.entries(SCREENS)) for (const lang of ['en', 'ckb', 'bad']) {
  test.describe(`fits: ${name}, ${lang}`, () => {
    test.use({ ...device, deviceScaleFactor: 1 })
    test('menu, waves and ending', async ({ page }) => {
      await open(page, DEV, { ...VETERAN, 'bvw.lang': lang, 'bvw.plays': '2' })
      await stopDrawing(page)
      await rules(page)
      const { width, height } = page.viewportSize()!
      // Tried again for a moment, because things slide in and counters redraw.
      const inside = (what: string) => expect(async () => {
        const box = await page.locator(what).first().boundingBox({ timeout: 10_000 })
        expect(box, what).not.toBeNull()
        expect(box!.x, what).toBeGreaterThanOrEqual(-1)
        expect(box!.x + box!.width, what).toBeLessThanOrEqual(width + 1)
        expect(box!.y, what).toBeGreaterThanOrEqual(-1)
        expect(box!.y + box!.height, what).toBeLessThanOrEqual(height + 1)
      }).toPass({ timeout: 45_000 })
      for (const what of ['.start h1', '.start .btn-big', '.tiles', '.social', '.test-note']) await inside(what)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/menu-${name}-${lang}.png` })
      await page.locator('.social .btn').last().click({ force: true })
      await expect(page.locator('.review .btn-big')).toBeDisabled()
      await page.locator('.stars button').nth(3).click()
      await expect(page.locator('.review .btn-big')).toBeEnabled()
      for (const what of ['.review .panel', '.review input', '.review .btn-big']) await inside(what)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/review-${name}-${lang}.png` })
      await page.locator('.review .btn-soft').click()
      await page.evaluate(() => {
        const run = { won: true, wave: 3, level: 3, time: 754, carrots: 128, at: 1798467962218 }
        localStorage.setItem('bvw.top', JSON.stringify({ normal: [run, { ...run, won: false }], chaos: [{ ...run, time: 755 }] }))
        window.rules.page('best')
      })
      await expect(page.locator('.ranks li')).toHaveCount(3)
      for (const what of ['.book', '.book nav button:last-child', '.ranks li', '.ranks strong']) await inside(what)
      // Polled, because the page slides in from the side.
      await expect.poll(() => page.locator('.book, .ranks li, .book nav button').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + e.textContent))).toEqual([])
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/best-${name}-${lang}.png` })
      await page.evaluate(() => { localStorage.removeItem('bvw.top'); window.rules.page(null) })
      await page.evaluate(() => { window.rules.start(); window.rules.next() })
      await expect(page.locator('.wolf-hp')).toHaveCount(2)
      await page.evaluate(() => { for (const p of ['friends', 'shield', 'magnet', 'frost']) window.rules.power(p) })
      await expect(page.locator('.power')).toHaveCount(4)
      await page.waitForTimeout(600)
      for (const what of ['.me', '.threat', '.carrots', '.charge', '.wave', '.fxbar', '.btns']) await inside(what)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/wave-${name}-${lang}.png` })
      await page.evaluate(() => { window.rules.start('chaos', 3); window.rules.end('victory', 60, 22) })
      await expect(page.locator('.ending .panel')).toBeVisible()
      await page.waitForTimeout(900)
      for (const what of ['.ending .panel', '.ending .social', '.final', '.ending .btn-big', '.ending .btn-soft']) await inside(what)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/end-${name}-${lang}.png` })
    })
  })
}
