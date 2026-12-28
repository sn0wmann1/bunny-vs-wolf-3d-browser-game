import { bus } from '../game/bus'
import { t } from '../game/lang'
import { field, isFree } from '../game/layout'
import { FRIENDS, GIFT_EVERY, POWERS, powerOf, type PowerId } from '../game/powers'
import { game } from '../game/store'
import { turnToward } from '../lib/math'
import { hitWolf } from './combat'
import { G, dirX, dirZ, foes } from './state'
import { steer } from './steering'

export const hasPower = (id: PowerId) => (G.power[id] ?? 0) > 0
const show = () => game().set({ powers: POWERS.filter((p) => hasPower(p.id)).map((p) => p.id) })

/** Every kind turns up once before any repeats. Friends always come first. */
function draw(): PowerId {
  if (!G.bag.length) G.bag = POWERS.map((p) => p.id).filter((id) => id !== 'friends' || G.gifts > 0).sort(() => Math.random() - 0.5)
  G.gifts++
  return G.gifts === 1 ? 'friends' : G.bag.pop()!
}

/** Leaves a gift within easy reach. While one is waiting, the next is owed. */
export function dropGift() {
  if (G.gift) { G.owed = Math.min(2, G.owed + 1); return }
  for (let i = 0; i < 80; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 3.5 + Math.random() * (4 + i * 0.12)
    const x = G.bunny.x + Math.cos(a) * r
    const z = G.bunny.z + Math.sin(a) * r
    if (!isFree(x, z, 0.9) || foes().some((w) => Math.hypot(w.x - x, w.z - z) < 2.5)) continue
    G.gift = { x, z, id: draw(), age: 0 }
    bus.emit('gift', { x, z })
    return
  }
  G.owed = Math.min(2, G.owed + 1)
}

/** Eating always leads somewhere, even for a full-grown bunny. */
export function chargeGift() {
  if (game().mode !== 'normal') return
  G.charge++
  if (G.charge >= GIFT_EVERY) { G.charge = 0; dropGift() }
  game().set({ charge: G.charge })
}

export function usePower(id: PowerId) {
  const p = powerOf(id)
  const b = G.bunny
  G.power[id] = p.dur || Infinity
  if (id === 'friends') {
    G.friends = Array.from({ length: FRIENDS.count }, (_, i) => {
      const a = (i / FRIENDS.count) * Math.PI * 2
      return { x: b.x + Math.cos(a) * 1.4, z: b.z + Math.sin(a) * 1.4, yaw: a, t: i * 0.3, rest: 0.4 + i * 0.5, side: i % 2 ? 1 : -1 }
    })
    for (const f of G.friends) bus.emit('poof', f)
  }
  // Call off any attack already under way.
  if (id === 'frost') for (const w of foes()) Object.assign(w, { state: 'chase', t: 0, y: 0, vx: 0, vz: 0, kx: 0, kz: 0, speed: 0 })
  show()
  game().set({ banner: { id: G.time + Math.random(), title: t(p.name), sub: t(p.text) } })
  bus.emit('power', { id, x: b.x, z: b.z })
}

function stopPower(id: PowerId) {
  delete G.power[id]
  if (id === 'friends') { for (const f of G.friends) bus.emit('poof', f); G.friends = [] }
  show()
}

/** Ends every power and forgets the gift on the field and the carrots counted towards the next. */
export function resetPowers() {
  for (const p of POWERS) if (hasPower(p.id)) stopPower(p.id)
  G.gift = null
  G.owed = G.charge = 0
  game().set({ charge: 0 })
}

/** Takes the bite instead of the bunny. */
export function breakShield(): boolean {
  if (!hasPower('shield')) return false
  stopPower('shield')
  bus.emit('shieldPop', { x: G.bunny.x, z: G.bunny.z })
  bus.emit('float', { x: G.bunny.x, y: G.bunny.scale * 2, z: G.bunny.z, text: t('BLOCKED!'), kind: 'dodge' })
  return true
}

export function updatePowers(dt: number) {
  const b = G.bunny
  const g = G.gift
  if (g) {
    g.age += dt
    if (g.age > 0.4 && Math.hypot(b.x - g.x, b.z - g.z) < b.radius + 0.85) { G.gift = null; usePower(g.id) }
  } else if (G.owed > 0) { G.owed--; dropGift() }
  // Nothing runs out while there is nobody to use it on.
  if (G.breather <= 0) for (const p of POWERS) if (p.dur && hasPower(p.id) && (G.power[p.id]! -= dt) <= 0) stopPower(p.id)
  for (const f of G.friends) { friend(f, dt); if (game().phase !== 'playing') return }
}

const heading = { x: 0, z: 1 }
function friend(f: (typeof G.friends)[number], dt: number) {
  f.t += dt
  f.rest -= dt
  const b = G.bunny
  const pack = foes()
  const near = (w: { x: number; z: number }) => Math.hypot(w.x - f.x, w.z - f.z)
  const wolf = f.rest <= 0.6 && pack.length ? pack.reduce((p, q) => (near(q) < near(p) ? q : p)) : null
  // Between bonks they keep the bunny company.
  const goal = wolf ?? { x: b.x + dirX(f.t * 0.9 + f.side * 2) * 2, z: b.z + dirZ(f.t * 0.9 + f.side * 2) * 2 }
  const d = near(goal) || 0.01
  if (wolf && d < 1.25) {
    if (f.rest > 0) return
    f.rest = FRIENDS.rest
    hitWolf(FRIENDS.damage, 6, FRIENDS.stun, 'BONK!', wolf, f)
    return
  }
  if (d < 0.5) return
  steer(heading, f.x, f.z, (goal.x - f.x) / d, (goal.z - f.z) / d, dirX(f.yaw), dirZ(f.yaw), 0.3, d, f.side)
  f.yaw = turnToward(f.yaw, Math.atan2(heading.x, heading.z), 12 * dt)
  const v = FRIENDS.speed * Math.min(1, d) * dt
  f.x += dirX(f.yaw) * v
  f.z += dirZ(f.yaw) * v
  for (const o of field.obstacles) {
    const q = Math.hypot(f.x - o.x, f.z - o.z) || 0.01
    const min = o.r + 0.3
    if (q < min) { f.x = o.x + ((f.x - o.x) / q) * min; f.z = o.z + ((f.z - o.z) / q) * min }
  }
}
