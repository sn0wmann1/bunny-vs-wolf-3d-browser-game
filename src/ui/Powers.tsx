import { useRef, type ReactNode } from 'react'
import { WAVES } from '../game/config'
import { t } from '../game/lang'
import { GIFT_EVERY, powerOf, type PowerId } from '../game/powers'
import { useGame } from '../game/store'
import { G } from '../sim/state'
import { BunnyIcon, S } from './icons'
import { useRaf } from './useRaf'

const INK = '#4a2c1a'
const ICONS: Record<PowerId, ReactNode> = {
  friends: <BunnyIcon />,
  shield: <S stroke={INK} strokeWidth={2.2}><path d="M16 3c4 2.500 7 3 10 3 0 11-3 18-10 23C9 24 6 17 6 6c3 0 6-.5 10-3z" fill="#4fc3ff" /><path d="M16 8v16" stroke="#fff" strokeWidth={2.6} /></S>,
  magnet: <S stroke={INK} strokeWidth={2.2}><path d="M6 27V15a10 10 0 0 1 20 0v12h-6V15a4 4 0 0 0-8 0v12z" fill="#e8334a" /><path d="M6 22h6v5H6zM20 22h6v5h-6z" fill="#fff" /></S>,
  frost: <S stroke="#2b86c4" strokeWidth={3}><path d="M16 3v26M5 9.500l22 13M27 9.500l-22 13M12 5l4 3 4-3M12 27l4-3 4 3" /></S>,
}

export const GiftIcon = () => <S stroke={INK} strokeWidth={2.2}><path d="M6 14h20v14H6z" fill="#ff7ab8" /><path d="M4 9h24v5H4z" fill="#ffa6d0" /><path d="M16 9v19" stroke="#fff3b0" strokeWidth={3.4} /><path d="M16 9c-2-6-8-6-7-2 .5 2 4 2 7 2zM16 9c2-6 8-6 7-2-.5 2-4 2-7 2z" fill="#fff3b0" /></S>

function Pill({ id }: { id: PowerId }) {
  const p = powerOf(id)
  const ref = useRef<HTMLDivElement>(null)
  useRaf(() => ref.current?.style.setProperty('--left', String(p.dur ? Math.min(1, (G.power[id] ?? 0) / p.dur) : 1)))
  return <div className="fx power" ref={ref} role="img" aria-label={t('{code} active', { code: t(p.name) })} style={{ '--glow': p.color } as React.CSSProperties}>{ICONS[id]}</div>
}

/** Super powers in effect. */
export function PowerPills() {
  const powers = useGame((s) => s.powers)
  return powers.length ? <div className="fxbar"><div>{powers.map((id) => <Pill key={id} id={id} />)}</div></div> : null
}

export function WaveTag() {
  const wave = useGame((s) => s.wave)
  if (useGame((s) => s.mode) !== 'normal') return null
  return <div className="wave" key={wave}>{t('Wave {n} of {m}', { n: wave, m: WAVES.length })}</div>
}

/** Dots that fill with every carrot until the next gift appears. */
export function GiftMeter() {
  const charge = useGame((s) => s.charge)
  if (useGame((s) => s.mode) !== 'normal') return null
  return <div className="charge" role="img" aria-label={t('Next gift: {n} of {m} carrots', { n: charge, m: GIFT_EVERY })}><GiftIcon />{Array.from({ length: GIFT_EVERY }, (_, i) => <i key={i} className={i < charge ? 'on' : ''} />)}</div>
}
