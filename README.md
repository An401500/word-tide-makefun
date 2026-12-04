# word-tide-makefun

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/An401500/word-tide-makefun/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/An401500/word-tide-makefun/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

WORD TIDE — a browser word game built for make.fun's "Build a Word Game People Want to Play" bounty ($100): a rising tide of letters is filling the well, and the only thing that pushes it back down is a good word.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. To build the hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=e1ewnm5b&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>

## The twist

Letter tiles bubble up from the bottom of a 6-wide well — a new row every few
seconds. You spell words from **connected tiles** (each letter must touch the
last one) and bank them to clear tiles, so the tiles above fall and the flood
drops back down. If any column reaches the red **flood line** at the top, the
tide wins. Longer words score more, build a combo, and clear more water; golden
tiles are worth double. The waves come faster every level, and a wave breaking
resets your combo — so you are always racing the water, not just the dictionary.

## Rules

1. A new row of tiles rises every few seconds (faster at higher levels).
2. Click tiles — or type letters — to spell a word of 3+ letters. Each letter
   must be next to (including diagonally) the previous one; a tile can be used
   once per word.
3. Press Enter or SUBMIT to bank the word. Points = letter values × a length
   bonus (longer words pay more) × your combo (up to ×5). A word banked within
   8 seconds of the last one keeps the combo alive; a new wave breaks it.
4. Golden tiles are worth double letter points.
5. Level up every 4 words. If tiles cross the flood line, the game is over.

## Controls

- **Mouse / touch:** click tiles to build a word, click SUBMIT to bank it.
- **Keyboard:** type letters (the game finds a matching tile next to your path),
  Enter or Space to submit, Backspace to undo a letter, Esc to clear the word
  (or pause when the word is empty), Space / R to start or play again.
- **Buttons:** SUBMIT, CLEAR, PAUSE, SOUND on the side panel.

## Files

- `game/index.html` — page shell and panels
- `game/style.css` — all visuals (deep water, pale tiles, one red line)
- `game/src/main.js` — boot, game loop, screens
- `game/src/board.js` — the well: rising rows, paths, scoring, combos, levels
- `game/src/words.js` — the dictionary (~1,500 common English words)
- `game/src/letters.js` — letter frequency and values
- `game/src/render.js` — DOM renderer (tiles, HUD, overlays)
- `game/src/input.js` — keyboard + pointer input
- `game/src/shots.js` — deterministic screenshot scenes (?shot=start|play|end)
- `game/src/random.js` — seeded RNG
- `game/src/audio.js` — synthesized sound effects (WebAudio, no files)
- `main.ts` / `vendor/makefun-game.ts` — the kit's hand-in program and library
- `serve.ts` — local static server (`node serve.ts`, then http://localhost:8080)

## Play

Serve `game/` with any static server and open `index.html` — no build step, no
network, no setup. `?seed=N` fixes the letters dealt; `?shot=start|play|end`
with `&seed=N` stages a deterministic screenshot scene.
