# Bunny vs Wolf

**[Play it now](https://bunny-vs-wolf.vercel.app)** in a desktop or mobile browser.

A 2.5D tabletop survival arcade game. Eat carrots, grow from Tiny Bunny to Bunny Boss, flatten the wolf.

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

## Levels, codes and records

Runs earn XP from carrots, survival, escapes, wins, daily challenges, achievements and secrets. Each of
the 20 levels opens one cheat code in the Bunny Handbook, reached from the menu or the pause screen.
Use a code by typing its name, tapping its card, or with the on-screen letters.

- A run that uses a code is marked **Assisted**: it earns no run XP and is never ranked.
- The profile, awards and this device's leaderboard are saved in the browser. No account is needed.
- Codes live in `src/game/codes.ts`, their rules in `cheats.ts`, XP values and limits in `progress.ts`.
- Skins and hats are looks only. Skins are data in `src/game/skins.ts`; outfits beyond paint are in
  `src/scene/skins.ts`. A few are free; levels, achievements and secrets unlock the rest.
- English, Kurdish Sorani and Kurdish Badini. Wrap new text in `t()` from `src/game/lang.ts` and add both
  dialects to `src/game/ku.ts`; anything missing falls back to English. Pick a language in the introduction
  or the settings.
- The first Play opens a short introduction (`src/ui/Intro.tsx`): story, nickname and fur, then the
  controls. It shows once per browser (`bvw.intro`).

There are also secrets. They are not listed here.

## Chaos Mode

The same game, sabotaged. A meter fills, something goes wrong, repeat: 15 different events, a rare boss
and a narrator who is not on your side. Three difficulties change the pace and the score multiplier.

- Chaos runs have their own best score, rankings, wins and achievements, and never touch Normal Mode's.
  Some achievements unlock headgear, worn from the profile page.
- **Calm effects** (Chaos menu or Settings) removes the camera spin and screen glitches and softens shaking.
  It starts switched on for people whose device asks for reduced motion.
- Events, difficulties and narrator lines are data in `src/game/chaosData.ts`; the rules are in `src/sim/chaos.ts`.

## Scoring: Season 2

Any win beats any loss, and fast, clean wins score highest. The rules are in `src/game/scoring.ts`.

| Part | Points |
|---|---|
| Growing | 60 per growth point, times a combo of up to 3. Stops at Bunny Boss. At most 3,500 |
| Dodge, bonk | 40 each for the first 15, 120 each for the first 6 |
| Win | 5,000 |
| Speed | 40 for every second under three minutes |
| Bites taken | 1,500 for none, 1,000 for one, 500 for two |
| Chaos, winners only | 50 per event (first 10), 1,000 for the boss, then the whole score times the difficulty |

A Bunny Boss gets no points from carrots and can win back only two hearts. After a minute as Boss the wolf gets faster
every 15 seconds. Runs of over ten minutes are just for fun.

## Leaderboards

- **Season 2** is kept on this device. It stays off the global board until a server can check every run:
  see [docs/anti-cheat.md](docs/anti-cheat.md).
- **Season 1** has ended. Its scores, online and on the device, can still be viewed and are never changed by the game.

The Season 1 board is optional. It needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the *anon* or *publishable*
key) in `.env.local` or the host's settings, and a [Supabase](https://supabase.com) project with
`supabase/migrations/20261227000000_leaderboard.sql`. Without them the game shows this device's boards only.

Never use a service-role or secret key: everything named `VITE_…` ends up in the public JavaScript.

## Tests

```bash
npm run typecheck
npm test                 # scoring, rules, bots, saves, translations, and the SQL on an in-memory Postgres
npx playwright install chromium
npm run test:browser     # the real game in a browser: scores, boards, screen sizes, offline play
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
2. For the Season 1 leaderboard, put the two `VITE_SUPABASE_…` settings in `.env.android.local`.
3. Create `android/keystore.properties` with `storeFile`, `storePassword`, `keyAlias` and `keyPassword` for your
   upload key. Git ignores both files and the key. Never commit them.
4. Raise `versionCode` and `versionName` in `android/app/build.gradle`.
5. `npm run android`, then `cd android && ./gradlew bundleRelease`. Upload
   `android/app/build/outputs/bundle/release/app-release.aab` to the Play Console.

The store texts, pictures and form answers are in `store/`. The privacy policy is `public/privacy.html`.

## Structure

- `src/game`: tuning (`config.ts`), UI state (`store.ts`), progress, codes, input, island layout, event bus
- `src/sim`: the rules. Plain TypeScript stepped at 60 Hz inside Rapier's fixed step
- `src/models`: procedural bunny and wolf rigs and their animation
- `src/scene`: React Three Fiber world, physics bodies, camera, particles, post effects
- `src/ui`: HUD, keycaps, touch controls, screens
- `src/pwa`: service worker, install prompt and the Android back button
- `src/audio`: synthesised sound effects, ambience and music
- `tests`: rules and bots (`unit`), the real game (`browser`)

Balance lives in `src/game/config.ts`. Obstacles live in `src/game/layout.ts`; colliders, wolf
steering, carrot spawning and visuals all read from that one list.

Quality adapts to the device. Force it with `?quality=high`, `medium` or `low`.

Fonts: Lilita One and Fredoka, SIL Open Font License (see `src/assets`).
