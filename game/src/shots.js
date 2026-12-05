// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh board for a fixed amount of simulated time, steered by an
// autopilot that searches the well for a real word (depth-first over neighbouring
// tiles, pruned by the dictionary's prefixes), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { STEP, COLS } from './config.js';
import { EVENT_OVER } from './board.js';
import { isWord, isPrefix } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_PLAY_SECONDS = 11;
const START_RISE_SECONDS = 28;
const PLAY_BUILD_SECONDS = 28;
const PLAY_BANK_WORDS = 4;
const PLAY_BANK_ACT = 0.45;
const PLAY_BANK_LIMIT = 6;
const END_BUILD_SECONDS = 26;
const END_FIGHT_SECONDS = 14;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
const MAX_WORD_LEN = 7;

/** The best word the autopilot can spell on this board, as a path of cells.
 * Longest wins; with `preferGolden`, a word running through more golden tiles
 * wins ties — the staged play frame wants its hero word to glow. */
function findWordPath(board, opts = {}) {
  const state = board.state;
  const maxLen = opts.maxLen ?? MAX_WORD_LEN;
  let best = null;

  function neighbours(c, h) {
    const out = [];
    for (let dc = -1; dc <= 1; dc += 1) {
      for (let dh = -1; dh <= 1; dh += 1) {
        if (dc === 0 && dh === 0) continue;
        const nc = c + dc;
        const nh = h + dh;
        if (nc < 0 || nc >= COLS) continue;
        const tile = board.tileAt(nc, nh);
        if (tile) out.push({ c: nc, h: nh, letter: tile.letter, golden: tile.golden });
      }
    }
    return out;
  }

  function dfs(c, h, path, word, goldens) {
    if (word.length >= 3 && isWord(word)) {
      if (!best || word.length > best.word.length ||
          (opts.preferGolden && word.length === best.word.length && goldens > best.goldens)) {
        best = { word, path: [...path], goldens };
      }
    }
    if (word.length >= maxLen) return;
    for (const next of neighbours(c, h)) {
      if (path.some((cell) => cell.c === next.c && cell.h === next.h)) continue;
      const longer = word + next.letter.toLowerCase();
      if (!isPrefix(longer) && !isWord(longer)) continue;
      path.push({ c: next.c, h: next.h });
      dfs(next.c, next.h, path, longer, goldens + (next.golden ? 1 : 0));
      path.pop();
    }
  }

  for (let c = 0; c < COLS; c += 1) {
    for (let h = 0; h < state.columns[c].length; h += 1) {
      const tile = state.columns[c][h];
      dfs(c, h, [{ c, h }], tile.letter.toLowerCase(), tile.golden ? 1 : 0);
    }
  }
  return best;
}

function playWord(board, opts = {}) {
  const found = findWordPath(board, opts);
  if (!found) return false;
  for (const cell of found.path) board.pick(cell.c, cell.h);
  board.submit();
  return true;
}

/** Step the board forward `seconds` of game time, letting the autopilot spell a
 * word every `actEvery` seconds when `play` is true. Returns the events seen. */
function simulate(board, seconds, actEvery, play) {
  let events = 0;
  let sinceAct = 0;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events |= board.step(STEP);
    if (events & EVENT_OVER) break;
    sinceAct += STEP;
    if (play && sinceAct >= actEvery) {
      sinceAct = 0;
      playWord(board);
    }
  }
  return events;
}

/** The cover: a short demo run earns a real score for the title panel, then the
 * tide is left alone until the well behind the panel stands brim-full and the
 * flood line is lit — pressure you can see around the panel's edges. */
function stageStart(board) {
  simulate(board, START_PLAY_SECONDS, 0.7, true);
  simulate(board, START_RISE_SECONDS, Infinity, false);
  return { screen: SCREEN_TITLE, best: board.state.score };
}

/** The play frame, staged at the most dramatic honest moment the rules allow:
 * the tide first builds the well to the flood line (danger lit), then the
 * autopilot banks a fast run of words — combo hot, score real — and the frame
 * freezes with the best remaining word traced out in blue, one Enter away
 * from banking, a golden tile on its path when the board offers one. */
function stagePlay(board) {
  simulate(board, PLAY_BUILD_SECONDS, Infinity, false);
  let banked = 0;
  let sinceAct = 0;
  const steps = Math.round(PLAY_BANK_LIMIT / STEP);
  for (let i = 0; i < steps && banked < PLAY_BANK_WORDS && !board.state.over; i += 1) {
    board.step(STEP);
    sinceAct += STEP;
    if (sinceAct >= PLAY_BANK_ACT) {
      sinceAct = 0;
      if (playWord(board, { maxLen: 6 })) banked += 1;
    }
  }
  const found = findWordPath(board, { preferGolden: true });
  if (found) {
    for (const cell of found.path) board.pick(cell.c, cell.h);
  }
  const s = board.state;
  return {
    screen: s.over ? SCREEN_OVER : SCREEN_PLAY,
    best: s.score,
    feedback: s.lastWord
      ? { text: `+${s.lastWordScore} — ${s.lastWord}  (combo x${s.combo})`, kind: 'good' }
      : null,
  };
}

/**
 * Set `board` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, board) {
  board.reset();
  if (name !== 'play' && name !== 'end') return stageStart(board);
  if (name === 'play') return stagePlay(board);
  return stageEnd(board);
}

/** The end frame: a real run's shape. The well first fills to the brim, the
 * autopilot fights it properly (a full board is rich in words, so the score
 * and best word are earned, not staged), and then the player stops — the tide
 * does the rest, as it always does. */
function stageEnd(board) {
  simulate(board, END_BUILD_SECONDS, Infinity, false);
  simulate(board, END_FIGHT_SECONDS, 0.5, true);
  simulate(board, END_LIMIT_SECONDS, Infinity, false);
  return { screen: SCREEN_OVER, best: board.state.score };
}
