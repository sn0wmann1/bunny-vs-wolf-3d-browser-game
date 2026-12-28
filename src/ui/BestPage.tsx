import { bestRuns, isLast, KEEP, type BestRun } from '../game/best'
import { DIFFICULTY, type ChaosLevel } from '../game/chaosData'
import { WAVES } from '../game/config'
import { day, t } from '../game/lang'
import type { Mode } from '../game/store'
import { CarrotIcon } from './icons'

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function List({ mode, runs }: { mode: Mode; runs: BestRun[] }) {
  if (!runs.length) return <p className="empty">{t('No runs yet. Go and make some history!')}</p>
  const chaos = mode === 'chaos'
  return (
    <ol className="ranks">
      {runs.map((r, i) => (
        <li key={i} className={`top${i + 1} ${isLast(r) ? 'mine' : ''}`}>
          <span className="rank">{i + 1}</span>
          <div>
            <b>{t(r.won ? 'Bunny wins!' : chaos ? 'Chaos wins!' : 'Wave {n} of {m}', { n: r.wave, m: WAVES.length })}</b>
            <small>{chaos && `${t(DIFFICULTY[r.level as ChaosLevel].name)} · `}<bdi>{day(r.at)}</bdi></small>
          </div>
          <span className="ate" aria-label={`${t('Carrots')}: ${r.carrots}`}><CarrotIcon />{r.carrots}</span>
          <strong aria-label={`${t('Time')}: ${clock(r.time)}`}>{clock(r.time)}</strong>
        </li>
      ))}
    </ol>
  )
}

export function BestPage() {
  const board = bestRuns()
  return (
    <>
      <div className="book-lead"><p><b>{t('Your {n} best runs on this device.', { n: KEEP })}</b> {t('Wins come first, then the fastest. Runs with cheat codes do not count.')}</p></div>
      <h3>{t('Normal')}</h3>
      <List mode="normal" runs={board.normal} />
      <h3>{t('Chaos Mode')}</h3>
      <List mode="chaos" runs={board.chaos} />
    </>
  )
}
