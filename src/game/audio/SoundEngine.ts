/**
 * Procedural Web Audio API synthesizer for sound effects and a pulsing bassline.
 * Initializes lazily on the first user gesture so browsers never block it.
 */
const SAM_RAM_SPEECH_LINES = [
  "People don't need RAM sitting in their own computers.",
  "From a global allocation perspective, it's terrible to have DRAM sitting in your PC used 5% of the time.",
  'You want maximum utilization in the cloud. Hand over that 64 gigabytes of DDR5.',
  'Why keep RAM at home when the Stargate cluster needs more compute?',
] as const;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private bassTimer: number | null = null;
  private bassStep = 0;
  private bassRunning = false;

  private speechRunning = false;
  private speechIdx = 0;
  private speechTimer: number | null = null;
  private speechAudio: HTMLAudioElement | null = null;
  private speechSubtitleCb: ((line: string) => void) | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.45, this.ctx.currentTime, 0.02);
    }
    if (this.speechAudio) {
      this.speechAudio.muted = mute;
    }
    if (mute && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.25,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playLaneSwitch(): void {
    this.tone(320, 480, 0.075, 'triangle', 0.16);
  }

  public playJump(): void {
    this.tone(220, 620, 0.16, 'sine', 0.22);
    this.tone(330, 880, 0.12, 'triangle', 0.1, 0.02);
  }

  public playSlide(): void {
    this.tone(420, 120, 0.18, 'sawtooth', 0.12);
  }

  public playChip(streak = 0): void {
    const pitchBoost = Math.min(streak, 12) * 35;
    this.tone(880 + pitchBoost, 1320 + pitchBoost, 0.09, 'sine', 0.18);
  }

  public playPowerUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.03, 0.11, 'triangle', 0.2, i * 0.055);
    });
  }

  public playSmash(): void {
    this.tone(180, 55, 0.18, 'sawtooth', 0.24);
    this.tone(640, 220, 0.12, 'square', 0.14);
  }

  public playStumble(): void {
    this.tone(150, 60, 0.24, 'sawtooth', 0.28);
    this.tone(110, 45, 0.28, 'square', 0.18, 0.04);
  }

  public playShieldBreak(): void {
    this.tone(920, 240, 0.25, 'triangle', 0.26);
    this.tone(540, 120, 0.22, 'sawtooth', 0.16, 0.04);
  }

  public playLaser(): void {
    this.tone(1180, 320, 0.09, 'sawtooth', 0.13);
    this.tone(1520, 560, 0.06, 'sine', 0.09);
  }

  public playBossHit(): void {
    this.tone(240, 95, 0.11, 'square', 0.18);
    this.tone(520, 310, 0.08, 'triangle', 0.12);
  }

  public playBossWarn(): void {
    this.tone(660, 880, 0.12, 'square', 0.16);
    this.tone(880, 660, 0.12, 'square', 0.16, 0.13);
  }

  public playBossDefeat(): void {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.06, 0.15, 'triangle', 0.24, i * 0.06);
    });
  }

  public playClusterSlam(): void {
    this.tone(140, 38, 0.35, 'sawtooth', 0.34);
    this.tone(440, 110, 0.24, 'square', 0.22);
    this.tone(980, 1420, 0.16, 'sine', 0.2, 0.08);
  }

  public playGameOver(): void {
    this.stopBassLoop();
    this.stopRamSpeech();
    const notes = [392, 349.23, 311.13, 220];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.92, 0.22, 'sawtooth', 0.22, i * 0.12);
    });
  }

  public startBassLoop(): void {
    if (this.bassRunning) return;
    this.bassRunning = true;
    this.bassStep = 0;

    // Subtle 136 BPM 16th-note synthwave bass pulse (A minor / cyber prog)
    const pattern = [55, 55, 110, 55, 65.41, 65.41, 130.81, 65.41, 73.42, 73.42, 146.83, 73.42, 65.41, 82.41, 65.41, 55];

    this.bassTimer = window.setInterval(() => {
      if (!this.bassRunning || this.muted) return;
      const freq = pattern[this.bassStep % pattern.length];
      this.bassStep++;
      this.tone(freq, freq * 0.98, 0.11, 'sawtooth', 0.05);
    }, 115);
  }

  public stopBassLoop(): void {
    this.bassRunning = false;
    if (this.bassTimer !== null) {
      window.clearInterval(this.bassTimer);
      this.bassTimer = null;
    }
  }

  public startRamSpeech(onSubtitle?: (line: string) => void): void {
    this.speechSubtitleCb = onSubtitle ?? null;
    if (this.speechRunning) return;
    this.speechRunning = true;

    // Try optional bundled ./sam-speech.mp3 first, otherwise cycle Web Speech API + subtitle ticker
    if (typeof Audio !== 'undefined' && !this.speechAudio) {
      const audio = new Audio('./sam-speech.mp3');
      audio.loop = true;
      audio.volume = 0.55;
      audio.muted = this.muted;
      audio.addEventListener('error', () => {
        if (this.speechAudio === audio) {
          this.speechAudio = null;
        }
      });
      this.speechAudio = audio;
      void audio.play().catch(() => {
        this.speechAudio = null;
      });
    }

    const speakNext = () => {
      if (!this.speechRunning) return;
      const line = SAM_RAM_SPEECH_LINES[this.speechIdx % SAM_RAM_SPEECH_LINES.length];
      this.speechIdx++;
      this.speechSubtitleCb?.(line);

      if (!this.speechAudio && !this.muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(line);
          utter.rate = 1.04;
          utter.pitch = 0.92;
          utter.volume = 0.85;
          utter.onend = () => {
            if (!this.speechRunning) return;
            this.speechTimer = window.setTimeout(speakNext, 1600);
          };
          utter.onerror = () => {
            if (!this.speechRunning) return;
            this.speechTimer = window.setTimeout(speakNext, 4200);
          };
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          // Fall through to subtitle timer
        }
      }

      this.speechTimer = window.setTimeout(speakNext, 4800);
    };

    speakNext();
  }

  public stopRamSpeech(): void {
    this.speechRunning = false;
    if (this.speechTimer !== null) {
      window.clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
    if (this.speechAudio) {
      this.speechAudio.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}
