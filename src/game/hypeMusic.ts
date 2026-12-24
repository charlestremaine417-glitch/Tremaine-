// Procedural Web Audio API hype music synthesizer + custom MP3/WAV loader.
// Zero external audio dependencies — works offline, on mobile, and inside iframes.

export type HypeTrackId = 'shibuya' | 'special-grade' | 'domain-symphony';

export interface HypeTrackMeta {
  id: HypeTrackId;
  name: string;
  bpm: number;
  tag: string;
  color: string;
  accent: string;
  scaleHz: number[];
  bassPattern: number[];
  leadPattern: number[];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
}

export const HYPE_TRACKS: HypeTrackMeta[] = [
  {
    id: 'shibuya',
    name: 'Shibuya Overdrive',
    bpm: 138,
    tag: 'Phonk · Dark Trap',
    color: '#38bdf8',
    accent: '#ef4444',
    // D minor pentatonic / dark phrygian flavor
    scaleHz: [146.83, 155.56, 174.61, 196.0, 220.0, 233.08, 293.66, 311.13, 349.23, 392.0, 440.0, 587.33],
    bassPattern: [0, -1, 0, -1, 0, -1, 1, -1, 3, -1, 3, -1, 2, -1, 1, -1],
    leadPattern: [6, -1, 8, 9, 10, -1, 9, 8, 7, -1, 6, 8, 11, -1, 10, 6],
    kickSteps: [0, 3, 6, 8, 11, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 7, 8, 10, 12, 13, 14, 15],
  },
  {
    id: 'special-grade',
    name: 'Special Grade Rush',
    bpm: 156,
    tag: 'High-BPM Anime Synth',
    color: '#facc15',
    accent: '#f97316',
    // E minor heroic scale
    scaleHz: [164.81, 185.0, 196.0, 220.0, 246.94, 261.63, 329.63, 392.0, 440.0, 493.88, 523.25, 659.25],
    bassPattern: [0, 0, -1, 0, 2, 2, -1, 2, 3, 3, -1, 3, 4, -1, 1, -1],
    leadPattern: [6, 8, 9, 11, 9, 8, 7, 6, 8, 9, 10, 9, 11, 10, 9, 7],
    kickSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    snareSteps: [4, 12, 15],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  },
  {
    id: 'domain-symphony',
    name: 'Domain Symphony',
    bpm: 124,
    tag: 'Heavy 808 · Epic Choir',
    color: '#a855f7',
    accent: '#ec4899',
    // C harmonic minor dramatic
    scaleHz: [130.81, 146.83, 155.56, 174.61, 196.0, 207.65, 246.94, 261.63, 311.13, 392.0, 415.3, 493.88],
    bassPattern: [0, -1, -1, 0, 0, -1, 5, -1, 3, -1, -1, 4, 4, -1, 6, -1],
    leadPattern: [7, -1, 8, -1, 9, -1, 10, 9, 8, -1, 7, -1, 11, -1, 9, 7],
    kickSteps: [0, 4, 7, 8, 10, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15],
  },
];

export type BeatListener = (step: number, isKick: boolean, isDrop: boolean, intensity: number) => void;

class HypeMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private activeTrack: HypeTrackMeta = HYPE_TRACKS[0];
  private isPlaying = false;
  private muted = false;
  private volume = 0.28;
  private beatListener: BeatListener | null = null;

  // Custom uploaded audio state
  private customAudioEl: HTMLAudioElement | null = null;
  private customObjectUrl: string | null = null;
  private customName = '';
  private customSourceNode: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    if (this.customAudioEl) {
      this.customAudioEl.muted = muted;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
    if (this.customAudioEl) {
      this.customAudioEl.volume = Math.min(1, this.volume * 2.2);
    }
  }

  public hasCustomAudio(): boolean {
    return Boolean(this.customObjectUrl && this.customName);
  }

  public getCustomAudioName(): string {
    return this.customName;
  }

  public loadCustomFile(file: File): string {
    this.stop();
    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
    }
    this.customObjectUrl = URL.createObjectURL(file);
    this.customName = file.name.replace(/\.[^.]+$/, '').slice(0, 32);

    const ctx = this.ensureContext();
    if (!this.customAudioEl) {
      this.customAudioEl = new Audio();
      this.customAudioEl.crossOrigin = 'anonymous';
      this.customAudioEl.loop = true;
    }
    this.customAudioEl.src = this.customObjectUrl;
    this.customAudioEl.muted = this.muted;
    this.customAudioEl.volume = Math.min(1, this.volume * 2.2);

    if (ctx && !this.customSourceNode) {
      this.customSourceNode = ctx.createMediaElementSource(this.customAudioEl);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.customSourceNode.connect(this.analyser);
      this.analyser.connect(ctx.destination);
    }
    return this.customName;
  }

  public clearCustomAudio() {
    this.stop();
    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
      this.customObjectUrl = null;
    }
    this.customName = '';
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl.removeAttribute('src');
    }
  }

  /** Returns normalized bass energy (0..1) from custom track or active synth pulse */
  public getLiveEnergy(): number {
    if (this.customAudioEl && !this.customAudioEl.paused && this.analyser && this.freqBins) {
      this.analyser.getByteFrequencyData(this.freqBins);
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += this.freqBins[i] ?? 0;
      return Math.min(1, sum / (8 * 255));
    }
    return this.isPlaying ? (this.step % 4 === 0 ? 0.92 : this.step % 2 === 0 ? 0.55 : 0.3) : 0;
  }

  public startSynth(trackId: HypeTrackId, onBeat?: BeatListener) {
    this.stop();
    const ctx = this.ensureContext();
    this.activeTrack = HYPE_TRACKS.find((t) => t.id === trackId) ?? HYPE_TRACKS[0];
    this.beatListener = onBeat ?? null;
    this.step = 0;
    this.isPlaying = true;
    if (!ctx || !this.masterGain) return;

    const stepMs = (60 / this.activeTrack.bpm / 4) * 1000;
    this.playStep(ctx, this.masterGain);
    this.timerId = window.setInterval(() => {
      if (!this.isPlaying) return;
      const c = this.ensureContext();
      if (c && this.masterGain) this.playStep(c, this.masterGain);
    }, stepMs);
  }

  public startCustom(onBeat?: BeatListener): boolean {
    if (!this.customAudioEl || !this.customObjectUrl) return false;
    this.stop();
    this.ensureContext();
    this.beatListener = onBeat ?? null;
    this.isPlaying = true;
    this.customAudioEl.currentTime = 0;
    this.customAudioEl.muted = this.muted;
    void this.customAudioEl.play().catch(() => {});

    let prevEnergy = 0;
    let fakeStep = 0;
    this.timerId = window.setInterval(() => {
      if (!this.isPlaying) return;
      const e = this.getLiveEnergy();
      const isKick = e > 0.62 && e - prevEnergy > 0.14;
      prevEnergy = e * 0.7 + prevEnergy * 0.3;
      this.beatListener?.(fakeStep++ % 16, isKick, e > 0.84, e);
    }, 85);
    return true;
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.customAudioEl && !this.customAudioEl.paused) {
      this.customAudioEl.pause();
    }
    this.beatListener = null;
  }

  private playStep(ctx: AudioContext, dest: GainNode) {
    const tr = this.activeTrack;
    const s = this.step % 16;
    const bar = Math.floor(this.step / 16) % 4;
    const now = ctx.currentTime;
    const isKick = tr.kickSteps.includes(s);
    const isSnare = tr.snareSteps.includes(s);
    const isHat = tr.hatSteps.includes(s);
    const isDrop = bar === 2 && s === 0;

    // Punchy 808 Kick
    if (isKick) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      g.gain.setValueAtTime(0.95, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.23);
    }

    // Crisp Snare / Clap
    if (isSnare) {
      const len = Math.floor(ctx.sampleRate * 0.13);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(now);
    }

    // Crisp Hi-Hat
    if (isHat) {
      const len = Math.floor(ctx.sampleRate * 0.038);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(s % 2 === 0 ? 0.16 : 0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      src.connect(hp);
      hp.connect(g);
      g.connect(dest);
      src.start(now);
    }

    // Driving Sub-Bass / 808 Line
    const bIdx = tr.bassPattern[s];
    if (bIdx >= 0 && tr.scaleHz[bIdx]) {
      const shift = bar === 3 ? 1.122 : bar === 1 ? 0.89 : 1;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(tr.scaleHz[bIdx] * 0.5 * shift, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isDrop ? 760 : 420, now);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    // Anime Synth Lead Melody (kicks in heavily on bars 1-3)
    const lIdx = tr.leadPattern[s];
    if (lIdx >= 0 && tr.scaleHz[lIdx] && (bar >= 1 || s % 4 === 0)) {
      const shift = bar === 3 ? 1.122 : bar === 1 ? 0.89 : 1;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = tr.id === 'domain-symphony' ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(tr.scaleHz[lIdx] * shift, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(bar === 2 ? 2600 : 1800, now);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    this.beatListener?.(s, isKick, isDrop, isKick ? 0.95 : isSnare ? 0.72 : 0.38);
    this.step += 1;
  }
}

export const hypeMusic = new HypeMusicEngine();
