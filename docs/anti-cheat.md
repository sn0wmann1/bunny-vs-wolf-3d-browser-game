# Season 2 scores and cheating

**Status: scores are switched off altogether.** The game is a test version: it keeps no scores, shows no online leaderboard and
contacts no server. These notes, written for Season 2, are for whoever brings leaderboards back.

## Why they are off

The game runs in the player's browser, so everything it sends can be invented. The Season 1 server functions check that
totals are *possible*, not that they *happened*. `tests/unit/leaderboard-sql.test.ts` keeps the proof: an invented win is
accepted six seconds after asking for a ticket.

Season 2 pays for speed. That makes a made-up fast win more valuable, so the same functions must never receive its scores.

## A journal and checkpoints are not enough

The next step in the plan is a journal (what happened, and when) and checkpoints during the run, stamped with the server's
clock. They stop typed-in scores, reused tickets and runs faster than real time.

**They do not stop a carefully fabricated journal.** Someone can write a script that:

1. asks for a ticket like the game does,
2. sends believable events in real time, a carrot here, a dodge there, with a valid checkpoint each time,
3. finishes with a fast, clean and entirely imaginary win.

Every rule holds, because the server only sees claims that fit together. The hash chain proves the journal was not changed
*afterwards*, not that it was ever true. Hiding or scrambling the browser code only slows this down.

## What must exist before switching it on

All of these, tested:

- [ ] The server works out the score itself, using the same scoring code as the game. It never accepts one.
- [ ] **Replay:** the server deals the random seed, receives the player's inputs, and plays the run again. Its own wolf
      decides what was hit. A run whose replay differs is refused.
- [ ] The same run gives the same result in Chrome, Safari, Firefox and on the server. This needs seeded luck in `src/sim`,
      `Math.sin` and friends that agree everywhere, and movement that does not depend on the physics engine.
- [ ] One open, short-lived, single-use ticket per signed-in player, and limits that do not rest on `x-forwarded-for`.
- [ ] Forged, replayed, expired, cheat-assisted and simultaneous submissions all refused by automated tests.
- [ ] Players are told again, before the first upload, that their nickname becomes public. The privacy page matches.
- [ ] The owner has approved the database change and the release.

Even then, a program that genuinely plays well looks like a good player. Expect to review and hide top scores by hand.

## Season 1

- Records of both seasons on a player's device (`bvw.best`, `bvw.runs`, `bvw.s2.*` and so on) are deleted when this version
  starts.
- The game no longer sends to Season 1. **The database itself still accepts Season 1 runs** from the current live website,
  older app versions, or anyone calling it directly. Deleting its rows or closing it is a production change for the owner to make.
