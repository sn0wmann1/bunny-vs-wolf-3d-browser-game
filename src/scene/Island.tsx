import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { islandScale, outline } from '../game/layout'
import { G } from '../sim/state'
import { GeoBuilder, cap, rock } from '../lib/geo'
import { rng } from '../lib/math'
import { sceneryMaterial, snowyMaterial } from '../lib/materials'
import { GROUND_SPAN, groundTexture } from '../lib/textures'

const SEG = 128

/** Sweeps rings of (radius multiplier, height) around the island outline. */
function sweep(rings: { k: number; y: (a: number) => number; inset?: number }[], color?: (ring: number, a: number) => THREE.Color) {
  const pos: number[] = []
  const uv: number[] = []
  const col: number[] = []
  const idx: number[] = []
  rings.forEach((ring, ri) => {
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2
      const r = outline(a) * ring.k - (ring.inset ?? 0)
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      pos.push(x, ring.y(a), z)
      uv.push(x / GROUND_SPAN + 0.5, 1 - (z / GROUND_SPAN + 0.5))
      const c = color?.(ri, a) ?? new THREE.Color('white')
      col.push(c.r, c.g, c.b)
    }
  })
  const row = SEG + 1
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < SEG; i++) {
    const a = r * row + i
    idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

/** Grass cap: flat play area, softly rounded shoulder and a scalloped drip. */
function grassCap() {
  const drip = (a: number) => -0.95 - 0.28 * Math.abs(Math.sin(a * 17)) - 0.16 * Math.sin(a * 7 + 1)
  const g = sweep([
    { k: 0, y: () => 0 },
    { k: 0.5, y: () => 0 },
    { k: 0.93, y: () => 0 },
    { k: 0.965, y: () => -0.05 },
    { k: 0.988, y: () => -0.18 },
    { k: 1.0, y: () => -0.4 },
    { k: 1.0, y: (a) => drip(a) * 0.75, inset: 0.02 },
    { k: 0.992, y: drip },
    { k: 0.965, y: (a) => drip(a) + 0.12 },
  ])
  g.computeVertexNormals()
  return g
}

/** Layered soil, then chunky rock tapering to a point. */
function underside() {
  const rand = rng(5)
  const noise = Array.from({ length: SEG + 1 }, () => rand())
  noise[SEG] = noise[0]
  const wob = (a: number, k: number) => {
    const f = ((a / (Math.PI * 2)) * SEG)
    return (noise[Math.round(f + k * 13) % SEG] - 0.5)
  }
  const bands = ['#8a5532', '#8a5532', '#a3683d', '#7a4a2c', '#8f8171', '#776b60', '#675d55', '#5a524c']
  const g = sweep([
    { k: 0.965, y: () => -0.6 },
    { k: 0.95, y: () => -1.7 },
    { k: 0.93, y: (a) => -1.8 + wob(a, 1) * 0.2 },
    { k: 0.86, y: (a) => -2.7 + wob(a, 2) * 0.3 },
    { k: 0.8, y: (a) => -2.9 + wob(a, 3) * 0.7 },
    { k: 0.58, y: (a) => -4.2 + wob(a, 4) * 1.5 },
    { k: 0.3, y: (a) => -5.4 + wob(a, 5) * 1.6 },
    { k: 0.02, y: () => -6.6 },
  ], (r) => new THREE.Color(bands[r]))
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}

/** Pebbles and roots stuck in the soil, so the cut edge has detail. */
function embedded() {
  const b = new GeoBuilder()
  const rand = rng(11)
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2
    const y = -1.2 - rand() * 1.4
    const r = outline(a) * (0.955 + (y + 1.2) * 0.045)
    const s = 0.14 + rand() * 0.32
    b.add(rock(s, 1), rand() > 0.5 ? '#c9b9a2' : '#a5947f', { p: [Math.cos(a) * r, y, Math.sin(a) * r], jitter: 0.25, s: [1, 0.75, 1] })
  }
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2
    const r = outline(a) * 0.965
    b.add(cap(0.05, 0.9, 6), '#6b4023', { p: [Math.cos(a) * r, -1.35, Math.sin(a) * r], r: [0, -a, 0.3 * (rand() - 0.5)] })
  }
  return b.build()
}

/** Small rocks drifting below, selling the "floating" part. */
function drifters() {
  const b = new GeoBuilder()
  const rand = rng(31)
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2
    const r = 7 + rand() * 7
    b.add(rock(0.3 + rand() * 0.5, 1), '#776b60', { p: [Math.cos(a) * r, -4.6 - rand() * 1.8, Math.sin(a) * r], jitter: 0.3, top: '#8a5532' })
  }
  return b.build()
}

export function Island({ textureSize }: { textureSize: number }) {
  const cap3d = useMemo(grassCap, [])
  const under = useMemo(underside, [])
  const extras = useMemo(() => mergeGeometries([embedded(), drifters()]), [])
  const map = useMemo(() => groundTexture(textureSize), [textureSize])
  const mat = useMemo(() => sceneryMaterial(), [])
  // The painted path and contact shadows live on as hollows in the snow.
  const ground = useMemo(() => snowyMaterial('ground', { map, roughness: 0.95 }, `
    float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
    float path = smoothstep(0.0, 0.25, diffuseColor.r - diffuseColor.g + 0.05);
    vec3 s = mix(vec3(0.27, 0.42, 0.64), vec3(0.58, 0.73, 0.89), smoothstep(0.08, 0.42, lum));
    s = mix(s, vec3(0.44, 0.59, 0.80), path * 0.75);
    s += (snowNoise(vSnowP.xz * 0.6) - 0.5) * 0.07;
    diffuseColor.rgb = mix(diffuseColor.rgb, s, cover);`), [map])
  const soil = useMemo(() => snowyMaterial('soil', { vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }, `
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.88, 1.15) + vec3(0.03, 0.05, 0.08), cover);`), [])
  // Between waves the island grows. The painted ground stays put while its edge moves out.
  const all = useRef<THREE.Group>(null)
  useFrame(() => {
    const k = islandScale(G.edge)
    if (all.current!.scale.x === k) return
    all.current!.scale.set(k, 1 + (k - 1) * 0.5, k)
    map.repeat.setScalar(k)
    map.offset.setScalar(0.5 - 0.5 * k)
  })
  return (
    <group ref={all}>
      <mesh geometry={cap3d} material={ground} receiveShadow castShadow />
      <mesh geometry={under} material={soil} receiveShadow castShadow />
      <mesh geometry={extras} material={mat} castShadow receiveShadow />
    </group>
  )
}
