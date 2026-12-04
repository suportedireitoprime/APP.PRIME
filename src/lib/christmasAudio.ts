/**
 * Ambiente sonoro natalino minimalista (caixa de música suave via Web Audio API).
 * Toca apenas enquanto a tela estiver montada e encerra completamente ao sair.
 */

// Frequências (Hz) da melodia "Jingle Bells" (oclusão suave em oitava aguda de caixa de música)
const NOTE_FREQ: Record<string, number> = {
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  C5: 523.25,
  D5: 587.33,
};

// [nota, duração em batidas]
const MELODY: Array<[string | null, number]> = [
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1],
  ['D5', 2], ['G5', 2],
];

const BEAT_MS = 340;

export function createChristmasAmbience() {
  if (typeof window === 'undefined') {
    return { stop: () => {}, setMuted: (_m: boolean) => {} };
  }

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return { stop: () => {}, setMuted: (_m: boolean) => {} };
  }

  let ctx: AudioContext | null = null;
  let timer: number | null = null;
  let stopped = false;
  let muted = false;
  let step = 0;

  const playNote = (freq: number, durationSec: number) => {
    if (!ctx || ctx.state !== 'running' || muted || stopped) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.15, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(durationSec * 1.15, 1.4));

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + Math.min(durationSec * 1.2, 1.5));
    overtone.stop(now + Math.min(durationSec * 1.2, 1.5));
  };

  const scheduleNext = () => {
    if (stopped) return;
    const [note, beats] = MELODY[step % MELODY.length];
    step += 1;
    const ms = beats * BEAT_MS;
    if (note && NOTE_FREQ[note]) {
      playNote(NOTE_FREQ[note], ms / 1000);
    }
    timer = window.setTimeout(scheduleNext, ms);
  };

  const unlockAndStart = async () => {
    if (stopped) return;
    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state === 'running' && timer === null) {
        scheduleNext();
      }
    } catch {
      // Autoplay bloqueado antes do primeiro gesto — o listener abaixo destrava.
    }
  };

  const onFirstGesture = () => {
    void unlockAndStart();
  };

  void unlockAndStart();
  window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
  window.addEventListener('keydown', onFirstGesture, { once: true, passive: true });

  return {
    setMuted: (m: boolean) => {
      muted = m;
      if (!m) void unlockAndStart();
    },
    stop: () => {
      stopped = true;
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
