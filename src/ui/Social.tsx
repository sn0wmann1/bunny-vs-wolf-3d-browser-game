import { useState } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../game/lang'
import { sendReview, shareGame } from '../game/social'
import { Btn, click } from './Btn'
import { ShareIcon, StarIcon } from './icons'

function Review({ close }: { close: () => void }) {
  const [stars, setStars] = useState(0)
  const [text, setText] = useState('')
  return (
    <div className="screen shade review" onKeyDown={(e) => { if (e.key === 'Escape') close(); e.stopPropagation() }}>
      <div className="panel" role="dialog" aria-label={t('Review game')}>
        <h2>{t('Review game')}</h2>
        <div className="stars" role="group" aria-label={t('Stars')}>
          {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={t('{n} of 5 stars', { n })} aria-pressed={stars === n} className={n <= stars ? 'on' : ''} onClick={click(() => setStars(n))}><StarIcon /></button>)}
        </div>
        <input type="text" value={text} maxLength={300} placeholder={t('What do you think? (optional)')} aria-label={t('What do you think? (optional)')} onChange={(e) => setText(e.target.value)} />
        <p>{t('This opens GitHub with your review filled in. It needs a free account, and everyone can read it.')}</p>
        <div className="row">
          <Btn kind="btn-soft" onClick={close}>{t('Back')}</Btn>
          <button type="button" className="btn btn-big" disabled={!stars} onClick={click(() => { sendReview(stars, text); close() })}>{t('Continue')}</button>
        </div>
      </div>
    </div>
  )
}

/** Share and review. `ask` puts the question in front, for after a run. */
export function Social({ ask }: { ask?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`social ${ask ? 'ask' : ''}`}>
      {ask && <b>{t('Enjoying the game?')}</b>}
      <button type="button" className="btn btn-soft" onClick={click(() => void shareGame())}><ShareIcon />{t('Share game')}</button>
      <button type="button" className="btn btn-soft" onClick={click(() => setOpen(true))}><StarIcon />{t('Review game')}</button>
      {open && createPortal(<Review close={() => setOpen(false)} />, document.querySelector('.app')!)}
    </div>
  )
}
