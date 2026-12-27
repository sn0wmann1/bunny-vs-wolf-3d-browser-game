import { create } from 'zustand'
import { MAX_HEALTH, type Stage } from './config'

export type Phase = 'menu' | 'tutorial' | 'playing' | 'paused' | 'gameover' | 'victory'
export type InputMode = 'keyboard' | 'touch'
export type Quality = 'high' | 'medium' | 'low'

interface GameStore {
  ready: boolean
  phase: Phase
  health: number
  carrots: number
  growth: number
  stage: Stage
  score: number
  best: number
  combo: number
  wolfHp: number
  time: number
  muted: boolean
  inputMode: InputMode
  quality: Quality
  /** The secret winter map. Looks only: the rules never change. */
  snowland: boolean
  /** Stage-up banner; the id retriggers the CSS animation. */
  banner: { id: number; title: string; sub: string } | null
  set: (p: Partial<GameStore>) => void
}

function read(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
export function save(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* storage may be blocked */ }
}

const coarse = matchMedia('(pointer: coarse)').matches
const forced = new URLSearchParams(location.search).get('quality') as Quality | null
export const qualityLocked = forced === 'high' || forced === 'medium' || forced === 'low'

export const FRESH_RUN = {
  health: MAX_HEALTH, carrots: 0, growth: 0, stage: 1 as Stage, score: 0, combo: 0,
  wolfHp: 100, time: 0, banner: null,
}

export const useGame = create<GameStore>((set) => ({
  ready: false,
  phase: 'menu',
  ...FRESH_RUN,
  best: Number(read('bvw.best') ?? 0) || 0,
  muted: read('bvw.muted') === '1',
  inputMode: coarse ? 'touch' : 'keyboard',
  quality: qualityLocked ? forced! : coarse ? 'medium' : 'high',
  snowland: false,
  set,
}))

export const game = () => useGame.getState()
export const seenTutorial = () => read('bvw.tutorial') === '1'
