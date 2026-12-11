/**
 * Tiny synthesized sound effects (no audio files) — cozy bubble pops,
 * chimes and whooshes. All playback is best-effort and silent-safe.
 */

let ctx: AudioContext | null = null;
let enabled = false;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function audio(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(
  freqFrom: number,
  freqTo: number,
  durationMs: number,
  type: OscillatorType,
  gainPeak: number,
  delayMs = 0,
): void {
  const ac = audio();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + delayMs / 1000;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), t0 + durationMs / 1000);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationMs / 1000);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + durationMs / 1000 + 0.05);
  } catch {
    // Silent-safe.
  }
}

/** Soft bubble pop (jellyfish catch, UI clicks). */
export function playBubble(): void {
  tone(320, 720, 140, 'sine', 0.12);
  tone(520, 880, 90, 'triangle', 0.05, 25);
}

/** Warm two-note chime (achievement, connect success). */
export function playChime(): void {
  tone(523, 528, 260, 'sine', 0.12);
  tone(784, 790, 380, 'sine', 0.1, 130);
}

/** Gentle whoosh (theme switch, disconnect). */
export function playWhoosh(): void {
  tone(180, 420, 240, 'triangle', 0.08);
}

/** Descending soft buzz (errors) — kept gentle and cozy. */
export function playSoftError(): void {
  tone(300, 180, 260, 'sine', 0.09);
}
