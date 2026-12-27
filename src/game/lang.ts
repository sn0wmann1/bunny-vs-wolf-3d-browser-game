import { KU } from './ku'
import { game, save, type Lang } from './store'

export const LANGS: { id: Lang; name: string; tag: string }[] = [
  { id: 'en', name: 'English', tag: 'en' },
  { id: 'ckb', name: 'کوردی (سۆرانی)', tag: 'ckb' },
  { id: 'bad', name: 'کوردی (بادینی)', tag: 'kmr-Arab' },
]
/** Both kinds of Kurdish are written right to left here. */
export const rtl = () => game().lang !== 'en'

/** The text in the player's language. English is the key; `{name}` marks a value. */
export function t(text: string, vars?: Record<string, string | number>): string {
  const { lang } = game()
  const out = (lang !== 'en' && KU[text]?.[lang === 'ckb' ? 0 : 1]) || text
  const filled = vars ? out.replace(/\{(\w+)\}/g, (_, k: string) => (lang !== 'en' && typeof vars[k] === 'string' ? `\u2068${vars[k]}\u2069` : String(vars[k]))) : out
  // Names keep their own direction, and a plus stays in front of its number.
  return lang === 'en' ? filled : filled.replace(/\+?\d+ XP|\+\d+/g, '\u2066$&\u2069')
}
/** Kurdish text sits next to the game's own Western digits, so numbers keep them too. */
export const num = (n: number) => n.toLocaleString(rtl() ? 'en-US' : undefined)
export const day = (at: number | string) => new Date(at).toLocaleDateString(rtl() ? 'en-GB' : undefined)

export function applyLang() {
  const root = document.documentElement
  root.lang = LANGS.find((l) => l.id === game().lang)!.tag
  root.classList.toggle('rtl', rtl())
}
export function setLang(lang: Lang) {
  save('bvw.lang', lang)
  game().set({ lang })
  applyLang()
}
