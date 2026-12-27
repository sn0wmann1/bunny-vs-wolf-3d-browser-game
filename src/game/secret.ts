import { t } from './lang'
import { bus } from './bus'
import { game } from './store'

/** Up up down down left right left right B A. `*` is a tap, which stands in for either button. */
const CODE = 'UUDDLRLRBA'
const KEYS: Record<string, string> = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', KeyB: 'B', KeyA: 'A' }
/** Longest pause between two inputs, in milliseconds. */
const GAP = 2500
const SWIPE = 28

export function toggleSnowland() {
  const on = !game().snowland
  game().set({ snowland: on })
  if (!on) game().set({ fx: game().fx.filter((x) => x !== 'SNOWLAND') })
  bus.emit('snowland', { on })
  bus.emit('notice', on ? { title: 'SNOWLAND', sub: t('You found a secret map!'), tone: 'snow' } : { title: t('Spring again'), sub: t('The meadow has thawed.'), tone: 'snow' })
}

/** Listens for the code on any screen: arrow keys then B A, or swipes then two taps. */
export function installSecret(): () => void {
  let typed = ''
  let last = 0
  const feed = (c: string) => {
    const now = performance.now()
    typed = ((now - last > GAP ? '' : typed) + c).slice(-CODE.length)
    last = now
    if (typed.length === CODE.length && [...typed].every((t, i) => t === CODE[i] || (t === '*' && i >= 8))) {
      typed = ''
      toggleSnowland()
    }
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
    feed(KEYS[e.code] ?? '-')
  }

  const starts = new Map<number, { x: number; y: number }>()
  const onStart = (e: TouchEvent) => { for (const t of e.changedTouches) starts.set(t.identifier, { x: t.clientX, y: t.clientY }) }
  const onCancel = (e: TouchEvent) => { for (const t of e.changedTouches) starts.delete(t.identifier) }
  const onEnd = (e: TouchEvent) => {
    for (const t of e.changedTouches) {
      const s = starts.get(t.identifier)
      starts.delete(t.identifier)
      if (!s) continue
      const dx = t.clientX - s.x
      const dy = t.clientY - s.y
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) feed('*')
      else if (Math.abs(dx) > Math.abs(dy)) feed(dx > 0 ? 'R' : 'L')
      else feed(dy > 0 ? 'D' : 'U')
    }
  }

  addEventListener('keydown', onKey)
  addEventListener('touchstart', onStart, { capture: true, passive: true })
  addEventListener('touchend', onEnd, true)
  addEventListener('touchcancel', onCancel, true)
  return () => {
    removeEventListener('keydown', onKey)
    removeEventListener('touchstart', onStart, true)
    removeEventListener('touchend', onEnd, true)
    removeEventListener('touchcancel', onCancel, true)
  }
}
