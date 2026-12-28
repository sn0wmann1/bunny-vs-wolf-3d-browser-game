import { useFrame } from '@react-three/fiber'
import {
  CapsuleCollider, RigidBody, interactionGroups, useBeforePhysicsStep, type RapierCollider, type RapierRigidBody,
  type RigidBodyProps,
} from '@react-three/rapier'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { WOLF } from '../game/config'
import { game } from '../game/store'
import { blobTexture } from '../lib/textures'
import { animateBunny } from '../models/animateBunny'
import { wolfAnimator } from '../models/animateWolf'
import { buildBunny } from '../models/bunny'
import { buildWolf } from '../models/wolf'
import { G } from '../sim/state'
import { C } from '../sim/chaos'
import { step } from '../sim/step'
import { frozen } from '../sim/wolf'
import { GROUP } from './Colliders'
import { costumes } from './costumes'

const HALF = 0.5
const SOLID = interactionGroups(GROUP.actor, [GROUP.scenery, GROUP.actor, GROUP.prop])
/** Hopping or dashing actors ignore each other but still respect scenery. */
const GHOST = interactionGroups(GROUP.actor, [GROUP.scenery])

/** A wolf sailing over a rock touches nothing. */
const FLYING = interactionGroups(GROUP.actor, [])

/** Where each character is drawn this frame (interpolated by Rapier). */
export const drawn = {
  bunny: new THREE.Vector3(),
  /** The wolf being followed, and all of them. */
  wolf: new THREE.Vector3(),
  wolves: G.wolves.map(() => new THREE.Vector3()),
}
const PACK_IDS = G.wolves.map((_, i) => i)

type Actor = { x: number; z: number; vx: number; vz: number; kx: number; kz: number; ghost: boolean; teleport: boolean }

export function Characters() {
  const bunnyBody = useRef<RapierRigidBody>(null)
  const wolfBody = useRef<(RapierRigidBody | null)[]>([])
  const bunnyCol = useRef<RapierCollider>(null)
  const wolfCol = useRef<(RapierCollider | null)[]>([])
  const bunnyVis = useRef<THREE.Group>(null)
  const wolfVis = useRef<(THREE.Group | null)[]>([])
  const cones = useRef<THREE.Group>(null)
  const blobs = useRef<THREE.Group>(null)
  const bunny = useMemo(buildBunny, [])
  const wolves = useMemo(() => PACK_IDS.map(buildWolf), [])
  const animate = useMemo(() => wolves.map((rig, i) => wolfAnimator(rig, G.wolves[i])), [wolves])
  const dress = useMemo(() => costumes(bunny, wolves), [bunny, wolves])
  const blob = useMemo(blobTexture, [])

  // The simulation runs inside Rapier's fixed step: read positions, think, write velocities.
  useBeforePhysicsStep(() => {
    const bb = bunnyBody.current
    const pack = wolfBody.current
    if (!bb || PACK_IDS.some((i) => !pack[i])) return
    const pull = (body: RapierRigidBody, a: Actor) => {
      if (a.teleport) return
      const p = body.translation()
      a.x = p.x
      a.z = p.z
    }
    pull(bb, G.bunny)
    G.wolves.forEach((w, i) => {
      if (!w.on) return
      pull(pack[i]!, w)
      const av = pack[i]!.linvel()
      w.ax = av.x
      w.az = av.z
    })

    step(1 / 60)

    const push = (body: RapierRigidBody, col: RapierCollider | null, a: Actor, flying = false) => {
      if (a.teleport) {
        body.setTranslation({ x: a.x, y: 1, z: a.z }, true)
        a.teleport = false
      }
      body.setLinvel({ x: a.vx + a.kx, y: 0, z: a.vz + a.kz }, true)
      col?.setCollisionGroups(flying ? FLYING : a.ghost ? GHOST : SOLID)
    }
    push(bb, bunnyCol.current, G.bunny)
    G.wolves.forEach((w, i) => {
      const wb = pack[i]!
      if (wb.isEnabled() !== w.on) wb.setEnabled(w.on)
      if (w.on) push(wb, wolfCol.current[i], w, w.state === 'vault' || w.state === 'defeated')
    })
    const r = G.bunny.radius
    if (bunnyCol.current && Math.abs(bunnyCol.current.radius() - r) > 0.004) bunnyCol.current.setRadius(r)
  })

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (game().phase !== 'paused' && G.hitStop <= 0) {
      animateBunny(bunny, dt)
      G.wolves.forEach((w, i) => { if (w.on && (!frozen() || w.state === 'defeated')) animate[i](dt) })
    }
    dress(dt)
    bunnyVis.current!.getWorldPosition(drawn.bunny).setY(0)
    G.wolves.forEach((w, i) => {
      const v = wolfVis.current[i]!
      v.visible = w.on
      v.scale.setScalar(C.wolfScale)
      v.getWorldPosition(drawn.wolves[i]).setY(0)
      if (w === G.wolf) drawn.wolf.copy(drawn.wolves[i])
    })

    // Contact shadows shrink as characters leave the ground.
    const place = (m: THREE.Object3D, p: THREE.Vector3, size: number, y: number) => {
      m.position.set(p.x, 0.03, p.z)
      m.scale.setScalar(size / (1 + y * 0.25))
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.55 / (1 + y * 0.5)
    }
    place(blobs.current!.children[0], drawn.bunny, G.bunny.scale * 1.75, G.bunny.y)

    // Lunge telegraph: a red strip on the grass showing where a wolf will land.
    G.wolves.forEach((w, i) => {
      const at = drawn.wolves[i]
      const blob = blobs.current!.children[i + 1]
      blob.visible = w.on
      if (w.on) place(blob, at, 2.2 * C.wolfScale, w.y)
      const c = cones.current!.children[i] as THREE.Mesh
      c.visible = w.on && w.state === 'windup'
      if (!c.visible) return
      const p = Math.min(1, w.t / w.dur)
      c.position.set(at.x, 0.045, at.z)
      c.rotation.y = w.yaw
      c.scale.set(C.wolfScale, 1, (0.45 + p * 0.55) * Math.max(0.85, Math.min(1.25, w.leap / 5)))
      ;(c.material as THREE.MeshBasicMaterial).opacity = 0.4 + p * 0.35
    })
  })

  const strip = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.55, 0.6); s.lineTo(-0.7, 4.3); s.lineTo(-1.15, 4.3); s.lineTo(0, 5.5); s.lineTo(1.15, 4.3); s.lineTo(0.7, 4.3); s.lineTo(0.55, 0.6)
    const g = new THREE.ShapeGeometry(s)
    g.rotateX(Math.PI / 2)
    return g
  }, [])

  const body: RigidBodyProps = { enabledRotations: [false, false, false], enabledTranslations: [true, false, true], colliders: false, gravityScale: 0, canSleep: false, ccd: true }
  return (
    <>
      <RigidBody ref={bunnyBody} {...body} position={[G.bunny.x, 1, G.bunny.z]}>
        <CapsuleCollider ref={bunnyCol} args={[HALF, G.bunny.radius]} friction={0} restitution={0} mass={2} collisionGroups={SOLID} />
        <group ref={bunnyVis} position-y={-1}><primitive object={bunny.root} /></group>
      </RigidBody>
      {wolves.map((wolf, i) => (
        <RigidBody key={i} ref={(b) => { wolfBody.current[i] = b }} {...body} position={[G.wolves[i].x, 1, G.wolves[i].z]}>
          <CapsuleCollider ref={(c) => { wolfCol.current[i] = c }} args={[HALF, WOLF.radius]} friction={0} restitution={0} mass={3} collisionGroups={SOLID} />
          <group ref={(g) => { wolfVis.current[i] = g }} position-y={-1}><primitive object={wolf.root} /></group>
        </RigidBody>
      ))}
      <group ref={blobs}>
        {[0, ...PACK_IDS.map((i) => i + 1)].map((i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} renderOrder={1}>
            <planeGeometry />
            <meshBasicMaterial color="#123018" alphaMap={blob} transparent depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={cones}>
        {PACK_IDS.map((i) => (
          <mesh key={i} geometry={strip} visible={false} renderOrder={2}>
            <meshBasicMaterial color="#ff2a1a" transparent depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </>
  )
}
