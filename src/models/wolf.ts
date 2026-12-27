import * as THREE from 'three'
import { GeoBuilder, cap, cone, sph } from '../lib/geo'
import { characterMaterial } from '../lib/materials'
import { group, part } from './bunny'

const COAT = '#7f93b8'
const COAT_DARK = '#566892'
const LIGHT = '#e6ecf5'
const INK = '#232a40'

/** Shaggy cartoon wolf on four legs, facing +z, paws at the origin. */
export function buildWolf() {
  const { mat, uniforms } = characterMaterial()
  const root = new THREE.Group()
  const body = group(root, 0, 0.86, 0)
  const add = (p: THREE.Object3D, f: (b: GeoBuilder) => void, shadow = true) => part(p, mat, f, shadow)

  const chest = group(body)
  add(chest, (b) => {
    b.add(sph(0.47, 24, 18), COAT, { p: [0, 0.04, 0.3], s: [0.95, 1, 1.05], top: COAT_DARK })
    b.add(sph(0.4, 20, 14), COAT, { p: [0, 0, -0.12], s: [0.92, 0.92, 1.25], top: COAT_DARK })
    b.add(sph(0.39, 20, 14), COAT, { p: [0, 0.02, -0.5], s: [0.98, 0.98, 1], top: COAT_DARK })
    b.add(sph(0.34, 16, 12), LIGHT, { p: [0, -0.13, 0.42], s: [0.9, 0.95, 0.95] })
    // Tufty ruff around the neck and a mane along the spine.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const low = Math.cos(a) < -0.2
      b.add(cone(0.14, 0.42, 7), low ? LIGHT : COAT, {
        p: [Math.sin(a) * 0.35, 0.2 + Math.cos(a) * 0.35, 0.48],
        r: [-2.3, 0, -a * 0.9], s: [1, 1, 0.7],
      })
    }
    for (let i = 0; i < 6; i++) {
      b.add(cone(0.11, 0.3, 6), COAT_DARK, { p: [0, 0.46 - i * 0.02, 0.24 - i * 0.17], r: [-0.9, 0, 0], s: [0.8, 1, 1] })
    }
  })

  const head = group(body, 0, 0.36, 0.68)
  add(head, (b) => {
    b.add(sph(0.42, 26, 18), COAT, { p: [0, 0.12, 0.06], s: [1.08, 0.95, 0.98], top: COAT_DARK })
    b.add(sph(0.26, 20, 14), LIGHT, { p: [0, -0.01, 0.44], s: [0.95, 0.68, 1.35], top: '#f4f7fb' })
    b.add(sph(0.2, 16, 12), COAT, { p: [0, 0.11, 0.4], s: [0.8, 0.6, 1.5] })
    b.add(sph(0.105, 16, 12), INK, { p: [0, 0.12, 0.78], s: [1.2, 0.9, 0.85] })
    b.add(sph(0.028, 8, 6), '#ffffff', { p: [0.03, 0.17, 0.85] })
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) {
        b.add(cone(0.12, 0.36, 7), i ? LIGHT : COAT, {
          p: [s * (0.4 - i * 0.03), 0.02 - i * 0.12, 0.02], r: [-0.5, 0, -s * (1.75 + i * 0.3)], s: [1, 1, 0.6],
        })
      }
      b.add(cone(0.042, 0.15, 8), '#ffffff', { p: [s * 0.13, -0.17, 0.64], r: [Math.PI, 0, 0] })
      b.add(cone(0.032, 0.09, 8), '#ffffff', { p: [s * 0.17, -0.15, 0.5], r: [Math.PI, 0, 0] })
    }
  })
  const ears = [1, -1].map((s) => {
    const g = group(head, s * 0.25, 0.42, -0.02)
    g.rotation.z = -s * 0.25
    add(g, (b) => b
      .add(cone(0.17, 0.46, 12), COAT, { p: [0, 0.18, 0], s: [1, 1, 0.55], top: INK })
      .add(cone(0.1, 0.3, 10), '#e79aa6', { p: [0, 0.13, 0.055], s: [1, 1, 0.4] }))
    return g
  })
  const jaw = group(head, 0, -0.1, 0.22)
  add(jaw, (b) => {
    b.add(sph(0.2, 18, 12), LIGHT, { p: [0, -0.05, 0.24], s: [0.95, 0.45, 1.45] })
    b.add(sph(0.16, 16, 10), '#8c2740', { p: [0, 0.005, 0.24], s: [0.95, 0.3, 1.4] })
    for (const s of [1, -1]) b.add(cone(0.03, 0.1, 8), '#ffffff', { p: [s * 0.11, 0.06, 0.46] })
  })
  const tongue = group(jaw, 0, 0.03, 0.34)
  add(tongue, (b) => b.add(sph(0.1, 14, 10), '#ff7d92', { p: [0, 0, 0.12], s: [0.85, 0.25, 1.7] }))

  const EYE_X = 0.19
  const eyes = group(head, 0, 0.23, 0.36)
  add(eyes, (b) => {
    for (const s of [1, -1]) b.add(sph(0.115, 18, 14), '#ffe45c', { p: [s * EYE_X, 0, 0], s: [0.95, 1.1, 0.6], r: [0, s * 0.3, 0], top: '#fff6bd' })
  }, false)
  const pupils = group(eyes)
  add(pupils, (b) => {
    for (const s of [1, -1]) {
      b.add(sph(0.05, 14, 10), INK, { p: [s * EYE_X - s * 0.01, 0, 0.055], s: [0.85, 1.2, 0.5] })
      b.add(sph(0.016, 8, 6), '#ffffff', { p: [s * EYE_X + 0.012, 0.03, 0.082] })
    }
  }, false)
  const dizzy = group(head, 0, 0.23, 0.44)
  add(dizzy, (b) => {
    for (const s of [1, -1]) for (const a of [0.785, -0.785])
      b.add(cap(0.026, 0.17, 8), INK, { p: [s * EYE_X, 0, 0], r: [0, s * 0.25, a] })
  }, false)
  const brows = [1, -1].map((s) => {
    const g = group(head, s * EYE_X, 0.37, 0.42)
    add(g, (b) => b.add(cap(0.036, 0.17, 10), INK, { r: [0, 0, Math.PI / 2] }), false)
    return g
  })

  /** Front-left, front-right, back-left, back-right: shoulder and shin. */
  const legs = ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).map(([s, f]) => {
    const upper = group(body, s * 0.25, -0.12, f > 0 ? 0.36 : -0.5)
    add(upper, (b) => b.add(cap(f > 0 ? 0.125 : 0.15, 0.24, 12), COAT, { p: [0, -0.14, 0] }))
    const lower = group(upper, 0, -0.34, 0)
    add(lower, (b) => b
      .add(cap(0.09, 0.24, 12), LIGHT, { p: [0, -0.14, 0], top: COAT })
      .add(sph(0.14, 14, 10), LIGHT, { p: [0, -0.31, 0.06], s: [1, 0.62, 1.3], ao: 0.3 }))
    return { upper, lower }
  })

  const tail: THREE.Group[] = []
  let parent: THREE.Object3D = group(body, 0, 0.14, -0.84)
  ;[0.13, 0.19, 0.17].forEach((r, i) => {
    const seg = i === 0 ? (parent as THREE.Group) : group(parent, 0, 0, -0.27)
    add(seg, (b) => {
      b.add(sph(r, 14, 10), i === 2 ? LIGHT : COAT, { p: [0, 0, -0.14], s: [1, 1, 1.35] })
      if (i === 2) b.add(cone(0.13, 0.34, 8), LIGHT, { p: [0, 0, -0.38], r: [-Math.PI / 2, 0, 0] })
    })
    tail.push(seg)
    parent = seg
  })

  // Stars that orbit when dizzy, and an alert mark before a lunge.
  const stars = group(root, 0, 2.05, 0.5)
  const starMat = new THREE.MeshStandardMaterial({ color: '#ffd93b', emissive: '#ffb300', emissiveIntensity: 0.6, roughness: 0.4 })
  const starGeo = starGeometry(0.16)
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(starGeo, starMat)
    m.position.set(Math.sin((i / 4) * Math.PI * 2) * 0.55, 0, Math.cos((i / 4) * Math.PI * 2) * 0.55)
    stars.add(m)
  }
  const alert = group(root, 0, 2.5, 0.5)
  const alertMat = new THREE.MeshBasicMaterial({ color: '#ff2f2f' })
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.075, 0.55, 14), alertMat)
  bar.position.y = 0.35
  const dot = new THREE.Mesh(sph(0.1), alertMat)
  dot.position.y = -0.1
  alert.add(bar, dot)

  return { root, body, chest, head, jaw, tongue, ears, eyes, pupils, dizzy, brows, legs, tail, stars, alert, uniforms }
}
export type WolfRig = ReturnType<typeof buildWolf>

export function starGeometry(r: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    const k = i % 2 ? r * 0.48 : r
    if (i) s.lineTo(Math.sin(a) * k, Math.cos(a) * k)
    else s.moveTo(Math.sin(a) * k, Math.cos(a) * k)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.35, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.12, bevelSegments: 2 })
  g.center()
  return g
}
