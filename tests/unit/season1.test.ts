import { readFileSync, readdirSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dayOf } from '../../src/game/profile'

/** What a Season 1 player has in their browser before the update. */
const run = (id: string, score: number, mode = 'normal') => ({ id, name: 'Nibbles', score, stage: 4, carrots: 20, won: true, time: 62, at: 1766840000000, mode, level: 1 })
const SAVED = {
  'bvw.best': '17140', 'bvw.chaosBest': '30500',
  'bvw.runs': JSON.stringify([run('a', 17140), run('b', 90750), run('c', 30500, 'chaos')]),
  'bvw.unsent': JSON.stringify([{ p_run: 'x', p_score: 5000 }]),
  'bvw.player': 'a'.repeat(48), 'bvw.muted': '1', 'bvw.lang': 'ckb', 'bvw.intro': '1', 'bvw.chaosLevel': '3', 'bvw.calm': '1', 'bvw.tutorial': '1',
}
const PROFILE = {
  nick: 'Nibbles', xp: 6000, shown: 18, carrots: 412, wins: 9, runs: 30, best: 90750, bestStage: 4, bestTime: 581,
  eggs: ['snowland', 'dice'], awards: ['first', 'giant', 'slayer', 'chaoswin'], used: ['CARROTS'], daily: { date: dayOf(), done: ['win'] },
  chaosRuns: 4, chaosWins: 1, chaosBest: 30500, trouble: ['LAVA'], hat: null as string | null, skin: 'classic', wolfSkin: 'wolf', annoyed: 3,
}
const FROZEN = ['bvw.best', 'bvw.chaosBest', 'bvw.runs', 'bvw.unsent', 'bvw.player']

async function boot() {
  vi.resetModules()
  const { HATS } = await import('../../src/game/hats')
  const { SKINS } = await import('../../src/game/skins')
  const skin = SKINS.find((s) => s.who === 'bunny' && s.need && 'level' in s.need && s.need.level! <= 18)!
  const saved = { ...PROFILE, hat: HATS.find((h) => h.award === 'chaoswin')!.id, skin: skin.id }
  for (const [k, v] of Object.entries(SAVED)) localStorage.setItem(k, v)
  localStorage.setItem('bvw.profile', JSON.stringify(saved))
  vi.resetModules()
  const [store, profile, progress, runs, step, combat] = await Promise.all([
    import('../../src/game/store'), import('../../src/game/profile'), import('../../src/game/progress'), import('../../src/game/runs'), import('../../src/sim/step'), import('../../src/sim/combat'),
  ])
  return { saved, ...store, ...profile, ...progress, ...runs, ...step, ...combat }
}

describe('updating from Season 1', () => {
  beforeEach(() => localStorage.clear())

  it('keeps every bit of progress and every cosmetic', async () => {
    const m = await boot()
    const { xp, ...rest } = m.saved
    expect(m.profile()).toMatchObject(rest)
    expect([m.level(), m.profile().xp >= xp]).toEqual([18, true])
    expect(m.game()).toMatchObject({ muted: true, lang: 'ckb', chaosLevel: 3, calm: true })
  })
  it('starts Season 2 records from zero', async () => {
    const m = await boot()
    expect([m.game().best, m.game().chaosBest, m.profile().best2, m.profile().chaosBest2, m.useRuns.getState().runs.length]).toEqual([0, 0, 0, 0, 0])
  })
  it('never writes to Season 1 data, whatever is played', async () => {
    const m = await boot()
    const stop = m.installProgress()
    for (const mode of ['normal', 'chaos'] as const) for (const end of ['victory', 'gameover'] as const) {
      m.game().set({ mode })
      m.startRun()
      for (let i = 0; i < 9; i++) m.collect(0, 0, false)
      m.game().set({ phase: 'playing' })
      m.endRun(end)
    }
    stop()
    for (const k of FROZEN) expect(localStorage.getItem(k), k).toBe(SAVED[k as keyof typeof SAVED])
    const now = JSON.parse(localStorage.getItem('bvw.profile')!)
    expect([now.best, now.chaosBest]).toEqual([90750, 30500])
    expect(now.xp).toBeGreaterThan(m.saved.xp)
    expect(m.ranking(m.useRuns.getState().season1, false, 'normal', 1).map((r) => r.score)).toEqual([90750, 17140])
    expect(m.useRuns.getState().runs).toHaveLength(4)
  })
  it('finds everything again after a restart', async () => {
    const m = await boot()
    const stop = m.installProgress()
    m.startRun(); m.endRun('victory'); stop()
    const { best } = m.game()
    vi.resetModules()
    const [{ game }, { profile }, { useRuns }] = await Promise.all([import('../../src/game/store'), import('../../src/game/profile'), import('../../src/game/runs')])
    expect([game().best, profile().best2, useRuns.getState().runs.length, useRuns.getState().season1.length]).toEqual([best, best, 1, 3])
  })
  it('survives a damaged save', async () => {
    vi.resetModules()
    for (const k of ['bvw.runs', 'bvw.s2.runs', 'bvw.profile']) localStorage.setItem(k, '{bad')
    localStorage.setItem('bvw.s2.best', 'lots')
    const [{ game }, { useRuns }] = await Promise.all([import('../../src/game/store'), import('../../src/game/runs')])
    expect([game().best, useRuns.getState().runs, useRuns.getState().season1]).toEqual([0, [], []])
  })
})

describe('the online board', () => {
  it('is only ever read', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_SUPABASE_URL', 'https://db.test/')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public')
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]'))
    localStorage.clear()
    localStorage.setItem('bvw.unsent', SAVED['bvw.unsent'])
    const { fetchBoard, online } = await import('../../src/game/global')
    const { startRun } = await import('../../src/sim/step')
    const { endRun } = await import('../../src/sim/combat')
    const stop = (await import('../../src/game/progress')).installProgress()
    startRun(); endRun('victory')
    expect(online).toBe(true)
    expect(fetch).not.toHaveBeenCalled()
    await fetchBoard('normal', false)
    stop()
    vi.unstubAllEnvs()
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(['https://db.test/rest/v1/rpc/top_runs'])
    expect(JSON.parse(String(fetch.mock.calls[0][1]!.body)).p_secret).toBeNull()
    expect([localStorage.getItem('bvw.player'), localStorage.getItem('bvw.unsent')]).toEqual([null, SAVED['bvw.unsent']])
  })
  it('has no way to submit a score. See docs/anti-cheat.md before changing this', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|tsx|js)$/.test(f))
    expect(files.length).toBeGreaterThan(50)
    for (const f of files) expect(readFileSync(`src/${f}`, 'utf8'), f).not.toMatch(/submit_run|start_run|finish_run|service_role|sb_secret_/)
  })
})
