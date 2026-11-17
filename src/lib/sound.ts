// Centralized Web Audio API sound system respecting app sound mode ("bmf4_sound_enabled")

const SOUND_STORAGE_KEY = 'bmf4_sound_enabled';

let sharedCtx: AudioContext | null = null;
let cachedEnabled: boolean | null = null;

function readStoredSoundEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (saved === null) return true;
    const parsed = JSON.parse(saved);
    return typeof parsed === 'boolean' ? parsed : true;
  } catch {
    return true;
  }
}

export function isSoundEnabled(): boolean {
  if (cachedEnabled === null) {
    cachedEnabled = readStoredSoundEnabled();
  }
  return cachedEnabled;
}

export function setSoundEnabledFlag(enabled: boolean): void {
  cachedEnabled = enabled;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(enabled));
    }
  } catch {
    // ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new Ctx();
    }
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

interface ToneStep {
  freq: number;
  endFreq?: number;
  delay: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
}

function playTones(steps: ToneStep[], force = false): void {
  if (!force && !isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const baseTime = ctx.currentTime;
    for (const step of steps) {
      const start = baseTime + step.delay;
      const stop = start + step.duration;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = step.type || 'sine';
      osc.frequency.setValueAtTime(step.freq, start);
      if (step.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(step.endFreq, stop);
      }

      const vol = step.volume ?? 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(vol, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, stop);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(stop + 0.01);
    }
  } catch {
    // Ignore audio errors if blocked prior to user gesture
  }
}

/** Som de abertura de chamada / aula iniciada */
export function playOpenCallSound(): void {
  playTones([
    { freq: 523.25, delay: 0, duration: 0.14, type: 'sine', volume: 0.14 },     // C5
    { freq: 659.25, delay: 0.1, duration: 0.14, type: 'sine', volume: 0.14 },   // E5
    { freq: 783.99, delay: 0.2, duration: 0.26, type: 'sine', volume: 0.16 },   // G5
  ]);
}

/** Som de fechamento / encerramento de chamada */
export function playCloseCallSound(): void {
  playTones([
    { freq: 783.99, delay: 0, duration: 0.16, type: 'sine', volume: 0.14 },     // G5
    { freq: 523.25, delay: 0.14, duration: 0.28, type: 'sine', volume: 0.15 },  // C5
  ]);
}

/** Som de confirmação, presença ou inserção concluída */
export function playPositiveSound(force = false): void {
  playTones(
    [
      { freq: 523.25, delay: 0, duration: 0.14, type: 'sine', volume: 0.13 },    // C5
      { freq: 783.99, delay: 0.09, duration: 0.22, type: 'sine', volume: 0.14 }, // G5
    ],
    force
  );
}

/** Som de exclusão ou remoção concluída */
export function playDeleteSound(): void {
  playTones([
    { freq: 392.0, delay: 0, duration: 0.12, type: 'triangle', volume: 0.13 },   // G4
    { freq: 293.66, delay: 0.1, duration: 0.2, type: 'triangle', volume: 0.13 }, // D4
  ]);
}

/** Som de negação para erros, bloqueios ou dados fora dos padrões */
export function playDenialSound(): void {
  playTones([
    { freq: 210, delay: 0, duration: 0.13, type: 'sawtooth', volume: 0.11 },
    { freq: 155, delay: 0.14, duration: 0.22, type: 'sawtooth', volume: 0.12 },
  ]);
}

/** Alias mantido para compatibilidade */
export function playAttentionSound(): void {
  playDenialSound();
}
