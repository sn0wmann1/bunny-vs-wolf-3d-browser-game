import { create } from 'zustand'
import type { ChaosId, ChaosLevel } from './chaosData'
import type { CodeId } from './codes'
import { MAX_HEALTH, type Stage } from './config'
import type { PowerId } from './powers'

export type Lang = 'en' | 'ckb' | 'bad'
export type Phase = 'menu' | 'tutorial' | 'playing' | 'paused' | 'gameover' | 'victory'
export type InputMode = 'keyboard' | 'touch'
export type Page = 'best' | 'codes' | 'awards' | 'secrets' | 'profile' | 'settings'
export type Mode = 'normal' | 'chaos'
export type Quality = 'high' | 'medium' | 'low'

interface GameStore {
  ready: boolean
  phase: Phase
  health: number
  carrots: number
  growth: number
  stage: Stage
  combo: number
  /** Normal Mode: the wave being fought, and each of its wolves' health, 0-1. */
  wave: number
  pack: number[]
  /** Super powers in effect, and carrots eaten towards the next gift. */
  powers: PowerId[]
  charge: number
  time: number
  muted: boolean
  inputMode: InputMode
  quality: Quality
  /** The secret winter map. Looks only: the rules never change. */
  snowland: boolean
  /** Cheat codes in effect, and those lined up for the next run. */
  fx: CodeId[]
  armed: CodeId[]
  /** A code was used in this run, so it earns no XP. */
  assisted: boolean
  /** Which page of the handbook is open, over the menu or pause screen. */
  page: Page | null
  /** Chaos Mode is a separate game: its own events and records. */
  mode: Mode
  chaosLevel: ChaosLevel
  chaosMenu: boolean
  /** The introduction is open, on the way to this mode. */
  intro: Mode | null
  lang: Lang
  chaos: ChaosId[]
  fakeWin: boolean
  /** The angry developer's remaining patience, while they are here. */
  patience: number | null
  /** Gentler visuals: no spinning, glitching or fast colour changes. */
  calm: boolean
  /** How cross the settings page is, 0-6. */
  anger: number
  /** Stage-up banner; the id retriggers the CSS animation. */
  banner: { id: number; title: string; sub: string } | null
  set: (p: Partial<GameStore>) => void
}

export function read(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
export function save(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* storage may be blocked */ }
}

/** Saved choice first, then what the browser asks for. */
function firstLang(): Lang {
  const saved = read('bvw.lang')
  if (saved === 'en' || saved === 'ckb' || saved === 'bad') return saved
  return /^(ckb|ku-(arab|iq|ir))/i.test(navigator.language) ? 'ckb' : 'en'
}

const coarse = matchMedia('(pointer: coarse)').matches
const forced = new URLSearchParams(location.search).get('quality') as Quality | null
export const qualityLocked = forced === 'high' || forced === 'medium' || forced === 'low'

/**
 * There are no scores in this test version, and the ones earlier versions saved
 * on this device are deleted. Best runs (best.ts), levels, awards and skins stay.
 */
const OLD_SCORES = ['bvw.best', 'bvw.chaosBest', 'bvw.runs', 'bvw.unsent', 'bvw.s2.best', 'bvw.s2.chaosBest', 'bvw.s2.runs']
try { OLD_SCORES.forEach((k) => localStorage.removeItem(k)) } catch { /* storage may be blocked */ }

export const FRESH_RUN = {
  health: MAX_HEALTH, carrots: 0, growth: 0, stage: 1 as Stage, combo: 0,
  wave: 1, pack: [1], powers: [] as PowerId[], charge: 0, time: 0, banner: null, chaos: [] as ChaosId[], fakeWin: false, patience: null,
}

export const useGame = create<GameStore>((set) => ({
  ready: false,
  phase: 'menu',
  ...FRESH_RUN,
  mode: 'normal',
  chaosLevel: (Math.min(3, Math.max(1, Number(read('bvw.chaosLevel')) || 1)) as ChaosLevel),
  chaosMenu: false,
  intro: null,
  lang: firstLang(),
  anger: 0,
  calm: (read('bvw.calm') ?? (matchMedia('(prefers-reduced-motion: reduce)').matches ? '1' : '0')) === '1',
  muted: read('bvw.muted') === '1',
  inputMode: coarse ? 'touch' : 'keyboard',
  quality: qualityLocked ? forced! : coarse ? 'medium' : 'high',
  snowland: false,
  fx: [],
  armed: [],
  assisted: false,
  page: null,
  set,
}))

export const game = () => useGame.getState()
export const seenIntro = () => read('bvw.intro') === '1'
export const finishIntro = () => { save('bvw.intro', '1'); game().set({ intro: null }) }
export const seenTutorial = () => read('bvw.tutorial') === '1'
