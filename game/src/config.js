// Every tuning number and colour in one place. The board is a well 6 tiles wide and
// 8 tiles tall; new rows bubble up from the bottom and push the tiles above them
// toward the flood line at the top. Spelling a word clears its tiles, the tiles
// above fall, and the flood is pushed back down.

export const STEP = 1 / 60;
export const COLS = 6;
export const ROWS = 8;
export const MIN_WORD = 3;
export const MAX_WORD = 9;

/** A new row rises every RISE.base seconds; each level multiplies it by RISE.scale. */
export const RISE = { base: 9, scale: 0.92, min: 3.5 };
/** Clearing a word raises the level every WORDS_PER_LEVEL words. */
export const WORDS_PER_LEVEL = 4;
/** Seconds after a cleared word during which the next word keeps the combo alive. */
export const COMBO_WINDOW = 8;
export const COMBO_MAX = 5;
/** Word-length score multiplier, indexed by length (3, 4, 5, 6, 7+). */
export const LENGTH_BONUS = [1, 1.5, 2, 2.5, 3];
/** Chance a fresh tile is golden (its letter is worth double). */
export const GOLDEN_CHANCE = 0.08;
/** The well flashes its flood line when any column is this tall. */
export const DANGER_HEIGHT = ROWS - 1;

export const PALETTE = {
  deep: '#0b1526',
  sea: '#0e2a47',
  well: '#10233a',
  flood: '#e5534b',
  tile: '#f4ead5',
  tileEdge: '#c9b98f',
  golden: '#f2c94c',
  selected: '#4fc3f7',
  accent: '#37d67a',
  text: '#eef3f8',
  muted: '#9db4c8',
  panel: '#132a44',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-tide.best';
