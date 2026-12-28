import { bus } from '../game/bus'
import { codeOf } from '../game/codes'
import { game, save, useGame } from '../game/store'
import { G } from '../sim/state'

/** Every sound is synthesised with WebAudio, so there are no files to load. */
let ctx: AudioContext | null = null
let master: GainNode
let sfx: GainNode
let music: GainNode
let noiseBuf: AudioBuffer

function init() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  ctx = new AC()
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14
  master = ctx.createGain()
  master.gain.value = game().muted ? 0 : 0.9
  sfx = ctx.createGain()
  sfx.gain.value = 0.8
  music = ctx.createGain()
  music.gain.value = 0.34
  sfx.connect(comp)
  music.connect(comp)
  comp.connect(master).connect(ctx.destination)
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = noiseBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  startAmbience()
  nextNote = ctx.currentTime + 0.1
  setInterval(schedule, 60)
}

interface Tone { f: number; to?: number; dur: number; vol?: number; type?: OscillatorType; at?: number; attack?: number; out?: AudioNode; vib?: number }
function tone({ f, to, dur, vol = 0.2, type = 'sine', at = 0, attack = 0.005, out, vib }: Tone) {
  if (!ctx) return
  const t = ctx.currentTime + at
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur)
  if (vib) {
    const l = ctx.createOscillator()
    const lg = ctx.createGain()
    l.frequency.value = vib
    lg.gain.value = f * 0.06
    l.connect(lg).connect(o.frequency)
    l.start(t)
    l.stop(t + dur)
  }
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(out ?? sfx)
  o.start(t)
  o.stop(t + dur + 0.02)
}

interface Noise { dur: number; vol?: number; type?: BiquadFilterType; f: number; to?: number; q?: number; at?: number; attack?: number }
function noise({ dur, vol = 0.2, type = 'lowpass', f, to, q = 1, at = 0, attack = 0.004 }: Noise) {
  if (!ctx) return
  const t = ctx.currentTime + at
  const s = ctx.createBufferSource()
  s.buffer = noiseBuf
  const fl = ctx.createBiquadFilter()
  fl.type = type
  fl.Q.value = q
  fl.frequency.setValueAtTime(f, t)
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(fl).connect(g).connect(sfx)
  s.start(t, Math.random())
  s.stop(t + dur + 0.02)
}

/** Throaty growl: detuned saws, amplitude flutter and a moving formant. */
function growl(power: number, pitch = 78, dur = 0.65) {
  if (!ctx) return
  const t = ctx.currentTime
  const out = ctx.createGain()
  const fl = ctx.createBiquadFilter()
  fl.type = 'bandpass'
  fl.Q.value = 1.6
  fl.frequency.setValueAtTime(260, t)
  fl.frequency.linearRampToValueAtTime(620, t + dur * 0.4)
  fl.frequency.linearRampToValueAtTime(220, t + dur)
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(0.5 * power, t + 0.08)
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  const flutter = ctx.createGain()
  flutter.gain.value = 0.6
  const lfo = ctx.createOscillator()
  const lg = ctx.createGain()
  lfo.type = 'square'
  lfo.frequency.value = 27
  lg.gain.value = 0.4
  lfo.connect(lg).connect(flutter.gain)
  for (const d of [1, 1.02, 0.51]) {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(pitch * d, t)
    o.frequency.linearRampToValueAtTime(pitch * d * 0.72, t + dur)
    o.connect(flutter)
    o.start(t)
    o.stop(t + dur)
  }
  flutter.connect(fl).connect(out).connect(sfx)
  lfo.start(t)
  lfo.stop(t + dur)
}

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12)

function wire() {
  bus.on('collect', ({ gold, combo }) => {
    const root = 72 + (combo - 1) * 2
    ;[0, 4, 7, ...(gold ? [12, 16, 19] : [])].forEach((n, i) => tone({ f: NOTE(root + n), dur: 0.22, type: 'triangle', vol: 0.26, at: i * 0.055 }))
    noise({ dur: 0.07, f: 2600, type: 'bandpass', q: 2, vol: 0.35 })
    noise({ dur: 0.06, f: 2000, type: 'bandpass', q: 2, vol: 0.25, at: 0.1 })
  })
  bus.on('step', ({ scale }) => {
    noise({ dur: 0.07, f: 900 / scale, vol: 0.07 + scale * 0.05 })
    if (game().snowland) noise({ dur: 0.1, f: 3000, type: 'bandpass', q: 0.7, vol: 0.09, attack: 0.02 })
    tone({ f: 190 / scale, to: 80 / scale, dur: 0.08, vol: 0.05 + scale * 0.06 })
  })
  bus.on('hop', () => tone({ f: 260, to: 720, dur: 0.18, type: 'triangle', vol: 0.2 }))
  bus.on('land', () => noise({ dur: 0.12, f: 500, vol: 0.25 }))
  bus.on('dash', () => { noise({ dur: 0.28, f: 600, to: 3800, type: 'bandpass', q: 1.2, vol: 0.5 }); tone({ f: 300, to: 900, dur: 0.16, vol: 0.12, type: 'triangle' }) })
  bus.on('kick', () => noise({ dur: 0.2, f: 1400, to: 400, type: 'bandpass', q: 1.5, vol: 0.45 }))
  bus.on('slamUp', () => { tone({ f: 120, to: 520, dur: 0.4, type: 'triangle', vol: 0.25 }); noise({ dur: 0.35, f: 400, to: 1800, type: 'bandpass', vol: 0.25 }) })
  bus.on('slam', () => {
    tone({ f: 130, to: 28, dur: 0.6, vol: 0.9 })
    noise({ dur: 0.5, f: 1600, to: 90, vol: 0.8 })
    noise({ dur: 0.8, f: 260, to: 60, vol: 0.5, at: 0.05 })
  })
  bus.on('hitWolf', ({ power }) => {
    tone({ f: 240, to: 55, dur: 0.22, type: 'square', vol: 0.22 + power * 0.2 })
    noise({ dur: 0.14, f: 3200, to: 300, vol: 0.6 })
  })
  bus.on('down', () => { tone({ f: 500, to: 60, dur: 0.7, type: 'triangle', vol: 0.35, vib: 12 }); [72, 76, 79].forEach((n, i) => tone({ f: NOTE(n), dur: 0.2, type: 'triangle', vol: 0.2, at: 0.1 + i * 0.08 })) })
  bus.on('waveClear', () => {
    [67, 72, 76, 79, 84].forEach((n, i) => tone({ f: NOTE(n), dur: 0.34, type: 'triangle', vol: 0.24, at: 0.25 + i * 0.1 }))
    noise({ dur: 1.8, f: 120, to: 420, vol: 0.4, attack: 0.3 })
  })
  bus.on('wave', ({ n }) => { for (let i = 0; i < n; i++) growl(0.7, 70 + i * 14, 0.8); [43, 43, 50].forEach((k, i) => tone({ f: NOTE(k), dur: 0.24, type: 'sawtooth', vol: 0.16, at: i * 0.16 })) })
  bus.on('gift', () => [84, 88, 91].forEach((n, i) => tone({ f: NOTE(n), dur: 0.3, vol: 0.13, at: i * 0.07 })))
  bus.on('power', ({ id }) => {
    const tune = { friends: [72, 76, 79, 76, 84], shield: [60, 67, 72], magnet: [64, 71, 64, 71, 76], frost: [96, 91, 88, 84, 79] }[id]
    tune.forEach((n, i) => tone({ f: NOTE(n), dur: 0.28, type: 'triangle', vol: 0.22, at: i * 0.08 }))
    if (id === 'frost') noise({ dur: 0.9, f: 6500, to: 2500, type: 'highpass', vol: 0.16 })
  })
  bus.on('shieldPop', () => { tone({ f: 1500, to: 300, dur: 0.3, type: 'triangle', vol: 0.28 }); noise({ dur: 0.3, f: 4200, to: 1500, type: 'bandpass', vol: 0.4 }) })
  bus.on('bonk', () => { tone({ f: 520, to: 180, dur: 0.18, type: 'square', vol: 0.16 }); tone({ f: 900, dur: 0.5, vol: 0.08, vib: 9, at: 0.1 }) })
  bus.on('hurt', () => { tone({ f: 900, to: 320, dur: 0.28, type: 'triangle', vol: 0.35, vib: 24 }); noise({ dur: 0.12, f: 1800, vol: 0.4 }) })
  bus.on('stage', ({ stage }) => {
    // Rising shimmer resolving on a chord; deeper as the bunny gets bigger.
    const root = 74 - stage * 3
    for (let i = 0; i < 10; i++) tone({ f: NOTE(root - 12 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i]), dur: 0.16, type: 'triangle', vol: 0.16, at: i * 0.045 })
    ;[0, 4, 7, 12].forEach((n) => tone({ f: NOTE(root + n), dur: 1.1, type: 'sawtooth', vol: 0.07, at: 0.46, attack: 0.03 }))
    tone({ f: 60, to: 220, dur: 0.5, vol: 0.45 })
    tone({ f: 150, to: 45, dur: 0.5, vol: 0.5, at: 0.46 })
  })
  bus.on('growl', ({ power }) => growl(power))
  bus.on('windup', () => growl(0.9, 96, 0.5))
  bus.on('lunge', () => { growl(1, 130, 0.35); noise({ dur: 0.2, f: 500, to: 2200, type: 'bandpass', vol: 0.3 }) })
  bus.on('howl', () => {
    tone({ f: 290, to: 560, dur: 0.45, type: 'triangle', vol: 0.2, attack: 0.08 })
    tone({ f: 560, to: 380, dur: 0.95, type: 'triangle', vol: 0.22, at: 0.4, attack: 0.05, vib: 5 })
  })
  bus.on('whimper', () => { for (let i = 0; i < 3; i++) tone({ f: 980 - i * 110, to: 620 - i * 60, dur: 0.15, type: 'triangle', vol: 0.12, at: 0.12 + i * 0.17 }) })
  bus.on('finisher', () => {
    tone({ f: 200, to: 30, dur: 0.8, vol: 0.9 })
    noise({ dur: 0.7, f: 4000, to: 100, vol: 0.8 })
    tone({ f: 300, to: 1800, dur: 1.1, vol: 0.12, type: 'triangle', at: 0.2 })
  })
  bus.on('victory', () => {
    // Fanfare: C C C G | A F G C
    const seq: [number, number, number][] = [[67, 0, 0.14], [67, 0.15, 0.14], [67, 0.3, 0.14], [72, 0.45, 0.42], [69, 0.9, 0.2], [72, 1.1, 0.2], [74, 1.3, 0.2], [76, 1.5, 0.3], [74, 1.8, 0.16], [79, 1.98, 1.3]]
    for (const [n, at, dur] of seq) {
      tone({ f: NOTE(n), dur: dur + 0.12, type: 'sawtooth', vol: 0.12, at, attack: 0.015 })
      tone({ f: NOTE(n - 5), dur: dur + 0.1, type: 'triangle', vol: 0.14, at, attack: 0.015 })
      tone({ f: NOTE(n - 24), dur: dur + 0.1, type: 'triangle', vol: 0.2, at })
    }
    ;[72, 76, 79, 84].forEach((n, i) => tone({ f: NOTE(n), dur: 1.6, type: 'triangle', vol: 0.12, at: 1.98 + i * 0.05 }))
  })
  bus.on('defeat', () => [67, 63, 60, 55].forEach((n, i) => tone({ f: NOTE(n), dur: 0.42, type: 'triangle', vol: 0.24, at: 0.25 + i * 0.26, vib: i === 3 ? 6 : undefined })))
  bus.on('snowland', ({ on }) => {
    // Glassy run up as winter arrives, back down as it melts.
    const run = [76, 79, 83, 86, 88, 91, 95, 98]
    ;(on ? run : run.toReversed()).forEach((n, i) => tone({ f: NOTE(n), dur: 0.9, vol: 0.12, at: i * 0.09 }))
    noise({ dur: 2.2, f: on ? 500 : 2600, to: on ? 3200 : 400, type: 'bandpass', q: 0.8, vol: 0.22, attack: 0.6 })
  })
  // Every code has its own tune, voiced by what it affects.
  bus.on('cheat', ({ id }) => {
    const c = codeOf(id)!
    const type = ({ Bunny: 'triangle', Wolf: 'square', Carrots: 'sine', World: 'sawtooth' } as const)[c.category]
    const vol = { triangle: 0.24, square: 0.08, sine: 0.24, sawtooth: 0.08 }[type]
    c.tune.forEach((n, i) => { tone({ f: NOTE(n), dur: 0.26, type, vol, at: i * 0.075 }); tone({ f: NOTE(n + 12), dur: 0.16, vol: 0.06, at: i * 0.075 }) })
    noise({ dur: 0.5, f: 700, to: 5200, type: 'bandpass', q: 1, vol: 0.28 })
  })
  bus.on('fxEnd', () => [72, 67].forEach((n, i) => tone({ f: NOTE(n), dur: 0.14, type: 'triangle', vol: 0.12, at: i * 0.1 })))
  bus.on('denied', () => [150, 120].forEach((f, i) => tone({ f, dur: 0.14, type: 'square', vol: 0.12, at: i * 0.15 })))
  bus.on('egg', () => [84, 83, 79, 73, 72, 80, 84, 88].forEach((n, i) => tone({ f: NOTE(n), dur: 0.2, type: 'triangle', vol: 0.2, at: i * 0.11 })))
  bus.on('star', () => tone({ f: 2600, to: 420, dur: 0.4, type: 'triangle', vol: 0.12 }))
  bus.on('notice', ({ tone: t }) => { if (t === 'award') [79, 84, 88].forEach((n, i) => tone({ f: NOTE(n), dur: 0.4, type: 'triangle', vol: 0.2, at: i * 0.1 })) })
  bus.on('chaos', ({ id }) => {
    if (id === 'FAKEWIN') return [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => tone({ f: NOTE(n), dur: 0.3, type: 'triangle', vol: 0.22, at: i * 0.1 }))
    // A villain's sting, then a rattle.
    ;[66, 60, 54].forEach((n, i) => { tone({ f: NOTE(n), dur: 0.34, type: 'sawtooth', vol: 0.13, at: i * 0.12 }); tone({ f: NOTE(n + 6), dur: 0.34, type: 'square', vol: 0.05, at: i * 0.12 }) })
    noise({ dur: 0.7, f: 300, to: 2600, type: 'bandpass', q: 2, vol: 0.22 })
  })
  bus.on('fooled', () => [67, 63, 59, 55].forEach((n, i) => tone({ f: NOTE(n), to: NOTE(n) * 0.94, dur: i === 3 ? 0.8 : 0.26, type: 'sawtooth', vol: 0.13, at: i * 0.24, vib: 6 })))
  bus.on('poof', () => { noise({ dur: 0.25, f: 2400, to: 500, vol: 0.2 }); tone({ f: 900, to: 180, dur: 0.2, vol: 0.12 }) })
  bus.on('burn', () => noise({ dur: 0.7, f: 3800, to: 900, type: 'highpass', vol: 0.22 }))
  bus.on('traitor', () => tone({ f: 240, to: 90, dur: 0.22, type: 'square', vol: 0.16 }))
  bus.on('scramble', () => [520, 390, 660].forEach((f, i) => tone({ f, dur: 0.06, type: 'square', vol: 0.09, at: i * 0.06 })))
  bus.on('quake', () => { noise({ dur: 0.6, f: 160, to: 60, vol: 0.5 }); tone({ f: 58, to: 34, dur: 0.5, vol: 0.4 }) })
  bus.on('smash', () => { tone({ f: 150, to: 36, dur: 0.4, vol: 0.55 }); tone({ f: 2100, dur: 0.03, type: 'square', vol: 0.2 }) })
  bus.on('boss', ({ on }) => (on ? [36, 37, 36, 42] : [60, 64, 67, 72, 76]).forEach((n, i) => tone({ f: NOTE(n), dur: 0.5, type: 'sawtooth', vol: on ? 0.26 : 0.13, at: i * (on ? 0.3 : 0.1) })))
  bus.on('narrate', ({ text }) => { for (let i = 0; i < Math.min(9, text.length / 6); i++) tone({ f: 170 + ((text.charCodeAt(i * 5) || 60) % 9) * 16, dur: 0.05, type: 'square', vol: 0.05, at: i * 0.065 }) })
  bus.on('annoy', ({ n }) => { tone({ f: 420 - Math.min(n, 20) * 15, to: 200 - Math.min(n, 20) * 7, dur: 0.16 + n * 0.012, type: n > 9 ? 'sawtooth' : 'square', vol: 0.13 }) })
  bus.on('levelUp', () => {
    [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone({ f: NOTE(n), dur: 0.3, type: 'triangle', vol: 0.22, at: i * 0.07 }))
    for (const n of [60, 67, 72, 76, 84]) tone({ f: NOTE(n), dur: 1.8, type: 'sawtooth', vol: 0.07, at: 0.55, attack: 0.04 })
    noise({ dur: 1.2, f: 5000, to: 9000, type: 'bandpass', q: 0.7, vol: 0.14, at: 0.55 })
  })
  bus.on('ui', () => tone({ f: 620, to: 880, dur: 0.08, type: 'triangle', vol: 0.18 }))
}

function startAmbience() {
  if (!ctx) return
  // Breeze: slowly swelling filtered noise.
  const s = ctx.createBufferSource()
  s.buffer = noiseBuf
  s.loop = true
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 420
  const g = ctx.createGain()
  g.gain.value = 0.035
  const lfo = ctx.createOscillator()
  const lg = ctx.createGain()
  lfo.frequency.value = 0.11
  lg.gain.value = 0.02
  lfo.connect(lg).connect(g.gain)
  lfo.start()
  s.connect(f).connect(g).connect(sfx)
  s.start()
  // Songbirds at random intervals.
  const chirp = () => {
    if (!document.hidden && game().phase !== 'paused' && !game().snowland) {
      const base = 2300 + Math.random() * 1500
      const n = 2 + Math.floor(Math.random() * 4)
      for (let i = 0; i < n; i++) tone({ f: base * (1 + Math.random() * 0.15), to: base * (0.8 + Math.random() * 0.5), dur: 0.09, vol: 0.025, at: i * 0.12 })
    }
    setTimeout(chirp, 2500 + Math.random() * 5500)
  }
  chirp()
}

// --- Music: a small generative loop that tightens as the wolf closes in -----
let nextNote = 0
let beat = 0
const CHORDS = [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71]]
const TUNE = [2, -1, 3, 1, -1, 2, 1, -1, 3, -1, 2, 3, 1, -1, 2, -1, 1, -1, 2, 3, -1, 3, 2, -1, 1, 2, -1, 3, 2, -1, 1, -1]

function schedule() {
  if (!ctx || ctx.state !== 'running') return
  const { phase, stage } = game()
  if (nextNote < ctx.currentTime - 0.5) nextNote = ctx.currentTime + 0.05
  const danger = phase === 'playing' ? G.threat : 0
  const boss = phase === 'playing' && stage === 4
  while (nextNote < ctx.currentTime + 0.15) {
    const at = nextNote - ctx.currentTime
    if (phase !== 'paused' && phase !== 'gameover' && !(phase === 'victory' && G.phaseTime < 4.5)) {
      const chord = CHORDS[Math.floor(beat / 8) % 4]
      const i = beat % 32
      if (i % 4 === 0) tone({ f: NOTE(chord[0]), dur: 0.35, type: 'triangle', vol: 0.4, at, out: music })
      if (i % 4 === 2) for (const n of chord.slice(1)) tone({ f: NOTE(n), dur: 0.13, type: 'triangle', vol: 0.1, at, out: music })
      // Sleigh bells.
      if (game().snowland) for (const f of [4100, 5300, 6700]) tone({ f, dur: 0.07, vol: i % 2 ? 0.02 : 0.05, at, out: music })
      const m = TUNE[i]
      if (m > 0) tone({ f: NOTE(chord[m] + 12), dur: 0.26, vol: 0.2, at, out: music })
      if ((danger > 0.65 || boss) && i % 2 === 0) tone({ f: NOTE(chord[0] - 12), dur: 0.16, type: 'sawtooth', vol: 0.1, at, out: music })
      if (boss && i % 4 === 0) tone({ f: 130, to: 42, dur: 0.18, vol: 0.55, at, out: music })
    }
    beat++
    nextNote += 60 / (boss ? 148 : 112 + danger * 24) / 2
  }
}

let wired = false
/** Browsers only allow audio after a gesture, so unlock on the first one. */
export function installAudio(): () => void {
  if (!wired) { wired = true; wire() }
  const unlock = () => init()
  addEventListener('pointerdown', unlock)
  addEventListener('keydown', unlock)
  const onVis = () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()) }
  document.addEventListener('visibilitychange', onVis)
  const off = useGame.subscribe((s, p) => {
    if (s.muted !== p.muted) {
      save('bvw.muted', s.muted ? '1' : '0')
      if (ctx) master.gain.setTargetAtTime(s.muted ? 0 : 0.9, ctx.currentTime, 0.03)
    }
  })
  return () => {
    removeEventListener('pointerdown', unlock)
    removeEventListener('keydown', unlock)
    document.removeEventListener('visibilitychange', onVis)
    off()
  }
}
