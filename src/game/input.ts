import { bus } from './bus'
import { game } from './store'

/** Logical controls, shared by keyboard, on-screen keycaps and touch. */
export type Control = 'up' | 'left' | 'down' | 'right' | 'action' | 'dash' | 'pause'

const KEYMAP: Record<string, Control> = {
  KeyW: 'up', ArrowUp: 'up',
  KeyA: 'left', ArrowLeft: 'left',
  KeyS: 'down', ArrowDown: 'down',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'action', ShiftLeft: 'dash', ShiftRight: 'dash', Escape: 'pause', KeyP: 'pause',
}

const BUFFER = 0.16
const downKeys = new Set<string>()
const virtual = new Set<Control>()
const listeners = new Set<() => void>()

export const input = {
  stick: { x: 0, y: 0 },
  /** Seconds left in which a press still counts, so early taps are not lost. */
  actionBuffer: 0,
  dashBuffer: 0,
  /** Counts presses, so each one can be told apart. */
  presses: 0,

  isDown(c: Control): boolean {
    if (virtual.has(c)) return true
    for (const k of downKeys) if (KEYMAP[k] === c) return true
    return false
  },

  press(c: Control) {
    if (c === 'pause') return togglePause()
    buffer(c)
    virtual.add(c)
    notify()
  },
  release(c: Control) {
    virtual.delete(c)
    notify()
  },

  /** Movement in screen space: x right, y up, length at most 1. */
  move(out: { x: number; y: number }) {
    let x = input.stick.x + (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0)
    let y = input.stick.y + (input.isDown('up') ? 1 : 0) - (input.isDown('down') ? 1 : 0)
    const len = Math.hypot(x, y)
    if (len > 1) { x /= len; y /= len }
    out.x = x
    out.y = y
  },

  tick(dt: number) {
    input.actionBuffer = Math.max(0, input.actionBuffer - dt)
    input.dashBuffer = Math.max(0, input.dashBuffer - dt)
  },

  clear() {
    downKeys.clear()
    virtual.clear()
    input.stick.x = input.stick.y = 0
    input.actionBuffer = input.dashBuffer = 0
    notify()
  },

  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => { listeners.delete(fn) }
  },
}

function buffer(c: Control) {
  if (c !== 'action' && c !== 'dash') return
  input.presses++
  if (c === 'action') input.actionBuffer = BUFFER
  else input.dashBuffer = BUFFER
}

function notify() { listeners.forEach((fn) => fn()) }

export function togglePause() {
  const { phase, set, page, reward, chaosMenu } = game()
  if (reward) return
  if (chaosMenu) return set({ chaosMenu: false })
  if (page) return set({ page: null })
  if (phase === 'playing') { input.clear(); set({ phase: 'paused' }); bus.emit('ui', {}) }
  else if (phase === 'paused') { input.clear(); set({ phase: 'playing' }); bus.emit('ui', {}) }
}

const setMode = (inputMode: 'keyboard' | 'touch') => {
  if (game().inputMode !== inputMode) { input.clear(); game().set({ inputMode }) }
}

/** Installs global listeners once. Returns a cleanup for React strict mode / HMR. */
export function installInput(): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    const c = KEYMAP[e.code]
    if (e.target instanceof HTMLInputElement) return
    if (!c || e.ctrlKey || e.metaKey || e.altKey) return
    setMode('keyboard')
    const active = game().phase === 'playing'
    if (active) e.preventDefault()
    if (e.repeat) return
    if (c === 'pause') return togglePause()
    if (!active) return
    downKeys.add(e.code)
    buffer(c)
    notify()
  }
  const onKeyUp = (e: KeyboardEvent) => { if (downKeys.delete(e.code)) notify() }
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === 'touch') setMode('touch')
    else if (e.pointerType === 'mouse' && (e.type === 'pointerdown' || Math.hypot(e.movementX, e.movementY) > 2)) setMode('keyboard')
  }
  // Losing focus mid-chase would leave keys stuck and the bunny helpless.
  const onHide = () => { if (game().phase === 'playing') togglePause(); else input.clear() }
  const onVisibility = () => { if (document.hidden) onHide() }
  const block = (e: Event) => { if (e.cancelable && (game().phase === 'playing' || e.type !== 'touchmove')) e.preventDefault() }

  addEventListener('keydown', onKeyDown)
  addEventListener('keyup', onKeyUp)
  addEventListener('pointerdown', onPointer, true)
  addEventListener('pointermove', onPointer, true)
  addEventListener('blur', onHide)
  document.addEventListener('visibilitychange', onVisibility)
  document.addEventListener('touchmove', block, { passive: false })
  document.addEventListener('gesturestart', block)
  document.addEventListener('dblclick', block)
  document.addEventListener('contextmenu', block)
  return () => {
    removeEventListener('keydown', onKeyDown)
    removeEventListener('keyup', onKeyUp)
    removeEventListener('pointerdown', onPointer, true)
    removeEventListener('pointermove', onPointer, true)
    removeEventListener('blur', onHide)
    document.removeEventListener('visibilitychange', onVisibility)
    document.removeEventListener('touchmove', block)
    document.removeEventListener('gesturestart', block)
    document.removeEventListener('dblclick', block)
    document.removeEventListener('contextmenu', block)
  }
}
