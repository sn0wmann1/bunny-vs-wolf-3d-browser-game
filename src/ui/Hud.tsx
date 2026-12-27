import { useRef } from 'react'
import { GROWTH_MAX, MAX_HEALTH, STAGES, type Stage } from '../game/config'
import { bus } from '../game/bus'
import { togglePause } from '../game/input'
import { game, useGame } from '../game/store'
import { overlay } from '../scene/ScreenOverlay'
import { G } from '../sim/state'
import { startRun } from '../sim/step'
import { BunnyIcon, CarrotIcon, HeartIcon, PauseIcon, RestartIcon, SoundIcon, WolfIcon } from './icons'
import { FxBar } from './FxBar'
import { Keycaps } from './Keycaps'
import { TouchControls } from './TouchControls'
import { useRaf } from './useRaf'

export function SoundButton() {
  const muted = useGame((s) => s.muted)
  return (
    <button type="button" className="round" aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={!muted}
      onClick={(e) => { game().set({ muted: !muted }); e.currentTarget.blur() }}>
      <SoundIcon on={!muted} />
    </button>
  )
}

function Growth() {
  const growth = useGame((s) => s.growth)
  const stage = useGame((s) => s.stage)
  const next = stage < 4 ? STAGES[(stage + 1) as Stage] : null
  return (
    <div className="growth">
      <div className="growth-top">
        <b key={stage}>{STAGES[stage].name}</b>
        <span>{next ? `${next.need - growth} to grow` : 'Max size'}</span>
      </div>
      <div className="growth-bar" role="progressbar" aria-label="Bunny growth" aria-valuemin={0} aria-valuemax={GROWTH_MAX} aria-valuenow={growth}>
        <div className="growth-fill" style={{ transform: `scaleX(${growth / GROWTH_MAX})` }} />
        {([2, 3, 4] as Stage[]).map((s) => (
          <i key={s} className={stage >= s ? 'on' : ''} style={{ left: `${(STAGES[s].need / GROWTH_MAX) * 100}%` }}>{s}</i>
        ))}
      </div>
    </div>
  )
}

function Threat() {
  const stage = useGame((s) => s.stage)
  const hp = useGame((s) => s.wolfHp)
  const fill = useRef<HTMLDivElement>(null)
  const mood = useRef<HTMLSpanElement>(null)
  const box = useRef<HTMLDivElement>(null)
  useRaf(() => {
    if (!fill.current) return
    fill.current.style.transform = `scaleX(${G.threat})`
    if (mood.current && mood.current.textContent !== G.mood) mood.current.textContent = G.mood
    box.current?.classList.toggle('hot', G.threat > 0.8)
  })
  return (
    <div className="threat" ref={box}>
      <WolfIcon className="threat-face" />
      <div className="threat-body">
        <div className="threat-top"><b>Wolf</b><span ref={mood} /></div>
        <div className="threat-bar" aria-label="Wolf threat"><div ref={fill} /></div>
        {stage >= 3 && <div className="wolf-hp" role="progressbar" aria-label="Wolf health" aria-valuenow={hp}><div style={{ transform: `scaleX(${hp / 100})` }} /></div>}
      </div>
    </div>
  )
}

export function Hud() {
  const health = useGame((s) => s.health)
  const carrots = useGame((s) => s.carrots)
  const score = useGame((s) => s.score)
  const combo = useGame((s) => s.combo)
  const banner = useGame((s) => s.banner)
  const mode = useGame((s) => s.inputMode)
  const phase = useGame((s) => s.phase)
  const live = phase === 'playing'
  return (
    <div className={`hud ${live ? '' : 'hud-off'} mode-${mode}`} inert={!live}>
      <div className="floats" ref={(el) => { overlay.floats = el }} aria-hidden="true" />
      <div className="pin pin-wolf" ref={(el) => { overlay.wolf = el }} aria-hidden="true"><em /><WolfIcon /></div>
      <div className="pin pin-carrot" ref={(el) => { overlay.carrot = el }} aria-hidden="true"><em /><CarrotIcon /></div>

      <div className="hud-left">
        <div className="card me">
          <BunnyIcon className="me-face" />
          <div className="me-body">
            <div className={`hearts ${health === 1 ? 'last' : ''}`} role="img" aria-label={`Health: ${health} of ${MAX_HEALTH}`}>
              {Array.from({ length: MAX_HEALTH }, (_, i) => <HeartIcon key={`${i}${i < health}`} full={i < health} />)}
            </div>
            <Growth />
          </div>
        </div>
        <div className="card carrots" key={carrots} aria-label={`Carrots: ${carrots}`}>
          <CarrotIcon /><b>{carrots}</b>
        </div>
      </div>

      <div className="hud-mid"><Threat /></div>

      <div className="hud-right">
        <div className="btns">
          <button type="button" className="round" aria-label="Restart" onClick={(e) => { e.currentTarget.blur(); bus.emit('ui', {}); startRun() }}><RestartIcon /></button>
          <SoundButton />
          <button type="button" className="round round-main" aria-label="Pause" onClick={(e) => { e.currentTarget.blur(); togglePause() }}><PauseIcon /></button>
        </div>
        <div className="score"><b>{score.toLocaleString()}</b>{combo > 1 && <span key={combo}>x{combo} combo</span>}</div>
        <FxBar />
      </div>

      {banner && live && (
        <div className="banner" key={banner.id} role="status"><b>{banner.title}</b><span>{banner.sub}</span></div>
      )}
      {live && health === 1 && <div className="danger" aria-hidden="true" />}
      {live && (mode === 'touch' ? <TouchControls /> : <Keycaps />)}
    </div>
  )
}
