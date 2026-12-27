import { describe, expect, it } from 'vitest'
import { POINTS, freshTally, growthPoints, ranked, runningScore, winScore, type Tally } from '../../src/game/scoring'

const run = (p: Partial<Tally> = {}): Tally => ({ ...freshTally(), ...p })
const HUGE = run({ growth: 1e9, dodges: 1e6, bonks: 1e6, events: 1e6, boss: true })

describe('Season 2 scoring', () => {
  it('keeps the best possible loss under the worst possible win', () => {
    expect(runningScore(HUGE)).toBe(4820)
    expect(winScore(run({ bites: 99 }), 1e9).total).toBe(5000)
  })
  it('gives losers no chaos extras', () => {
    expect(runningScore(run({ events: 50, boss: true }))).toBe(0)
  })
  it('caps every part', () => {
    const p = winScore({ ...HUGE, bites: 0 }, 0)
    expect(p).toEqual({ win: 5000, run: 4820, speed: 7200, clean: 1500, chaos: 1500, mult: 1, total: 20020 })
    expect(winScore({ ...HUGE, bites: 0 }, 0, 2).total).toBe(40040)
  })
  it('pays for speed, never for waiting', () => {
    for (let s = 1; s < 1000; s++) expect(winScore(run(), s).total).toBeLessThanOrEqual(winScore(run(), s - 1).total)
    expect(winScore(run(), 60).speed).toBe(4800)
    expect(winScore(run(), POINTS.par).speed).toBe(0)
    expect(winScore(run(), -50).speed).toBe(7200)
  })
  it('pays for avoiding bites', () => {
    expect([0, 1, 2, 3, 9].map((bites) => winScore(run({ bites }), 200).clean)).toEqual([1500, 1000, 500, 0, 0])
  })
  it('stops paying for combos above three and for growth a full-size bunny cannot gain', () => {
    expect([1, 2, 3, 4, 5].map((c) => growthPoints(1, c))).toEqual([60, 120, 180, 180, 180])
    expect(growthPoints(0, 5)).toBe(0)
  })
  it('ranks runs of under ten minutes', () => {
    expect([599, 600, 601].map(ranked)).toEqual([true, false, false])
  })
})
