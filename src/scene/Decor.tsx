import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FENCE_R, OBSTACLES, OUTER, islandScale, outline, scatter, type Obstacle } from '../game/layout'
import { GeoBuilder, cap, cone, cyl, rbox, rock, sph, torus } from '../lib/geo'
import { WAVES } from '../game/config'
import { rng, smooth } from '../lib/math'
import { SNOW_GLSL, sceneryMaterial, snow } from '../lib/materials'
import { G } from '../sim/state'

const LEAVES = [['#3f9a3f', '#8ed653'], ['#4aa447', '#a4de5a'], ['#e88a3a', '#ffc65a']]

function tree(palette = 0) {
  const b = new GeoBuilder()
  const [lo, hi] = LEAVES[palette]
  b.add(cyl(0.17, 0.3, 1.35, 12), '#7b4a2a', { p: [0, 0.65, 0], top: '#9a6238', ao: 0.4 })
  b.add(cap(0.08, 0.45, 8), '#8a5532', { p: [0.24, 1.15, 0.05], r: [0, 0, -0.9] })
  const puffs: [number, number, number, number][] = [
    [0, 2.15, 0, 0.95], [0.68, 1.75, 0.2, 0.62], [-0.62, 1.82, 0.28, 0.66], [0.1, 1.72, -0.65, 0.62], [0.05, 1.68, 0.66, 0.55], [0.28, 2.75, -0.1, 0.55],
  ]
  for (const [x, y, z, r] of puffs) b.add(rock(r, 3), lo, { p: [x, y, z], top: hi, jitter: 0.07, sway: 1 })
  for (const [x, y, z] of [[0.75, 1.62, 0.72], [-0.55, 2.35, 0.72], [0.35, 2.35, 0.9], [-0.95, 1.6, 0.6]]) {
    b.add(sph(0.12, 12, 10), '#e23d3d', { p: [x, y, z], sway: 1, top: '#ff7a66' })
  }
  return b
}
function pine() {
  const b = new GeoBuilder()
  b.add(cyl(0.14, 0.24, 0.9, 10), '#6f4226', { p: [0, 0.4, 0], ao: 0.4 })
  ;[[1.0, 1.15, 1.15], [0.82, 1.0, 1.85], [0.6, 0.9, 2.5], [0.36, 0.7, 3.05]].forEach(([r, h, y], i) => {
    b.add(cone(r, h, 14), '#1f7a55', { p: [0, y, 0], top: '#5cc285', sway: 0.4 + i * 0.25, r: [0, i, 0], jitter: 0.05 })
  })
  return b
}
function rocks() {
  const b = new GeoBuilder()
  b.add(rock(0.95, 2), '#84889a', { p: [0, 0.42, 0], s: [1.05, 0.85, 0.95], jitter: 0.16, top: '#c6cad8', ao: 0.5 })
  b.add(rock(0.52, 2), '#7a7e90', { p: [0.75, 0.22, 0.5], jitter: 0.18, top: '#b7bccb', ao: 0.5 })
  b.add(rock(0.3, 1), '#8d91a2', { p: [-0.75, 0.12, 0.62], jitter: 0.18, top: '#c6cad8' })
  b.add(rock(0.5, 2), '#5fae3f', { p: [-0.15, 1.02, -0.1], s: [1.2, 0.35, 1], top: '#96d957', jitter: 0.1 })
  return b
}
function mushroom(cap1 = '#e8453c', capTop = '#ff7d5e') {
  const b = new GeoBuilder()
  b.add(cyl(0.2, 0.28, 0.75, 14), '#f7e6cb', { p: [0, 0.35, 0], ao: 0.35 })
  b.add(torus(0.23, 0.05, Math.PI * 2, 16), '#fff6e6', { p: [0, 0.58, 0], r: [Math.PI / 2, 0, 0] })
  b.add(new THREE.SphereGeometry(0.68, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cap1, { p: [0, 0.68, 0], s: [1, 0.85, 1], top: capTop })
  b.add(cyl(0.67, 0.5, 0.1, 24), '#ffe6cc', { p: [0, 0.65, 0] })
  for (const [a, e2, r] of [[0.3, 0.9, 0.13], [1.7, 0.7, 0.1], [2.9, 1.0, 0.12], [4.2, 0.75, 0.14], [5.4, 0.95, 0.1], [0, 1.52, 0.13]]) {
    b.add(sph(r, 12, 8), '#fff8ee', { p: [Math.cos(a) * Math.cos(e2) * 0.67, 0.68 + Math.sin(e2) * 0.57, Math.sin(a) * Math.cos(e2) * 0.67], s: [1, 0.6, 1] })
  }
  return b
}
function stump() {
  const b = new GeoBuilder()
  b.add(cyl(1.02, 1.2, 0.85, 26), '#7b4a2a', { p: [0, 0.42, 0], top: '#a06a3e', ao: 0.45, jitter: 0.02 })
  ;['#e9c48f', '#d6a96f', '#edcc9a', '#d6a96f', '#e9c48f'].forEach((c, i) => {
    b.add(cyl(0.95 - i * 0.18, 0.95 - i * 0.18, 0.04, 26), c, { p: [0, 0.86 + i * 0.008, 0] })
  })
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.4
    b.add(cap(0.17, 0.5, 10), '#7b4a2a', { p: [Math.cos(a) * 1.12, 0.1, Math.sin(a) * 1.12], r: [0, -a, 1.2] })
  }
  // A toy signpost: carrots this way (that is, every way).
  b.add(cyl(0.06, 0.07, 1.5, 8), '#8a5532', { p: [-0.2, 1.55, -0.2] })
  b.add(rbox(1.15, 0.42, 0.1, 0.05), '#f0c27b', { p: [0, 2.05, -0.14], r: [0, 0.6, 0.06] })
  b.add(cone(0.1, 0.42, 10), '#ff8a2a', { p: [0.06, 2.06, -0.06], r: [0, 0.6, 1.63] })
  b.add(cone(0.05, 0.16, 8), '#5cb84a', { p: [0.33, 2.08, -0.24], r: [0, 0.6, -1.5] })
  b.addGroup(mushroom('#ffb03a', '#ffd66b'), [0.95, 0.35, 0.72], 0.5, 0.42)
  b.addGroup(mushroom('#ffb03a', '#ffd66b'), [1.2, 0.1, 0.42], 2, 0.3)
  return b
}
function log() {
  const b = new GeoBuilder()
  b.add(cyl(0.48, 0.5, 2.7, 18), '#7b4a2a', { p: [0, 0.45, 0], r: [0, 0, Math.PI / 2], jitter: 0.03, top: '#8f5a34' })
  for (const s of [1, -1]) {
    b.add(cyl(0.44, 0.44, 0.04, 18), '#e9c48f', { p: [s * 1.36, 0.45, 0], r: [0, 0, Math.PI / 2] })
    b.add(cyl(0.26, 0.26, 0.05, 16), '#cf9f66', { p: [s * 1.365, 0.45, 0], r: [0, 0, Math.PI / 2] })
  }
  b.add(rock(0.5, 2), '#5fae3f', { p: [-0.4, 0.86, 0], s: [1.6, 0.25, 0.8], top: '#96d957', jitter: 0.1 })
  b.add(cap(0.13, 0.2, 10), '#7b4a2a', { p: [0.6, 0.95, 0.1], r: [0.3, 0, -0.4] })
  return b
}
function pondEdge() {
  const b = new GeoBuilder()
  const rand = rng(3)
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2
    const r = 1.86 + rand() * 0.1
    b.add(rock(0.2 + rand() * 0.12, 1), '#9a9eae', { p: [Math.cos(a) * r, 0.06, Math.sin(a) * r], jitter: 0.25, s: [1.1, 0.75, 1], top: '#d3d7e2' })
  }
  for (const [x, z, s] of [[0.6, 0.5, 0.36], [-0.7, -0.2, 0.3], [0.1, -0.9, 0.25]]) {
    b.add(new THREE.CylinderGeometry(s, s, 0.05, 18, 1, false, 0.4, 5.6), '#4fae4c', { p: [x, 0.1, z] })
  }
  for (let i = 0; i < 6; i++) b.add(cone(0.07, 0.2, 6), '#ffb7d2', { p: [0.6 + Math.cos(i) * 0.08, 0.2, 0.5 + Math.sin(i) * 0.08], r: [Math.sin(i) * 0.6, 0, -Math.cos(i) * 0.6] })
  for (let i = 0; i < 5; i++) {
    const x = -1.35 + i * 0.16
    b.add(cyl(0.025, 0.03, 1.1, 6), '#4a9a46', { p: [x, 0.55, -1.05 + (i % 2) * 0.2], sway: 0.6 })
    b.add(cap(0.065, 0.2, 8), '#7b4a2a', { p: [x, 1.15, -1.05 + (i % 2) * 0.2], sway: 1 })
  }
  return b
}
function bush(berry: string | null) {
  const b = new GeoBuilder()
  for (const [x, y, z, r] of [[0, 0.35, 0, 0.5], [0.42, 0.24, 0.1, 0.36], [-0.4, 0.26, 0.06, 0.38], [0.05, 0.25, 0.35, 0.34]]) {
    b.add(rock(r, 2), '#2f8a48', { p: [x, y, z], top: '#7fd05a', jitter: 0.09, sway: 0.4, ao: 0.4 })
  }
  if (berry) for (let i = 0; i < 7; i++) b.add(sph(0.06, 8, 6), berry, { p: [Math.sin(i * 2.2) * 0.5, 0.4 + Math.cos(i * 3.1) * 0.18, 0.3 + Math.cos(i * 2.2) * 0.15] })
  return b
}

const MAKERS: Partial<Record<Obstacle['kind'], () => GeoBuilder>> = {
  stump, rock: rocks, pine, log, pond: pondEdge, mushroom: () => mushroom(),
}

/** Path openings in the fence, dressed with bushes instead. */
const GATES = [Math.atan2(12, 5.2), Math.atan2(-12, -5.6)]

function buildScenery(dense: boolean) {
  const b = new GeoBuilder()
  let trees = 0
  for (const o of OBSTACLES) {
    const g = o.kind === 'tree' ? tree(trees++ ? 2 : 0) : MAKERS[o.kind]?.()
    if (g) b.addGroup(g, [o.x, 0, o.z], o.rot, o.s)
  }
  for (const p of scatter(dense ? 10 : 6, 90, 3, 11.4, 0.8)) b.addGroup(mushroom(p.k > 0.5 ? '#e8453c' : '#ffb03a', '#ffb58a'), [p.x, 0, p.z], p.k * 6, 0.2 + p.k * 0.12)
  flowers(b, scatter(dense ? 90 : 45, 42, 3.8, 13.4, 0.35))
  return b.build()
}

/** What comes up with a wave: its scenery, and flowers to fill the new ground. */
function buildRing(wave: number, dense: boolean) {
  const b = new GeoBuilder()
  for (const o of OUTER) {
    const g = o.wave !== wave ? null : o.kind === 'tree' ? tree(o.rot > 2 ? 1 : 2) : MAKERS[o.kind]?.()
    if (g) b.addGroup(g, [o.x, 0, o.z], o.rot, o.s)
  }
  const { arena } = WAVES[wave - 1]
  flowers(b, scatter(dense ? 60 : 28, 42 + wave, WAVES[wave - 2].arena + 0.8, arena, 0.35, islandScale(arena)))
  return b.build()
}

/** The fence and what grows behind it. Drawn as one ring that widens with the island. */
function buildRim() {
  const b = new GeoBuilder()
  const POSTS = 40
  for (let i = 0; i < POSTS; i++) {
    const a = (i / POSTS) * Math.PI * 2
    const next = a + (Math.PI * 2) / POSTS
    const gate = (x: number) => GATES.some((g) => Math.abs(Math.atan2(Math.sin(x - g), Math.cos(x - g))) < 0.13)
    const lean = Math.sin(i * 5.3) * 0.05
    if (!gate(a)) {
      b.add(rbox(0.2, 0.85, 0.2, 0.06), '#c98f55', { p: [Math.cos(a) * FENCE_R, 0.4, Math.sin(a) * FENCE_R], r: [lean, -a, lean], top: '#f2c98e', ao: 0.45 })
      b.add(cone(0.15, 0.16, 4), '#f6d6a2', { p: [Math.cos(a) * FENCE_R, 0.88, Math.sin(a) * FENCE_R], r: [0, -a + Math.PI / 4, 0] })
    }
    if (!gate(a) && !gate(next)) {
      const mid = (a + next) / 2
      const r = FENCE_R * Math.cos(Math.PI / POSTS)
      const len = 2 * FENCE_R * Math.sin(Math.PI / POSTS)
      for (const y of [0.3, 0.58]) {
        b.add(rbox(0.07, 0.13, len + 0.05, 0.03), '#e2b074', { p: [Math.cos(mid) * r, y + Math.sin(i * 3.1 + y) * 0.03, Math.sin(mid) * r], r: [Math.sin(i * 2.7) * 0.03, -mid, 0] })
      }
    }
  }

  // Dressing outside the fence. Only low things on the camera side.
  const rand = rng(77)
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rand() * 0.08
    const r = outline(a) - 0.72
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    const near = x + z > -4
    const pick = rand()
    if (!near && pick < 0.36) b.addGroup(rand() > 0.5 ? pine() : tree(rand() > 0.7 ? 2 : 1), [x, 0, z], rand() * 6, 0.62 + rand() * 0.3)
    else if (pick < 0.62) b.addGroup(bush(rand() > 0.5 ? '#ff5d7a' : rand() > 0.5 ? '#5b7cff' : null), [x, 0, z], rand() * 6, 0.65 + rand() * 0.35)
    else if (pick < 0.78) b.addGroup(rocks(), [x, 0, z], rand() * 6, 0.35 + rand() * 0.2)
    else if (pick < 0.9) b.addGroup(mushroom(rand() > 0.5 ? '#e8453c' : '#8c6be8', rand() > 0.5 ? '#ff7d5e' : '#c3adff'), [x, 0, z], rand() * 6, 0.45 + rand() * 0.25)
  }
  return b.build()
}

function flowers(b: GeoBuilder, spots: ReturnType<typeof scatter>) {
  const petals = ['#ffffff', '#ffd23f', '#ff7eb0', '#b28dff', '#ff8f5a']
  for (const p of spots) {
    const c = petals[Math.floor(p.k * petals.length)]
    const s = 0.75 + ((p.k * 7) % 1) * 0.5
    b.add(cyl(0.014, 0.018, 0.3 * s, 5), '#3f8f3a', { p: [p.x, 0.15 * s, p.z], sway: 0.4 })
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + p.k * 6
      b.add(sph(0.062 * s, 7, 5), c, { p: [p.x + Math.cos(a) * 0.075 * s, 0.31 * s, p.z + Math.sin(a) * 0.075 * s], s: [1, 0.5, 1], sway: 0.6 })
    }
    b.add(sph(0.045 * s, 7, 5), c === '#ffd23f' ? '#e88a2a' : '#ffc928', { p: [p.x, 0.33 * s, p.z], sway: 0.6 })
  }
}

const waterShader = {
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform float uTime; uniform vec2 uAt; varying vec2 vP; ${SNOW_GLSL}
    void main(){
      float r = length(vP);
      vec3 c = mix(vec3(0.07,0.42,0.62), vec3(0.25,0.72,0.80), smoothstep(0.4, 1.9, r));
      float w = sin(vP.x*5.0 + uTime*1.3 + sin(vP.y*4.0 + uTime)*1.2) * sin(vP.y*6.0 - uTime*1.1);
      c += smoothstep(0.72, 0.9, w) * 0.35;
      float ring = sin(r*14.0 - uTime*2.5);
      c += smoothstep(0.93, 1.0, ring) * 0.12;
      c += smoothstep(1.72, 1.8, r + sin(atan(vP.y,vP.x)*9.0 + uTime)*0.03) * 0.3;
      // Frozen over: still, pale, with a few long cracks and a snowy rim.
      vec3 ice = mix(vec3(0.42, 0.72, 0.88), vec3(0.72, 0.89, 0.97), snowNoise(vP * 1.4));
      float crack = min(abs(vP.x + sin(vP.y * 2.3) * 0.25 - 0.2), abs(vP.y * 0.8 - vP.x * 0.5 + sin(vP.x * 3.1) * 0.18 + 0.35));
      ice += smoothstep(0.03, 0.005, crack) * 0.3 + smoothstep(1.45, 1.8, r) * 0.25;
      c = mix(c, ice, snowAt(uAt + vec2(vP.x, -vP.y)));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

function Pond() {
  const p = OBSTACLES.find((o) => o.kind === 'pond')!
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uAt: { value: new THREE.Vector2(p.x, p.z) }, uSnow: snow.uSnow }), [p])
  useFrame((_, dt) => { uniforms.uTime.value += dt })
  return (
    <mesh position={[p.x, 0.06, p.z]} rotation-x={-Math.PI / 2}>
      <circleGeometry args={[1.88, 40]} />
      <shaderMaterial args={[{ ...waterShader, uniforms }]} />
    </mesh>
  )
}

const CLOUDS = [[-17, -4, 1.25], [-9, -16, 1.5], [6, -18, 1.1]] as const

/** Cotton-wool clouds, kept behind the island so they never block play. */
function Clouds() {
  const ref = useRef<THREE.Group>(null)
  const geo = useMemo(() => {
    const b = new GeoBuilder()
    for (const [x, y, z, r] of [[0, 0, 0, 1], [1, -0.12, 0.1, 0.72], [-1, -0.1, 0, 0.78], [0.45, 0.5, -0.1, 0.7], [-0.5, 0.42, 0.1, 0.62], [1.7, -0.25, 0, 0.45]]) {
      b.add(sph(r, 18, 14), '#dfe9f5', { p: [x, y, z], top: '#ffffff', s: [1, 0.85, 1] })
    }
    return b.build()
  }, [])
  const mat = useMemo(() => sceneryMaterial({ roughness: 1 }), [])
  useFrame(() => {
    const k = islandScale(G.edge)
    ref.current?.children.forEach((c, i) => { c.position.x = CLOUDS[i][0] * k; c.position.z = CLOUDS[i][1] * k; c.position.y = [4.5, 6, 3.2][i] + Math.sin(G.time * 0.5 + i * 2) * 0.3 })
  })
  return (
    <group ref={ref}>
      {CLOUDS.map(([x, z, s], i) => (
        <mesh key={i} geometry={geo} material={mat} position={[x, 5, z]} rotation-y={Math.PI / 4} scale={s} castShadow />
      ))}
    </group>
  )
}

function Butterflies() {
  const ref = useRef<THREE.Group>(null)
  const wing = useMemo(() => {
    const g = new THREE.CircleGeometry(0.13, 12)
    g.scale(1, 1.3, 1)
    g.translate(0.12, 0, 0)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  useFrame(() => {
    // Too cold for butterflies.
    ref.current!.scale.setScalar(Math.max(0.001, 1 - snow.mood))
    ref.current!.visible = snow.mood < 1
    ref.current?.children.forEach((c, i) => {
      const t = G.time * 0.45 + i * 2.4
      const x = Math.sin(t) * (5 + i) + Math.sin(t * 2.3) * 1.4
      const z = Math.cos(t * 0.8 + i) * (6 - i * 0.7)
      c.rotation.y = Math.atan2(x - c.position.x, z - c.position.z) || 0
      c.position.set(x, 1.5 + Math.sin(t * 3) * 0.4, z)
      const flap = Math.sin(G.time * 18 + i) * 1.05
      c.children[0].rotation.z = flap
      c.children[1].rotation.z = Math.PI - flap
    })
  })
  return (
    <group ref={ref}>
      {['#ffb03a', '#7db8ff', '#ff8fc0'].map((c) => (
        <group key={c}>
          {[0, 1].map((k) => (
            <mesh key={k} geometry={wing}><meshStandardMaterial color={c} side={THREE.DoubleSide} emissive={c} emissiveIntensity={0.25} /></mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

export function Decor({ dense }: { dense: boolean }) {
  const geo = useMemo(() => buildScenery(dense), [dense])
  const rim = useMemo(buildRim, [])
  const rings = useMemo(() => WAVES.slice(1).map((_, i) => buildRing(i + 2, dense)), [dense])
  const mat = useMemo(() => sceneryMaterial(), [])
  const edge = useRef<THREE.Mesh>(null)
  const grown = useRef<THREE.Group>(null)
  useFrame(() => {
    const k = islandScale(G.edge)
    edge.current!.scale.set(k, 1 + (k - 1) * 0.6, k)
    // New scenery springs up once the ground is there.
    grown.current!.children.forEach((m, i) => {
      const from = WAVES[i].arena
      const p = smooth(((G.edge - from) / (WAVES[i + 1].arena - from) - 0.45) / 0.55)
      m.visible = p > 0
      m.scale.y = Math.max(0.001, p + Math.sin(p * Math.PI) * 0.25)
    })
  })
  return (
    <group>
      <mesh geometry={geo} material={mat} castShadow receiveShadow />
      <mesh ref={edge} geometry={rim} material={mat} castShadow receiveShadow />
      <group ref={grown}>{rings.map((g, i) => <mesh key={i} geometry={g} material={mat} visible={false} castShadow receiveShadow />)}</group>
      <Pond />
      <Clouds />
      <Butterflies />
    </group>
  )
}
