import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { bus } from '../game/bus'
import { TABLE_Y } from '../game/config'
import { findEgg } from '../game/progress'
import { game } from '../game/store'
import { GeoBuilder, cap, cone, cyl, rbox, sph, torus } from '../lib/geo'
import { night, sceneryMaterial } from '../lib/materials'
import { damp, smooth } from '../lib/math'
import { G } from '../sim/state'
import { drawn } from './Characters'

const onMenu = () => game().phase === 'menu' && !game().page
const near = (x: number, z: number, r: number) => Math.hypot(G.bunny.x - x, G.bunny.z - z) < r

/** Invisible, generous target for fingers. Only answers on the menu. */
function Tap({ r, onTap }: { r: number; onTap: () => void }) {
  return (
    <mesh onClick={(e: ThreeEvent<MouseEvent>) => { if (onMenu()) { e.stopPropagation(); onTap() } }}>
      <sphereGeometry args={[r, 10, 8]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
  )
}

/** The bunny and the wolf doing laps on the menu do not mind being poked. */
function Pokes() {
  const wolf = useRef<THREE.Group>(null)
  const bunny = useRef<THREE.Group>(null)
  const pokes = useRef({ wolf: 0, bunny: 0 })
  useFrame(() => {
    wolf.current!.position.copy(drawn.wolf).setY(1)
    bunny.current!.position.copy(drawn.bunny).setY(0.8)
  })
  return (
    <>
      <group ref={wolf}>
        <Tap r={1.7} onTap={() => {
          bus.emit('growl', { power: 0.4 })
          if (++pokes.current.wolf >= 3) { pokes.current.wolf = 0; G.menuDance = 6; findEgg('dance') }
        }} />
      </group>
      <group ref={bunny}>
        <Tap r={1.2} onTap={() => {
          bus.emit('hop', drawn.bunny)
          if (++pokes.current.bunny >= 5) { pokes.current.bunny = 0; G.vanish = 6; findEgg('invisible') }
        }} />
      </group>
    </>
  )
}

function die(c: string) {
  const b = new GeoBuilder().add(rbox(3.2, 3.2, 3.2, 0.55), c)
  const pip = (x: number, y: number, z: number, r: [number, number, number]) => b.add(cyl(0.32, 0.32, 0.06, 14), '#ffffff', { p: [x, y, z], r })
  const Q = [-0.85, 0.85]
  pip(0, 1.6, 0, [0, 0, 0])
  for (const u of Q) for (const v of Q) {
    pip(u, 1.6, v, [0, 0, 0])
    pip(u, v, 1.6, [Math.PI / 2, 0, 0])
    if (u === v) pip(1.6, u, v, [0, 0, Math.PI / 2])
  }
  pip(0, 0, -1.6, [Math.PI / 2, 0, 0])
  return b.build()
}

function Dice() {
  const ref = useRef<THREE.Group>(null)
  const t = useRef(9)
  const mat = useMemo(() => sceneryMaterial({ roughness: 0.5 }), [])
  const geos = useMemo(() => [die('#e24a4a'), die('#3b6fd8')], [])
  useFrame((_, dt) => {
    t.current += dt
    ref.current!.children.forEach((g, i) => {
      const p = Math.min(1, Math.max(0, (t.current - i * 0.12) / 1.1))
      g.position.y = TABLE_Y + 1.6 + Math.sin(p * Math.PI) * 5
      g.children[0].rotation.set(smooth(p) * Math.PI * 4, 0, smooth(p) * Math.PI * 2 * (i ? -1 : 1))
    })
  })
  const roll = () => { if (t.current < 1.3) return; t.current = 0; bus.emit('dash', { x: -16, z: 15, dx: 0, dz: 0 }); findEgg('dice') }
  return (
    <group ref={ref}>
      {([[-18, 13, 0.5], [-14.4, 17.4, 1.2]] as const).map(([x, z, ry], i) => (
        <group key={i} position={[x, TABLE_Y + 1.6, z]} rotation-y={ry}>
          <mesh geometry={geos[i]} material={mat} castShadow receiveShadow />
          <Tap r={2.7} onTap={roll} />
        </group>
      ))}
    </group>
  )
}

/** Rises beside the island when the menu is left alone for a while. */
function Moon() {
  const ref = useRef<THREE.Group>(null)
  const idle = useRef(0)
  const camera = useThree((s) => s.camera)
  const v = useMemo(() => new THREE.Vector3(), [])
  const geo = useMemo(() => {
    const b = new GeoBuilder().add(sph(1.5, 28, 20), '#f2e6b8', { top: '#fffbe6' })
    for (const [x, y, r] of [[0.5, 0.6, 0.3], [-0.55, 0.2, 0.36], [0.2, -0.6, 0.26], [-0.3, 0.95, 0.18], [0.85, -0.15, 0.2]]) {
      const z = Math.sqrt(1.5 * 1.5 - x * x - y * y)
      b.add(sph(r, 14, 10), '#d9c88c', { p: [x * 0.97, y * 0.97, z * 0.97], s: [1, 1, 0.3] })
    }
    return b.build()
  }, [])
  useEffect(() => {
    const wake = () => { if (idle.current < 25) idle.current = 0 }
    addEventListener('pointerdown', wake)
    addEventListener('keydown', wake)
    return () => { removeEventListener('pointerdown', wake); removeEventListener('keydown', wake) }
  }, [])
  useFrame((s, dt) => {
    idle.current = onMenu() ? idle.current + dt : 0
    const k = smooth((idle.current - 25) / 4)
    const m = ref.current!
    m.visible = k > 0
    if (!m.visible) return
    // Pinned to the view, so it is always somewhere a finger can reach.
    v.set(0.72, -0.5 + k * 0.62, 0.5).unproject(camera).sub(camera.position).normalize()
    m.position.copy(camera.position).addScaledVector(v, 30)
    m.quaternion.copy(camera.quaternion)
    m.rotateZ(Math.sin(s.clock.elapsedTime) * 0.12)
  })
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={geo}><meshStandardMaterial vertexColors emissive="#ffeeb0" emissiveIntensity={0.45} roughness={0.9} fog={false} /></mesh>
      <Tap r={2.1} onTap={() => { night.left = 12; findEgg('moon') }} />
    </group>
  )
}

const PIP = { x: -11.4, z: -7.1 }
const CROP = { x: 7, z: -10.8 }

/** Two things hidden among the trees, both outside the fence. */
function Forest() {
  const pip = useRef<THREE.Mesh>(null)
  const crop = useRef<THREE.Mesh>(null)
  const st = useRef({ peek: 0, up: 0, happy: 0 })
  const mat = useMemo(() => sceneryMaterial(), [])
  const pipGeo = useMemo(() => {
    const F = '#a8764c'
    const b = new GeoBuilder().add(sph(0.3), F, { p: [0, 0.28, 0], top: '#c99a6c' }).add(sph(0.24), F, { p: [0, 0.66, 0.05], top: '#c99a6c' })
    for (const s of [1, -1]) {
      b.add(cap(0.06, 0.26, 8), F, { p: [s * 0.1, 1, 0], r: [0, 0, -s * 0.15] }).add(sph(0.035, 8, 6), '#2c2430', { p: [s * 0.1, 0.7, 0.26] })
      b.add(sph(0.09, 10, 8), F, { p: [s * 0.13, 0.06, 0.16], s: [1, 0.7, 1.5] })
    }
    return b.add(sph(0.04, 8, 6), '#ff8fa0', { p: [0, 0.63, 0.29] }).add(sph(0.1, 10, 8), '#fff6ea', { p: [0, 0.25, -0.3] }).build()
  }, [])
  const cropGeo = useMemo(() => {
    const b = new GeoBuilder().add(cone(1, 4.4, 24), '#ff6a1c', { p: [0, 0.6, 0], r: [Math.PI, 0, 0], top: '#ffa04a' }).add(sph(1, 24, 12), '#ff8a2a', { p: [0, 2.8, 0], s: [1, 0.35, 1], top: '#ffb061' })
    for (const y of [1.2, 1.9, 2.5]) b.add(torus(0.3 + y * 0.245, 0.035, 2.4, 14), '#d9560a', { p: [0, y, 0], r: [Math.PI / 2, 0, y * 5] })
    for (let i = 0; i < 7; i++) b.add(cap(0.12, 1, 8), '#3f9a3a', { p: [Math.cos(i * 0.9) * 0.3, 3.6, Math.sin(i * 0.9) * 0.3], r: [Math.sin(i * 0.9) * 0.45, 0, -Math.cos(i * 0.9) * 0.45], top: '#8ee05a', sway: 0.4 })
    return b.build()
  }, [])
  useFrame((_, dt) => {
    const s = st.current
    const live = game().phase === 'playing'
    const seen = live && near(PIP.x, PIP.z, 6)
    s.peek = damp(s.peek, seen ? 1 : 0.35, 5, dt)
    if (live && near(PIP.x, PIP.z, 3)) {
      if (s.happy <= 0) { s.happy = 2.5; bus.emit('float', { x: PIP.x, y: 1.6, z: PIP.z, text: '♥', kind: 'heal' }) }
      findEgg('rabbit')
    }
    s.happy = Math.max(0, s.happy - dt)
    const p = pip.current!
    p.position.set(PIP.x, (s.peek - 1) * 0.9 + (s.happy > 0 ? Math.abs(Math.sin(G.time * 9)) * 0.7 : 0), PIP.z)
    p.rotation.y = Math.atan2(G.bunny.x - PIP.x, G.bunny.z - PIP.z)

    const found = live && near(CROP.x, CROP.z, 3.1)
    if (found && s.up < 0.5 && findEgg('bigcarrot')) bus.emit('sprout', CROP)
    s.up = damp(s.up, found ? 1 : live && s.up > 0.5 ? 1 : 0, 6, dt)
    // Kept small while buried: the island is thin at its edge.
    crop.current!.position.y = -0.95 + s.up * 1.2
    crop.current!.scale.setScalar(0.3 + s.up * 0.65)
    crop.current!.rotation.y = s.up * 5
  })
  return (
    <>
      <mesh ref={pip} geometry={pipGeo} material={mat} castShadow scale={0.85} />
      <mesh ref={crop} geometry={cropGeo} material={mat} castShadow position={[CROP.x, -0.95, CROP.z]} scale={0.3} />
    </>
  )
}

/** Drops by now and then during a run, sweeping its beam over the grass. */
function Ufo() {
  const ref = useRef<THREE.Group>(null)
  const plan = useRef({ at: 28, a: 1 })
  const geo = useMemo(() => {
    const b = new GeoBuilder().add(sph(1.5, 28, 12), '#b9c4d9', { s: [1, 0.28, 1], top: '#eef3fb' }).add(sph(0.7, 20, 14), '#8fdcff', { p: [0, 0.3, 0], top: '#e6fbff' })
    for (let i = 0; i < 8; i++) b.add(sph(0.13, 10, 8), i % 2 ? '#ffe45c' : '#ff7eb0', { p: [Math.cos(i * 0.785) * 1.32, -0.08, Math.sin(i * 0.785) * 1.32] })
    return b.build()
  }, [])
  useEffect(() => bus.on('reset', () => { plan.current = { at: 22 + Math.random() * 25, a: Math.random() * 6.28 } }), [])
  useFrame((_, dt) => {
    const u = ref.current!
    const p = plan.current
    const t = (G.time - p.at) / 14
    u.visible = game().phase !== 'menu' && game().phase !== 'tutorial' && t > 0 && t < 1
    if (t >= 1 && game().phase === 'playing') plan.current = { at: G.time + 40 + Math.random() * 30, a: Math.random() * 6.28 }
    if (!u.visible) return
    // Crosses the meadow off-centre, clear of the stump.
    const along = (t - 0.5) * 50
    const side = 4 + Math.sin(t * 9) * 1.5
    u.position.set(Math.cos(p.a) * along - Math.sin(p.a) * side, 5.2 + Math.sin(t * 20) * 0.25, Math.sin(p.a) * along + Math.cos(p.a) * side)
    u.children[0].rotation.y += dt * 3
    if (game().phase === 'playing' && near(u.position.x, u.position.z, 1.7) && findEgg('ufo')) bus.emit('stage', { x: G.bunny.x, z: G.bunny.z, stage: 1 })
  })
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={geo} castShadow><meshStandardMaterial vertexColors roughness={0.3} emissive="#8fdcff" emissiveIntensity={0.15} /></mesh>
      <mesh position-y={-2.6} renderOrder={3}>
        <cylinderGeometry args={[0.6, 1.7, 5, 24, 1, true]} />
        <meshBasicMaterial color="#c8ffe0" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

export function Secrets() {
  return <><Pokes /><Dice /><Moon /><Forest /><Ufo /></>
}
