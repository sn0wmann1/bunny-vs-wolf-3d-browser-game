import { t } from './lang'
import { bus } from './bus'
import { CODES, MAX_LEVEL } from './codes'
import { MAX_HEALTH } from './config'
import { input } from './input'
import { dayOf, level, levelFor, profile, useProfile, ownedSkins } from './profile'
import { EVENTS } from './chaosData'
import { openRun, sendRun } from './global'
import { addRun, useRuns } from './runs'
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
  gold: { name: 'The golden carrot', text: 'You bit into solid gold. Teeth intact.' },
  annoy: { name: 'Do not annoy the game', text: 'You annoyed the game.' },
  angel: { name: 'Snow angel', text: 'You flattened the wolf in Snowland. A secret ending!' },
}

export const AWARDS: Record<string, { name: string; text: string; chaos?: boolean }> = {
  first: { name: 'First Carrot', text: 'Eat a carrot.' },
  giant: { name: 'Giant Bunny', text: 'Reach the third growth stage.' },
  slayer: { name: 'Wolf Slayer', text: 'Flatten the wolf.' },
  collector: { name: 'Carrot Collector', text: 'Eat 100 carrots in total.' },
  speed: { name: 'Speed Runner', text: 'Win in under 60 seconds.' },
  hunter: { name: 'Secret Hunter', text: 'Find 5 secrets.' },
  cheat: { name: 'Cheat Explorer', text: 'Try 5 different cheat codes.' },
  untouchable: { name: 'Untouchable', text: 'Win without a single bite.' },
  coping: { name: 'Barely Coping', text: 'Last 60 seconds in Chaos Mode.', chaos: true },
  seenall: { name: 'Seen It All', text: 'Meet every kind of chaos.', chaos: true },
  gullible: { name: 'Gullible', text: 'Claim a prize that was never yours.', chaos: true },
  floor: { name: 'Floor Inspector', text: 'Get through the lava without a burn.', chaos: true },
  chaoswin: { name: 'Certified Chaos', text: 'Flatten the wolf in Chaos Mode.', chaos: true },
  hr: { name: 'HR Complaint', text: 'Make the developer quit.', chaos: true },
  uninstall: { name: 'Still Installed', text: 'Win on the hardest chaos setting.', chaos: true },
  menace: { name: 'Repeat Offender', text: 'Ignore a very clear instruction.', chaos: true },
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

const XP = { carrot: 5, gold: 10, dodge: 6, win: 120, tick: 3, challenge: 60, egg: 75, award: 100, trouble: 8 }
/** Ceilings per run, so no single trick can be farmed forever. */
const CAP = { carrots: 200, dodge: 60, survive: 72, trouble: 64 }
const TICK = 5

const fresh = () => ({ id: '', carrots: 0, golds: 0, dodges: 0, bonks: 0, hurt: false, won: false, xp: { carrots: 0, dodge: 0, survive: 0, trouble: 0 }, total: 0 })
let run = fresh()
let pauses: number[] = []

/** Assisted runs still play normally, but earn nothing. */
const fair = () => game().phase !== 'menu' && !game().assisted
const chaotic = () => game().mode === 'chaos'
/** Normal-mode records, awards and challenges stay out of Chaos Mode. */
const classic = () => fair() && !chaotic()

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
  bus.emit('notice', { title: t(EGGS[id].name), sub: t('Secret found! +{n} XP', { n: XP.egg }), tone: 'egg' })
  gain(XP.egg, 'Secret')
  if (profile().eggs.length >= 5) award('hunter')
  return true
}
export function award(id: string) {
  if (!AWARDS[id] || profile().awards.includes(id)) return
  useProfile.setState((p) => ({ awards: [...p.awards, id] }))
  bus.emit('notice', { title: t(AWARDS[id].name), sub: t('Achievement unlocked! +{n} XP', { n: XP.award }), tone: 'award' })
  gain(XP.award, 'Achievement')
}

function checkChallenges() {
  if (!classic()) return
  const today = dayOf()
  if (profile().daily.date !== today) useProfile.setState({ daily: { date: today, done: [] } })
  for (const c of todaysChallenges()) {
    if (profile().daily.done.includes(c.id) || !c.done(run)) continue
    useProfile.setState((p) => ({ daily: { date: today, done: [...p.daily.done, c.id] } }))
    bus.emit('notice', { title: t('Challenge done'), sub: t(`${t(c.text)}. +${XP.challenge} XP`), tone: 'award' })
    gain(XP.challenge, 'Challenge')
  }
}

export const runXp = () => run.total
export const nextUnlock = () => (level() < MAX_LEVEL ? CODES[level()] : null)

export function installProgress(): () => void {
  const offs = [
    useProfile.subscribe((p, was) => {
      if (p.xp === was.xp && p.eggs === was.eggs && p.awards === was.awards) return
      const had = ownedSkins(was)
      for (const s of ownedSkins(p)) if (!had.includes(s)) bus.emit('notice', { title: t(s.name), sub: t(s.who === 'bunny' ? 'New bunny skin! Wear it from your profile' : 'New wolf skin! Wear it from your profile'), tone: 'award' })
    }),
    bus.on('reset', () => {
      run = fresh()
      run.id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      game().set({ resume: false })
      useRuns.setState({ sent: null })
    }),
    bus.on('begin', () => { if (!game().assisted) openRun(game().mode, game().chaosLevel) }),
    bus.on('collect', ({ gold }) => {
      if (!fair()) return
      run.carrots++
      if (gold) { run.golds++; findEgg('gold') }
      useProfile.setState((p) => ({ carrots: p.carrots + 1 }))
      capped('carrots', gold ? XP.gold : XP.carrot, 'Carrot')
      if (!classic()) return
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
      const entry = { id: run.id, name: profile().nick, score, stage: s.stage, carrots: s.carrots, won, time: s.time, at: Date.now(), mode: s.mode, level: s.chaosLevel }
      addRun(entry)
      useRuns.setState({ sent: null })
      const id = run.id
      void sendRun(entry, run.golds).then((sent) => { if (run.id === id) useRuns.setState({ sent }) })
      if (won) gain(XP.win, 'Wolf defeated')
      if (chaotic()) {
        useProfile.setState((p) => ({ chaosRuns: p.chaosRuns + 1, chaosWins: p.chaosWins + (won ? 1 : 0), chaosBest: Math.max(p.chaosBest, score) }))
        if (won) award('chaoswin')
        if (won && s.chaosLevel === 3) award('uninstall')
        return
      }
      useProfile.setState((p) => ({
        runs: p.runs + 1, wins: p.wins + (won ? 1 : 0), best: Math.max(p.best, score),
        bestStage: Math.max(p.bestStage, s.stage), bestTime: Math.max(p.bestTime, s.time),
      }))
      if (won) {
        award('slayer')
        if (s.time < 60) award('speed')
        if (!run.hurt && s.health === MAX_HEALTH) award('untouchable')
      }
      checkChallenges()
    }),
    bus.on('chaos', ({ id }) => {
      if (!fair() || profile().trouble.includes(id)) return
      useProfile.setState((p) => ({ trouble: [...p.trouble, id] }))
      // Calm effects leave a couple out, which should not cost anyone the award.
      if (EVENTS.every((e) => profile().trouble.includes(e.id) || (e.wild && game().calm))) award('seenall')
    }),
    bus.on('chaosEnd', ({ id, clean }) => {
      if (!fair() || game().phase !== 'playing') return
      if (id !== 'FAKEWIN') capped('trouble', XP.trouble, 'Chaos survived')
      if (clean) award('floor')
    }),
    bus.on('fooled', ({ clicked }) => { if (clicked && fair()) award('gullible') }),
    bus.on('boss', ({ won }) => { if (won && fair()) award('hr') }),
    // Five pauses in quick succession.
    useGame.subscribe((s, p) => {
      if (p.phase !== 'playing' || s.phase !== 'paused' || s.reward || s.resume) return
      pauses = [...pauses.filter((t) => performance.now() - t < 12000), performance.now()]
      if (pauses.length >= 5) { pauses = []; findEgg('maker') }
    }),
    bus.on('snowland', () => { if (!game().fx.includes('SNOWLAND')) findEgg('snowland') }),
    useGame.subscribe((s, p) => {
      if (s.time > p.time && s.time % TICK === 0 && s.phase === 'playing' && fair()) { capped('survive', XP.tick, 'Survival'); checkChallenges(); if (chaotic() && s.time >= 60) award('coping') }
    }),
  ]
  // A reward earned just before the page was closed still gets its moment.
  offerReward()
  return () => offs.forEach((f) => f())
}
