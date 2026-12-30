// Web Audio API synthesized sound effects for responsive, zero-dependency classroom audio.

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Ignore autoplay errors until next gesture
    });
  }
  return audioCtx;
}

interface ToneOptions {
  frequency: number;
  startTime: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  endFrequency?: number;
}

function playTone(ctx: AudioContext, opts: ToneOptions): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.frequency, opts.startTime);
  if (opts.endFrequency !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.endFrequency),
      opts.startTime + opts.duration
    );
  }

  const peak = opts.volume ?? 0.16;
  gain.gain.setValueAtTime(0.0001, opts.startTime);
  gain.gain.linearRampToValueAtTime(peak, opts.startTime + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(opts.startTime);
  osc.stop(opts.startTime + opts.duration + 0.02);
}

export function playTick(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, {
    frequency: 880,
    endFrequency: 420,
    startTime: now,
    duration: 0.04,
    type: 'triangle',
    volume: 0.055,
  });
}

export function playButtonClick(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, {
    frequency: 620,
    endFrequency: 780,
    startTime: now,
    duration: 0.055,
    type: 'sine',
    volume: 0.07,
  });
}

/** Cheerful ascending marimba/bell chime when a student answers correctly! */
export function playCorrect(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((freq, i) => {
    const t = now + i * 0.08;
    // Fundamental bright bell tone
    playTone(ctx, {
      frequency: freq,
      startTime: t,
      duration: i === notes.length - 1 ? 0.55 : 0.24,
      type: 'triangle',
      volume: i === notes.length - 1 ? 0.22 : 0.16,
    });
    // Soft harmonic sparkle
    playTone(ctx, {
      frequency: freq * 2,
      startTime: t,
      duration: i === notes.length - 1 ? 0.35 : 0.15,
      type: 'sine',
      volume: 0.06,
    });
  });
}

/** Gentle encouraging two-note chime for incorrect answers. */
export function playWrong(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, {
    frequency: 329.63, // E4
    endFrequency: 293.66,
    startTime: now,
    duration: 0.16,
    type: 'triangle',
    volume: 0.14,
  });
  playTone(ctx, {
    frequency: 261.63, // C4
    endFrequency: 220,
    startTime: now + 0.15,
    duration: 0.28,
    type: 'triangle',
    volume: 0.12,
  });
}

export function playCountdownTick(enabled: boolean, urgent: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, {
    frequency: urgent ? 1040 : 720,
    endFrequency: urgent ? 680 : 480,
    startTime: now,
    duration: 0.045,
    type: 'sine',
    volume: urgent ? 0.11 : 0.06,
  });
}

export function playTimeout(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, {
    frequency: 440,
    startTime: now,
    duration: 0.18,
    type: 'triangle',
    volume: 0.14,
  });
  playTone(ctx, {
    frequency: 349.23,
    startTime: now + 0.17,
    duration: 0.34,
    type: 'triangle',
    volume: 0.13,
  });
}

/** Celebratory fanfare played at the end of a quiz round. */
export function playFanfare(enabled: boolean, highScore: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const sequence = highScore
    ? [
        { f: 523.25, t: 0, d: 0.15 },
        { f: 659.25, t: 0.11, d: 0.15 },
        { f: 783.99, t: 0.22, d: 0.16 },
        { f: 1046.5, t: 0.34, d: 0.5 },
        { f: 783.99, t: 0.48, d: 0.42 },
        { f: 1046.5, t: 0.58, d: 0.72 },
      ]
    : [
        { f: 523.25, t: 0, d: 0.16 },
        { f: 659.25, t: 0.13, d: 0.16 },
        { f: 783.99, t: 0.26, d: 0.48 },
      ];

  for (const n of sequence) {
    playTone(ctx, {
      frequency: n.f,
      startTime: now + n.t,
      duration: n.d,
      type: 'triangle',
      volume: 0.16,
    });
    playTone(ctx, {
      frequency: n.f * 2,
      startTime: now + n.t,
      duration: n.d * 0.65,
      type: 'sine',
      volume: 0.045,
    });
  }
}

export function speakThaiText(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'th-TH';
    utterance.rate = 0.9;
    utterance.pitch = 1.05;
    const voices = window.speechSynthesis.getVoices();
    const thaiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('th'));
    if (thaiVoice) {
      utterance.voice = thaiVoice;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
