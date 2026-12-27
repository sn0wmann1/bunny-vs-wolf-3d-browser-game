import { create } from 'zustand'
import { dayOf } from './profile'
import { read, save } from './store'

/** One finished, unassisted run. */
export interface Run { id: string; name: string; score: number; stage: number; carrots: number; won: boolean; time: number; at: number }

const KEEP = 100
const rank = (a: Run, b: Run) => b.score - a.score || a.at - b.at
const good = (r: Run) => r && typeof r.id === 'string' && typeof r.name === 'string' && [r.score, r.stage, r.carrots, r.time, r.at].every(Number.isFinite)

function load(): Run[] {
  try { return (JSON.parse(read('bvw.runs') ?? '[]') as Run[]).filter(good).sort(rank) } catch { return [] }
}

/**
 * The leaderboard. There is no server yet, so it ranks runs from this browser
 * only and the UI says so. A global board must validate scores server-side.
 */
export const useRuns = create<{ runs: Run[]; last: string | null }>(() => ({ runs: load(), last: null }))

export function addRun(run: Run) {
  const { runs } = useRuns.getState()
  if (run.score <= 0 || runs.some((r) => r.id === run.id)) return
  const all = [...runs, run].sort(rank)
  // Today's runs survive even when they miss the all-time list.
  const next = all.filter((r, i) => i < KEEP || dayOf(r.at) === dayOf()).slice(0, KEEP * 2)
  useRuns.setState({ runs: next, last: run.id })
  save('bvw.runs', JSON.stringify(next))
}

export const ranking = (runs: Run[], daily: boolean) => (daily ? runs.filter((r) => dayOf(r.at) === dayOf()) : runs).slice(0, KEEP)
