# Ember Pact — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/ww0917/ember-pact-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/ww0917/ember-pact-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Ember Pact** is an original roguelike deckbuilder that runs entirely in the browser from static files — no build step, no network, no libraries. You are an ember-keeper walking a branching road of rooms toward the Ashen Sovereign. Fight turn-based battles with a hand of cards, spend 3 energy a turn, read each enemy's intent before it acts, then choose new cards, rest, find relics, and survive events until the boss.

## How to play

- **Map**: click a glowing room on the next floor to enter it — battle, elite, rest site, treasure, event, and finally the boss.
- **Combat**: each turn you get 3 energy and draw 5 cards. Click a card, then an enemy to play it (or press `1`–`5`, then click an enemy). `Space` ends your turn. `D` opens your deck viewer.
- **Cards**: 23 original cards — attacks, skills and powers that combine into plans (Burn ticks, Weak and Vulnerable, Strength that grows, energy refunds on a kill).
- **Enemies**: 4 regular foes with readable intents, an elite Furnace Golem, and the Ashen Sovereign, who enrages at half HP.
- **Relics**: 4 passive relics from treasure rooms and events — extra energy, healing after battle, starting block, extra draw.
- **Deterministic**: `?seed=N` reproduces the same run; `?shot=map|battle|reward|boss` jumps to that screen for screenshots. The same seed always draws the same road, encounters and hands.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/` — the game itself: `index.html` plus one-job ES modules under `src/` (`config`, `random`, `cards`, `enemies`, `map`, `state`, `render`, `input`, `audio`, `main`).
- `screenshots/` — 4 real renders of the game in a browser.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
