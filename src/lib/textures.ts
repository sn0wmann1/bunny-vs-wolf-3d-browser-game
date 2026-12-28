import * as THREE from 'three'
import { OBSTACLES } from '../game/layout'
import { rng } from './math'

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}
function finish(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Honey-coloured planks with grain, knots and dark seams. */
export function woodTexture() {
  const [c, g] = canvas(1024, 1024)
  const rand = rng(7)
  const planks = 5
  const h = 1024 / planks
  const tones = ['#a5673a', '#9a5d33', '#ad6e40', '#935830', '#a26338']
  for (let i = 0; i < planks; i++) {
    const y0 = i * h
    g.save()
    g.beginPath()
    g.rect(0, y0, 1024, h)
    g.clip()
    g.fillStyle = tones[i]
    g.fillRect(0, y0, 1024, h)
    const knots = [[rand() * 1024, y0 + h * (0.3 + rand() * 0.4), 14 + rand() * 12]]
    for (let k = 0; k < 46; k++) {
      const y = y0 + (k / 46) * h
      g.strokeStyle = rand() > 0.5 ? `rgba(70,32,10,${0.08 + rand() * 0.16})` : `rgba(255,205,140,${0.05 + rand() * 0.1})`
      g.lineWidth = 1 + rand() * 2.4
      g.beginPath()
      const ph = rand() * 6
      for (let x = 0; x <= 1024; x += 16) {
        let yy = y + Math.sin((x / 1024) * Math.PI * 4 + ph) * 4
        for (const [kx, ky, kr] of knots) {
          const d = Math.hypot(x - kx, (yy - ky) * 1.6)
          yy += Math.sign(yy - ky || 1) * kr * Math.exp(-(d * d) / (kr * kr * 9))
        }
        if (x) g.lineTo(x, yy)
        else g.moveTo(x, yy)
      }
      g.stroke()
    }
    for (const [kx, ky, kr] of knots) {
      const gr = g.createRadialGradient(kx, ky, 1, kx, ky, kr)
      gr.addColorStop(0, 'rgba(60,26,8,.75)')
      gr.addColorStop(1, 'rgba(60,26,8,0)')
      g.fillStyle = gr
      g.beginPath()
      g.ellipse(kx, ky, kr * 1.5, kr * 0.8, 0, 0, 7)
      g.fill()
    }
    g.restore()
    g.fillStyle = 'rgba(45,18,5,.75)'
    g.fillRect(0, y0, 1024, 4)
    g.fillStyle = 'rgba(255,220,170,.22)'
    g.fillRect(0, y0 + 4, 1024, 3)
  }
  const t = finish(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** World metres covered by the ground texture (centred on the island). */
export const GROUND_SPAN = 42

/** Meadow with mown stripes, a worn path, soil beds and baked contact shadows. */
export function groundTexture(size: number) {
  const [c, g] = canvas(size, size)
  const rand = rng(21)
  const px = size / GROUND_SPAN
  const X = (x: number) => (x + GROUND_SPAN / 2) * px
  g.fillStyle = '#7cc242'
  g.fillRect(0, 0, size, size)
  g.save()
  g.translate(size / 2, size / 2)
  g.rotate(-Math.PI / 4)
  for (let i = -17; i < 17; i++) {
    g.fillStyle = i % 2 ? 'rgba(190,235,95,.20)' : 'rgba(40,130,50,.10)'
    g.fillRect(i * 2 * px, -size, 2 * px, size * 2)
  }
  g.restore()
  const blot = (x: number, z: number, r: number, color: string, a: number) => {
    const gr = g.createRadialGradient(X(x), X(z), 0, X(x), X(z), r * px)
    gr.addColorStop(0, `rgba(${color},${a})`)
    gr.addColorStop(0.55, `rgba(${color},${a * 0.6})`)
    gr.addColorStop(1, `rgba(${color},0)`)
    g.fillStyle = gr
    g.fillRect(X(x - r), X(z - r), r * 2 * px, r * 2 * px)
  }
  for (let i = 0; i < 216; i++) {
    blot((rand() - 0.5) * 40, (rand() - 0.5) * 40, 0.8 + rand() * 2.6, rand() > 0.5 ? '205,240,110' : '45,140,55', 0.2)
  }
  // A path worn by many laps around the stump, wandering off to two sides.
  const path = (width: number, color: string) => {
    g.strokeStyle = color
    g.lineWidth = width * px
    g.lineCap = 'round'
    g.beginPath()
    g.arc(X(0), X(0), 2.9 * px, 0, 7)
    g.moveTo(X(2.3), X(1.8))
    g.bezierCurveTo(X(4), X(4.5), X(3.6), X(8), X(5.6), X(12.8))
    g.lineTo(X(8.2), X(18.8))
    g.moveTo(X(-2.2), X(-1.9))
    g.bezierCurveTo(X(-4.5), X(-3), X(-4.6), X(-7.5), X(-6), X(-13))
    g.lineTo(X(-8.4), X(-18.2))
    g.stroke()
  }
  g.filter = `blur(${0.12 * px}px)`
  path(1.35, 'rgba(120,150,60,.55)')
  path(1.0, '#d9b277')
  g.filter = 'none'
  for (let i = 0; i < 240; i++) {
    const a = rand() * 7
    const r = 2.9 + (rand() - 0.5) * 0.8
    g.fillStyle = rand() > 0.5 ? 'rgba(150,105,60,.45)' : 'rgba(255,235,190,.5)'
    g.beginPath()
    g.ellipse(X(Math.cos(a) * r), X(Math.sin(a) * r), 0.05 * px, 0.035 * px, a, 0, 7)
    g.fill()
  }
  for (const o of OBSTACLES) {
    blot(o.x + 0.1, o.z + 0.1, o.r + (o.kind === 'tree' || o.kind === 'pine' ? 1.3 : 0.75), '18,60,25', 0.75)
  }
  return finish(c)
}

/** Soft round blob used for character contact shadows. */
export function blobTexture() {
  const [c, g] = canvas(128, 128)
  // alphaMap reads brightness, so fade to opaque black rather than transparent.
  g.fillStyle = '#000'
  g.fillRect(0, 0, 128, 128)
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.5, 'rgba(255,255,255,.55)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  return finish(c, false)
}
