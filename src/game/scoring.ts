/**
 * Season 2 scoring. Any win beats any loss, and a fast, clean win beats a slow one.
 *
 * Pure numbers on purpose: no browser, store or 3D imports, so a server can one
 * day run this same file on a run it has checked for itself.
 */
export const SEASON = 2

/** From here on a run carries on just for fun. */
export const RANKED_SECONDS = 600

export const POINTS = {
  growth: 60, comboMax: 3, growthMax: 3500,
  dodge: 40, dodges: 15,
  bonk: 120, bonks: 6,
  win: 5000,
  perSecond: 40, par: 180,
  clean: [1500, 1000, 500],
  event: 50, events: 10,
  boss: 1000,
} as const

/** What scoring needs to remember about a run. */
export interface Tally { growth: number; dodges: number; bonks: number; bites: number; events: number; boss: boolean }
export const freshTally = (): Tally => ({ growth: 0, dodges: 0, bonks: 0, bites: 0, events: 0, boss: false })

const skill = (r: Tally) => Math.min(r.dodges, POINTS.dodges) * POINTS.dodge + Math.min(r.bonks, POINTS.bonks) * POINTS.bonk
const growth = (r: Tally) => Math.min(POINTS.growthMax, Math.max(0, r.growth))

/** Points for growing. `gained` is 0 for a Bunny Boss, who is already full size. */
export const growthPoints = (gained: number, combo: number) => gained * POINTS.growth * Math.min(combo, POINTS.comboMax)

/** The score while playing, and the final one after a loss. At most 4,820, so always under a win. */
export const runningScore = (r: Tally) => growth(r) + skill(r)

export interface WinParts { win: number; run: number; speed: number; clean: number; chaos: number; mult: number; total: number }
/** Chaos extras and the multiplier are for winners only, or a hard loss could beat an easy win. */
export function winScore(r: Tally, seconds: number, mult = 1): WinParts {
  const run = runningScore(r)
  const speed = Math.round(Math.max(0, POINTS.par - Math.max(0, seconds)) * POINTS.perSecond)
  const clean = POINTS.clean[r.bites] ?? 0
  const chaos = Math.min(r.events, POINTS.events) * POINTS.event + (r.boss ? POINTS.boss : 0)
  return { win: POINTS.win, run, speed, clean, chaos, mult, total: Math.round((POINTS.win + run + speed + clean + chaos) * mult) }
}

export const ranked = (seconds: number) => seconds < RANKED_SECONDS
