import { readFileSync, readdirSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dayOf } from '../../src/game/profile'

/** What a player of the scoring versions has in their browser before the update. */
const run = (id: string, score: number, mode = 'normal') => ({ id, name: 'Nibbles', score, stage: 4, carrots: 20, won: true, time: 62, at: 1766840000000, mode, level: 1 })
const SAVED = {
  'bvw.best': '17140', 'bvw.chaosBest': '30500',
  'bvw.runs': JSON.stringify([run('a', 17140), run('b', 90750), run('c', 30500, 'chaos')]),
  'bvw.unsent': JSON.stringify([{ p_run: 'x', p_score: 5000 }]),
  'bvw.s2.best': '14800', 'bvw.s2.chaosBest': '9000', 'bvw.s2.runs': JSON.stringify([run('d', 14800)]),
  'bvw.player': 'a'.repeat(48), 'bvw.muted': '1', 'bvw.lang': 'ckb', 'bvw.intro': '1', 'bvw.chaosLevel': '3', 'bvw.calm': '1', 'bvw.tutorial': '1',
}
const PROFILE = {
  nick: 'Nibbles', xp: 6000, shown: 18, carrots: 412, wins: 9, runs: 30, bestStage: 4, bestTime: 581,
  eggs: ['snowland', 'dice'], awards: ['first', 'giant', 'slayer', 'chaoswin'], used: ['CARROTS'], daily: { date: dayOf(), done: ['win'] },
  chaosRuns: 4, chaosWins: 1, trouble: ['LAVA'], hat: null as string | null, skin: 'classic', wolfSkin: 'wolf', annoyed: 3,
}
const SCORES = ['bvw.best', 'bvw.chaosBest', 'bvw.runs', 'bvw.unsent', 'bvw.s2.best', 'bvw.s2.chaosBest', 'bvw.s2.runs']

async function boot() {
  vi.resetModules()
  const { HATS } = await import('../../src/game/hats')
  const { SKINS } = await import('../../src/game/skins')
  const skin = SKINS.find((s) => s.who === 'bunny' && s.need && 'level' in s.need && s.need.level! <= 18)!
  const saved = { ...PROFILE, hat: HATS.find((h) => h.award === 'chaoswin')!.id, skin: skin.id }
  for (const [k, v] of Object.entries(SAVED)) localStorage.setItem(k, v)
  localStorage.setItem('bvw.profile', JSON.stringify({ ...saved, best: 90750, best2: 14800, chaosBest: 30500, chaosBest2: 9000 }))
  vi.resetModules()
  const [store, profile, progress, step, combat] = await Promise.all([
    import('../../src/game/store'), import('../../src/game/profile'), import('../../src/game/progress'), import('../../src/sim/step'), import('../../src/sim/combat'),
  ])
  return { saved, ...store, ...profile, ...progress, ...step, ...combat }
}

describe('updating from a version with scores', () => {
  beforeEach(() => localStorage.clear())

  it('keeps every bit of progress and every cosmetic', async () => {
    const m = await boot()
    const { xp, ...rest } = m.saved
    expect(m.profile()).toMatchObject(rest)
    expect([m.level(), m.profile().xp >= xp]).toEqual([18, true])
    expect(m.game()).toMatchObject({ muted: true, lang: 'ckb', chaosLevel: 3, calm: true })
  })
  it('deletes the scores of both seasons, and nothing brings them back', async () => {
    const m = await boot()
    const gone = () => { for (const k of SCORES) expect(localStorage.getItem(k), k).toBeNull() }
    gone()
    const stop = m.installProgress()
    const fetch = vi.spyOn(globalThis, 'fetch')
    for (const mode of ['normal', 'chaos'] as const) for (const end of ['victory', 'gameover'] as const) {
      m.game().set({ mode })
      m.startRun()
      for (let i = 0; i < 9; i++) m.collect(0, 0, false)
      m.game().set({ phase: 'playing' })
      m.endRun(end)
    }
    stop()
    gone()
    expect(fetch).not.toHaveBeenCalled()
    const now = JSON.parse(localStorage.getItem('bvw.profile')!)
    expect(Object.keys(now).filter((k) => /best2|^best$|chaosBest/.test(k))).toEqual([])
    expect(now.xp).toBeGreaterThan(m.saved.xp)
  })
  it('survives a damaged save', async () => {
    vi.resetModules()
    localStorage.setItem('bvw.profile', '{bad')
    const { profile } = await import('../../src/game/profile')
    expect(profile().xp).toBe(0)
  })
})

describe('scores', () => {
  it('are switched off: no code talks to a scoreboard', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|tsx|js)$/.test(f))
    expect(files.length).toBeGreaterThan(50)
    for (const f of files) expect(readFileSync(`src/${f}`, 'utf8'), f).not.toMatch(/submit_run|start_run|finish_run|top_runs|SUPABASE|service_role|sb_secret_/)
  })
})
