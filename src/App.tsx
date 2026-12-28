import { Fragment, useEffect } from 'react'
import { installAudio } from './audio/engine'
import { installCodes } from './game/cheats'
import { installInput } from './game/input'
import { installNarrator } from './game/narrator'
import { installBest } from './game/best'
import { installAsk } from './game/social'
import { installProgress } from './game/progress'
import { installSecret } from './game/secret'
import { useGame } from './game/store'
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
    const offBest = installBest()
    const offAsk = installAsk()
    const offSecret = installSecret()
    const offNarrator = installNarrator()
    const offAudio = installAudio()
    return () => { offCodes(); offInput(); offProgress(); offBest(); offAsk(); offSecret(); offNarrator(); offAudio() }
  }, [])
  // A new language redraws every word, so the interface starts afresh.
  const lang = useGame((s) => s.lang)
  return (
    <main className="app">
      <GameCanvas />
      <Fragment key={lang}>
      <Hud />
      <Glitch />
      <FakeWin />
      <Narrator />
      <Screens />
      <Notice />
      </Fragment>
    </main>
  )
}
