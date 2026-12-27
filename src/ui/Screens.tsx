import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { bus } from '../game/bus'
import { STAGES } from '../game/config'
import { togglePause } from '../game/input'
import { game, save, seenTutorial, useGame } from '../game/store'
import { promptInstall, useInstall } from '../pwa/install'
import { goToMenu, startRun } from '../sim/step'
import { SoundButton } from './Hud'
import { BunnyIcon, CarrotIcon, HomeIcon, InstallIcon, PlayIcon, RestartIcon, ShareIcon, WolfIcon } from './icons'

const click = (fn: () => void) => () => { bus.emit('ui', {}); fn() }

function Btn({ children, onClick, kind = '', focus }: { children: ReactNode; onClick: () => void; kind?: string; focus?: boolean }) {
  return <button type="button" className={`btn ${kind}`} onClick={click(onClick)} autoFocus={focus}>{children}</button>
}

const play = () => { if (seenTutorial()) startRun(); else game().set({ phase: 'tutorial' }) }

function Install() {
  const way = useInstall((s) => s.way)
  const [help, setHelp] = useState(false)
  if (!way) return null
  return (
    <>
      <Btn kind="btn-soft btn-install" onClick={() => { if (way === 'prompt') void promptInstall(); else setHelp(true) }}><InstallIcon />Install</Btn>
      {help && createPortal(
        <div className="screen shade install-help">
          <div className="panel" role="dialog" aria-label="Add to Home Screen">
            <h2>Add to Home Screen</h2>
            <ol>
              <li>Tap <b>Share</b> <ShareIcon /> in your browser. It may be inside the <b>•••</b> menu.</li>
              <li>Scroll down and choose <b>Add to Home Screen</b>.</li>
              <li>Open <b>Bunny vs Wolf</b> from its new icon.</li>
            </ol>
            <Btn kind="btn-big" focus onClick={() => setHelp(false)}>Got it</Btn>
          </div>
        </div>,
        document.querySelector('.app')!,
      )}
    </>
  )
}

function Start() {
  const best = useGame((s) => s.best)
  const ready = useGame((s) => s.ready)
  return (
    <div className="screen start">
      <h1 aria-label="Bunny vs Wolf">
        <span className="t-bunny" aria-hidden="true">{'BUNNY'.split('').map((c, i) => <i key={i} style={{ animationDelay: `${i * 0.06}s` }}>{c}</i>)}</span>
        <span className="t-vs" aria-hidden="true">vs</span>
        <span className="t-wolf" aria-hidden="true">{'WOLF'.split('').map((c, i) => <i key={i} style={{ animationDelay: `${0.4 + i * 0.06}s` }}>{c}</i>)}</span>
      </h1>
      <div className="start-foot">
        <p>Eat carrots. Get huge. Flatten the wolf.</p>
        <div className="row">
          <Btn kind="btn-big" onClick={play} focus>{ready ? <><PlayIcon />Play</> : 'Setting the table…'}</Btn>
          <Btn kind="btn-soft" onClick={() => game().set({ phase: 'tutorial' })}>How to play</Btn>
          <Install />
          <SoundButton />
        </div>
        {best > 0 && <p className="best">Best score {best.toLocaleString()}</p>}
      </div>
    </div>
  )
}

function Tutorial() {
  const mode = useGame((s) => s.inputMode)
  const [i, setI] = useState(0)
  const touch = mode === 'touch'
  const K = ({ children }: { children: string }) => <kbd>{children}</kbd>
  const cards = [
    {
      art: <><BunnyIcon /><WolfIcon className="flip" /></>, title: 'Run!',
      text: touch ? <>Drag anywhere on the left to move. Tap <b>Hop</b> to leap over a bite.</> : <>Move with <K>W</K><K>A</K><K>S</K><K>D</K> or the arrow keys. Press <K>Space</K> to hop over a bite.</>,
    },
    {
      art: <><CarrotIcon /><CarrotIcon /><CarrotIcon /></>, title: 'Eat to grow',
      text: <>Carrots make you bigger. At {STAGES[2].need} you unlock <b>Dash</b>, at {STAGES[3].need} <b>Kick</b>, and at {STAGES[4].need} the <b>Ground Slam</b>. Golden carrots count double and heal a heart.</>,
    },
    {
      art: <><WolfIcon /><span className="bang">!</span></>, title: 'Bait the wolf',
      text: <>A red arrow shows where it will pounce. Step aside, or trick it into a tree. Once you are the <b>{STAGES[4].name}</b>, slam it flat.</>,
    },
  ]
  const last = i === cards.length - 1
  const done = () => { save('bvw.tutorial', '1'); startRun() }
  const c = cards[i]
  return (
    <div className="screen shade">
      <div className="panel tut" role="dialog" aria-label="How to play">
        <div className="tut-art" key={i}>{c.art}</div>
        <h2>{c.title}</h2>
        <p key={mode}>{c.text}</p>
        <div className="dots" aria-hidden="true">{cards.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <div className="row">
          <Btn kind="btn-soft" onClick={i ? () => setI(i - 1) : () => game().set({ phase: 'menu' })}>Back</Btn>
          <Btn key={i} kind="btn-big" focus onClick={last ? done : () => setI(i + 1)}>{last ? 'Start running' : 'Next'}</Btn>
        </div>
      </div>
    </div>
  )
}

function Paused() {
  return (
    <div className="screen shade">
      <div className="panel" role="dialog" aria-label="Paused">
        <h2>Paused</h2>
        <p>The wolf is waiting politely.</p>
        <div className="col">
          <Btn kind="btn-big" focus onClick={togglePauseQuiet}><PlayIcon />Resume</Btn>
          <div className="row">
            <Btn kind="btn-soft" onClick={startRun}><RestartIcon />Restart</Btn>
            <Btn kind="btn-soft" onClick={goToMenu}><HomeIcon />Menu</Btn>
            <SoundButton />
          </div>
        </div>
      </div>
    </div>
  )
}
const togglePauseQuiet = () => togglePause()

function Stats() {
  const s = useGame()
  const [record] = useState(() => s.score > 0 && s.score >= s.best)
  return (
    <>
      <div className="final"><b>{s.score.toLocaleString()}</b><span>{record ? 'New best score!' : `Best ${s.best.toLocaleString()}`}</span></div>
      <dl>
        <div><dt>Carrots</dt><dd>{s.carrots}</dd></div>
        <div><dt>Time</dt><dd>{Math.floor(s.time / 60)}:{String(s.time % 60).padStart(2, '0')}</dd></div>
        <div><dt>Size</dt><dd>{STAGES[s.stage].name.replace(' Bunny', '').replace('Bunny ', '')}</dd></div>
      </dl>
    </>
  )
}

/** Panel slides in after the 3D ending has had its moment. */
function Ending({ win }: { win: boolean }) {
  const [show, setShow] = useState(false)
  const stage = useGame((s) => s.stage)
  useEffect(() => { const id = setTimeout(() => setShow(true), win ? 3300 : 1700); return () => clearTimeout(id) }, [win])
  if (!show) return null
  const tip = stage === 1 ? 'Circle the stump. The wolf turns wide.'
    : stage === 2 ? 'Dash straight through a pounce, not away from it.'
      : 'Hit the wolf while it catches its breath.'
  return (
    <div className={`screen ending ${win ? 'win' : 'lose'}`}>
      <div className="panel" role="dialog" aria-label={win ? 'Victory' : 'Game over'}>
        <h2>{win ? 'Bunny wins!' : 'Caught!'}</h2>
        <p>{win ? 'The wolf has reconsidered its diet.' : tip}</p>
        <Stats />
        <div className="col">
          <Btn kind="btn-big" focus onClick={startRun}><RestartIcon />{win ? 'Play again' : 'Try again'}</Btn>
          <Btn kind="btn-soft" onClick={goToMenu}><HomeIcon />Menu</Btn>
        </div>
      </div>
    </div>
  )
}

export function Screens() {
  const phase = useGame((s) => s.phase)
  switch (phase) {
    case 'menu': return <Start />
    case 'tutorial': return <Tutorial />
    case 'paused': return <Paused />
    case 'gameover': return <Ending win={false} />
    case 'victory': return <Ending win />
    default: return null
  }
}
