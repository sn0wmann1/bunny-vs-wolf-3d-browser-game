import { bus } from '../game/bus'
import { CARROTS_MAX, CARROTS_ON_FIELD } from '../game/config'
import { field, isFree } from '../game/layout'
import { collect } from './combat'
import { hasPower } from './powers'
import { chaosOn } from './chaos'
import { MAGNET_RANGE } from '../game/powers'
import { G, foes } from './state'

/** Bonus carrots from cheat codes, near the bunny. */
export function sproutExtra(n: number, range: number) {
  for (let i = 0, tries = n * 40; i < tries && n > 0 && G.carrots.length < CARROTS_MAX; i++) {
    const a = Math.random() * Math.PI * 2
    // Reaches further out as tries run low, so a crowded corner still delivers.
    const r = 1.6 + Math.random() * (range + (i / tries) * 8)
    const x = G.bunny.x + Math.cos(a) * r
    const z = G.bunny.z + Math.sin(a) * r
    if (!isFree(x, z, 0.6) || G.carrots.some((c) => Math.hypot(c.x - x, c.z - z) < 0.9)) continue
    G.carrots.push({ id: G.nextCarrotId++, x, z, gold: false, age: 0, rot: Math.random() * 6, extra: true })
    bus.emit('sprout', { x, z })
    n--
  }
}

function spawn() {
  // Prefer spots away from everyone; relax the rules if the field is crowded.
  for (let i = 0; i < 80; i++) {
    const strict = i < 50
    const a = Math.random() * Math.PI * 2
    const r = Math.sqrt(Math.random()) * (field.radius - 0.9)
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (!isFree(x, z, 0.75)) continue
    if (Math.hypot(x - G.bunny.x, z - G.bunny.z) < (strict ? 4 : 2)) continue
    if (strict && foes().some((w) => Math.hypot(x - w.x, z - w.z) < 3)) continue
    if (G.carrots.some((c) => Math.hypot(c.x - x, c.z - z) < (strict ? 3.5 : 1.2))) continue
    G.sinceGold++
    const gold = G.sinceGold > 5 && Math.random() < 0.35
    if (gold) G.sinceGold = 0
    G.carrots.push({ id: G.nextCarrotId++, x, z, gold, age: 0, rot: Math.random() * 6 })
    bus.emit('sprout', { x, z })
    return
  }
}

export function seedCarrots() {
  while (G.carrots.length < CARROTS_ON_FIELD) {
    const n = G.carrots.length
    spawn()
    if (G.carrots.length === n) break
  }
}

/** Red carrots bite. Every third one, so there is always something safe to eat. */
export const isTraitor = (c: { id: number; gold: boolean }) => !c.gold && c.id % 3 === 0 && chaosOn('BETRAYAL')

export function updateCarrots(dt: number) {
  const b = G.bunny
  for (let i = G.carrots.length - 1; i >= 0; i--) {
    const c = G.carrots[i]
    if (c.fall) { c.fall = Math.max(0, c.fall - 13 * dt); if (!c.fall) bus.emit('sprout', c); continue }
    c.age += dt
    if (c.age < 0.35) continue
    const dx = b.x - c.x
    const dz = b.z - c.z
    const d = Math.hypot(dx, dz)
    // A gentle magnet makes grabbing feel generous.
    const strong = hasPower('magnet')
    const magnet = strong ? MAGNET_RANGE : b.radius + 1.25
    if (chaosOn('BETRAYAL')) {
      // On the run. Slower than any bunny, faster than is dignified.
      if (d < 5) {
        const nx = c.x - (dx / d) * 3.1 * dt
        const nz = c.z - (dz / d) * 3.1 * dt
        if (isFree(nx, nz, 0.5)) { c.x = nx; c.z = nz }
      }
    } else if (d < magnet) {
      const pull = Math.min(d, (strong ? 16 : 9) * (1 - d / magnet + 0.25) * dt)
      c.x += (dx / (d || 1)) * pull
      c.z += (dz / (d || 1)) * pull
    }
    if (d < b.radius + 0.4) {
      G.carrots.splice(i, 1)
      if (!c.extra) G.spawnQueue.push(1.1)
      collect(c.x, c.z, c.gold, isTraitor(c))
    }
  }
  for (let i = G.spawnQueue.length - 1; i >= 0; i--) {
    if ((G.spawnQueue[i] -= dt) <= 0) { G.spawnQueue.splice(i, 1); spawn() }
  }
}
