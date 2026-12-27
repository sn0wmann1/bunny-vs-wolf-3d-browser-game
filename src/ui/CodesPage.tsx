import { t } from '../game/lang'
import { useState } from 'react'
import { bus } from '../game/bus'
import { activate, unlocked } from '../game/cheats'
import { CODES, type Code } from '../game/codes'
import { levelFor, useProfile } from '../game/profile'
import { useGame } from '../game/store'
import { G } from '../sim/state'
import { EMBLEMS } from './emblems'

const STARS = { Common: 1, Rare: 2, Epic: 3, Legendary: 4 }
const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']

/** On-screen letters, for phones and anyone who likes pressing buttons. */
function Keypad() {
  const [word, setWord] = useState('')
  const [bad, setBad] = useState(0)
  const go = () => {
    if (!word) return
    if (!CODES.some((c) => c.id === word)) { setBad(bad + 1); bus.emit('denied', {}) } else activate(word)
    setWord('')
  }
  const tap = (fn: () => void) => () => { bus.emit('ui', {}); fn() }
  return (
    <div className="pad" role="group" aria-label={t('Enter a code')}>
      <output key={bad} className={`pad-word ${bad && !word ? 'bad' : ''}`} aria-live="polite">{word || t(bad ? 'No such code' : 'Tap out a code')}</output>
      {KEYS.map((row, i) => (
        <div key={row}>
          {i === 2 && <button type="button" className="pad-wide" aria-label={t('Delete')} onClick={tap(() => setWord(word.slice(0, -1)))}>⌫</button>}
          {[...row].map((k) => <button type="button" key={k} onClick={tap(() => setWord((word + k).slice(0, 14)))}>{k}</button>)}
          {i === 2 && <button type="button" className="pad-wide pad-go" onClick={go}>{t('Go')}</button>}
        </div>
      ))}
    </div>
  )
}

function Card({ c, open }: { c: Code; open: boolean }) {
  const on = useGame((s) => s.fx.includes(c.id))
  const armed = useGame((s) => s.armed.includes(c.id))
  const paused = useGame((s) => s.phase === 'paused')
  const wait = paused && !on ? Math.ceil(G.cool[c.id] ?? 0) : 0
  const time = c.kind === 'toggle' ? t('On / off') : c.dur ? t('Lasts {n}s, recharges {m}s', { n: c.dur, m: c.cooldown }) : t('Recharges {n}s', { n: c.cooldown })
  const verb = c.kind === 'toggle' ? t(on ? 'Switch off' : 'Switch on') : on ? t('{n}s left', { n: Math.ceil(G.left[c.id] ?? 0) }) : wait ? t('Ready in {n}s', { n: wait }) : t(armed ? 'Next run ✓' : paused ? 'Use now' : 'Use next run')
  return (
    <li className={`code r-${c.rarity} ${open ? '' : 'shut'} ${on || armed ? 'on' : ''}`} style={{ '--glow': c.color } as React.CSSProperties} data-code={c.id}>
      <div className="code-art">{EMBLEMS[c.icon]}</div>
      <div className="code-text">
        <b>{c.id}</b>
        <small><i aria-hidden="true">{'★'.repeat(STARS[c.rarity])}</i> {t(c.rarity)} · {t(c.category)}</small>
        <p>{t(open ? c.desc : 'The ink on this page is still hidden…')}</p>
        {open && <small>{time}</small>}
      </div>
      {open
        ? <button type="button" className="btn btn-soft" aria-pressed={on || armed} disabled={(on && c.kind !== 'toggle') || wait > 0} onClick={() => activate(c.id)}>{verb}</button>
        : <span className="code-lock">{t('Unlock at Level {n}', { n: c.level })}</span>}
    </li>
  )
}

export function CodesPage() {
  const lvl = useProfile((p) => levelFor(p.xp))
  const [pad, setPad] = useState(false)
  const count = CODES.filter(unlocked).length
  return (
    <>
      <div className="book-lead">
        <p><b>{t('{n} of {m}', { n: count, m: CODES.length })}</b> {t('codes found. Type one any time, or tap its button. Runs that use codes earn no XP and are not ranked.')}</p>
        <button type="button" className="btn btn-soft" aria-expanded={pad} onClick={() => { bus.emit('ui', {}); setPad(!pad) }}>{t(pad ? 'Hide letters' : 'Enter a code')}</button>
      </div>
      {pad && <Keypad />}
      <ul className="codes">{CODES.map((c) => <Card key={c.id} c={c} open={c.level <= lvl} />)}</ul>
    </>
  )
}
