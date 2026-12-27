import { create } from 'zustand'
import { dayOf } from './profile'
import type { ChaosLevel } from './chaosData'
import { read, save, type Mode } from './store'

/** One finished, unassisted run. */
export interface Run { id: string; name: string; score: number; stage: number; carrots: number; won: boolean; time: number; at: number; mode: Mode; level: ChaosLevel }
export type Season = 1 | 2

const KEEP = 100
/** Season 1 broke ties by date; Season 2 by speed. */
const rank = (season: Season) => (a: Run, b: Run) => b.score - a.score || (season === 2 ? a.time - b.time : 0) || a.at - b.at
const good = (r: Run) => r && typeof r.id === 'string' && typeof r.name === 'string' && [r.score, r.stage, r.carrots, r.time, r.at].every(Number.isFinite)

function load(key: string, season: Season): Run[] {
  try { return (JSON.parse(read(key) ?? '[]') as Run[]).filter(good).map((r) => ({ ...r, mode: r.mode === 'chaos' ? 'chaos' as const : 'normal' as const, level: r.level ?? 1 })).sort(rank(season)) } catch { return [] }
}

/**
 * This browser's own leaderboard. Season 1 scores cannot be compared with
 * Season 2's, so they stay in their old place and nothing here writes to it.
 */
export const useRuns = create<{ runs: Run[]; season1: readonly Run[]; last: string | null }>(() => ({ runs: load('bvw.s2.runs', 2), season1: load('bvw.runs', 1), last: null }))

export function addRun(run: Run) {
  const { runs } = useRuns.getState()
  if (run.score <= 0 || runs.some((r) => r.id === run.id)) return
  const others = runs.filter((r) => r.mode !== run.mode)
  const all = [...runs.filter((r) => r.mode === run.mode), run].sort(rank(2))
  // Today's runs survive even when they miss the all-time list.
  const next = all.filter((r, i) => i < KEEP || dayOf(r.at) === dayOf()).slice(0, KEEP * 2).concat(others)
  useRuns.setState({ runs: next, last: run.id })
  save('bvw.s2.runs', JSON.stringify(next))
}

export const ranking = (runs: readonly Run[], daily: boolean, mode: Mode = 'normal', season: Season = 2) => runs.filter((r) => r.mode === mode && (!daily || dayOf(r.at) === dayOf())).sort(rank(season)).slice(0, KEEP)
