import { num, t } from '../game/lang'
import { useEffect, useRef, useState } from 'react'
import { bus } from '../game/bus'
import { CODES, MAX_LEVEL } from '../game/codes'
import { STAGES, type Stage } from '../game/config'
import { cleanNick, levelFor, useProfile, stepAt, xpAt, ownedSkins } from '../game/profile'
import { AWARDS, EGGS, todaysChallenges } from '../game/progress'
import { HATS, type HatId } from '../game/hats'
import { SKINS, type Skin } from '../game/skins'
import { game, useGame, type Page } from '../game/store'
import { SettingsPage } from './Settings'
import { BestPage, clock } from './BestPage'
import { CodesPage } from './CodesPage'
import { BunnyIcon } from './icons'
import { MEDALS, TABS } from './emblems'

export const PAGES: { id: Page; label: string; title: string }[] = [
  { id: 'best', label: 'Best', title: 'Best runs' },
  { id: 'codes', label: 'Codes', title: 'Cheat codes' },
  { id: 'awards', label: 'Awards', title: 'Achievements' },
  { id: 'secrets', label: 'Secrets', title: 'Secrets' },
  { id: 'profile', label: 'Profile', title: 'Your bunny' },
  { id: 'settings', label: 'Settings', title: 'Settings' },
]
export const openPage = (page: Page | null) => { bus.emit('ui', {}); game().set({ page }) }

export function XpBar() {
  const xp = useProfile((p) => p.xp)
  const l = levelFor(xp)
  const max = l >= MAX_LEVEL
  const into = xp - xpAt(l)
  return (
    <div className="xp">
      <b>{t('Level {n}', { n: l })}</b><span>{max ? t('Every code unlocked!') : t('{n} XP to level {m}', { n: stepAt(l) - into, m: l + 1 })}</span>
      <div className="xp-bar" role="progressbar" aria-label={t('Level progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={max ? 100 : Math.round((into / stepAt(l)) * 100)}>
        <div style={{ transform: `scaleX(${max ? 1 : into / stepAt(l)})` }} />
      </div>
    </div>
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
    ['Total XP', num(p.xp)], ['Carrots', num(p.carrots)], ['Wolf defeats', p.wins],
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
      {p.chaosRuns > 0 && <dl className="stats"><div><dt>{t('Chaos runs')}</dt><dd>{p.chaosRuns}</dd></div><div><dt>{t('Chaos wins')}</dt><dd>{p.chaosWins}</dd></div></dl>}
      <Wardrobe />
      <h3>{t("Today's challenges")}</h3>
      <ul className="tasks">{todaysChallenges().map((c) => <li key={c.id} className={p.daily.done.includes(c.id) ? 'got' : ''}>{t(c.text)}<b>{p.daily.done.includes(c.id) ? t('Done') : '+60 XP'}</b></li>)}</ul>
      <p className="empty">{t('Saved in this browser. Clearing site data erases it.')}</p>
    </>
  )
}

const VIEW = { best: BestPage, codes: CodesPage, awards: Awards, secrets: Secrets, profile: ProfilePage, settings: SettingsPage }

/** The secret bunny handbook: one book, many chapters. */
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
