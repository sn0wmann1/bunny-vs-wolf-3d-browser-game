import { ARENA_RADIUS, ISLAND_RADIUS, WAVES } from './config'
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

/** Scenery that rises from the ground as the island grows, one ring per wave. */
export const OUTER: (Obstacle & { wave: number })[] = [
  { wave: 2, ...o('rock', -11.4, 4.4, 0.85, 0.85, 1) },
  { wave: 2, ...o('pine', -8.9, -8.3, 0.5, 1.1) },
  { wave: 2, ...o('tree', -0.6, -12.2, 0.55, 1.05, 1) },
  { wave: 2, ...o('mushroom', 11.6, -3.9, 0.5, 1.1, 2) },
  { wave: 2, ...o('rock', 8.4, 8.8, 0.85, 0.8, 0.3) },
  { wave: 2, ...o('mushroom', -4.6, 11.3, 0.5, 0.9, 4) },
  { wave: 3, ...o('tree', -14.1, -2.2, 0.55, 1.15, 3) },
  { wave: 3, ...o('pine', -5.6, -13.2, 0.5, 1.25) },
  { wave: 3, ...o('tree', 10.4, -9.8, 0.55, 1.1, 5) },
  { wave: 3, ...o('rock', 14.1, 2.4, 0.95, 0.95, 2) },
  { wave: 3, ...o('mushroom', 3.2, 14, 0.5, 1.1, 1) },
  { wave: 3, ...o('rock', -9.9, 10.3, 0.85, 0.85, 4) },
]

/** The ground in play right now. Everything that moves asks this, not the constants above. */
export const field = { radius: ARENA_RADIUS, obstacles: OBSTACLES }
export const obstaclesAt = (wave: number): Obstacle[] => [...OBSTACLES, ...OUTER.filter((ob) => ob.wave <= wave)]
export function setField(wave: number) {
  field.radius = WAVES[wave - 1].arena
  field.obstacles = wave > 1 ? obstaclesAt(wave) : OBSTACLES
}
/** The fence stands this far outside the arena, and the island is drawn to match. */
const FENCE_GAP = 0.65
export const FENCE_R = ARENA_RADIUS + FENCE_GAP
export const islandScale = (radius: number) => (radius + FENCE_GAP) / FENCE_R
export const ISLAND_SCALE_MAX = islandScale(WAVES[WAVES.length - 1].arena)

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
  if (Math.hypot(x, z) + r > field.radius) return false
  return field.obstacles.every((ob) => Math.hypot(ob.x - x, ob.z - z) > ob.r + r)
}

/** Deterministic scatter used by grass and flowers. */
export function scatter(count: number, seed: number, minR: number, maxR: number, clear: number, scale = 1) {
  const rand = rng(seed)
  const pts: { x: number; z: number; k: number }[] = []
  for (let i = 0; pts.length < count && i < count * 12; i++) {
    const a = rand() * Math.PI * 2
    const r = Math.sqrt(minR * minR + rand() * (maxR * maxR - minR * minR))
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (r > outline(a) * scale - 0.45) continue
    if ([...OBSTACLES, ...OUTER].some((ob) => Math.hypot(ob.x - x, ob.z - z) < ob.r + clear)) continue
    pts.push({ x, z, k: rand() })
  }
  return pts
}
