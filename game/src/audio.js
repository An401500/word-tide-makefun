// Tiny synthesized sound effects (WebAudio, no audio files). The context is created
// on the first user gesture; everything after that is a short oscillator blip.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        context = AC ? new AC() : null;
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(freq, when, dur, type = 'sine', gain = 0.08) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0, ctx.currentTime + when);
    amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + when + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    pick() { tone(520, 0, 0.07, 'triangle', 0.05); },
    undo() { tone(340, 0, 0.07, 'triangle', 0.04); },
    good(combo) {
      tone(523, 0, 0.12, 'sine', 0.09);
      tone(659, 0.07, 0.12, 'sine', 0.09);
      tone(784, 0.14, 0.2, 'sine', 0.09);
      if (combo >= 3) tone(1047, 0.2, 0.22, 'sine', 0.08);
    },
    bad() { tone(160, 0, 0.18, 'sawtooth', 0.05); tone(120, 0.1, 0.2, 'sawtooth', 0.05); },
    rise() { tone(220, 0, 0.15, 'sine', 0.04); tone(196, 0.08, 0.2, 'sine', 0.04); },
    level() { tone(587, 0, 0.1, 'triangle', 0.08); tone(880, 0.09, 0.16, 'triangle', 0.08); },
    over() { tone(392, 0, 0.25, 'sine', 0.09); tone(311, 0.2, 0.25, 'sine', 0.09); tone(233, 0.4, 0.45, 'sine', 0.09); },
  };
}
