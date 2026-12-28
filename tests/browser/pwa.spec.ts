import { expect, test } from '@playwright/test'
import { SITE, VETERAN, open } from './game'

test.use({ viewport: { width: 640, height: 420 } })

test('installs, and plays without a connection', async ({ page, context }) => {
  await open(page, SITE, VETERAN)
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30_000 })
  const cdp = await context.newCDPSession(page)
  const { errors } = await cdp.send('Page.getAppManifest')
  expect(errors).toEqual([])
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([])

  await context.setOffline(true)
  await page.goto(SITE)
  await expect(page.locator('.start .btn-big')).toHaveText('Play', { timeout: 120_000 })
  // It pulses for ever, so don't wait for it to hold still.
  await page.locator('.start .btn-big').click({ force: true })
  await expect(page.locator('.hud:not(.hud-off)')).toBeVisible()
})
