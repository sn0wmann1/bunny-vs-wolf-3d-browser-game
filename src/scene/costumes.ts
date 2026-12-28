import * as THREE from 'three'
import type { CodeId } from '../game/codes'
import type { HatId } from '../game/hats'
import { profile } from '../game/profile'
import { game } from '../game/store'
import { GeoBuilder, cap, cone, cyl, rbox, sph, torus } from '../lib/geo'
import { characterMaterial } from '../lib/materials'
import { damp } from '../lib/math'
import type { BunnyRig } from '../models/bunny'
import type { WolfRig } from '../models/wolf'
import { G } from '../sim/state'
import { frozen } from '../sim/wolf'
import { tailor } from './skins'

const tint = new THREE.Color()

/** Everything cheat codes change about how the two characters look. */
export function costumes(bunny: BunnyRig, wolves: WolfRig[]) {
  const cloth = characterMaterial().mat
  const wear = tailor(bunny, wolves, cloth)
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffcf4a', emissiveIntensity: 0.6, roughness: 0.4 })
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
  const disguises = wolves.map((wolf) => add(wolf.head, new GeoBuilder()
    .add(cyl(0.5, 0.5, 0.06, 26), D, { p: [0, 0.62, 0] }).add(cyl(0.31, 0.33, 0.55, 24), D, { p: [0, 0.9, 0], top: '#463d66' })
    .add(cyl(0.34, 0.345, 0.12, 24), '#e8453c', { p: [0, 0.72, 0] })
    .add(cap(0.07, 0.24, 10), D, { p: [0.17, -0.02, 0.86], r: [0, 0, 1.15] }).add(cap(0.07, 0.24, 10), D, { p: [-0.17, -0.02, 0.86], r: [0, 0, -1.15] })
    .add(torus(0.14, 0.025, Math.PI * 2, 20), '#ffc93c', { p: [0.17, 0.24, 0.5] }), cloth))

  const H = (b: GeoBuilder) => add(bunny.head, b, cloth)
  const hats: Record<HatId, THREE.Mesh> = {
    cone: H(new GeoBuilder().add(rbox(0.82, 0.07, 0.82, 0.03), '#ff6a1c', { p: [0, 0.48, 0] }).add(cone(0.33, 0.95, 20), '#ff7a1c', { p: [0, 0.98, 0], top: '#ff9a4a' })
      .add(cyl(0.19, 0.25, 0.17, 20), '#ffffff', { p: [0, 0.92, 0] }).add(cyl(0.09, 0.13, 0.12, 20), '#ffffff', { p: [0, 1.2, 0] })),
    shades: H(new GeoBuilder().add(rbox(0.36, 0.26, 0.08, 0.04), '#ff3d8b', { p: [0.21, 0.1, 0.5], r: [0, 0.3, 0] }).add(rbox(0.36, 0.26, 0.08, 0.04), '#3ad0ff', { p: [-0.21, 0.1, 0.5], r: [0, -0.3, 0] })
      .add(cyl(0.03, 0.03, 0.2, 8), '#ffe45c', { p: [0, 0.14, 0.54], r: [0, 0, Math.PI / 2] })),
    jester: H((() => {
      const b = new GeoBuilder().add(torus(0.42, 0.09, Math.PI * 2, 24), '#ffc93c', { p: [0, 0.42, 0], r: [Math.PI / 2, 0, 0] })
      ;[['#b0246a', -1], ['#3b7de0', 0], ['#4fae3a', 1]].forEach(([c, s]) => {
        const k = s as number
        b.add(cone(0.24, 0.75, 14), c as string, { p: [k * 0.34, 0.72 - Math.abs(k) * 0.08, k ? 0 : -0.12], r: [0, 0, -k * 0.85] }).add(sph(0.1, 12, 8), '#ffd23f', { p: [k * 0.66, 0.98 - Math.abs(k) * 0.04 + (k ? 0 : 0.14), k ? 0 : -0.12] })
      })
      return b
    })()),
    propeller: H(new GeoBuilder().add(sph(0.46, 22, 12), '#f0394a', { p: [0, 0.36, 0], s: [1, 0.62, 1], top: '#ff7a7a' }).add(cyl(0.02, 0.02, 0.2, 8), '#4a2c1a', { p: [0, 0.72, 0] }).add(cap(0.05, 0.5, 8), '#ffd23f', { p: [0, 0.82, 0], r: [0, 0, Math.PI / 2] }).add(cap(0.05, 0.5, 8), '#3b7de0', { p: [0, 0.82, 0], r: [Math.PI / 2, 0, 0] })),
    horns: H((() => {
      const b = new GeoBuilder()
      for (const s of [1, -1]) b.add(cone(0.12, 0.5, 14), '#c4242f', { p: [s * 0.4, 0.5, 0.08], r: [0, 0, -s * 0.55], top: '#ff8a5a' })
      return b
    })()),
    cursor: H((() => {
      const s = new THREE.Shape()
      ;[[0, 0], [0, 0.66], [0.15, 0.51], [0.26, 0.76], [0.37, 0.71], [0.27, 0.47], [0.47, 0.47]].forEach(([x, y], i) => { if (i) s.lineTo(x, y); else s.moveTo(x, y) })
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false })
      return new GeoBuilder().add(g.clone(), '#ffffff', { p: [-0.1, 0.52, 0.05] }).add(g, '#1d1726', { p: [-0.14, 0.47, 0.0], s: 1.14 })
    })()),
    plug: H(new GeoBuilder().add(cyl(0.2, 0.24, 0.3, 18), '#3b3550', { p: [0, 0.6, 0] }).add(cap(0.045, 0.2, 8), '#dfe6f0', { p: [0.09, 0.85, 0] }).add(cap(0.045, 0.2, 8), '#dfe6f0', { p: [-0.09, 0.85, 0] }).add(torus(0.3, 0.05, 4.6, 22), '#3b3550', { p: [0, 0.5, -0.28], r: [0.4, 0, 0] })),
  }

  for (const id in hats) hats[id as HatId].position.y = 0.22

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
    for (const w of wolves) w.head.scale.setScalar(s.headW)

    halo.visible = on('HEAVENMODE')
    halo.position.y = Math.sin(t * 3) * 0.04
    wings.forEach((w, i) => {
      w.visible = on('HEAVENMODE')
      w.rotation.y = (i ? -1 : 1) * (0.35 + Math.sin(t * 13) * 0.55)
    })
    for (const h of disguises) h.visible = on('SECRETWOLF')
    const worn = profile().hat
    for (const id in hats) hats[id as HatId].visible = id === worn
    // One thing on the head at a time.
    const hatted = !!worn && worn !== 'shades'
    if (hatted) bunny.band.visible = bunny.crown.visible = false
    if (wear(0, profile().skin, hatted)) bunny.band.visible = false
    wolves.forEach((_, i) => wear(i + 1, profile().wolfSkin, on('SECRETWOLF')))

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
    if (frozen()) { tint.set('#a9e4ff'); for (const w of wolves) glow(w.uniforms, 0.55) }
  }
}
