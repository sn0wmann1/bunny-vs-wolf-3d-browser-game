import { useEffect, useRef } from 'react'

/** Per-frame DOM updates without re-rendering React. */
export function useRaf(fn: () => void) {
  const f = useRef(fn)
  useEffect(() => { f.current = fn })
  useEffect(() => {
    let id = 0
    const loop = () => { f.current(); id = requestAnimationFrame(loop) }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [])
}
