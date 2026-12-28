import { bus } from '../../src/game/bus'
import { input } from '../../src/game/input'
import { field } from '../../src/game/layout'
import { game, type Mode } from '../../src/game/store'
import type { ChaosLevel } from '../../src/game/chaosData'
import { G, foes } from '../../src/sim/state'
import { startRun, step } from '../../src/sim/step'

/**
 * Bots that play the real rules without a screen. Rapier normally moves the two
 * bodies; plain circles stand in for it here, so treat results as a guide to
 * balance rather than a measurement of real players.
 */
export interface Bot { name: string; /** 0-1, or below 0 to stand still. */ skill: number; /** Never finishes the wolf, only eats. */ farmer?: boolean; /** Chance of answering a pounce, if not `skill`. */ dodge?: number }
export const BOTS = {
  idle: { name: 'idle', skill: -1 }, clumsy: { name: 'clumsy', skill: 0.25 }, average: { name: 'average', skill: 0.6 },
  good: { name: 'good', skill: 0.95 }, farmer: { name: 'farmer', skill: 0.95, farmer: true },
  /** Eats and keeps away, but never reacts to a pounce: plain running must not be safe. */
  runner: { name: 'runner', skill: 0.6, dodge: 0 },
} satisfies Record<string, Bot>

export interface Result { won: boolean; wave: number; time: number; carrots: number; bites: number; ended: boolean; stage: number; powers: number; blocked: number; /** Pounces, by wave. */ pounces: number[]; /** Bites and broken shields, by wave. */ hits: number[]; /** When each wave was cleared. */ clears: number[] }

const DT = 1 / 60
const WOLF_R = 0.68
let bites = 0
let powers = 0
let blocked = 0
let clears: number[] = []
let pounces: number[] = []
let hits: number[] = []
bus.on('hurt', () => { bites++; hits[game().wave - 1]++ })
bus.on('lunge', () => { if (G.wolf.state === 'lunge') pounces[game().wave - 1]++ })
bus.on('power', () => { powers++ })
bus.on('shieldPop', () => { blocked++; hits[game().wave - 1]++ })
bus.on('waveClear', () => { clears.push(game().time) })

export function play(bot: Bot, limit = 400, mode: Mode = 'normal', chaosLevel: ChaosLevel = 1): Result {
  game().set({ mode, chaosLevel, calm: false })
  startRun()
  bites = powers = blocked = 0
  clears = []
  pounces = [0, 0, 0]
  hits = [0, 0, 0]
  let t = 0
  let dodging: boolean | null = null
  while (game().phase === 'playing' && t < limit) {
    if (bot.skill >= 0) dodging = think(bot, dodging)
    else input.stick.x = input.stick.y = 0
    step(DT)
    t += DT
    if (G.hitStop <= 0) move()
  }
  const s = game()
  return { won: s.phase === 'victory', wave: s.wave, time: s.time, carrots: s.carrots, bites, ended: s.phase !== 'playing', stage: s.stage, powers, blocked, clears, pounces, hits }
}

function think({ skill, farmer, dodge = skill }: Bot, dodging: boolean | null) {
  const b = G.bunny
  const w = G.wolf
  const { stage } = game()
  const gap = Math.hypot(b.x - w.x, b.z - w.z) || 0.01
  let goal = { x: b.x, z: b.z }
  let least = Infinity
  for (const c of G.carrots) {
    const cost = Math.hypot(c.x - b.x, c.z - b.z) - skill * 0.8 * Math.min(8, Math.hypot(c.x - w.x, c.z - w.z)) - (c.gold ? 3 : 0)
    if (cost < least) { least = cost; goal = c }
  }
  const hunting = !farmer && stage === 4 && w.on && w.state !== 'stunned'
  if (hunting) goal = w
  // Gifts are worth a detour to anyone paying attention.
  if (G.gift && skill > 0.3 && Math.hypot(G.gift.x - b.x, G.gift.z - b.z) < 12) goal = G.gift
  const far = Math.hypot(goal.x - b.x, goal.z - b.z) || 1
  let x = (goal.x - b.x) / far
  let z = (goal.z - b.z) / far
  if (!hunting) for (const o of foes()) {
    const near = Math.hypot(b.x - o.x, b.z - o.z) || 0.01
    if (near >= 5.5) continue
    const fear = skill * 2.2 * (1 - near / 5.5)
    x += ((b.x - o.x) / near) * fear
    z += ((b.z - o.z) / near) * fear
  }
  // Slide around scenery, and stay off the fence when chased.
  for (const o of field.obstacles) {
    const d = Math.hypot(o.x - b.x, o.z - b.z) - o.r - b.radius
    if (d >= 1) continue
    const nx = b.x - o.x
    const nz = b.z - o.z
    const n = Math.hypot(nx, nz) || 1
    const side = Math.sign(x * nz - z * nx) || 1
    x += (nx / n * 0.6 - (nz / n) * side * 0.6) * (1 - d)
    z += (nz / n * 0.6 + (nx / n) * side * 0.6) * (1 - d)
  }
  const edge = Math.hypot(b.x, b.z)
  if (edge > field.radius - 1.6 && gap < 6) { x -= (b.x / edge) * 0.8; z -= (b.z / edge) * 0.8 }
  if (w.state === 'windup') {
    dodging ??= Math.random() < dodge
    // Away from the arrow, to whichever side of it the bunny already is.
    if (dodging && w.t > w.dur * 0.6) {
      const side = Math.sign((b.x - w.x) * Math.cos(w.yaw) - (b.z - w.z) * Math.sin(w.yaw)) || 1
      x = Math.cos(w.yaw) * side
      z = -Math.sin(w.yaw) * side
    }
  } else if (w.state === 'lunge') {
    if (dodging && w.t > 0.02 && gap < 4) {
      if (stage === 2 && b.cdDash <= 0) input.dashBuffer = 0.1
      else if (stage < 3) input.actionBuffer = 0.1
    }
  } else dodging = null
  if (stage === 3 && w.on && gap < 2.6 && Math.random() < skill * 0.12) input.actionBuffer = 0.1
  if (!farmer && stage === 4 && w.on && gap < 3.8 && Math.random() < skill * 0.08) input.actionBuffer = 0.1
  // World directions to the tilted camera's stick.
  const len = Math.hypot(x, z) || 1
  input.stick.x = ((x - z) / len) * Math.SQRT1_2
  input.stick.y = ((-x - z) / len) * Math.SQRT1_2
  return dodging
}

function move() {
  const b = G.bunny
  const pack = G.wolves.filter((w) => w.on)
  for (const a of [b, ...pack]) {
    const wolf = a === b ? null : a as typeof pack[number]
    const r = wolf ? WOLF_R : b.radius
    const was = { x: a.x, z: a.z }
    a.x += (a.vx + a.kx) * DT
    a.z += (a.vz + a.kz) * DT
    const push = (ox: number, oz: number, min: number) => {
      const d = Math.hypot(a.x - ox, a.z - oz) || 0.01
      if (d < min) { a.x = ox + ((a.x - ox) / d) * min; a.z = oz + ((a.z - oz) / d) * min }
    }
    const flying = (w: typeof pack[number]) => w.state === 'vault' || w.state === 'defeated'
    if (!wolf || !flying(wolf)) {
      for (const o of field.obstacles) push(o.x, o.z, o.r + r)
      for (const o of [b, ...pack]) if (o !== a && !a.ghost && !o.ghost && !(o !== b && flying(o as typeof pack[number]))) push(o.x, o.z, r + (o === b ? b.radius : WOLF_R))
    }
    const d = Math.hypot(a.x, a.z)
    if (d > field.radius - r) { a.x *= (field.radius - r) / d; a.z *= (field.radius - r) / d }
    if (wolf) { wolf.ax = (wolf.x - was.x) / DT; wolf.az = (wolf.z - was.z) / DT }
    a.teleport = false
  }
}
