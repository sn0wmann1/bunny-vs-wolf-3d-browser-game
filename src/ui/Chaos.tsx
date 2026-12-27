import { num, t } from '../game/lang'
import { useEffect, useRef, useState } from 'react'
import { bus } from '../game/bus'
import { DIFFICULTY, eventOf, type ChaosLevel } from '../game/chaosData'
import { game, save, useGame } from '../game/store'
import { C, closeFakeWin } from '../sim/chaos'
import { startRun } from '../sim/step'
import { PlayIcon } from './icons'
import { useRaf } from './useRaf'

/** Pick how much trouble you want. */
export function ChaosMenu() {
  const level = useGame((s) => s.chaosLevel)
  const calm = useGame((s) => s.calm)
  const best = useGame((s) => s.chaosBest)
  const pick = (l: ChaosLevel) => { bus.emit('ui', {}); game().set({ chaosLevel: l }); save('bvw.chaosLevel', String(l)) }
  const go = () => { bus.emit('ui', {}); game().set({ mode: 'chaos' }); startRun() }
  return (
    <div className="screen shade">
      <div className="panel chaos-menu" role="dialog" aria-label={t('Chaos Mode')}>
        <h2>{t('Chaos Mode')}</h2>
        <p>{t('Same wolf. Same carrots. The game itself is against you.')}</p>
        <div className="levels" role="radiogroup" aria-label={t('Difficulty')}>
          {([1, 2, 3] as ChaosLevel[]).map((l) => (
            <button type="button" key={l} role="radio" aria-checked={l === level} className={`lv${l}`} onClick={() => pick(l)}>
              <b>{t(DIFFICULTY[l].name)}</b><small>{t(DIFFICULTY[l].text)}</small>
            </button>
          ))}
        </div>
        <CalmSwitch on={calm} />
        <div className="row">
          <button type="button" className="btn btn-soft" onClick={() => { bus.emit('ui', {}); game().set({ chaosMenu: false }) }}>{t('Back')}</button>
          <button type="button" className="btn btn-big btn-chaos" autoFocus onClick={go}><PlayIcon />{t('Bring it on')}</button>
        </div>
        {best > 0 && <small className="chaos-best">{t('Chaos best')} {num(best)}</small>}
      </div>
    </div>
  )
}

export function CalmSwitch({ on }: { on: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => { bus.emit('ui', {}); save('bvw.calm', on ? '0' : '1'); game().set({ calm: !on }) }}>
      <i aria-hidden="true" /><span><b>{t('Calm effects')}</b><small>{t('No spinning camera or screen glitches, less shaking')}</small></span>
    </button>
  )
}

/** The bar that fills before something goes wrong. Sits inside the wolf's card. */
export function ChaosMeter() {
  const fill = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const live = useGame((s) => s.chaos)
  useRaf(() => {
    if (!fill.current) return
    // While trouble is running, the bar shows how much of it is left.
    const id = game().chaos.at(-1)
    const def = id && eventOf(id)
    const k = def ? (C.left[def.id] ?? 0) / (def.dur * DIFFICULTY[game().chaosLevel].stretch) : C.meter / 100
    fill.current.style.transform = `scaleX(${Math.min(1, Math.max(0, k))})`
    box.current?.classList.toggle('soon', !id && C.meter > 80)
  })
  const id = live.at(-1)
  return <div className={`chaos-bar ${id ? 'live' : ''}`} ref={box} role="img" aria-label={id ? `${t('Chaos')}: ${t(eventOf(id).title)}` : t('Chaos meter')}><div ref={fill} /><b>{t(id ? eventOf(id).title : 'Chaos')}</b></div>
}

/** The narrator. Unhelpful, always. */
export function Narrator() {
  const [line, setLine] = useState<{ id: number; text: string } | null>(null)
  const phase = useGame((s) => s.phase)
  const mode = useGame((s) => s.mode)
  const touch = useGame((s) => s.inputMode === 'touch')
  useEffect(() => {
    let n = 0
    let timer = 0
    const off = bus.on('narrate', ({ text }) => { setLine({ id: ++n, text }); clearTimeout(timer); timer = window.setTimeout(() => setLine(null), 2600 + text.length * 38) })
    return () => { off(); clearTimeout(timer) }
  }, [])
  if (!line || mode !== 'chaos' || phase === 'menu') return null
  return <div key={line.id} className={`narrator ${touch ? 'touchy' : ''} on-${phase}`} role="status"><i aria-hidden="true">🎙</i><p>{line.text}</p></div>
}

/** A victory screen of outstanding quality and no truth whatsoever. */
export function FakeWin() {
  const on = useGame((s) => s.fakeWin && s.phase === 'playing')
  if (!on) return null
  return (
    <div className="screen shade fake">
      <div className="panel" role="dialog" aria-label={t('You win!')}>
        <h2>{t('You win!')}</h2>
        <p>{t('The wolf has resigned. Please collect your prize.')}</p>
        <div className="final"><b>99,999,999</b><span>{t('New galaxy record!')}</span></div>
        <button type="button" className="btn btn-big" onClick={() => closeFakeWin(true)}>{t('Collect prize')}</button>
        <small>{t('* You did not win. This is very small print.')}</small>
      </div>
    </div>
  )
}

/** Torn strips and colour fringes over the whole picture. No flashing. */
export function Glitch() {
  const on = useGame((s) => s.chaos.includes('GLITCH') && s.phase === 'playing')
  useEffect(() => {
    const app = document.querySelector('.app')
    app?.classList.toggle('glitching', on)
    return () => app?.classList.remove('glitching')
  }, [on])
  if (!on) return null
  return <div className="glitch" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ top: `${(i * 37 + 8) % 92}%`, height: `${3 + (i * 5) % 9}%`, animationDelay: `${-i * 0.53}s` }} />)}<b>{t('ERROR 418: BUNNY IS A TEAPOT')}</b></div>
}
