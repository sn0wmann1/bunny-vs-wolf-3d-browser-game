import * as THREE from 'three'
import { BUNNY, STAGES } from '../game/config'
import { game } from '../game/store'
import { clamp, damp, smooth } from '../lib/math'
import { hopTime } from '../sim/bunny'
import { G } from '../sim/state'
import type { BunnyRig } from './bunny'

/** Values that carry over between frames. */
const s = { ear: 0, earV: 0, lastY: 0, lean: 0, blink: 2, gear: [0, 0, 0], squash: 0, squashV: 0, fear: 0, idle: 0 }

const RED = new THREE.Color('#ff5a5a')
const GOLD = new THREE.Color('#fff2b0')

export function animateBunny(rig: BunnyRig, dt: number) {
  const b = G.bunny
  const { phase, stage } = game()
  const t = G.time
  const menu = phase === 'menu' || phase === 'tutorial'
  const party = phase === 'victory' && G.phaseTime > 2.4
  const speed = Math.hypot(b.vx, b.vz)
  const run = b.dead || phase === 'victory' ? 0 : clamp(speed / (menu ? 3.6 : STAGES[stage].speed), 0, 1.15)
  const airborne = b.y > 0.05

  // Hop cycle: one arc per gait unit, feet alternate.
  const cyc = (b.gait % 1) * Math.PI
  const bounce = b.action === 'none' && !airborne ? Math.abs(Math.sin(cyc)) * 0.2 * run : 0
  s.idle += dt
  const breathe = Math.sin(s.idle * 2.6) * 0.012 * (1 - Math.min(1, run))

  rig.root.position.y = b.y + bounce * b.scale
  rig.root.scale.setScalar(b.scale)

  // Squash spring: kicked by landings, munching and growth.
  if (s.lastY > 0.3 && b.y <= 0.05) s.squashV -= 5.5
  if (b.munchT < dt * 1.5) s.squashV += 2.4
  if (b.growT < dt * 1.5) s.squashV += 5
  s.squashV += (-s.squash * 220 - s.squashV * 14) * dt
  s.squash = clamp(s.squash + s.squashV * dt, -0.34, 0.34)
  const stretch = s.squash + breathe + (bounce - 0.08 * run) * 0.45
  rig.body.scale.set(1 - stretch * 0.6, 1 + stretch, 1 - stretch * 0.6)

  s.lean = damp(s.lean, run * 0.2, 10, dt)
  let spin = 0
  let pitch = s.lean
  let armL = -0.3 - Math.sin(b.gait * Math.PI) * 0.9 * run
  let armR = -0.3 + Math.sin(b.gait * Math.PI) * 0.9 * run
  let armOut = 0.12
  let footL = Math.sin(b.gait * Math.PI) * 0.26 * run
  let footR = -footL
  let footLift = 0

  if (b.action === 'hop') {
    pitch = 0.1
    spin = 0
    armL = armR = -2.2
    footLift = 0.1
    footL = footR = -0.15
    rig.body.rotation.x = 0
    pitch += smooth(b.t / hopTime()) * Math.PI * 2
  } else if (b.action === 'dash') {
    pitch = 0.75
    armL = armR = 1.3
    footL = footR = -0.3
  } else if (b.action === 'kick') {
    const p = clamp(b.t / BUNNY.kick.duration, 0, 1)
    spin = -smooth(p) * Math.PI * 2
    pitch = -0.25
    armOut = 1.2
    footR = 0.62 * Math.sin(p * Math.PI)
    footLift = 0.22 * Math.sin(p * Math.PI)
  } else if (b.action === 'slam') {
    const up = b.t < BUNNY.slam.impactAt
    pitch = up ? -0.25 : 0.45
    armL = armR = up ? -2.9 : -0.6
    armOut = 0.5
    footLift = up ? 0.12 : 0
  }
  if (b.dead) {
    const fall = smooth((G.phaseTime - 0.1) / 0.45)
    pitch = -fall * 1.5
    armOut = 1.1 * fall
    armL = armR = -0.6
    rig.body.position.y = fall * 0.3
    footL = footR = 0.2 * fall
    footLift = 0.35 * fall
  } else rig.body.position.y = 0
  if (party) {
    const k = G.phaseTime * 5.2
    armL = -2.7 + Math.sin(k * 2) * 0.35
    armR = -2.7 - Math.sin(k * 2) * 0.35
    armOut = 0.45
    pitch = 0
    footLift = b.y > 1 ? 0.12 : 0
  }

  rig.root.rotation.y = b.yaw + spin
  rig.body.rotation.x = pitch
  // Roll somersaults around the belly, not the feet.
  if (b.action === 'hop') {
    rig.body.position.y = 0.6 - Math.cos(pitch) * 0.6
    rig.body.position.z = -Math.sin(pitch) * 0.6
  } else rig.body.position.z = 0
  rig.body.rotation.z = Math.sin(b.gait * Math.PI) * 0.06 * run + (party ? Math.sin(G.phaseTime * 5.2) * 0.12 : 0)

  rig.arms[0].rotation.set(armL, 0, armOut)
  rig.arms[1].rotation.set(armR, 0, -armOut)
  rig.feet[0].position.set(0.2, 0.09 + footLift + Math.max(0, footL) * 0.5, 0.05 + footL)
  rig.feet[1].position.set(-0.2, 0.09 + footLift + Math.max(0, footR) * 0.5, 0.05 + footR)
  rig.feet[0].rotation.x = -footL * 0.9 - (b.dead ? 1.2 : 0)
  rig.feet[1].rotation.x = -footR * 0.9 - (b.dead ? 1.2 : 0)
  // From stage 3 the bunny starts to look like it lifts.
  const buff = clamp((b.scale - 1) * 0.28, 0, 0.3)
  rig.arms.forEach((a) => a.scale.setScalar(1 + buff))

  // Ears trail behind motion on a spring.
  const drag = -run * 0.55 - (b.y - s.lastY) / Math.max(dt, 0.004) * 0.05 - (b.action === 'dash' ? 0.9 : 0)
  s.earV += ((clamp(drag, -1.3, 0.9) - s.ear) * 190 - s.earV * 11) * dt
  s.ear = clamp(s.ear + s.earV * dt, -1.6, 1.2)
  const twitch = Math.max(0, Math.sin(s.idle * 1.7) - 0.93) * 5
  rig.ears.forEach((e, i) => {
    e.lower.rotation.x = s.ear * 0.6 + (b.dead ? -0.5 : 0)
    e.upper.rotation.x = s.ear * 0.9
    e.lower.rotation.z = (i ? 1 : -1) * (0.16 + s.fear * 0.35 + (i ? twitch * 0.3 : 0))
  })
  rig.tail.rotation.y = Math.sin(t * 18) * 0.25 * (run > 0.1 || party ? 1 : 0.15)
  rig.head.rotation.x = -s.lean * 0.7 + (b.munchT < 0.35 ? Math.sin(b.munchT * 40) * 0.12 : 0)
  rig.head.rotation.y = !run && !party && !b.dead ? Math.sin(s.idle * 0.7) * 0.25 : 0

  // --- Face -----------------------------------------------------------------
  const scared = !b.dead && phase === 'playing' && stage < 3 && G.threat > 0.6
  s.fear = damp(s.fear, scared ? 1 : 0, 8, dt)
  const fierce = b.action === 'kick' || b.action === 'slam' || b.action === 'dash' || (stage === 4 && phase === 'playing')
  const glad = party || b.munchT < 0.45 || (b.growT > 0.15 && b.growT < 1.2)
  s.blink -= dt
  if (s.blink < 0) s.blink = 1.6 + Math.random() * 3
  const lid = s.blink < 0.12 ? 0.12 : 1
  rig.eyes.visible = !glad && !b.dead
  rig.happy.visible = glad && !b.dead
  rig.dizzy.visible = b.dead
  rig.eyes.scale.set(1 + s.fear * 0.12, lid * (1 + s.fear * 0.18), 1)
  rig.brows.forEach((br, i) => {
    const side = i ? -1 : 1
    br.rotation.z = side * (fierce ? 0.5 : -0.12 - s.fear * 0.45)
    br.position.y = 0.53 + s.fear * 0.06 - (fierce ? 0.04 : 0)
  })
  const open = b.hurtT < 0.5 || b.dead ? 1 : party ? 1 : s.fear * 0.65 + (b.munchT < 0.35 ? 0.5 : 0) + (fierce && b.action !== 'none' ? 0.7 : 0)
  rig.mouth.scale.set(0.7 + open * 0.4, Math.max(0.01, open), 1)
  rig.mouth.visible = open > 0.05

  // --- Gear pops in with each stage -----------------------------------------
  const show = menu ? 1 : stage
  ;[rig.scarf, rig.band, rig.crown].forEach((g, i) => {
    s.gear[i] = damp(s.gear[i], show >= i + 2 ? 1 : 0, 7, dt)
    const k = s.gear[i]
    g.visible = k > 0.02
    g.scale.setScalar(Math.max(0.01, k + Math.sin(k * Math.PI) * 0.5))
  })
  // The crown replaces the headband.
  if (show >= 4) rig.band.visible = false
  rig.scarfTail.rotation.x = -run * 0.9 + Math.sin(t * 9) * 0.15 * run
  rig.cape.visible = s.gear[2] > 0.02
  if (rig.cape.visible) waveCape(rig, t, run, airborne, s.gear[2])

  // Blink while invulnerable after a bite; flash red on hit, gold on growth.
  const flicker = b.hurtT > 0.1 && b.hurtT < BUNNY.invulnAfterHit && !b.dead
  rig.root.visible = !flicker || Math.sin(b.hurtT * 42) > -0.45
  if (b.hurtT < 0.25) {
    rig.uniforms.uFlashColor.value.copy(RED)
    rig.uniforms.uFlash.value = 0.75 * (1 - b.hurtT / 0.25)
  } else {
    rig.uniforms.uFlashColor.value.copy(GOLD)
    rig.uniforms.uFlash.value = b.growT < 0.7 ? 0.85 * Math.pow(1 - b.growT / 0.7, 1.5) : 0
  }
  s.lastY = b.y
}

function waveCape(rig: BunnyRig, t: number, run: number, airborne: boolean, k: number) {
  const pos = rig.cape.geometry.attributes.position as THREE.BufferAttribute
  const lift = airborne ? 1 : run
  for (let i = 0; i < pos.count; i++) {
    const x = rig.capeBase[i * 3]
    const y = rig.capeBase[i * 3 + 1]
    const d = -y
    const wave = Math.sin(t * 9 - d * 5 + x * 3) * 0.06 * d * (0.4 + lift)
    pos.setXYZ(i, x * (0.55 + d * 0.65) * k, y * (1 - lift * 0.28) * k, (-d * (0.22 + lift * 0.62) - Math.cos(x * 3) * 0.12 + 0.1 + wave) * k)
  }
  pos.needsUpdate = true
  rig.cape.geometry.computeVertexNormals()
}
