import type { AlarmKind } from '../types';

// Alarm tones are synthesized with WebAudio, so no audio files are needed and
// nothing is fetched externally.
let ctx: AudioContext | null = null;

function audio(): AudioContext {
  ctx ??= new AudioContext();
  return ctx;
}

export function playAlarm(kind: AlarmKind): void {
  try {
    const ac = audio();
    if (ac.state === 'suspended') void ac.resume();
    const t0 = ac.currentTime;
    const beep = (freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.2) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.exponentialRampToValueAtTime(gain, t0 + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      osc.connect(g).connect(ac.destination);
      osc.start(t0 + start);
      osc.stop(t0 + start + dur + 0.05);
    };
    if (kind === 'ping') beep(880, 0, 0.25);
    else if (kind === 'chime') {
      beep(660, 0, 0.2);
      beep(990, 0.22, 0.3);
    } else beep(220, 0, 0.5, 'square', 0.12);
  } catch {
    // Audio unavailable (e.g. autoplay policy) — the session is still credited.
  }
}
