import { bus } from '../game/bus'
import { beginRunCheats, clearTimed, tickCheats } from '../game/cheats'
import { CAM_YAW, FURY } from '../game/config'
import { input } from '../game/input'
import { t } from '../game/lang'
import { FRESH_RUN, game } from '../game/store'
import { clamp, damp, lerp, smooth, wrapAngle } from '../lib/math'
import { updateBunny, updateGrowth } from './bunny'
import { seedCarrots, updateCarrots } from './carrots'
import { C, resetChaos, tickChaos, tickFreeze, chaosOn } from './chaos'
import { G, resetState } from './state'
import { hasPower, updatePowers } from './powers'
import { updatePack } from './wolf'
import { updateEdge, updateWaves } from './waves'

export function startRun() {
  resetState()
  resetChaos()
  input.clear()
  seedCarrots()
  bus.emit('reset', {})
  clearTimed()
  game().set({ ...FRESH_RUN, phase: 'playing', page: null, chaosMenu: false })
  beginRunCheats()
  bus.emit('begin', {})
}

export function goToMenu() {
  resetState()
  resetChaos()
  C.summon = false
  input.clear()
  bus.emit('reset', {})
  clearTimed()
  game().set({ ...FRESH_RUN, phase: 'menu', page: null, assisted: false, mode: 'normal' })
}

/** One fixed 60 Hz tick. Positions come from Rapier; we write velocities. */
export function step(dt: number) {
  const { phase } = game()
  G.phaseTime += dt
  updateEdge(dt)
  if (phase === 'menu' || phase === 'tutorial') return menuStep(dt)
  if (G.hitStop > 0 || (phase === 'playing' && tickFreeze(dt))) {
    G.hitStop = Math.max(0, G.hitStop - dt)
    for (const a of [G.bunny, ...G.wolves]) a.vx = a.vz = 0
    return
  }
  G.time += dt
  if (phase === 'playing') {
    input.tick(dt)
    tickCheats(dt)
    tickChaos(dt)
    if (game().phase !== 'playing') return
    updateBunny(dt)
    if (game().phase === 'playing') updatePack(dt)
    if (game().phase === 'playing') updatePowers(dt)
    if (game().phase === 'playing') updateWaves(dt)
    if (game().phase === 'playing') updateCarrots(dt)
    updateCombo(dt)
    updateFury(dt)
    updateThreat(dt)
  } else if (phase === 'gameover') defeatStep(dt)
  else if (phase === 'victory') victoryStep(dt)
}

/** Stalling is allowed, just not comfortable. */
function updateFury(dt: number) {
  if (game().phase !== 'playing') return
  const crossed = (now: number, mark: number) => now >= mark && now - dt < mark
  if (game().stage === 4 && G.breather <= 0) {
    G.bossTime += dt
    if (crossed(G.bossTime, FURY.after)) {
      game().set({ banner: { id: G.time, title: t(G.wolves[1].on ? 'The wolves are losing patience' : 'The wolf is losing patience'), sub: t(G.wolves[1].on ? 'They keep getting faster. Finish them!' : 'It keeps getting faster. Finish it!') } })
      bus.emit('howl', {})
    }
  }
}

function updateCombo(dt: number) {
  if (G.comboTimer > 0 && (G.comboTimer -= dt) <= 0) game().set({ combo: 0 })
  const whole = Math.floor(G.time)
  if (whole !== game().time) game().set({ time: whole })
}

function updateThreat(dt: number) {
  const w = G.wolf
  const stage = game().stage
  const dist = Math.hypot(w.x - G.bunny.x, w.z - G.bunny.z)
  let target = clamp(1 - (dist - 2.2) / 9, 0.08, 0.85)
  let mood = target > 0.62 ? 'Hot on your tail' : target > 0.35 ? 'Hunting' : 'Prowling'
  if (w.sprint > 0) { target = Math.max(target, 0.7); mood = 'Sprinting' }
  if (w.state === 'windup' || w.state === 'lunge') { target = 1; mood = 'Attacking!' }
  if (w.state === 'vault') { target = 0.95; mood = 'Leaping!' }
  if (w.state === 'recover') { target *= 0.6; mood = 'Out of breath' }
  if (w.state === 'gloat') mood = 'Feeling smug'
  if (w.state === 'prowl') { target *= 0.6; mood = 'Circling' }
  if (w.state === 'stunned') { target = 0.05; mood = 'Seeing stars' }
  if (w.state === 'retreat') { target = 0.1; mood = stage === 4 ? 'Terrified' : 'Backing off' }
  if (G.bossTime >= FURY.after && w.state === 'chase') mood = 'Losing patience'
  if (game().fx.includes('WOLFDANCE')) { target = 0.05; mood = 'Dancing!' }
  if (game().fx.includes('FROZENWORLD')) { target = 0; mood = 'Frozen solid' }
  if (game().fx.includes('SHADOWBUNNY')) { target = 0.1; mood = 'Where did it go?' }
  if (game().fx.includes('SECRETWOLF')) { target = 0.15; mood = 'Just a gentleman' }
  if (chaosOn('DISCO') && w.state === 'chase') mood = 'Dancing'
  if (chaosOn('GIANTWOLF') && w.state === 'chase') mood = 'Enormous'
  if (hasPower('frost')) { target = 0; mood = 'Frozen solid' }
  if (!w.on || w.state === 'defeated') { target = 0; mood = 'All clear' }
  if (w.state === 'intro' && w.on) { target = 0.3; mood = 'Smells a snack' }
  G.threat = damp(G.threat, target, 7, dt)
  G.mood = mood
}

/** Menu: the bunny and the wolf do laps around the stump. */
function menuStep(dt: number) {
  G.time += dt
  const b = G.bunny
  const w = G.wolf
  b.ghost = w.ghost = true
  const lap = (who: typeof b | typeof w, a: number, r: number, speed: number) => {
    who.x = Math.sin(a) * r
    who.z = Math.cos(a) * r
    who.yaw = a + Math.PI / 2
    who.vx = Math.cos(a) * speed
    who.vz = -Math.sin(a) * speed
    who.teleport = true
  }
  const a = G.time * 1.05
  lap(b, a, 3.4, 3.6)
  lap(w, a - 1.05 + Math.sin(G.time * 0.8) * 0.16, 3.5, 3.6)
  w.state = 'chase'
  w.speed = 3.6
  w.y = 0
  if (G.menuDance > 0) {
    G.menuDance -= dt
    w.yaw += Math.sin(G.time * 5) * 2.4
    w.y = Math.abs(Math.sin(G.time * 8)) * 0.6
  }
  b.gait += (3.6 * dt) / 1.15
  w.gait += (3.6 * dt) / 2.3
}

function defeatStep(dt: number) {
  const b = G.bunny
  updateGrowth(dt)
  b.hurtT += dt
  b.vx = b.vz = 0
  b.kx = damp(b.kx, 0, 3.5, dt)
  b.kz = damp(b.kz, 0, 3.5, dt)
  b.y = Math.max(0, Math.sin(clamp(G.phaseTime / 0.55, 0, 1) * Math.PI)) * 1.3
  for (const w of G.wolves) {
    if (!w.on) continue
    w.t += dt
    w.hitT += dt
    w.kx = damp(w.kx, 0, 4, dt)
    w.kz = damp(w.kz, 0, 4, dt)
    if (w.state === 'defeated') continue
    w.y = 0
    w.vx = damp(w.vx, 0, 8, dt)
    w.vz = damp(w.vz, 0, 8, dt)
    w.speed = damp(w.speed, 0, 8, dt)
    w.yaw += Math.sin(Math.atan2(b.x - w.x, b.z - w.z) - w.yaw) * 3 * dt
  }
  if (G.phaseTime >= 0.9 && G.phaseTime - dt < 0.9) bus.emit('howl', {})
}

/** Finisher: wolf goes up, spins, lands flat; bunny hops on top and parties. */
let jump = { x: 0, z: 0 }
function victoryStep(dt: number) {
  const b = G.bunny
  const w = G.wolf
  const t = G.phaseTime
  updateGrowth(dt)
  b.growT += dt
  b.munchT += dt
  b.ghost = w.ghost = true
  b.vx = b.vz = b.kx = b.kz = 0
  w.vx = w.vz = w.kx = w.kz = 0
  w.hitT += dt
  w.t += dt

  const FLY = 1.25
  const p = clamp((t - 0.2) / FLY, 0, 1)
  w.y = Math.sin(p * Math.PI) * 5
  w.spin = (1 - Math.pow(1 - p, 1.6)) * Math.PI * 5
  // Drift to a clear patch and land side-on, so the camera gets the whole pose.
  const f = G.finale
  w.x = lerp(f.x0, f.x, smooth(p))
  w.z = lerp(f.z0, f.z, smooth(p))
  w.yaw = f.yaw0 + wrapAngle(CAM_YAW + Math.PI / 2 - f.yaw0) * smooth(p)
  w.teleport = true
  const landed = 0.2 + FLY
  if (t >= landed && t - dt < landed) {
    bus.emit('land', w)
    bus.emit('shake', { power: 0.6 })
  }
  w.flop = smooth((t - landed + 0.1) / 0.15)

  const T0 = landed + 0.35
  const T1 = T0 + 0.6
  if (t < T0) {
    b.action = 'none'
    b.y = 0
    jump = { x: b.x, z: b.z }
    b.yaw += Math.sin(Math.atan2(w.x - b.x, w.z - b.z) - b.yaw) * 6 * dt
  } else {
    const q = clamp((t - T0) / (T1 - T0), 0, 1)
    b.x = lerp(jump.x, w.x, q)
    b.z = lerp(jump.z, w.z, q)
    b.teleport = true
    const TOP = 0.75
    b.y = q < 1 ? Math.sin(q * Math.PI) * 3 + TOP * q : TOP + Math.abs(Math.sin((t - T1) * 5.2)) * 0.75
    b.yaw = damp(b.yaw, Math.PI / 4 + (q < 1 ? 0 : Math.sin((t - T1) * 1.3) * 0.5), 6, dt)
    if (t >= T1 && t - dt < T1) {
      bus.emit('victory', { x: w.x, z: w.z })
      bus.emit('shake', { power: 0.45 })
    }
  }
}
