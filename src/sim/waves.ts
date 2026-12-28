import { bus } from '../game/bus'
import { BREATHER, CARROTS_PER_WAVE, FURY, MAX_HEALTH, WAVES, WAVE_HEARTS } from '../game/config'
import { t } from '../game/lang'
import { field, isFree, setField } from '../game/layout'
import { game } from '../game/store'
import { damp, smooth } from '../lib/math'
import { growTo } from './combat'
import { dropGift, resetPowers } from './powers'
import { G, foes, newWolf } from './state'

/** Chaos Mode keeps its single wolf and its small island. */
export const hasWaves = () => game().mode === 'normal'
export const lastWave = () => !hasWaves() || game().wave >= WAVES.length

const shout = (title: string, sub: string) => game().set({ banner: { id: G.time + Math.random(), title, sub } })

/** What the health bars show: one entry per wolf of this wave, 0-1. */
export function showPack() {
  game().set({ pack: G.wolves.slice(0, game().pack.length).map((w) => (w.on ? w.hp / w.maxHp : 0)) })
}

/** Everyone is down. The island grows, and there is a moment to breathe. */
export function clearWave() {
  const s = game()
  const n = s.wave
  const wave = n + 1
  G.breather = BREATHER
  G.bossTime = G.bossHeals = 0
  setField(wave)
  const health = Math.min(MAX_HEALTH, s.health + WAVE_HEARTS)
  if (health > s.health) bus.emit('float', { x: G.bunny.x, y: 2.8, z: G.bunny.z, text: t(health > s.health + 1 ? '+2 hearts' : '+1 heart'), kind: 'heal' })
  s.set({ wave, health })
  // Every wave starts from scratch: tiny, without dash, kick, slam or super powers.
  growTo(0)
  resetPowers()
  shout(t('Wave {n} clear!', { n }), t('Bigger island, tiny bunny. Eat up again!'))
  for (let i = 0; i < CARROTS_PER_WAVE; i++) G.spawnQueue.push(1.5 + i * 0.4)
  bus.emit('waveClear', { n })
  bus.emit('quake', { up: 3 })
  bus.emit('shake', { power: 0.5 })
}

/** Wolves arrive along the far side of the fence, never on top of the bunny. */
function arrive() {
  const { wave } = game()
  const { wolves, hp } = WAVES[wave - 1]
  const away = Math.atan2(-G.bunny.z, -G.bunny.x)
  for (let i = 0; i < wolves; i++) {
    let x = 0
    let z = 0
    for (let k = 0; k < 40; k++) {
      const a = away + (i - (wolves - 1) / 2) * 0.55 + (k % 2 ? -1 : 1) * k * 0.05
      const r = field.radius - 1.4 - (k % 5) * 0.5
      x = Math.cos(a) * r
      z = Math.sin(a) * r
      if (isFree(x, z, 0.8)) break
    }
    Object.assign(G.wolves[i], newWolf(x, z, hp), { on: true, teleport: true, yaw: Math.atan2(G.bunny.x - x, G.bunny.z - z), dur: 1.5 + i * 0.25, attackCd: 1 + i * 0.7, side: i % 2 ? -1 : 1 })
    bus.emit('poof', { x, z })
  }
  G.wolf = G.wolves[0]
  game().set({ pack: Array(wolves).fill(1) })
  shout(t('Wave {n}', { n: wave }), t('{n} wolves are coming!', { n: wolves }))
  bus.emit('wave', { n: wave })
  dropGift()
}

export function updateWaves(dt: number) {
  // The first wave has a present too, once the howling is over.
  if (G.gifts === 0 && hasWaves() && G.time > 2.5) dropGift()
  if (G.breather > 0 && (G.breather -= dt) <= 0) { G.breather = 0; arrive() }
}

/** The fence follows the rules with a little spring; only the picture uses it. */
export function updateEdge(dt: number) {
  G.edge = Math.abs(field.radius - G.edge) < 0.004 ? field.radius : damp(G.edge, field.radius, 2.6, dt)
}

const FLY = 0.95
/** A beaten wolf that is not the last one: up, over, flat on its back, gone. */
export function tumble(dt: number) {
  const w = G.wolf
  w.t += dt
  w.hitT += dt
  w.vx = w.vz = 0
  w.kx = damp(w.kx, 0, 2, dt)
  w.kz = damp(w.kz, 0, 2, dt)
  const p = Math.min(1, w.t / FLY)
  w.y = Math.sin(p * Math.PI) * 3.4
  w.spin = p * Math.PI * 4
  if (w.t >= FLY && w.t - dt < FLY) bus.emit('land', w)
  w.flop = smooth((w.t - FLY + 0.1) / 0.15)
  if (w.t < 2.2) return
  w.on = false
  bus.emit('poof', { x: w.x, z: w.z })
}

/**
 * Picks the wolf that the camera, the pointer and the mood text follow: whoever
 * is attacking, or else the nearest. Sticks with its choice unless another is
 * clearly closer, so nothing flickers.
 */
export function focus(was: typeof G.wolf) {
  const pack = foes()
  const far = (w: typeof G.wolf) => Math.hypot(w.x - G.bunny.x, w.z - G.bunny.z) - (w.state === 'windup' || w.state === 'lunge' ? 8 : 0) - (w === was ? 1.6 : 0)
  G.wolf = pack.length ? pack.reduce((a, b) => (far(b) < far(a) ? b : a)) : was
}

/** A Bunny Boss who will not finish the fight meets ever faster wolves. */
const patience = () => (G.bossTime < FURY.after ? 1 : Math.min(FURY.max, 1 + FURY.step * (1 + Math.floor((G.bossTime - FURY.after) / FURY.every))))
/** Later waves are quicker to begin with. */
export const fury = () => patience() * WAVES[game().wave - 1].pace
