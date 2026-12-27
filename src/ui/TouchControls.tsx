import { t } from '../game/lang'
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { STAGES } from '../game/config'
import { input } from '../game/input'
import { useGame } from '../game/store'
import { G } from '../sim/state'
import { DashIcon, LockIcon, actionIcon } from './icons'
import { useRaf } from './useRaf'

const REACH = 52

/** Floating joystick: appears under the thumb anywhere in the left half. */
function Joystick() {
  const zone = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const st = useRef({ id: -1, x: 0, y: 0 })

  const move = (e: PointerEvent) => {
    if (e.pointerId !== st.current.id) return
    let dx = e.clientX - st.current.x
    let dy = e.clientY - st.current.y
    const len = Math.hypot(dx, dy)
    if (len > REACH) {
      // Drag the base along so direction changes stay instant.
      const extra = len - REACH
      st.current.x += (dx / len) * extra
      st.current.y += (dy / len) * extra
      dx = (dx / len) * REACH
      dy = (dy / len) * REACH
      place()
    }
    knob.current!.style.transform = `translate(${dx}px, ${dy}px)`
    const m = Math.min(1, len / REACH)
    // Small dead zone, then reach full speed early.
    const k = m < 0.16 ? 0 : Math.min(1, m * 1.35) / (Math.min(len, REACH) || 1)
    input.stick.x = dx * k
    input.stick.y = -dy * k
  }
  const place = () => {
    const r = zone.current!.getBoundingClientRect()
    base.current!.style.left = `${st.current.x - r.left}px`
    base.current!.style.top = `${st.current.y - r.top}px`
  }
  const end = (e: PointerEvent) => {
    if (e.pointerId !== st.current.id) return
    st.current.id = -1
    input.stick.x = input.stick.y = 0
    knob.current!.style.transform = ''
    base.current!.style.left = base.current!.style.top = ''
    base.current!.classList.remove('live')
  }
  useEffect(() => () => { input.stick.x = input.stick.y = 0 }, [])
  return (
    <div
      ref={zone} className="joy-zone" data-testid="joystick"
      onPointerDown={(e) => {
        if (st.current.id !== -1) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        st.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        base.current!.classList.add('live')
        place()
      }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
    >
      <div className="joy" ref={base}><div className="joy-knob" ref={knob} /></div>
    </div>
  )
}

function TouchButton({ c, className, label, locked, cool, children }: {
  c: 'action' | 'dash'; className: string; label: string; locked?: boolean; cool: () => number; children: ReactNode
}) {
  const ref = useRef<HTMLButtonElement>(null)
  useRaf(() => ref.current?.style.setProperty('--cool', String(cool())))
  const up = () => { input.release(c); ref.current?.classList.remove('down') }
  return (
    <button
      ref={ref} type="button" className={`tbtn ${className} ${locked ? 'locked' : ''}`} aria-label={label}
      onPointerDown={(e) => { e.preventDefault(); input.press(c); ref.current?.classList.add('down') }}
      onPointerUp={up} onPointerCancel={up} onPointerLeave={up}
    >
      {children}<span>{label}</span>
    </button>
  )
}

export function TouchControls() {
  const stage = useGame((s) => s.stage)
  const def = STAGES[stage]
  const noDash = useGame((s) => s.stage < 2 && !s.fx.includes('SUPERDASH'))
  const Icon = actionIcon[def.action]
  return (
    <div className="touch">
      <Joystick />
      <TouchButton c="dash" className="tbtn-dash" label={t('Dash')} locked={noDash} cool={() => G.bunny.cdDash / 1.5}>
        {noDash ? <LockIcon /> : <DashIcon />}
      </TouchButton>
      <TouchButton c="action" className={`tbtn-action act-${def.action}`} label={t(def.action)} cool={() => G.bunny.cdAction / def.actionCooldown}>
        <Icon />
      </TouchButton>
    </div>
  )
}
