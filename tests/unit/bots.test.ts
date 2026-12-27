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
const scores = (r: { score: number }[]) => r.map((x) => x.score)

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
  it('puts every win above every loss', () => {
    const wins = all.filter((r) => r.won)
    expect(wins.length).toBeGreaterThan(RUNS)
    expect(Math.min(...scores(wins))).toBeGreaterThan(Math.max(...scores(all.filter((r) => !r.won))))
  })
  it('makes carrot farming pointless', () => {
    expect(farmer.some((r) => r.stage === 4)).toBe(true)
    expect(farmer.some((r) => r.won)).toBe(false)
    expect(Math.max(...scores(farmer))).toBeLessThan(5000)
    // Season 1 paid the same carrots without end.
    expect(Math.max(...farmer.map((r) => r.oldScore))).toBeGreaterThan(15000)
  })
  it('pays next to nothing for standing still', () => {
    expect(Math.max(...scores(idle))).toBeLessThan(200)
  })
  it('rewards skill', () => {
    expect(median(scores(good))).toBeGreaterThan(median(scores(average)))
    expect(median(scores(average))).toBeGreaterThan(median(scores(clumsy)))
  })
  it('stays winnable', () => {
    expect(good.filter((r) => r.won).length).toBeGreaterThanOrEqual(RUNS * 0.9)
    expect(average.filter((r) => r.won).length).toBeGreaterThanOrEqual(RUNS * 0.55)
  })
  it('holds in Chaos Mode at its hardest', () => {
    const chaos = [...many(BOTS.good, 'chaos'), ...many(BOTS.farmer, 'chaos')]
    expect(chaos.every((r) => r.ended)).toBe(true)
    expect(Math.min(...scores(chaos.filter((r) => r.won)))).toBeGreaterThan(Math.max(...scores(chaos.filter((r) => !r.won))))
    expect(Math.max(...scores(chaos))).toBeLessThanOrEqual(40040)
  })
})
