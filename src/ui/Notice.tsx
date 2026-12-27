import { useEffect, useState } from 'react'
import { bus, type Events } from '../game/bus'
import { useGame } from '../game/store'

/** Short announcements, one at a time, on every screen. */
export function Notice() {
  const [queue, setQueue] = useState<(Events['notice'] & { id: number })[]>([])
  const reward = useGame((s) => s.reward !== null || s.fakeWin)
  const banner = useGame((s) => s.banner)
  const playing = useGame((s) => s.phase === 'playing')
  // Growing gets the stage to itself; announcements wait their turn.
  const [busyUntil, setBusy] = useState<object | null>(null)
  useEffect(() => {
    setBusy(banner)
    const t = setTimeout(() => setBusy(null), 2600)
    return () => clearTimeout(t)
  }, [banner])
  const held = reward || (playing && !!banner && busyUntil === banner)
  useEffect(() => {
    let id = 0
    return bus.on('notice', (n) => setQueue((q) => [...q.filter((x) => x.title !== n.title || x === q[0]).slice(-5), { ...n, id: ++id }]))
  }, [])
  const n = queue[0]
  const busy = queue.length > 1
  useEffect(() => {
    if (!n || held) return
    const t = setTimeout(() => setQueue((q) => q.filter((x) => x !== n)), busy ? 1500 : 2800)
    return () => clearTimeout(t)
  }, [n, busy, held])
  if (!n || held) return null
  return <div key={n.id} className={`banner notice n-${n.tone} ${playing ? 'live' : ''}`} role="status"><b>{n.title}</b><span>{n.sub}</span></div>
}
