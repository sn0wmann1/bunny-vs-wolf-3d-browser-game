import { t } from '../game/lang'
import { useRef } from 'react'
import { GROWTH_MAX, MAX_HEALTH, STAGES, type Stage } from '../game/config'
import { bus } from '../game/bus'
import { togglePause } from '../game/input'
import { game, useGame } from '../game/store'
import { overlay } from '../scene/ScreenOverlay'
import { G } from '../sim/state'
import { startRun } from '../sim/step'
import { BunnyIcon, CarrotIcon, HeartIcon, PauseIcon, RestartIcon, SoundIcon, WolfIcon } from './icons'
import { ChaosMeter } from './Chaos'
import { FxBar } from './FxBar'
import { Keycaps } from './Keycaps'
import { GiftIcon, GiftMeter, PowerPills, WaveTag } from './Powers'
import { TouchControls } from './TouchControls'
import { useRaf } from './useRaf'

export function SoundButton() {
  const muted = useGame((s) => s.muted)
  return (
    <button type="button" className="round" aria-label={t(muted ? 'Turn sound on' : 'Turn sound off')} aria-pressed={!muted}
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
        <b key={stage}>{t(STAGES[stage].name)}</b>
        <span>{next ? t('{n} to grow', { n: next.need - growth }) : t('Max size')}</span>
      </div>
      <div className="growth-bar" role="progressbar" aria-label={t('Bunny growth')} aria-valuemin={0} aria-valuemax={GROWTH_MAX} aria-valuenow={growth}>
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
  const pack = useGame((s) => s.pack)
  const patience = useGame((s) => s.patience)
  const chaos = useGame((s) => s.mode === 'chaos')
  const fill = useRef<HTMLDivElement>(null)
  const mood = useRef<HTMLSpanElement>(null)
  const box = useRef<HTMLDivElement>(null)
  useRaf(() => {
    if (!fill.current) return
    fill.current.style.transform = `scaleX(${G.threat})`
    const now = t(G.mood)
    if (mood.current && mood.current.textContent !== now) mood.current.textContent = now
    box.current?.classList.toggle('hot', G.threat > 0.8)
  })
  if (patience !== null) {
    return (
      <div className="threat boss">
        <svg className="threat-face" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 3v22l6-5 4 9 4-2-4-8h8z" fill="#fff" stroke="#4a2c1a" strokeWidth={2} strokeLinejoin="round" /><path d="M11 11l3 2M19 11l-2 2" stroke="#a3121f" strokeWidth={2} strokeLinecap="round" /></svg>
        <div className="threat-body">
          <div className="threat-top"><b>{t('The Developer')}</b><span>{t('Angry')}</span></div>
          <div className="patience" role="img" aria-label={t('Patience left: {n} of 6', { n: patience })}>{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < patience ? 'on' : ''} />)}</div>
          <small>{t('Patience')}</small>
        </div>
      </div>
    )
  }
  return (
    <div className="threat" ref={box}>
      <WolfIcon className="threat-face" />
      <div className="threat-body">
        <div className={`threat-top ${pack.length > 1 ? 'many' : ''}`}><b>{t(pack.length > 1 ? 'Wolves' : 'Wolf')}</b><span ref={mood} /></div>
        <div className="threat-bar" aria-label={t('Wolf threat')}><div ref={fill} /></div>
        {(stage >= 3 || pack.length > 1) && <div className="pack">{pack.map((hp, i) => <div key={i} className={`wolf-hp ${hp > 0 ? '' : 'out'}`} role="progressbar" aria-label={t('Wolf health')} aria-valuenow={Math.round(hp * 100)}><div style={{ transform: `scaleX(${hp})` }} /></div>)}</div>}
        {chaos && <ChaosMeter />}
      </div>
    </div>
  )
}

export function Hud() {
  const health = useGame((s) => s.health)
  const carrots = useGame((s) => s.carrots)
  const banner = useGame((s) => s.banner)
  const mode = useGame((s) => s.inputMode)
  const phase = useGame((s) => s.phase)
  const live = phase === 'playing'
  return (
    <div className={`hud ${live ? '' : 'hud-off'} mode-${mode}`} inert={!live}>
      <div className="floats" ref={(el) => { overlay.floats = el }} aria-hidden="true" />
      <div className="pin pin-wolf" ref={(el) => { overlay.wolf = el }} aria-hidden="true"><em /><WolfIcon /></div>
      <div className="pin pin-carrot" ref={(el) => { overlay.carrot = el }} aria-hidden="true"><em /><CarrotIcon /></div>
      <div className="pin pin-gift" ref={(el) => { overlay.gift = el }} aria-hidden="true"><em /><GiftIcon /></div>

      <div className="hud-left">
        <div className="card me">
          <BunnyIcon className="me-face" />
          <div className="me-body">
            <div className={`hearts ${health === 1 ? 'last' : ''}`} role="img" aria-label={t('Health: {n} of {m}', { n: health, m: MAX_HEALTH })}>
              {Array.from({ length: MAX_HEALTH }, (_, i) => <HeartIcon key={`${i}${i < health}`} full={i < health} />)}
            </div>
            <Growth />
          </div>
        </div>
        <div className="food">
          <div className="card carrots" key={carrots} aria-label={`${t('Carrots')}: ${carrots}`}>
            <CarrotIcon /><b>{carrots}</b>
          </div>
          <GiftMeter />
        </div>
      </div>

      <div className="hud-mid"><Threat /></div>

      <div className="hud-right">
        <div className="btns">
          <button type="button" className="round" aria-label={t('Restart')} onClick={(e) => { e.currentTarget.blur(); bus.emit('ui', {}); startRun() }}><RestartIcon /></button>
          <SoundButton />
          <button type="button" className="round round-main" aria-label={t('Pause')} onClick={(e) => { e.currentTarget.blur(); togglePause() }}><PauseIcon /></button>
        </div>
        <WaveTag />
        <PowerPills />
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
