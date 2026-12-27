import { t } from '../game/lang'
import { bus } from '../game/bus'
import { DIFFICULTY, EVENTS, eventOf, type ChaosDef, type ChaosId } from '../game/chaosData'
import { CARROTS_MAX, WOLF } from '../game/config'
import { isFree } from '../game/layout'
import { game } from '../game/store'
import { damp } from '../lib/math'
import { hurtBunny, score, setWolf } from './combat'
import { G } from './state'

export interface Clone { x: number; z: number; yaw: number; t: number }
type BossState = 'aim' | 'lock' | 'drop' | 'lift'

const fresh = () => ({
  meter: 0,
  /** Seconds left on each running event. */
  left: {} as Partial<Record<ChaosId, number>>,
  recent: [] as ChaosId[],
  seen: new Set<ChaosId>(),
  /** How the stick is bent while controls are scrambled: a 2x2 matrix. */
  bend: [1, 0, 0, 1],
  swap: false,
  /** Extra camera heading, and where the camera really looks. */
  camYaw: 0,
  viewYaw: Math.PI / 4,
  wolfScale: 1,
  pads: [] as { x: number; z: number; r: number }[],
  /** Lava level, 0-1. Above 0.95 it burns. */
  lava: 0,
  burnt: false,
  clones: [] as Clone[],
  beat: 0,
  freeze: 0,
  boss: null as null | { state: BossState; t: number; x: number; z: number; y: number; wolfHits: number },
  bossDone: false,
  /** The settings page got its way: the developer turns up at once. */
})
export const C = { ...fresh(), summon: false }

export const PAD_R = 1.75
const PATIENCE = 6
const HOVER = 3.2
export const SMASH_R = 1.95

export const isChaos = () => game().mode === 'chaos'
export const chaosOn = (id: ChaosId) => game().chaos.includes(id)
export const wolfRadius = () => WOLF.radius * C.wolfScale
export const chaosMult = () => (isChaos() ? DIFFICULTY[game().chaosLevel].mult : 1)

export function resetChaos() {
  Object.assign(C, fresh())
}

const setLive = (id: ChaosId, on: boolean) => game().set({ chaos: on ? [...game().chaos.filter((x) => x !== id), id] : game().chaos.filter((x) => x !== id) })
const shout = (title: string, sub: string) => game().set({ banner: { id: G.time + Math.random(), title: t(title), sub: t(sub) } })

/** Starts an event. Exported so the settings page and tests can cause trouble directly. */
export function unleash(id: ChaosId) {
  const def = eventOf(id)
  const b = G.bunny
  C.left[id] = def.dur * (id === 'FAKEWIN' ? 1 : DIFFICULTY[game().chaosLevel].stretch)
  C.recent = [id, ...C.recent].slice(0, 5)
  C.seen.add(id)
  C.beat = 0
  setLive(id, true)
  if (id !== 'FAKEWIN') shout(def.title, def.sub)
  bus.emit('chaos', { id })
  switch (id) {
    case 'CLONES':
      C.clones = Array.from({ length: 4 }, (_, i) => {
        const a = (i / 4) * Math.PI * 2 + 0.6
        return { x: Math.cos(a) * 9, z: Math.sin(a) * 9, yaw: 0, t: i }
      })
      for (const c of C.clones) bus.emit('poof', c)
      break
    case 'LAVA': C.pads = pickPads(b.x, b.z); C.burnt = false; break
    case 'FAKEWIN': C.freeze = C.left[id]!; game().set({ fakeWin: true, banner: null }); bus.emit('fakeWin', {}); break
    case 'GRAVITY': bus.emit('quake', { up: 3.5 }); break
  }
}

/** Safe circles: one always close, the rest spread out. */
function pickPads(x: number, z: number) {
  const pads: { x: number; z: number; r: number }[] = []
  for (let i = 0; i < 300 && pads.length < 4; i++) {
    const near = pads.length === 0
    const a = Math.random() * Math.PI * 2
    const r = near ? 1 + Math.random() * 3 : Math.sqrt(Math.random()) * 10
    const px = near ? x + Math.cos(a) * r : Math.cos(a) * r
    const pz = near ? z + Math.sin(a) * r : Math.sin(a) * r
    if (isFree(px, pz, 1.1) && !pads.some((p) => Math.hypot(p.x - px, p.z - pz) < 5)) pads.push({ x: px, z: pz, r: PAD_R })
  }
  return pads.length ? pads : [{ x, z, r: PAD_R }]
}

function finish(id: ChaosId) {
  delete C.left[id]
  setLive(id, false)
  if (id === 'CLONES') { C.clones.forEach((c) => bus.emit('poof', c)); C.clones = [] }
  if (id === 'SPIN') C.camYaw = 0
  if (id === 'SCRAMBLE') { C.bend = [1, 0, 0, 1]; C.swap = false }
  if (id === 'FAKEWIN') { C.freeze = 0; game().set({ fakeWin: false }) }
  bus.emit('chaosEnd', { id, clean: id === 'LAVA' && !C.burnt })
  if (id !== 'FAKEWIN') score({ events: G.tally.events + 1 }, G.bunny.x, G.bunny.z, 'SURVIVED', 'dodge', 2.4)
}

/** The player believed it. Or time ran out. */
export function closeFakeWin(clicked: boolean) {
  if (!game().fakeWin) return
  finish('FAKEWIN')
  bus.emit('fooled', { clicked })
  // Time to find your feet: the wolf is as surprised as you are.
  G.bunny.invuln = Math.max(G.bunny.invuln, 1)
  setWolf('stunned', 0.8)
}

/** Runs even while the fake victory has everything else frozen. */
export function tickFreeze(dt: number): boolean {
  if (C.freeze <= 0) return false
  C.freeze -= dt
  if (C.freeze <= 0) closeFakeWin(false)
  return true
}

function choose(): ChaosDef | null {
  const live = game().chaos.map((id) => eventOf(id).tag)
  const pool = EVENTS.filter((e) => !live.includes(e.tag) && !(e.wild && game().calm) && !(e.id === 'FAKEWIN' && (G.time < 25 || live.length > 0)))
  const newish = pool.filter((e) => !C.recent.includes(e.id))
  const from = newish.length ? newish : pool
  // Unseen trouble is twice as likely, so a run shows variety.
  const weighted = from.flatMap((e) => (C.seen.has(e.id) ? [e] : [e, e]))
  return weighted[Math.floor(Math.random() * weighted.length)] ?? null
}

/** One tick of the director and everything it has set loose. */
export function tickChaos(dt: number) {
  if (!isChaos()) return
  const d = DIFFICULTY[game().chaosLevel]
  for (const k of Object.keys(C.left) as ChaosId[]) if ((C.left[k]! -= dt) <= 0) finish(k)

  if (C.boss) bossStep(dt)
  else if (C.summon && G.time > 3) { C.summon = false; startBoss() }
  else {
    if (game().chaos.length < d.atOnce) C.meter = Math.min(100, C.meter + (100 / d.fill) * dt)
    if (C.meter >= 100 && G.wolf.state !== 'intro') {
      C.meter = 0
      if (!C.bossDone && G.time > 40 && Math.random() < d.boss) startBoss()
      else { const e = choose(); if (e) unleash(e.id) }
    }
  }

  C.wolfScale = damp(C.wolfScale, chaosOn('GIANTWOLF') ? 1.9 : 1, 5, dt)
  C.lava = chaosOn('LAVA') ? Math.min(1, C.lava + dt / 2.4) : Math.max(0, C.lava - dt * 2)
  if (chaosOn('SPIN')) {
    // Exactly one lap, so it ends where it began.
    const total = eventOf('SPIN').dur * d.stretch
    C.camYaw = (1 - (C.left.SPIN ?? 0) / total) * Math.PI * 2
  }
  C.beat -= dt
  const beat = C.beat <= 0
  if (chaosOn('SCRAMBLE') && beat) {
    C.beat = 3.4
    const M = [[0, 1, -1, 0], [0, -1, 1, 0], [-1, 0, 0, 1], [1, 0, 0, -1], [-1, 0, 0, -1]].filter((m) => m.join() !== C.bend.join())
    C.bend = M[Math.floor(Math.random() * M.length)]
    C.swap = Math.random() < 0.5
    bus.emit('scramble', {})
  }
  if (chaosOn('QUAKE')) quake(dt)
  if (chaosOn('TELEPORT')) teleport(dt)
  if (chaosOn('RAIN')) rain(dt)
  if (chaosOn('CLONES')) clones(dt)
  if (C.lava > 0.95) burn()
}

let quakeT = 0
function quake(dt: number) {
  if ((quakeT -= dt) > 0) return
  quakeT = 0.75
  const shove = (a: { kx: number; kz: number }, k: number) => { const r = Math.random() * 6.28; a.kx += Math.cos(r) * k; a.kz += Math.sin(r) * k }
  shove(G.bunny, 4.5)
  shove(G.wolf, 6)
  bus.emit('quake', { up: 4 })
  bus.emit('shake', { power: 0.6 })
}

let hopT = 0
function teleport(dt: number) {
  if ((hopT -= dt) > 0 || G.wolf.state === 'lunge') return
  hopT = 1.9
  const w = G.wolf
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 4 + Math.random() * 2
    const x = G.bunny.x + Math.cos(a) * r
    const z = G.bunny.z + Math.sin(a) * r
    if (!isFree(x, z, 1)) continue
    bus.emit('poof', { x: w.x, z: w.z })
    Object.assign(w, { x, z, vx: 0, vz: 0, kx: 0, kz: 0, speed: 0, teleport: true, yaw: Math.atan2(G.bunny.x - x, G.bunny.z - z) })
    // Always a moment to react.
    w.attackCd = Math.max(w.attackCd, 0.8)
    if (w.state !== 'stunned') setWolf('chase', 0)
    bus.emit('poof', { x, z })
    return
  }
}

let rainT = 0
function rain(dt: number) {
  if ((rainT -= dt) > 0) return
  rainT = 0.32
  if (G.carrots.length >= CARROTS_MAX) return
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 1.5 + Math.random() * 8
    const x = G.bunny.x + Math.cos(a) * r
    const z = G.bunny.z + Math.sin(a) * r
    if (!isFree(x, z, 0.6)) continue
    G.carrots.push({ id: G.nextCarrotId++, x, z, gold: false, age: 0.4, rot: Math.random() * 6, extra: true, fall: 11 })
    return
  }
}

function clones(dt: number) {
  const b = G.bunny
  C.clones = C.clones.filter((c) => {
    c.t += dt
    const dx = b.x - c.x
    const dz = b.z - c.z
    const d = Math.hypot(dx, dz) || 1
    const wob = Math.sin(c.t * 2.3) * 0.9
    c.yaw = Math.atan2(dx, dz)
    const v = 3.4 * dt
    c.x += (dx / d + (dz / d) * wob) * v
    c.z += (dz / d - (dx / d) * wob) * v
    if (d > b.radius + 0.85) return true
    bus.emit('poof', c)
    if (b.action !== 'none') score({}, c.x, c.z, 'POP!', 'hit', 2)
    else {
      b.kx = (dx / d) * 9
      b.kz = (dz / d) * 9
      G.comboTimer = 0
      game().set({ combo: 0 })
      bus.emit('float', { x: c.x, y: 2, z: c.z, text: t('BOO!'), kind: 'hurt' })
      bus.emit('shake', { power: 0.3 })
    }
    return false
  })
}

const onPad = (x: number, z: number) => C.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)
function burn() {
  const b = G.bunny
  if (b.y > 0.3 || b.invuln > 0 || onPad(b.x, b.z)) return
  C.burnt = true
  bus.emit('burn', { x: b.x, z: b.z })
  // Hot feet: tossed toward the nearest patch, with time to reach it.
  const p = C.pads.reduce((m, q) => (Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(m.x - b.x, m.z - b.z) ? q : m))
  hurtBunny(2 * b.x - p.x, 2 * b.z - p.z)
  b.invuln = Math.max(b.invuln, 2.8)
}

/** Clicking a red carrot. Returns true when it fought back. */
export function betrayed(x: number, z: number): boolean {
  const b = G.bunny
  const d = Math.hypot(b.x - x, b.z - z) || 1
  b.kx = ((b.x - x) / d) * 10
  b.kz = ((b.z - z) / d) * 10
  G.comboTimer = 0
  game().set({ combo: 0 })
  score({ growth: Math.max(0, G.tally.growth - 100) }, x, z)
  bus.emit('float', { x, y: 1.6, z, text: t('CHOMP! -100'), kind: 'hurt' })
  bus.emit('traitor', { x, z })
  bus.emit('shake', { power: 0.35 })
  return true
}

// --- THE DEVELOPER IS ANGRY -------------------------------------------------
export function startBoss() {
  for (const id of [...game().chaos]) finish(id)
  C.meter = 0
  C.boss = { state: 'aim', t: -1.6, x: G.bunny.x + 3, z: G.bunny.z - 3, y: 9, wolfHits: 0 }
  C.bossDone = true
  setWolf('stunned', 1)
  game().set({ patience: PATIENCE })
  shout('The developer is angry', 'Dodge the giant cursor until they give up. Lead it onto the wolf!')
  bus.emit('boss', { on: true, won: false })
  bus.emit('shake', { power: 0.9 })
}

function bossStep(dt: number) {
  const o = C.boss!
  const b = G.bunny
  const w = G.wolf
  const lvl = game().chaosLevel
  o.t += dt
  // The wolf keeps its distance from management, but still gets underfoot.
  w.attackCd = Math.max(w.attackCd, 0.6)
  // Long enough to see it, react and run clear.
  const tell = [0, 1.05, 0.92, 0.8][lvl]
  switch (o.state) {
    case 'aim':
      o.x = damp(o.x, b.x + b.vx * 0.25, 5, dt)
      o.z = damp(o.z, b.z + b.vz * 0.25, 5, dt)
      o.y = damp(o.y, HOVER, 4, dt)
      if (o.t > [0, 1.7, 1.4, 1.15][lvl]) Object.assign(o, { state: 'lock', t: 0 })
      break
    case 'lock':
      if (o.t > tell) Object.assign(o, { state: 'drop', t: 0 })
      break
    case 'drop':
      o.y = Math.max(0, HOVER - o.t * 60)
      if (o.y > 0) break
      Object.assign(o, { state: 'lift', t: 0 })
      smash()
      break
    case 'lift':
      if (o.t > 0.4) o.y = damp(o.y, HOVER, 5, dt)
      if (o.t > 0.95) Object.assign(o, { state: 'aim', t: 0 })
      break
  }
}

function smash() {
  const o = C.boss!
  const b = G.bunny
  const w = G.wolf
  bus.emit('smash', { x: o.x, z: o.z })
  bus.emit('quake', { up: 5 })
  bus.emit('shake', { power: 0.85 })
  let lost = 1
  const reach = SMASH_R + b.radius * 0.5
  if (Math.hypot(b.x - o.x, b.z - o.z) < reach && b.y < 1.4 && b.invuln <= 0) {
    lost = 0
    hurtBunny(o.x, o.z)
    if (game().phase !== 'playing') return
  }
  if (Math.hypot(w.x - o.x, w.z - o.z) < SMASH_R + 0.6) {
    lost++
    o.wolfHits++
    w.kx = (w.x - o.x) * 6
    w.kz = (w.z - o.z) * 6
    w.hitT = 0
    setWolf('stunned', 1.6)
    score({}, w.x, w.z, 'WRONG CLICK!', 'hit', 2.4)
    bus.emit('bossTaunt', { wolf: true })
  } else if (lost) bus.emit('bossTaunt', { wolf: false })
  const patience = Math.max(0, (game().patience ?? 0) - lost)
  game().set({ patience })
  if (patience > 0) return
  C.boss = null
  game().set({ patience: null })
  shout('They quit!', 'All carrots are golden. HR has been informed.')
  score({ boss: true }, b.x, b.z, 'RAGE QUIT', 'gold', 2.6)
  for (const c of G.carrots) { c.gold = true; bus.emit('sprout', c) }
  bus.emit('boss', { on: false, won: true })
}
