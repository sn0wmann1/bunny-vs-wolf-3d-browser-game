import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bus, type Events } from '../../src/game/bus'
import { MAX_LEVEL } from '../../src/game/codes'
import { dayOf, evenXp, level, levelFor, profile, useProfile, XP_STEP, xpAt } from '../../src/game/profile'
import { announceLevel, installProgress } from '../../src/game/progress'
import { game, useGame } from '../../src/game/store'
import { BOTS, play } from './bots'
import { seeded } from './seeded'

const fresh = () => useProfile.setState({ xp: 0, shown: 1, awards: [], eggs: [], carrots: 0, daily: { date: dayOf(), done: [] } })
let notes: Events['notice'][] = []
let offs: (() => void)[] = []
beforeEach(() => {
  fresh()
  notes = []
  offs = [installProgress(), bus.on('notice', (n) => { if (n.tone === 'level') notes.push(n) })]
})
afterEach(() => { offs.forEach((f) => f()); vi.restoreAllMocks() })

describe('saves from before levels were evenly spaced', () => {
  const oldStart = (l: number) => { let t = 0; for (let i = 1; i < l; i++) t += 80 + 30 * (i - 1); return t }
  const oldLevel = (xp: number) => { let l = 1; while (l < MAX_LEVEL && xp >= oldStart(l + 1)) l++; return l }

  it('keep their level and never lose XP', () => {
    for (let xp = 0; xp <= 9000; xp++) {
      if (levelFor(evenXp(xp)) !== oldLevel(xp) || evenXp(xp) < xp) throw new Error(`${xp} XP moved to ${evenXp(xp)}`)
    }
    expect(xpAt(MAX_LEVEL)).toBe(oldStart(MAX_LEVEL))
  })
  it('are converted only once', async () => {
    localStorage.setItem('bvw.profile', JSON.stringify({ xp: 400, shown: 4 }))
    const load = async () => { vi.resetModules(); return (await import('../../src/game/profile')).profile() }
    const first = await load()
    expect([first.xp, first.shown]).toEqual([evenXp(400), 4])
    expect((await load()).xp).toBe(first.xp)
  })
})

describe('levelling up', () => {
  it('is one announcement, even for several levels at once', () => {
    useProfile.setState({ xp: 2 * XP_STEP })
    announceLevel()
    announceLevel()
    expect(notes).toEqual([{ title: 'Level 3!', sub: 'New cheat code: SLOWWOLF, BIGBUNNY', tone: 'level' }])
    expect(profile().shown).toBe(3)
  })
  it('never pauses a run, and a first run reaches level 2 to 4', () => {
    let pauses = 0
    offs.push(useGame.subscribe((s) => { if (s.phase === 'paused') pauses++ }))
    for (const bot of ['average', 'good'] as const) for (let k = 0; k < 10; k++) {
      fresh()
      vi.spyOn(Math, 'random').mockImplementation(seeded(k + 1))
      const r = play(BOTS[bot], 400)
      expect(r.ended).toBe(true)
      if (r.won) { expect(level()).toBeGreaterThanOrEqual(2); expect(level()).toBeLessThanOrEqual(4) }
    }
    expect([pauses, game().phase === 'paused']).toEqual([0, false])
    expect(notes.length).toBeGreaterThan(10)
  })
})
