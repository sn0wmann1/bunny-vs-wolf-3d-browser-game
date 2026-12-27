import { ARENA_RADIUS, ISLAND_RADIUS } from './config'
import { rng } from '../lib/math'

/**
 * The island's fixed layout. OBSTACLES is the single source of truth for the
 * Rapier colliders, the wolf's steering, carrot spawning, baked ground shadows
 * and the visuals. Tall things sit on the far side (-x, -z) from the camera.
 */
export type ObstacleKind = 'stump' | 'pond' | 'tree' | 'pine' | 'rock' | 'mushroom' | 'log' | 'solid'
export interface Obstacle { x: number; z: number; r: number; kind: ObstacleKind; s: number; rot: number }

const o = (kind: ObstacleKind, x: number, z: number, r: number, s = 1, rot = 0): Obstacle => ({ kind, x, z, r, s, rot })

export const OBSTACLES: Obstacle[] = [
  o('stump', 0, 0, 1.2),
  o('pond', -6.4, 3.2, 1.95),
  o('tree', -7.6, -4.4, 0.55, 1.1, 0.5),
  o('pine', -2.9, -7.4, 0.5, 1.15),
  o('tree', 3.4, -8.4, 0.55, 1, 2),
  o('rock', 6.0, -3.6, 1.05, 1.1, 0.4),
  o('pine', 9.6, -1.0, 0.45, 0.85),
  o('rock', -2.2, 7.6, 0.85, 0.85, 2.2),
  o('mushroom', 2.6, 6.7, 0.5, 1),
  o('log', 7.0, 4.2, 0.55, 1, -0.7),
  o('solid', 7.0 + Math.cos(0.7) * 1, 4.2 + Math.sin(0.7) * 1, 0.5),
  o('solid', 7.0 - Math.cos(0.7) * 1, 4.2 - Math.sin(0.7) * 1, 0.5),
]

export const BUNNY_SPAWN = { x: 3.4, z: 3.4 }
export const WOLF_SPAWN = { x: -5, z: -5.2 }

export const APPLES: [number, number][] = [[-6.6, -5.6], [-8.4, -3.2], [2.2, -7.2], [4.8, -8.4], [-6.4, -3.4]]
export const BALL: [number, number] = [-3.2, 4.6]

/** Island outline radius at an angle: a gently lumpy circle. */
export function outline(a: number): number {
  return ISLAND_RADIUS * (1 + 0.022 * Math.sin(3 * a + 0.6) + 0.016 * Math.sin(5 * a + 2.1) + 0.01 * Math.sin(9 * a))
}

/** Is there room for a circle of radius `r` here? */
export function isFree(x: number, z: number, r: number): boolean {
  if (Math.hypot(x, z) + r > ARENA_RADIUS) return false
  return OBSTACLES.every((ob) => Math.hypot(ob.x - x, ob.z - z) > ob.r + r)
}

/** Deterministic scatter used by grass and flowers. */
export function scatter(count: number, seed: number, minR: number, maxR: number, clear: number) {
  const rand = rng(seed)
  const pts: { x: number; z: number; k: number }[] = []
  for (let i = 0; pts.length < count && i < count * 12; i++) {
    const a = rand() * Math.PI * 2
    const r = Math.sqrt(minR * minR + rand() * (maxR * maxR - minR * minR))
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (r > outline(a) - 0.45) continue
    if (OBSTACLES.some((ob) => Math.hypot(ob.x - x, ob.z - z) < ob.r + clear)) continue
    pts.push({ x, z, k: rand() })
  }
  return pts
}
