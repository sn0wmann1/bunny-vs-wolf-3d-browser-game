import { create } from 'zustand'
import { game } from '../game/store'
import { inApp } from './android'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches
  || (navigator as { standalone?: boolean }).standalone === true
// iPadOS reports itself as a Mac, but Macs have no touch screen.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** 'prompt': the browser can install for us. 'ios': the player has to use the Share menu. */
export const useInstall = create<{ way: 'prompt' | 'ios' | null; event: InstallEvent | null }>(() => ({
  way: ios && !standalone ? 'ios' : null,
  event: null,
}))

export async function promptInstall() {
  const { event } = useInstall.getState()
  if (!event) return
  // A prompt event can only be used once.
  useInstall.setState({ way: null, event: null })
  await event.prompt()
}

export function installPwa() {
  if (inApp) return
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    useInstall.setState({ way: 'prompt', event: e as InstallEvent })
  })
  addEventListener('appinstalled', () => useInstall.setState({ way: null, event: null }))
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  // Swap to a new version only from the menu, never in the middle of a run.
  const hadWorker = !!navigator.serviceWorker.controller
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadWorker && !reloaded && game().phase === 'menu') { reloaded = true; location.reload() }
  })
  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js')
      const update = () => { if (reg.waiting && game().phase === 'menu') reg.waiting.postMessage('update') }
      const watch = () => reg.installing?.addEventListener('statechange', update)
      reg.addEventListener('updatefound', watch)
      // An update may already be downloading or downloaded.
      watch()
      update()
      // Installed apps can stay open for days, so ask on launch and on every return.
      const check = () => { if (!document.hidden) { update(); reg.update().catch(() => { /* offline */ }) } }
      check()
      document.addEventListener('visibilitychange', check)
    } catch { /* Offline play is a bonus; the game runs without it. */ }
  }
  if (document.readyState === 'complete') void register()
  else addEventListener('load', () => void register())
}
