import { t } from '../game/lang'
import { bus } from '../game/bus'
import type { CodeId } from '../game/codes'
import { BUNNY, CAM_YAW, MAX_HEALTH, STAGES } from '../game/config'
import { input } from '../game/input'
import { game } from '../game/store'
import { damp, dampAngle, wrapAngle } from '../lib/math'
import { hitWolf } from './combat'
import { C, chaosOn, wolfRadius } from './chaos'
import { G, dirX, dirZ, foes, type Wolf } from './state'

const on = (id: CodeId) => game().fx.includes(id)
/** Moon jumps hang in the air for longer. */
const floaty = () => on('MOONJUMP') || chaosOn('GRAVITY')
export const hopTime = () => BUNNY.hop.duration * (floaty() ? 2 : 1)
let mend = 0
let swapped = -1

const mv = { x: 0, y: 0 }

/** Springy growth so every size change overshoots a touch, like a toy. */
export function updateGrowth(dt: number) {
  const b = G.bunny
  const goal = b.targetScale * (on('MEGABUNNY') ? 2 : 1) * (chaosOn('TINY') ? 0.45 : 1)
  b.scaleVel += ((goal - b.scale) * 130 - b.scaleVel * 13) * dt
  b.scale += b.scaleVel * dt
  // Capped so a mega bunny still fits between the rocks.
  b.radius = Math.min(1.1, BUNNY.radius * b.scale)
}

export function updateBunny(dt: number) {
  const b = G.bunny
  const stage = game().stage
  const def = STAGES[stage]

  updateGrowth(dt)
  b.t += dt
  b.cdAction = Math.max(0, b.cdAction - dt)
  b.cdDash = Math.max(0, b.cdDash - dt)
  b.invuln = Math.max(0, b.invuln - dt)
  b.hurtT += dt
  b.growT += dt
  b.munchT += dt

  // Screen-space input to world space, relative to the camera heading.
  input.move(mv)
  if (chaosOn('REVERSE')) { mv.x *= -1; mv.y *= -1 }
  if (chaosOn('SCRAMBLE')) [mv.x, mv.y] = [mv.x * C.bend[0] + mv.y * C.bend[1], mv.x * C.bend[2] + mv.y * C.bend[3]]
  // While the camera spins, "up" stays up on screen.
  const cam = C.camYaw ? C.viewYaw : CAM_YAW
  const camSin = Math.sin(cam)
  const camCos = Math.cos(cam)
  const wx = mv.x * camCos - mv.y * camSin
  const wz = -mv.x * camSin - mv.y * camCos
  const wish = Math.hypot(wx, wz)
  if (wish > 0.1) { b.dx = wx / wish; b.dz = wz / wish }

  if (b.action === 'none') {
    if (chaosOn('SCRAMBLE') && C.swap && stage >= 2 && swapped !== input.presses) {
      swapped = input.presses
      ;[input.actionBuffer, input.dashBuffer] = [input.dashBuffer, input.actionBuffer]
    }
    if (input.dashBuffer > 0 && (stage >= 2 || on('SUPERDASH')) && b.cdDash <= 0) startDash()
    else if (input.actionBuffer > 0 && b.cdAction <= 0) startAction()
  }

  const speed = def.speed * (on('ULTRASPEED') ? 1.75 : 1)
  let tx = wx * speed
  let tz = wz * speed
  let accel = BUNNY.accel
  b.y = 0
  b.ghost = false

  switch (b.action) {
    case 'hop': {
      const p = b.t / hopTime()
      b.y = Math.sin(Math.min(1, p) * Math.PI) * BUNNY.hop.height * (floaty() ? 3.2 : 1)
      tx = b.dx * def.speed * BUNNY.hop.speedMul
      tz = b.dz * def.speed * BUNNY.hop.speedMul
      b.ghost = true
      if (p >= 1) { b.action = 'none'; bus.emit('land', b) }
      break
    }
    case 'dash': {
      const v = BUNNY.dash.speed * (on('SUPERDASH') ? 1.35 : 1)
      tx = b.dx * v
      tz = b.dz * v
      accel = 60
      // Small bunnies slip through the wolf; big ones bowl it over.
      b.ghost = stage <= 2
      if (stage >= 3 && !b.actionHit && strike(0.7, stage === 4 ? 12 : 4, stage === 4 ? 15 : 12, 1, 'BUMP!', true)) {
        b.actionHit = true
        bus.emit('shake', { power: 0.4 })
      }
      if (b.t >= BUNNY.dash.duration) b.action = 'none'
      break
    }
    case 'kick': {
      const k = BUNNY.kick
      if (floaty()) b.y = Math.sin(Math.min(1, b.t / k.duration) * Math.PI) * 2.2
      tx *= 0.5
      tz *= 0.5
      if (!b.actionHit && b.t >= k.hitFrom && b.t <= k.hitTo && strike(k.reach, k.damage, 17, 1.5, 'KICK!')) {
        b.actionHit = true
        bus.emit('shake', { power: 0.6 })
      }
      if (b.t >= k.duration) b.action = 'none'
      break
    }
    case 'slam': {
      const s = BUNNY.slam
      const air = Math.min(1, Math.max(0, (b.t - 0.12) / (s.impactAt - 0.12)))
      // Slow rise, fast fall.
      b.y = b.t < s.impactAt ? Math.sin(Math.PI * Math.pow(air, 0.75)) * s.height * (floaty() ? 1.8 : 1) : 0
      const m = b.t < s.impactAt ? 0.95 : 0
      tx *= m
      tz *= m
      if (!b.actionHit && b.t >= s.impactAt) {
        b.actionHit = true
        bus.emit('slam', { x: b.x, z: b.z, radius: s.radius })
        bus.emit('shake', { power: 0.95 })
        for (const w of foes()) {
          const d = Math.hypot(w.x - b.x, w.z - b.z)
          if (d < s.radius) hitWolf(d < s.radius * 0.55 ? s.damage + 6 : s.damage, 16, 1.7, 'SLAM!', w)
          if (game().phase !== 'playing') break
        }
      }
      if (b.t >= s.duration) b.action = 'none'
      break
    }
  }
  if (on('HEAVENMODE')) {
    b.y += 1 + Math.sin(G.time * 2.4) * 0.15
    if ((mend -= dt) <= 0) {
      mend = 3
      if (game().health < MAX_HEALTH) {
        game().set({ health: game().health + 1 })
        bus.emit('float', { x: b.x, y: b.scale * 2 + 1, z: b.z, text: t('+1 heart'), kind: 'heal' })
      }
    }
  } else mend = 3
  // Just under the wolf's own threshold, so it keeps trying in vain.
  if (on('GODMODE') || on('HEAVENMODE')) b.invuln = Math.max(b.invuln, 0.1)
  if (on('MEGABUNNY') && strike(0.55, 12, 18, 1.4, 'SQUASH!', true)) {
    b.invuln = Math.max(b.invuln, 0.3)
    bus.emit('shake', { power: 0.6 })
  }
  // hitWolf may have ended the run.
  if (game().phase !== 'playing') { b.vx = b.vz = 0; return }

  b.vx = damp(b.vx, tx, accel, dt)
  b.vz = damp(b.vz, tz, accel, dt)
  b.kx = damp(b.kx, 0, 5, dt)
  b.kz = damp(b.kz, 0, 5, dt)

  if (b.action === 'kick') b.yaw = dampAngle(b.yaw, Math.atan2(b.dx, b.dz), 22, dt)
  else if (wish > 0.1 || b.action === 'dash') b.yaw = dampAngle(b.yaw, Math.atan2(b.dx, b.dz), 14, dt)

  // Gait advances with distance covered, so feet never slide.
  const v = Math.hypot(b.vx, b.vz)
  if (v > 0.6 && b.action === 'none') {
    const before = Math.floor(b.gait)
    b.gait += (v * dt) / (0.55 + b.scale * 0.95)
    if (Math.floor(b.gait) !== before) bus.emit('step', { x: b.x, z: b.z, scale: b.scale })
  }
}

/** Hits every wolf within reach. True if anyone felt it. */
function strike(reach: number, damage: number, knock: number, stun: number, label: string, awake = false): boolean {
  const b = G.bunny
  const near = (w: Wolf) => Math.hypot(w.x - b.x, w.z - b.z) < b.radius + wolfRadius() + reach
  const hit = foes().filter((w) => near(w) && !(awake && w.state === 'stunned'))
  for (const w of hit) if (game().phase === 'playing') hitWolf(damage, knock, stun, label, w)
  return hit.length > 0
}

function startDash() {
  const b = G.bunny
  input.dashBuffer = 0
  b.action = 'dash'
  b.t = 0
  b.actionHit = false
  b.cdDash = on('SUPERDASH') ? 0.4 : BUNNY.dash.cooldown
  b.invuln = Math.max(b.invuln, BUNNY.dash.duration + 0.12)
  b.vx = b.dx * BUNNY.dash.speed
  b.vz = b.dz * BUNNY.dash.speed
  bus.emit('dash', { x: b.x, z: b.z, dx: b.dx, dz: b.dz })
}

function startAction() {
  const b = G.bunny
  const w = G.wolf
  const stage = game().stage
  input.actionBuffer = 0
  b.t = 0
  b.actionHit = false
  b.cdAction = STAGES[stage].actionCooldown
  if (stage <= 2) {
    b.action = 'hop'
    b.invuln = Math.max(b.invuln, hopTime() - 0.05)
    bus.emit('hop', b)
  } else if (stage === 3) {
    b.action = 'kick'
    // Forgiving aim: turn to a nearby wolf that is roughly ahead or beside us.
    const d = Math.hypot(w.x - b.x, w.z - b.z)
    const to = Math.atan2(w.x - b.x, w.z - b.z)
    if (w.on && d < 4.5 && Math.abs(wrapAngle(to - b.yaw)) < 2.6) { b.dx = dirX(to); b.dz = dirZ(to) }
    b.invuln = Math.max(b.invuln, 0.3)
    bus.emit('kick', b)
  } else {
    b.action = 'slam'
    b.invuln = Math.max(b.invuln, BUNNY.slam.impactAt + 0.15)
    bus.emit('slamUp', b)
  }
}
