import { useEffect, useState } from 'react'
import { bus } from '../game/bus'

/** Announces the secret map on every screen, including the menu and pause. */
export function SnowToast() {
  const [toast, setToast] = useState<{ id: number; on: boolean } | null>(null)
  useEffect(() => bus.on('snowland', ({ on }) => setToast((t) => ({ id: (t?.id ?? 0) + 1, on }))), [])
  if (!toast) return null
  return (
    <div key={toast.id} className="banner snow-toast" role="status" onAnimationEnd={() => setToast(null)}>
      <b>{toast.on ? 'SNOWLAND' : 'Spring again'}</b>
      <span>{toast.on ? 'You found a secret map!' : 'The meadow has thawed.'}</span>
    </div>
  )
}
