import { bus } from '../game/bus'
import type { CodeId } from '../game/codes'
import { STAGES, WAVES, WOLF } from '../game/config'
import { field, isFree } from '../game/layout'
import { game } from '../game/store'
import { damp, turnToward, wrapAngle } from '../lib/math'
import { hitWolf, hurtBunny, setWolf, shout } from './combat'
import { hasPower } from './powers'
import { C, chaosOn, wolfRadius } from './chaos'
import { G, dirX, dirZ, foes } from './state'
import { steer } from './steering'
import { focus, fury, tumble } from './waves'

const heading = { x: 0, z: 1 }

const on = (id: CodeId) => game().fx.includes(id)
let starT = 0

/** Moves every wolf in play, then decides which one to follow. */
export function updatePack(dt: number) {
  const was = G.wolf
  if (!on('COSMICBUNNY')) starT = 0.8
  else if (foes().length && (starT -= dt) <= 0) {
    starT = 2.4
    bus.emit('star', { x: was.x, z: was.z })
    hitWolf(5, 6, 0.7, 'STAR!')
    if (game().phase !== 'playing') return
  }
  for (const w of G.wolves) {
    if (!w.on) continue
    G.wolf = w
    if (w.state === 'defeated') tumble(dt)
    else updateWolf(dt)
    if (game().phase !== 'playing') return
  }
  focus(was)
}

export const frozen = () => on('FROZENWORLD') || hasPower('frost')

/** Cheat codes and powers that act on a wolf wrap its normal thinking. */
function updateWolf(dt: number) {
  const w = G.wolf
  if (frozen()) {
    w.vx = w.vz = w.kx = w.kz = w.speed = 0
    w.hitT += dt
    return
  }
  // Under a disco ball the wolf must dance every third second or so.
  if ((on('WOLFDANCE') || (chaosOn('DISCO') && G.time % 3 < 1.2 && w.state !== 'lunge')) && w.state !== 'stunned' && w.state !== 'intro') {
    w.hitT += dt
    brake(dt)
    w.kx = damp(w.kx, 0, 4.2, dt)
    w.kz = damp(w.kz, 0, 4.2, dt)
    w.yaw += Math.sin(G.time * 4) * 7 * dt
    w.y = Math.abs(Math.sin(G.time * 8)) * 0.5
    return
  }
  // The floor burns paws too, so lava comes with a truce.
  if (on('SECRETWOLF') || on('SHADOWBUNNY') || chaosOn('LAVA')) w.attackCd = Math.max(w.attackCd, 0.5)
  if (on('SHADOWBUNNY') && Math.hypot(G.decoy.x - w.x, G.decoy.z - w.z) < 1.8) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 3 + Math.random() * 7
      if (isFree(Math.cos(a) * r, Math.sin(a) * r, 1)) { G.decoy = { x: Math.cos(a) * r, z: Math.sin(a) * r }; break }
    }
  }
  if (!on('SLOWWOLF')) {
    think(dt)
    // All that wolf takes some moving.
    if (C.wolfScale > 1.1 && w.state === 'chase') { w.vx *= 0.82; w.vz *= 0.82 }
    if (chaosOn('GRAVITY')) w.y += 0.6 + Math.sin(G.time * 2) * 0.3
    return
  }
  think(dt * 0.45)
  w.vx *= 0.45
  w.vz *= 0.45
}

function think(dt: number) {
  const w = G.wolf
  const b = G.bunny
  const stage = game().stage
  const def = STAGES[stage]

  w.t += dt
  w.hitT += dt
  w.attackCd = Math.max(0, w.attackCd - dt)
  w.y = 0
  w.ghost = false

  const seen = on('SHADOWBUNNY') ? G.decoy : b
  const dx = seen.x - w.x
  const dz = seen.z - w.z
  const dist = Math.hypot(dx, dz) || 0.001
  const toBunny = Math.atan2(dx, dz)

  switch (w.state) {
    case 'intro':
      face(toBunny, 4, dt)
      brake(dt)
      if (w.t - dt < 0.35 && w.t >= 0.35) bus.emit('howl', {})
      if (w.t >= w.dur) setWolf('chase', 0)
      break

    case 'chase': {
      updateSprint(dt, dist)
      // Lead the target a little so running in a straight line is not free.
      // In a pack, one gives chase and the others cut it off.
      const pack = foes()
      const lead = pack.indexOf(w) > 0 ? Math.min(1.3, dist * 0.15) : Math.min(0.55, dist * 0.06)
      // From a distance a pack fans out, so it closes in from several sides.
      const fan = pack.length > 1 && dist > 4 ? (pack.indexOf(w) - (pack.length - 1) / 2) * 0.7 : 0
      const gx = dx + b.vx * lead - dz * fan
      const gz = dz + b.vz * lead + dx * fan
      if (tryVault(dt, dx, dz, dist)) break
      run(gx, gz, def.wolfSpeed * fury() * (w.sprint > 0 ? 1.32 : 1), dist, dt)
      const reach = b.radius + wolfRadius() + WOLF.attackReach
      const aligned = Math.abs(wrapAngle(toBunny - w.yaw)) < 0.6
      if (dist < reach && aligned && w.attackCd <= 0 && b.invuln <= 0.15) {
        // One pounce at a time, so there is always a way out.
        for (const o of pack) if (o !== w) o.attackCd = Math.max(o.attackCd, def.wolfWindup + WOLF.lungeTime + WOLF.packGap)
        const worst = WAVES[game().wave - 1].aim
        w.windupTime = def.wolfWindup / Math.sqrt(fury())
        w.aim = worst + Math.random() * (1 - worst)
        setWolf('windup', w.windupTime)
        bus.emit('windup', {})
      }
      growlSometimes(dt, dist)
      break
    }

    // Facing a Bunny Boss head-on is a bad idea, so circle and wait for a gap.
    case 'prowl': {
      const ideal = 6.2
      const radial = (dist - ideal) * 0.5
      const nx = dx / dist
      const nz = dz / dist
      run(nx * radial - nz * w.side, nz * radial + nx * w.side, def.wolfSpeed * 0.9, dist, dt)
      growlSometimes(dt, dist)
      if (w.t >= w.dur) setWolf('chase', 0)
      break
    }

    case 'windup': {
      // Stalks on while it crouches, or simply running on would always be safe.
      const creep = def.wolfSpeed * WAVES[game().wave - 1].creep
      w.speed = damp(w.speed, creep, 9, dt)
      w.vx = dirX(w.yaw) * w.speed
      w.vz = dirZ(w.yaw) * w.speed
      // Aims where the bunny is heading, then commits: that last moment is the player's cue to turn.
      if (w.t < w.dur * 0.7) {
        const wait = (w.dur - w.t + dist / def.wolfLunge) * w.aim
        const ax = dx + (seen === b ? b.vx * wait : 0)
        const az = dz + (seen === b ? b.vz * wait : 0)
        face(Math.atan2(ax, az), 11, dt)
        w.leap = Math.hypot(ax, az) + 0.8
      }
      if (w.t >= w.dur) {
        w.dirX = dirX(w.yaw)
        w.dirZ = dirZ(w.yaw)
        w.minDist = dist
        w.didHit = false
        setWolf('lunge', Math.max(WOLF.lungeTime + (stage === 4 ? 0.12 : 0), Math.min(WAVES[game().wave - 1].leap, w.leap / def.wolfLunge)))
        bus.emit('lunge', {})
      }
      break
    }

    case 'lunge': {
      w.speed = def.wolfLunge
      w.vx = w.dirX * w.speed
      w.vz = w.dirZ * w.speed
      w.y = Math.sin((Math.min(1, w.t / w.dur)) * Math.PI) * 0.45
      w.minDist = Math.min(w.minDist, dist)
      if (dist < b.radius + wolfRadius() + 0.32 && b.invuln <= 0) {
        w.didHit = true
        const bitten = hurtBunny()
        if (game().phase !== 'playing') return
        w.attackCd = 1.6
        if (bitten) setWolf('gloat', 1.4)
        else { w.kx = -w.dirX * 9; w.kz = -w.dirZ * 9; w.hitT = 0; setWolf('stunned', 1.5) }
        break
      }
      // Stopped dead mid-leap by scenery: bonk!
      if (w.t > 0.1 && Math.hypot(w.ax, w.az) < w.speed * 0.35 && dist > b.radius + wolfRadius() + 0.35) {
        w.kx = -w.dirX * 5
        w.kz = -w.dirZ * 5
        w.hitT = 0
        setWolf('stunned', 1.7)
        shout(w.x, w.z, 'BONK!', 'hit', 2.4)
        bus.emit('bonk', { x: w.x, z: w.z })
        bus.emit('shake', { power: 0.3 })
        break
      }
      if (w.t >= w.dur) {
        if (w.minDist < b.radius + wolfRadius() + 1.3) { shout(b.x, b.z, 'DODGE', 'dodge', 1.8); bus.emit('dodge', {}) }
        w.attackCd = WAVES[game().wave - 1].rest
        setWolf('recover', WOLF.recover / fury())
      }
      break
    }

    case 'vault':
      w.yaw = turnToward(w.yaw, Math.atan2(w.dirX, w.dirZ), 14 * dt)
      w.vx = w.dirX * w.speed
      w.vz = w.dirZ * w.speed
      w.y = Math.sin(Math.min(1, w.t / w.dur) * Math.PI) * 2.3
      if (w.t >= w.dur) {
        w.y = 0
        w.speed *= 0.3
        w.attackCd = Math.max(w.attackCd, 0.5)
        setWolf('chase', 0)
        bus.emit('land', w)
      }
      break

    case 'recover':
      brake(dt * 0.7)
      face(toBunny, 2, dt)
      if (w.t >= w.dur) next(stage)
      break

    case 'gloat':
      brake(dt)
      face(toBunny, 3, dt)
      if (w.t - dt < 0.25 && w.t >= 0.25) bus.emit('growl', { power: 0.8 })
      if (w.t >= w.dur) next(stage)
      break

    case 'stunned':
      brake(dt)
      if (w.t >= w.dur) {
        if (stage >= 3) { setWolf('retreat', 1.5 + Math.random()); bus.emit('whimper', {}) }
        else setWolf('chase', 0)
      }
      break

    case 'retreat':
      run(-dx, -dz, def.wolfSpeed * 1.12, 99, dt)
      if (w.t >= w.dur || dist > 10) next(stage)
      break
  }

  w.kx = damp(w.kx, 0, 4.2, dt)
  w.kz = damp(w.kz, 0, 4.2, dt)
  w.gait += (Math.hypot(w.vx, w.vz) * dt) / 2.3
}

const VAULT_TIME = 0.72

/**
 * Laps around a rock or the pond could go on forever, for either side. After a
 * couple of seconds of that the wolf loses patience and leaps straight over.
 */
function tryVault(dt: number, dx: number, dz: number, dist: number): boolean {
  const w = G.wolf
  const o = field.obstacles.find((q) => {
    if (q.kind === 'tree' || q.kind === 'pine') return false
    const along = ((q.x - w.x) * dx + (q.z - w.z) * dz) / dist
    const across = Math.abs((q.x - w.x) * dz - (q.z - w.z) * dx) / dist
    return along > 0 && along < dist && across < q.r + 0.2
  })
  w.blocked = o ? w.blocked + dt : Math.max(0, w.blocked - dt)
  if (!o || w.blocked < 1.8) return false
  const gap = Math.hypot(o.x - w.x, o.z - w.z)
  if (gap > o.r + 3) return false
  // Land just past the obstacle, on the line through its middle.
  const ux = (o.x - w.x) / gap
  const uz = (o.z - w.z) / gap
  const reach = gap + o.r + WOLF.radius + 0.35
  if (!isFree(w.x + ux * reach, w.z + uz * reach, WOLF.radius + 0.05)) return false
  w.dirX = ux
  w.dirZ = uz
  w.speed = reach / VAULT_TIME
  w.blocked = 0
  setWolf('vault', VAULT_TIME)
  bus.emit('lunge', {})
  return true
}

function next(stage: number) {
  const w = G.wolf
  w.side = Math.random() < 0.5 ? -1 : 1
  if (stage === 4) setWolf('prowl', (1.1 + Math.random() * 1.3) / fury())
  else setWolf('chase', 0)
}

function face(yaw: number, rate: number, dt: number) {
  G.wolf.yaw = turnToward(G.wolf.yaw, yaw, rate * dt)
}

function brake(dt: number) {
  const w = G.wolf
  w.speed = damp(w.speed, 0, 9, dt)
  w.vx = damp(w.vx, 0, 9, dt)
  w.vz = damp(w.vz, 0, 9, dt)
}

/** Runs along its nose and leans into turns rather than strafing. */
function run(wishX: number, wishZ: number, speed: number, goalDist: number, dt: number) {
  const w = G.wolf
  const len = Math.hypot(wishX, wishZ) || 1
  steer(heading, w.x, w.z, wishX / len, wishZ / len, dirX(w.yaw), dirZ(w.yaw), WOLF.radius, goalDist, w.side)
  const want = Math.atan2(heading.x, heading.z)
  face(want, WOLF.turnRate, dt)
  const align = Math.max(0, Math.cos(wrapAngle(want - w.yaw)))
  w.speed = damp(w.speed, speed * (0.45 + 0.55 * align), 6, dt)
  w.vx = dirX(w.yaw) * w.speed
  w.vz = dirZ(w.yaw) * w.speed

  // If scenery pins us, try going round the other way.
  if (Math.hypot(w.ax, w.az) < w.speed * 0.3) w.stuck += dt
  else w.stuck = Math.max(0, w.stuck - dt * 2)
  if (w.stuck > 0.5) { w.side *= -1; w.stuck = 0 }
}

/** Short bursts of speed, then catching its breath. */
function updateSprint(dt: number, dist: number) {
  const w = G.wolf
  if (w.sprint > 0) {
    w.sprint -= dt
    if (w.sprint <= 0) w.sprintCd = 3.5 + Math.random() * 3
  } else {
    w.sprintCd -= dt
    if (w.sprintCd <= 0 && dist > 4) { w.sprint = 1.3; bus.emit('growl', { power: 1 }) }
  }
}

function growlSometimes(dt: number, dist: number) {
  const w = G.wolf
  w.growlT -= dt
  if (w.growlT <= 0) {
    w.growlT = 3 + Math.random() * 3
    if (dist < 9) bus.emit('growl', { power: 0.5 })
  }
}
