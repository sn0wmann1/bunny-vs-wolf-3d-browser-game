import * as THREE from 'three'
import { GeoBuilder, cap, cone, cyl, rbox, sph, torus } from '../lib/geo'
import { characterMaterial } from '../lib/materials'

const FUR = '#fffaf1'
const SHADE = '#fbe6d0'
const PINK = '#ff9fae'
const DARK = '#2b1d1a'

export function group(parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function part(parent: THREE.Object3D, mat: THREE.Material, build: (b: GeoBuilder) => void, shadow = true) {
  const b = new GeoBuilder()
  build(b)
  const mesh = new THREE.Mesh(b.build(), mat)
  mesh.castShadow = shadow
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

/** Chibi bunny, about 1.5 units tall plus ears, feet at the origin, facing +z. */
export function buildBunny() {
  const { mat, uniforms } = characterMaterial()
  const root = new THREE.Group()
  /** Leans, squashes and spins without moving the feet's origin. */
  const body = group(root)
  const add = (p: THREE.Object3D, f: (b: GeoBuilder) => void, shadow = true) => part(p, mat, f, shadow)

  const torso = group(body, 0, 0.5, 0)
  add(torso, (b) => b
    .add(sph(0.42, 24, 18), SHADE, { s: [1, 1.08, 0.95], top: FUR, ao: 0.15 })
    .add(sph(0.33), '#fffaf2', { p: [0, 0, 0.13], s: [0.95, 1.05, 0.95] }))
  const tail = group(torso, 0, -0.08, -0.4)
  add(tail, (b) => b
    .add(sph(0.16, 14, 10), '#ffffff', { ao: 0.2 })
    .add(sph(0.1, 10, 8), '#ffffff', { p: [0.09, 0.06, -0.05] })
    .add(sph(0.1, 10, 8), '#ffffff', { p: [-0.08, 0.05, -0.06] })
    .add(sph(0.09, 10, 8), '#ffffff', { p: [0, -0.06, -0.09] }))

  const head = group(body, 0, 0.92, 0.04)
  add(head, (b) => b
    .add(sph(0.47, 28, 20), SHADE, { p: [0, 0.3, 0], s: [1.1, 0.94, 1], top: FUR })
    .add(sph(0.17, 16, 12), '#ffffff', { p: [0.13, 0.17, 0.4], s: [1, 0.85, 0.8] })
    .add(sph(0.17, 16, 12), '#ffffff', { p: [-0.13, 0.17, 0.4], s: [1, 0.85, 0.8] })
    .add(sph(0.13, 14, 10), PINK, { p: [0.37, 0.2, 0.27], s: [0.8, 0.6, 0.5], r: [0, 0.9, 0] })
    .add(sph(0.13, 14, 10), PINK, { p: [-0.37, 0.2, 0.27], s: [0.8, 0.6, 0.5], r: [0, -0.9, 0] })
    .add(sph(0.07, 14, 10), '#ff7f94', { p: [0, 0.26, 0.52], s: [1.25, 0.85, 0.8] })
    .add(rbox(0.075, 0.1, 0.04, 0.015), '#ffffff', { p: [0.042, 0.05, 0.47] })
    .add(rbox(0.075, 0.1, 0.04, 0.015), '#ffffff', { p: [-0.042, 0.05, 0.47] })
    .add(cone(0.09, 0.2, 8), FUR, { p: [0.03, 0.76, 0.1], r: [0.4, 0, -0.3] })
    .add(cone(0.08, 0.18, 8), FUR, { p: [-0.05, 0.75, 0.12], r: [0.5, 0, 0.4] }))

  const mouth = group(head, 0, 0.08, 0.43)
  add(mouth, (b) => b
    .add(sph(0.12, 16, 12), '#7b2036', { s: [1, 0.9, 0.5] })
    .add(sph(0.08, 12, 8), '#ff7f94', { p: [0, -0.05, 0.03], s: [1, 0.5, 0.5] }), false)

  const EYE_X = 0.205
  const eyes = group(head, 0, 0.36, 0.4)
  for (const s of [1, -1]) {
    add(eyes, (b) => b
      .add(sph(0.105, 18, 14), DARK, { p: [s * EYE_X, 0, 0], s: [0.85, 1.2, 0.55], r: [0, s * 0.35, 0] })
      .add(sph(0.036, 10, 8), '#ffffff', { p: [s * EYE_X + 0.03, 0.05, 0.055] })
      .add(sph(0.018, 8, 6), '#ffffff', { p: [s * EYE_X - 0.025, -0.05, 0.058] }), false)
  }
  const happy = group(head, 0, 0.35, 0.44)
  add(happy, (b) => {
    for (const s of [1, -1]) b.add(torus(0.085, 0.024, Math.PI, 14), DARK, { p: [s * EYE_X, -0.03, 0], r: [-0.1, s * 0.35, 0] })
  }, false)
  const dizzy = group(head, 0, 0.36, 0.45)
  add(dizzy, (b) => {
    for (const s of [1, -1]) for (const a of [0.785, -0.785])
      b.add(cap(0.022, 0.15, 8), DARK, { p: [s * EYE_X, 0, 0], r: [0, s * 0.3, a] })
  }, false)
  const brows = [1, -1].map((s) => {
    const g = group(head, s * EYE_X, 0.53, 0.42)
    add(g, (b) => b.add(cap(0.024, 0.11, 8), '#a7765a', { r: [0, 0, Math.PI / 2] }), false)
    return g
  })

  const ears = [1, -1].map((s) => {
    const lower = group(head, s * 0.17, 0.66, -0.04)
    lower.rotation.z = -s * 0.16
    add(lower, (b) => b
      .add(cap(0.115, 0.3, 14), FUR, { p: [0, 0.18, 0], s: [1, 1, 0.55] })
      .add(cap(0.066, 0.26, 10), PINK, { p: [0, 0.19, 0.036], s: [1, 1, 0.5] }))
    const upper = group(lower, 0, 0.36, 0)
    add(upper, (b) => b
      .add(cap(0.112, 0.24, 14), FUR, { p: [0, 0.13, 0], s: [1, 1, 0.55], top: SHADE })
      .add(cap(0.062, 0.18, 10), PINK, { p: [0, 0.11, 0.036], s: [1, 1, 0.5] }))
    return { lower, upper }
  })

  const arms = [1, -1].map((s) => {
    const g = group(body, s * 0.35, 0.7, 0.06)
    add(g, (b) => b
      .add(cap(0.095, 0.16, 12), FUR, { p: [s * 0.03, -0.13, 0.02], r: [0, 0, s * 0.15] })
      .add(sph(0.115, 14, 10), '#ffffff', { p: [s * 0.05, -0.27, 0.04] }))
    return g
  })
  const feet = [1, -1].map((s) => {
    const g = group(root, s * 0.2, 0.09, 0.05)
    add(g, (b) => b
      .add(sph(0.15, 16, 12), FUR, { s: [0.95, 0.62, 1.6], p: [0, 0, 0.08], ao: 0.3 })
      .add(sph(0.06, 10, 8), PINK, { p: [0, -0.01, 0.28], s: [1.2, 0.7, 0.7] }))
    return g
  })

  // --- Gear earned at each growth stage ------------------------------------
  const scarf = group(body, 0, 0.84, 0.02)
  add(scarf, (b) => b
    .add(torus(0.29, 0.085, Math.PI * 2, 26), '#ff5a3c', { r: [Math.PI / 2, 0, 0], s: [1.05, 1, 1.1] })
    .add(sph(0.09, 12, 10), '#e8432a', { p: [0.2, -0.03, 0.27] }))
  const scarfTail = group(scarf, 0.22, -0.04, 0.29)
  add(scarfTail, (b) => b
    .add(rbox(0.14, 0.3, 0.05, 0.024), '#ff5a3c', { p: [0.02, -0.15, 0], r: [0, 0, 0.12] })
    .add(rbox(0.15, 0.06, 0.056, 0.02), '#ffe3a8', { p: [0.034, -0.25, 0], r: [0, 0, 0.12] }))

  const band = group(head, 0, 0.5, 0)
  add(band, (b) => b
    .add(torus(0.435, 0.05, Math.PI * 2, 32), '#2f7bff', { r: [Math.PI / 2 - 0.12, 0, 0], s: [1.08, 1, 1.5] })
    .add(sph(0.075, 12, 10), '#1f5fd6', { p: [0, 0.03, -0.46] })
    .add(rbox(0.09, 0.32, 0.03, 0.012), '#2f7bff', { p: [0.08, -0.1, -0.52], r: [0.35, 0, 0.35] })
    .add(rbox(0.09, 0.28, 0.03, 0.012), '#2f7bff', { p: [-0.07, -0.08, -0.52], r: [0.35, 0, -0.3] }))

  const crown = group(head, 0, 0.7, 0.12)
  crown.rotation.x = 0.12
  add(crown, (b) => {
    b.add(cyl(0.25, 0.22, 0.13, 20), '#ffc524', { p: [0, 0.03, 0], ao: 0.25 })
    b.add(torus(0.225, 0.032), '#ffdf6b', { p: [0, -0.03, 0], r: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      b.add(cone(0.075, 0.18, 8), '#ffc524', { p: [Math.sin(a) * 0.215, 0.16, Math.cos(a) * 0.215] })
      b.add(sph(0.038, 10, 8), i % 2 ? '#ff4d6d' : '#46c8ff', { p: [Math.sin(a) * 0.22, 0.27, Math.cos(a) * 0.22] })
    }
    b.add(sph(0.05, 10, 8), '#ff4d6d', { p: [0, 0.03, 0.245], s: [1, 1.2, 0.6] })
  })

  const capeGeo = new THREE.PlaneGeometry(0.85, 0.95, 6, 8)
  capeGeo.translate(0, -0.475, 0)
  const cape = new THREE.Mesh(capeGeo, new THREE.MeshStandardMaterial({ color: '#e0354b', roughness: 0.7, side: THREE.DoubleSide }))
  cape.position.set(0, 0.86, -0.27)
  cape.castShadow = true
  body.add(cape)
  const capeBase = Float32Array.from(capeGeo.attributes.position.array)

  return {
    root, body, torso, head, tail, eyes, happy, dizzy, brows, mouth, ears, arms, feet,
    scarf, scarfTail, band, crown, cape, capeBase, uniforms,
  }
}
export type BunnyRig = ReturnType<typeof buildBunny>
