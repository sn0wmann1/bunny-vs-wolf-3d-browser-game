import { bus } from '../../src/game/bus'
import { input } from '../../src/game/input'
import { OBSTACLES } from '../../src/game/layout'
import { game, type Mode } from '../../src/game/store'
import type { ChaosLevel } from '../../src/game/chaosData'
import { G } from '../../src/sim/state'
import { startRun, step } from '../../src/sim/step'

/**
 * Bots that play the real rules without a screen. Rapier normally moves the two
 * bodies; plain circles stand in for it here, so treat results as a guide to
 * balance rather than a measurement of real players.
 */
export interface Bot { name: string; /** 0-1, or below 0 to stand still. */ skill: number; /** Never finishes the wolf, only eats. */ farmer?: boolean }
export const BOTS = {
  idle: { name: 'idle', skill: -1 }, clumsy: { name: 'clumsy', skill: 0.25 }, average: { name: 'average', skill: 0.6 },
  good: { name: 'good', skill: 0.95 }, farmer: { name: 'farmer', skill: 0.95, farmer: true },
} satisfies Record<string, Bot>

export interface Result { won: boolean; score: number; time: number; carrots: number; bites: number; ended: boolean; stage: number; oldScore: number }

const DT = 1 / 60
const WOLF_R = 0.68
let bites = 0
/** What Season 1 would have paid, for comparison. */
let old = 0
bus.on('hurt', () => { bites++ })
bus.on('collect', ({ gold, combo }) => { old += (gold ? 300 : 100) * combo })
bus.on('hitWolf', ({ power }) => { old += Math.round(power * 30 * 15) })
bus.on('dodge', () => { old += 50 })
bus.on('bonk', () => { old += 150 })

export function play(bot: Bot, limit = 400, mode: Mode = 'normal', chaosLevel: ChaosLevel = 1): Result {
  game().set({ mode, chaosLevel, calm: false })
  startRun()
  bites = old = 0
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
  const won = s.phase === 'victory'
  return { won, score: s.score, time: s.time, carrots: s.carrots, bites, ended: s.phase !== 'playing', stage: s.stage, oldScore: old + (won ? Math.max(0, (240 - s.time) * 20) + s.health * 500 : 0) }
}

function think({ skill, farmer }: Bot, dodging: boolean | null) {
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
  const hunting = !farmer && stage === 4 && w.state !== 'stunned'
  if (hunting) goal = w
  const far = Math.hypot(goal.x - b.x, goal.z - b.z) || 1
  let x = (goal.x - b.x) / far
  let z = (goal.z - b.z) / far
  if (!hunting && gap < 5.5) {
    const fear = skill * 2.2 * (1 - gap / 5.5)
    x += ((b.x - w.x) / gap) * fear
    z += ((b.z - w.z) / gap) * fear
  }
  // Slide around scenery, and stay off the fence when chased.
  for (const o of OBSTACLES) {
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
  if (edge > 10.3 && gap < 6) { x -= (b.x / edge) * 0.8; z -= (b.z / edge) * 0.8 }
  if (w.state === 'windup') {
    dodging ??= Math.random() < skill
    if (dodging) { x = Math.cos(w.yaw); z = -Math.sin(w.yaw) }
  } else if (w.state === 'lunge') {
    if (dodging && w.t > 0.02 && gap < 4) {
      if (stage === 2 && b.cdDash <= 0) input.dashBuffer = 0.1
      else if (stage < 3) input.actionBuffer = 0.1
    }
  } else dodging = null
  if (stage === 3 && gap < 2.6 && Math.random() < skill * 0.12) input.actionBuffer = 0.1
  if (!farmer && stage === 4 && gap < 3.8 && Math.random() < skill * 0.08) input.actionBuffer = 0.1
  // World directions to the tilted camera's stick.
  const len = Math.hypot(x, z) || 1
  input.stick.x = ((x - z) / len) * Math.SQRT1_2
  input.stick.y = ((-x - z) / len) * Math.SQRT1_2
  return dodging
}

function move() {
  const b = G.bunny
  const w = G.wolf
  for (const [a, r, other, or] of [[b, b.radius, w, WOLF_R], [w, WOLF_R, b, b.radius]] as const) {
    const was = { x: a.x, z: a.z }
    a.x += (a.vx + a.kx) * DT
    a.z += (a.vz + a.kz) * DT
    const push = (ox: number, oz: number, min: number) => {
      const d = Math.hypot(a.x - ox, a.z - oz) || 0.01
      if (d < min) { a.x = ox + ((a.x - ox) / d) * min; a.z = oz + ((a.z - oz) / d) * min }
    }
    if (!(a === w && w.state === 'vault')) for (const o of OBSTACLES) push(o.x, o.z, o.r + r)
    if (!a.ghost && !other.ghost && w.state !== 'vault') push(other.x, other.z, r + or)
    const d = Math.hypot(a.x, a.z)
    if (d > 11.9 - r) { a.x *= (11.9 - r) / d; a.z *= (11.9 - r) / d }
    if (a === w) { w.ax = (w.x - was.x) / DT; w.az = (w.z - was.z) / DT }
    a.teleport = false
  }
}
