import * as THREE from 'three'
import type { CodeId } from '../game/codes'
import { game } from '../game/store'
import { GeoBuilder, cap, cyl, sph, torus } from '../lib/geo'
import { characterMaterial } from '../lib/materials'
import { damp } from '../lib/math'
import type { BunnyRig } from '../models/bunny'
import type { WolfRig } from '../models/wolf'
import { G } from '../sim/state'

const tint = new THREE.Color()

/** Everything cheat codes change about how the two characters look. */
export function costumes(bunny: BunnyRig, wolf: WolfRig) {
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffcf4a', emissiveIntensity: 0.6, roughness: 0.4 })
  const cloth = characterMaterial().mat
  const add = (parent: THREE.Object3D, b: GeoBuilder, mat: THREE.Material) => {
    const m = new THREE.Mesh(b.build(), mat)
    m.castShadow = true
    m.visible = false
    parent.add(m)
    return m
  }
  const halo = add(bunny.head, new GeoBuilder().add(torus(0.3, 0.045, Math.PI * 2, 28), '#ffe88a', { p: [0, 1.62, -0.05], r: [Math.PI / 2, 0, 0] }), gold)
  const wings = [1, -1].map((s) => {
    const b = new GeoBuilder()
    for (let i = 0; i < 4; i++) b.add(sph(0.2, 12, 8), '#e6f2ff', { p: [s * (0.24 + i * 0.13), 0.12 - i * 0.1, 0], s: [1.25 - i * 0.16, 0.95 - i * 0.12, 0.3], r: [0, 0, s * 0.4], top: '#ffffff' })
    const m = add(bunny.body, b, cloth)
    m.position.set(s * 0.08, 0.72, -0.36)
    return m
  })
  const D = '#2b2540'
  const hat = add(wolf.head, new GeoBuilder()
    .add(cyl(0.5, 0.5, 0.06, 26), D, { p: [0, 0.62, 0] }).add(cyl(0.31, 0.33, 0.55, 24), D, { p: [0, 0.9, 0], top: '#463d66' })
    .add(cyl(0.34, 0.345, 0.12, 24), '#e8453c', { p: [0, 0.72, 0] })
    .add(cap(0.07, 0.24, 10), D, { p: [0.17, -0.02, 0.86], r: [0, 0, 1.15] }).add(cap(0.07, 0.24, 10), D, { p: [-0.17, -0.02, 0.86], r: [0, 0, -1.15] })
    .add(torus(0.14, 0.025, Math.PI * 2, 20), '#ffc93c', { p: [0.17, 0.24, 0.5] }), cloth)

  const skins = new Set<THREE.Material>()
  bunny.root.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.Material) skins.add(o.material) })
  const s = { headB: 1, headW: 1, alpha: 1 }

  return (dt: number) => {
    const { fx } = game()
    const on = (id: CodeId) => fx.includes(id)
    const t = performance.now() / 1000

    s.headB = damp(s.headB, on('GIANTMODE') ? 1.85 : 1, 8, dt)
    s.headW = damp(s.headW, on('GIANTMODE') ? 1.8 : 1, 8, dt)
    bunny.head.scale.setScalar(s.headB)
    wolf.head.scale.setScalar(s.headW)

    halo.visible = on('HEAVENMODE')
    halo.position.y = Math.sin(t * 3) * 0.04
    wings.forEach((w, i) => {
      w.visible = on('HEAVENMODE')
      w.rotation.y = (i ? -1 : 1) * (0.35 + Math.sin(t * 13) * 0.55)
    })
    hat.visible = on('SECRETWOLF')

    s.alpha = damp(s.alpha, G.vanish > 0 ? 0.06 : on('SHADOWBUNNY') ? 0.32 : 1, 7, dt)
    const see = s.alpha < 0.99
    for (const m of skins) {
      if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true }
      m.opacity = see ? s.alpha : 1
    }

    const glow = (u: BunnyRig['uniforms'], k: number) => { u.uFlashColor.value.copy(tint); u.uFlash.value = k }
    const b = G.bunny
    if (b.hurtT > 0.3 && b.growT > 0.7) {
      const pulse = 0.5 + Math.sin(t * 7) * 0.5
      if (on('GODMODE')) { tint.set('#ffd23f'); glow(bunny.uniforms, 0.25 + pulse * 0.3) }
      else if (on('BUNNYPOWER')) { tint.set('#ff3b2f'); glow(bunny.uniforms, 0.15 + pulse * 0.3) }
      else if (on('RAINBOW')) { tint.setHSL((t * 0.35) % 1, 0.95, 0.6); glow(bunny.uniforms, 0.45) }
      else if (on('COSMICBUNNY')) { tint.set('#a08cff'); glow(bunny.uniforms, 0.2 + pulse * 0.2) }
      else if (on('SHADOWBUNNY')) { tint.set('#4b3f73'); glow(bunny.uniforms, 0.6) }
    }
    if (on('FROZENWORLD')) { tint.set('#a9e4ff'); glow(wolf.uniforms, 0.55) }
  }
}
