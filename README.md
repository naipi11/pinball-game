# Neon Comet Pinball

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/naipi11/pinball-game/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/naipi11/pinball-game/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

A complete original pinball game made for the
[make.fun best pinball game bounty](https://make.fun/bounty/best-pinball-game-20261208-1600).
No libraries, no network, no image or audio files — every pixel is
drawn in code on canvas, every sound is synthesized with WebAudio,
and the physics (gravity, flipper throws, bumper kicks, ramp runs)
is written from scratch.

## The table

A comet streaks across a neon night sky. Two flippers guard the
drain, three pop bumpers guard the top, and two glowing loops — the
Comet Loop and the Nova Loop — curve down from the arch. Light the
four rollover letters **N-E-O-N** to raise the multiplier (up to
5x), knock down all three drop targets to light the **JACKPOT** on
the COMET target (5,000), run both loops in one go for a **COMET
COMBO** (+2,000), and land the skill shot off the launch for 1,000.
Three balls a game, a 6-second ball save after every launch, and an
extra ball at 50,000.

## How to play

- **Left flipper** — Z / Left arrow, or click the left half of the table
- **Right flipper** — / / Right arrow, or click the right half
- **Launch** — hold Space to charge the plunger, release to fire
- **Pause / mute / restart** — P / M / R. Enter or click starts.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are deterministic renders of the game itself:
`?shot=start|play|ramp|end&seed=1` stages each moment (see `shots.json`).

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.
