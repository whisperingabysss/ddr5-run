/**
 * Procedural Web Audio API synthesizer for sound effects and a pulsing bassline.
 * Initializes lazily on the first user gesture so browsers never block it.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private bassTimer: number | null = null;
  private bassStep = 0;
  private bassRunning = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.45, this.ctx.currentTime, 0.02);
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

  public playGameOver(): void {
    this.stopBassLoop();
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
      this.tone(freq, freq * 0.98, 0.11, 'sawtooth', 0.065);
    }, 115);
  }

  public stopBassLoop(): void {
    this.bassRunning = false;
    if (this.bassTimer !== null) {
      window.clearInterval(this.bassTimer);
      this.bassTimer = null;
    }
  }
}
