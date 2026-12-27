import { t } from './lang'
import { G } from '../sim/state'
import { bus } from './bus'
import { LINES, type LineKind } from './chaosData'
import { game, useGame } from './store'

const left = new Map<LineKind, string[]>()
/** Draws without repeats until a list runs dry. */
function draw(kind: LineKind) {
  let bag = left.get(kind)
  if (!bag?.length) left.set(kind, (bag = [...LINES[kind]].sort(() => Math.random() - 0.5)))
  return bag.pop()!
}

let quietUntil = 0
/** Big moments always get a remark; small ones only when nothing was just said. */
function say(kind: LineKind, big = false, chance = 1) {
  const now = performance.now()
  if (game().mode !== 'chaos' || (!big && (now < quietUntil || Math.random() > chance))) return
  quietUntil = now + (big ? 4200 : 5200)
  bus.emit('narrate', { text: t(draw(kind)) })
}

/** The game's own voice. Only speaks in Chaos Mode, and never kindly. */
export function installNarrator(): () => void {
  let still = 0
  const idle = setInterval(() => {
    if (game().phase !== 'playing' || game().fakeWin) { still = 0; return }
    still = Math.hypot(G.bunny.vx, G.bunny.vz) < 0.4 && G.time > 4 ? still + 1 : 0
    if (still >= 5) { still = 0; say('idle') }
  }, 1000)
  const offs = [
    bus.on('begin', () => { quietUntil = 0; setTimeout(() => { if (game().phase === 'playing') say('start', true) }, 700) }),
    bus.on('hurt', () => (game().health === 1 ? say('last', true) : say('hurt', false, 0.8))),
    bus.on('collect', ({ gold }) => say(gold ? 'gold' : 'carrot', false, gold ? 0.8 : 0.16)),
    bus.on('dodge', () => say('dodge', false, 0.6)),
    bus.on('bonk', () => say('bonk', false, 0.8)),
    bus.on('stage', ({ stage }) => { if (stage > 1) say('stage', false, 0.8) }),
    bus.on('hitWolf', () => say('hit', false, 0.35)),
    bus.on('chaosEnd', ({ id }) => { if (id !== 'FAKEWIN') say('survived', false, 0.55) }),
    bus.on('burn', () => say('burn', true)),
    bus.on('traitor', () => say('traitor', true)),
    bus.on('fooled', ({ clicked }) => say(clicked ? 'gullible' : 'fake', true)),
    bus.on('boss', ({ on, won }) => { if (on) say('boss', true); else if (won) say('bossOut', true) }),
    bus.on('bossTaunt', ({ wolf }) => say(wolf ? 'bossWolf' : 'bossMiss', wolf, 0.5)),
    bus.on('ended', ({ won }) => say(won ? 'win' : 'lose', true)),
    useGame.subscribe((s, p) => {
      if (s.reward || s.resume || p.resume) return
      if (s.phase === 'paused' && p.phase === 'playing') say('pause', true)
      if (s.phase === 'playing' && p.phase === 'paused') say('resume', false, 0.7)
    }),
  ]
  return () => { clearInterval(idle); offs.forEach((f) => f()) }
}
