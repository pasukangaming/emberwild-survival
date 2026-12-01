[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/pasukangaming/emberwild-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/pasukangaming/emberwild-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# 🔥 Emberwild — a survival game

An original 2D survival game that plays offline in desktop Chrome from
static files. You wake up alone on a wild island with an axe, an empty
belly and three nights ahead of you.

Built for the make.fun bounty
[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).

## How to play

Open `game/index.html` through any static server — for example
`python3 -m http.server` inside `game/`, then visit
http://localhost:8000 — and click to begin.

- **Move** with WASD or the arrow keys.
- **Chop and gather** with Click, Space or E: trees give wood, boulders
  give stone, berry bushes give food, grass tufts give fiber.
- **Eat** with Q: berries are a snack, wolf meat is a meal. Hunger drains
  all day; an empty belly eats your health.
- **Build** with 1 / 2 / 3 (or click the buttons): a **campfire** (5 wood,
  3 stone) whose light wolves will not enter, a **shelter** (8 wood,
  4 fiber) to rest and heal beside, and **spike traps** (4 wood, 2 stone)
  that wound wolves.
- **Wolves hunt at night.** Stay near the fire, or fight them off with
  the axe — a fallen wolf leaves meat.
- **Win** by living to the dawn of day 4. Fall to hunger or teeth and the
  wilds win.

## The world

A seeded island (try `?seed=7` for a different one) with a pond, pine and
oak copses, boulders, berry bushes and wildflowers, under a full day/night
cycle: golden mornings, long amber dusks, and dark nights lit only by your
fire. Deterministic screenshot presets live at `?shot=day|gather|build|night`.

## Tech

- Plain HTML5 canvas 2D, ES modules, no libraries, no network requests.
- Synthesised WebAudio effects (chop, pickup, craft, howl); M mutes.
- `main.ts` (Node 22, standard library only) copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with the vendored
  `vendor/makefun-game.ts` library. Check it locally with:
  `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

## License

MIT — see [LICENSE](LICENSE).
