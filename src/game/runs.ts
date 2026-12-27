import { create } from 'zustand'
import type { Sent } from './global'
import { dayOf } from './profile'
import type { ChaosLevel } from './chaosData'
import { read, save, type Mode } from './store'

/** One finished, unassisted run. */
export interface Run { id: string; name: string; score: number; stage: number; carrots: number; won: boolean; time: number; at: number; mode: Mode; level: ChaosLevel }

const KEEP = 100
const rank = (a: Run, b: Run) => b.score - a.score || a.at - b.at
const good = (r: Run) => r && typeof r.id === 'string' && typeof r.name === 'string' && [r.score, r.stage, r.carrots, r.time, r.at].every(Number.isFinite)

function load(): Run[] {
  try { return (JSON.parse(read('bvw.runs') ?? '[]') as Run[]).filter(good).map((r) => ({ ...r, mode: r.mode === 'chaos' ? 'chaos' as const : 'normal' as const, level: r.level ?? 1 })).sort(rank) } catch { return [] }
}

/**
 * This browser's own leaderboard, always kept. The global one lives in
 * `global.ts` and only exists once a server has been configured.
 */
export const useRuns = create<{ runs: Run[]; last: string | null; /** What became of the last run online. */ sent: Sent | null }>(() => ({ runs: load(), last: null, sent: null }))

export function addRun(run: Run) {
  const { runs } = useRuns.getState()
  if (run.score <= 0 || runs.some((r) => r.id === run.id)) return
  const others = runs.filter((r) => r.mode !== run.mode)
  const all = [...runs.filter((r) => r.mode === run.mode), run].sort(rank)
  // Today's runs survive even when they miss the all-time list.
  const next = all.filter((r, i) => i < KEEP || dayOf(r.at) === dayOf()).slice(0, KEEP * 2).concat(others)
  useRuns.setState({ runs: next, last: run.id })
  save('bvw.runs', JSON.stringify(next))
}

export const ranking = (runs: Run[], daily: boolean, mode: Mode = 'normal') => runs.filter((r) => r.mode === mode && (!daily || dayOf(r.at) === dayOf())).sort(rank).slice(0, KEEP)
