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

## Install on a phone

The game is a PWA: it runs full screen from its own icon and works offline after the first visit.

- **Android:** tap **Install** on the start screen.
- **iPhone / iPad:** tap **Share**, then **Add to Home Screen**.

The build writes `sw.js` from `src/pwa/sw.js` with the exact file list. New versions are picked up
from the menu, never in the middle of a run.

## Structure

- `src/game`: tuning (`config.ts`), UI state (`store.ts`), input, island layout, event bus
- `src/sim`: the rules. Plain TypeScript stepped at 60 Hz inside Rapier's fixed step
- `src/models`: procedural bunny and wolf rigs and their animation
- `src/scene`: React Three Fiber world, physics bodies, camera, particles, post effects
- `src/ui`: HUD, keycaps, touch controls, screens
- `src/pwa`: service worker and install prompt
- `src/audio`: synthesised sound effects, ambience and music

Balance lives in `src/game/config.ts`. Obstacles live in `src/game/layout.ts`; colliders, wolf
steering, carrot spawning and visuals all read from that one list.

Quality adapts to the device. Force it with `?quality=high`, `medium` or `low`.

Fonts: Lilita One and Fredoka, SIL Open Font License (see `src/assets`).
