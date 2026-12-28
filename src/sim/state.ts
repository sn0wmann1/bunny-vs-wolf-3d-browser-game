import type { CodeId } from '../game/codes'
import { ARENA_RADIUS, STAGES, WOLF, BUNNY, PACK } from '../game/config'
import type { PowerId } from '../game/powers'
import { BUNNY_SPAWN, WOLF_SPAWN, field, setField } from '../game/layout'

export type BunnyAction = 'none' | 'hop' | 'dash' | 'kick' | 'slam'
export type WolfState =
  | 'intro' | 'chase' | 'prowl' | 'vault' | 'windup' | 'lunge' | 'recover' | 'gloat' | 'stunned' | 'retreat' | 'defeated'

export interface Carrot { id: number; x: number; z: number; gold: boolean; age: number; rot: number; /** From a cheat code, so it does not grow back. */ extra?: boolean; /** Height still to fall, for carrots that rain. */ fall?: number }

export type Wolf = ReturnType<typeof newWolf>
export function newWolf(x: number, z: number, hp = WOLF.hp) {
  return {
    /** In play. */
    on: false,
    x, z, y: 0, vx: 0, vz: 0, yaw: Math.PI / 4, speed: 0,
    /** Velocity Rapier actually achieved last step, to detect crashes. */
    ax: 0, az: 0,
    kx: 0, kz: 0,
    state: 'intro' as WolfState, t: 0, dur: 1.7, windupTime: 0.5,
    attackCd: 0, sprint: 0, sprintCd: 4, side: 1, stuck: 0,
    /** Time spent chasing around scenery; too long and the wolf vaults it. */
    blocked: 0,
    dirX: 0, dirZ: 1, hp, maxHp: hp, minDist: 9, didHit: false,
    /** This pounce: how well it reads the bunny's run, 0-1, and how far it will carry. */
    aim: 1, leap: 4,
    ghost: false, teleport: true, spin: 0, flop: 0, gait: 0, hitT: 9, growlT: 2.5,
  }
}

/**
 * Mutable per-step state. Kept outside React on purpose: it changes 60 times a
 * second and is read directly by the renderer.
 */
export const G = {
  time: 0,
  /** Seconds in the current phase (used by cinematics). */
  phaseTime: 0,
  hitStop: 0,
  threat: 0,
  mood: 'Calm',
  comboTimer: 0,
  /** Seconds spent as Bunny Boss, and hearts carrots gave back meanwhile. */
  bossTime: 0,
  bossHeals: 0,
  bunny: {
    x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: 0,
    /** Decaying knockback velocity, added to movement. */
    kx: 0, kz: 0,
    scale: 0.64, scaleVel: 0, targetScale: 0.64, radius: 0.27,
    action: 'none' as BunnyAction, t: 0, actionHit: false,
    dx: 0, dz: 1,
    cdAction: 0, cdDash: 0, invuln: 0, hurtT: 9, growT: 9, munchT: 9,
    gait: 0, ghost: false, teleport: false, dead: false,
  },
  /** Room for the biggest wave. Only those with `on` are in play. */
  wolves: Array.from({ length: PACK }, () => newWolf(WOLF_SPAWN.x, WOLF_SPAWN.z)),
  /** The wolf being moved; between steps, the one the camera and the wolf card follow. */
  wolf: null as unknown as Wolf,
  /** Seconds until the next wave, while there is no wolf about. */
  breather: 0,
  /** How far out the fence is drawn, on its way to `field.radius`. */
  edge: ARENA_RADIUS,
  /** Super powers: seconds left, the gift waiting on the field, and what decides the next one. */
  power: {} as Partial<Record<PowerId, number>>,
  gift: null as null | { x: number; z: number; id: PowerId; age: number },
  bag: [] as PowerId[],
  gifts: 0,
  owed: 0,
  charge: 0,
  friends: [] as { x: number; z: number; yaw: number; t: number; rest: number; side: number }[],
  /** Where the beaten wolf flies from and lands, kept clear of scenery. */
  finale: { x0: 0, z0: 0, x: 0, z: 0, yaw0: 0 },
  carrots: [] as Carrot[],
  spawnQueue: [] as number[],
  nextCarrotId: 1,
  sinceGold: 0,
  /** Seconds left on timed cheats, and until codes recharge. */
  left: {} as Partial<Record<CodeId, number>>,
  cool: {} as Partial<Record<CodeId, number>>,
  /** What the wolf chases while it cannot see the bunny. */
  decoy: { x: 0, z: 0 },
  /** Menu pranks: seconds left of the wolf dancing and the bunny hiding. */
  menuDance: 0,
  vanish: 0,
}

export function resetState() {
  G.time = G.phaseTime = G.hitStop = G.threat = G.comboTimer = G.bossTime = G.bossHeals = 0
  G.mood = 'Calm'
  G.carrots = []
  G.spawnQueue = []
  G.sinceGold = 0
  const s = STAGES[1].scale
  Object.assign(G.bunny, {
    x: BUNNY_SPAWN.x, z: BUNNY_SPAWN.z, y: 0, vx: 0, vz: 0, kx: 0, kz: 0,
    yaw: Math.PI / 4, scale: s, scaleVel: 0, targetScale: s, radius: BUNNY.radius * s,
    action: 'none', t: 0, actionHit: false, cdAction: 0, cdDash: 0, invuln: 0,
    hurtT: 9, growT: 9, munchT: 9, ghost: false, teleport: true, dead: false,
  })
  G.wolves.forEach((w, i) => Object.assign(w, newWolf(WOLF_SPAWN.x, WOLF_SPAWN.z), { on: i === 0 }))
  G.wolf = G.wolves[0]
  setField(1)
  G.edge = field.radius
  G.breather = G.gifts = G.owed = G.charge = 0
  G.power = {}
  G.gift = null
  G.bag = []
  G.friends = []
}
resetState()

/** Rotating a facing angle into a direction: yaw 0 looks along +z. */
export const dirX = (yaw: number) => Math.sin(yaw)
export const dirZ = (yaw: number) => Math.cos(yaw)

/** Wolves still in the fight. */
export const foes = () => G.wolves.filter((w) => w.on && w.state !== 'defeated')
