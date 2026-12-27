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
import { animateWolf } from '../models/animateWolf'
import { buildBunny } from '../models/bunny'
import { buildWolf } from '../models/wolf'
import { G } from '../sim/state'
import { C } from '../sim/chaos'
import { step } from '../sim/step'
import { GROUP } from './Colliders'
import { costumes } from './costumes'

const HALF = 0.5
const SOLID = interactionGroups(GROUP.actor, [GROUP.scenery, GROUP.actor, GROUP.prop])
/** Hopping or dashing actors ignore each other but still respect scenery. */
const GHOST = interactionGroups(GROUP.actor, [GROUP.scenery])

/** A wolf sailing over a rock touches nothing. */
const FLYING = interactionGroups(GROUP.actor, [])

/** Where each character is drawn this frame (interpolated by Rapier). */
export const drawn = { bunny: new THREE.Vector3(), wolf: new THREE.Vector3() }

type Actor = { x: number; z: number; vx: number; vz: number; kx: number; kz: number; ghost: boolean; teleport: boolean }

export function Characters() {
  const bunnyBody = useRef<RapierRigidBody>(null)
  const wolfBody = useRef<RapierRigidBody>(null)
  const bunnyCol = useRef<RapierCollider>(null)
  const wolfCol = useRef<RapierCollider>(null)
  const bunnyVis = useRef<THREE.Group>(null)
  const wolfVis = useRef<THREE.Group>(null)
  const cone = useRef<THREE.Mesh>(null)
  const blobs = useRef<THREE.Group>(null)
  const bunny = useMemo(buildBunny, [])
  const wolf = useMemo(buildWolf, [])
  const dress = useMemo(() => costumes(bunny, wolf), [bunny, wolf])
  const blob = useMemo(blobTexture, [])

  // The simulation runs inside Rapier's fixed step: read positions, think, write velocities.
  useBeforePhysicsStep(() => {
    const bb = bunnyBody.current
    const wb = wolfBody.current
    if (!bb || !wb) return
    const pull = (body: RapierRigidBody, a: Actor) => {
      if (a.teleport) return
      const p = body.translation()
      a.x = p.x
      a.z = p.z
    }
    pull(bb, G.bunny)
    pull(wb, G.wolf)
    const av = wb.linvel()
    G.wolf.ax = av.x
    G.wolf.az = av.z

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
    push(wb, wolfCol.current, G.wolf, G.wolf.state === 'vault')
    const r = G.bunny.radius
    if (bunnyCol.current && Math.abs(bunnyCol.current.radius() - r) > 0.004) bunnyCol.current.setRadius(r)
  })

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (game().phase !== 'paused' && G.hitStop <= 0) {
      animateBunny(bunny, dt)
      if (!game().fx.includes('FROZENWORLD')) animateWolf(wolf, dt)
    }
    dress(dt)
    wolfVis.current!.scale.setScalar(C.wolfScale)
    bunnyVis.current!.getWorldPosition(drawn.bunny).setY(0)
    wolfVis.current!.getWorldPosition(drawn.wolf).setY(0)

    // Contact shadows shrink as characters leave the ground.
    const place = (m: THREE.Object3D, p: THREE.Vector3, size: number, y: number) => {
      m.position.set(p.x, 0.03, p.z)
      m.scale.setScalar(size / (1 + y * 0.25))
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.55 / (1 + y * 0.5)
    }
    place(blobs.current!.children[0], drawn.bunny, G.bunny.scale * 1.75, G.bunny.y)
    place(blobs.current!.children[1], drawn.wolf, 2.2 * C.wolfScale, G.wolf.y)

    // Lunge telegraph: a red strip on the grass showing where the wolf will land.
    const c = cone.current!
    const w = G.wolf
    c.visible = w.state === 'windup'
    if (c.visible) {
      const p = Math.min(1, w.t / w.dur)
      c.position.set(drawn.wolf.x, 0.045, drawn.wolf.z)
      c.rotation.y = w.yaw
      c.scale.set(C.wolfScale, 1, 0.45 + p * 0.55)
      ;(c.material as THREE.MeshBasicMaterial).opacity = 0.4 + p * 0.35
    }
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
      <RigidBody ref={wolfBody} {...body} position={[G.wolf.x, 1, G.wolf.z]}>
        <CapsuleCollider ref={wolfCol} args={[HALF, WOLF.radius]} friction={0} restitution={0} mass={3} collisionGroups={SOLID} />
        <group ref={wolfVis} position-y={-1}><primitive object={wolf.root} /></group>
      </RigidBody>
      <group ref={blobs}>
        {[0, 1].map((i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} renderOrder={1}>
            <planeGeometry />
            <meshBasicMaterial color="#123018" alphaMap={blob} transparent depthWrite={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={cone} geometry={strip} visible={false} renderOrder={2}>
        <meshBasicMaterial color="#ff2a1a" transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  )
}
