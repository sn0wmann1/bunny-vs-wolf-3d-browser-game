import { useEffect } from 'react'
import { installAudio } from './audio/engine'
import { installCodes } from './game/cheats'
import { installInput } from './game/input'
import { installNarrator } from './game/narrator'
import { installProgress } from './game/progress'
import { installSecret } from './game/secret'
import { GameCanvas } from './scene/GameCanvas'
import { FakeWin, Glitch, Narrator } from './ui/Chaos'
import { Hud } from './ui/Hud'
import { Screens } from './ui/Screens'
import { Notice } from './ui/Notice'

export function App() {
  useEffect(() => {
    const offCodes = installCodes()
    const offInput = installInput()
    const offProgress = installProgress()
    const offSecret = installSecret()
    const offNarrator = installNarrator()
    const offAudio = installAudio()
    return () => { offCodes(); offInput(); offProgress(); offSecret(); offNarrator(); offAudio() }
  }, [])
  return (
    <main className="app">
      <GameCanvas />
      <Hud />
      <Glitch />
      <FakeWin />
      <Narrator />
      <Screens />
      <Notice />
    </main>
  )
}
