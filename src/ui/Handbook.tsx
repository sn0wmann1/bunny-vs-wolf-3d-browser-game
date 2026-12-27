import { day, num, t } from '../game/lang'
import { useEffect, useMemo, useRef, useState } from 'react'
import { bus } from '../game/bus'
import { CODES, MAX_LEVEL } from '../game/codes'
import { STAGES, type Stage } from '../game/config'
import { cleanNick, levelFor, useProfile, xpAt, xpStep, ownedSkins } from '../game/profile'
import { AWARDS, EGGS, todaysChallenges } from '../game/progress'
import { ranking, useRuns, type Season } from '../game/runs'
import { fetchBoard, online, type Row } from '../game/global'
import { HATS, type HatId } from '../game/hats'
import { SKINS, type Skin } from '../game/skins'
import { DIFFICULTY } from '../game/chaosData'
import { game, useGame, type Mode, type Page } from '../game/store'
import { SettingsPage } from './Settings'
import { CodesPage } from './CodesPage'
import { BunnyIcon } from './icons'
import { MEDALS, TABS } from './emblems'

export const PAGES: { id: Page; label: string; title: string }[] = [
  { id: 'codes', label: 'Codes', title: 'Cheat codes' },
  { id: 'ranks', label: 'Ranks', title: 'Leaderboard' },
  { id: 'awards', label: 'Awards', title: 'Achievements' },
  { id: 'secrets', label: 'Secrets', title: 'Secrets' },
  { id: 'profile', label: 'Profile', title: 'Your bunny' },
  { id: 'settings', label: 'Settings', title: 'Settings' },
]
export const openPage = (page: Page | null) => { bus.emit('ui', {}); game().set({ page }) }
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function XpBar() {
  const xp = useProfile((p) => p.xp)
  const l = levelFor(xp)
  const max = l >= MAX_LEVEL
  const into = xp - xpAt(l)
  return (
    <div className="xp">
      <b>{t('Level {n}', { n: l })}</b><span>{max ? t('Every code unlocked!') : t('{n} XP to level {m}', { n: xpStep(l) - into, m: l + 1 })}</span>
      <div className="xp-bar" role="progressbar" aria-label={t('Level progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={max ? 100 : Math.round((into / xpStep(l)) * 100)}>
        <div style={{ transform: `scaleX(${max ? 1 : into / xpStep(l)})` }} />
      </div>
    </div>
  )
}

const Seg = <T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) => (
  <div className="seg" role="group" aria-label={t(label)}>
    {options.map(([v, name]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => { bus.emit('ui', {}); onPick(v) }}>{t(name)}</button>)}
  </div>
)

function Ranks() {
  const { runs, season1, last } = useRuns()
  const [season, setSeason] = useState<Season>(2)
  const [mode, setMode] = useState<Mode>(() => game().mode)
  const [span, setSpan] = useState<'all' | 'day'>('all')
  const [where, setWhere] = useState<'world' | 'here'>('world')
  const [world, setWorld] = useState<Row[] | 'loading' | 'failed'>('loading')
  // Season 1 is over: only its all-time tables are worth showing.
  const daily = season === 2 && span === 'day'
  const remote = online && season === 1 && where === 'world'
  useEffect(() => {
    if (!remote) return
    let live = true
    setWorld('loading')
    fetchBoard(mode, daily).then((r) => { if (live) setWorld(r) }, () => { if (live) setWorld('failed') })
    return () => { live = false }
  }, [mode, daily, remote])
  const mine = useMemo(() => ranking(season === 1 ? season1 : runs, daily, mode, season).map((r, i): Row => ({ ...r, place: i + 1, you: r.id === last })), [runs, season1, season, daily, mode, last])
  const list = !remote ? mine : Array.isArray(world) ? world : []
  const note = season === 2 ? 'Season 2 scores stay on this device for now. The global board returns once every run can be properly checked.'
    : 'Season 1 has ended. Its scores are kept here to look at.'
  return (
    <>
      <div className="filters">
        <Seg label="Season" value={String(season)} options={[['2', 'Season 2'], ['1', 'Season 1']]} onPick={(v) => setSeason(v === '1' ? 1 : 2)} />
        <Seg label="Mode" value={mode} options={[['normal', 'Normal'], ['chaos', 'Chaos']]} onPick={setMode} />
        {season === 2 && <Seg label="Period" value={span} options={[['all', 'All time'], ['day', 'Today']]} onPick={setSpan} />}
        {online && season === 1 && <Seg label="Where" value={where} options={[['world', 'Global'], ['here', 'This device']]} onPick={setWhere} />}
      </div>
      <div className="book-lead"><p>{t(note)} {t('Runs that used codes are never ranked.')}</p></div>
      {remote && world === 'loading' ? <p className="empty" role="status">{t('Asking around…')}</p>
        : remote && world === 'failed' ? <p className="empty" role="status">{t('Cannot reach the scoreboard right now. Your runs are safe on this device.')}</p>
          : list.length === 0 ? <p className="empty">{t(season === 1 ? 'No Season 1 runs here.' : daily ? 'No runs today. Go and make some history!' : 'No runs yet. Go and make some history!')}</p> : (
            <ol className="ranks" key={`${season}${mode}${span}${where}`}>
              {list.map((r, i) => (
                <li key={r.id} className={`${r.place < 4 ? `top top${r.place}` : ''} ${r.you ? 'mine' : ''}`} style={{ animationDelay: `${Math.min(i, 12) * 0.035}s` }}>
                  <span className="rank">{r.place}</span>
                  <div>
                    <b><bdi>{r.name}</bdi></b>{!remote && i === 0 && !daily && <em>{t('Personal best')}</em>}{r.you && <em className="new">{t(!remote ? 'Latest run' : 'You')}</em>}
                    <small>{mode === 'chaos' && `${t(DIFFICULTY[r.level].name)} · `}{t(STAGES[r.stage as Stage]?.name ?? '')} · {t('{n} carrots', { n: r.carrots })} · {clock(r.time)}{r.won ? ` · ${t('Wolf flattened')}` : ''} · {day(r.at)}</small>
                  </div>
                  <strong>{num(r.score)}</strong>
                </li>
              ))}
            </ol>
          )}
    </>
  )
}

function Awards() {
  const got = useProfile((p) => p.awards)
  const shelf = (chaos: boolean) => (
    <ul className="medals">
      {Object.entries(AWARDS).filter(([, a]) => !!a.chaos === chaos).map(([id, a]) => {
        const hat = HATS.find((h) => h.award === id)
        return (
          <li key={id} className={got.includes(id) ? 'got' : ''}>
            <div>{MEDALS[id]}</div><b>{t(a.name)}</b><small>{t(a.text)}</small>{hat && <small className="gift">{t('Reward')}: {t(hat.name)}</small>}
          </li>
        )
      })}
    </ul>
  )
  return (
    <>
      <div className="book-lead"><p><b>{t('{n} of {m}', { n: got.length, m: Object.keys(AWARDS).length })}</b> {t('earned. Each one is worth 100 XP.')}</p></div>
      {shelf(false)}
      <h3>{t('Chaos Mode')}</h3>
      {shelf(true)}
    </>
  )
}

/** A little portrait in the skin's own colours. */
export function Face({ s }: { s: Skin }) {
  const line = { stroke: '#4a2c1a', strokeWidth: 1.6, strokeLinejoin: 'round' as const }
  const limb = s.limbs ?? s.main
  return s.who === 'bunny' ? (
    <svg viewBox="0 0 40 44" aria-hidden="true">
      {[14, 26].map((x) => <g key={x}><ellipse cx={x} cy={11} rx={4.6} ry={10} fill={limb} {...line} /><ellipse cx={x} cy={12} rx={2} ry={6.500} fill={s.accent} /></g>)}
      <ellipse cx={20} cy={29} rx={15} ry={12.500} fill={s.main} {...line} /><ellipse cx={20} cy={34} rx={7} ry={5} fill={s.light} />
      <circle cx={13.500} cy={28} r={2.300} fill={s.eyes ?? '#2b1d1a'} /><circle cx={26.500} cy={28} r={2.300} fill={s.eyes ?? '#2b1d1a'} /><ellipse cx={20} cy={31.500} rx={2} ry={1.400} fill={s.accent} />
    </svg>
  ) : (
    <svg viewBox="0 0 40 44" aria-hidden="true">
      <path d="M6 6l9 8h10l9-8 1 17-5 10-10 7-10-7-5-10z" fill={s.id === 'sheep' ? '#fbf6ea' : s.main} {...line} /><path d="M11 25l9 3 9-3-3 9-6 4-6-4z" fill={s.light} />
      <path d="M11 20l6 2-1 3-4-1zM29 20l-6 2 1 3 4-1z" fill={s.eyes ?? '#ffe45c'} /><ellipse cx={20} cy={31} rx={2.800} ry={2} fill="#232a40" />
    </svg>
  )
}
const howTo = (s: Skin) => (!s.need ? '' : 'level' in s.need ? t('Level {n}', { n: s.need.level }) : t('award' in s.need ? AWARDS[s.need.award].name : 'A secret'))

function Skins({ who }: { who: Skin['who'] }) {
  const p = useProfile()
  const mine = ownedSkins(p)
  const all = SKINS.filter((s) => s.who === who)
  const worn = who === 'bunny' ? p.skin : p.wolfSkin
  const title = t(who === 'bunny' ? 'Bunny skins' : 'Wolf skins')
  const wear = (id: string) => { bus.emit('ui', {}); useProfile.setState(who === 'bunny' ? { skin: id } : { wolfSkin: id }) }
  return (
    <>
      <h3>{title} <small>{t('{n} of {m}', { n: all.filter((s) => mine.includes(s)).length, m: all.length })}</small></h3>
      <div className="skins" role="group" aria-label={title}>
        {all.map((s) => {
          const got = mine.includes(s)
          return (
            <button type="button" key={s.id} disabled={!got} aria-pressed={worn === s.id} onClick={() => wear(s.id)}>
              <Face s={s} /><b>{t(s.name)}</b>{!got && <small>🔒 {howTo(s)}</small>}
            </button>
          )
        })}
      </div>
    </>
  )
}

function Wardrobe() {
  const { hat, awards } = useProfile()
  const wear = (id: HatId | null) => { bus.emit('ui', {}); useProfile.setState({ hat: id }) }
  return (
    <>
      <Skins who="bunny" />
      <Skins who="wolf" />
      <h3>{t('Hats')}</h3>
      <div className="hats" role="group" aria-label={t('Hats')}>
        <button type="button" aria-pressed={!hat} onClick={() => wear(null)}>{t('Just ears')}</button>
        {HATS.map((h) => awards.includes(h.award)
          ? <button type="button" key={h.id} aria-pressed={hat === h.id} onClick={() => wear(h.id)}>{t(h.name)}</button>
          : <button type="button" key={h.id} disabled >🔒 {t(AWARDS[h.award].name)}</button>)}
      </div>
    </>
  )
}

function Secrets() {
  const got = useProfile((p) => p.eggs)
  return (
    <>
      <div className="book-lead"><p><b>{t('{n} of {m}', { n: got.length, m: Object.keys(EGGS).length })}</b> {t('found. Poke things. Wander. Do what nobody would.')}</p></div>
      <ul className="eggs">
        {Object.entries(EGGS).map(([id, e]) => got.includes(id)
          ? <li key={id} className="got"><b>{t(e.name)}</b><small>{t(e.text)}</small></li>
          : <li key={id}><b>? ? ?</b><small>{t('Still out there')}</small></li>)}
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
    ['High score', num(p.best2)], ['Total XP', num(p.xp)], ['Carrots', num(p.carrots)], ['Wolf defeats', p.wins],
    ['Longest run', clock(p.bestTime)], ['Biggest size', t(STAGES[p.bestStage as Stage]?.name.replace(' Bunny', '').replace('Bunny ', '') ?? '-')],
    ['Awards', `${p.awards.length}/${Object.keys(AWARDS).length}`], ['Secrets', `${p.eggs.length}/${Object.keys(EGGS).length}`], ['Codes', `${lvl}/${CODES.length}`],
  ]
  return (
    <>
      <div className="who">
        <BunnyIcon />
        <label>{t('Nickname')}
          <input value={nick} maxLength={14} autoComplete="off" spellCheck={false} onChange={(e) => setNick(cleanNick(e.target.value))} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        </label>
      </div>
      <XpBar />
      <dl className="stats">{stats.map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}</dl>
      {p.chaosRuns > 0 && <dl className="stats"><div><dt>{t('Chaos best')}</dt><dd>{num(p.chaosBest2)}</dd></div><div><dt>{t('Chaos runs')}</dt><dd>{p.chaosRuns}</dd></div><div><dt>{t('Chaos wins')}</dt><dd>{p.chaosWins}</dd></div></dl>}
      {(p.best > 0 || p.chaosBest > 0) && <p className="empty">{t('Season 1 bests')}: {[p.best > 0 && `${t('Normal')} ${num(p.best)}`, p.chaosBest > 0 && `${t('Chaos')} ${num(p.chaosBest)}`].filter(Boolean).join(' · ')}</p>}
      <Wardrobe />
      <h3>{t("Today's challenges")}</h3>
      <ul className="tasks">{todaysChallenges().map((c) => <li key={c.id} className={p.daily.done.includes(c.id) ? 'got' : ''}>{t(c.text)}<b>{p.daily.done.includes(c.id) ? t('Done') : '+60 XP'}</b></li>)}</ul>
      <p className="empty">{t('Saved in this browser. Clearing site data erases it.')}</p>
    </>
  )
}

const VIEW = { codes: CodesPage, ranks: Ranks, awards: Awards, secrets: Secrets, profile: ProfilePage, settings: SettingsPage }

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
  const anger = useGame((s) => s.anger)
  const title = t(PAGES.find((x) => x.id === page)!.title)
  return (
    <div className="screen shade">
      <div className={`book anger-${anger}`} role="dialog" aria-label={title}>
        <nav aria-label={t('Chapters')}>
          {PAGES.map((x) => <button type="button" key={x.id} aria-current={x.id === page ? 'page' : undefined} onClick={() => openPage(x.id)}>{TABS[x.id]}<span>{t(x.label)}</span></button>)}
        </nav>
        <header><h2>{title}</h2><button type="button" className="round" aria-label={t('Close')} onClick={() => openPage(null)}><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 8l16 16M24 8L8 24" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /></svg></button></header>
        <div className="book-body" ref={body} key={page} tabIndex={-1}><View /></div>
      </div>
    </div>
  )
}
