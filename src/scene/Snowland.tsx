import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { islandScale, outline } from '../game/layout'
import { G } from '../sim/state'
import { useGame } from '../game/store'
import { GeoBuilder, cap, cone, cyl, rock, sph, torus } from '../lib/geo'
import { sceneryMaterial, snow } from '../lib/materials'
import { rng, smooth } from '../lib/math'

/** How far the snow front travels: past the island and across the table. */
const REACH = 80
const SECONDS = 2.4

function snowman(scarf: string) {
  const b = new GeoBuilder()
  const S = '#dfeaf7'
  b.add(sph(0.62), S, { p: [0, 0.5, 0], top: '#ffffff' })
  b.add(sph(0.45), S, { p: [0, 1.25, 0], top: '#ffffff' })
  b.add(sph(0.33), S, { p: [0, 1.82, 0], top: '#ffffff' })
  b.add(torus(0.3, 0.09, Math.PI * 2, 20), scarf, { p: [0, 1.58, 0], r: [Math.PI / 2, 0, 0] })
  b.add(cap(0.08, 0.35, 8), scarf, { p: [0.2, 1.38, 0.38], r: [0.2, 0, 0.15] })
  b.add(cone(0.07, 0.42, 10), '#ff8a2a', { p: [0, 1.82, 0.48], r: [Math.PI / 2, 0, 0] })
  for (const x of [-0.12, 0.12]) b.add(sph(0.045, 8, 6), '#2c2430', { p: [x, 1.92, 0.3] })
  for (const y of [1.12, 1.32]) b.add(sph(0.05, 8, 6), '#2c2430', { p: [0, y, 0.44] })
  for (const s of [-1, 1]) b.add(cap(0.035, 0.6, 6), '#6b4023', { p: [s * 0.65, 1.4, 0], r: [0, 0, -s * 1.05] })
  b.add(cyl(0.38, 0.38, 0.05, 20), '#3b3550', { p: [0, 2.08, 0] })
  b.add(cyl(0.23, 0.25, 0.36, 20), '#3b3550', { p: [0, 2.27, 0] })
  b.add(cyl(0.255, 0.255, 0.08, 20), scarf, { p: [0, 2.14, 0] })
  return b
}

/** Things that only exist in winter. All sit outside the fence, so play is unchanged. */
function winterProps() {
  const b = new GeoBuilder()
  const at = (deg: number, inset: number): [number, number, number] => {
    const a = (deg * Math.PI) / 180
    const r = outline(a) - inset
    return [Math.cos(a) * r, 0, Math.sin(a) * r]
  }
  b.addGroup(snowman('#e8453c'), at(172, 0.8), 0.9, 0.95)
  b.addGroup(snowman('#3aa6f0'), at(282, 0.8), 0.6, 1.05)
  b.addGroup(snowman('#58c98b'), at(8, 0.75), 0.5, 0.6)
  const rand = rng(404)
  for (let i = 0; i < 26; i++) {
    const s = 0.3 + rand() * 0.35
    const p = at((i / 26) * 360 + rand() * 8, 0.75)
    b.add(rock(s, 2), '#cfe0f2', { p: [p[0], 0.02, p[2]], s: [1.5, 0.5, 1.2], top: '#ffffff', jitter: 0.08 })
  }
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * Math.PI * 2 + rand() * 0.05
    const r = outline(a) * 0.985
    const h = 0.45 + rand() * 1.1
    b.add(cone(0.07 + h * 0.06, h, 7), '#eefaff', { p: [Math.cos(a) * r, -0.8 - h / 2, Math.sin(a) * r], r: [Math.PI, 0, 0], top: '#9fd6f5' })
  }
  return b.build()
}

function WinterProps() {
  const ref = useRef<THREE.Mesh>(null)
  const geo = useMemo(winterProps, [])
  const mat = useMemo(() => sceneryMaterial({ roughness: 0.6 }), [])
  useFrame(() => {
    // Pop up as the front passes the rim.
    const k = smooth(Math.min(1, Math.max(0, (snow.uSnow.value - 12) / 14)))
    ref.current!.visible = k > 0
    const wide = islandScale(G.edge)
    ref.current!.scale.set(wide, Math.max(0.001, k), wide)
  })
  return <mesh ref={ref} geometry={geo} material={mat} visible={false} castShadow receiveShadow />
}

const flakeShader = {
  vertexShader: `
    attribute vec4 aSeed; uniform float uTime; uniform float uSize; uniform float uAmount; varying float vA;
    void main(){
      vec3 p = position;
      p.y = mod(p.y - uTime * (1.3 + aSeed.x * 1.5), 20.0) - 3.0;
      p.x += sin(uTime * (0.5 + aSeed.y) + aSeed.z * 6.28) * 0.9;
      p.z += cos(uTime * (0.4 + aSeed.x) + aSeed.y * 6.28) * 0.7;
      vA = step(aSeed.w, uAmount) * smoothstep(-3.0, -1.5, p.y) * smoothstep(17.0, 14.0, p.y);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = (0.10 + aSeed.z * 0.13) * uSize * projectionMatrix[1][1] / -mv.z;
    }`,
  fragmentShader: `
    varying float vA;
    void main(){
      float a = smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5)) * vA * 0.9;
      if (a < 0.01) discard;
      gl_FragColor = vec4(vec3(1.0), a);
      #include <colorspace_fragment>
    }`,
}

function Snowfall({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null)
  const gl = useThree((s) => s.gl)
  const geo = useMemo(() => {
    const rand = rng(1225)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => (i % 3 === 1 ? rand() * 20 : (rand() - 0.5) * 46)), 3))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, rand), 4))
    return g
  }, [count])
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSize: { value: 1 }, uAmount: { value: 0 } }), [])
  useFrame((_, dt) => {
    uniforms.uTime.value += Math.min(dt, 0.1)
    uniforms.uAmount.value = snow.mood
    // Points are sized in pixels, so follow the drawing buffer.
    uniforms.uSize.value = gl.domElement.height / 2
    ref.current!.visible = snow.mood > 0
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false} visible={false} renderOrder={4}>
      <shaderMaterial args={[{ ...flakeShader, uniforms }]} transparent depthWrite={false} toneMapped={false} />
    </points>
  )
}

/** The secret winter map: drives the snow front that every material reads. */
export function Snowland({ flakes }: { flakes: number }) {
  const on = useGame((s) => s.snowland)
  const t = useRef(on ? 1 : 0)
  // Nothing is built until the secret is found; afterwards it stays to melt away.
  const found = useRef(false)
  if (on) found.current = true
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.1) / SECONDS
    t.current = Math.min(1, Math.max(0, t.current + (on ? step : -step)))
    snow.uSnow.value = Math.pow(t.current, 1.7) * REACH
    snow.mood = smooth(t.current)
  })
  if (!found.current) return null
  return <><WinterProps /><Snowfall key={flakes} count={flakes} /></>
}
