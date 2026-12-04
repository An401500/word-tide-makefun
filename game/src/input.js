// Keyboard and pointer input. Every keydown is forwarded to the game, which
// decides what it means on the current screen — that matters because P and R are
// ordinary letters while playing, but pause / restart on other screens.
// Mouse and touch click tiles; buttons are ordinary DOM buttons.
export function createInput(well, callbacks) {
  function onKeyDown(event) {
    if (event.repeat) return;
    if (event.key === ' ' || event.key === 'Backspace') event.preventDefault();
    callbacks.onKey?.(event.key);
  }

  function onWellClick(event) {
    const tile = event.target.closest('[data-c]');
    if (!tile) return;
    callbacks.onPick?.(Number(tile.dataset.c), Number(tile.dataset.h));
  }

  window.addEventListener('keydown', onKeyDown);
  well.addEventListener('click', onWellClick);
}
