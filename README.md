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

## Global leaderboard (optional)

**Without setup the game uses the local leaderboard only**, and says so on the Ranks page. To switch on
shared daily and all-time rankings, for Normal and Chaos separately, with a free [Supabase](https://supabase.com) project:

1. Run `supabase/migrations/20261227000000_leaderboard.sql` in the project's SQL editor (or `supabase db push`).
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the *anon* or *publishable* key) in `.env.local`
   for development and in the host's environment variables for builds, then rebuild. See `.env.example`.

Never use a service-role or secret key: everything named `VITE_…` ends up in the public JavaScript.

How it stays fair:

- Players are anonymous. The browser makes up a random secret and the server stores only its hash, next
  to the nickname and run totals. A daily-salted hash of the network address is kept for rate limiting.
- The tables cannot be read or written from outside. Three database functions are the only way in.
- Each run needs a one-time ticket issued when it starts. The server refuses reused or foreign tickets, runs
  longer than the time that really passed, impossible carrots, sizes or scores, and too many attempts.
- Runs that used a code are never sent. Boards show each player's best run; days start at midnight UTC.
- The game runs in the browser, so these checks stop impossible scores, not a determined forger with a
  believable one. Hide a row with `update game_private.runs set hidden = true where id = '…'`.
- If scoring in `src/game/config.ts` or `src/sim` changes, adjust the limits in `submit_run` to match.

If the server cannot be reached, runs stay on the device and are sent the next time the Ranks page opens.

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
2. For the online leaderboard, put the two `VITE_SUPABASE_…` settings in `.env.android.local`.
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

Balance lives in `src/game/config.ts`. Obstacles live in `src/game/layout.ts`; colliders, wolf
steering, carrot spawning and visuals all read from that one list.

Quality adapts to the device. Force it with `?quality=high`, `medium` or `low`.

Fonts: Lilita One and Fredoka, SIL Open Font License (see `src/assets`).
