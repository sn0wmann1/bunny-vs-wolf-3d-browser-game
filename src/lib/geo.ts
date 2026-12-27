import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type V3 = [number, number, number]
interface PartOpts {
  p?: V3
  r?: V3
  s?: V3 | number
  /** Blend to this colour toward the top of the part. */
  top?: string
  /** Darken the bottom of the part (cheap baked ambient occlusion). */
  ao?: number
  /** Wind weight at the top of the part (0 = rigid). */
  sway?: number
  /** Random vertex jitter, for rocks and bark. */
  jitter?: number
}

export const sph = (r: number, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h)
export const cap = (r: number, len: number, seg = 14) => new THREE.CapsuleGeometry(r, len, 6, seg)
export const cyl = (rt: number, rb: number, h: number, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg)
export const cone = (r: number, h: number, seg = 16) => new THREE.ConeGeometry(r, h, seg)
export const rbox = (x: number, y: number, z: number, r = 0.05) => new RoundedBoxGeometry(x, y, z, 3, r)
export const torus = (r: number, t: number, arc = Math.PI * 2, seg = 24) => new THREE.TorusGeometry(r, t, 10, seg, arc)
export const rock = (r: number, detail = 2) => new THREE.IcosahedronGeometry(r, detail)

const m = new THREE.Matrix4()
const q = new THREE.Quaternion()
const e = new THREE.Euler()
const v = new THREE.Vector3()

/**
 * Merges many coloured primitives into a single vertex-coloured geometry, so a
 * whole forest or a character's head costs one draw call.
 */
export class GeoBuilder {
  private parts: THREE.BufferGeometry[] = []

  add(source: THREE.BufferGeometry, color: string, o: PartOpts = {}): this {
    const g = source.index ? source.toNonIndexed() : source.clone()
    source.dispose()
    g.deleteAttribute('uv')
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    const pos = g.getAttribute('position') as THREE.BufferAttribute
    const n = pos.count
    if (o.jitter) {
      // Hash on position so shared corners move together and stay watertight.
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i)
        const h = Math.sin(Math.round(v.x * 50) * 12.9 + Math.round(v.y * 50) * 78.2 + Math.round(v.z * 50) * 37.7) * 43758.5
        v.multiplyScalar(1 + (h - Math.floor(h) - 0.5) * o.jitter)
        pos.setXYZ(i, v.x, v.y, v.z)
      }
      g.computeVertexNormals()
    }
    const colors = new Float32Array(n * 3)
    const sway = new Float32Array(n)
    const a = new THREE.Color(color)
    const b = new THREE.Color(o.top ?? color)
    const c = new THREE.Color()
    const h = max.y - min.y || 1
    for (let i = 0; i < n; i++) {
      const t = (pos.getY(i) - min.y) / h
      c.copy(a).lerp(b, t)
      const shade = 1 - (o.ao ?? 0) * Math.pow(1 - t, 2)
      colors[i * 3] = c.r * shade
      colors[i * 3 + 1] = c.g * shade
      colors[i * 3 + 2] = c.b * shade
      sway[i] = (o.sway ?? 0) * (0.3 + 0.7 * t)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.setAttribute('aSway', new THREE.BufferAttribute(sway, 1))
    const s = o.s ?? 1
    if (typeof s === 'number') v.setScalar(s)
    else v.set(...s)
    m.compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), q.setFromEuler(e.set(...(o.r ?? [0, 0, 0]))), v)
    g.applyMatrix4(m)
    this.parts.push(g)
    return this
  }

  /** Adds everything from another builder under a transform. */
  addGroup(other: GeoBuilder, p: V3, ry = 0, s = 1): this {
    m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(0, ry, 0)), v.setScalar(s))
    for (const g of other.parts) this.parts.push(g.clone().applyMatrix4(m))
    return this
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts, false)
    this.parts.forEach((g) => g.dispose())
    this.parts = []
    return merged
  }
}
