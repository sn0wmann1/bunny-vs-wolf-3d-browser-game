import { bus } from './bus'
import { t } from './lang'
import { read, save } from './store'

export const GAME_URL = 'https://bunny-vs-wolf.vercel.app'
/** Reviews open as a ready-made public post, which the player still has to send. Swap this for the store page once there is one. */
const REVIEWS = 'https://github.com/sn0wmann1/bunny-vs-wolf-3d-browser-game/issues/new'

/** Finished runs before the first friendly question, and between later ones. */
export const ASK = { first: 3, again: 12 }
const num = (k: string) => Math.max(0, Math.floor(Number(read(k)) || 0))
let asking = false

/** Counts finished runs and decides, once per run, whether its ending asks. */
export function installAsk(): () => void {
  return bus.on('ended', () => {
    const plays = num('bvw.plays') + 1
    save('bvw.plays', String(plays))
    const last = num('bvw.asked')
    asking = read('bvw.thanks') !== '1' && plays >= (last ? last + ASK.again : ASK.first)
    if (asking) save('bvw.asked', String(plays))
  })
}
export const shouldAsk = () => asking
/** Whoever shared or reviewed is never asked again. The buttons stay in the menu. */
const thanks = () => save('bvw.thanks', '1')

/** The device's own share sheet where there is one, or else a copied link. */
export async function shareGame() {
  const data = { title: 'Bunny vs Wolf', text: t('Eat carrots, grow huge and flatten the wolves. Can you beat all 3 waves?'), url: GAME_URL }
  if (navigator.share) {
    try { await navigator.share(data); thanks(); return } catch (e) {
      // Closing the share sheet is an answer too.
      if ((e as Error).name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(`${data.text} ${data.url}`)
    thanks()
    bus.emit('notice', { title: t('Link copied!'), sub: t('Paste it to a friend.'), tone: 'award' })
  } catch {
    bus.emit('notice', { title: t('Share this link'), sub: GAME_URL, tone: 'award' })
  }
}

export function reviewUrl(stars: number, text: string) {
  const line = '★'.repeat(stars) + '☆'.repeat(5 - stars)
  return `${REVIEWS}?${new URLSearchParams({ title: `Review: ${line}`, body: `${line}\n\n${text.trim()}`.trim() })}`
}
export function sendReview(stars: number, text: string) {
  thanks()
  window.open(reviewUrl(stars, text), '_blank', 'noopener')
}
