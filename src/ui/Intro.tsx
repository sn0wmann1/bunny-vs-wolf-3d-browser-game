import { rtl, t } from '../game/lang'
import { LangPicker } from './LangPicker'
import { Rich } from './Rich'
import { useEffect, useState, type FormEvent } from 'react'
import { bus } from '../game/bus'
import { online } from '../game/global'
import { cleanNick, ownedSkins, useProfile } from '../game/profile'
import { skinOf } from '../game/skins'
import { finishIntro, game, seenTutorial, useGame } from '../game/store'
import { startRun } from '../sim/step'
import { Btn, click } from './Btn'
import { Face } from './Handbook'
import { CarrotIcon, WolfIcon } from './icons'

const KURDISH = ['کەروێشکە تیژ', 'گێزەرخۆر', 'پاشای گێزەر', 'گوێ درێژ', 'بازدەر', 'گورگ شکێن', 'بروسکە', 'شێرە بچووک']
const pick = <T,>(from: T[]) => from[Math.floor(Math.random() * from.length)]
/** Every pair fits the 14-letter limit. */
const surprise = () => rtl() ? pick(KURDISH) : `${pick(['Turbo', 'Fluffy', 'Captain', 'Mighty', 'Sneaky', 'Crispy', 'Lucky', 'Sir'])} ${pick(['Hops', 'Bun', 'Nibble', 'Thump', 'Paws', 'Carrot'])}`
/** Names the game made up are not worth offering back. */
const chosen = (nick: string) => (/^Bunny \d{4}$/.test(nick) ? '' : nick)

/** Into the game: new players see the controls first. */
export function begin(mode: 'normal' | 'chaos') {
  if (mode === 'chaos') return game().set({ chaosMenu: true })
  game().set({ mode: 'normal' })
  if (seenTutorial()) startRun()
  else game().set({ phase: 'tutorial' })
}

/** The first Play: a short story, a name and a coat of fur. */
export function Intro({ mode }: { mode: 'normal' | 'chaos' }) {
  const [step, setStep] = useState(0)
  const nick = useProfile((p) => p.nick)
  const worn = useProfile((p) => p.skin)
  const touch = useGame((s) => s.inputMode === 'touch')
  const [name, setName] = useState(() => chosen(nick))
  const furs = ownedSkins().filter((s) => s.who === 'bunny')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return
      e.stopImmediatePropagation()
      if (step) setStep(step - 1)
      else game().set({ intro: null })
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [step])

  const done = () => { finishIntro(); begin(mode) }
  const named = (e: FormEvent) => {
    e.preventDefault()
    bus.emit('ui', {})
    const n = cleanNick(name).trim()
    if (n) useProfile.setState({ nick: n })
    setStep(2)
  }
  const face = <Face s={skinOf('bunny', worn)} />
  return (
    <div className="screen shade">
      <div className="panel tut intro" role="dialog" aria-label={t('Welcome')}>
        {step === 0 && (
          <>
            <LangPicker />
            <div className="intro-story" aria-hidden="true"><span className="is-bunny">{face}</span><CarrotIcon /><CarrotIcon /><CarrotIcon /><span className="is-wolf"><WolfIcon className="flip" /></span></div>
            <h2>{t('Once upon a lunch')}</h2>
            <p><Rich text="One small bunny. One meadow full of magic carrots. One wolf who has also skipped breakfast. Every carrot makes you *bigger*. You can see where this is going." /></p>
          </>
        )}
        {step === 1 && (
          <form id="intro-name" onSubmit={named}>
            <div className="tut-art" aria-hidden="true">{face}</div>
            <h2><label htmlFor="intro-nick">{t('Who are you?')}</label></h2>
            <div className="name-row">
              <input id="intro-nick" value={name} maxLength={14} placeholder={nick} autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="next" autoFocus={!touch} aria-describedby="intro-hint" onChange={(e) => setName(cleanNick(e.target.value))} />
              <button type="button" className="round" aria-label={t('Surprise me with a name')} onClick={click(() => setName(surprise()))}>
                <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="5" width="22" height="22" rx="5" fill="none" stroke="currentColor" strokeWidth="3.500" /><g fill="currentColor"><circle cx="11.500" cy="11.500" r="2.300" /><circle cx="20.500" cy="11.500" r="2.300" /><circle cx="16" cy="16" r="2.300" /><circle cx="11.500" cy="20.500" r="2.300" /><circle cx="20.500" cy="20.500" r="2.300" /></g></svg>
              </button>
            </div>
            <p id="intro-hint">{t(online ? 'Everyone sees this on the leaderboard, so use a nickname, not your real name.' : 'You can change it any time on your profile page.')}</p>
          </form>
        )}
        {step === 2 && (
          <>
            <h2>{t('Pick your fur, {name}', { name: nick })}</h2>
            <div className="skins" role="group" aria-label={t('Bunny skins')}>
              {furs.map((s) => <button type="button" key={s.id} aria-pressed={worn === s.id} onClick={click(() => useProfile.setState({ skin: s.id }))}><Face s={s} /><b>{t(s.name)}</b></button>)}
            </div>
            <p>{t('Level up to unlock ninjas, robots and stranger things.')}</p>
          </>
        )}
        <div className="dots" aria-hidden="true">{[0, 1, 2].map((k) => <i key={k} className={k === step ? 'on' : ''} />)}</div>
        <div className="row">
          {step ? <Btn kind="btn-soft" onClick={() => setStep(step - 1)}>{t('Back')}</Btn> : <Btn kind="btn-soft" onClick={done}>{t('Skip')}</Btn>}
          {step === 1
            ? <button type="submit" form="intro-name" className="btn btn-big" key="name">{t("That's me")}</button>
            : <Btn key={step} kind="btn-big" focus onClick={step ? done : () => setStep(1)}>{t(step ? "Let's hop" : 'Next')}</Btn>}
        </div>
      </div>
    </div>
  )
}
