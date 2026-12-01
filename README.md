# NEON REEF — a glow-fish arcade harvest

You are Lumen, a little glow-fish diving a bioluminescent reef. Blast the
rogue spinefish, catch their glow-cores before they fade, and chain cores
into combos — a core grabbed with an enemy breathing down your neck scores
double. Each tide brings more fish, faster, in new kinds. Three lives.
No mercy, instant restarts.

## How to play

- **WASD / arrows** — swim
- **Mouse** — aim (bubbles auto-fire at the nearest fish when the mouse rests)
- **Hold click** — fire bubbles
- **Space** — dash (brief burst, brief invulnerability, 1.2 s cooldown)
- **P** — pause · **M** — mute · **R** — instant restart · **Enter** — start

## The reef's residents

| Fish | Behaviour | Score |
| --- | --- | --- |
| Drifter (pink jelly) | Wanders toward you in a slow sine | 50 |
| Darter (orange arrowfish) | Flashes, telegraphs, then charges | 100 |
| Spitter (purple urchin) | Keeps its distance, spits venom orbs | 150 |

Glow-cores are worth 25 × your combo (up to ×8) and double again when
grabbed in danger. Clearing a tide pays 100 × the tide number.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/` is plain static files, and every sound
is synthesized live with WebAudio. Screenshots are staged with
`?shot=start|play|end&seed=N` (see `shots.json`).

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored `vendor/makefun-game.ts` library.

## Files

- `game/index.html` — the page; `game/src/main.js` — loop and screens
- `game/src/world.js` — simulation: player, enemies, cores, tides, scoring
- `game/src/render.js` — all canvas drawing, HUD, title and game over
- `game/src/config.js` — tuning constants and palette
- `game/src/random.js` — seeded random numbers
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sound effects and pad

An original game: its own idea, art, sounds and names. Built for the
make.fun "Make the best arcade game" bounty (best-arcade-game-20261201-2000).
MIT licensed.
