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
    // Story, name, fur, then three cards about the controls. Each step replaces the button before it.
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
    const { errors } = await open(page, DEV, { ...VETERAN, 'bvw.profile': JSON.stringify({ nick: 'Tester', pace: 2, xp: 345, shown: 1, awards: ['first'], eggs: [] }) })
    await rules(page)
    await page.evaluate(() => { window.rules.start(); window.rules.eat() })
    await expect(page.locator('.notice.n-level')).toContainText('Level 2!')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/level.png` })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.hud:not(.hud-off)')).toBeVisible()
    expect(errors).toEqual([])
  })
  test('a win explains its score and is sent nowhere', async ({ page }) => {
    const { calls, errors } = await open(page, DEV, VETERAN)
    await rules(page)
    await page.evaluate(() => { window.rules.start(); window.rules.end('victory', 60, 22) })
    await expect(page.locator('.ending .sum')).toBeVisible()
    // 5000 win + 4800 speed + 3500 growth + 1500 without a bite.
    await expect(page.locator('.final')).toContainText('14,800')
    await expect(page.locator('.final')).toContainText('New best score!')
    await expect(page.locator('.sum')).toHaveText(/Win 5,000.*Speed 4,800.*Growing and dodging 3,500.*No bites 1,500/)
    expect(await page.evaluate(() => window.rules.state())).toMatchObject({ phase: 'victory', best: 14800, runs: 1 })
    await page.waitForTimeout(1000)
    expect(calls).toEqual([])
    expect(errors).toEqual([])
  })

  test('a Chaos loss is not multiplied', async ({ page }) => {
    await open(page, DEV, VETERAN)
    await rules(page)
    await page.evaluate(() => { window.rules.start('chaos', 3); window.rules.end('gameover', 60, 22) })
    await expect(page.locator('.final')).toContainText('3,500')
    await expect(page.locator('.sum')).toHaveCount(0)
  })
})

test.describe('leaderboards', () => {
  test.use(small)
  const SEASON1 = {
    ...VETERAN, 'bvw.best': '17140', 'bvw.player': 'a'.repeat(48), 'bvw.unsent': '[{"p_run":"x"}]',
    'bvw.runs': JSON.stringify([{ id: 'old', name: 'Past Me', score: 90750, stage: 4, carrots: 196, won: false, time: 489, at: 1766840000000, mode: 'normal', level: 1 }]),
  }

  test('Season 2 is local, Season 1 is kept and only read', async ({ page }) => {
    const { calls } = await open(page, DEV, SEASON1)
    await stopDrawing(page)
    await rules(page)
    await page.evaluate(() => { window.rules.start(); window.rules.end('victory', 90, 22) })
    await page.evaluate(() => window.rules.page('ranks'))
    const book = page.locator('.book')
    await expect(book).toContainText('Season 2 scores stay on this device')
    await expect(page.locator('.ranks li')).toHaveCount(1)
    expect(calls).toEqual([])

    await page.getByRole('button', { name: 'Season 1' }).click()
    await expect(page.locator('.ranks li')).toContainText('Old Champion')
    await page.getByRole('button', { name: 'This device' }).click()
    await expect(page.locator('.ranks li')).toContainText('90,750')
    expect(new Set(calls)).toEqual(new Set(['/rest/v1/rpc/top_runs']))

    await page.evaluate(() => window.rules.page('profile'))
    await expect(book).toContainText('Season 1 bests: Normal 17,140')
    const kept = await page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)])), Object.keys(SEASON1))
    for (const k of ['bvw.best', 'bvw.player', 'bvw.unsent', 'bvw.runs'] as const) expect(kept[k], k).toBe(SEASON1[k])
  })
})

const { defaultBrowserType: _a, ...phone } = devices['iPhone 13']
const { defaultBrowserType: _b, ...sideways } = devices['iPhone 13 landscape']
const SCREENS = { phone, sideways, tiny: { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true }, desktop: { viewport: { width: 1280, height: 720 } } }
for (const [name, device] of Object.entries(SCREENS)) for (const lang of ['en', 'ckb', 'bad']) {
  test.describe(`fits: ${name}, ${lang}`, () => {
    test.use({ ...device, deviceScaleFactor: 1 })
    test('ending and leaderboard', async ({ page }) => {
      await open(page, DEV, { ...VETERAN, 'bvw.lang': lang })
      await stopDrawing(page)
      await rules(page)
      await page.evaluate(() => { window.rules.start('chaos', 3); window.rules.end('victory', 60, 22) })
      const panel = page.locator('.ending .panel')
      await expect(panel).toBeVisible()
      await page.waitForTimeout(900)
      const { width, height } = page.viewportSize()!
      const inside = async (what: string) => {
        const box = (await page.locator(what).first().boundingBox())!
        expect(box.x, what).toBeGreaterThanOrEqual(-1)
        expect(box.x + box.width, what).toBeLessThanOrEqual(width + 1)
        expect(box.y, what).toBeGreaterThanOrEqual(-1)
        expect(box.y + box.height, what).toBeLessThanOrEqual(height + 1)
      }
      for (const what of ['.ending .panel', '.final', '.ending .btn-big', '.ending .btn-soft']) await inside(what)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/end-${name}-${lang}.png` })
      await page.evaluate(() => window.rules.page('ranks'))
      await expect(page.locator('.ranks li')).toHaveCount(1)
      expect(await page.locator('.book-body').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ranks-${name}-${lang}.png` })
    })
  })
}
