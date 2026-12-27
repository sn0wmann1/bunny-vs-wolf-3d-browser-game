import { useEffect, useMemo, useRef, useState } from 'react'
import { bus } from '../game/bus'
import { CODES, MAX_LEVEL } from '../game/codes'
import { STAGES, type Stage } from '../game/config'
import { cleanNick, levelFor, useProfile, xpAt, xpStep } from '../game/profile'
import { AWARDS, EGGS, todaysChallenges } from '../game/progress'
import { ranking, useRuns } from '../game/runs'
import { game, type Page } from '../game/store'
import { CodesPage } from './CodesPage'
import { BunnyIcon } from './icons'
import { MEDALS, TABS } from './emblems'

export const PAGES: { id: Page; label: string; title: string }[] = [
  { id: 'codes', label: 'Codes', title: 'Cheat codes' },
  { id: 'ranks', label: 'Ranks', title: 'Leaderboard' },
  { id: 'awards', label: 'Awards', title: 'Achievements' },
  { id: 'secrets', label: 'Secrets', title: 'Secrets' },
  { id: 'profile', label: 'Profile', title: 'Your bunny' },
]
export const openPage = (page: Page | null) => { bus.emit('ui', {}); game().set({ page }) }
const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`

export function XpBar() {
  const xp = useProfile((p) => p.xp)
  const l = levelFor(xp)
  const max = l >= MAX_LEVEL
  const into = xp - xpAt(l)
  return (
    <div className="xp">
      <b>Level {l}</b><span>{max ? 'Every code unlocked!' : `${xpStep(l) - into} XP to level ${l + 1}`}</span>
      <div className="xp-bar" role="progressbar" aria-label="Level progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={max ? 100 : Math.round((into / xpStep(l)) * 100)}>
        <div style={{ transform: `scaleX(${max ? 1 : into / xpStep(l)})` }} />
      </div>
    </div>
  )
}

function Ranks() {
  const { runs, last } = useRuns()
  const [daily, setDaily] = useState(false)
  const list = useMemo(() => ranking(runs, daily), [runs, daily])
  return (
    <>
      <div className="book-lead">
        <p>The best runs played in this browser. Global rankings switch on once an online scoreboard is connected.</p>
        <div className="seg" role="group" aria-label="Period">
          {[false, true].map((d) => <button type="button" key={String(d)} aria-pressed={daily === d} onClick={() => { bus.emit('ui', {}); setDaily(d) }}>{d ? 'Today' : 'All time'}</button>)}
        </div>
      </div>
      {list.length === 0 ? <p className="empty">No runs {daily ? 'today' : 'yet'}. Go and make some history!</p> : (
        <ol className="ranks" key={String(daily)}>
          {list.map((r, i) => (
            <li key={r.id} className={`${i < 3 ? `top top${i + 1}` : ''} ${r.id === last ? 'mine' : ''}`} style={{ animationDelay: `${Math.min(i, 12) * 0.035}s` }}>
              <span className="rank">{i + 1}</span>
              <div>
                <b>{r.name}</b>{i === 0 && !daily && <em>Personal best</em>}{r.id === last && <em className="new">Latest run</em>}
                <small>{STAGES[r.stage as Stage]?.name} · {r.carrots} carrots · {clock(r.time)}{r.won ? ' · Wolf flattened' : ''} · {new Date(r.at).toLocaleDateString()}</small>
              </div>
              <strong>{r.score.toLocaleString()}</strong>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

function Awards() {
  const got = useProfile((p) => p.awards)
  return (
    <>
      <div className="book-lead"><p><b>{got.length} of {Object.keys(AWARDS).length}</b> earned. Each one is worth 100 XP.</p></div>
      <ul className="medals">
        {Object.entries(AWARDS).map(([id, a]) => (
          <li key={id} className={got.includes(id) ? 'got' : ''}>
            <div>{MEDALS[id]}</div><b>{a.name}</b><small>{a.text}</small>
          </li>
        ))}
      </ul>
    </>
  )
}

function Secrets() {
  const got = useProfile((p) => p.eggs)
  return (
    <>
      <div className="book-lead"><p><b>{got.length} of {Object.keys(EGGS).length}</b> found. Poke things. Wander. Do what nobody would.</p></div>
      <ul className="eggs">
        {Object.entries(EGGS).map(([id, e]) => got.includes(id)
          ? <li key={id} className="got"><b>{e.name}</b><small>{e.text}</small></li>
          : <li key={id}><b>? ? ?</b><small>Still out there</small></li>)}
      </ul>
    </>
  )
}

function ProfilePage() {
  const p = useProfile()
  const lvl = levelFor(p.xp)
  const [nick, setNick] = useState(p.nick)
  const commit = () => { const n = cleanNick(nick).trim() || p.nick; setNick(n); useProfile.setState({ nick: n }) }
  const stats: [string, string | number][] = [
    ['High score', p.best.toLocaleString()], ['Total XP', p.xp.toLocaleString()], ['Carrots', p.carrots.toLocaleString()], ['Wolf defeats', p.wins],
    ['Longest run', clock(p.bestTime)], ['Biggest size', STAGES[p.bestStage as Stage]?.name.replace(' Bunny', '').replace('Bunny ', '') ?? '-'],
    ['Awards', `${p.awards.length}/${Object.keys(AWARDS).length}`], ['Secrets', `${p.eggs.length}/${Object.keys(EGGS).length}`], ['Codes', `${lvl}/${CODES.length}`],
  ]
  return (
    <>
      <div className="who">
        <BunnyIcon />
        <label>Nickname
          <input value={nick} maxLength={14} autoComplete="off" spellCheck={false} onChange={(e) => setNick(cleanNick(e.target.value))} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        </label>
      </div>
      <XpBar />
      <dl className="stats">{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <h3>Today's challenges</h3>
      <ul className="tasks">{todaysChallenges().map((c) => <li key={c.id} className={p.daily.done.includes(c.id) ? 'got' : ''}>{c.text}<b>{p.daily.done.includes(c.id) ? 'Done' : '+60 XP'}</b></li>)}</ul>
      <p className="empty">Saved in this browser. Clearing site data erases it.</p>
    </>
  )
}

const VIEW = { codes: CodesPage, ranks: Ranks, awards: Awards, secrets: Secrets, profile: ProfilePage }

/** The secret bunny handbook: one book, five chapters. */
export function Handbook({ page }: { page: Page }) {
  const View = VIEW[page]
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => { if (body.current) body.current.scrollTop = 0 }, [page])
  useEffect(() => {
    // Escape closes the book from the menu too, where the game's own keys are idle.
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.stopImmediatePropagation(); openPage(null) } }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [])
  const title = PAGES.find((x) => x.id === page)!.title
  return (
    <div className="screen shade">
      <div className="book" role="dialog" aria-label={title}>
        <nav aria-label="Chapters">
          {PAGES.map((x) => <button type="button" key={x.id} aria-current={x.id === page ? 'page' : undefined} onClick={() => openPage(x.id)}>{TABS[x.id]}<span>{x.label}</span></button>)}
        </nav>
        <header><h2>{title}</h2><button type="button" className="round" aria-label="Close" onClick={() => openPage(null)}><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 8l16 16M24 8L8 24" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /></svg></button></header>
        <div className="book-body" ref={body} key={page} tabIndex={-1}><View /></div>
      </div>
    </div>
  )
}
