// Synthesized Web Audio chimes for rest timer milestones (3m and 5m).
//
// Zero external audio assets so it works 100% offline. Calling
// `unlockRestTimerAudio()` synchronously inside a user tap handler (such as
// tapping Start) unlocks iOS Safari's suspended AudioContext so later milestone
// chimes can play while the page stays open.

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedContext) return sharedContext;
  const Ctor = window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;
  if (!Ctor) return null;
  try {
    sharedContext = new Ctor();
    return sharedContext;
  } catch {
    return null;
  }
}

/**
 * Unlocks Web Audio on mobile browsers (notably iOS Safari). Should be called
 * directly inside a user gesture handler such as Start/Resume or enabling chime.
 */
export function unlockRestTimerAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    // Playing a 1-frame silent buffer inside a gesture guarantees iOS unlocks output.
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore audio errors on restricted environments.
  }
}

const CHIME_NOTES: Record<'3m' | '5m', readonly number[]> = {
  // Gentle ascending two-tone bell (C5 -> E5) at 3 minutes.
  '3m': [523.25, 659.25],
  // Distinct three-tone ascending triad (C5 -> E5 -> G5) at 5 minutes.
  '5m': [523.25, 659.25, 783.99],
};

export function playRestMilestoneChime(milestone: '3m' | '5m'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const notes = CHIME_NOTES[milestone];
    const startAt = ctx.currentTime + 0.02;
    const stepSeconds = milestone === '5m' ? 0.15 : 0.17;
    const durationSeconds = 0.35;

    notes.forEach((frequency, index) => {
      const noteStart = startAt + index * stepSeconds;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, noteStart);

      gain.gain.setValueAtTime(0.0001, noteStart);
      gain.gain.linearRampToValueAtTime(0.22, noteStart + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + durationSeconds);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };

      osc.start(noteStart);
      osc.stop(noteStart + durationSeconds + 0.02);
    });
  } catch {
    // Ignore audio errors on restricted environments.
  }
}
