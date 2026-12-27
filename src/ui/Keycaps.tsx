import { t } from '../game/lang'
import { useEffect, useRef, useState } from 'react'
import { STAGES } from '../game/config'
import { input, type Control } from '../game/input'
import { useGame } from '../game/store'
import { G } from '../sim/state'
import { LockIcon } from './icons'
import { useRaf } from './useRaf'

function Key({ c, label, sub, wide, locked, cool }: {
  c: Control; label: string; sub?: string; wide?: 'shift' | 'space' | 'esc'; locked?: boolean; cool?: () => number
}) {
  const [down, setDown] = useState(false)
  const bar = useRef<HTMLSpanElement>(null)
  useEffect(() => input.subscribe(() => setDown(input.isDown(c))), [c])
  useRaf(() => { if (bar.current && cool) bar.current.style.transform = `scaleX(${cool()})` })
  return (
    <button
      type="button" tabIndex={-1} aria-label={sub ? `${label}: ${sub}` : label}
      className={`key ${wide ? `key-${wide}` : ''} ${down ? 'down' : ''} ${locked ? 'locked' : ''}`}
      onPointerDown={(e) => { e.preventDefault(); input.press(c) }}
      onPointerUp={() => input.release(c)} onPointerLeave={() => input.release(c)} onPointerCancel={() => input.release(c)}
    >
      <span className="cap">
        <b>{label}</b>
        {sub && <i>{locked ? <LockIcon /> : null}{sub}</i>}
        {cool && !locked && <span className="cool" ref={bar} />}
      </span>
    </button>
  )
}

/** Real-looking keyboard cluster. Lights up with the keys and is clickable. */
export function Keycaps() {
  const stage = useGame((s) => s.stage)
  const def = STAGES[stage]
  const noDash = useGame((s) => s.stage < 2 && !s.fx.includes('SUPERDASH'))
  return (
    <div className="keys" aria-label={t('Keyboard controls')}>
      <div className="keys-move">
        <Key c="up" label="W" sub="↑" />
        <Key c="left" label="A" sub="←" />
        <Key c="down" label="S" sub="↓" />
        <Key c="right" label="D" sub="→" />
      </div>
      <div className="keys-act">
        <div className="keys-row">
          <Key c="pause" label="Esc" wide="esc" />
          <Key c="dash" label="Shift" sub={t('Dash')} wide="shift" locked={noDash} cool={() => G.bunny.cdDash / 1.5} />
        </div>
        <Key c="action" label="Space" sub={t(def.action)} wide="space" cool={() => G.bunny.cdAction / def.actionCooldown} />
      </div>
    </div>
  )
}
