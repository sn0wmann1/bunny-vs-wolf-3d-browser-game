import { create } from 'zustand'
import { MAX_LEVEL, type CodeId } from './codes'
import { HATS, type HatId } from './hats'
import { SKINS, owns, skinOf } from './skins'
import { BEST_KEYS, read, save } from './store'

/** Everything that outlives a run. Saved in this browser only. */
export interface Profile {
  nick: string
  xp: number
  /** 2 once `xp` counts evenly spaced levels; see `evenXp`. */
  pace: number
  /** Highest level already announced, so each appears exactly once. */
  shown: number
  carrots: number
  wins: number
  runs: number
  /** Season 1 records, kept exactly as they were earned. Season 2's are `best2` and `chaosBest2`. */
  best: number
  best2: number
  chaosBest2: number
  bestStage: number
  bestTime: number
  eggs: string[]
  awards: string[]
  used: CodeId[]
  daily: { date: string; done: string[] }
  /** Chaos Mode keeps its own books. */
  chaosRuns: number
  chaosWins: number
  chaosBest: number
  /** Different kinds of trouble met so far. */
  trouble: string[]
  hat: HatId | null
  skin: string
  wolfSkin: string
  /** Times the DO NOT ANNOY button was pressed. */
  annoyed: number
}

/** XP needed for every level. All twenty still take 6,650 XP in total, but the first ones no longer fly by. */
export const XP_STEP = 350
/** Total XP at which level `l` starts. */
export const xpAt = (l: number) => XP_STEP * (l - 1)
export function levelFor(xp: number) {
  let l = 1
  while (l < MAX_LEVEL && xp >= xpAt(l + 1)) l++
  return l
}

/** XP saved when early levels were cheaper, moved to the same spot in the same level. Never lowers it. */
export function evenXp(old: number) {
  let l = 1
  let start = 0
  for (; l < MAX_LEVEL; l++) {
    const step = 80 + 30 * (l - 1)
    if (old < start + step) return xpAt(l) + Math.floor(((old - start) / step) * XP_STEP)
    start += step
  }
  return old
}

/** Local calendar day, so "today" matches the player's clock. */
export const dayOf = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }

export const cleanNick = (s: string) => s.replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, 14)

function load(): Profile {
  let p: Partial<Profile> = {}
  try { p = JSON.parse(read('bvw.profile') ?? '{}') ?? {} } catch { /* start fresh if the save is damaged */ }
  const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : d)
  const list = <T extends string>(v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => typeof x === 'string'))] : [])
  const xp = p.pace === 2 ? num(p.xp) : evenXp(num(p.xp))
  /** A saved skin counts only while it is really earned. */
  const skin = (who: 'bunny' | 'wolf', id: unknown) => {
    const s = skinOf(who, String(id))
    return owns(s, { level: levelFor(xp), awards: list(p.awards), eggs: list(p.eggs) }) ? s.id : skinOf(who, '').id
  }
  return {
    nick: (typeof p.nick === 'string' && cleanNick(p.nick).trim()) || `Bunny ${1000 + Math.floor(Math.random() * 9000)}`,
    xp, pace: 2, shown: Math.min(num(p.shown, 1) || 1, levelFor(xp)),
    carrots: num(p.carrots), wins: num(p.wins), runs: num(p.runs),
    best: num(p.best, num(Number(read('bvw.best')))), bestStage: num(p.bestStage, 1) || 1, bestTime: num(p.bestTime),
    best2: num(p.best2, num(Number(read(BEST_KEYS.best)))), chaosBest2: num(p.chaosBest2, num(Number(read(BEST_KEYS.chaosBest)))),
    eggs: list(p.eggs), awards: list(p.awards), used: list<CodeId>(p.used),
    chaosRuns: num(p.chaosRuns), chaosWins: num(p.chaosWins), chaosBest: num(p.chaosBest), trouble: list(p.trouble), annoyed: num(p.annoyed),
    hat: HATS.find((h) => h.id === p.hat && list(p.awards).includes(h.award))?.id ?? null,
    skin: skin('bunny', p.skin), wolfSkin: skin('wolf', p.wolfSkin),
    daily: p.daily?.date === dayOf() ? { date: p.daily.date, done: list(p.daily.done) } : { date: dayOf(), done: [] },
  }
}

export const useProfile = create<Profile>(load)
export const profile = () => useProfile.getState()
export const level = () => levelFor(profile().xp)
export const ownedSkins = (p = profile()) => SKINS.filter((s) => owns(s, { level: levelFor(p.xp), awards: p.awards, eggs: p.eggs }))
useProfile.subscribe((p) => save('bvw.profile', JSON.stringify(p)))
save('bvw.profile', JSON.stringify(profile()))
