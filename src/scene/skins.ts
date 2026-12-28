import * as THREE from 'three'
import { skinOf, type Skin } from '../game/skins'
import { GeoBuilder, cap, cone, cyl, rbox, sph, torus } from '../lib/geo'
import type { BunnyRig } from '../models/bunny'
import type { WolfRig } from '../models/wolf'

const c = new THREE.Color()
const mix = (a: THREE.Color, b: THREE.Color, t: number) => c.copy(a).lerp(b, Math.min(1, Math.max(0, t)))
const hash = (x: number, y: number, z: number) => { const h = Math.sin(Math.round(x * 40) * 12.9 + Math.round(y * 40) * 78.2 + Math.round(z * 40) * 37.7) * 43758.5; return h - Math.floor(h) }

type Paint = (r: number, g: number, b: number, limb: boolean) => THREE.Color | null
interface Coat { mesh: THREE.Mesh; base: Float32Array; limb: boolean; eye: boolean }

/** Collects the furry meshes, remembering their first colours. */
function coats(root: THREE.Object3D, skip: THREE.Object3D[], limbs: THREE.Object3D[], eyes: THREE.Object3D): Coat[] {
  const out: Coat[] = []
  const walk = (o: THREE.Object3D, limb: boolean, eye: boolean) => {
    if (skip.includes(o)) return
    if (o instanceof THREE.Mesh && o.geometry.getAttribute('color')) out.push({ mesh: o, base: Float32Array.from(o.geometry.getAttribute('color').array), limb, eye })
    for (const k of o.children) walk(k, limb || limbs.includes(k), eye || k === eyes)
  }
  walk(root, false, false)
  return out
}

function repaint(list: Coat[], skin: Skin, paint: Paint) {
  const fleck = skin.fleck && new THREE.Color(skin.fleck[0])
  const eyes = skin.eyes ? new THREE.Color(skin.eyes) : null
  for (const { mesh, base, limb, eye } of list) {
    const col = mesh.geometry.getAttribute('color') as THREE.BufferAttribute
    const pos = mesh.geometry.getAttribute('position')
    for (let i = 0; i < col.count; i++) {
      const [r, g, b] = [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]]
      let to: THREE.Color | null = null
      // Glints stay white; the rest of the eye takes the new colour.
      if (eye) to = eyes && Math.min(r, g, b) < 0.9 ? eyes : null
      else {
        to = paint(r, g, b, limb)
        if (to && fleck && hash(pos.getX(i), pos.getY(i), pos.getZ(i)) < skin.fleck![1]) to = fleck
      }
      if (to) col.setXYZ(i, to.r, to.g, to.b)
      else col.setXYZ(i, r, g, b)
    }
    col.needsUpdate = true
  }
}

const bunnyPaint = (s: Skin): Paint => {
  const [fur, light, accent, limbs] = [s.main, s.light, s.accent, s.limbs ?? s.main].map((x) => new THREE.Color(x))
  return (r, g, b, limb) => {
    if (g < r * 0.6) return c.copy(accent).multiplyScalar(0.55 + r * 0.45)
    if (r - b < 0.03) return c.copy(limb && s.limbs ? limbs : light).multiplyScalar(g)
    return c.copy(limb ? limbs : fur).multiplyScalar(Math.pow(Math.min(1, g / 0.955), 1.5))
  }
}
const wolfPaint = (s: Skin): Paint => {
  const [coat, light, dark, ink] = [s.main, s.light, s.accent, '#232a40'].map((x) => new THREE.Color(x))
  return (r, g, b) => {
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
    // Mouth, tongue, inner ears and teeth stay as they are.
    if (r > b * 1.12 || l > 0.96) return null
    if (l < 0.139) return mix(ink, dark, (l - 0.03) / 0.109)
    return l < 0.289 ? mix(dark, coat, (l - 0.139) / 0.15) : mix(coat, light, (l - 0.289) / 0.5)
  }
}

interface Bit { on: 'head' | 'body'; geo: GeoBuilder; glass?: boolean; /** Headwear gives way to a hat. */ top?: boolean }
const B = () => new GeoBuilder()
const TAU = Math.PI * 2

/** Outfits that need more than paint. Built the first time they are worn. */
const EXTRAS: Record<string, () => Bit[]> = {
  ninja: () => {
    const band = B().add(torus(0.475, 0.06, TAU, 30), '#e8433a', { p: [0, 0.52, 0], r: [Math.PI / 2 - 0.1, 0, 0], s: [1.02, 1, 1.5] })
      .add(rbox(0.3, 0.13, 0.05, 0.02), '#cfd6e6', { p: [0, 0.56, 0.47], r: [-0.2, 0, 0] })
      .add(rbox(0.1, 0.42, 0.03, 0.012), '#e8433a', { p: [0.12, 0.36, -0.58], r: [0.5, 0, 0.4] }).add(rbox(0.1, 0.36, 0.03, 0.012), '#c4303a', { p: [-0.1, 0.38, -0.58], r: [0.5, 0, -0.35] })
    const sword = B().add(cap(0.05, 0.95, 10), '#23263a', { p: [0, 0.72, -0.46], r: [0, 0, 0.75] }).add(cap(0.045, 0.24, 10), '#e8433a', { p: [-0.52, 1.2, -0.46], r: [0, 0, 0.75] })
      .add(cyl(0.11, 0.11, 0.05, 14), '#ffc93c', { p: [-0.4, 1.09, -0.46], r: [0, 0, 0.75] })
      .add(torus(0.4, 0.055, TAU, 26), '#e8433a', { p: [0, 0.42, 0], r: [Math.PI / 2, 0, 0] })
    return [{ on: 'head', geo: band, top: true }, { on: 'body', geo: sword }]
  },
  zombie: () => {
    const s = B()
    // Stitches across the brow, and a bone that has seen better days.
    s.add(cap(0.016, 0.3, 6), '#3c2a3a', { p: [0.2, 0.62, 0.36], r: [0.7, 0, 1.2] })
    for (let i = 0; i < 4; i++) s.add(cap(0.013, 0.09, 6), '#3c2a3a', { p: [0.08 + i * 0.08, 0.66 - i * 0.032, 0.365 - i * 0.008], r: [0.7, 0, -0.3] })
    s.add(cap(0.045, 0.6, 10), '#fff6e0', { p: [0, 0.86, -0.12], r: [0, 0, 1.45] })
    for (const k of [1, -1]) for (const j of [1, -1]) s.add(sph(0.075, 10, 8), '#fff6e0', { p: [k * 0.37, 0.86 - k * 0.045 + j * 0.055, -0.12] })
    return [{ on: 'head', geo: s, top: true }]
  },
  astro: () => {
    const pack = B().add(rbox(0.52, 0.56, 0.24, 0.07), '#dfe6f2', { p: [0, 0.6, -0.46] }).add(cyl(0.09, 0.09, 0.5, 14), '#ff8a2a', { p: [0.15, 0.6, -0.6] }).add(cyl(0.09, 0.09, 0.5, 14), '#ff8a2a', { p: [-0.15, 0.6, -0.6] })
      .add(rbox(0.3, 0.2, 0.06, 0.02), '#4a5670', { p: [0, 0.55, 0.42] }).add(sph(0.032, 8, 6), '#ff4d5e', { p: [0.08, 0.57, 0.46] }).add(sph(0.032, 8, 6), '#7ee06a', { p: [0, 0.57, 0.46] }).add(sph(0.032, 8, 6), '#ffd23f', { p: [-0.08, 0.57, 0.46] })
    const ring = B().add(torus(0.42, 0.075, TAU, 30), '#ff8a2a', { p: [0, -0.1, 0], r: [Math.PI / 2, 0, 0] })
    return [{ on: 'body', geo: pack }, { on: 'head', geo: ring }, { on: 'head', geo: B().add(sph(0.68, 30, 22), '#bfe6ff', { p: [0, 0.3, 0.04] }), glass: true, top: true }]
  },
  robot: () => [
    { on: 'head', top: true, geo: B().add(cyl(0.025, 0.025, 0.34, 8), '#5d6b80', { p: [0, 0.9, 0] }).add(sph(0.085, 14, 10), '#27d3ff', { p: [0, 1.1, 0] }) },
    { on: 'head', geo: B().add(cyl(0.13, 0.13, 0.1, 18), '#5d6b80', { p: [0.52, 0.3, 0], r: [0, 0, Math.PI / 2] }).add(cyl(0.13, 0.13, 0.1, 18), '#5d6b80', { p: [-0.52, 0.3, 0], r: [0, 0, Math.PI / 2] }) },
    { on: 'body', geo: B().add(rbox(0.36, 0.3, 0.08, 0.03), '#44506a', { p: [0, 0.52, 0.42] }).add(rbox(0.08, 0.17, 0.04, 0.012), '#27d3ff', { p: [-0.09, 0.52, 0.47] }).add(rbox(0.08, 0.11, 0.04, 0.012), '#27d3ff', { p: [0.01, 0.49, 0.47] }).add(rbox(0.08, 0.2, 0.04, 0.012), '#ff7ab8', { p: [0.11, 0.535, 0.47] }) },
  ],
  galaxy: () => {
    const g = B().add(torus(0.62, 0.035, TAU, 44), '#ffd27a', { p: [0, 0.52, 0], r: [Math.PI / 2 + 0.25, 0.15, 0], top: '#ff8ae0' }).add(sph(0.08, 12, 10), '#8fe3ff', { p: [0.6, 0.4, 0.16] })
    return [{ on: 'body', geo: g }]
  },
  carrot: () => {
    const g = B()
    for (const [x, r, h] of [[0, 0, 0.62], [0.12, -0.4, 0.5], [-0.12, 0.4, 0.5], [0.05, -0.2, 0.55], [-0.05, 0.2, 0.55]]) g.add(cone(0.075, h, 8), '#3f9a2f', { p: [x * 1.5, 0.78 + h / 2 - 0.08, -0.02], r: [0, 0, r], top: '#8fdc52' })
    return [{ on: 'head', geo: g, top: true }]
  },
  snow: () => [{ on: 'head', top: true, geo: B().add(torus(0.53, 0.04, Math.PI, 26), '#3f8fe0', { p: [0, 0.34, 0] }).add(sph(0.17, 16, 12), '#ffffff', { p: [0.54, 0.3, 0], s: [0.7, 1, 1] }).add(sph(0.17, 16, 12), '#ffffff', { p: [-0.54, 0.3, 0], s: [0.7, 1, 1] }) }],

  cyber: () => [
    { on: 'head', geo: B().add(rbox(0.74, 0.15, 0.12, 0.04), '#1d2230', { p: [0, 0.42, 0.36] }).add(rbox(0.6, 0.05, 0.04, 0.015), '#ff3030', { p: [0, 0.42, 0.43] }) },
    { on: 'body', geo: B().add(torus(0.42, 0.07, TAU, 26), '#1d2230', { p: [0, 0.16, 0.5], r: [0.35, 0, 0] }).add(rbox(0.3, 0.12, 0.9, 0.04), '#1d2230', { p: [0, 0.47, -0.2] }).add(rbox(0.1, 0.05, 0.74, 0.02), '#ff3030', { p: [0, 0.53, -0.2] }) },
  ],
  sheep: () => {
    const g = B()
    for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) {
      const a = -1.95 + (i / 8) * 3.9 + (r % 2) * 0.12
      g.add(sph(0.18 + ((i * 7 + r * 3) % 4) * 0.012, 10, 8), '#f1ead9', { p: [Math.sin(a) * 0.42, 0.03 + Math.cos(a) * 0.42, 0.42 - r * 0.215], top: '#ffffff' })
    }
    const top = B()
    for (const [x, y, z] of [[0, 0.53, 0.1], [0.14, 0.5, 0.18], [-0.14, 0.5, 0.18], [0.1, 0.55, -0.02], [-0.1, 0.55, -0.02], [0, 0.48, 0.28]]) top.add(sph(0.14, 10, 8), '#f1ead9', { p: [x, y, z], top: '#ffffff' })
    return [{ on: 'body', geo: g }, { on: 'head', geo: top, top: true }]
  },
  granny: () => {
    const h = B().add(sph(0.46, 24, 14), '#ffb3cf', { p: [0, 0.38, -0.06], s: [1.06, 0.72, 1], top: '#ffd9e8' }).add(torus(0.45, 0.07, TAU, 26), '#ffffff', { p: [0, 0.4, 0], r: [Math.PI / 2 - 0.25, 0, 0] })
    const specs = B().add(cap(0.02, 0.1, 8), '#c99a2e', { p: [0, 0.24, 0.52], r: [0, 0, Math.PI / 2] })
    for (const s of [1, -1]) specs.add(torus(0.145, 0.022, TAU, 22), '#c99a2e', { p: [s * 0.19, 0.23, 0.48], r: [0, s * 0.25, 0] })
    const shawl = B().add(torus(0.42, 0.11, TAU, 26), '#a77bd0', { p: [0, 0.12, 0.44], r: [0.35, 0, 0], top: '#d3b1f0' })
    return [{ on: 'head', geo: h, top: true }, { on: 'head', geo: specs }, { on: 'body', geo: shawl }]
  },
}

/** Applies a skin to each character, and swaps it whenever the choice changes. */
export function tailor(bunny: BunnyRig, wolves: WolfRig[], cloth: THREE.Material) {
  const glass = new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.24, roughness: 0.08, depthWrite: false })
  const who = [
    {
      kind: 'bunny' as const, list: coats(bunny.root, [bunny.happy, bunny.dizzy, bunny.mouth, bunny.scarf, bunny.band, bunny.crown, bunny.cape, ...bunny.brows], [...bunny.ears.map((e) => e.lower), ...bunny.arms, ...bunny.feet], bunny.eyes),
      paint: bunnyPaint, rig: bunny as BunnyRig | WolfRig, worn: 'classic', mat: null as THREE.MeshStandardMaterial | null,
    },
    ...wolves.map((wolf) => ({
      kind: 'wolf' as const, list: coats(wolf.root, [wolf.pupils, wolf.dizzy, wolf.stars, wolf.alert, wolf.tongue, ...wolf.brows], [], wolf.eyes),
      paint: wolfPaint, rig: wolf as BunnyRig | WolfRig, worn: 'wolf', mat: null as THREE.MeshStandardMaterial | null,
    })),
  ]
  for (const w of who) w.mat = w.list[0].mesh.material as THREE.MeshStandardMaterial
  const made = new Map<string, { mesh: THREE.Mesh; top: boolean }[]>()

  const change = (k: number, id: string) => {
    const w = who[k]
    const skin = skinOf(w.kind, id)
    for (const x of made.get(k + w.worn) ?? []) x.mesh.visible = false
    w.worn = id
    // The first skin of each is the model as it was built.
    repaint(w.list, skin, id === 'classic' || id === 'wolf' ? () => null : w.paint(skin))
    w.mat!.roughness = skin.shine ?? 0.72
    if (EXTRAS[id] && !made.has(k + id)) {
      made.set(k + id, EXTRAS[id]().map(({ on, geo, glass: g, top }) => {
        const mesh = new THREE.Mesh(geo.build(), g ? glass : cloth)
        mesh.castShadow = !g
        w.rig[on].add(mesh)
        return { mesh, top: !!top }
      }))
    }
  }
  /** 0 is the bunny, then the wolves. `hatted`: something else is on the head, so skin headwear comes off. */
  return (k: number, id: string, hatted: boolean) => {
    if (who[k].worn !== id) change(k, id)
    let top = false
    for (const x of made.get(k + id) ?? []) { x.mesh.visible = !(x.top && hatted); top ||= x.top && x.mesh.visible }
    return top
  }
}
