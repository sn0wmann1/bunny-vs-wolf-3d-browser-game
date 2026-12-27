import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { bus } from '../../src/game/bus'
import { activate } from '../../src/game/cheats'
import { FURY } from '../../src/game/config'
import { profile, useProfile } from '../../src/game/profile'
import { installProgress } from '../../src/game/progress'
import { useRuns } from '../../src/game/runs'
import { game } from '../../src/game/store'
import { collect, endRun, growTo, hitWolf, hurtBunny } from '../../src/sim/combat'
import { betrayed } from '../../src/sim/chaos'
import { G } from '../../src/sim/state'
import { startRun, step } from '../../src/sim/step'
import { fury } from '../../src/sim/wolf'

const stop = installProgress()
afterAll(stop)
/** Keeps a run going without the wolf interfering. */
const wait = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) { G.bunny.invuln = 9; Object.assign(G.wolf, { state: 'stunned', t: 0, dur: 9999 }); step(1 / 60) } }

beforeEach(() => {
  localStorage.clear()
  useRuns.setState({ runs: [], last: null })
  // Everything already celebrated, so no level-up pauses the run.
  useProfile.setState({ xp: 6650, shown: 20, best2: 0, chaosBest2: 0 })
  game().set({ mode: 'normal', best: 0, chaosBest: 0, fx: [], armed: [], reward: null })
  startRun()
})

describe('Season 2 rules', () => {
  it('pays for growing and stops at full size', () => {
    for (let i = 0; i < 22; i++) collect(0, 0, false)
    expect(game().stage).toBe(4)
    expect(game().score).toBe(3500)
    for (let i = 0; i < 200; i++) collect(0, 0, true)
    expect(game().score).toBe(3500)
  })
  it('lets a Bunny Boss win back two hearts, and wastes none on full health', () => {
    growTo(22)
    collect(0, 0, false)
    game().set({ health: 1 })
    collect(0, 0, false)
    collect(0, 0, true)
    expect(game().health).toBe(3)
    for (let i = 0; i < 20; i++) collect(0, 0, true)
    expect(game().health).toBe(3)
  })
  it('still heals a growing bunny with gold and with each new size', () => {
    game().set({ health: 1 })
    collect(0, 0, true)
    expect(game().health).toBe(2)
    for (let i = 0; i < 3; i++) collect(0, 0, false)
    expect([game().stage, game().health]).toEqual([2, 3])
  })
  it('pays nothing for hitting the wolf', () => {
    growTo(13)
    for (let i = 0; i < 50; i++) hitWolf(10, 1, 1, 'KICK!')
    expect(game().score).toBe(0)
  })
  it('takes points back for a red carrot without an empty label, and never goes below zero', () => {
    const texts: string[] = []
    const off = bus.on('float', (e) => texts.push(e.text))
    collect(0, 0, false)
    betrayed(1, 0)
    off()
    expect(game().score).toBe(0)
    expect(texts).toEqual(['+60', 'CHOMP! -100'])
  })
  it('counts bites, not hearts, towards a clean win', () => {
    hurtBunny()
    game().set({ health: 4 })
    growTo(22)
    endRun('victory')
    expect(game().parts).toMatchObject({ win: 5000, clean: 1000, speed: 7200 })
    expect(game().score).toBe(13200)
  })
  it('speeds the wolf up for a Bunny Boss who stalls, up to a limit', () => {
    growTo(22)
    G.bossTime = FURY.after - 1
    expect(fury()).toBe(1)
    wait(2)
    expect(fury()).toBeCloseTo(1.07)
    expect(game().banner?.title).toBe('The wolf is losing patience')
    G.bossTime = 9999
    expect(fury()).toBe(FURY.max)
    startRun()
    expect(fury()).toBe(1)
  })
  it('does not rank a run of over ten minutes, but still counts the win', () => {
    const { wins } = profile()
    growTo(22)
    G.time = 599.5
    wait(2)
    endRun('victory')
    expect(game().score).toBeGreaterThan(5000)
    expect([game().best, profile().best2, useRuns.getState().runs.length]).toEqual([0, 0, 0])
    expect(profile().wins).toBe(wins + 1)
  })
  it('keeps assisted runs out of every record', () => {
    expect(activate('CARROTS')).toBe(true)
    const { xp } = profile()
    collect(0, 0, true)
    endRun('victory')
    expect(game().assisted).toBe(true)
    expect([game().best, profile().best2, useRuns.getState().runs.length, profile().xp - xp]).toEqual([0, 0, 0, 0])
  })
  it('records a fair win once, and Chaos separately', () => {
    endRun('victory')
    const normal = game().best
    expect(normal).toBeGreaterThan(5000)
    game().set({ mode: 'chaos', chaosLevel: 3 })
    startRun()
    endRun('victory')
    expect(game().best).toBe(normal)
    expect(game().chaosBest).toBeGreaterThan(normal)
    expect(useRuns.getState().runs.map((r) => r.mode).sort()).toEqual(['chaos', 'normal'])
  })
  it('breaks ties by speed', async () => {
    const { ranking } = await import('../../src/game/runs')
    const run = { name: 'a', score: 9000, stage: 4, carrots: 20, won: true, mode: 'normal' as const, level: 1 as const }
    expect(ranking([{ ...run, id: 'slow', time: 90, at: 1 }, { ...run, id: 'fast', time: 60, at: 2 }], false).map((r) => r.id)).toEqual(['fast', 'slow'])
  })
  it('never touches the network', () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    startRun(); endRun('victory')
    expect(fetch).not.toHaveBeenCalled()
  })
})
