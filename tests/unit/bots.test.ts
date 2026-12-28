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
  const all = [...good, ...average, ...clumsy, ...farmer, ...idle]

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
  it('stays winnable', () => {
    expect(good.filter((r) => r.won).length).toBeGreaterThanOrEqual(RUNS * 0.9)
    expect(average.filter((r) => r.won).length).toBeGreaterThanOrEqual(RUNS * 0.55)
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
