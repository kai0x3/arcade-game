# NEON VOID

[![Best Arcade Game](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/kai0x3/arcade-game/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/kai0x3/arcade-game/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original neon arcade shooter for the [best-arcade-game-20261201-2000](https://make.fun/c/best-arcade-game-20261201-2000) bounty. Pilot the last ship of the Void Fleet through escalating waves of geometric drones — and smash the prism walls they hide behind, breakout-style, to crack open power-up capsules.

## How to play

- **Move:** mouse or Arrow Keys / A D
- **Fire:** hold Space or the mouse button
- **Bomb:** B — clears the screen (when stocked)
- **Pause:** P — **Mute:** M — **Restart:** R

One rule, learned in ten seconds: blast everything, chain kills to raise your combo multiplier, and don't let a drone touch you. One hit costs a life — three lives, no second chances.

## Features

- **5 drone kinds, each with its own behaviour:** slow swaying Drifters, zigzag Weavers, Divers that hover then dive at your ship, Spitters that park high and fire aimed orbs, and Prism bricks that form destructible walls.
- **Escalating waves:** every wave mixes more kinds, tighter spawns and a prism wall; a wave-clear bonus pays `500 × wave`.
- **Combo scoring:** chained kills raise the multiplier up to ×8; taking a hit or letting a drone slip past resets it — risk pays.
- **Power-ups:** Spread Shot, Rapid Fire, Shield ring, Nova Bomb, Extra Life — dropped by kills, more often from prisms.
- **Feel:** particles on every kill, screen shake, floating score text, synthesized WebAudio SFX and a neon bassline music loop (no audio files — everything is generated in code).
- **Cabinet read:** score at the top, lives counted top-left, wave number top-right, game over shows the final score, and R or a click restarts instantly.
- **Tech:** plain static files under `game/` — no build step, no libraries, no network requests. Source is split into one-job modules (`config`, `rng`, `audio`, `input`, `entities`, `waves`, `render`, `main`).

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are real renders of the game, staged deterministically with `?shot=start|play|power|end&seed=1` (see `shots.json`).
