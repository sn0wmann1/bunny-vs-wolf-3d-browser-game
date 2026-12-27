import type { ReactNode } from 'react'
import { bus } from '../game/bus'

export const click = (fn: () => void) => () => { bus.emit('ui', {}); fn() }

export function Btn({ children, onClick, kind = '', focus }: { children: ReactNode; onClick: () => void; kind?: string; focus?: boolean }) {
  return <button type="button" className={`btn ${kind}`} onClick={click(onClick)} autoFocus={focus}>{children}</button>
}
