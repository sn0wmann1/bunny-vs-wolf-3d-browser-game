import type { ChaosLevel } from './chaosData'
import type { Run } from './runs'
import { read, save, type Mode } from './store'

/**
 * The online leaderboard. Optional: without both settings every call is a
 * no-op and the game uses the local board. The key is the public one; the
 * database only lets it call three checked functions (see supabase/migrations).
 */
const URL_ = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '')
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const online = !!URL_ && !!KEY

/** A made-up identity. Only its hash ever gets stored on the server. */
function secret(): string {
  let id = read('bvw.player')
  if (!id || id.length < 32) {
    id = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('')
    save('bvw.player', id)
  }
  return id
}

async function rpc<T>(fn: string, args: object): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers: { apikey: KEY!, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(8000),
  })
  if (!r.ok) throw new Error(`${fn}: ${r.status}`)
  return r.json() as Promise<T>
}

let ticket: Promise<string | null> = Promise.resolve(null)
/** Asks the server for a ticket as the run begins, so it can check the clock later. */
export function openRun(mode: Mode, level: ChaosLevel) {
  if (!online) return
  ticket = rpc<string>('start_run', { p_secret: secret(), p_mode: mode, p_level: mode === 'chaos' ? level : 0 }).catch(() => null)
}

export type Sent = 'sent' | 'rejected' | 'offline'
type Entry = Record<string, unknown>
const waiting = (): Entry[] => { try { return JSON.parse(read('bvw.unsent') ?? '[]') as Entry[] } catch { return [] } }

async function send(entry: Entry): Promise<Sent> {
  try { return (await rpc<{ ok: boolean }>('submit_run', { ...entry, p_secret: secret() })).ok ? 'sent' : 'rejected' } catch { return 'offline' }
}

/** Sends a finished, unassisted run. Kept for later if the connection dropped meanwhile. */
export async function sendRun(run: Run, golds: number): Promise<Sent> {
  const mine = ticket
  if (!online || run.score <= 0) return 'offline'
  const id = await mine
  if (!id) return 'offline'
  const entry = { p_run: id, p_name: run.name, p_score: run.score, p_carrots: run.carrots, p_golds: golds, p_stage: run.stage, p_seconds: run.time, p_won: run.won }
  const result = await send(entry)
  if (result === 'offline') save('bvw.unsent', JSON.stringify([...waiting(), entry].slice(-10)))
  return result
}

export type Row = Run & { place: number; you: boolean }
export async function fetchBoard(mode: Mode, daily: boolean): Promise<Row[]> {
  const queue = waiting()
  if (queue.length) {
    save('bvw.unsent', '[]')
    const kept: Entry[] = []
    for (const e of queue) if (await send(e) === 'offline') kept.push(e)
    if (kept.length) save('bvw.unsent', JSON.stringify([...kept, ...waiting()].slice(-10)))
  }
  const rows = await rpc<{ place: number; name: string; score: number; carrots: number; stage: number; seconds: number; won: boolean; level: number; finished_at: string; you: boolean }[]>('top_runs', { p_mode: mode, p_daily: daily, p_secret: secret() })
  return rows.map((r) => ({ id: `g${r.place}`, place: r.place, you: r.you, name: r.name, score: r.score, carrots: r.carrots, stage: r.stage, time: r.seconds, won: r.won, at: Date.parse(r.finished_at), mode, level: (r.level || 1) as ChaosLevel }))
}
