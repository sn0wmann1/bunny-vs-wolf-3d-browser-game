import { t } from '../game/lang'
import { useEffect, useState, type CSSProperties } from 'react'
import { CODES } from '../game/codes'
import { acceptReward } from '../game/progress'
import { useGame } from '../game/store'
import { EMBLEMS } from './emblems'

/** The big moment: a new page of the handbook opens. */
export function LevelUp({ level }: { level: number }) {
  // Players are mashing Space when this appears, so the button wakes up late.
  const [ready, setReady] = useState(false)
  useEffect(() => { setReady(false); const id = setTimeout(() => setReady(true), 1100); return () => clearTimeout(id) }, [level])
  const resume = useGame((s) => s.resume)
  const c = CODES[level - 1]
  return (
    <div className="screen levelup" key={level} style={{ '--glow': c.color } as CSSProperties}>
      <div className="rays" aria-hidden="true" />
      <div className="lv-box" role="dialog" aria-label={`${t('Level {n}!', { n: level })} ${t('New cheat code')}: ${c.id}`}>
        <h2>{t('Level {n}!', { n: level })}</h2>
        <div className="lv-card">
          <span>{t('New cheat code')}</span>
          <div className="lv-art">{EMBLEMS[c.icon]}</div>
          <b>{c.id}</b>
          <p>{t(c.desc)}</p>
        </div>
        <button type="button" className="btn btn-big" key={String(ready)} disabled={!ready} autoFocus={ready} onClick={acceptReward}>{t(resume ? 'Back to the chase' : 'Lovely')}</button>
      </div>
    </div>
  )
}
