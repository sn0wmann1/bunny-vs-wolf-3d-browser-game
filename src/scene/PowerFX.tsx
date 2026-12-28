import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FRIENDS, MAGNET_RANGE, POWERS, powerOf, type PowerId } from '../game/powers'
import { GeoBuilder, cap, sph, torus } from '../lib/geo'
import { characterMaterial } from '../lib/materials'
import { damp } from '../lib/math'
import { buildBunny } from '../models/bunny'
import { hasPower } from '../sim/powers'
import { G } from '../sim/state'
import { drawn } from './Characters'

/** A whole little bunny in one shape: friends hop, but do not need moving parts. */
function smallBunny() {
  const rig = buildBunny()
  const skip = new Set<THREE.Object3D>([rig.happy, rig.dizzy, rig.mouth, rig.crown, rig.band, rig.cape])
  rig.arms.forEach((a, i) => a.rotation.set(-1.1, 0, i ? -0.3 : 0.3))
  rig.ears.forEach((e) => { e.lower.rotation.x = -0.3 })
  rig.root.updateMatrixWorld(true)
  const parts: THREE.BufferGeometry[] = []
  const walk = (o: THREE.Object3D) => {
    if (skip.has(o)) return
    if (o instanceof THREE.Mesh) parts.push((o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld))
    o.children.forEach(walk)
  }
  walk(rig.root)
  return mergeGeometries(parts)
}

const COATS = ['#ffffff', '#ffcf9a', '#c8b2a4']

function Friends() {
  const ref = useRef<THREE.Group>(null)
  const geo = useMemo(smallBunny, [])
  const mats = useMemo(() => COATS.map((c) => { const { mat } = characterMaterial(); mat.color.set(c); return mat }), [])
  useFrame(() => ref.current!.children.forEach((m, i) => {
    const f = G.friends[i]
    m.visible = !!f
    if (!f) return
    const hop = Math.abs(Math.sin(f.t * 9))
    // A leap into each bonk, just after it lands.
    const leap = Math.max(0, 1 - (FRIENDS.rest - f.rest) / 0.35)
    m.position.set(f.x, hop * 0.35 + leap * 0.5, f.z)
    m.rotation.set(leap * 0.5, f.yaw, Math.sin(f.t * 9) * 0.08)
    m.scale.set(0.62, 0.62 * (0.92 + hop * 0.12), 0.62)
  }))
  return <group ref={ref}>{mats.map((mat, i) => <mesh key={i} geometry={geo} material={mat} visible={false} castShadow />)}</group>
}

/** What floats inside each gift. */
const TOYS: Record<PowerId, () => THREE.BufferGeometry> = {
  friends: () => smallBunny().scale(0.62, 0.62, 0.62).translate(0, -0.5, 0),
  shield: () => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.5); s.quadraticCurveTo(0.25, 0.42, 0.42, 0.4); s.quadraticCurveTo(0.46, -0.25, 0, -0.55); s.quadraticCurveTo(-0.46, -0.25, -0.42, 0.4); s.quadraticCurveTo(-0.25, 0.42, 0, 0.5)
    const plate = (k: number, d: number) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }).translate(0, 0, -d / 2).scale(k, k, 1)
    return new GeoBuilder().add(plate(1, 0.12), '#ffffff').add(plate(0.76, 0.22), '#2f9bea', { top: '#7fd6ff' }).build()
  },
  magnet: () => {
    const b = new GeoBuilder().add(torus(0.3, 0.13, Math.PI, 22), '#e8334a', { p: [0, 0.05, 0], top: '#ff7a86' })
    for (const x of [-0.3, 0.3]) b.add(cap(0.13, 0.12, 14), '#e8334a', { p: [x, -0.08, 0] }).add(cap(0.132, 0.08, 14), '#f4f7fb', { p: [x, -0.3, 0] })
    return b.build()
  },
  frost: () => {
    const b = new GeoBuilder().add(sph(0.12), '#ffffff')
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const at = (r: number, o = 0): [number, number, number] => [Math.sin(a + o) * r, Math.cos(a + o) * r, 0]
      b.add(cap(0.05, 0.42, 8), '#7fd6ff', { p: at(0.26), r: [0, 0, -a], top: '#ffffff' })
      for (const s of [1, -1]) b.add(cap(0.035, 0.12, 8), '#bfeaff', { p: at(0.4, s * 0.2), r: [0, 0, -a - s * 0.8] })
    }
    return b.build()
  },
}

function Gift() {
  const ref = useRef<THREE.Group>(null)
  const toys = useRef<THREE.Group>(null)
  const beam = useRef<THREE.Mesh>(null)
  const geos = useMemo(() => POWERS.map((p) => TOYS[p.id]()), [])
  const mat = useMemo(() => characterMaterial().mat, [])
  const shell = useMemo(() => new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.26, roughness: 0.05, emissiveIntensity: 0.55, depthWrite: false }), [])
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }), [])
  useFrame(({ clock }) => {
    const g = G.gift
    ref.current!.visible = !!g
    if (!g) return
    const t = clock.elapsedTime
    const pop = Math.min(1, g.age / 0.4)
    ref.current!.position.set(g.x, 0, g.z)
    ref.current!.scale.setScalar(Math.max(0.001, pop + Math.sin(pop * Math.PI) * 0.3))
    toys.current!.position.y = 1.15 + Math.sin(t * 2.4) * 0.12
    toys.current!.rotation.y = Math.PI / 4 + Math.sin(t * 1.6) * 0.5
    toys.current!.children.forEach((m, i) => { m.visible = i === POWERS.length || POWERS[i].id === g.id })
    shell.color.set(powerOf(g.id).color)
    shell.emissive.set(powerOf(g.id).color)
    glow.color.set(powerOf(g.id).color)
    beam.current!.scale.setScalar(1 + Math.sin(t * 4) * 0.1)
  })
  return (
    <group ref={ref} visible={false}>
      <group ref={toys}>
        {geos.map((g, i) => <mesh key={i} geometry={g} material={mat} castShadow />)}
        <mesh material={shell} renderOrder={4}><sphereGeometry args={[0.92, 28, 20]} /></mesh>
      </group>
      <mesh ref={beam} rotation-x={-Math.PI / 2} position-y={0.05} material={glow} renderOrder={1}><ringGeometry args={[0.85, 1.08, 40]} /></mesh>
    </group>
  )
}

const bubble = {
  vertexShader: 'varying float vRim; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.0); vRim = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-v.xyz))); gl_Position = projectionMatrix * v; }',
  fragmentShader: 'varying float vRim; uniform float uK; void main(){ gl_FragColor = vec4(mix(vec3(0.2, 0.62, 1.0), vec3(1.0), pow(vRim, 5.0)), (0.10 + pow(vRim, 2.2) * 0.8) * uK); }',
}

/** The shield bubble, and the pull of the magnet on the grass. */
function Auras() {
  const shield = useRef<THREE.Mesh>(null)
  const rings = useRef<THREE.Group>(null)
  const uniforms = useMemo(() => ({ uK: { value: 0 } }), [])
  useFrame(({ clock }, dt) => {
    const b = G.bunny
    const s = shield.current!
    uniforms.uK.value = damp(uniforms.uK.value, hasPower('shield') ? 1 : 0, 10, dt)
    s.visible = uniforms.uK.value > 0.02
    s.position.set(drawn.bunny.x, b.y + b.scale * 0.8, drawn.bunny.z)
    // Bursts outwards when it goes.
    s.scale.setScalar(b.scale * 1.25 * (hasPower('shield') ? 1 + Math.sin(clock.elapsedTime * 3) * 0.03 : 1.6 - uniforms.uK.value * 0.6))
    rings.current!.children.forEach((m, i) => {
      m.visible = hasPower('magnet')
      const p = 1 - ((clock.elapsedTime * 0.7 + i / 3) % 1)
      m.position.set(drawn.bunny.x, 0.06, drawn.bunny.z)
      m.scale.setScalar(b.radius + p * (MAGNET_RANGE - 3))
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.5
    })
  })
  return (
    <>
      <mesh ref={shield} visible={false} renderOrder={5}><sphereGeometry args={[1, 32, 24]} /><shaderMaterial args={[{ ...bubble, uniforms }]} transparent depthWrite={false} toneMapped={false} /></mesh>
      <group ref={rings}>
        {[0, 1, 2].map((i) => <mesh key={i} rotation-x={-Math.PI / 2} visible={false} renderOrder={2}><ringGeometry args={[0.95, 1, 48]} /><meshBasicMaterial color="#ffb45f" transparent depthWrite={false} toneMapped={false} /></mesh>)}
      </group>
    </>
  )
}

export const PowerFX = () => <><Friends /><Gift /><Auras /></>
