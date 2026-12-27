import { expect, type Page } from '@playwright/test'

export const DEV = 'http://127.0.0.1:5183/?quality=low'
export const SITE = 'http://127.0.0.1:4183/?quality=low'

export const SEASON1_ROWS = [{ place: 1, name: 'Old Champion', score: 17140, carrots: 20, stage: 4, seconds: 62, won: true, level: 0, finished_at: '2026-12-27T13:08:59Z', you: false }]

/** Opens the game with saved data, answers for the database and notes every call and error. */
export async function open(page: Page, url: string, saved: Record<string, string> = {}) {
  const calls: string[] = []
  const errors: string[] = []
  await page.route('https://db.test/**', (r) => {
    calls.push(new URL(r.request().url()).pathname)
    return r.fulfill({ json: SEASON1_ROWS, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } })
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.addInitScript((data) => { for (const [k, v] of Object.entries(data)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v) }, saved)
  await page.goto(url)
  await expect(page.locator('.start .btn-big')).toBeVisible({ timeout: 60_000 })
  return { calls, errors }
}

interface Rules {
  start(mode?: 'normal' | 'chaos', level?: number): void
  end(result: 'victory' | 'gameover', seconds: number, carrots: number): void
  eat(): void
  page(id: string): void
  state(): { phase: string; score: number; best: number; runs: number }
}
declare global { interface Window { rules: Rules } }

/** Reaches into the development build to set up situations that take minutes to play. */
export async function rules(page: Page) {
  await page.evaluate(async () => {
    const load = (f: string) => import(/* @vite-ignore */ `/src/${f}.ts`)
    const [store, step, combat, runs, state] = await Promise.all(['game/store', 'sim/step', 'sim/combat', 'game/runs', 'sim/state'].map(load))
    window.rules = {
      start(mode = 'normal', level = 1) {
        store.game().set({ mode, chaosLevel: level })
        step.startRun()
        state.G.bunny.invuln = 9999
        Object.assign(state.G.wolf, { state: 'stunned', t: 0, dur: 9999 })
      },
      end(result, seconds, carrots) {
        for (let i = 0; i < carrots; i++) combat.collect(0, 0, false)
        state.G.time = seconds
        store.game().set({ time: seconds })
        combat.endRun(result)
      },
      eat: () => combat.collect(0, 0, false),
      page: (page) => store.game().set({ page }),
      state: () => { const s = store.game(); return { phase: s.phase, score: s.score, best: s.best, runs: runs.useRuns.getState().runs.length } },
    }
  })
}

/** For tests about text and layout. Without a graphics card, drawing the island takes nearly all the time. */
export async function stopDrawing(page: Page) {
  if (process.env.SHOTS) return
  await page.evaluate(() => {
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] as const) WebGL2RenderingContext.prototype[f] = () => {}
  })
}

/** Enough history that no introduction appears. */
export const VETERAN = {
  'bvw.intro': '1', 'bvw.tutorial': '1',
  'bvw.profile': JSON.stringify({ nick: 'Tester', xp: 6650, shown: 20, best: 17140, awards: ['first', 'giant', 'slayer', 'collector', 'speed', 'hunter', 'cheat', 'untouchable'], eggs: ['snowland', 'gold'] }),
}
