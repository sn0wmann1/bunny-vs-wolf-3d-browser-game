import { num, t } from '../game/lang'
import { LangPicker } from './LangPicker'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { bus } from '../game/bus'
import { award, findEgg } from '../game/progress'
import { profile, useProfile } from '../game/profile'
import { game, useGame } from '../game/store'
import { C } from '../sim/chaos'
import { startRun } from '../sim/step'
import { CalmSwitch } from './Chaos'
import { SoundButton } from './Hud'

/** What it says after each press. The tone does not improve. */
const REPLIES = [
  'It says do not.',
  'You read it. I watched you read it.',
  'Ha ha. Very good. Now stop.',
  'I have moved the button. Problem solved.',
  'That was not an invitation to chase it.',
  'I am making a list. You are on it. You are all of it.',
  'Your carrots are being audited.',
  'Smaller button. Smaller temptation.',
  'HOW ARE YOUR FINGERS THIS ACCURATE?',
  'Fine. Uninstalling the game.',
  'Obviously I was bluffing. Obviously.',
  'One of these is real. Choose wisely.',
  'I hate that you are good at this.',
  'I have told the wolf where you live.',
  'THE BOOK IS TILTING. THIS IS YOUR FAULT.',
  'Please. I have a family. They are buttons.',
  'LAST WARNING. I MEAN IT THIS TIME.',
  'I am fetching the developer.',
  'They are putting their shoes on.',
  'THEY ARE HERE.',
]
const END = REPLIES.length
/** Where the runaway button goes, as percent offsets. */
const DODGES = [[0, 0], [-60, 30], [70, -10], [-80, -20], [40, 60], [80, 25]]

function Annoy() {
  const past = useProfile((p) => p.annoyed)
  const [n, setN] = useState(0)
  const [un, setUn] = useState(-1)
  const [real, setReal] = useState(0)
  const [wrong, setWrong] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => { timers.current.forEach(clearTimeout); game().set({ anger: 0 }) }, [])
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))

  const press = () => {
    if (n >= END) return
    const k = n + 1
    setN(k)
    setWrong(false)
    useProfile.setState((p) => ({ annoyed: p.annoyed + 1 }))
    game().set({ anger: Math.min(6, Math.floor(k / 3)) })
    bus.emit('annoy', { n: k })
    if (k > 8) bus.emit('shake', { power: 0.2 + k * 0.03 })
    if (k === 10) {
      setUn(0)
      for (let i = 1; i <= 10; i++) later(() => setUn(i === 10 ? -1 : i * 11), i * 260)
    }
    if (k === 12) setReal(Math.floor(Math.random() * 3))
    if (k === END) {
      later(() => {
        findEgg('annoy')
        award('menace')
        // They really are here.
        C.summon = true
        game().set({ mode: 'chaos', chaosLevel: 3, anger: 0 })
        startRun()
      }, 1500)
    }
  }
  const dodge = n >= 4 && n < 8 ? DODGES[(n * 2) % DODGES.length] : [0, 0]
  const scale = n >= 8 && n < 10 ? 0.55 : 1 + Math.min(0.12, n * 0.006)
  const label = n >= END ? t('RUN') : n >= 15 ? t('PLEASE DO NOT') : n >= 8 && n < 10 ? t('no') : t('DO NOT ANNOY THE GAME')
  const text = t(wrong ? 'Wrong one. That was a decoy. It has feelings.' : n ? REPLIES[n - 1] : past >= END ? 'Oh. It is you again.' : 'This setting does nothing. Leave it alone.')
  return (
    <div className="annoy">
      <p key={`${n}${wrong}`} role="status" className={n >= 8 ? 'loud' : ''}>{text}</p>
      <div className="annoy-pen">
        {un >= 0
          ? <div className="uninstall" role="progressbar" aria-label={t('Uninstalling…')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={un}><div style={{ transform: `scaleX(${un / 100})` }} /><b>{t('Uninstalling…')} {un}%</b></div>
          : n === 12
            ? [0, 1, 2].map((i) => <button type="button" key={i} className="btn btn-no" onClick={i === real ? press : () => { setWrong(true); setReal(Math.floor(Math.random() * 3)); bus.emit('denied', {}) }}>{t('NO')}</button>)
            : <button type="button" className="btn btn-no" disabled={n >= END} style={{ '--x': `${dodge[0]}px`, '--y': `${dodge[1] / 3}px`, '--s': scale } as CSSProperties} onClick={press}>{label}</button>}
      </div>
      {past > 0 && <small>{t('Times annoyed: {n}', { n: num(past) })}{profile().awards.includes('menace') ? t('. Noted. Permanently.') : ''}</small>}
    </div>
  )
}

export function SettingsPage() {
  const calm = useGame((s) => s.calm)
  const muted = useGame((s) => s.muted)
  const inRun = useGame((s) => s.phase === 'paused')
  return (
    <>
      <LangPicker />
      <div className="setting"><SoundButton /><span><b>{t('Sound')}</b><small>{t(muted ? 'Off' : 'On')}</small></span></div>
      <CalmSwitch on={calm} />
      <h3>{t('Other')}</h3>
      {inRun ? <p className="empty">{t('There is one more setting, but it asks not to be touched during a run.')}</p> : <Annoy />}
      <p className="legal"><a href="https://bunny-vs-wolf.vercel.app/privacy.html" target="_blank" rel="noreferrer">{t('Privacy policy')}</a></p>
    </>
  )
}
