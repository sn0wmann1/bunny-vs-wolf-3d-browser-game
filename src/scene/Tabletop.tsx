import { useMemo } from 'react'
import { TABLE_Y } from '../game/config'
import { GeoBuilder, cyl, rbox, rock, sph, torus } from '../lib/geo'
import { sceneryMaterial, snowyMaterial } from '../lib/materials'
import { woodTexture } from '../lib/textures'

/** Everyday desk objects at giant scale make the island read as miniature. */
function props() {
  const b = new GeoBuilder()
  // Mug of cocoa
  const mug: [number, number, number] = [-25, 0, -10]
  b.add(cyl(5, 4.6, 9.5, 40), '#3aa6b9', { p: [mug[0], 4.9, mug[2]], ao: 0.35, top: '#58c4d4' })
  b.add(torus(4.75, 0.34, Math.PI * 2, 40), '#7ad8e4', { p: [mug[0], 9.6, mug[2]], r: [Math.PI / 2, 0, 0] })
  b.add(cyl(4.6, 4.6, 0.3, 36), '#5a2f1c', { p: [mug[0], 9.56, mug[2]] })
  b.add(rbox(1.7, 1.2, 1.7, 0.4), '#fff3ee', { p: [mug[0] + 1, 10, mug[2] + 0.8], r: [0.2, 0.5, 0.1] })
  b.add(rbox(1.7, 1.2, 1.7, 0.4), '#ffd9de', { p: [mug[0] - 1.4, 10, mug[2] - 0.6], r: [0, 1, 0.2] })
  b.add(torus(2.6, 0.75, Math.PI, 28), '#3aa6b9', { p: [mug[0] + 3.4, 5, mug[2] + 3.4], r: [0, -Math.PI / 4, -Math.PI / 2] })
  // Stack of books
  const book = (y: number, w: number, d: number, ry: number, cover: string) => {
    b.add(rbox(w, 0.5, d, 0.2), cover, { p: [-6, y, -30], r: [0, ry, 0], ao: 0.2 })
    b.add(rbox(w - 0.7, 1.9, d - 0.7, 0.1), '#f6ead0', { p: [-6, y + 1.1, -30], r: [0, ry, 0] })
    b.add(rbox(w, 0.5, d, 0.2), cover, { p: [-6, y + 2.2, -30], r: [0, ry, 0] })
  }
  book(0.3, 17, 12, 0.2, '#d8574a')
  book(2.95, 15.5, 11, 0.45, '#f0a93b')
  book(5.6, 13.5, 10, 0.1, '#4c6fb5')
  // Pencil
  b.add(cyl(0.85, 0.85, 20, 6), '#ffc93c', { p: [23, 0.8, 2], r: [Math.PI / 2, 0, 0.5] })
  b.add(cyl(0.9, 0.9, 1.6, 16), '#c9ced6', { p: [23, 0.8, -8.8], r: [Math.PI / 2, 0, 0] })
  b.add(cyl(0.9, 0.9, 1.6, 16), '#ff8d9b', { p: [23, 0.8, -10.3], r: [Math.PI / 2, 0, 0] })
  b.add(cyl(0.02, 0.85, 3, 6), '#f3d6a8', { p: [23, 0.8, 13.5], r: [Math.PI / 2, 0, 0] })
  b.add(cyl(0.02, 0.25, 0.9, 6), '#3a3333', { p: [23, 0.8, 14.6], r: [Math.PI / 2, 0, 0] })
  // Dice
  const die = (x: number, z: number, ry: number, c: string) => {
    b.add(rbox(3.2, 3.2, 3.2, 0.55), c, { p: [x, 1.6, z], r: [0, ry, 0] })
    const dots: [number, number, number][] = [[0, 3.2, 0]]
    for (const u of [-0.85, 0.85]) for (const v of [-0.85, 0.85]) dots.push([u, 3.2, v])
    for (const [u, y, v] of dots) {
      b.add(cyl(0.32, 0.32, 0.05, 14), '#ffffff', {
        p: [x + u * Math.cos(ry) + v * Math.sin(ry), y + 0.01, z - u * Math.sin(ry) + v * Math.cos(ry)],
      })
    }
  }
  die(-18, 13, 0.5, '#e24a4a')
  die(-14.4, 17.4, 1.2, '#3b6fd8')
  // Marbles, coins and crumbs
  b.add(sph(1.3, 26, 18), '#58c98b', { p: [14, 1.3, 19], top: '#c9ffe0' })
  b.add(sph(1.0, 24, 16), '#a46be0', { p: [17, 1.0, 17], top: '#f0dcff' })
  for (let i = 0; i < 4; i++) b.add(cyl(1.7, 1.7, 0.36, 30), '#eab63e', { p: [19 + i * 0.12, 0.2 + i * 0.37, -19 + i * 0.1], ao: 0.3 })
  for (let i = 0; i < 16; i++) {
    b.add(rock(0.16 + (i % 4) * 0.08, 1), '#d99a55', { p: [-2 + Math.sin(i * 7.1) * 7, 0.15, 20 + Math.cos(i * 3.7) * 3], jitter: 0.4 })
  }
  // Half-eaten cookie
  b.add(cyl(3.6, 3.7, 0.9, 36), '#d99a55', { p: [2, 0.5, 23], ao: 0.3, top: '#eab573' })
  for (let i = 0; i < 9; i++) b.add(rock(0.4, 1), '#5a2f1c', { p: [2 + Math.sin(i * 2.4) * (1 + i * 0.22), 0.95, 23 + Math.cos(i * 2.4) * (1 + i * 0.22)] })
  return b.build()
}

export function Tabletop() {
  const map = useMemo(() => {
    const t = woodTexture()
    t.repeat.set(4, 4)
    return t
  }, [])
  const wood = useMemo(() => snowyMaterial('table', { map, roughness: 0.55, color: '#ffe9d2' }, `
    float drift = smoothstep(0.35, 0.75, snowNoise(vSnowP.xz * 0.16) * 0.65 + snowNoise(vSnowP.zx * 0.41 + 3.0) * 0.35);
    vec3 frost = diffuseColor.rgb * vec3(0.55, 0.85, 1.35) + vec3(0.05, 0.09, 0.15);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(frost, vec3(0.62, 0.76, 0.9), drift * 0.85), cover);`), [map])
  const geo = useMemo(props, [])
  const mat = useMemo(() => sceneryMaterial({ roughness: 0.5 }), [])
  return (
    <group position-y={TABLE_Y}>
      <mesh rotation={[-Math.PI / 2, 0, 0.35]} material={wood} receiveShadow>
        <planeGeometry args={[220, 220]} />
      </mesh>
      <mesh geometry={geo} material={mat} castShadow receiveShadow />
    </group>
  )
}
