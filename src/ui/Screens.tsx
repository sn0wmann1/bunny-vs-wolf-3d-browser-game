import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRuns } from '../game/runs'
import { bus } from '../game/bus'
import { STAGES } from '../game/config'
import { findEgg, nextUnlock, runXp } from '../game/progress'
import { levelFor, useProfile } from '../game/profile'
import { togglePause } from '../game/input'
import { game, save, seenIntro, useGame } from '../game/store'
import { promptInstall, useInstall } from '../pwa/install'
import { goToMenu, startRun } from '../sim/step'
import { Btn, click } from './Btn'
import { Intro, begin } from './Intro'
import { Handbook, PAGES, XpBar, openPage } from './Handbook'
import { SoundButton } from './Hud'
import { LevelUp } from './LevelUp'
import { ChaosMenu } from './Chaos'
import { TABS } from './emblems'
import { BunnyIcon, CarrotIcon, HomeIcon, InstallIcon, PlayIcon, RestartIcon, ShareIcon, WolfIcon } from './icons'

/** The introduction comes once, before the first run of either mode. */
const go = (mode: 'normal' | 'chaos') => { if (seenIntro()) begin(mode); else game().set({ intro: mode }) }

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
  const lvl = useProfile((p) => levelFor(p.xp))
  const nick = useProfile((p) => p.nick)
  const pokes = useRef(0)
  const [disco, setDisco] = useState(false)
  const poke = () => {
    bus.emit('ui', {})
    if (++pokes.current < 7) return
    pokes.current = 0
    setDisco(true)
    setTimeout(() => setDisco(false), 9000)
    if (!findEgg('logo')) bus.emit('egg', { id: 'logo' })
  }
  return (
    <div className="screen start">
      <h1 aria-label="Bunny vs Wolf" className={disco ? 'disco' : ''} onClick={poke}>
        <span className="t-bunny" aria-hidden="true">{'BUNNY'.split('').map((c, i) => <i key={i} style={{ animationDelay: `${i * 0.06}s` }}>{c}</i>)}</span>
        <span className="t-vs" aria-hidden="true">vs</span>
        <span className="t-wolf" aria-hidden="true">{'WOLF'.split('').map((c, i) => <i key={i} style={{ animationDelay: `${0.4 + i * 0.06}s` }}>{c}</i>)}</span>
      </h1>
      <div className="start-foot">
        <p>Eat carrots. Get huge. Flatten the wolf.</p>
        <div className="row">
          <Btn kind="btn-big" onClick={() => go('normal')} focus>{ready ? <><PlayIcon />Play</> : 'Setting the table…'}</Btn>
          <Btn kind="btn-soft btn-chaos" onClick={() => go('chaos')}>Chaos Mode</Btn>
          <button type="button" className="round help" aria-label="How to play" onClick={click(() => game().set({ phase: 'tutorial' }))}>?</button>
          <Install />
          <SoundButton />
        </div>
        <nav className="tiles" aria-label="Bunny handbook">
          {PAGES.filter((p) => p.id !== 'settings').map((p) => <button type="button" key={p.id} aria-label={p.title} onClick={() => openPage(p.id)}>{TABS[p.id]}<span>{p.id === 'profile' ? `Level ${lvl}` : p.label}</span></button>)}
        </nav>
        {(best > 0 || seenIntro()) && <p className="best">{seenIntro() && <button type="button" onClick={() => openPage('profile')}>Hi, {nick}!</button>}{best > 0 && <span>Best score {best.toLocaleString()}</span>}</p>}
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
            <Btn kind="btn-soft" onClick={() => openPage('codes')}>Cheat codes</Btn>
            <Btn kind="btn-soft" onClick={() => openPage('ranks')}>Leaderboard</Btn>
          </div>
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
  const best = s.mode === 'chaos' ? s.chaosBest : s.best
  const sent = useRuns((r) => r.sent)
  const [record] = useState(() => !s.assisted && s.score > 0 && s.score >= best)
  const next = nextUnlock()
  return (
    <>
      <div className="final"><b>{s.score.toLocaleString()}</b><span>{s.assisted ? 'Assisted run: not ranked, no XP' : record ? 'New best score!' : `Best ${best.toLocaleString()}`}</span></div>
      <dl>
        <div><dt>Carrots</dt><dd>{s.carrots}</dd></div>
        <div><dt>Time</dt><dd>{Math.floor(s.time / 60)}:{String(s.time % 60).padStart(2, '0')}</dd></div>
        <div><dt>Size</dt><dd>{STAGES[s.stage].name.replace(' Bunny', '').replace('Bunny ', '')}</dd></div>
      </dl>
      {!s.assisted && <div className="earned"><XpBar /><small>+{runXp()} XP this run{next ? `. Next code: ${next.id}` : ''}{sent === 'sent' ? '. On the global board!' : ''}</small></div>}
    </>
  )
}

/** Panel slides in after the 3D ending has had its moment. */
function Ending({ win }: { win: boolean }) {
  const [show, setShow] = useState(false)
  const angel = useGame((s) => s.snowland)
  const stage = useGame((s) => s.stage)
  const chaos = useGame((s) => s.mode === 'chaos')
  useEffect(() => { const id = setTimeout(() => setShow(true), win ? 3300 : 1700); return () => clearTimeout(id) }, [win])
  if (!show) return null
  const tip = stage === 1 ? 'Circle the stump. The wolf turns wide.'
    : stage === 2 ? 'Dash straight through a pounce, not away from it.'
      : 'Hit the wolf while it catches its breath.'
  return (
    <div className={`screen ending ${win ? 'win' : 'lose'}`}>
      <div className="panel" role="dialog" aria-label={win ? 'Victory' : 'Game over'}>
        <h2>{win ? (angel ? 'Snow angel!' : 'Bunny wins!') : chaos ? 'Chaos wins!' : 'Caught!'}</h2>
        <p>{win ? (angel ? 'The wolf makes a rather lovely one.' : chaos ? 'A real one this time. We checked.' : 'The wolf has reconsidered its diet.') : chaos ? 'Technically, none of that was your fault.' : tip}</p>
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
  const page = useGame((s) => s.page)
  const reward = useGame((s) => s.reward)
  const chaosMenu = useGame((s) => s.chaosMenu)
  const intro = useGame((s) => s.intro)
  // After a run, let the ending play out before celebrating.
  const [ended, setEnded] = useState(false)
  useEffect(() => {
    setEnded(false)
    const id = setTimeout(() => setEnded(true), phase === 'victory' ? 3600 : phase === 'gameover' ? 1900 : 0)
    return () => clearTimeout(id)
  }, [phase])
  if (reward && (ended || phase === 'paused' || phase === 'menu')) return <LevelUp level={reward} />
  if (page) return <Handbook page={page} />
  if (intro && phase === 'menu') return <Intro mode={intro} />
  if (chaosMenu && phase === 'menu') return <ChaosMenu />
  switch (phase) {
    case 'menu': return <Start />
    case 'tutorial': return <Tutorial />
    case 'paused': return <Paused />
    case 'gameover': return <Ending win={false} />
    case 'victory': return <Ending win />
    default: return null
  }
}
