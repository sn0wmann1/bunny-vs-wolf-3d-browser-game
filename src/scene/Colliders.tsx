import { useFrame } from '@react-three/fiber'
import { BallCollider, CuboidCollider, CylinderCollider, RigidBody, interactionGroups, type RapierRigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { SphereGeometry } from 'three'
import { bus } from '../game/bus'
import { ISLAND_RADIUS, WAVES } from '../game/config'
import { APPLES, BALL, islandScale, obstaclesAt } from '../game/layout'
import { findEgg } from '../game/progress'
import { game, useGame } from '../game/store'
import { GeoBuilder, cyl, sph } from '../lib/geo'
import { characterMaterial } from '../lib/materials'

export const GROUP = { ground: 0, scenery: 1, actor: 2, prop: 3 }
const GROUND = interactionGroups(GROUP.ground, [GROUP.prop])
const SCENERY = interactionGroups(GROUP.scenery, [GROUP.actor, GROUP.prop])
const EDGE = interactionGroups(GROUP.scenery, [GROUP.actor])
const FENCE = interactionGroups(GROUP.scenery, [GROUP.prop])
const PROP = interactionGroups(GROUP.prop, [GROUP.ground, GROUP.scenery, GROUP.actor, GROUP.prop])

const WALLS = 40

/** Ground, scenery and a ring of invisible walls just inside the fence. Toys only meet its lower part, so they can be knocked out. */
export function StaticColliders() {
  const wave = useGame((s) => s.wave)
  const { arena } = WAVES[wave - 1]
  const half = Math.tan(Math.PI / WALLS) * (arena + 1) + 0.05
  return (
    <RigidBody key={wave} type="fixed" colliders={false}>
      <CylinderCollider args={[0.5, ISLAND_RADIUS * islandScale(arena)]} position={[0, -0.5, 0]} collisionGroups={GROUND} friction={1} />
      {obstaclesAt(wave).map((o, i) => (
        <CylinderCollider key={i} args={[1.5, o.r]} position={[o.x, 1.5, o.z]} collisionGroups={SCENERY} friction={0} />
      ))}
      {Array.from({ length: WALLS }, (_, i) => {
        const a = (i / WALLS) * Math.PI * 2
        const r = arena + 0.5
        return [3, 0.55].map((h) => (
          <CuboidCollider key={`${h}-${i}`} args={[0.5, h, half]} position={[Math.cos(a) * r, h, Math.sin(a) * r]}
            rotation={[0, -a, 0]} collisionGroups={h === 3 ? EDGE : FENCE} friction={0} />
        ))
      })}
    </RigidBody>
  )
}

/** Loose apples and a beach ball: pure Rapier toys that react to everyone. */
export function Props() {
  const bodies = useRef<(RapierRigidBody | null)[]>([])
  const mat = useMemo(() => characterMaterial().mat, [])
  const apple = useMemo(() => new GeoBuilder()
    .add(sph(0.27, 18, 14), '#d62f36', { top: '#ff6a55', s: [1.05, 0.95, 1.05] })
    .add(cyl(0.02, 0.025, 0.16, 6), '#6b4023', { p: [0.02, 0.3, 0], r: [0, 0, -0.2] })
    .add(sph(0.08, 10, 6), '#5cb84a', { p: [0.1, 0.32, 0], s: [1.3, 0.3, 0.7] })
    .build(), [])
  const ball = useMemo(() => {
    const b = new GeoBuilder()
    const cols = ['#ff5a5f', '#ffffff', '#ffc93c', '#ffffff', '#3aa6f0', '#ffffff']
    cols.forEach((c, i) => b.add(sphereSlice(0.55, i), c))
    return b.add(cyl(0.12, 0.12, 0.03, 14), '#ffffff', { p: [0, 0.54, 0] }).build()
  }, [])

  const starts = useMemo(() => [
    ...APPLES.map(([x, z]) => ({ x, z, y: 0.3, ball: false })),
    { x: BALL[0], z: BALL[1], y: 0.6, ball: true },
  ], [])

  useEffect(() => {
    const reset = bus.on('reset', () => bodies.current.forEach((b, i) => {
      if (!b) return
      b.setTranslation({ x: starts[i].x, y: starts[i].y, z: starts[i].z }, true)
      b.setLinvel({ x: 0, y: 0, z: 0 }, true)
      b.setAngvel({ x: 0, y: 0, z: 0 }, true)
    }))
    const slam = bus.on('slam', (e) => bodies.current.forEach((b) => {
      if (!b) return
      const p = b.translation()
      const d = Math.hypot(p.x - e.x, p.z - e.z) || 1
      const k = Math.max(0, 1 - d / (e.radius * 1.8)) * b.mass()
      b.applyImpulse({ x: ((p.x - e.x) / d) * 9 * k, y: 9 * k, z: ((p.z - e.z) / d) * 9 * k }, true)
      b.applyTorqueImpulse({ x: 0.2 * k, y: 0.1 * k, z: 0.2 * k }, true)
    }))
    // Everything loose jumps when the table is bumped.
    const quake = bus.on('quake', ({ up }) => bodies.current.forEach((b) => {
      if (!b) return
      const m = b.mass()
      b.applyImpulse({ x: (Math.random() - 0.5) * up * m, y: up * m, z: (Math.random() - 0.5) * up * m }, true)
    }))
    return () => { reset(); slam(); quake() }
  }, [starts])

  // Anything knocked over the fence comes home.
  useFrame(() => bodies.current.forEach((b, i) => {
    if (b && b.translation().y < -3) {
      if (starts[i].ball && game().phase !== 'menu') findEgg('homerun')
      b.setTranslation({ x: starts[i].x, y: 3, z: starts[i].z }, true)
      b.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }
  }))

  return starts.map((s, i) => (
    <RigidBody key={i} ref={(b) => { bodies.current[i] = b }} colliders={false} position={[s.x, s.y, s.z]}
      linearDamping={s.ball ? 0.5 : 0.9} angularDamping={s.ball ? 0.5 : 1.2}>
      <BallCollider args={[s.ball ? 0.55 : 0.27]} mass={s.ball ? 0.12 : 0.1} restitution={s.ball ? 0.75 : 0.35} friction={0.8} collisionGroups={PROP} />
      <mesh geometry={s.ball ? ball : apple} material={mat} castShadow receiveShadow />
    </RigidBody>
  ))
}

const sphereSlice = (r: number, i: number) => new SphereGeometry(r, 6, 18, (i / 6) * Math.PI * 2, Math.PI / 3)
