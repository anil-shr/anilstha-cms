// Web Audio API Sound Synthesizer
// Ultra-lightweight, zero external audio asset dependencies.
// Supports subtle UI sounds + theme-matched Game Arcade SFX profiles.

const SOUND_STORAGE_KEY = 'as_portfolio_sound_enabled';

export type GameSfxProfile =
  | 'classic'
  | 'retro'
  | 'minimal'
  | 'minimalist'
  | 'modern'
  | 'cyberpunk'
  | 'futuristic'
  | 'neon';

export type GameSfxEvent =
  | 'jump'
  | 'score'
  | 'eat'
  | 'move'
  | 'die'
  | 'click'
  | 'placeX'
  | 'placeO'
  | 'win'
  | 'lose'
  | 'draw'
  | 'reset'
  | 'start'
  | 'ready'
  | 'falseStart'
  | 'drawPixel'
  | 'erase'
  | 'fill'
  | 'eyedrop'
  | 'undo'
  | 'hint'
  | 'levelClear'
  | 'themeSwitch';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    const stored = localStorage.getItem(SOUND_STORAGE_KEY);
    return stored === null ? true : stored === 'true';
  } catch {
    return false;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('sound-toggle-changed', { detail: { enabled } }));
  } catch {
    // Ignore localStorage errors
  }
}

function playToneSequence(
  ctx: AudioContext,
  notes: Array<{
    freq: number;
    endFreq?: number;
    startOffset: number;
    duration: number;
    type: OscillatorType;
    volume: number;
    detune?: number;
  }>
) {
  const now = ctx.currentTime;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = n.type;
    if (n.detune) osc.detune.setValueAtTime(n.detune, now + n.startOffset);
    osc.frequency.setValueAtTime(Math.max(40, n.freq), now + n.startOffset);
    if (n.endFreq && n.endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, n.endFreq),
        now + n.startOffset + n.duration
      );
    }
    gain.gain.setValueAtTime(0.0001, now + n.startOffset);
    gain.gain.linearRampToValueAtTime(n.volume, now + n.startOffset + Math.min(0.01, n.duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.startOffset + n.duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.startOffset);
    osc.stop(now + n.startOffset + n.duration + 0.01);
  }
}

function normalizeProfile(raw?: string): 'classic' | 'retro' | 'minimal' | 'cyber' | 'neon' | 'modern' {
  const p = (raw || 'modern').toLowerCase();
  if (p.includes('retro') || p.includes('8-bit') || p.includes('8bit')) return 'retro';
  if (p.includes('classic') || p.includes('nokia')) return 'classic';
  if (p.includes('minimal')) return 'minimal';
  if (p.includes('cyber') || p.includes('futuristic')) return 'cyber';
  if (p.includes('neon')) return 'neon';
  return 'modern';
}

/**
 * Play theme-matched sound effects for all arcade games & creative tools.
 * Honors both the global SFX toggle and any game-local mute override.
 */
export function playGameSfx(
  profile: GameSfxProfile | string,
  event: GameSfxEvent,
  localEnabled = true
): void {
  if (!localEnabled || !isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const vibe = normalizeProfile(profile);

    switch (event) {
      case 'jump': {
        if (vibe === 'retro') {
          playToneSequence(ctx, [
            { freq: 185, endFreq: 560, startOffset: 0, duration: 0.11, type: 'square', volume: 0.06 },
            { freq: 370, endFreq: 740, startOffset: 0.05, duration: 0.06, type: 'square', volume: 0.035 },
          ]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [
            { freq: 240, endFreq: 880, startOffset: 0, duration: 0.13, type: 'sawtooth', volume: 0.045 },
          ]);
        } else if (vibe === 'minimal') {
          playToneSequence(ctx, [
            { freq: 340, endFreq: 520, startOffset: 0, duration: 0.09, type: 'sine', volume: 0.06 },
          ]);
        } else {
          // classic Chrome Dino double-blip jump
          playToneSequence(ctx, [
            { freq: 280, endFreq: 520, startOffset: 0, duration: 0.08, type: 'square', volume: 0.045 },
          ]);
        }
        break;
      }

      case 'score': {
        if (vibe === 'retro') {
          playToneSequence(ctx, [
            { freq: 587, startOffset: 0, duration: 0.055, type: 'square', volume: 0.055 },
            { freq: 880, startOffset: 0.06, duration: 0.08, type: 'square', volume: 0.055 },
            { freq: 1174, startOffset: 0.12, duration: 0.11, type: 'square', volume: 0.05 },
          ]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [
            { freq: 440, endFreq: 880, startOffset: 0, duration: 0.08, type: 'sawtooth', volume: 0.04 },
            { freq: 660, endFreq: 1320, startOffset: 0.07, duration: 0.12, type: 'triangle', volume: 0.05 },
          ]);
        } else {
          playToneSequence(ctx, [
            { freq: 587, startOffset: 0, duration: 0.06, type: 'sine', volume: 0.06 },
            { freq: 880, startOffset: 0.06, duration: 0.11, type: 'sine', volume: 0.06 },
          ]);
        }
        break;
      }

      case 'eat': {
        if (vibe === 'classic') {
          // Crisp Nokia 3310 eat beep
          playToneSequence(ctx, [
            { freq: 820, startOffset: 0, duration: 0.04, type: 'square', volume: 0.05 },
            { freq: 1080, startOffset: 0.04, duration: 0.045, type: 'square', volume: 0.045 },
          ]);
        } else if (vibe === 'retro') {
          playToneSequence(ctx, [
            { freq: 523, startOffset: 0, duration: 0.045, type: 'square', volume: 0.055 },
            { freq: 659, startOffset: 0.04, duration: 0.045, type: 'square', volume: 0.055 },
            { freq: 1046, startOffset: 0.08, duration: 0.07, type: 'square', volume: 0.05 },
          ]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [
            { freq: 320, endFreq: 960, startOffset: 0, duration: 0.09, type: 'sawtooth', volume: 0.045 },
            { freq: 1280, startOffset: 0.06, duration: 0.06, type: 'triangle', volume: 0.04 },
          ]);
        } else {
          playToneSequence(ctx, [
            { freq: 540, endFreq: 760, startOffset: 0, duration: 0.075, type: 'sine', volume: 0.06 },
          ]);
        }
        break;
      }

      case 'move': {
        if (vibe === 'classic') {
          playToneSequence(ctx, [{ freq: 320, startOffset: 0, duration: 0.02, type: 'square', volume: 0.018 }]);
        } else if (vibe === 'retro') {
          playToneSequence(ctx, [{ freq: 260, endFreq: 310, startOffset: 0, duration: 0.025, type: 'square', volume: 0.02 }]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [{ freq: 480, endFreq: 380, startOffset: 0, duration: 0.025, type: 'sawtooth', volume: 0.015 }]);
        } else {
          playToneSequence(ctx, [{ freq: 440, startOffset: 0, duration: 0.022, type: 'sine', volume: 0.018 }]);
        }
        break;
      }

      case 'die':
      case 'lose': {
        if (vibe === 'retro') {
          // 8-bit descending crash
          playToneSequence(ctx, [
            { freq: 392, startOffset: 0, duration: 0.09, type: 'square', volume: 0.06 },
            { freq: 330, startOffset: 0.09, duration: 0.09, type: 'square', volume: 0.06 },
            { freq: 262, startOffset: 0.18, duration: 0.11, type: 'square', volume: 0.055 },
            { freq: 175, endFreq: 80, startOffset: 0.28, duration: 0.22, type: 'sawtooth', volume: 0.06 },
          ]);
        } else if (vibe === 'classic') {
          playToneSequence(ctx, [
            { freq: 260, startOffset: 0, duration: 0.08, type: 'square', volume: 0.055 },
            { freq: 180, endFreq: 95, startOffset: 0.09, duration: 0.18, type: 'square', volume: 0.055 },
          ]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [
            { freq: 420, endFreq: 65, startOffset: 0, duration: 0.34, type: 'sawtooth', volume: 0.06 },
            { freq: 210, endFreq: 50, startOffset: 0.05, duration: 0.28, type: 'square', volume: 0.035, detune: -15 },
          ]);
        } else {
          playToneSequence(ctx, [
            { freq: 280, endFreq: 110, startOffset: 0, duration: 0.24, type: 'triangle', volume: 0.06 },
          ]);
        }
        break;
      }

      case 'placeX':
      case 'placeO': {
        const isX = event === 'placeX';
        if (vibe === 'retro') {
          playToneSequence(ctx, [
            { freq: isX ? 440 : 330, endFreq: isX ? 660 : 495, startOffset: 0, duration: 0.075, type: 'square', volume: 0.055 },
          ]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [
            { freq: isX ? 520 : 360, endFreq: isX ? 920 : 620, startOffset: 0, duration: 0.09, type: 'sawtooth', volume: 0.04 },
          ]);
        } else if (vibe === 'neon') {
          playToneSequence(ctx, [
            { freq: isX ? 660 : 520, startOffset: 0, duration: 0.11, type: 'triangle', volume: 0.055 },
            { freq: isX ? 1320 : 1040, startOffset: 0.01, duration: 0.09, type: 'sine', volume: 0.03 },
          ]);
        } else if (vibe === 'classic') {
          playToneSequence(ctx, [
            { freq: isX ? 500 : 380, startOffset: 0, duration: 0.06, type: 'square', volume: 0.045 },
          ]);
        } else {
          playToneSequence(ctx, [
            { freq: isX ? 480 : 600, endFreq: isX ? 540 : 660, startOffset: 0, duration: 0.08, type: 'sine', volume: 0.06 },
          ]);
        }
        break;
      }

      case 'win':
      case 'levelClear': {
        if (vibe === 'retro') {
          playToneSequence(ctx, [
            { freq: 523.25, startOffset: 0, duration: 0.08, type: 'square', volume: 0.055 },
            { freq: 659.25, startOffset: 0.08, duration: 0.08, type: 'square', volume: 0.055 },
            { freq: 783.99, startOffset: 0.16, duration: 0.08, type: 'square', volume: 0.055 },
            { freq: 1046.5, startOffset: 0.24, duration: 0.22, type: 'square', volume: 0.06 },
          ]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [
            { freq: 392, startOffset: 0, duration: 0.09, type: 'sawtooth', volume: 0.045 },
            { freq: 493.88, startOffset: 0.08, duration: 0.09, type: 'sawtooth', volume: 0.045 },
            { freq: 783.99, endFreq: 1046.5, startOffset: 0.16, duration: 0.28, type: 'triangle', volume: 0.06 },
          ]);
        } else if (vibe === 'neon') {
          playToneSequence(ctx, [
            { freq: 659.25, startOffset: 0, duration: 0.11, type: 'triangle', volume: 0.055 },
            { freq: 880, startOffset: 0.09, duration: 0.11, type: 'triangle', volume: 0.055 },
            { freq: 1318.5, startOffset: 0.18, duration: 0.26, type: 'sine', volume: 0.06 },
          ]);
        } else {
          playToneSequence(ctx, [
            { freq: 523.25, startOffset: 0, duration: 0.09, type: 'triangle', volume: 0.06 },
            { freq: 659.25, startOffset: 0.09, duration: 0.09, type: 'triangle', volume: 0.06 },
            { freq: 783.99, startOffset: 0.18, duration: 0.22, type: 'triangle', volume: 0.06 },
          ]);
        }
        break;
      }

      case 'draw': {
        const type: OscillatorType = vibe === 'retro' || vibe === 'classic' ? 'square' : 'triangle';
        playToneSequence(ctx, [
          { freq: 330, startOffset: 0, duration: 0.11, type, volume: 0.045 },
          { freq: 294, startOffset: 0.11, duration: 0.15, type, volume: 0.045 },
        ]);
        break;
      }

      case 'ready': {
        playToneSequence(ctx, [
          { freq: 880, startOffset: 0, duration: 0.08, type: 'triangle', volume: 0.075 },
          { freq: 1318.5, startOffset: 0.05, duration: 0.12, type: 'sine', volume: 0.055 },
        ]);
        break;
      }

      case 'falseStart': {
        playToneSequence(ctx, [
          { freq: 190, endFreq: 130, startOffset: 0, duration: 0.16, type: 'sawtooth', volume: 0.065 },
          { freq: 150, endFreq: 110, startOffset: 0.1, duration: 0.18, type: 'square', volume: 0.04 },
        ]);
        break;
      }

      case 'start': {
        const type: OscillatorType = vibe === 'retro' || vibe === 'classic' ? 'square' : vibe === 'cyber' ? 'sawtooth' : 'triangle';
        playToneSequence(ctx, [
          { freq: 330, startOffset: 0, duration: 0.05, type, volume: 0.04 },
          { freq: 440, startOffset: 0.055, duration: 0.05, type, volume: 0.045 },
          { freq: 660, startOffset: 0.11, duration: 0.1, type, volume: 0.05 },
        ]);
        break;
      }

      case 'reset': {
        const type: OscillatorType = vibe === 'retro' || vibe === 'classic' ? 'square' : 'sine';
        playToneSequence(ctx, [
          { freq: 420, endFreq: 620, startOffset: 0, duration: 0.09, type, volume: 0.045 },
        ]);
        break;
      }

      case 'drawPixel': {
        const type: OscillatorType = vibe === 'retro' ? 'square' : 'sine';
        playToneSequence(ctx, [{ freq: 620 + Math.random() * 140, startOffset: 0, duration: 0.025, type, volume: 0.022 }]);
        break;
      }

      case 'erase': {
        playToneSequence(ctx, [{ freq: 320, endFreq: 210, startOffset: 0, duration: 0.035, type: 'triangle', volume: 0.025 }]);
        break;
      }

      case 'fill': {
        playToneSequence(ctx, [
          { freq: 340, endFreq: 780, startOffset: 0, duration: 0.09, type: 'square', volume: 0.03 },
          { freq: 520, endFreq: 980, startOffset: 0.04, duration: 0.09, type: 'triangle', volume: 0.03 },
        ]);
        break;
      }

      case 'eyedrop': {
        playToneSequence(ctx, [{ freq: 920, endFreq: 1180, startOffset: 0, duration: 0.05, type: 'sine', volume: 0.035 }]);
        break;
      }

      case 'undo': {
        playToneSequence(ctx, [{ freq: 480, endFreq: 310, startOffset: 0, duration: 0.06, type: 'triangle', volume: 0.03 }]);
        break;
      }

      case 'hint': {
        playToneSequence(ctx, [
          { freq: 660, startOffset: 0, duration: 0.06, type: 'sine', volume: 0.045 },
          { freq: 990, startOffset: 0.06, duration: 0.1, type: 'sine', volume: 0.04 },
        ]);
        break;
      }

      case 'themeSwitch': {
        if (vibe === 'retro') {
          playToneSequence(ctx, [
            { freq: 392, startOffset: 0, duration: 0.04, type: 'square', volume: 0.045 },
            { freq: 587, startOffset: 0.045, duration: 0.05, type: 'square', volume: 0.045 },
            { freq: 784, startOffset: 0.09, duration: 0.07, type: 'square', volume: 0.045 },
          ]);
        } else if (vibe === 'classic') {
          playToneSequence(ctx, [
            { freq: 700, startOffset: 0, duration: 0.04, type: 'square', volume: 0.04 },
            { freq: 950, startOffset: 0.045, duration: 0.05, type: 'square', volume: 0.035 },
          ]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [
            { freq: 220, endFreq: 880, startOffset: 0, duration: 0.12, type: 'sawtooth', volume: 0.04 },
          ]);
        } else if (vibe === 'neon') {
          playToneSequence(ctx, [
            { freq: 740, startOffset: 0, duration: 0.06, type: 'triangle', volume: 0.04 },
            { freq: 1110, startOffset: 0.04, duration: 0.08, type: 'sine', volume: 0.035 },
          ]);
        } else {
          playToneSequence(ctx, [
            { freq: 480, endFreq: 680, startOffset: 0, duration: 0.07, type: 'sine', volume: 0.04 },
          ]);
        }
        break;
      }

      case 'click':
      default: {
        if (vibe === 'retro' || vibe === 'classic') {
          playToneSequence(ctx, [{ freq: 620, startOffset: 0, duration: 0.03, type: 'square', volume: 0.03 }]);
        } else if (vibe === 'cyber') {
          playToneSequence(ctx, [{ freq: 880, endFreq: 440, startOffset: 0, duration: 0.04, type: 'sawtooth', volume: 0.025 }]);
        } else {
          playToneSequence(ctx, [{ freq: 720, endFreq: 420, startOffset: 0, duration: 0.032, type: 'sine', volume: 0.028 }]);
        }
      }
    }
  } catch {
    // Non-blocking
  }
}

export function playClick(): void {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playToneSequence(ctx, [{ freq: 760, endFreq: 380, startOffset: 0, duration: 0.035, type: 'sine', volume: 0.03 }]);
  } catch {
    // Non-blocking
  }
}

export function playNav(): void {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playToneSequence(ctx, [{ freq: 520, endFreq: 640, startOffset: 0, duration: 0.045, type: 'sine', volume: 0.02 }]);
  } catch {
    // Non-blocking
  }
}

export function playToggle(): void {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playToneSequence(ctx, [{ freq: 440, endFreq: 660, startOffset: 0, duration: 0.055, type: 'sine', volume: 0.025 }]);
  } catch {
    // Non-blocking
  }
}

export function playModal(): void {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playToneSequence(ctx, [{ freq: 340, endFreq: 510, startOffset: 0, duration: 0.07, type: 'triangle', volume: 0.022 }]);
  } catch {
    // Non-blocking
  }
}

export function playSuccess(): void {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playToneSequence(ctx, [
      { freq: 523.25, startOffset: 0, duration: 0.08, type: 'triangle', volume: 0.04 },
      { freq: 659.25, startOffset: 0.07, duration: 0.08, type: 'triangle', volume: 0.04 },
      { freq: 783.99, startOffset: 0.14, duration: 0.18, type: 'triangle', volume: 0.04 },
    ]);
  } catch {
    // Non-blocking
  }
}
