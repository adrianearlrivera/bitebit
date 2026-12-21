const STORAGE_KEY = 'bitebit_sfx';

export type SfxKind = 'click' | 'gacha' | 'win' | 'stamp' | 'heart';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    return audioCtx;
  } catch {
    return null;
  }
}

/**
 * Returns whether 8-bit micro-SFX are enabled. Muted by default (false).
 */
export function isSfxEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Persists the user's 8-bit micro-SFX preference in localStorage.
 */
export function setSfxEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

interface ToneStep {
  freq: number;
  delay: number;
  duration: number;
  gain?: number;
}

const SFX_PATTERNS: Record<SfxKind, readonly ToneStep[]> = {
  click: [
    { freq: 660, delay: 0, duration: 0.04, gain: 0.04 },
  ],
  gacha: [
    { freq: 392, delay: 0, duration: 0.045, gain: 0.045 },
    { freq: 523.25, delay: 0.05, duration: 0.045, gain: 0.045 },
    { freq: 659.25, delay: 0.1, duration: 0.055, gain: 0.045 },
  ],
  win: [
    { freq: 523.25, delay: 0, duration: 0.07, gain: 0.05 },
    { freq: 659.25, delay: 0.075, duration: 0.07, gain: 0.05 },
    { freq: 783.99, delay: 0.15, duration: 0.07, gain: 0.05 },
    { freq: 1046.5, delay: 0.225, duration: 0.16, gain: 0.055 },
  ],
  stamp: [
    { freq: 220, delay: 0, duration: 0.055, gain: 0.055 },
    { freq: 440, delay: 0.05, duration: 0.08, gain: 0.05 },
  ],
  heart: [
    { freq: 587.33, delay: 0, duration: 0.055, gain: 0.045 },
    { freq: 880, delay: 0.06, duration: 0.095, gain: 0.05 },
  ],
};

/**
 * Plays a crisp 8-bit square-wave micro-SFX if enabled. Safe in restricted browsers.
 */
export function playSfx(kind: SfxKind): void {
  if (!isSfxEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const steps = SFX_PATTERNS[kind];

    for (const step of steps) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(step.freq, now + step.delay);

      const peak = step.gain ?? 0.045;
      gain.gain.setValueAtTime(0.0001, now + step.delay);
      gain.gain.linearRampToValueAtTime(peak, now + step.delay + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + step.delay + step.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + step.delay);
      osc.stop(now + step.delay + step.duration + 0.01);
    }
  } catch {
    // Never throw in restricted audio environments.
  }
}
