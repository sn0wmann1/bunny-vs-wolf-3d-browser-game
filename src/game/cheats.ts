import { t } from './lang'
import { bus } from './bus'
import { CODES, codeOf, type Code, type CodeId } from './codes'
import { STAGES, stageFor, type Stage } from './config'
import { level, profile, useProfile } from './profile'
import { award } from './progress'
import { game } from './store'
import { growTo } from '../sim/combat'
import { sproutExtra } from '../sim/carrots'
import { G, foes } from '../sim/state'

export const unlocked = (c: Code) => c.level <= level()
export const isOn = (id: CodeId) => game().fx.includes(id)
const inRun = () => game().phase === 'playing' || game().phase === 'paused'

const say = (title: string, sub: string, tone: 'cheat' | 'locked' = 'cheat') => bus.emit('notice', { title, sub, tone })
const setFx = (id: CodeId, on: boolean) => game().set({ fx: on ? [...game().fx.filter((x) => x !== id), id] : game().fx.filter((x) => x !== id) })

/** Uses a code by name. The only way in, whichever screen it came from. */
export function activate(id: string): boolean {
  const c = codeOf(id)
  if (!c) return false
  if (!unlocked(c)) {
    bus.emit('denied', {})
    say(t('Locked'), t('That page opens at level {n}.', { n: c.level }), 'locked')
    return false
  }
  if (c.kind === 'toggle') return toggle(c)
  if (!inRun()) {
    // Off the field, line it up for the next run instead.
    const armed = game().armed.includes(c.id)
    game().set({ armed: armed ? game().armed.filter((x) => x !== c.id) : [...game().armed, c.id] })
    bus.emit('ui', {})
    say(c.id, t(armed ? 'Taken off the next run.' : 'Ready. It starts with your next run.'))
    return true
  }
  const wait = G.cool[c.id] ?? 0
  if (wait > 0 || isOn(c.id)) {
    bus.emit('denied', {})
    say(c.id, isOn(c.id) ? t('Already running!') : t('Recharging: {n}s', { n: Math.ceil(wait) }), 'locked')
    return false
  }
  if (c.id === 'BIGBUNNY' && game().stage === 4) {
    bus.emit('denied', {})
    say(c.id, t('You are as big as bunnies get.'), 'locked')
    return false
  }
  begin(c)
  return true
}

function toggle(c: Code) {
  const on = !isOn(c.id)
  if (c.id === 'SNOWLAND') {
    // Shares the secret map, which may already be out.
    setFx(c.id, on)
    if (game().snowland !== on) { game().set({ snowland: on }); bus.emit('snowland', { on }) }
  } else setFx(c.id, on)
  if (on) start(c)
  else { bus.emit('ui', {}); say(c.id, t('Switched off.')) }
  return true
}

function begin(c: Code) {
  G.cool[c.id] = c.cooldown + c.dur
  if (c.kind === 'timed') { G.left[c.id] = c.dur; setFx(c.id, true) }
  start(c)
  const b = G.bunny
  switch (c.id) {
    case 'CARROTS': sproutExtra(8, 6); break
    case 'BIGBUNNY': growTo(STAGES[(stageFor(game().growth) + 1) as Stage].need); break
    case 'GOLDENCARROT': for (const k of G.carrots) { k.gold = true; bus.emit('sprout', k) } break
    case 'SHADOWBUNNY': G.decoy = { x: b.x, z: b.z }; break
    case 'WOLFDANCE': case 'FROZENWORLD': case 'SECRETWOLF':
      // Call off any attack already under way.
      for (const w of foes()) Object.assign(w, { state: 'chase', t: 0, y: 0 })
      break
  }
}

/** Shared fanfare and bookkeeping for every activation. */
function start(c: Code) {
  if (inRun()) game().set({ assisted: true })
  if (!profile().used.includes(c.id)) useProfile.setState((p) => ({ used: [...p.used, c.id] }))
  bus.emit('cheat', { id: c.id, x: G.bunny.x, z: G.bunny.z })
  say(c.id, c.kind === 'timed' ? `${t(c.desc)} ${t('{n}s', { n: c.dur })}` : t(c.desc))
  if (profile().used.length >= 5) award('cheat')
}

/** Called once a run has been set up: applies anything lined up on the menu. */
export function beginRunCheats() {
  const { armed, set } = game()
  set({ assisted: game().fx.length > 0, armed: [] })
  for (const id of armed) begin(codeOf(id)!)
}

/** Temporary effects never outlive their run. */
export function clearTimed() {
  G.left = {}
  G.cool = {}
  game().set({ fx: game().fx.filter((id) => codeOf(id)!.kind === 'toggle') })
}

let drip = 0
export function tickCheats(dt: number) {
  for (const k of Object.keys(G.cool) as CodeId[]) if ((G.cool[k]! -= dt) <= 0) delete G.cool[k]
  for (const k of Object.keys(G.left) as CodeId[]) {
    if ((G.left[k]! -= dt) > 0) continue
    delete G.left[k]
    setFx(k, false)
    bus.emit('fxEnd', { id: k })
  }
  if (isOn('CARROTSTORM') && (drip -= dt) <= 0) { drip = 0.35; sproutExtra(1, 9) }
}

/** Typing a code anywhere. Runs before the game's own keys. */
export function installCodes(): () => void {
  let typed = ''
  let last = 0
  let pending = 0
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
    if (!/^Key[A-Z]$/.test(e.code)) { typed = ''; return }
    const now = performance.now()
    typed = ((now - last > 2000 ? '' : typed) + (/^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : e.code[3])).slice(-14)
    last = now
    clearTimeout(pending)
    // P normally pauses, but not in the middle of BUNNYPOWER.
    if (typed.endsWith('P') && CODES.some((c) => { for (let n = c.id.length; n > 2; n--) if (typed.endsWith(c.id.slice(0, n))) return true; return false })) e.stopImmediatePropagation()
    const hit = CODES.filter((c) => typed.endsWith(c.id)).sort((a, b) => b.id.length - a.id.length)[0]
    if (!hit) return
    const fire = () => { typed = ''; activate(hit.id) }
    // CARROTS might still become CARROTSTORM.
    if (CODES.some((c) => c !== hit && c.id.startsWith(hit.id) && unlocked(c))) pending = window.setTimeout(fire, 700)
    else fire()
  }
  addEventListener('keydown', onKey, true)
  return () => { clearTimeout(pending); removeEventListener('keydown', onKey, true) }
}
