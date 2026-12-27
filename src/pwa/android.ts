import { game } from '../game/store'
import { goToMenu } from '../sim/step'

/** True inside the Android app, where the files ship with the app and there is nothing to install. */
export const inApp = 'Capacitor' in globalThis

/** The Android back button. Closes what is open; false on the bare menu, where the app steps aside. */
export function installBack() {
  if (!inApp) return
  Object.assign(globalThis, {
    gameBack: () => {
      const { phase, page, chaosMenu, intro, reward, inputMode } = game()
      if (phase === 'menu' && !page && !chaosMenu && !intro && !reward) return false
      if (!page && !reward && (phase === 'gameover' || phase === 'victory' || phase === 'tutorial')) goToMenu()
      // Everything else already closes on Escape.
      else {
        dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }))
        // It was a thumb, not a keyboard: keep the touch controls.
        if (game().inputMode !== inputMode) game().set({ inputMode })
      }
      return true
    },
  })
}
