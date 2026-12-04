// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh board for a fixed amount of simulated time, steered by an
// autopilot that searches the well for a real word (depth-first over neighbouring
// tiles, pruned by the dictionary's prefixes), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { STEP, COLS } from './config.js';
import { EVENT_OVER } from './board.js';
import { isWord, isPrefix } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 14;
const PLAY_SECONDS = 40;
const END_PLAY_SECONDS = 12;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
const MAX_WORD_LEN = 7;

/** The longest word the autopilot can spell on this board, as a path of cells. */
function findWordPath(board) {
  const state = board.state;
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
        if (tile) out.push({ c: nc, h: nh, letter: tile.letter });
      }
    }
    return out;
  }

  function dfs(c, h, path, word) {
    if (word.length >= 3 && isWord(word)) {
      if (!best || word.length > best.word.length) best = { word, path: [...path] };
    }
    if (word.length >= MAX_WORD_LEN) return;
    for (const next of neighbours(c, h)) {
      if (path.some((cell) => cell.c === next.c && cell.h === next.h)) continue;
      const longer = word + next.letter.toLowerCase();
      if (!isPrefix(longer) && !isWord(longer)) continue;
      path.push({ c: next.c, h: next.h });
      dfs(next.c, next.h, path, longer);
      path.pop();
    }
  }

  for (let c = 0; c < COLS; c += 1) {
    for (let h = 0; h < state.columns[c].length; h += 1) {
      const tile = state.columns[c][h];
      dfs(c, h, [{ c, h }], tile.letter.toLowerCase());
    }
  }
  return best;
}

function playWord(board) {
  const found = findWordPath(board);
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

/**
 * Set `board` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, board) {
  board.reset();
  if (name !== 'play' && name !== 'end') {
    simulate(board, START_SECONDS, Infinity, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    simulate(board, PLAY_SECONDS, 0.6, true);
    const over = board.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: board.state.score };
  }
  simulate(board, END_PLAY_SECONDS, 0.6, true);
  simulate(board, END_LIMIT_SECONDS, Infinity, false);
  return { screen: SCREEN_OVER, best: board.state.score };
}
