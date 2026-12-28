import { bus } from './bus'
import { WAVES } from './config'
import { game, read, save, type Mode } from './store'

/** One finished run. Best runs live on this device only and are never sent anywhere. */
export interface BestRun { won: boolean; wave: number; level: number; time: number; carrots: number; at: number }
type Board = Record<Mode, BestRun[]>

/** Not one of the old score keys, which are deleted at every start. */
const KEY = 'bvw.top'
export const KEEP = 5

/** Winning comes first and a quick win beats a slow one. Without a win, getting further counts. */
const ORDER: Record<Mode, (a: BestRun, b: BestRun) => number> = {
  normal: (a, b) => +b.won - +a.won || (a.won ? a.time - b.time : b.wave - a.wave || b.carrots - a.carrots || a.time - b.time),
  chaos: (a, b) => +b.won - +a.won || (a.won ? b.level - a.level || a.time - b.time : b.time - a.time || b.level - a.level),
}

const whole = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
/** Saved data can be damaged or edited, so odd entries are dropped. */
const valid = (r: BestRun | null) => !!r && typeof r.won === 'boolean' && whole(r.wave, 1, WAVES.length) && whole(r.level, 1, 3)
  && whole(r.time, 0, 86400) && whole(r.carrots, 0, 99999) && whole(r.at, 0, 8.64e15)

let memory: Board = { normal: [], chaos: [] }
export function bestRuns(): Board {
  const raw = read(KEY)
  // Without storage the list still lasts until the page is closed.
  if (raw === null) return memory
  let saved: Partial<Record<Mode, unknown>> | null = null
  try { saved = JSON.parse(raw) } catch { /* damaged: start again */ }
  const list = (mode: Mode) => {
    const runs = saved?.[mode]
    return Array.isArray(runs) ? (runs as BestRun[]).filter(valid).sort(ORDER[mode]).slice(0, KEEP) : []
  }
  return { normal: list('normal'), chaos: list('chaos') }
}

let last: BestRun | null = null
let rank = 0
/** Place of the run that just ended, from 1, or 0 when it did not make the list. */
export const lastRank = () => rank
export const isLast = (r: BestRun) => !!last && r.at === last.at

export function installBest(): () => void {
  return bus.on('ended', ({ won }) => {
    const s = game()
    last = null
    rank = 0
    // Runs helped by a cheat code don't count.
    if (s.assisted) return
    const run: BestRun = { won, wave: s.wave, level: s.chaosLevel, time: Math.floor(s.time), carrots: s.carrots, at: Date.now() }
    const board = bestRuns()
    const list = [...board[s.mode], run].sort(ORDER[s.mode]).slice(0, KEEP)
    rank = list.indexOf(run) + 1
    if (!rank) return
    last = run
    const next = { ...board, [s.mode]: list }
    save(KEY, JSON.stringify(next))
    if (read(KEY) === null) memory = next
  })
}
