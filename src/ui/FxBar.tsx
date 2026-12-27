import { t } from '../game/lang'
import { useEffect, useRef, useState } from 'react'
import { bus } from '../game/bus'
import { codeOf, type CodeId } from '../game/codes'
import { useGame } from '../game/store'
import { G } from '../sim/state'
import { EMBLEMS } from './emblems'
import { useRaf } from './useRaf'

function Pill({ id }: { id: CodeId }) {
  const c = codeOf(id)!
  const ref = useRef<HTMLDivElement>(null)
  useRaf(() => ref.current?.style.setProperty('--left', String(c.dur ? (G.left[id] ?? 0) / c.dur : 1)))
  return <div className="fx" ref={ref} role="img" aria-label={t('{code} active', { code: id })} style={{ '--glow': c.color } as React.CSSProperties}>{EMBLEMS[c.icon]}</div>
}

/** Under the score: XP as it comes in, and which codes are running. */
export function FxBar() {
  const fx = useGame((s) => s.fx)
  const assisted = useGame((s) => s.assisted)
  const [xp, setXp] = useState(0)
  useEffect(() => {
    let sum = 0
    let timer = 0
    const off = bus.on('xp', ({ n }) => { sum += n; setXp(sum); clearTimeout(timer); timer = window.setTimeout(() => { sum = 0; setXp(0) }, 1500) })
    return () => { off(); clearTimeout(timer) }
  }, [])
  return (
    <div className="fxbar">
      {xp > 0 && <span className="xp-pop" key={xp}>+{xp} XP</span>}
      {assisted && <span className="assisted">{t('Assisted')}</span>}
      {fx.length > 0 && <div>{fx.map((id) => <Pill key={id} id={id} />)}</div>}
    </div>
  )
}
