import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { activate } from '../../src/game/cheats'
import { BREATHER, FURY, STAGES, WAVES } from '../../src/game/config'
import { input } from '../../src/game/input'
import { profile, useProfile } from '../../src/game/profile'
import { installProgress } from '../../src/game/progress'
import { GIFT_EVERY, POWERS } from '../../src/game/powers'
import { game } from '../../src/game/store'
import { collect, endRun, growTo, hitWolf, hurtBunny } from '../../src/sim/combat'
import { G, foes } from '../../src/sim/state'
import { startRun, step } from '../../src/sim/step'
import { field, isFree, OUTER, obstaclesAt } from '../../src/game/layout'
import { hasPower, usePower } from '../../src/sim/powers'
import { fury } from '../../src/sim/waves'

const stop = installProgress()
afterAll(stop)
/** Keeps a run going without a wolf interfering. */
const wait = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) { G.bunny.invuln = 9; for (const w of foes()) Object.assign(w, { state: 'stunned', t: 0, dur: 9999 }); step(1 / 60) } }

beforeEach(() => {
  localStorage.clear()
  // Everything already celebrated, so no level-up pauses the run.
  useProfile.setState({ xp: 6650, shown: 20, awards: [] })
  game().set({ mode: 'normal', fx: [], armed: [] })
  startRun()
})

describe('rules', () => {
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
  it('gives assisted runs no XP', () => {
    expect(activate('CARROTS')).toBe(true)
    const { xp, wins } = profile()
    collect(0, 0, true)
    clearAll()
    endRun('victory')
    expect(game().assisted).toBe(true)
    expect([profile().xp, profile().wins]).toEqual([xp, wins])
  })
})

/** Beats every wolf in play, as a Bunny Boss. */
function clearAll() {
  growTo(22)
  for (const w of foes()) if (game().phase === 'playing') hitWolf(9999, 1, 1, 'SLAM!', w)
}

describe('waves', () => {
  it('brings one more wolf and a bigger island each time, and ends after the last', () => {
    const seen: [number, number][] = []
    for (const [i] of WAVES.entries()) {
      expect(game().wave).toBe(i + 1)
      seen.push([foes().length, field.radius])
      clearAll()
      if (i < WAVES.length - 1) {
        expect([game().phase, foes().length, game().stage]).toEqual(['playing', 0, 1])
        wait(BREATHER + 0.5)
      }
    }
    expect(seen).toEqual(WAVES.map((w) => [w.wolves, w.arena]))
    expect(seen.map((x) => x[0])).toEqual([1, 2, 3])
    expect(seen[2][1]).toBeGreaterThan(seen[1][1])
    expect(game().phase).toBe('victory')
  })
  it('starts every wave tiny, without powers or progress towards a gift', () => {
    for (let i = 0; i < GIFT_EVERY + 2; i++) collect(0, 0, false)
    for (const p of POWERS) usePower(p.id)
    clearAll()
    const s = game()
    expect([s.stage, s.growth, s.powers, s.charge]).toEqual([1, 0, [], 0])
    expect([G.gift, G.friends.length, G.owed, G.bunny.targetScale]).toEqual([null, 0, 0, STAGES[1].scale])
    input.dashBuffer = 0.3
    wait(0.5)
    expect(G.bunny.action).not.toBe('dash')
    for (let i = 0; i < STAGES[2].need; i++) collect(0, 0, false)
    expect(game().stage).toBe(2)
  })
  it('starts over on the first island', () => {
    clearAll()
    startRun()
    expect([game().wave, field.radius, foes().length]).toEqual([1, WAVES[0].arena, 1])
  })
  it('keeps fighting while one wolf is left', () => {
    clearAll(); wait(BREATHER + 0.5); growTo(22)
    hitWolf(9999, 1, 1, 'SLAM!', foes()[0])
    expect([foes().length, game().wave, game().phase]).toEqual([1, 2, 'playing'])
  })
  it('only lets one wolf pounce at a time', () => {
    clearAll(); wait(BREATHER + 2); clearAll(); wait(BREATHER + 2)
    for (const w of foes()) Object.assign(w, { state: 'chase', t: 0 })
    let most = 0
    for (let i = 0; i < 1800; i++) {
      G.bunny.invuln = 0
      game().set({ health: 4 })
      step(1 / 60)
      G.wolves.forEach((w, k) => { w.x = [2, -2, 0][k] + G.bunny.x; w.z = [0, 0, 2.5][k] + G.bunny.z })
      most = Math.max(most, foes().filter((w) => w.state === 'windup' || w.state === 'lunge').length)
    }
    expect(most).toBe(1)
  })
  it('leaves room to walk around everything that rises', () => {
    for (const [i, a] of obstaclesAt(3).entries()) for (const b of obstaclesAt(3).slice(i + 1)) {
      if (OUTER.includes(a as never) || OUTER.includes(b as never)) expect(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r, `${a.kind} ${b.kind}`).toBeGreaterThan(1.9)
    }
    for (const o of OUTER) expect(Math.hypot(o.x, o.z) - o.r, o.kind).toBeGreaterThan(WAVES[o.wave - 2].arena - 1.6)
  })
  it('keeps Chaos Mode to one wolf', () => {
    game().set({ mode: 'chaos', chaosLevel: 1 })
    startRun()
    clearAll()
    expect([game().wave, game().phase]).toEqual([1, 'victory'])
  })
  it('counts the first wolf for the awards', () => {
    clearAll()
    expect(profile().awards).toEqual(expect.arrayContaining(['slayer', 'speed']))
  })
})

describe('super powers', () => {
  it('leaves a gift after enough carrots, and friends come first', () => {
    for (let i = 0; i < GIFT_EVERY; i++) collect(0, 0, false)
    expect(G.gift?.id).toBe('friends')
    expect(isFree(G.gift!.x, G.gift!.z, 0.5)).toBe(true)
    wait(0.5)
    Object.assign(G.bunny, { x: G.gift!.x, z: G.gift!.z })
    wait(0.1)
    expect([G.gift, G.friends.length, game().powers]).toEqual([null, 3, ['friends']])
  })
  it('welcomes every run with a gift', () => {
    wait(1)
    expect(G.gift).toBeNull()
    wait(2)
    expect(G.gift?.id).toBe('friends')
  })
  it('gives no gifts in Chaos Mode', () => {
    game().set({ mode: 'chaos', chaosLevel: 1 })
    startRun()
    for (let i = 0; i < 20; i++) collect(0, 0, false)
    expect(G.gift).toBeNull()
  })
  it('friends hurt the wolf, then go home', () => {
    growTo(22)
    usePower('friends')
    const { hp } = G.wolf
    wait(8)
    expect(G.wolf.hp).toBeLessThan(hp)
    wait(8)
    expect([G.friends.length, hasPower('friends')]).toEqual([0, false])
  })
  it('the shield takes one bite', () => {
    usePower('shield')
    hurtBunny()
    expect([game().health, hasPower('shield')]).toEqual([4, false])
    hurtBunny()
    expect(game().health).toBe(3)
  })
  it('the freeze stops the wolf, for a while', () => {
    Object.assign(G.wolf, { state: 'chase', t: 0 })
    usePower('frost')
    const at = { x: G.wolf.x, z: G.wolf.z }
    for (let i = 0; i < 60; i++) step(1 / 60)
    expect([G.wolf.vx, G.wolf.vz, G.wolf.x, G.wolf.z]).toEqual([0, 0, at.x, at.z])
    wait(5)
    expect(hasPower('frost')).toBe(false)
  })
  it('the magnet pulls carrots from far away', () => {
    usePower('magnet')
    const before = game().carrots
    wait(3)
    expect(game().carrots).toBeGreaterThan(before)
  })
  it('does not count as cheating, and ends with the run', () => {
    for (const p of POWERS) usePower(p.id)
    expect(game().assisted).toBe(false)
    endRun('gameover')
    expect([game().powers, G.power]).toEqual([[], {}])
  })
})
