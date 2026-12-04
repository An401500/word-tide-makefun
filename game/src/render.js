// The DOM renderer. Tiles are absolutely positioned divs inside the well, moved with
// transform so rising and falling animate; the HUD, word bar and overlays are plain
// DOM, which keeps every letter crisp in a screenshot. One draw() per frame reads
// the board state and patches only what changed.
import { COLS, ROWS, LENGTH_BONUS, COMBO_MAX, MIN_WORD } from './config.js';
import { isWord, isPrefix } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE = 80;
const GAP = 8;
const STEP_PX = TILE + GAP;

function el(id) {
  return document.getElementById(id);
}

export function createRenderer() {
  const well = el('well');
  const tiles = new Map(); // tile id -> div
  let feedbackTimer = 0;

  function tileDiv(tile) {
    let div = tiles.get(tile.id);
    if (!div) {
      div = document.createElement('div');
      div.className = 'tile' + (tile.golden ? ' golden' : '');
      div.dataset.id = String(tile.id);
      const letter = document.createElement('span');
      letter.className = 'letter';
      letter.textContent = tile.letter;
      div.appendChild(letter);
      if (tile.golden) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'x2';
        div.appendChild(badge);
      }
      const value = document.createElement('span');
      value.className = 'value';
      value.textContent = String(tile.value);
      div.appendChild(value);
      well.appendChild(div);
      tiles.set(tile.id, div);
    }
    return div;
  }

  function drawTiles(state) {
    const seen = new Set();
    const selected = new Set(state.selection.map((cell) => `${cell.c},${cell.h}`));
    for (let c = 0; c < COLS; c += 1) {
      const col = state.columns[c];
      for (let h = 0; h < col.length; h += 1) {
        const tile = col[h];
        seen.add(tile.id);
        const div = tileDiv(tile);
        div.dataset.c = String(c);
        div.dataset.h = String(h);
        div.style.transform = `translate(${c * STEP_PX}px, ${(ROWS - 1 - h) * STEP_PX}px)`;
        div.classList.toggle('selected', selected.has(`${c},${h}`));
      }
    }
    for (const [id, div] of tiles) {
      if (!seen.has(id)) {
        div.remove();
        tiles.delete(id);
      }
    }
  }

  function previewPoints(state) {
    if (state.selection.length < MIN_WORD) return 0;
    const base = state.selection.reduce((sum, { c, h }) => {
      const t = state.columns[c][h];
      return sum + t.value * (t.golden ? 2 : 1);
    }, 0);
    const lengthBonus = LENGTH_BONUS[Math.min(state.selection.length, 7) - 3];
    const combo = Math.min(state.combo + 1, COMBO_MAX);
    return Math.round(base * lengthBonus * combo);
  }

  function drawWordBar(state) {
    const bar = el('wordbar');
    const word = state.selection.map(({ c, h }) => state.columns[c][h].letter).join('');
    bar.textContent = word || '—';
    const hint = el('wordhint');
    if (word.length === 0) {
      hint.textContent = 'Click tiles or type letters to spell a word';
      hint.className = '';
    } else if (word.length < MIN_WORD) {
      hint.textContent = `${word.length} letter${word.length === 1 ? '' : 's'} — words need ${MIN_WORD} or more`;
      hint.className = '';
    } else if (isWord(word.toLowerCase())) {
      hint.textContent = `✓ ${previewPoints(state)} points — press Enter to bank it`;
      hint.className = 'good';
    } else if (isPrefix(word.toLowerCase())) {
      hint.textContent = 'Keep going — that could still become a word';
      hint.className = '';
    } else {
      hint.textContent = 'No word starts like that — Backspace to fix it';
      hint.className = 'bad';
    }
  }

  function drawHud(state, best) {
    el('score').textContent = String(state.score);
    el('best').textContent = String(Math.max(best, state.score));
    el('level').textContent = String(state.level);
    el('words').textContent = String(state.words);
    const combo = el('combo');
    combo.textContent = state.combo > 1 ? `COMBO x${state.combo}` : 'COMBO —';
    combo.classList.toggle('hot', state.combo > 1);
    const fill = el('risefill');
    const frac = Math.max(0, Math.min(1, state.riseTimer / state.riseInterval));
    fill.style.width = `${Math.round(frac * 100)}%`;
    el('risetext').textContent = state.over
      ? 'The tide has won'
      : `Next wave in ${Math.max(0, state.riseTimer).toFixed(1)}s — level ${state.level}`;
    el('well').classList.toggle('danger', state.danger && !state.over);
    el('floodline').classList.toggle('danger', state.danger && !state.over);
  }

  function drawOverlay(screen, state, best) {
    const overlay = el('overlay');
    const show = screen !== SCREEN_PLAY;
    overlay.classList.toggle('hidden', !show);
    el('panel-title').classList.toggle('hidden', screen !== SCREEN_TITLE);
    el('panel-pause').classList.toggle('hidden', screen !== SCREEN_PAUSED);
    el('panel-over').classList.toggle('hidden', screen !== SCREEN_OVER);
    if (screen === SCREEN_TITLE) el('title-best').textContent = String(best);
    if (screen === SCREEN_OVER) {
      el('final-score').textContent = String(state.score);
      el('final-words').textContent = String(state.words);
      el('final-best-word').textContent = state.bestWord ? `${state.bestWord} (${state.bestWordScore} pts)` : '—';
      el('final-best').textContent = String(Math.max(best, state.score));
    }
  }

  function setFeedback(text, kind) {
    const node = el('feedback');
    node.textContent = text;
    node.className = kind || '';
    feedbackTimer = 150; // frames the message stays before fading
  }

  function draw(state, screen, best) {
    drawTiles(state);
    drawWordBar(state);
    drawHud(state, best);
    drawOverlay(screen, state, best);
    if (feedbackTimer > 0) {
      feedbackTimer -= 1;
      if (feedbackTimer === 0) el('feedback').classList.add('fade');
    }
  }

  return { draw, setFeedback };
}
