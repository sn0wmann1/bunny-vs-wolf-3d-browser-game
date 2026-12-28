import { t } from '../game/lang'
import { bus, type FloatKind } from '../game/bus'
import { BOSS_HEALS, BUNNY, MAX_HEALTH, STAGES, WOLF, scaleFor, stageFor } from '../game/config'
import { isFree } from '../game/layout'
import { game } from '../game/store'
import { betrayed } from './chaos'
import { breakShield, chargeGift } from './powers'
import { G, foes, type Wolf, type WolfState } from './state'
import { clearWave, lastWave, showPack } from './waves'

/** A short shout that floats up from a spot. */
export function shout(x: number, z: number, text: string, kind: FloatKind, y: number) {
  bus.emit('float', { x, y, z, text: t(text), kind })
}

export function setWolf(state: WolfState, dur: number, w = G.wolf) {
  w.state = state
  w.t = 0
  w.dur = dur
}

/** The bunny lost a heart, to the wolf's teeth unless told otherwise. False if a shield took it. */
export function hurtBunny(fromX = G.wolf.x, fromZ = G.wolf.z): boolean {
  const b = G.bunny
  if (breakShield()) { b.invuln = 1.2; return false }
  const s = game()
  const health = s.health - 1
  s.set({ health, combo: 0 })
  G.comboTimer = 0
  b.invuln = BUNNY.invulnAfterHit
  b.hurtT = 0
  b.action = 'none'
  b.ghost = false
  const d = Math.hypot(b.x - fromX, b.z - fromZ) || 1
  const power = [0, 12, 11, 8, 5][s.stage]
  b.kx = ((b.x - fromX) / d) * power
  b.kz = ((b.z - fromZ) / d) * power
  G.hitStop = 0.07
  bus.emit('hurt', { x: b.x, z: b.z })
  bus.emit('shake', { power: 0.55 })
  bus.emit('float', { x: b.x, y: b.scale * 2, z: b.z, text: t('OUCH!'), kind: 'hurt' })
  if (health <= 0) endRun('gameover')
  return true
}

/** Someone struck a wolf: the bunny, or a friend. Only alongside a Bunny Boss can it be the final blow. */
export function hitWolf(damage: number, knock: number, stun: number, label: string, w = G.wolf, from: { x: number; z: number } = G.bunny) {
  if (game().fx.includes('BUNNYPOWER')) { damage *= 2.5; knock *= 1.3 }
  const stage = game().stage
  const d = Math.hypot(w.x - from.x, w.z - from.z) || 1
  w.kx = ((w.x - from.x) / d) * knock
  w.kz = ((w.z - from.z) / d) * knock
  w.hitT = 0
  const floor = stage === 4 ? 0 : (WOLF.hpFloorBeforeBoss / 100) * w.maxHp
  w.hp = Math.max(Math.min(w.hp, floor), w.hp - damage)
  if (stage === 4 && w.hp < 1) w.hp = 0
  showPack()
  bus.emit('hitWolf', { x: w.x, z: w.z, power: damage / 30 })
  shout(w.x, w.z, label, 'hit', 2.4)
  if (w.hp <= 0) return beat(w)
  setWolf('stunned', stun, w)
  if (from === G.bunny) G.hitStop = 0.08
  bus.emit('whimper', {})
}

/** One wolf fewer: the next wave, the win, or simply better odds. */
function beat(w: Wolf) {
  const more = foes().some((o) => o !== w)
  if (!more && lastWave()) { G.wolf = w; return endRun('victory') }
  setWolf('defeated', 99, w)
  w.ghost = true
  G.hitStop = 0.12
  bus.emit('down', { x: w.x, z: w.z })
  bus.emit('shake', { power: 0.6 })
  if (!more) clearWave()
}

export function collect(x: number, z: number, gold: boolean, traitor = false) {
  if (traitor && betrayed(x, z)) return
  const b = G.bunny
  const s = game()
  const combo = G.comboTimer > 0 ? Math.min(s.combo + 1, 5) : 1
  G.comboTimer = 4.5
  const growth = Math.min(STAGES[4].need, s.growth + (gold ? 2 : 1))
  const wasHurt = s.health < MAX_HEALTH
  const boss = s.stage === 4
  const heals = boss ? G.bossHeals < BOSS_HEALS : gold || stageFor(growth) > s.stage
  if (boss && heals && wasHurt) G.bossHeals++
  s.set({ carrots: s.carrots + 1, combo, health: heals ? Math.min(MAX_HEALTH, s.health + 1) : s.health })
  b.munchT = 0
  if (combo > 1) shout(x, z, `x${combo}`, 'gold', 1.2)
  if (heals && wasHurt) bus.emit('float', { x, y: 2.3, z, text: t('+1 heart'), kind: 'heal' })
  growTo(growth)
  chargeGift()
  bus.emit('collect', { x, z, gold, combo })
}

/** Sets growth points, celebrating if that crosses into a new stage. */
export function growTo(growth: number) {
  const b = G.bunny
  const stage = stageFor(growth)
  const grew = stage > game().stage
  game().set({ growth, stage })
  b.targetScale = scaleFor(growth)
  if (!grew) return
  const def = STAGES[stage]
  b.growT = 0
  b.invuln = Math.max(b.invuln, 1.5)
  b.cdAction = b.cdDash = 0
  game().set({ banner: { id: G.time, title: t(def.name), sub: t(def.unlock) } })
  bus.emit('stage', { x: b.x, z: b.z, stage })
  bus.emit('shake', { power: 0.35 + stage * 0.08 })
  // The growth burst shoves wolves back, buying a moment to enjoy it.
  for (const w of foes()) {
    const d = Math.hypot(w.x - b.x, w.z - b.z) || 1
    if (d >= 7) continue
    w.kx = ((w.x - b.x) / d) * 11
    w.kz = ((w.z - b.z) / d) * 11
    setWolf('stunned', 0.9, w)
  }
}

/** Nearest open patch with nothing tall between it and the camera. */
function clearSpot(x: number, z: number) {
  for (let r = 0; r < 14; r += 0.8) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const px = x + Math.cos(a) * r
      const pz = z + Math.sin(a) * r
      if (isFree(px, pz, 1.7) && isFree(px + 2, pz + 2, 1.2) && isFree(px + 3.6, pz + 3.6, 0.6)) return { x: px, z: pz }
    }
  }
  return { x, z }
}

export function endRun(result: 'victory' | 'gameover') {
  // Powers end with the run, so nobody poses for the camera inside a block of ice.
  G.power = {}
  G.gift = null
  game().set({ powers: [] })
  const b = G.bunny
  const w = G.wolf
  G.phaseTime = 0
  const s = game()
  if (result === 'victory') {
    // Anyone still lying about makes way for the big finish.
    for (const o of G.wolves) if (o !== w) o.on = false
    G.friends = []
    setWolf('defeated', 99, w)
    w.ghost = b.ghost = true
    G.finale = { x0: w.x, z0: w.z, yaw0: w.yaw, ...clearSpot(w.x, w.z) }
    G.hitStop = 0.22
    bus.emit('finisher', { x: w.x, z: w.z })
    bus.emit('shake', { power: 1 })
  } else {
    b.dead = true
    for (const o of foes()) setWolf('gloat', 99, o)
    bus.emit('defeat', {})
  }
  s.set({ phase: result, powers: [], banner: null, chaos: [], fakeWin: false, patience: null })
  bus.emit('ended', { won: result === 'victory' })
}
