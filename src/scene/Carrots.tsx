import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CARROTS_MAX } from '../game/config'
import { GeoBuilder, cap, cyl, sph, torus } from '../lib/geo'
import { characterMaterial } from '../lib/materials'
import { isTraitor } from '../sim/carrots'
import { G } from '../sim/state'

const MAX = CARROTS_MAX
const WHITE = new THREE.Color('#ffffff')
const RED = new THREE.Color('#ff2038')

function carrotGeometry(gold: boolean) {
  const b = new GeoBuilder()
  const body = gold ? '#ffc21a' : '#ff7a1c'
  const top = gold ? '#fff0a0' : '#ffa04a'
  const pts = [[0, -0.52], [0.05, -0.48], [0.12, -0.3], [0.19, -0.05], [0.235, 0.15], [0.22, 0.26], [0.13, 0.32], [0, 0.33]]
  b.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 18), body, { top })
  for (const [y, r] of [[0.12, 0.225], [-0.04, 0.188], [-0.2, 0.147]]) {
    b.add(torus(r, 0.014, 2.2, 10), gold ? '#e29a00' : '#e05f0c', { p: [0, y, 0], r: [Math.PI / 2, 0, y * 9] })
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const l = 0.26 + (i % 2) * 0.1
    const tilt = i === 0 ? 0 : 0.5
    b.add(cap(0.035, l, 8), '#3f9a3a', { p: [Math.cos(a) * 0.08, 0.32 + l / 2, Math.sin(a) * 0.08], r: [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], top: '#8ee05a' })
    b.add(sph(0.07, 8, 6), '#7ed34f', { p: [Math.cos(a) * (0.08 + l * 0.3), 0.36 + l, Math.sin(a) * (0.08 + l * 0.3)], s: [1, 0.7, 1] })
  }
  return b.build()
}

/** Two instanced meshes (normal, golden) plus little mounds of soil. */
export function Carrots() {
  const normal = useRef<THREE.InstancedMesh>(null)
  const gold = useRef<THREE.InstancedMesh>(null)
  const soil = useRef<THREE.InstancedMesh>(null)
  const halo = useRef<THREE.InstancedMesh>(null)
  const geos = useMemo(() => ({
    normal: carrotGeometry(false),
    gold: carrotGeometry(true),
    soil: new GeoBuilder().add(sph(0.36, 16, 8), '#7a4a2c', { s: [1, 0.32, 1], top: '#a5683d' }).add(cyl(0.42, 0.44, 0.02, 16), '#5d3a20', { p: [0, 0.01, 0] }).build(),
    halo: new THREE.RingGeometry(0.5, 0.62, 28).rotateX(-Math.PI / 2),
  }), [])
  const mats = useMemo(() => {
    const m = characterMaterial().mat
    const g = characterMaterial().mat
    g.emissive = new THREE.Color('#ff9d00')
    g.emissiveIntensity = 0.35
    g.roughness = 0.35
    return { m, g }
  }, [])
  const o = useMemo(() => new THREE.Object3D(), [])
  const clock = useRef(0)
  // Colours must exist before the first draw, or the shader is built without them.
  useLayoutEffect(() => { for (let i = 0; i < MAX; i++) normal.current!.setColorAt(i, WHITE) }, [])

  useFrame((_, dt) => {
    clock.current += dt
    const t = clock.current
    let n = 0
    let k = 0
    G.carrots.forEach((c, i) => {
      if (i >= MAX) return
      const p = Math.min(1, c.age / 0.55)
      // Pops out of the ground with a little overshoot.
      const pop = 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2)
      const s = Math.max(0.001, pop) * (c.gold ? 1.12 : 0.98)
      const bad = isTraitor(c)
      const fall = c.fall ?? 0
      o.position.set(c.x, 0.5 * pop + Math.sin(t * 2.6 + c.id) * 0.07 + 0.12 + fall, c.z)
      o.rotation.set(0.16 + (bad ? Math.sin(t * 26 + c.id) * 0.3 : fall ? t * 9 : 0), c.rot + t * (c.gold ? 2.6 : 1.4), 0.16, 'YXZ')
      o.scale.setScalar(s)
      o.updateMatrix()
      if (c.gold) gold.current!.setMatrixAt(k++, o.matrix)
      else {
        normal.current!.setColorAt(n, bad ? RED : WHITE)
        normal.current!.setMatrixAt(n++, o.matrix)
      }
      o.position.set(c.x, 0, c.z)
      o.rotation.set(0, c.rot, 0)
      o.scale.setScalar(Math.max(0.001, p))
      o.updateMatrix()
      soil.current!.setMatrixAt(i, o.matrix)
      const pulse = (t * 0.7 + c.id * 0.3) % 1
      o.position.y = 0.05
      o.scale.setScalar(Math.max(0.001, p) * (0.9 + Math.sin(pulse * Math.PI * 2) * 0.12))
      o.updateMatrix()
      halo.current!.setMatrixAt(i, o.matrix)
    })
    normal.current!.count = n
    gold.current!.count = k
    soil.current!.count = halo.current!.count = Math.min(MAX, G.carrots.length)
    if (normal.current!.instanceColor) normal.current!.instanceColor.needsUpdate = true
    for (const r of [normal, gold, soil, halo]) r.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={normal} args={[geos.normal, mats.m, MAX]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={gold} args={[geos.gold, mats.g, MAX]} castShadow frustumCulled={false} />
      <instancedMesh ref={soil} args={[geos.soil, mats.m, MAX]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={halo} args={[geos.halo, undefined, MAX]} frustumCulled={false} renderOrder={1}>
        <meshBasicMaterial color="#fff3b0" transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
    </>
  )
}
