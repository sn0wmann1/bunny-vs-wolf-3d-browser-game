import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bus, type Events } from '../../src/game/bus'
import { MAX_LEVEL } from '../../src/game/codes'
import { dayOf, level, levelFor, paceXp, profile, stepAt, useProfile, xpAt } from '../../src/game/profile'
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

describe('saves from when levels were cheaper', () => {
  const STEPS: Record<number, (l: number) => number> = { 1: (l) => 80 + 30 * (l - 1), 2: () => 350 }

  it('keep their level and never lose XP', () => {
    for (const pace of [1, 2]) {
      const start = (l: number) => { let t = 0; for (let i = 1; i < l; i++) t += STEPS[pace](i); return t }
      const was = (xp: number) => { let l = 1; while (l < MAX_LEVEL && xp >= start(l + 1)) l++; return l }
      for (let xp = 0; xp <= 9000; xp++) {
        if (levelFor(paceXp(xp, pace)) !== was(xp) || paceXp(xp, pace) < xp) throw new Error(`Pace ${pace}: ${xp} XP moved to ${paceXp(xp, pace)}`)
      }
    }
  })
  it('are converted only once', async () => {
    localStorage.setItem('bvw.profile', JSON.stringify({ xp: 800, shown: 3, pace: 2 }))
    const load = async () => { vi.resetModules(); return (await import('../../src/game/profile')).profile() }
    const first = await load()
    expect([first.xp, first.shown]).toEqual([paceXp(800, 2), 3])
    expect((await load()).xp).toBe(first.xp)
  })
  it('get slower from level to level', () => {
    for (let l = 1; l < MAX_LEVEL - 1; l++) expect(stepAt(l + 1)).toBeGreaterThan(stepAt(l))
  })
})

describe('levelling up', () => {
  it('is one announcement, even for several levels at once', () => {
    useProfile.setState({ xp: xpAt(3) })
    announceLevel()
    announceLevel()
    expect(notes).toEqual([{ title: 'Level 3!', sub: 'New cheat code: SLOWWOLF, BIGBUNNY', tone: 'level' }])
    expect(profile().shown).toBe(3)
  })
  it('never pauses a run, and a first win reaches level 2 at most', () => {
    let pauses = 0
    offs.push(useGame.subscribe((s) => { if (s.phase === 'paused') pauses++ }))
    for (const bot of ['average', 'good'] as const) for (let k = 0; k < 10; k++) {
      fresh()
      vi.spyOn(Math, 'random').mockImplementation(seeded(k + 1))
      const r = play(BOTS[bot], 400)
      expect(r.ended).toBe(true)
      if (r.won) { expect(level()).toBeLessThanOrEqual(2) }
    }
    expect([pauses, game().phase === 'paused']).toEqual([0, false])
    expect(notes.length).toBeGreaterThan(0)
  })
  it('takes a few runs per level once the first awards are in', () => {
    fresh()
    useProfile.setState({ awards: ['first', 'giant', 'slayer', 'collector', 'speed', 'untouchable'], daily: { date: dayOf(), done: ['c15', 'dodge', 'win', 'clean', 'bonk', 'combo', 'live'] }, eggs: ['gold'] })
    for (let k = 0; k < 12; k++) { vi.spyOn(Math, 'random').mockImplementation(seeded(k + 1)); play(BOTS.good, 400) }
    expect(level()).toBeGreaterThanOrEqual(4)
    expect(level()).toBeLessThanOrEqual(6)
  })
})
