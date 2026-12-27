import type { ChaosLevel } from './chaosData'
import type { Run } from './runs'
import { read, type Mode } from './store'

/**
 * The online leaderboard, now a read-only view of Season 1.
 *
 * Nothing is sent. The Season 1 server functions believe whatever totals they are
 * given, so Season 2 stays on this device until a server can check a run for
 * itself. See docs/anti-cheat.md before adding any kind of submission here.
 *
 * Without both settings the game only uses the local board. The key is the
 * public one.
 */
const URL_ = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '')
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const online = !!URL_ && !!KEY

/** The Season 1 identity, if this browser has one. It marks which rows are yours. */
const secret = () => { const id = read('bvw.player'); return id && id.length >= 32 ? id : null }

export type Row = Run & { place: number; you: boolean }
export async function fetchBoard(mode: Mode, daily: boolean): Promise<Row[]> {
  const r = await fetch(`${URL_}/rest/v1/rpc/top_runs`, {
    method: 'POST', headers: { apikey: KEY!, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_mode: mode, p_daily: daily, p_secret: secret() }), signal: AbortSignal.timeout(8000),
  })
  if (!r.ok) throw new Error(`top_runs: ${r.status}`)
  const rows = await r.json() as { place: number; name: string; score: number; carrots: number; stage: number; seconds: number; won: boolean; level: number; finished_at: string; you: boolean }[]
  return rows.map((r) => ({ id: `g${r.place}`, place: r.place, you: r.you, name: r.name, score: r.score, carrots: r.carrots, stage: r.stage, time: r.seconds, won: r.won, at: Date.parse(r.finished_at), mode, level: (r.level || 1) as ChaosLevel }))
}
