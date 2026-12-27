import { t } from '../game/lang'
import { bus, type FloatKind } from '../game/bus'
import { BUNNY, MAX_HEALTH, STAGES, WOLF, scaleFor, stageFor } from '../game/config'
import { isFree } from '../game/layout'
import { game, save } from '../game/store'
import { betrayed, chaosMult } from './chaos'
import { G } from './state'

export function addScore(points: number, x: number, z: number, label = '', kind: FloatKind = 'score', y = 1.6) {
  const s = game()
  points = Math.round(points * chaosMult())
  s.set({ score: s.score + points })
  bus.emit('float', { x, y, z, text: `${label ? t(label) + ' ' : ''}+${points}`, kind })
}

export function setWolf(state: typeof G.wolf.state, dur: number) {
  const w = G.wolf
  w.state = state
  w.t = 0
  w.dur = dur
}

/** The bunny lost a heart, to the wolf's teeth unless told otherwise. */
export function hurtBunny(fromX = G.wolf.x, fromZ = G.wolf.z) {
  const b = G.bunny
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
}

/** The bunny struck the wolf. Only a Bunny Boss can land the final blow. */
export function hitWolf(damage: number, knock: number, stun: number, label: string) {
  if (game().fx.includes('BUNNYPOWER')) { damage *= 2.5; knock *= 1.3 }
  const b = G.bunny
  const w = G.wolf
  const stage = game().stage
  const d = Math.hypot(w.x - b.x, w.z - b.z) || 1
  w.kx = ((w.x - b.x) / d) * knock
  w.kz = ((w.z - b.z) / d) * knock
  w.hitT = 0
  const floor = stage === 4 ? 0 : WOLF.hpFloorBeforeBoss
  w.hp = Math.max(Math.min(w.hp, floor), w.hp - damage)
  if (stage === 4 && w.hp < 1) w.hp = 0
  game().set({ wolfHp: w.hp })
  bus.emit('hitWolf', { x: w.x, z: w.z, power: damage / 30 })
  addScore(damage * 15, w.x, w.z, label, 'hit', 2.4)
  if (w.hp <= 0) return endRun('victory')
  setWolf('stunned', stun)
  G.hitStop = 0.08
  bus.emit('whimper', {})
}

export function collect(x: number, z: number, gold: boolean, traitor = false) {
  if (traitor && betrayed(x, z)) return
  const b = G.bunny
  const s = game()
  const combo = G.comboTimer > 0 ? Math.min(s.combo + 1, 5) : 1
  G.comboTimer = 4.5
  const growth = Math.min(STAGES[4].need, s.growth + (gold ? 2 : 1))
  const wasHurt = s.health < MAX_HEALTH
  const heals = gold || stageFor(growth) === 4 || stageFor(growth) > s.stage
  s.set({ carrots: s.carrots + 1, combo, health: heals ? Math.min(MAX_HEALTH, s.health + 1) : s.health })
  b.munchT = 0
  addScore((gold ? 300 : 100) * combo, x, z, combo > 1 ? `x${combo}` : '', gold ? 'gold' : 'score', 1.2)
  if (heals && wasHurt) bus.emit('float', { x, y: 2.3, z, text: t('+1 heart'), kind: 'heal' })
  growTo(growth)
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
  // The growth burst shoves the wolf back, buying a moment to enjoy it.
  const w = G.wolf
  const d = Math.hypot(w.x - b.x, w.z - b.z) || 1
  if (d < 7) {
    w.kx = ((w.x - b.x) / d) * 11
    w.kz = ((w.z - b.z) / d) * 11
    setWolf('stunned', 0.9)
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
  const b = G.bunny
  const w = G.wolf
  G.phaseTime = 0
  const s = game()
  let score = s.score
  if (result === 'victory') {
    // Fast wins and spare hearts are worth points.
    score += Math.max(0, Math.round((240 - s.time) * 20)) + s.health * 500
    setWolf('defeated', 99)
    w.ghost = b.ghost = true
    G.finale = { x0: w.x, z0: w.z, yaw0: w.yaw, ...clearSpot(w.x, w.z) }
    G.hitStop = 0.22
    bus.emit('finisher', { x: w.x, z: w.z })
    bus.emit('shake', { power: 1 })
  } else {
    b.dead = true
    setWolf('gloat', 99)
    bus.emit('defeat', {})
  }
  const key = s.mode === 'chaos' ? 'chaosBest' : 'best'
  const best = s.assisted ? s[key] : Math.max(s[key], score)
  if (best > s[key]) save(`bvw.${key}`, String(best))
  s.set({ phase: result, score, [key]: best, banner: null, chaos: [], fakeWin: false, patience: null })
  bus.emit('ended', { won: result === 'victory', score })
}
