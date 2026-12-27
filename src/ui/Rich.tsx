import { t } from '../game/lang'

/** Translated text with *bold* words and [keys]. */
export function Rich({ text, vars }: { text: string; vars?: Record<string, string | number> }) {
  return <>{t(text, vars).split(/(\*[^*]+\*|\[[^\]]+\])/).map((x, i) => (x[0] === '*' ? <b key={i}>{x.slice(1, -1)}</b> : x[0] === '[' ? <kbd key={i}>{x.slice(1, -1)}</kbd> : x))}</>
}
