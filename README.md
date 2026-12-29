# Bunny vs Wolf

**[Play it now](https://bunny-vs-wolf.vercel.app)** in a desktop or mobile browser.

A 2.5D tabletop survival arcade game. Eat carrots, grow from Tiny Bunny to Bunny Boss, flatten the wolves.

**This is a test version.** There are no scores or online leaderboards. Best runs stay on the player's device.

```bash
npm install
npm run dev       # development server
npm run build     # type-check and production build
```

## Controls

| | Keyboard | Touch |
|---|---|---|
| Move | WASD / arrows | Drag anywhere on the left half |
| Hop, Kick, Slam (by stage) | Space | Big button |
| Dash (from stage 2) | Shift | Blue button |
| Pause | Esc or P | Pause button |

The controls on screen switch automatically with whichever input was used last.

## Waves and gifts

Normal Mode has three waves, with one, two and then three wolves. The island grows before each new wave, and the
bunny starts it tiny again, without dash, kick, slam or super powers. Every six
carrots, and at the start of each wave, a gift bubble appears: bunny friends, a shield, a carrot magnet or a deep freeze.

- Waves are data in `src/game/config.ts`, their rules in `src/sim/waves.ts`. New scenery is `OUTER` in `src/game/layout.ts`.
- Super powers are data in `src/game/powers.ts`, their rules in `src/sim/powers.ts`. They are not cheats: runs still earn XP.

## Levels and codes

Runs earn XP from carrots, survival, escapes, wins, daily challenges, achievements and secrets. Each of
the 20 levels opens one cheat code in the Bunny Handbook, reached from the menu or the pause screen.
Use a code by typing its name, tapping its card, or with the on-screen letters.

- A run that uses a code is marked **Assisted**: it earns no run XP.
- The profile and awards are saved in the browser. No account is needed.
- Codes live in `src/game/codes.ts`, their rules in `cheats.ts`, XP values and limits in `progress.ts`.
- Skins and hats are looks only. Skins are data in `src/game/skins.ts`; outfits beyond paint are in
  `src/scene/skins.ts`. A few are free; levels, achievements and secrets unlock the rest.
- English, Kurdish Sorani and Kurdish Badini. Wrap new text in `t()` from `src/game/lang.ts` and add both
  dialects to `src/game/ku.ts`; anything missing falls back to English. Pick a language in the introduction
  or the settings.
- Share and review buttons are in the menu, and after a few finished runs an ending asks once. The game's address and
  where reviews go are in `src/game/social.ts`. Reviews open as a public GitHub post that the player sends.
- The first Play opens a short introduction (`src/ui/Intro.tsx`): story, nickname and fur, then the
  controls. It shows once per browser (`bvw.intro`).

There are also secrets. They are not listed here.

## Chaos Mode

The same game, sabotaged. A meter fills, something goes wrong, repeat: 15 different events, a rare boss
and a narrator who is not on your side. Three difficulties change the pace. It keeps to one wolf and the first island.

- Chaos runs have their own wins and achievements, and never touch Normal Mode's.
  Some achievements unlock headgear, worn from the profile page.
- **Calm effects** (Chaos menu or Settings) removes the camera spin and screen glitches and softens shaking.
  It starts switched on for people whose device asks for reduced motion.
- Events, difficulties and narrator lines are data in `src/game/chaosData.ts`; the rules are in `src/sim/chaos.ts`.

## Best runs and scores

There are no scores or online leaderboards for now. The five best runs of each mode are kept in the browser only (`src/game/best.ts`): wins
first, then the fastest; without a win, whoever got further. Runs helped by cheat codes don't count. Scores saved by older versions are deleted from the browser when this version starts, and the game
contacts no server. Notes for bringing leaderboards back safely are in [docs/anti-cheat.md](docs/anti-cheat.md). The SQL of
the old board stays in `supabase/migrations`.

## Tests

```bash
npm run typecheck
npm test                 # rules, waves, bots, saves, translations, and the SQL on an in-memory Postgres
npx playwright install chromium
npm run test:browser     # the real game in a browser: waves, screen sizes, offline play
```

GitHub runs all of it on every push. No test contacts a real database. The bots in `tests/unit/bots.ts` play the real rules
without a screen: run them after any change to balance.

## Install on a phone

The game is a PWA: it runs full screen from its own icon and works offline after the first visit.

- **Android:** tap **Install** on the start screen.
- **iPhone / iPad:** tap **Share**, then **Add to Home Screen**.

The build writes `sw.js` from `src/pwa/sw.js` with the exact file list. New versions are picked up
from the menu, never in the middle of a run.

## Android app

`android/` wraps the build with [Capacitor](https://capacitorjs.com), so the whole game ships inside the app and works
offline from the first launch. The app does not update itself from the website: publish a new version for each release.

1. Install Node 24 or newer, Java 21 and the Android SDK (or Android Studio).
2. Create `android/keystore.properties` with `storeFile`, `storePassword`, `keyAlias` and `keyPassword` for your
   upload key. Git ignores the file and the key. Never commit them.
3. Raise `versionCode` and `versionName` in `android/app/build.gradle`.
4. `npm run android`, then `cd android && ./gradlew bundleRelease`. Upload
   `android/app/build/outputs/bundle/release/app-release.aab` to the Play Console.

The store texts, pictures and form answers are in `store/`. The privacy policy is `public/privacy.html`.

## Structure

- `src/game`: tuning (`config.ts`), UI state (`store.ts`), progress, codes, input, island layout, event bus
- `src/sim`: the rules. Plain TypeScript stepped at 60 Hz inside Rapier's fixed step
- `src/models`: procedural bunny and wolf rigs and their animation
- `src/scene`: React Three Fiber world, physics bodies, camera, particles, post effects
- `src/ui`: HUD, keycaps, touch controls, screens
- `src/landing`: the website's first page (`index.html`). The game itself is `play.html`, which installed apps open directly.
  The clay film is `public/film/chase.mp4`
- `src/pwa`: service worker, install prompt and the Android back button
- `src/audio`: synthesised sound effects, ambience and music
- `tests`: rules and bots (`unit`), the real game (`browser`)

Balance lives in `src/game/config.ts`. Obstacles live in `src/game/layout.ts`; colliders, wolf
steering, carrot spawning and visuals all read from it. `field` there is the ground in play right now.

Quality adapts to the device. Force it with `?quality=high`, `medium` or `low`.

Fonts: Lilita One and Fredoka, SIL Open Font License (see `src/assets`).
