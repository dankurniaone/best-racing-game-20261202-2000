# Sunset Grand Prix

A top-down circuit racer built for the make.fun best racing game bounty. Pick a car and a track, race three laps against five rivals, win credits, and spend them on engine, tire and nitro upgrades for the next round.

[![Sunset Grand Prix](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/dankurniaone/best-racing-game-20261202-2000/rank.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/dankurniaone/best-racing-game-20261202-2000/reward.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)

## Play it

Open `game/index.html` from any static server, or run `node serve.ts` and open http://localhost:8080. It plays offline in desktop Chrome, no network needed.

## How it plays

- Arrow keys or WASD drive, Shift holds the nitro boost, P pauses, M mutes.
- Three tracks: Harbor Loop, Canyon Run and Old Town Circuit, each with its own shape and difficulty.
- Four cars: Comet, Falcon GT, Mule and Viper, each with different top speed, acceleration and grip.
- Three-lap races against five AI rivals, with live position, lap times, best lap and a minimap.
- Win a race to earn credits, then buy upgrades in the shop before the next round. The rivals get quicker every round.

## Files

- `game/` — the playable game, plain static files.
- `game/src/` — the source, one job per file: track geometry, car physics, AI drivers, race rules, rendering, screens, input, sound and screenshot scenes.
- `screenshots/` — renders of the game itself.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes the dossier.
