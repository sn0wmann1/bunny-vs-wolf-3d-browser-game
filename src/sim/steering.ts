import { ARENA_RADIUS } from '../game/config'
import { OBSTACLES } from '../game/layout'

const DIRS = 28
const LOOK = 3.2
const table = Array.from({ length: DIRS }, (_, i) => {
  const a = (i / DIRS) * Math.PI * 2
  return [Math.sin(a), Math.cos(a)] as const
})

/**
 * Context steering: score a fan of headings by how well each serves the wish
 * direction, how much it keeps the current heading, and what it would run into.
 */
export function steer(
  out: { x: number; z: number },
  x: number, z: number, wishX: number, wishZ: number,
  headX: number, headZ: number, radius: number, goalDist: number, side: number,
) {
  let best = -Infinity
  for (const [dx, dz] of table) {
    let score = dx * wishX + dz * wishZ + 0.22 * (dx * headX + dz * headZ)
    // A slight sideways preference breaks ties in front of an obstacle.
    score += 0.06 * side * (wishX * dz - wishZ * dx)
    for (const o of OBSTACLES) {
      const rx = o.x - x
      const rz = o.z - z
      const d = Math.hypot(rx, rz)
      const gap = d - o.r - radius
      if (gap > LOOK || d - o.r > goalDist) continue
      const ahead = dx * rx + dz * rz
      if (ahead <= 0) continue
      const lateral = Math.abs(dx * rz - dz * rx)
      if (lateral < o.r + radius + 0.2) score -= 2.2 * (1 - Math.max(0, gap) / LOOK)
    }
    const ex = x + dx * 1.4
    const ez = z + dz * 1.4
    const over = Math.hypot(ex, ez) - (ARENA_RADIUS - radius - 0.1)
    if (over > 0) score -= over * 1.6
    if (score > best) { best = score; out.x = dx; out.z = dz }
  }
}
