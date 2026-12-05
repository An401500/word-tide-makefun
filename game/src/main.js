// WORD TIDE — an original word game with a rising antagonist.
//
// Most word games race a clock or a move count. This one races water: rows of
// letter tiles keep bubbling up into a well, and the only thing that pushes the
// flood back down is a spelled word — its tiles clear, everything above them
// falls, and the player buys a few seconds of air. Combos (up to x5) reward
// fast back-to-back words; golden tiles pay double and are worth hunting while
// the water is high. There are no falling blocks and no match-3 swaps: the
// board only ever fills, and your vocabulary is the only pump.
//
// Boot and the one loop: input is read every frame, the board advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over.
//
// ?seed=N fixes the letters dealt. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createBoard, EVENT_BAD_WORD, EVENT_LEVEL, EVENT_OVER, EVENT_RISE, EVENT_WORD } from './board.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const status = document.getElementById('status');
const board = createBoard(createRandom(seed));
const renderer = createRenderer();
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// Test and debug hook: the play-test drives the real game through this.
window.__tide = { board, screen: () => screen, best: () => best };

let screen = SCREEN_TITLE;
let best = readBest();

function runShot(name) {
  const scene = stageShot(name, board);
  if (scene.feedback) renderer.setFeedback(scene.feedback.text, scene.feedback.kind);
  let painted = 0;
  function paint() {
    renderer.draw(board.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    board.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    renderer.setFeedback('Spell a word to hold back the flood!', '');
    announce('Playing. Spell words to clear tiles before they reach the flood line.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (board.state.score > best) {
      best = board.state.score;
      saveBest(best);
    }
    audio.over();
    announce(`Game over. The tide wins. Score ${board.state.score}. Best ${best}.`);
  }

  function handleWordEvents(events) {
    if (events & EVENT_WORD) {
      const s = board.state;
      renderer.setFeedback(`+${s.lastWordScore} — ${s.lastWord}  (combo x${s.combo})`, 'good');
      audio.good(s.combo);
      announce(`${s.lastWord} for ${s.lastWordScore} points. Score ${s.score}.`);
    }
    if (events & EVENT_BAD_WORD) {
      const s = board.state;
      renderer.setFeedback(`"${s.lastWord}" is not a word — try another`, 'bad');
      audio.bad();
    }
    if (events & EVENT_LEVEL) {
      renderer.setFeedback(`Level ${board.state.level} — the waves come faster now`, '');
      audio.level();
    }
    if (events & EVENT_RISE) audio.rise();
    if (events & EVENT_OVER) endGame();
  }

  function trySubmit() {
    if (screen !== SCREEN_PLAY) return;
    handleWordEvents(board.submit());
  }

  const input = createInput(document.getElementById('well'), {
    onPick(c, h) {
      if (screen !== SCREEN_PLAY) return;
      const before = board.state.selection.length;
      audio.unlock();
      if (board.pick(c, h)) {
        audio.pick();
        if (board.state.selection.length < before) audio.undo();
      }
    },
    // What a key means depends on the screen: while playing, P and R are just
    // letters; on the other screens they pause, resume and restart.
    onKey(key) {
      audio.unlock();
      if (screen === SCREEN_PLAY) {
        if (/^[a-zA-Z]$/.test(key)) {
          if (board.typeLetter(key.toLowerCase())) audio.pick();
        } else if (key === 'Enter' || key === ' ') {
          trySubmit();
        } else if (key === 'Backspace') {
          board.undoLast();
          audio.undo();
        } else if (key === 'Escape') {
          if (board.state.selection.length > 0) board.clearSelection();
          else {
            screen = SCREEN_PAUSED;
            announce('Paused.');
          }
        }
      } else if (screen === SCREEN_PAUSED) {
        if (key === 'Escape' || key === ' ' || key === 'Enter' || key === 'p' || key === 'P') {
          screen = SCREEN_PLAY;
          announce('Playing.');
        }
      } else if (key === ' ' || key === 'Enter' || key === 'r' || key === 'R') {
        startGame();
      }
    },
  });

  function bindButton(id, fn) {
    const button = document.getElementById(id);
    if (button) button.addEventListener('click', fn);
  }
  bindButton('btn-submit', () => { audio.unlock(); trySubmit(); });
  bindButton('btn-clear', () => { if (screen === SCREEN_PLAY) board.clearSelection(); });
  bindButton('btn-pause', () => {
    if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
  });
  bindButton('btn-sound', (event) => {
    const muted = audio.toggleMute();
    event.currentTarget.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  });
  bindButton('btn-start', startGame);
  bindButton('btn-again', startGame);
  bindButton('btn-resume', () => { screen = SCREEN_PLAY; announce('Playing.'); });

  // A click anywhere on the title / game-over panel starts the game; clicks on
  // the paused panel resume it. Buttons handle their own clicks above.
  document.getElementById('overlay').addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
    else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE) {
      // Attract mode: the well rises behind the title panel.
      while (accumulator >= STEP) {
        board.step(STEP);
        accumulator -= STEP;
        if (board.state.over) board.reset();
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        handleWordEvents(board.step(STEP));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(board.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the tide rise unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  board.reset();
  announce('Word Tide. Press Space or click Start to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
