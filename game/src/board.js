// The well: columns of letter tiles that rise from the bottom. A tile is
// { id, letter, value, golden }. A column is an array, index 0 the bottom tile,
// so gravity is just "shorter columns" and rising is "unshift one tile per column".
// The board knows nothing about the DOM: it takes selections and time, and reports
// events the renderer turns into feedback.
import {
  COLS, ROWS, MIN_WORD, MAX_WORD, RISE, WORDS_PER_LEVEL, COMBO_WINDOW,
  COMBO_MAX, LENGTH_BONUS, GOLDEN_CHANCE, DANGER_HEIGHT,
} from './config.js';
import { drawLetter, letterValue } from './letters.js';
import { isWord, isPrefix } from './words.js';

export const EVENT_NONE = 0;
export const EVENT_WORD = 1;
export const EVENT_BAD_WORD = 2;
export const EVENT_RISE = 4;
export const EVENT_OVER = 8;
export const EVENT_LEVEL = 16;

let nextTileId = 1;

export function createBoard(random) {
  const state = {
    columns: [],
    selection: [], // [{ c, h }] in the order picked, h = height from the bottom
    riseTimer: RISE.base,
    riseInterval: RISE.base,
    score: 0,
    combo: 0,
    comboTimer: 0,
    words: 0,
    level: 1,
    bestWord: '',
    bestWordScore: 0,
    lastWord: '',
    lastWordScore: 0,
    lastWordValid: null, // true | false | null (no attempt yet)
    over: false,
    danger: false,
    started: false,
  };

  function newTile() {
    const letter = drawLetter(random);
    return { id: nextTileId++, letter, value: letterValue(letter), golden: random() < GOLDEN_CHANCE };
  }

  function tileAt(c, h) {
    if (c < 0 || c >= COLS) return null;
    const col = state.columns[c];
    return h >= 0 && h < col.length ? col[h] : null;
  }

  function reset() {
    state.columns = [];
    for (let c = 0; c < COLS; c += 1) {
      const col = [];
      for (let h = 0; h < 5; h += 1) col.push(newTile());
      state.columns.push(col);
    }
    state.selection = [];
    state.riseTimer = RISE.base;
    state.riseInterval = RISE.base;
    state.score = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.words = 0;
    state.level = 1;
    state.bestWord = '';
    state.bestWordScore = 0;
    state.lastWord = '';
    state.lastWordScore = 0;
    state.lastWordValid = null;
    state.over = false;
    state.danger = false;
    state.started = true;
  }

  /** One row bubbles up from the bottom of every column. */
  function rise() {
    for (let c = 0; c < COLS; c += 1) state.columns[c].unshift(newTile());
    state.selection = [];
    state.combo = 0;
    state.comboTimer = 0;
    const tallest = Math.max(...state.columns.map((col) => col.length));
    state.danger = tallest >= DANGER_HEIGHT;
    if (tallest > ROWS) {
      state.over = true;
      return EVENT_OVER;
    }
    return EVENT_RISE;
  }

  function step(dt) {
    if (state.over || !state.started) return EVENT_NONE;
    let events = EVENT_NONE;
    if (state.combo > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.comboTimer = 0;
      }
    }
    state.riseTimer -= dt;
    if (state.riseTimer <= 0) {
      state.riseTimer += state.riseInterval;
      events |= rise();
    }
    return events;
  }

  function selectedWord() {
    return state.selection.map(({ c, h }) => tileAt(c, h).letter).join('').toLowerCase();
  }

  /** Is the cell (c, h) a legal next pick: on the board, unused, next to the last pick? */
  function canPick(c, h) {
    const tile = tileAt(c, h);
    if (!tile) return false;
    if (state.selection.some((cell) => cell.c === c && cell.h === h)) return false;
    if (state.selection.length === 0) return true;
    const last = state.selection[state.selection.length - 1];
    return Math.abs(c - last.c) <= 1 && Math.abs(h - last.h) <= 1;
  }

  /** Pick the tile at (c, h) if legal; tapping the last pick again undoes it. */
  function pick(c, h) {
    if (state.over || !state.started) return false;
    const last = state.selection[state.selection.length - 1];
    if (last && last.c === c && last.h === h) {
      state.selection.pop();
      return true;
    }
    if (!canPick(c, h)) return false;
    if (state.selection.length >= MAX_WORD) return false;
    state.selection.push({ c, h });
    return true;
  }

  /** Find a path of neighbouring tiles spelling `word`, or null. Used by the
   * keyboard: typing re-routes the whole word so the first letter never lands
   * on a tile the rest of the word cannot reach. */
  function findPathFor(word) {
    const letters = word.toUpperCase().split('');
    let result = null;
    function dfs(c, h, index, path) {
      if (result) return true;
      if (index === letters.length) {
        result = [...path];
        return true;
      }
      for (let dc = -1; dc <= 1; dc += 1) {
        for (let dh = -1; dh <= 1; dh += 1) {
          if (dc === 0 && dh === 0) continue;
          const nc = c + dc;
          const nh = h + dh;
          const tile = tileAt(nc, nh);
          if (!tile || tile.letter !== letters[index]) continue;
          if (path.some((cell) => cell.c === nc && cell.h === nh)) continue;
          path.push({ c: nc, h: nh });
          if (dfs(nc, nh, index + 1, path)) return true;
          path.pop();
        }
      }
      return false;
    }
    for (let c = 0; c < COLS; c += 1) {
      for (let h = 0; h < state.columns[c].length; h += 1) {
        if (state.columns[c][h].letter !== letters[0]) continue;
        if (dfs(c, h, 1, [{ c, h }])) return result;
      }
    }
    return null;
  }

  /** Keyboard play: type a letter and it joins the word. First it tries a tile
   * next to the current path (so clicked tiles stay anchored); if none fits, it
   * re-routes the whole word from scratch, so a typed word lands whenever the
   * board spells it at all. Returns true if the letter placed. */
  function typeLetter(ch) {
    if (state.over || !state.started) return false;
    const letter = ch.toUpperCase();
    const last = state.selection[state.selection.length - 1];
    if (last) {
      const candidates = [];
      for (let dc = -1; dc <= 1; dc += 1) {
        for (let dh = -1; dh <= 1; dh += 1) {
          if (dc === 0 && dh === 0) continue;
          const nc = last.c + dc;
          const nh = last.h + dh;
          const tile = tileAt(nc, nh);
          if (!tile || tile.letter !== letter) continue;
          if (state.selection.some((cell) => cell.c === nc && cell.h === nh)) continue;
          candidates.push({ c: nc, h: nh });
        }
      }
      if (candidates.length > 0) {
        state.selection.push(candidates[0]);
        return true;
      }
    }
    const word = selectedWord() + letter.toLowerCase();
    const path = findPathFor(word);
    if (!path) return false;
    state.selection = path;
    return true;
  }

  function clearSelection() {
    state.selection = [];
  }

  /** Drop the last letter of the current word (Backspace). */
  function undoLast() {
    state.selection.pop();
  }

  function submit() {
    if (state.over || !state.started) return EVENT_NONE;
    const word = selectedWord();
    state.lastWord = word.toUpperCase();
    if (word.length < MIN_WORD || !isWord(word)) {
      state.lastWordValid = false;
      state.lastWordScore = 0;
      state.selection = [];
      return EVENT_BAD_WORD;
    }
    const letters = state.selection.map(({ c, h }) => tileAt(c, h));
    const base = letters.reduce((sum, t) => sum + t.value * (t.golden ? 2 : 1), 0);
    const lengthBonus = LENGTH_BONUS[Math.min(word.length, 7) - 3];
    state.combo = Math.min(state.combo + 1, COMBO_MAX);
    state.comboTimer = COMBO_WINDOW;
    const points = Math.round(base * lengthBonus * state.combo);
    state.score += points;
    state.lastWordValid = true;
    state.lastWordScore = points;
    if (points > state.bestWordScore) {
      state.bestWordScore = points;
      state.bestWord = word.toUpperCase();
    }
    // Clear the tiles: remove by id, highest first so indices stay valid.
    const doomed = new Set(letters.map((t) => t.id));
    for (let c = 0; c < COLS; c += 1) {
      state.columns[c] = state.columns[c].filter((t) => !doomed.has(t.id));
    }
    state.selection = [];
    state.words += 1;
    let events = EVENT_WORD;
    const level = Math.floor(state.words / WORDS_PER_LEVEL) + 1;
    if (level > state.level) {
      state.level = level;
      state.riseInterval = Math.max(RISE.base * Math.pow(RISE.scale, level - 1), RISE.min);
      events |= EVENT_LEVEL;
    }
    const tallest = Math.max(...state.columns.map((col) => col.length));
    state.danger = tallest >= DANGER_HEIGHT;
    return events;
  }

  function height() {
    return Math.max(0, ...state.columns.map((col) => col.length));
  }

  return {
    state,
    reset,
    step,
    pick,
    typeLetter,
    clearSelection,
    undoLast,
    submit,
    canPick,
    selectedWord,
    tileAt,
    height,
    isPrefix,
  };
}
