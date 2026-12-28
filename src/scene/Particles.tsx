import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { bus } from '../game/bus'
import { codeOf } from '../game/codes'
import { powerOf } from '../game/powers'
import { game } from '../game/store'
import { starGeometry } from '../models/wolf'
import { G } from '../sim/state'
import { drawn } from './Characters'

const MAX = 360

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; g: number; drag: number; grow: number; spin: number; color: THREE.Color }
interface BurstOpts {
  n: number; colors: string[]; speed: number; up: number; size: number; life: number
  g?: number; drag?: number; spread?: number; grow?: number; y?: number; ring?: boolean; dx?: number; dz?: number
}

/** Pool of instanced chunks: soft balls for dust and debris, stars for magic. */
class Pool {
  items: P[] = []
  burst(x: number, z: number, o: BurstOpts) {
    for (let i = 0; i < o.n; i++) {
      if (this.items.length >= MAX) this.items.shift()
      const a = o.ring ? (i / o.n) * Math.PI * 2 : Math.random() * Math.PI * 2
      const sp = o.speed * (o.ring ? 0.9 + Math.random() * 0.2 : 0.35 + Math.random() * 0.65)
      const off = (o.spread ?? 0.2) * (o.ring ? 1 : Math.random())
      this.items.push({
        x: x + Math.cos(a) * off, y: (o.y ?? 0.4) + Math.random() * 0.2, z: z + Math.sin(a) * off,
        vx: Math.cos(a) * sp + (o.dx ?? 0), vy: o.up * (0.5 + Math.random() * 0.5), vz: Math.sin(a) * sp + (o.dz ?? 0),
        life: 0, max: o.life * (0.7 + Math.random() * 0.5), size: o.size * (0.6 + Math.random() * 0.6),
        g: o.g ?? 12, drag: o.drag ?? 1, grow: o.grow ?? 0, spin: Math.random() * 6,
        color: new THREE.Color(o.colors[Math.floor(Math.random() * o.colors.length)]),
      })
    }
  }
}

const POWDER = ['#ffffff', '#dcebfa', '#c4dcf3']
const winter = (colors: string[]) => () => (game().snowland ? POWDER : colors)
const dust = winter(['#e9d3a4', '#d9bd86', '#f5e6c4'])
const leaf = winter(['#8ed653', '#5fb233', '#c0ec74'])
const CONFETTI = ['#ff5a5f', '#ffc93c', '#3aa6f0', '#58c98b', '#b28dff', '#ffffff']

export function Particles() {
  const balls = useMemo(() => new Pool(), [])
  const stars = useMemo(() => new Pool(), [])
  const ballMesh = useRef<THREE.InstancedMesh>(null)
  const starMesh = useRef<THREE.InstancedMesh>(null)
  const rings = useRef<THREE.Group>(null)
  const ringState = useRef([0, 1, 2].map(() => ({ t: 9, dur: 0.6, r: 5, x: 0, z: 0 })))
  const ringIdx = useRef(0)
  const starGeo = useMemo(() => starGeometry(1), [])
  const o = useMemo(() => new THREE.Object3D(), [])

  useEffect(() => {
    const ring = (x: number, z: number, r: number, dur: number, color: string) => {
      const i = ringIdx.current++ % 3
      ringState.current[i] = { t: 0, dur, r, x, z }
      ;((rings.current!.children[i] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(color)
    }
    const offs = [
      bus.on('reset', () => { balls.items = []; stars.items = [] }),
      bus.on('snowland', ({ on }) => {
        ring(0, 0, 14, 1.1, on ? '#ffffff' : '#c0ec74')
        balls.burst(0, 0, { n: 60, colors: on ? POWDER : leaf(), speed: 9, up: 12, size: 0.2, life: 1.5, g: 9, drag: 1.2, y: 1.2 })
      }),
      bus.on('cheat', ({ id, x, z }) => {
        const { color } = codeOf(id)!
        stars.burst(x, z, { n: 26, colors: [color, '#ffffff'], speed: 6, up: 9, size: 0.2, life: 1.1, g: 8, y: 0.8 })
        balls.burst(x, z, { n: 22, colors: [color], speed: 4, up: 6, size: 0.14, life: 0.9, g: 6, drag: 1.5, y: 0.8 })
        ring(x, z, 5, 0.6, color)
        ring(x, z, 3, 0.45, '#ffffff')
      }),
      bus.on('poof', ({ x, z }) => {
        balls.burst(x, z, { n: 22, colors: ['#b07cff', '#e4d4ff', '#ffffff'], speed: 4, up: 4, size: 0.3, life: 0.7, g: -1, drag: 2.5, y: 0.8 })
        ring(x, z, 2, 0.4, '#b07cff')
      }),
      bus.on('burn', ({ x, z }) => balls.burst(x, z, { n: 30, colors: ['#ff5a1c', '#ffc93c', '#5a4a4a'], speed: 3, up: 8, size: 0.24, life: 0.9, g: 4, drag: 1, y: 0.2 })),
      bus.on('traitor', ({ x, z }) => stars.burst(x, z, { n: 16, colors: ['#ff2038', '#ff8a2a'], speed: 5, up: 6, size: 0.2, life: 0.7, g: 10, y: 0.6 })),
      bus.on('smash', ({ x, z }) => {
        balls.burst(x, z, { n: 40, colors: ['#c9a06a', '#7cc242', '#ffffff'], speed: 8, up: 7, size: 0.24, life: 0.9, g: 14, y: 0.2 })
        ring(x, z, 5, 0.5, '#ff5a3c')
      }),
      bus.on('fakeWin', () => balls.burst(drawn.bunny.x, drawn.bunny.z, { n: 60, colors: CONFETTI, speed: 6, up: 14, size: 0.16, life: 3, g: 7, drag: 1, y: 1 })),
      bus.on('boss', ({ won }) => { if (won) for (let i = 0; i < 3; i++) balls.burst(drawn.bunny.x, drawn.bunny.z, { n: 30, colors: CONFETTI, speed: 6 + i, up: 13, size: 0.16, life: 2.4, g: 8, drag: 1, y: 1 }) }),
      bus.on('egg', () => {
        const { x, z } = drawn.bunny
        balls.burst(x, z, { n: 50, colors: CONFETTI, speed: 5, up: 12, size: 0.15, life: 2, g: 9, drag: 1, y: 1 })
        stars.burst(x, z, { n: 16, colors: ['#ffe45c', '#ff9fd6'], speed: 4, up: 10, size: 0.2, life: 1.4, g: 8, y: 1 })
      }),
      bus.on('levelUp', () => stars.burst(drawn.bunny.x, drawn.bunny.z, { n: 40, colors: ['#ffe45c', '#ffffff', '#5cb84a'], speed: 7, up: 12, size: 0.22, life: 1.6, g: 8, y: 1 })),
      bus.on('star', ({ x, z }) => {
        for (let i = 0; i < 8; i++) stars.items.push({ x: x + 3.5 - i * 0.12, y: 11 + i * 0.5, z: z + i * 0.1, vx: -9, vy: -30, vz: 0, life: 0, max: 0.42, size: 0.42 - i * 0.04, g: 0, drag: 0, grow: 0, spin: i, color: new THREE.Color(i ? '#c9b8ff' : '#ffffff') })
        ring(x, z, 2.5, 0.5, '#c9b8ff')
      }),
      bus.on('collect', ({ x, z, gold }) => {
        balls.burst(x, z, { n: 14, colors: gold ? ['#ffd23f', '#fff0a0'] : ['#ff8a2a', '#ffb061', '#5cb84a'], speed: 3.4, up: 6, size: 0.12, life: 0.7 })
        stars.burst(x, z, { n: gold ? 12 : 6, colors: ['#ffe45c', '#ffffff'], speed: 2.6, up: 5, size: 0.13, life: 0.8, g: 5 })
        ring(x, z, 1.5, 0.4, gold ? '#ffe45c' : '#ffd9a0')
      }),
      bus.on('sprout', ({ x, z }) => balls.burst(x, z, { n: 8, colors: ['#7a4a2c', '#a5683d', ...leaf()], speed: 1.8, up: 4.5, size: 0.09, life: 0.5, y: 0.05 })),
      bus.on('step', ({ x, z, scale }) => balls.burst(x, z, { n: scale > 1.2 ? 4 : 2, colors: dust(), speed: 0.8 * scale, up: 1.2, size: 0.12 * scale, life: 0.4, g: 1, drag: 4, y: 0.08, grow: 0.6 })),
      bus.on('hop', ({ x, z }) => balls.burst(x, z, { n: 10, colors: dust(), speed: 2.4, up: 1.4, size: 0.15, life: 0.45, g: 1, drag: 4, y: 0.08, grow: 0.6 })),
      bus.on('dash', ({ x, z, dx, dz }) => {
        balls.burst(x, z, { n: 18, colors: [...dust(), '#ffffff'], speed: 1.6, up: 2, size: 0.2, life: 0.5, g: 1, drag: 3, dx: -dx * 4, dz: -dz * 4, y: 0.2, grow: 0.6 })
      }),
      bus.on('kick', ({ x, z }) => ring(x, z, 3, 0.35, '#ffffff')),
      bus.on('slamUp', ({ x, z }) => balls.burst(x, z, { n: 14, colors: dust(), speed: 3, up: 2, size: 0.25, life: 0.5, g: 1, drag: 3, y: 0.1, grow: 0.6 })),
      bus.on('slam', ({ x, z, radius }) => {
        balls.burst(x, z, { n: 46, colors: [...dust(), '#ffffff'], speed: 17, up: 3.4, size: 0.2, life: 0.6, g: 5, drag: 4.2, spread: 1.2, y: 0.1, grow: 0.7 })
        balls.burst(x, z, { n: 34, colors: ['#7a4a2c', '#a5683d', ...leaf()], speed: 7, up: 11, size: 0.18, life: 1.1, g: 20, spread: 1.4, y: 0.1 })
        ring(x, z, radius, 0.5, '#fff3b0')
        ring(x, z, radius * 0.65, 0.4, '#ffffff')
      }),
      bus.on('hitWolf', ({ x, z, power }) => {
        stars.burst(x, z, { n: 10 + Math.round(power * 12), colors: ['#ffe45c', '#ffffff', '#ffb03a'], speed: 6, up: 7, size: 0.2, life: 0.8, g: 12, y: 1 })
        balls.burst(x, z, { n: 10, colors: ['#6b7c9e', '#dbe3ef'], speed: 3.5, up: 5, size: 0.13, life: 0.9, g: 6, y: 1, drag: 2 })
      }),
      bus.on('bonk', ({ x, z }) => {
        stars.burst(x, z, { n: 10, colors: ['#ffe45c', '#ffffff'], speed: 4, up: 6, size: 0.18, life: 0.8, y: 1 })
        balls.burst(x, z, { n: 14, colors: leaf(), speed: 2.5, up: 5, size: 0.14, life: 1.1, g: 4, drag: 2, y: 1.6, spread: 1 })
      }),
      bus.on('down', ({ x, z }) => {
        stars.burst(x, z, { n: 30, colors: ['#ffe45c', '#ffffff', '#ff8a2a'], speed: 8, up: 11, size: 0.24, life: 1.2, g: 12, y: 1 })
        ring(x, z, 6, 0.6, '#ffffff')
      }),
      bus.on('waveClear', () => {
        const { x, z } = drawn.bunny
        balls.burst(x, z, { n: 70, colors: CONFETTI, speed: 7, up: 14, size: 0.16, life: 2.6, g: 8, drag: 1, y: 1 })
        ring(0, 0, 18, 1.6, '#c0ec74')
      }),
      bus.on('gift', ({ x, z }) => { stars.burst(x, z, { n: 14, colors: ['#ff9fd6', '#ffe45c', '#ffffff'], speed: 3, up: 8, size: 0.17, life: 0.9, g: 8, y: 0.4 }); ring(x, z, 2.4, 0.5, '#ffe45c') }),
      bus.on('power', ({ id, x, z }) => {
        const { color } = powerOf(id)
        stars.burst(x, z, { n: 24, colors: [color, '#ffffff'], speed: 6, up: 9, size: 0.2, life: 1, g: 9, y: 0.8 })
        ring(x, z, id === 'frost' ? 16 : 5, id === 'frost' ? 0.9 : 0.6, color)
      }),
      bus.on('shieldPop', ({ x, z }) => { stars.burst(x, z, { n: 22, colors: ['#4fc3ff', '#ffffff'], speed: 7, up: 6, size: 0.18, life: 0.7, y: 0.8 }); ring(x, z, 3.5, 0.4, '#4fc3ff') }),
      bus.on('hurt', ({ x, z }) => balls.burst(x, z, { n: 14, colors: ['#ffffff', '#ffe9d6', '#ff8c9b'], speed: 3.5, up: 5, size: 0.13, life: 0.8, g: 7, drag: 2 })),
      bus.on('stage', ({ x, z, stage }) => {
        stars.burst(x, z, { n: 26, colors: ['#ffe45c', '#ffffff', '#ff9fae', '#8fd3ff'], speed: 5 + stage, up: 9, size: 0.2, life: 1.2, g: 8, y: 0.6 })
        ring(x, z, 4 + stage, 0.7, '#fff3b0')
      }),
      bus.on('land', ({ x, z }) => balls.burst(x, z, { n: 12, colors: dust(), speed: 3, up: 1.3, size: 0.16, life: 0.45, g: 1, drag: 4, ring: true, y: 0.08, grow: 0.6 })),
      bus.on('finisher', ({ x, z }) => {
        stars.burst(x, z, { n: 40, colors: ['#ffe45c', '#ffffff', '#ff8a2a'], speed: 10, up: 13, size: 0.26, life: 1.4, g: 12, y: 1 })
        ring(x, z, 9, 0.8, '#ffffff')
      }),
    ]
    return () => offs.forEach((f) => f())
  }, [balls, stars])

  const rain = useRef(0)
  const trail = useRef(0)
  useFrame((_, delta) => {
    if (game().phase === 'paused') return
    const dt = Math.min(delta, 0.05)
    if (game().phase === 'victory') {
      rain.current += dt
      if (rain.current > 1.8) {
        const c = Math.random() * 6.28
        const r = Math.random() * 5
        for (let i = 0; i < 2; i++) balls.burst(drawn.wolf.x + Math.cos(c + i) * r, drawn.wolf.z + Math.sin(c + i) * r, { n: 1, colors: game().snowland ? POWDER : CONFETTI, speed: 0.6, up: -1, size: 0.15, life: 3.2, g: 1.6, drag: 1.2, y: 8 })
      }
    } else rain.current = 0
    // Trails: a rainbow behind the bunny, sparks behind very fast legs.
    trail.current += dt
    const { fx, phase } = game()
    if (trail.current > 0.035 && phase === 'playing' && Math.hypot(G.bunny.vx, G.bunny.vz) > 1.5) {
      trail.current = 0
      const b = drawn.bunny
      const y = G.bunny.y + G.bunny.scale * 0.5
      if (fx.includes('RAINBOW')) balls.burst(b.x, b.z, { n: 2, colors: [`hsl(${Math.round(G.time * 260) % 360}, 95%, 62%)`], speed: 0.3, up: 0.3, size: 0.2 * G.bunny.scale + 0.06, life: 1.1, g: 0, drag: 2, y })
      if (fx.includes('ULTRASPEED')) stars.burst(b.x, b.z, { n: 1, colors: ['#ffe45c', '#ffffff'], speed: 0.8, up: 1, size: 0.16, life: 0.4, g: 1, y })
    }

    const run = (pool: Pool, mesh: THREE.InstancedMesh, base: number) => {
      pool.items = pool.items.filter((p) => (p.life += dt) < p.max)
      pool.items.forEach((p, i) => {
        const d = Math.exp(-p.drag * dt)
        p.vx *= d
        p.vz *= d
        p.vy -= p.g * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        if (p.y < 0.06 && Math.hypot(p.x, p.z) < G.edge + 2) { p.y = 0.06; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7 }
        const k = p.life / p.max
        const s = p.size * base * (1 + p.grow * Math.min(1, k * 3)) * (k < 0.65 ? 1 : (1 - k) / 0.35)
        o.position.set(p.x, p.y, p.z)
        o.rotation.set(p.spin + p.life * 5, p.spin * 2 + p.life * 6, 0)
        o.scale.setScalar(Math.max(0.0001, s))
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
        mesh.setColorAt(i, p.color)
      })
      mesh.count = pool.items.length
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    run(balls, ballMesh.current!, 1)
    run(stars, starMesh.current!, 1)

    ringState.current.forEach((r, i) => {
      const m = rings.current!.children[i] as THREE.Mesh
      r.t += dt
      const k = r.t / r.dur
      m.visible = k < 1
      if (!m.visible) return
      const e = 1 - Math.pow(1 - k, 3)
      m.position.set(r.x, 0.1, r.z)
      m.scale.set(r.r * e, 1, r.r * e)
      ;(m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.85
    })
  })

  const ringGeo = useMemo(() => new THREE.RingGeometry(0.8, 1, 56).rotateX(-Math.PI / 2), [])
  return (
    <>
      <instancedMesh ref={ballMesh} args={[undefined, undefined, MAX]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={starMesh} args={[starGeo, undefined, MAX]} frustumCulled={false}>
        <meshStandardMaterial roughness={0.5} emissive="#ffcf4a" emissiveIntensity={0.35} />
      </instancedMesh>
      <group ref={rings}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} geometry={ringGeo} visible={false} renderOrder={3}>
            <meshBasicMaterial transparent depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </>
  )
}
