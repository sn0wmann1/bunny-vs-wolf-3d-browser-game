import { num, t } from '../game/lang'
import { Rich } from './Rich'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bus } from '../game/bus'
import { STAGES } from '../game/config'
import { POINTS, ranked, type WinParts } from '../game/scoring'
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
      <Btn kind="btn-soft btn-install" onClick={() => { if (way === 'prompt') void promptInstall(); else setHelp(true) }}><InstallIcon />{t('Install')}</Btn>
      {help && createPortal(
        <div className="screen shade install-help">
          <div className="panel" role="dialog" aria-label={t('Add to Home Screen')}>
            <h2>{t('Add to Home Screen')}</h2>
            <ol>
              <li><ShareIcon /> <Rich text="Tap *Share* in your browser. It may be inside the *•••* menu." /></li>
              <li><Rich text="Scroll down and choose *Add to Home Screen*." /></li>
              <li><Rich text="Open *Bunny vs Wolf* from its new icon." /></li>
            </ol>
            <Btn kind="btn-big" focus onClick={() => setHelp(false)}>{t('Got it')}</Btn>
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
        <p>{t('Eat carrots. Get huge. Flatten the wolf.')}</p>
        <div className="row">
          <Btn kind="btn-big" onClick={() => go('normal')} focus>{ready ? <><PlayIcon />{t('Play')}</> : t('Setting the table…')}</Btn>
          <Btn kind="btn-soft btn-chaos" onClick={() => go('chaos')}>{t('Chaos Mode')}</Btn>
          <button type="button" className="round help" aria-label={t('How to play')} onClick={click(() => game().set({ phase: 'tutorial' }))}>?</button>
          <Install />
          <SoundButton />
        </div>
        <nav className="tiles" aria-label={t('Bunny handbook')}>
          {PAGES.filter((p) => p.id !== 'settings').map((p) => <button type="button" key={p.id} aria-label={t(p.title)} onClick={() => openPage(p.id)}>{TABS[p.id]}<span>{p.id === 'profile' ? t('Level {n}', { n: lvl }) : t(p.label)}</span></button>)}
        </nav>
        {(best > 0 || seenIntro()) && <p className="best">{seenIntro() && <button type="button" onClick={() => openPage('profile')}>{t('Hi, {name}!', { name: nick })}</button>}{best > 0 && <span>{t('Best score')} {num(best)}</span>}</p>}
      </div>
    </div>
  )
}

function Tutorial() {
  const mode = useGame((s) => s.inputMode)
  const [i, setI] = useState(0)
  const touch = mode === 'touch'
  const cards = [
    {
      art: <><BunnyIcon /><WolfIcon className="flip" /></>, title: 'Run!',
      text: touch ? 'Drag anywhere on the left to move. Tap *Hop* to leap over a bite.' : 'Move with [W][A][S][D] or the arrow keys. Press [Space] to hop over a bite.',
    },
    {
      art: <><CarrotIcon /><CarrotIcon /><CarrotIcon /></>, title: 'Eat to grow',
      text: 'Carrots make you bigger. At {a} you unlock *Dash*, at {b} *Kick*, and at {c} the *Ground Slam*. Golden carrots count double and heal a heart.',
    },
    {
      art: <><WolfIcon /><span className="bang">!</span></>, title: 'Bait the wolf',
      text: 'A red arrow shows where it will pounce. Step aside, or trick it into a tree. Once you are the *Bunny Boss*, slam it flat.',
    },
  ]
  const last = i === cards.length - 1
  const done = () => { save('bvw.tutorial', '1'); startRun() }
  const c = cards[i]
  return (
    <div className="screen shade">
      <div className="panel tut" role="dialog" aria-label={t('How to play')}>
        <div className="tut-art" key={i}>{c.art}</div>
        <h2>{t(c.title)}</h2>
        <p key={mode}><Rich text={c.text} vars={{ a: STAGES[2].need, b: STAGES[3].need, c: STAGES[4].need }} /></p>
        <div className="dots" aria-hidden="true">{cards.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <div className="row">
          <Btn kind="btn-soft" onClick={i ? () => setI(i - 1) : () => game().set({ phase: 'menu' })}>{t('Back')}</Btn>
          <Btn key={i} kind="btn-big" focus onClick={last ? done : () => setI(i + 1)}>{t(last ? 'Start running' : 'Next')}</Btn>
        </div>
      </div>
    </div>
  )
}

function Paused() {
  return (
    <div className="screen shade">
      <div className="panel" role="dialog" aria-label={t('Paused')}>
        <h2>{t('Paused')}</h2>
        <p>{t('The wolf is waiting politely.')}</p>
        <div className="col">
          <Btn kind="btn-big" focus onClick={togglePauseQuiet}><PlayIcon />{t('Resume')}</Btn>
          <div className="row">
            <Btn kind="btn-soft" onClick={() => openPage('codes')}>{t('Cheat codes')}</Btn>
            <Btn kind="btn-soft" onClick={() => openPage('ranks')}>{t('Leaderboard')}</Btn>
          </div>
          <div className="row">
            <Btn kind="btn-soft" onClick={startRun}><RestartIcon />{t('Restart')}</Btn>
            <Btn kind="btn-soft" onClick={goToMenu}><HomeIcon />{t('Menu')}</Btn>
            <SoundButton />
          </div>
        </div>
      </div>
    </div>
  )
}
const togglePauseQuiet = () => togglePause()

/** Shows a winner where the points came from. */
function Sum({ p }: { p: WinParts }) {
  const rows: [string, number][] = [['Win', p.win], ['Speed', p.speed], ['Growing and dodging', p.run], ['No bites', p.clean], ['Chaos', p.chaos]]
  return <p className="sum">{rows.filter(([, n]) => n > 0).map(([k, n]) => <span key={k}>{t(k === 'No bites' && n < POINTS.clean[0] ? 'Few bites' : k)} <b>{num(n)}</b></span>)}{p.mult > 1 && <b>×{p.mult}</b>}</p>
}

function Stats() {
  const s = useGame()
  const best = s.mode === 'chaos' ? s.chaosBest : s.best
  const [record] = useState(() => !s.assisted && ranked(s.time) && s.score > 0 && s.score >= best)
  const next = nextUnlock()
  return (
    <>
      <div className="final"><b>{num(s.score)}</b><span>{s.assisted ? t('Assisted run: not ranked, no XP') : !ranked(s.time) ? t('Over ten minutes: just for fun') : record ? t('New best score!') : `${t('Best')} ${num(best)}`}</span></div>
      {s.parts && <Sum p={s.parts} />}
      <dl>
        <div><dt>{t('Carrots')}</dt><dd>{s.carrots}</dd></div>
        <div><dt>{t('Time')}</dt><dd>{Math.floor(s.time / 60)}:{String(s.time % 60).padStart(2, '0')}</dd></div>
        <div><dt>{t('Size')}</dt><dd>{t(STAGES[s.stage].name.replace(' Bunny', '').replace('Bunny ', ''))}</dd></div>
      </dl>
      {!s.assisted && <div className="earned"><XpBar /><small>{t('+{n} XP this run', { n: runXp() })}{next && `. ${t('Next code: {code}', { code: next.id })}`}</small></div>}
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
      <div className="panel" role="dialog" aria-label={t(win ? 'Victory' : 'Game over')}>
        <h2>{t(win ? (angel ? 'Snow angel!' : 'Bunny wins!') : chaos ? 'Chaos wins!' : 'Caught!')}</h2>
        <p>{t(win ? (angel ? 'The wolf makes a rather lovely one.' : chaos ? 'A real one this time. We checked.' : 'The wolf has reconsidered its diet.') : chaos ? 'Technically, none of that was your fault.' : tip)}</p>
        <Stats />
        <div className="col">
          <Btn kind="btn-big" focus onClick={startRun}><RestartIcon />{t(win ? 'Play again' : 'Try again')}</Btn>
          <Btn kind="btn-soft" onClick={goToMenu}><HomeIcon />{t('Menu')}</Btn>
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
