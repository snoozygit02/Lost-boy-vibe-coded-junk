// Audio manager for Lost Boy Android port.
// Uses the real uploaded Lost Boy theme MP3 for background music,
// plus minimal Web Audio API UI/crash sounds.

const THEME_AUDIO_URL = '/assets/aistudio/Lostboy.exe_FULL_THEME_e3b02eeb.mp3';

let sharedCtx: AudioContext | null = null;
let soundEnabled = true;
let themeAudio: HTMLAudioElement | null = null;
let musicActive = false;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  if (enabled) {
    ensureContext();
  }
  if (themeAudio) {
    themeAudio.muted = !enabled;
  }
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function ensureThemeAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!themeAudio) {
    const audio = new Audio(THEME_AUDIO_URL) as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.85;
    audio.muted = !soundEnabled;
    if ('preservesPitch' in audio) audio.preservesPitch = false;
    if ('mozPreservesPitch' in audio) audio.mozPreservesPitch = false;
    if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = false;
    themeAudio = audio;
  }
  return themeAudio;
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType = 'square',
  gainPeak = 0.08,
  delaySec = 0,
): void {
  if (!soundEnabled) return;
  const ctx = ensureContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playClick(): void {
  playTone(620, 400, 0.022, 'square', 0.025, 0);
}

export function setLostBoyMusicBrightness(brightness: number): void {
  if (!themeAudio || !musicActive) return;
  const b = Math.max(0, Math.min(1, brightness));
  // Keep music softly audible through most of the fade, then drop cleanly into blackout
  const targetVol = b < 0.12 ? (b / 0.12) * 0.24 : 0.24 + ((b - 0.12) / 0.88) * 0.61;
  // Subtle, hard-to-notice slowdown from 1.00x down to 0.86x over 10 minutes
  const targetRate = 0.86 + 0.14 * b;
  try {
    themeAudio.volume = Math.max(0, Math.min(1, targetVol));
    themeAudio.playbackRate = Math.max(0.5, Math.min(1, targetRate));
  } catch {
    // Ignore on platforms where volume or playbackRate is read-only
  }
}

export function preloadLostBoyMusic(): Promise<void> {
  const audio = ensureThemeAudio();
  if (!audio) return Promise.resolve();
  if (audio.readyState >= 3) return Promise.resolve();

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      audio.removeEventListener('canplaythrough', finish);
      audio.removeEventListener('canplay', finish);
      audio.removeEventListener('loadeddata', finish);
      audio.removeEventListener('error', finish);
      window.clearTimeout(timeoutId);
      resolve();
    };
    const timeoutId = window.setTimeout(finish, 4000);
    audio.addEventListener('canplaythrough', finish);
    audio.addEventListener('canplay', finish);
    audio.addEventListener('loadeddata', finish);
    audio.addEventListener('error', finish);
    try {
      audio.load();
    } catch {
      finish();
    }
  });
}

export function unlockLostBoyMusic(): void {
  const audio = ensureThemeAudio();
  if (!audio) return;
  try {
    const prevVol = audio.volume;
    audio.volume = 0;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (!musicActive) {
          audio.pause();
          audio.currentTime = 0;
        }
        audio.volume = prevVol;
      }).catch(() => {
        audio.volume = prevVol;
      });
    } else {
      if (!musicActive) {
        audio.pause();
        audio.currentTime = 0;
      }
      audio.volume = prevVol;
    }
  } catch {
    // Ignore
  }
}

export function startLostBoyMidi(getBrightness?: () => number): void {
  const audio = ensureThemeAudio();
  if (!audio) return;
  musicActive = true;
  if (getBrightness) {
    setLostBoyMusicBrightness(getBrightness());
  } else {
    setLostBoyMusicBrightness(1);
  }
  audio.play().catch(() => {
    // Browser blocked autoplay; will remain ready for next user interaction
  });
}

export function stopLostBoyMidi(): void {
  musicActive = false;
  if (themeAudio) {
    try {
      themeAudio.pause();
      themeAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }
}

export function playCrashCut(): void {
  stopLostBoyMidi();
  const ctx = ensureContext();
  if (!ctx) return;
  playTone(130, 52, 0.16, 'sawtooth', 0.05, 0);
}
