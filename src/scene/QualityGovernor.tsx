import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { game, qualityLocked, useGame } from '../game/store'

/** Watches real frame times and steps quality down when a device struggles. */
export function QualityGovernor() {
  const quality = useGame((s) => s.quality)
  const setDpr = useThree((s) => s.setDpr)
  const w = useRef({ t: 0, n: 0, warm: 0 })
  useEffect(() => {
    const max = { high: 1.75, medium: 1.5, low: 1 }[quality]
    setDpr(Math.min(devicePixelRatio, max))
    w.current = { t: 0, n: 0, warm: 0 }
  }, [quality, setDpr])
  useFrame((_, dt) => {
    if (qualityLocked || quality === 'low' || document.hidden) return
    const c = w.current
    // Ignore start-up hitches from shader compilation.
    if ((c.warm += dt) < 2 || dt > 0.5) return
    c.t += dt
    c.n++
    if (c.t < 2.5) return
    const fps = c.n / c.t
    c.t = c.n = 0
    if (fps < 45) game().set({ quality: quality === 'high' ? 'medium' : 'low' })
  })
  return null
}
