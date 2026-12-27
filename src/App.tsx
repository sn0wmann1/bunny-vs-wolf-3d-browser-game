import { useEffect } from 'react'
import { installAudio } from './audio/engine'
import { installInput } from './game/input'
import { GameCanvas } from './scene/GameCanvas'
import { Hud } from './ui/Hud'
import { Screens } from './ui/Screens'

export function App() {
  useEffect(() => {
    const offInput = installInput()
    const offAudio = installAudio()
    return () => { offInput(); offAudio() }
  }, [])
  return (
    <main className="app">
      <GameCanvas />
      <Hud />
      <Screens />
    </main>
  )
}
