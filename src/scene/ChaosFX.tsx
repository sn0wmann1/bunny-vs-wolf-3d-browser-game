import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { ARENA_RADIUS } from '../game/config'
import { game, useGame } from '../game/store'
import { GeoBuilder, cyl } from '../lib/geo'
import { damp } from '../lib/math'
import { buildWolf } from '../models/wolf'
import { C, SMASH_R, chaosOn } from '../sim/chaos'
import { G } from '../sim/state'

const lava = {
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying vec2 vP; uniform float uTime; uniform float uLevel; uniform vec3 uPads[4];
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){
      float d = 99.0;
      for (int i = 0; i < 4; i++) d = min(d, length(vP - uPads[i].xy) - uPads[i].z);
      // A crisp edge, so it is always clear what is safe.
      if (d < 0.0) { float r = smoothstep(-0.3, -0.12, d); gl_FragColor = vec4(0.45, 1.0, 0.35, r * uLevel * 0.95); return; }
      float t = uTime * 0.25;
      float v = n(vP * 0.9 + t) * 0.6 + n(vP * 2.1 - t * 1.7) * 0.4;
      vec3 c = mix(vec3(0.75, 0.05, 0.02), vec3(1.0, 0.42, 0.05), smoothstep(0.3, 0.6, v));
      c = mix(c, vec3(1.0, 0.9, 0.35), smoothstep(0.62, 0.78, v));
      // Before it is hot it only glows through, as a warning.
      float hot = smoothstep(0.7, 1.0, uLevel);
      gl_FragColor = vec4(c, mix(0.35 * uLevel, 0.93, hot));
      #include <colorspace_fragment>
    }`,
}

function Lava() {
  const ref = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => new THREE.CircleGeometry(ARENA_RADIUS + 0.25, 48).rotateX(-Math.PI / 2), [])
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uLevel: { value: 0 }, uPads: { value: Array.from({ length: 4 }, () => new THREE.Vector3(999, 999, 0)) } }), [])
  useFrame((_, dt) => {
    ref.current!.visible = C.lava > 0.01
    uniforms.uTime.value += dt
    uniforms.uLevel.value = C.lava
    uniforms.uPads.value.forEach((v, i) => { const p = C.pads[i]; if (p) v.set(p.x, p.z, p.r); else v.set(999, 999, 0) })
  })
  return <mesh ref={ref} geometry={geo} position-y={0.028} visible={false} renderOrder={1}><shaderMaterial args={[{ ...lava, uniforms }]} transparent depthWrite={false} toneMapped={false} /></mesh>
}

const HUES = ['#ff3d8b', '#3ad0ff', '#ffe45c', '#8dff6a', '#b07cff']

function Disco() {
  const ball = useRef<THREE.Group>(null)
  const spots = useRef<THREE.Group>(null)
  const drop = useRef(0)
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1.1, 3), [])
  useFrame(({ clock }, dt) => {
    drop.current = damp(drop.current, chaosOn('DISCO') ? 1 : 0, 4, dt)
    const k = drop.current
    ball.current!.visible = spots.current!.visible = k > 0.01
    if (k <= 0.01) return
    const t = clock.elapsedTime * (game().calm ? 0.25 : 1)
    ball.current!.position.y = 14 - 9.6 * k
    ball.current!.rotation.y = t * 1.3
    spots.current!.children.forEach((m, i) => {
      const a = t * 0.8 + (i * Math.PI * 2) / 5
      const r = 5 + Math.sin(t * 0.9 + i * 2) * 3.2
      m.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r)
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.42 * k
    })
  })
  return (
    <>
      <group ref={ball} visible={false}>
        <mesh geometry={geo}><meshStandardMaterial color="#f4f6ff" metalness={0.95} roughness={0.12} flatShading emissive="#9fb4ff" emissiveIntensity={0.25} /></mesh>
        <mesh position-y={5}><cylinderGeometry args={[0.04, 0.04, 8, 6]} /><meshBasicMaterial color="#4a2c1a" /></mesh>
      </group>
      <group ref={spots} visible={false}>
        {HUES.map((c) => (
          <mesh key={c} rotation-x={-Math.PI / 2} renderOrder={2}>
            <circleGeometry args={[2.3, 32]} /><meshBasicMaterial color={c} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </>
  )
}

/** Budget wolves: one shared shape, no moving parts, very convincing. */
function Clones() {
  const ref = useRef<THREE.Group>(null)
  const pack = useMemo(() => {
    const rig = buildWolf()
    rig.stars.visible = rig.alert.visible = false
    const tint = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.72, emissive: '#7a4cff', emissiveIntensity: 0.35, roughness: 0.6 })
    rig.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = tint; o.castShadow = false } })
    return Array.from({ length: 4 }, () => rig.root.clone())
  }, [])
  useFrame(() => {
    ref.current!.children.forEach((g, i) => {
      const c = C.clones[i]
      g.visible = !!c
      if (!c) return
      g.position.set(c.x, Math.abs(Math.sin(c.t * 7)) * 0.35, c.z)
      g.rotation.set(Math.sin(c.t * 14) * 0.12, c.yaw, 0)
    })
  })
  return <group ref={ref}>{pack.map((o, i) => <primitive key={i} object={o} visible={false} />)}</group>
}

/** The developer's mouse cursor, several sizes too large. */
function Cursor() {
  const ref = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    // The classic arrow, tip at the origin.
    for (const [i, [x, y]] of [[0, 0], [0, 4.4], [1.02, 3.42], [1.75, 5.1], [2.5, 4.78], [1.78, 3.12], [3.15, 3.12]].entries()) if (i) s.lineTo(x, y); else s.moveTo(x, y)
    return new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 2 }).translate(-0.2, 0, -0.28)
  }, [])
  const mats = useMemo(() => [new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ff2a1a', emissiveIntensity: 0.12, roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: '#1d1726', roughness: 0.5 })], [])
  useFrame(({ clock }) => {
    const o = C.boss
    ref.current!.visible = ring.current!.visible = !!o
    if (!o) return
    const lock = o.state === 'lock' || o.state === 'drop'
    const j = lock ? Math.sin(clock.elapsedTime * 60) * 0.06 : 0
    ref.current!.position.set(o.x + j, o.y + 0.15, o.z)
    ref.current!.rotation.y = Math.PI / 4
    mats[0].emissiveIntensity = lock ? 0.75 : 0.12
    ring.current!.position.set(o.x, 0.06, o.z)
    ring.current!.scale.setScalar(o.state === 'lift' ? 0.001 : 1)
    ;(ring.current!.material as THREE.MeshBasicMaterial).opacity = lock ? 0.75 : 0.32
  })
  return (
    <>
      <group ref={ref} visible={false} scale={0.8}><mesh geometry={geo} material={mats} castShadow /></group>
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false} renderOrder={2}>
        <circleGeometry args={[SMASH_R, 40]} /><meshBasicMaterial color="#ff2a1a" transparent depthWrite={false} />
      </mesh>
    </>
  )
}

/** Toys feel gravity too. Lives inside <Physics>. */
export function ChaosGravity() {
  const { world } = useRapier()
  useFrame(() => { world.gravity = { x: 0, y: chaosOn('GRAVITY') ? -1.6 : -18, z: 0 } })
  return null
}

/** A tiny warning sign that Chaos Mode is on: a crooked signpost by the fence. */
function Signpost() {
  const geo = useMemo(() => new GeoBuilder()
    .add(cyl(0.09, 0.11, 1.9, 8), '#8a5a34', { p: [0, 0.9, 0] })
    .add(new THREE.BoxGeometry(1.7, 0.8, 0.12), '#ffc93c', { p: [0, 1.7, 0.08], r: [0, 0, 0.14] })
    .add(new THREE.BoxGeometry(0.16, 0.34, 0.1), '#c4242f', { p: [0, 1.78, 0.17], r: [0, 0, 0.14] })
    .add(new THREE.BoxGeometry(0.16, 0.12, 0.1), '#c4242f', { p: [0.05, 1.5, 0.17], r: [0, 0, 0.14] })
    .build(), [])
  return <mesh geometry={geo} position={[-9.6, 0, 8.4]} rotation-y={0.9} castShadow><meshStandardMaterial vertexColors roughness={0.8} /></mesh>
}

export function ChaosFX() {
  const chaos = useGame((s) => s.mode === 'chaos')
  // Nothing is built until someone asks for it; after that it stays ready.
  const used = useRef(false)
  if (chaos) used.current = true
  useFrame(() => { if (G.time === 0) C.lava = 0 })
  if (!used.current) return null
  return <><Lava /><Disco /><Clones /><Cursor />{chaos && <Signpost />}</>
}
