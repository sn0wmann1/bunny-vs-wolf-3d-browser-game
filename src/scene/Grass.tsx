import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { game } from '../game/store'
import { ISLAND_RADIUS } from '../game/config'
import { ISLAND_SCALE_MAX, islandScale, outline, scatter } from '../game/layout'
import { grassMaterial, wind } from '../lib/materials'
import { G } from '../sim/state'

function tuft() {
  const pos: number[] = []
  const col: number[] = []
  for (let i = 0; i < 5; i++) {
    const a = i * 1.35
    const lean = 0.05 + (i % 3) * 0.035
    const h = 0.2 + ((i * 37) % 10) * 0.012
    const bx = Math.cos(a) * 0.05
    const bz = Math.sin(a) * 0.05
    const wx = -Math.sin(a) * 0.026
    const wz = Math.cos(a) * 0.026
    pos.push(bx - wx, 0, bz - wz, bx + wx, 0, bz + wz, bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean)
    col.push(0.5, 0.55, 0.5, 0.5, 0.55, 0.5, 1.15, 1.15, 1.0)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/** Keep tufts off the worn path painted into the ground texture. */
const onPath = (x: number, z: number) => Math.abs(Math.hypot(x, z) - 2.9) < 0.55

export function Grass({ count }: { count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  // A fresh shape for each count, because the reach of every tuft is stored on it.
  const geo = useMemo(tuft, [count])
  const mat = useMemo(grassMaterial, [])
  const pts = useMemo(() => scatter(Math.round(count * ISLAND_SCALE_MAX ** 2), 123, 0, ISLAND_RADIUS * ISLAND_SCALE_MAX * 1.04, 0.05, ISLAND_SCALE_MAX).filter((p) => !onPath(p.x, p.z)), [count])
  useLayoutEffect(() => {
    const m = ref.current!
    const o = new THREE.Object3D()
    const a = new THREE.Color('#5fb233')
    const b = new THREE.Color('#a9dc52')
    const c = new THREE.Color()
    pts.forEach((p, i) => {
      o.position.set(p.x, -0.01, p.z)
      o.rotation.y = p.k * 40
      const s = 0.75 + ((p.k * 13) % 1) * 0.7
      o.scale.set(s, s, s)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.copy(a).lerp(b, (p.k * 29) % 1))
    })
    const reach = Float32Array.from(pts, (p) => Math.hypot(p.x, p.z) / outline(Math.atan2(p.z, p.x)))
    geo.setAttribute('aReach', new THREE.InstancedBufferAttribute(reach, 1))
    m.instanceMatrix.needsUpdate = true
    m.instanceColor!.needsUpdate = true
    m.computeBoundingSphere()
  }, [pts, geo])
  useFrame((_, dt) => {
    wind.uReach.value = islandScale(G.edge)
    if (!game().fx.includes('FROZENWORLD')) wind.uTime.value += dt
    const push = (v: THREE.Vector3, x: number, z: number, y: number, r: number) => v.set(x, z, y > 0.6 ? 0.01 : r)
    push(wind.uPushA.value, G.bunny.x, G.bunny.z, G.bunny.y, 0.35 + G.bunny.scale * 0.65)
    push(wind.uPushB.value, G.wolf.x, G.wolf.z, G.wolf.y, 1.15)
  })
  return <instancedMesh key={pts.length} ref={ref} args={[geo, mat, pts.length]} receiveShadow frustumCulled={false} />
}
