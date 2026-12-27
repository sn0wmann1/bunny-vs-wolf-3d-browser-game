import { useEffect } from 'react'
import { installAudio } from './audio/engine'
import { installInput } from './game/input'
import { installSecret } from './game/secret'
import { GameCanvas } from './scene/GameCanvas'
import { Hud } from './ui/Hud'
import { Screens } from './ui/Screens'
import { SnowToast } from './ui/SnowToast'

export function App() {
  useEffect(() => {
    const offInput = installInput()
    const offSecret = installSecret()
    const offAudio = installAudio()
    return () => { offInput(); offSecret(); offAudio() }
  }, [])
  return (
    <main className="app">
      <GameCanvas />
      <Hud />
      <Screens />
      <SnowToast />
    </main>
  )
}
