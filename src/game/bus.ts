import type { ChaosId } from './chaosData'
import type { CodeId } from './codes'
import type { PowerId } from './powers'

/** Tiny typed event bus: the simulation emits, audio / particles / UI listen. */
export interface Events {
  collect: { x: number; z: number; gold: boolean; combo: number }
  sprout: { x: number; z: number }
  step: { x: number; z: number; scale: number }
  hop: { x: number; z: number }
  dash: { x: number; z: number; dx: number; dz: number }
  kick: { x: number; z: number }
  slamUp: { x: number; z: number }
  slam: { x: number; z: number; radius: number }
  hitWolf: { x: number; z: number; power: number }
  bonk: { x: number; z: number }
  /** A wolf is out of the fight; the last one of a run is `ended` instead. */
  down: { x: number; z: number }
  waveClear: { n: number }
  wave: { n: number }
  gift: { x: number; z: number }
  power: { id: PowerId; x: number; z: number }
  shieldPop: { x: number; z: number }
  hurt: { x: number; z: number }
  stage: { x: number; z: number; stage: number }
  windup: object
  lunge: object
  growl: { power: number }
  howl: object
  whimper: object
  defeat: object
  finisher: { x: number; z: number }
  land: { x: number; z: number }
  victory: { x: number; z: number }
  shake: { power: number }
  float: { x: number; y: number; z: number; text: string; kind: FloatKind }
  reset: object
  snowland: { on: boolean }
  ui: object
  dodge: object
  ended: { won: boolean }
  xp: { n: number; label: string }
  levelUp: object
  egg: { id: string }
  cheat: { id: CodeId; x: number; z: number }
  fxEnd: { id: CodeId }
  denied: object
  star: { x: number; z: number }
  begin: object
  chaos: { id: ChaosId }
  chaosEnd: { id: ChaosId; clean: boolean }
  scramble: object
  quake: { up: number }
  poof: { x: number; z: number }
  burn: { x: number; z: number }
  traitor: { x: number; z: number }
  fakeWin: object
  fooled: { clicked: boolean }
  boss: { on: boolean; won: boolean }
  bossTaunt: { wolf: boolean }
  smash: { x: number; z: number }
  narrate: { text: string }
  annoy: { n: number }
  notice: { title: string; sub: string; tone: 'cheat' | 'locked' | 'egg' | 'award' | 'level' | 'snow' }
}
export type FloatKind = 'gold' | 'hit' | 'hurt' | 'dodge' | 'heal'

type Handler<K extends keyof Events> = (e: Events[K]) => void
const handlers = new Map<keyof Events, Set<Handler<never>>>()

export const bus = {
  on<K extends keyof Events>(type: K, fn: Handler<K>): () => void {
    let set = handlers.get(type)
    if (!set) handlers.set(type, (set = new Set()))
    set.add(fn as Handler<never>)
    return () => { set.delete(fn as Handler<never>) }
  },
  emit<K extends keyof Events>(type: K, e: Events[K]) {
    handlers.get(type)?.forEach((fn) => (fn as Handler<K>)(e))
  },
}
