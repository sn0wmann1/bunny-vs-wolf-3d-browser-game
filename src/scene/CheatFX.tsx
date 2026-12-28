import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { game } from '../game/store'
import { damp, rng } from '../lib/math'
import { night, wind } from '../lib/materials'
import { G } from '../sim/state'
import { frozen } from '../sim/wolf'
import { drawn } from './Characters'

/** World-sized cheat effects: the ice block, and night with its stars. */
export function CheatFX() {
  const ice = useRef<THREE.Group>(null)
  const stars = useRef<THREE.Points>(null)
  const sky = useMemo(() => {
    const rand = rng(2001)
    const pos: number[] = []
    // A shell of stars all around the table, so any camera angle sees some.
    for (let i = 0; i < 520; i++) {
      const a = rand() * Math.PI * 2
      const r = 15 + rand() * 32
      pos.push(Math.cos(a) * r, -5 + rand() * 24, Math.sin(a) * r)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  }, [])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const { fx } = game()
    G.vanish = Math.max(0, G.vanish - dt)
    night.left = Math.max(0, night.left - dt)
    night.k = damp(night.k, fx.includes('COSMICBUNNY') || night.left > 0 ? 1 : 0, 2.6, dt)
    if (night.k < 0.002) night.k = 0
    stars.current!.visible = night.k > 0
    ;(stars.current!.material as THREE.PointsMaterial).opacity = night.k * (0.8 + Math.sin(wind.uTime.value * 3) * 0.15)
    stars.current!.rotation.y += dt * 0.02

    G.wolves.forEach((w, i) => {
      const m = ice.current!.children[i]
      const k = damp(m.scale.x, w.on && w.state !== 'defeated' && frozen() ? 1 : 0, 12, dt)
      m.visible = k > 0.02
      m.scale.setScalar(Math.max(0.001, k))
      m.position.set(drawn.wolves[i].x, 1.05 * k + w.y, drawn.wolves[i].z)
      m.rotation.y = w.yaw
    })
  })
  return (
    <>
      <group ref={ice}>
        {G.wolves.map((_, i) => (
          <mesh key={i} visible={false} scale={0} renderOrder={3}>
            <boxGeometry args={[1.9, 2.1, 2.9]} />
            <meshStandardMaterial color="#a9e4ff" transparent opacity={0.42} roughness={0.08} emissive="#5fbdf0" emissiveIntensity={0.25} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <points ref={stars} geometry={sky} visible={false} frustumCulled={false}>
        <pointsMaterial color="#fff6d0" size={0.24} transparent opacity={0} depthWrite={false} toneMapped={false} fog={false} />
      </points>
    </>
  )
}
