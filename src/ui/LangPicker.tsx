import { bus } from '../game/bus'
import { LANGS, setLang } from '../game/lang'
import { useGame } from '../game/store'

/** Each language is written in itself, so anyone can find their own. */
export function LangPicker() {
  const lang = useGame((s) => s.lang)
  return (
    <div className="seg langs" role="group" aria-label="Language / زمان">
      {LANGS.map((l) => <button type="button" key={l.id} lang={l.tag} aria-pressed={l.id === lang} onClick={() => { bus.emit('ui', {}); setLang(l.id) }}>{l.id === 'en' ? l.name : l.id === 'ckb' ? 'سۆرانی' : 'بادینی'}</button>)}
    </div>
  )
}
