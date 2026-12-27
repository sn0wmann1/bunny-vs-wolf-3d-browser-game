import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

/** The Season 1 migration on a throwaway in-memory Postgres. Production is never contacted. */
const db = new PGlite()
const SQL = readFileSync('supabase/migrations/20261227000000_leaderboard.sql', 'utf8')
const A = 'a'.repeat(48)
const B = 'b'.repeat(48)
const one = async <T,>(sql: string, args: unknown[] = []) => Object.values((await db.query<Record<string, T>>(sql, args)).rows[0])[0]
type Reply = { ok: boolean; reason?: string }

async function ticket(who: string, ago = 120, mode = 'normal', level = 0) {
  const id = await one<string>('select start_run($1, $2, $3)', [who, mode, level])
  await db.query("update game_private.runs set started_at = now() - make_interval(secs => $2) where id = $1", [id, ago])
  return id
}
const submit = (id: string, who: string, o: { score?: number; carrots?: number; golds?: number; stage?: number; seconds?: number; won?: boolean; name?: string } = {}) =>
  one<Reply>('select submit_run($1, $2, $3, $4, $5, $6, $7::smallint, $8, $9)', [id, who, o.name ?? 'Bun', o.score ?? 3000, o.carrots ?? 10, o.golds ?? 1, o.stage ?? 2, o.seconds ?? 90, o.won ?? false])

beforeAll(async () => {
  await db.exec('create role anon; create role authenticated;')
  await db.exec(SQL)
  await db.exec(SQL) // Safe to run twice.
})
beforeEach(async () => { await db.exec('truncate game_private.runs') })
afterAll(() => db.close())

describe('Season 1 database', () => {
  it('accepts an honest run once', async () => {
    const id = await ticket(A)
    expect((await submit(id, A)).ok).toBe(true)
    expect((await submit(id, A)).reason).toBe('already submitted')
  })
  it('refuses tickets that are foreign or made up', async () => {
    expect((await submit(await ticket(A), B)).reason).toBe('unknown run')
    expect((await submit('00000000-0000-0000-0000-000000000000', A)).reason).toBe('unknown run')
  })
  it.each([
    ['too fast', { seconds: 90 }, 20], ['too many carrots', { carrots: 200, stage: 4 }, 120], ['too much gold', { golds: 9, stage: 3 }, 120],
    ['wrong size', { stage: 4 }, 120], ['wrong size', { won: true }, 120], ['too many points', { score: 999999 }, 120], ['bad numbers', { score: -5 }, 120],
  ])('refuses: %s', async (reason, claim, ago) => {
    expect((await submit(await ticket(A, ago), A, claim)).reason).toBe(reason)
  })
  it('stops issuing tickets after forty', async () => {
    for (let i = 0; i < 40; i++) await one('select start_run($1, $2, $3)', [A, 'normal', 0])
    await expect(one('select start_run($1, $2, $3)', [A, 'normal', 0])).rejects.toThrow()
  })
  it('shows each player once, cleans names and hides nothing private', async () => {
    await submit(await ticket(A), A, { score: 3000 })
    await submit(await ticket(B), B, { score: 5000, name: '<img src=x>' })
    await submit(await ticket(B), B, { score: 4000 })
    const { rows } = await db.query<Record<string, unknown>>("select * from top_runs('normal', false, $1)", [A])
    expect(rows.map((r) => [r.score, r.you])).toEqual([[5000, false], [3000, true]])
    expect(rows[0].name).not.toMatch(/[<>=]/)
    expect(Object.keys(rows[0])).not.toEqual(expect.arrayContaining(['player']))
    expect(Object.keys(rows[0])).not.toEqual(expect.arrayContaining(['origin']))
  })
  it('gives the public no direct access', async () => {
    await db.exec('set role anon')
    try {
      for (const q of ['select * from game_private.runs', 'update game_private.runs set score = 1', 'delete from game_private.runs']) await expect(db.exec(q)).rejects.toThrow(/permission denied/)
    } finally { await db.exec('reset role') }
  })
  /**
   * Not a feature: proof of why Season 2 must not reuse these functions. If this
   * ever fails because the server got stricter, update docs/anti-cheat.md.
   */
  it('KNOWN WEAKNESS: believes an invented win after six seconds', async () => {
    expect((await submit(await ticket(A, 6), A, { score: 22000, carrots: 18, golds: 4, stage: 4, seconds: 6, won: true })).ok).toBe(true)
  })
})
