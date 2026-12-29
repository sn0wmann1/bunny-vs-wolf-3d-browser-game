import { useEffect, useRef, useState, type ReactNode } from 'react'
import dash from '../assets/clay-dash.webp'
import hop from '../assets/clay-hop.webp'
import kick from '../assets/clay-kick.webp'
import mad from '../assets/clay-mad.jpg'
import pair from '../assets/clay-pair.jpg'
import poster from '../assets/clay-poster.jpg'
import slam from '../assets/clay-slam.webp'
import { STAGES } from '../game/config'
import { rtl, t } from '../game/lang'
import { GIFT_EVERY } from '../game/powers'
import { useGame } from '../game/store'
import { DashIcon, HopIcon, KickIcon, PauseIcon, PlayIcon, SlamIcon } from '../ui/icons'
import { LangPicker } from '../ui/LangPicker'
import { Rich } from '../ui/Rich'

const PlayLink = () => <a className="play" href="play.html"><PlayIcon />{t('Play')}</a>

/** Loops for ever. Silent, so browsers allow it to start by itself. */
function Film() {
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    const v = ref.current!
    v.muted = true
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => { /* The button starts it. */ })
  }, [])
  const toggle = () => { const v = ref.current!; if (v.paused) void v.play(); else v.pause() }
  return (
    <div className="demo">
      <video ref={ref} loop muted playsInline preload="auto" poster={poster} width={1280} height={720} aria-label={t('Clay film: the wolf chases the bunny until the bunny throws carrots at it')}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}>
        <source src="film/chase.mp4" type="video/mp4" />
      </video>
      <button type="button" className="toggle" aria-label={playing ? t('Pause the video') : t('Play the video')} onClick={toggle}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
    </div>
  )
}

function Grow({ stage, pic, icon, move, text }: { stage: 1 | 2 | 3 | 4; pic: string; icon: ReactNode; move: string; text: string }) {
  const { name, need } = STAGES[stage]
  return (
    <li className={`grow grow-${stage}`}>
      <div className="bun"><img src={pic} alt="" /></div>
      <div>
        <h3>{t(name)}</h3>
        <p className="need">{need ? t('{n} carrots', { n: need }) : t('You start here')}</p>
        <p className="move">{icon}<b>{t(move)}</b></p>
        <p>{t(text)}</p>
      </div>
    </li>
  )
}

const Keys = ({ k }: { k: string[] }) => <span className="keys" dir="ltr">{k.map((x) => <kbd key={x}>{x}</kbd>)}</span>

export function Landing() {
  useGame((s) => s.lang)
  return (
    <div dir={rtl() ? 'rtl' : 'ltr'}>
      <header className="hero">
        <LangPicker />
        <h1 dir="ltr" aria-label="Bunny vs Wolf"><span className="bunny">Bunny</span> <span className="vs">vs</span> <span className="wolf">Wolf</span></h1>
        <p className="tag">{t('Eat carrots. Get huge. Flatten the wolf.')}</p>
        <Film />
        <PlayLink />
        <p className="free">{t('Free. No account, nothing to download.')}</p>
      </header>

      <main>
        <section className="how">
          <h2>{t('How to play')}</h2>
          <p className="lead">{t('Every carrot makes you bigger, and every size teaches you a new move.')}</p>
          <ol className="ladder">
            <Grow stage={1} pic={hop} icon={<HopIcon />} move="Hop" text="Leap over a bite." />
            <Grow stage={2} pic={dash} icon={<DashIcon />} move="Dash" text="Slip right through the wolf." />
            <Grow stage={3} pic={kick} icon={<KickIcon />} move="Kick" text="Send the wolf flying." />
            <Grow stage={4} pic={slam} icon={<SlamIcon />} move="Ground Slam" text="Flatten the wolf." />
          </ol>
        </section>

        <section className="two">
          <div>
            <h2>{t('Controls')}</h2>
            <table>
              <thead><tr><td /><th scope="col">{t('Computer')}</th><th scope="col">{t('Phone')}</th></tr></thead>
              <tbody>
                <tr><th scope="row">{t('Move')}</th><td><Keys k={['W', 'A', 'S', 'D']} /></td><td>{t('Drag on the left')}</td></tr>
                <tr><th scope="row">{t('Hop, kick, slam')}</th><td><Keys k={['Space']} /></td><td>{t('Big button')}</td></tr>
                <tr><th scope="row">{t('Dash')}</th><td><Keys k={['Shift']} /></td><td>{t('Blue button')}</td></tr>
                <tr><th scope="row">{t('Pause')}</th><td><Keys k={['Esc']} /></td><td>{t('Pause button')}</td></tr>
              </tbody>
            </table>
          </div>
          <div>
            <h2>{t('Outsmart the wolf')}</h2>
            <p><Rich text={t('A red arrow shows where it will pounce. Step aside, or trick it into a tree. Once you are the *Bunny Boss*, slam it flat.')} /></p>
            <ul>
              <li>{t('Circle the stump. The wolf turns wide.')}</li>
              <li>{t('Dash straight through a pounce, not away from it.')}</li>
              <li>{t('Hit the wolf while it catches its breath.')}</li>
            </ul>
          </div>
        </section>

        <section className="show waves">
          <div>
            <h2>{t('Waves and gifts')}</h2>
            <p><Rich text={t('Each wave you start *tiny again*, with *one more wolf* and a *bigger island*. Every {g} carrots a *gift bubble* appears: bunny friends, a shield, a carrot magnet or a deep freeze.', { g: GIFT_EVERY })} /></p>
          </div>
          <img src={pair} alt="" width={1280} height={960} loading="lazy" />
        </section>

        <section className="show chaos">
          <div>
            <h2>{t('Chaos Mode')}</h2>
            <p>{t('Same wolf. Same carrots. The game itself is against you.')}</p>
          </div>
          <img src={mad} alt="" width={1280} height={720} loading="lazy" />
        </section>
      </main>

      <footer>
        <h2>{t('The wolf is hungry. So are you.')}</h2>
        <PlayLink />
        <a className="legal" href="privacy.html">{t('Privacy policy')}</a>
      </footer>
    </div>
  )
}
