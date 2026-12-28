import { describe, expect, it, vi } from 'vitest'
import type { Mode } from '../../src/game/store'
import { BOTS, play, type Bot } from './bots'
import { seeded } from './seeded'

const RUNS = 30
const many = (bot: Bot, mode: Mode = 'normal') => Array.from({ length: RUNS }, (_, i) => {
  vi.spyOn(Math, 'random').mockImplementation(seeded(i + 1))
  return play(bot, 900, mode, 3)
})
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
/** Waves survived, then speed. */
const reached = (r: { wave: number; won: boolean }[]) => r.reduce((a, x) => a + x.wave + (x.won ? 1 : 0), 0) / r.length

describe('bots on the real rules', () => {
  const good = many(BOTS.good)
  const average = many(BOTS.average)
  const clumsy = many(BOTS.clumsy)
  const farmer = many(BOTS.farmer)
  const idle = many(BOTS.idle)
  const runner = many(BOTS.runner)
  const all = [...good, ...average, ...clumsy, ...farmer, ...idle, ...runner]

  it('always finishes: nobody can play forever', () => {
    expect(all.every((r) => r.ended)).toBe(true)
  })
  it('makes standing still or refusing to fight a loss', () => {
    expect(farmer.some((r) => r.stage === 4)).toBe(true)
    expect([...farmer, ...idle].some((r) => r.won)).toBe(false)
  })
  it('rewards skill', () => {
    expect(reached(good)).toBeGreaterThan(reached(average))
    expect(reached(average)).toBeGreaterThan(reached(clumsy))
    expect(reached(clumsy)).toBeGreaterThan(reached(idle))
  })
  it('stays winnable, without being a walk in the park', () => {
    expect(good.filter((r) => r.won).length).toBeGreaterThanOrEqual(RUNS * 0.75)
    expect(average.filter((r) => r.wave > 1).length).toBeGreaterThanOrEqual(RUNS * 0.5)
    const wins = average.filter((r) => r.won).length / RUNS
    expect(wins).toBeGreaterThanOrEqual(0.2)
    expect(wins).toBeLessThanOrEqual(0.7)
    expect(median(good.map((r) => r.bites))).toBeGreaterThanOrEqual(2)
  })
  it('lands most pounces on a bunny who only runs, alone or in a pack', () => {
    const landed = (r: typeof runner, waves: number[]) => {
      const sum = (k: 'hits' | 'pounces') => r.reduce((n, x) => n + waves.reduce((m, w) => m + x[k][w - 1], 0), 0)
      return sum('hits') / sum('pounces')
    }
    expect(landed(runner, [1])).toBeGreaterThan(0.55)
    expect(landed(runner, [2, 3])).toBeGreaterThan(0.45)
    // Turning away from the arrow has to be worth it.
    expect(landed(good, [1, 2, 3])).toBeLessThan(0.35)
  })
  it('keeps a full run short, and hands out powers along the way', () => {
    const wins = good.filter((r) => r.won)
    expect(median(wins.map((r) => r.time))).toBeGreaterThan(90)
    expect(median(wins.map((r) => r.time))).toBeLessThan(240)
    expect(median(wins.map((r) => r.powers))).toBeGreaterThanOrEqual(3)
  })
  it('always finishes in Chaos Mode at its hardest', () => {
    const chaos = [...many(BOTS.good, 'chaos'), ...many(BOTS.farmer, 'chaos')]
    expect(chaos.every((r) => r.ended)).toBe(true)
    expect(chaos.some((r) => r.won)).toBe(true)
  })
})
