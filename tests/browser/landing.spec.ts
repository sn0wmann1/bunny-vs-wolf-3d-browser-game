import { expect, test } from '@playwright/test'
import { HOME } from './game'

for (const [name, viewport] of Object.entries({ phone: { width: 375, height: 740 }, desktop: { width: 1280, height: 800 } })) {
  test(`the landing page shows the clay film and leads to the game on a ${name}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url()) })
    await page.setViewportSize(viewport)
    await page.goto(HOME)
    const film = page.locator('video')
    await expect(film).toBeVisible()
    // Playwright's own Chromium has no H.264, so check that the file is served, not that it plays.
    const src = await page.locator('video source').evaluate((s: HTMLSourceElement) => s.src)
    const file = await page.request.get(src)
    expect(file.headers()['content-type']).toBe('video/mp4')
    expect((await file.body()).length).toBeGreaterThan(500_000)
    for (const lang of ['سۆرانی', 'بادینی', 'English']) {
      await page.getByRole('button', { name: lang }).click()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), lang).toBeLessThanOrEqual(0)
    }
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/landing-${name}.png`, fullPage: true })
    await page.locator('.hero .play').click()
    await expect(page).toHaveURL(/play\.html$/)
    await expect(page.locator('.start .btn-big')).toBeVisible({ timeout: 60_000 })
    expect(errors).toEqual([])
  })
}
