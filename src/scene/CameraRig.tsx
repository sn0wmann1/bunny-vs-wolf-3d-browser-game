import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { bus } from '../game/bus'
import { ARENA_RADIUS, CAM_YAW } from '../game/config'
import { game } from '../game/store'
import { clamp, damp, dampAngle, smooth } from '../lib/math'
import { C } from '../sim/chaos'
import { G } from '../sim/state'
import { drawn } from './Characters'

const tmp = new THREE.Vector3()

/** Elevated follow camera with cinematic framings for menus and endings. */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const s = useRef({ x: 0, y: 0, z: 0, dist: 60, yaw: CAM_YAW, pitch: 0.7, side: 0, down: 0, trauma: 0, t: 0 })

  useEffect(() => bus.on('shake', ({ power }) => { s.current.trauma = Math.min(1, s.current.trauma + power) }), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    const c = s.current
    const { phase } = game()
    const portrait = size.width < size.height
    // Narrow screens need a wider lens to see as much meadow.
    const fov = portrait ? 46 : 32
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
    c.t += dt

    const b = drawn.bunny
    const w = drawn.wolf
    let tx = 0, ty = 0, tz = 0, dist = 30, yaw = CAM_YAW, pitch = 0.86, k = 5
    /** Screen-space offsets that make room for the end-of-run panels. */
    let side = 0, down = 0

    if (phase === 'menu' || phase === 'tutorial') {
      dist = portrait ? 50 : 47
      yaw = CAM_YAW + Math.sin(c.t * 0.12) * 0.45
      pitch = 0.58
      ty = -1.5
      down = portrait ? 1 : 2
      k = 2.2
    } else if (phase === 'gameover') {
      tx = (b.x * 2 + w.x) / 3
      tz = (b.z * 2 + w.z) / 3
      ty = 0.8
      dist = portrait ? 15 : 14
      pitch = 0.55
      yaw = CAM_YAW + Math.sin(c.t * 0.25) * 0.15
      side = portrait ? 0 : 2.4
      down = portrait ? 2.6 : 0
      k = 2.4
    } else if (phase === 'victory') {
      const settle = smooth((G.phaseTime - 1.4) / 1.4)
      tx = w.x
      tz = w.z
      ty = 1.4 + settle * 0.8
      dist = (portrait ? 23 : 19) - settle * 2.5
      pitch = 0.62 - settle * 0.2
      yaw = CAM_YAW + Math.sin(c.t * 0.3) * 0.22
      side = (portrait ? 0 : 3.3) * settle
      down = (portrait ? 3.4 : 0) * settle
      k = 2.6
    } else {
      // Follow the bunny, leaning toward the wolf while it is close.
      const dx = w.x - b.x
      const dz = w.z - b.z
      const gap = Math.hypot(dx, dz)
      const pull = G.wolf.on ? 0.34 * (1 - smooth((gap - 9) / 7)) : 0
      tx = b.x + dx * pull
      tz = b.z + dz * pull
      const r = Math.hypot(tx, tz)
      const max = (portrait ? 8.2 : 6.6) + G.edge - ARENA_RADIUS
      if (r > max) { tx *= max / r; tz *= max / r }
      ty = 0.3 + (G.bunny.scale - 0.64) * 0.5
      dist = (portrait ? 21.5 : 21.5) + clamp(G.wolf.on ? gap - 5 : 0, 0, 8) * (portrait ? 0.7 : 0.5) + (G.bunny.scale - 0.64) * 2.2
      // A wider view for a bigger field, and wider still while it grows.
      dist += (G.edge - ARENA_RADIUS) * 0.45
      if (G.breather > 1) dist += 9
      // Lean in on attacks.
      if (G.bunny.action === 'slam') dist += 1.6
      if (G.bunny.action === 'kick') dist -= 0.9
      yaw = CAM_YAW + C.camYaw
      if (C.boss) dist += 2.5
    }

    c.x = damp(c.x, tx, k, dt)
    c.y = damp(c.y, ty, k, dt)
    c.z = damp(c.z, tz, k, dt)
    c.dist = damp(c.dist, dist, k * 0.6, dt)
    c.yaw = dampAngle(c.yaw, yaw, 2.5, dt)
    C.viewYaw = c.yaw
    c.pitch = damp(c.pitch, pitch, 2.5, dt)
    c.side = damp(c.side, side, 2.5, dt)
    c.down = damp(c.down, down, 2.5, dt)

    c.trauma = Math.max(0, c.trauma - dt * 1.7)
    const q = c.trauma * c.trauma * (game().calm ? 0.25 : 1)
    const shX = Math.sin(c.t * 61) * q * 0.55
    const shY = Math.sin(c.t * 73 + 1) * q * 0.5
    const roll = Math.sin(c.t * 47 + 2) * q * 0.025

    const cp = Math.cos(c.pitch)
    const rx = Math.cos(c.yaw)
    const rz = -Math.sin(c.yaw)
    const ax = c.x + rx * (c.side + shX)
    const ay = c.y - c.down + shY
    const az = c.z + rz * (c.side + shX)
    camera.position.set(
      ax + Math.sin(c.yaw) * cp * c.dist,
      // Hard floor: the camera can never dip into the island.
      Math.max(3.2, ay + Math.sin(c.pitch) * c.dist),
      az + Math.cos(c.yaw) * cp * c.dist,
    )
    camera.lookAt(tmp.set(ax, ay, az))
    camera.rotateZ(roll)
  })
  return null
}
