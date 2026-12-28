import * as THREE from 'three'
import { game } from '../game/store'
import { clamp, damp, wrapAngle } from '../lib/math'
import { G, type Wolf } from '../sim/state'
import type { WolfRig } from './wolf'

const fresh = () => ({ run: 0, jaw: 0.1, crouch: 0, tail: 0, lean: 0, prevYaw: 0, stun: 0, alert: 0, brow: 0, look: 0, tilt: 0 })
const WHITE = new THREE.Color('#ffffff')
const RED = new THREE.Color('#ff3b2f')

/** Each wolf of the pack keeps its own easing between frames. */
export function wolfAnimator(rig: WolfRig, w: Wolf) {
  const s = fresh()
  return (dt: number) => animate(rig, w, s, dt)
}

function animate(rig: WolfRig, w: Wolf, s: ReturnType<typeof fresh>, dt: number) {
  const b = G.bunny
  const { phase, stage } = game()
  const t = G.time
  const st = w.state
  const speed = Math.hypot(w.vx, w.vz)
  s.run = damp(s.run, clamp(speed / 5, 0, 1.3), 12, dt)
  const run = Math.min(1, s.run)
  const howl = (st === 'intro' && w.t > 0.3) || (st === 'gloat' && phase === 'gameover' && G.phaseTime > 0.8)
  const stunned = st === 'stunned' || st === 'defeated'

  // --- Gallop: front and back pairs slightly out of step --------------------
  const g = w.gait * Math.PI * 2
  const offsets = [0, 0.7, Math.PI, Math.PI + 0.7]
  const leap = st === 'lunge' || st === 'vault' ? 1 : 0
  rig.legs.forEach((leg, i) => {
    const front = i < 2
    const c = g + offsets[i]
    let up = Math.sin(c) * 0.95 * run
    let low = Math.max(0, Math.cos(c)) * 1.15 * run
    if (leap) { up = front ? -1.25 : 1.05; low = front ? 0.35 : 0.5 }
    // Coil the haunches before a lunge.
    up += s.crouch * (front ? -0.55 : -0.75)
    low += s.crouch * 1.1
    if (st === 'defeated') { up = front ? -0.9 + Math.sin(t * 12 + i) * 0.12 : 0.9; low = 0.4 }
    leg.upper.rotation.x = damp(leg.upper.rotation.x, up, 26, dt)
    leg.lower.rotation.x = damp(leg.lower.rotation.x, low, 26, dt)
    leg.upper.rotation.z = (i % 2 ? -1 : 1) * (stunned ? 0.3 : 0.05)
  })

  s.crouch = damp(s.crouch, st === 'windup' ? 1 : 0, 14, dt)
  const bob = Math.sin(g + 0.6)
  const turn = wrapAngle(w.yaw - s.prevYaw) / Math.max(dt, 0.004)
  s.prevYaw = w.yaw
  s.lean = damp(s.lean, clamp(-turn * 0.06, -0.35, 0.35) * run, 8, dt)
  s.stun = damp(s.stun, st === 'stunned' ? 1 : 0, 10, dt)
  const wobble = Math.sin(t * 9) * 0.14 * s.stun
  const shiver = st === 'windup' ? Math.sin(t * 70) * 0.018 : 0
  const panting = st === 'recover' ? Math.sin(t * 16) * 0.03 : Math.sin(t * 3) * 0.01

  rig.root.position.y = w.y + Math.max(0, bob) * 0.16 * run
  rig.root.rotation.set(0, w.yaw, 0)
  const recoil = w.hitT < 0.3 ? Math.sin((w.hitT / 0.3) * Math.PI) : 0
  rig.body.position.set(shiver, 0.86 - s.crouch * 0.3 - s.stun * 0.06 + panting, 0)
  rig.body.rotation.set(
    bob * 0.13 * run + (howl ? -0.22 : 0) - recoil * 0.45 + (leap ? -0.12 : 0) + s.crouch * 0.08,
    0,
    s.lean + wobble,
  )
  if (st === 'defeated') {
    // Spin in the air, then lie on its back like a dropped toy.
    rig.root.rotation.x = -w.spin * (1 - w.flop)
    rig.body.rotation.set(0, 0, Math.PI * w.flop)
    rig.body.position.y = 0.86 - w.flop * 0.42
    rig.body.scale.set(1 + w.flop * 0.18, 1 - w.flop * 0.22, 1)
  } else {
    const k = recoil * 0.22 - s.crouch * 0.08
    rig.body.scale.set(1 + k * 0.6, 1 - k, 1 + k * 0.4 + leap * 0.12)
  }

  // --- Head tracks the bunny ------------------------------------------------
  const rel = wrapAngle(Math.atan2(b.x - w.x, b.z - w.z) - w.yaw)
  s.look = damp(s.look, stunned || howl ? 0 : clamp(rel, -0.9, 0.9), 9, dt)
  s.tilt = damp(s.tilt, howl ? -0.85 : st === 'retreat' ? 0.15 : s.crouch * 0.3 - bob * 0.1 * run, 9, dt)
  rig.head.rotation.set(s.tilt, s.look * 0.75, stunned ? Math.sin(t * 6) * 0.3 : 0)

  const chew = st === 'chase' || st === 'prowl' ? 0.14 + Math.max(0, Math.sin(t * 13)) * 0.14 * run : 0.08
  const jaw = howl ? 0.75 : st === 'lunge' ? 1.0 : st === 'windup' ? 0.3 : st === 'gloat' ? 0.3 + Math.abs(Math.sin(t * 14)) * 0.3
    : st === 'recover' ? 0.42 + Math.sin(t * 16) * 0.1 : stunned ? 0.5 : chew
  s.jaw = damp(s.jaw, jaw, 20, dt)
  rig.jaw.rotation.x = s.jaw
  const tongueOut = st === 'recover' || stunned || (st === 'chase' && w.sprint <= 0 && run > 0.5)
  rig.tongue.scale.setScalar(damp(rig.tongue.scale.x, tongueOut ? 1.35 : 0.8, 8, dt))
  rig.tongue.rotation.x = tongueOut ? 0.35 + Math.sin(t * 15) * 0.12 : 0

  // --- Expression -----------------------------------------------------------
  const afraid = st === 'retreat' || (stage === 4 && st === 'prowl')
  rig.eyes.visible = !stunned
  rig.dizzy.visible = stunned
  const smug = st === 'gloat'
  rig.eyes.scale.set(1, smug ? 0.45 : afraid ? 1.3 : st === 'windup' ? 0.75 : 1, 1)
  rig.pupils.scale.setScalar(1)
  rig.pupils.position.set(clamp(s.look, -0.5, 0.5) * 0.06, afraid ? 0.02 : 0, 0)
  s.brow = damp(s.brow, afraid || stunned ? -0.45 : st === 'windup' || st === 'lunge' ? 0.62 : 0.36, 12, dt)
  rig.brows.forEach((br, i) => {
    br.rotation.z = (i ? -1 : 1) * s.brow
    br.position.y = 0.37 - Math.max(0, s.brow) * 0.05 + (afraid ? 0.06 : 0)
  })
  const flat = st === 'windup' || st === 'lunge' || afraid || stunned ? 1 : 0
  rig.ears.forEach((e, i) => {
    e.rotation.x = damp(e.rotation.x, -flat * 0.9 - run * 0.2, 12, dt)
    e.rotation.z = (i ? 1 : -1) * (0.25 + flat * 0.35 + Math.max(0, Math.sin(t * 2.3 + i * 2) - 0.9) * 2)
  })

  // Tail: wags when smug, tucks when scared, streams while running.
  const wag = smug ? Math.sin(t * 16) * 0.55 : Math.sin(t * (4 + run * 6)) * 0.16
  s.tail = damp(s.tail, afraid ? -0.75 : stunned ? -0.4 : smug ? 0.6 : 0.42 - run * 0.4, 8, dt)
  rig.tail.forEach((seg, i) => {
    seg.rotation.x = s.tail * (i ? 0.5 : 1) + bob * 0.12 * run
    seg.rotation.y = wag * (0.6 + i * 0.4)
  })

  rig.stars.visible = st === 'stunned' || (st === 'defeated' && w.flop >= 1)
  if (rig.stars.visible) {
    rig.stars.rotation.y = t * 4
    rig.stars.position.y = st === 'defeated' ? 1.0 : 2.05 + Math.sin(t * 5) * 0.06
    rig.stars.position.z = st === 'defeated' ? 1.1 : 0.7
    rig.stars.children.forEach((c) => { c.rotation.y = -t * 7 })
  }
  s.alert = damp(s.alert, st === 'windup' ? 1 : 0, st === 'windup' ? 24 : 14, dt)
  rig.alert.visible = s.alert > 0.05
  rig.alert.scale.setScalar(s.alert * (1.15 + Math.sin(t * 28) * 0.1))
  // Counter the body yaw so the mark reads from the camera.
  rig.alert.rotation.y = -w.yaw + Math.PI / 4

  if (w.hitT < 0.2) {
    rig.uniforms.uFlashColor.value.copy(WHITE)
    rig.uniforms.uFlash.value = 0.9 * (1 - w.hitT / 0.2)
  } else {
    rig.uniforms.uFlashColor.value.copy(RED)
    rig.uniforms.uFlash.value = st === 'windup' ? 0.16 + 0.12 * Math.sin(t * 34) : 0
  }
}
