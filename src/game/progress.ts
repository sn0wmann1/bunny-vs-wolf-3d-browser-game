import { bus } from './bus'
import { CODES, MAX_LEVEL } from './codes'
import { MAX_HEALTH } from './config'
import { input } from './input'
import { dayOf, level, levelFor, profile, useProfile } from './profile'
import { addRun } from './runs'
import { game, useGame } from './store'
import { G } from '../sim/state'

export const EGGS: Record<string, { name: string; text: string }> = {
  snowland: { name: 'Snowland', text: 'You entered the oldest code of all.' },
  logo: { name: 'Disco logo', text: 'You poked the title until it partied.' },
  rabbit: { name: 'Pip the rabbit', text: 'You met the tiny rabbit beyond the fence.' },
  bigcarrot: { name: 'The hidden harvest', text: 'You found a carrot taller than the trees.' },
  ufo: { name: 'Close encounter', text: 'You stood in the beam. It tickled.' },
  dice: { name: 'High roller', text: 'You rolled the giant dice.' },
  dance: { name: 'Two left paws', text: 'You made the menu wolf dance.' },
  invisible: { name: 'Now you see me', text: 'You tickled the menu bunny until it vanished.' },
  moon: { name: 'Moonrise', text: 'You waited, and touched the moon.' },
  homerun: { name: 'Home run', text: 'You sent the beach ball over the fence.' },
  maker: { name: 'A note from the workshop', text: '“Stop poking the pause button and go play!”' },
  angel: { name: 'Snow angel', text: 'You flattened the wolf in Snowland. A secret ending!' },
}

export const AWARDS: Record<string, { name: string; text: string }> = {
  first: { name: 'First Carrot', text: 'Eat a carrot.' },
  giant: { name: 'Giant Bunny', text: 'Reach the third growth stage.' },
  slayer: { name: 'Wolf Slayer', text: 'Flatten the wolf.' },
  collector: { name: 'Carrot Collector', text: 'Eat 100 carrots in total.' },
  speed: { name: 'Speed Runner', text: 'Win in under 60 seconds.' },
  hunter: { name: 'Secret Hunter', text: 'Find 5 secrets.' },
  cheat: { name: 'Cheat Explorer', text: 'Try 5 different cheat codes.' },
  untouchable: { name: 'Untouchable', text: 'Win without a single bite.' },
}

interface Challenge { id: string; text: string; done: (r: typeof run) => boolean }
const CHALLENGES: Challenge[] = [
  { id: 'c15', text: 'Eat 15 carrots in one run', done: (r) => r.carrots >= 15 },
  { id: 'dodge', text: 'Dodge 5 pounces in one run', done: (r) => r.dodges >= 5 },
  { id: 'win', text: 'Win a run', done: (r) => r.won },
  { id: 'clean', text: 'Reach Giant Bunny without a bite', done: (r) => !r.hurt && game().stage >= 3 },
  { id: 'bonk', text: 'Trick the wolf into bonking scenery', done: (r) => r.bonks >= 1 },
  { id: 'combo', text: 'Reach a x5 combo', done: () => game().combo >= 5 },
  { id: 'live', text: 'Survive for 90 seconds', done: () => game().time >= 90 },
]
/** Three challenges a day, the same all day. */
export function todaysChallenges() {
  const seed = [...dayOf()].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)
  return [0, 1, 2].map((i) => CHALLENGES[(seed + i * 2) % CHALLENGES.length])
}

const XP = { carrot: 5, gold: 10, dodge: 6, win: 120, tick: 3, challenge: 60, egg: 75, award: 100 }
/** Ceilings per run, so no single trick can be farmed forever. */
const CAP = { carrots: 200, dodge: 60, survive: 72 }
const TICK = 5

const fresh = () => ({ id: '', carrots: 0, dodges: 0, bonks: 0, hurt: false, won: false, xp: { carrots: 0, dodge: 0, survive: 0 }, total: 0 })
let run = fresh()
let pauses: number[] = []

/** Assisted runs still play normally, but earn nothing. */
const fair = () => game().phase !== 'menu' && !game().assisted

function gain(n: number, label: string) {
  if (n <= 0) return
  const before = level()
  useProfile.setState((p) => ({ xp: p.xp + n }))
  run.total += n
  bus.emit('xp', { n, label })
  if (level() > before) offerReward()
}
function capped(kind: keyof typeof CAP, n: number, label: string) {
  const got = Math.min(n, CAP[kind] - run.xp[kind])
  run.xp[kind] += got
  gain(got, label)
}

/** Shows the next uncelebrated level, pausing the run if one is on. */
export function offerReward() {
  const p = profile()
  if (game().reward || p.shown >= levelFor(p.xp)) return
  if (game().phase === 'playing') { input.clear(); game().set({ phase: 'paused', resume: true }) }
  game().set({ reward: p.shown + 1 })
  bus.emit('levelUp', {})
}
export function acceptReward() {
  const { reward, resume, set } = game()
  if (!reward) return
  useProfile.setState((p) => ({ shown: Math.max(p.shown, reward) }))
  set({ reward: null })
  offerReward()
  if (game().reward || !resume) return
  // A breath to find your feet again after the interruption.
  G.bunny.invuln = Math.max(G.bunny.invuln, 1)
  input.clear()
  set({ phase: 'playing', resume: false })
}

export function findEgg(id: string) {
  if (!EGGS[id] || profile().eggs.includes(id)) return false
  useProfile.setState((p) => ({ eggs: [...p.eggs, id] }))
  bus.emit('egg', { id })
  bus.emit('notice', { title: EGGS[id].name, sub: `Secret found! +${XP.egg} XP`, tone: 'egg' })
  gain(XP.egg, 'Secret')
  if (profile().eggs.length >= 5) award('hunter')
  return true
}
export function award(id: string) {
  if (!AWARDS[id] || profile().awards.includes(id)) return
  useProfile.setState((p) => ({ awards: [...p.awards, id] }))
  bus.emit('notice', { title: AWARDS[id].name, sub: `Achievement unlocked! +${XP.award} XP`, tone: 'award' })
  gain(XP.award, 'Achievement')
}

function checkChallenges() {
  const today = dayOf()
  if (profile().daily.date !== today) useProfile.setState({ daily: { date: today, done: [] } })
  for (const c of todaysChallenges()) {
    if (profile().daily.done.includes(c.id) || !c.done(run)) continue
    useProfile.setState((p) => ({ daily: { date: today, done: [...p.daily.done, c.id] } }))
    bus.emit('notice', { title: 'Challenge done', sub: `${c.text}. +${XP.challenge} XP`, tone: 'award' })
    gain(XP.challenge, 'Challenge')
  }
}

export const runXp = () => run.total
export const nextUnlock = () => (level() < MAX_LEVEL ? CODES[level()] : null)

export function installProgress(): () => void {
  const offs = [
    bus.on('reset', () => {
      run = fresh()
      run.id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      game().set({ resume: false })
    }),
    bus.on('collect', ({ gold }) => {
      if (!fair()) return
      run.carrots++
      useProfile.setState((p) => ({ carrots: p.carrots + 1 }))
      capped('carrots', gold ? XP.gold : XP.carrot, 'Carrot')
      award('first')
      if (profile().carrots >= 100) award('collector')
      if (game().stage >= 3) award('giant')
      checkChallenges()
    }),
    bus.on('dodge', () => { if (fair()) { run.dodges++; capped('dodge', XP.dodge, 'Escape'); checkChallenges() } }),
    bus.on('bonk', () => { if (fair()) { run.bonks++; checkChallenges() } }),
    bus.on('hurt', () => { run.hurt = true }),
    bus.on('ended', ({ won, score }) => {
      if (won && game().snowland) findEgg('angel')
      if (!fair()) return
      run.won = won
      const s = game()
      useProfile.setState((p) => ({
        runs: p.runs + 1, wins: p.wins + (won ? 1 : 0), best: Math.max(p.best, score),
        bestStage: Math.max(p.bestStage, s.stage), bestTime: Math.max(p.bestTime, s.time),
      }))
      addRun({ id: run.id, name: profile().nick, score, stage: s.stage, carrots: s.carrots, won, time: s.time, at: Date.now() })
      if (won) {
        gain(XP.win, 'Wolf defeated')
        award('slayer')
        if (s.time < 60) award('speed')
        if (!run.hurt && s.health === MAX_HEALTH) award('untouchable')
      }
      checkChallenges()
    }),
    // Five pauses in quick succession.
    useGame.subscribe((s, p) => {
      if (p.phase !== 'playing' || s.phase !== 'paused' || s.reward || s.resume) return
      pauses = [...pauses.filter((t) => performance.now() - t < 12000), performance.now()]
      if (pauses.length >= 5) { pauses = []; findEgg('maker') }
    }),
    bus.on('snowland', () => { if (!game().fx.includes('SNOWLAND')) findEgg('snowland') }),
    useGame.subscribe((s, p) => {
      if (s.time > p.time && s.time % TICK === 0 && s.phase === 'playing' && fair()) { capped('survive', XP.tick, 'Survival'); checkChallenges() }
    }),
  ]
  // A reward earned just before the page was closed still gets its moment.
  offerReward()
  return () => offs.forEach((f) => f())
}
