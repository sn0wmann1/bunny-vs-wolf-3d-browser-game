import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { bus } from '../game/bus'
import { game } from '../game/store'
import { G } from '../sim/state'
import { drawn } from './Characters'

/** DOM nodes owned by the HUD that this component positions every frame. */
export const overlay: { floats: HTMLElement | null; wolf: HTMLElement | null; carrot: HTMLElement | null; gift: HTMLElement | null } = {
  floats: null, wolf: null, carrot: null, gift: null,
}

const v = new THREE.Vector3()

/** Projects world events to floating text, and pins off-screen pointers. */
export function ScreenOverlay() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  useEffect(() => bus.on('float', ({ x, y, z, text, kind }) => {
    const host = overlay.floats
    if (!host) return
    v.set(x, y, z).project(camera)
    const el = document.createElement('div')
    el.className = `float float-${kind}`
    el.textContent = text
    el.style.left = `${Math.min(92, Math.max(8, (v.x * 0.5 + 0.5) * 100))}%`
    el.style.top = `${Math.min(88, Math.max(12, (-v.y * 0.5 + 0.5) * 100))}%`
    el.addEventListener('animationend', () => el.remove())
    host.appendChild(el)
    if (host.childElementCount > 12) host.firstElementChild?.remove()
  }), [camera])

  useFrame(() => {
    const playing = game().phase === 'playing'
    const pin = (el: HTMLElement | null, x: number, z: number, wanted: boolean) => {
      if (!el) return
      v.set(x, 0.8, z).project(camera)
      const off = Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02
      if (!playing || !wanted || !off) { el.style.opacity = '0'; return }
      const a = Math.atan2(-v.y * size.height, v.x * size.width)
      const hw = size.width / 2 - 44
      const hh = size.height / 2 - 92
      const k = Math.min(hw / Math.max(0.001, Math.abs(Math.cos(a))), hh / Math.max(0.001, Math.abs(Math.sin(a))))
      el.style.opacity = '1'
      el.style.transform = `translate(${size.width / 2 + Math.cos(a) * k}px, ${size.height / 2 + Math.sin(a) * k}px)`
      el.style.setProperty('--a', `${a}rad`)
    }
    pin(overlay.wolf, drawn.wolf.x, drawn.wolf.z, G.wolf.on)
    pin(overlay.gift, G.gift?.x ?? 0, G.gift?.z ?? 0, !!G.gift)
    // Point at the closest carrot only when none is in view.
    let best: { x: number; z: number } | null = null
    let bd = Infinity
    let visible = false
    for (const c of G.carrots) {
      v.set(c.x, 0.5, c.z).project(camera)
      if (Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98) visible = true
      const d = Math.hypot(c.x - G.bunny.x, c.z - G.bunny.z)
      if (d < bd) { bd = d; best = c }
    }
    pin(overlay.carrot, best?.x ?? 0, best?.z ?? 0, !!best && !visible)
  })
  return null
}
