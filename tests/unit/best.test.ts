import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { bestRuns, installBest, KEEP, lastRank } from '../../src/game/best'
import { bus } from '../../src/game/bus'
import { game } from '../../src/game/store'

let off = () => {}
let now = 1000
beforeEach(() => { localStorage.clear(); vi.spyOn(Date, 'now').mockImplementation(() => now++); game().set({ mode: 'normal', chaosLevel: 1, assisted: false, wave: 1, carrots: 0, time: 0 }); off = installBest() })
afterEach(() => off())
const end = (won: boolean, s: Partial<ReturnType<typeof game>>) => { game().set(s); bus.emit('ended', { won }); return lastRank() }

it('puts wins first, then speed, then how far a lost run got', () => {
  expect(end(false, { wave: 2, carrots: 30, time: 90 })).toBe(1)
  expect(end(false, { wave: 1, carrots: 40, time: 20 })).toBe(2)
  expect(end(true, { wave: 3, carrots: 60, time: 200 })).toBe(1)
  expect(end(true, { wave: 3, carrots: 60, time: 150 })).toBe(1)
  expect(end(false, { wave: 3, carrots: 5, time: 100 })).toBe(3)
  expect(bestRuns().normal.map((r) => r.time)).toEqual([150, 200, 100, 90, 20])
  // The list is full now, so a worse run changes nothing.
  expect(end(false, { wave: 1, carrots: 1, time: 5 })).toBe(0)
  expect(bestRuns().normal).toHaveLength(KEEP)
})
it('keeps Chaos Mode apart: harder wins first, then the longest survival', () => {
  end(false, { mode: 'chaos', time: 50 })
  end(false, { time: 80 })
  end(true, { chaosLevel: 1, time: 40 })
  end(true, { chaosLevel: 3, time: 90 })
  expect(bestRuns().chaos.map((r) => r.time)).toEqual([90, 40, 80, 50])
  expect(bestRuns().normal).toEqual([])
})
it('ignores runs helped by a cheat code', () => {
  end(true, { time: 60 })
  expect(end(true, { assisted: true, time: 1 })).toBe(0)
  expect(bestRuns().normal).toHaveLength(1)
})
it('does not call a tie a new best', () => {
  end(true, { time: 60 })
  expect(end(true, { time: 60 })).toBe(2)
})
it('survives damaged saves', () => {
  const good = { won: true, wave: 3, level: 1, time: 60, carrots: 9, at: 5 }
  for (const [raw, n] of [['{', 0], ['null', 0], ['{"normal":7}', 0], [JSON.stringify({ normal: [null, { ...good, time: 'x' }, { ...good, level: 9 }, good] }), 1]] as const) {
    localStorage.setItem('bvw.top', raw)
    expect(bestRuns().normal).toHaveLength(n)
  }
  expect(end(true, { time: 30 })).toBe(1)
})
