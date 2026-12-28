/** All gameplay tuning lives here. Units: world units and seconds. */

export const CAM_YAW = Math.PI / 4
export const ARENA_RADIUS = 11.9
export const ISLAND_RADIUS = 14
/** Normal Mode: each wave brings one more wolf and a bigger island. `hp` is per wolf; `pace` is how much quicker they run and think.
 * Pounces aim ahead of a running bunny: `aim` is how well the worst of them reads it, and the best do so perfectly.
 * `creep` is how much of their speed they keep while crouching, `leap` the
 * longest pounce and `rest` the pause after a miss, both in seconds. */
export const WAVES = [
  { wolves: 1, arena: ARENA_RADIUS, hp: 100, pace: 1, aim: 0, creep: 0.15, leap: 0.42, rest: 2.6 },
  { wolves: 2, arena: 14.4, hp: 100, pace: 1.08, aim: 0.45, creep: 0.35, leap: 0.56, rest: 1 },
  { wolves: 3, arena: 16.7, hp: 110, pace: 1.16, aim: 0.55, creep: 0.4, leap: 0.6, rest: 0.8 },
]
/** Most wolves at once. */
export const PACK = 3
/** Hearts won back by clearing a wave. */
export const WAVE_HEARTS = 2
/** Seconds between waves. */
export const BREATHER = 4
/** Extra carrots on the field for every wave after the first. */
export const CARROTS_PER_WAVE = 2
export const TABLE_Y = -8.6
export const MAX_HEALTH = 4
export const CARROTS_ON_FIELD = 5
/** Hearts a Bunny Boss can still win back from carrots. */
export const BOSS_HEALS = 2
/** Seconds as Bunny Boss before the wolf loses patience, then how it speeds up. */
export const FURY = { after: 60, every: 15, step: 0.07, max: 1.7 }
/** Most carrots that can exist at once, cheat codes included. */
export const CARROTS_MAX = 28

export type Stage = 1 | 2 | 3 | 4

export interface StageDef {
  name: string
  /** Growth points needed to reach this stage. */
  need: number
  scale: number
  speed: number
  action: string
  actionCooldown: number
  unlock: string
  wolfSpeed: number
  wolfWindup: number
  wolfLunge: number
}

export const STAGES: Record<Stage, StageDef> = {
  1: {
    name: 'Tiny Bunny', need: 0, scale: 0.64, speed: 5.3, action: 'Hop', actionCooldown: 1.3,
    unlock: '', wolfSpeed: 4.4, wolfWindup: 0.58, wolfLunge: 10.5,
  },
  2: {
    name: 'Growing Bunny', need: 5, scale: 0.92, speed: 5.9, action: 'Hop', actionCooldown: 1.1,
    unlock: 'Dash unlocked: slip right through the wolf!', wolfSpeed: 5.1, wolfWindup: 0.5, wolfLunge: 11.5,
  },
  3: {
    name: 'Giant Bunny', need: 13, scale: 1.36, speed: 6.1, action: 'Kick', actionCooldown: 0.75,
    unlock: 'Kick unlocked: send that wolf flying!', wolfSpeed: 5.5, wolfWindup: 0.46, wolfLunge: 12.5,
  },
  4: {
    name: 'Bunny Boss', need: 22, scale: 2.05, speed: 6.0, action: 'Slam', actionCooldown: 1.35,
    unlock: 'Ground Slam unlocked: finish the wolf!', wolfSpeed: 5.6, wolfWindup: 0.5, wolfLunge: 13,
  },
}

export const GROWTH_MAX = STAGES[4].need

export function stageFor(growth: number): Stage {
  if (growth >= STAGES[4].need) return 4
  if (growth >= STAGES[3].need) return 3
  if (growth >= STAGES[2].need) return 2
  return 1
}

/** Every carrot adds a little size; crossing a milestone adds a big jump. */
export function scaleFor(growth: number): number {
  const s = stageFor(growth)
  const cur = STAGES[s]
  if (s === 4) return cur.scale
  const next = STAGES[(s + 1) as Stage]
  const t = (growth - cur.need) / (next.need - cur.need)
  return cur.scale + (next.scale - cur.scale) * 0.55 * t
}

export const BUNNY = {
  radius: 0.42,
  accel: 13,
  hop: { duration: 0.5, height: 1.25, speedMul: 1.35 },
  dash: { duration: 0.24, speed: 17, cooldown: 1.5 },
  kick: { duration: 0.42, hitFrom: 0.1, hitTo: 0.3, reach: 1.45, damage: 10 },
  slam: { duration: 0.95, impactAt: 0.56, height: 3.4, radius: 4.9, damage: 25 },
  invulnAfterHit: 1.7,
}

export const WOLF = {
  radius: 0.68,
  hp: 100,
  /** Before Bunny Boss the wolf can be hurt but never finished. */
  hpFloorBeforeBoss: 60,
  turnRate: 6.2,
  lungeTime: 0.4,
  recover: 0.7,
  attackReach: 2.3,
  /** Seconds a pack waits between the end of one pounce and the next. */
  packGap: 0.15,
}
