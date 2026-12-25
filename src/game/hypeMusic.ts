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

export interface BeatSnapshot {
  step: number;
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  isKick: boolean;
  isDrop: boolean;
  bpm: number;
  bins: number[];
  trackName: string;
  isCustom: boolean;
  isPlaying: boolean;
}

export type BeatListener = (step: number, isKick: boolean, isDrop: boolean, intensity: number) => void;
export type BeatSnapshotListener = (snap: BeatSnapshot) => void;

class HypeMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private activeTrack: HypeTrackMeta = HYPE_TRACKS[0];
  private isPlaying = false;
  private isCustomPlaying = false;
  private muted = false;
  private volume = 0.55;
  private beatListener: BeatListener | null = null;
  private snapshotListeners = new Set<BeatSnapshotListener>();
  private unlockBound = false;
  private bassHistory: number[] = [];
  private lastKickAt = 0;
  private kickIntervals: number[] = [];
  private liveBpm = 138;
  private lastSnapshot: BeatSnapshot = {
    step: 0,
    bass: 0,
    mid: 0,
    treble: 0,
    energy: 0,
    isKick: false,
    isDrop: false,
    bpm: 138,
    bins: Array(16).fill(0),
    trackName: HYPE_TRACKS[0].name,
    isCustom: false,
    isPlaying: false,
  };

  // Custom uploaded audio state
  private customAudioEl: HTMLAudioElement | null = null;
  private customObjectUrl: string | null = null;
  private customName = '';
  private customSourceNode: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  constructor() {
    this.installAutoUnlock();
  }

  private installAutoUnlock() {
    if (typeof window === 'undefined' || this.unlockBound) return;
    this.unlockBound = true;
    const onGesture = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true, capture: true });
    window.addEventListener('touchstart', onGesture, { passive: true, capture: true });
    window.addEventListener('keydown', onGesture, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.isPlaying) this.unlock();
    });
  }

  /** Synchronously unlocks Web Audio on iOS/iPadOS Safari and resumes interrupted contexts. */
  public unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {});
    }
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore unlock errors
    }
    if (this.isPlaying && this.customAudioEl && this.customObjectUrl && this.customAudioEl.paused && !this.muted) {
      void this.customAudioEl.play().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.installAutoUnlock();
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') {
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
      this.customAudioEl.volume = Math.min(1, this.volume);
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

    this.unlock();
    const ctx = this.ensureContext();
    if (!this.customAudioEl) {
      this.customAudioEl = new Audio();
      this.customAudioEl.setAttribute('playsinline', '');
      this.customAudioEl.loop = true;
    }
    this.customAudioEl.src = this.customObjectUrl;
    this.customAudioEl.muted = this.muted;
    this.customAudioEl.volume = Math.min(1, this.volume);

    if (ctx && !this.customSourceNode) {
      try {
        this.customSourceNode = ctx.createMediaElementSource(this.customAudioEl);
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 128;
        this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
        this.customSourceNode.connect(this.analyser);
        this.analyser.connect(ctx.destination);
      } catch {
        // Fallback: native HTMLAudioElement playback without analyser
      }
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

  public subscribeBeat(cb: BeatSnapshotListener): () => void {
    this.snapshotListeners.add(cb);
    cb(this.lastSnapshot);
    return () => {
      this.snapshotListeners.delete(cb);
    };
  }

  public getLiveSnapshot(): BeatSnapshot {
    return this.lastSnapshot;
  }

  public isCustomActive(): boolean {
    return this.isCustomPlaying && this.hasCustomAudio();
  }

  private emitSnapshot(snap: BeatSnapshot) {
    this.lastSnapshot = snap;
    for (const cb of this.snapshotListeners) {
      cb(snap);
    }
  }

  /** Returns normalized bass energy (0..1) from custom track or active synth pulse */
  public getLiveEnergy(): number {
    return this.lastSnapshot.energy;
  }

  public startSynth(trackId: HypeTrackId, onBeat?: BeatListener) {
    this.stop();
    const ctx = this.ensureContext();
    this.activeTrack = HYPE_TRACKS.find((t) => t.id === trackId) ?? HYPE_TRACKS[0];
    this.liveBpm = this.activeTrack.bpm;
    this.beatListener = onBeat ?? null;
    this.step = 0;
    this.isPlaying = true;
    this.isCustomPlaying = false;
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
    this.unlock();
    this.beatListener = onBeat ?? null;
    this.isPlaying = true;
    this.isCustomPlaying = true;
    this.bassHistory = [];
    this.kickIntervals = [];
    this.lastKickAt = 0;
    this.customAudioEl.currentTime = 0;
    this.customAudioEl.muted = this.muted;
    void this.customAudioEl.play().catch(() => {});

    let fakeStep = 0;
    let lastDropAt = 0;
    this.timerId = window.setInterval(() => {
      if (!this.isPlaying) return;
      const now = performance.now();
      let bass = 0;
      let mid = 0;
      let treble = 0;
      const bins: number[] = Array(16).fill(0);

      if (this.analyser && this.freqBins && !this.customAudioEl?.paused) {
        this.analyser.getByteFrequencyData(this.freqBins);
        const count = this.freqBins.length;
        // Compute 16 clean visualizer bands
        const bandSize = Math.max(1, Math.floor(count / 16));
        for (let b = 0; b < 16; b++) {
          let sum = 0;
          const start = b * bandSize;
          for (let j = 0; j < bandSize; j++) sum += this.freqBins[start + j] ?? 0;
          bins[b] = Math.min(1, sum / (bandSize * 255));
        }
        // Bass = lowest 6 bins (kick drum + sub), Mid = 6..20, Treble = 20..44
        let bSum = 0;
        for (let i = 0; i < Math.min(6, count); i++) bSum += this.freqBins[i] ?? 0;
        bass = bSum / (Math.min(6, count) * 255);

        let mSum = 0;
        const mEnd = Math.min(20, count);
        for (let i = 6; i < mEnd; i++) mSum += this.freqBins[i] ?? 0;
        mid = mEnd > 6 ? mSum / ((mEnd - 6) * 255) : bass * 0.7;

        let tSum = 0;
        const tEnd = Math.min(44, count);
        for (let i = 20; i < tEnd; i++) tSum += this.freqBins[i] ?? 0;
        treble = tEnd > 20 ? tSum / ((tEnd - 20) * 255) : mid * 0.6;
      }

      const energy = Math.min(1, bass * 0.6 + mid * 0.28 + treble * 0.12);

      // Adaptive rolling-window kick drum detection
      this.bassHistory.push(bass);
      if (this.bassHistory.length > 36) this.bassHistory.shift();
      const avgBass =
        this.bassHistory.reduce((acc, v) => acc + v, 0) / Math.max(1, this.bassHistory.length);
      const minGapMs = 240; // supports up to ~250 BPM double-kicks safely
      const isKick =
        bass > 0.26 &&
        bass > avgBass * 1.24 + 0.04 &&
        now - this.lastKickAt > minGapMs;

      if (isKick) {
        if (this.lastKickAt > 0) {
          const dt = now - this.lastKickAt;
          if (dt >= 290 && dt <= 1100) {
            this.kickIntervals.push(dt);
            if (this.kickIntervals.length > 8) this.kickIntervals.shift();
            const avgMs =
              this.kickIntervals.reduce((a, v) => a + v, 0) / this.kickIntervals.length;
            const est = Math.round(60000 / avgMs);
            if (est >= 68 && est <= 195) {
              this.liveBpm = Math.round(this.liveBpm * 0.55 + est * 0.45);
            }
          }
        }
        this.lastKickAt = now;
        fakeStep = (fakeStep + 1) % 16;
      }

      const isDrop = isKick && bass > 0.66 && bass > avgBass * 1.38 && now - lastDropAt > 1200;
      if (isDrop) lastDropAt = now;

      this.beatListener?.(fakeStep, isKick, isDrop, energy);
      this.emitSnapshot({
        step: fakeStep,
        bass,
        mid,
        treble,
        energy,
        isKick,
        isDrop,
        bpm: this.liveBpm,
        bins,
        trackName: this.customName,
        isCustom: true,
        isPlaying: true,
      });
    }, 32);
    return true;
  }

  public stop() {
    this.isPlaying = false;
    this.isCustomPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.customAudioEl && !this.customAudioEl.paused) {
      this.customAudioEl.pause();
    }
    this.beatListener = null;
    this.emitSnapshot({
      ...this.lastSnapshot,
      bass: 0,
      mid: 0,
      treble: 0,
      energy: 0,
      isKick: false,
      isDrop: false,
      bins: Array(16).fill(0),
      isPlaying: false,
    });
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

    const intensity = isKick ? 0.96 : isSnare ? 0.72 : isHat ? 0.42 : 0.28;
    const synthBins = Array.from({ length: 16 }, (_, i) => {
      const lowBoost = i < 4 && isKick ? 0.92 : 0;
      const midBoost = i >= 4 && i < 11 && isSnare ? 0.75 : 0;
      const hiBoost = i >= 11 && isHat ? 0.62 : 0;
      const wave = 0.22 + 0.35 * Math.abs(Math.sin(this.step * 0.8 + i * 0.55));
      return Math.min(1, Math.max(wave * intensity, lowBoost, midBoost, hiBoost));
    });
    this.beatListener?.(s, isKick, isDrop, intensity);
    this.emitSnapshot({
      step: s,
      bass: isKick ? 0.92 : 0.32,
      mid: isSnare ? 0.8 : 0.35,
      treble: isHat ? 0.68 : 0.25,
      energy: intensity,
      isKick,
      isDrop,
      bpm: tr.bpm,
      bins: synthBins,
      trackName: tr.name,
      isCustom: false,
      isPlaying: true,
    });
    this.step += 1;
  }
}

export const hypeMusic = new HypeMusicEngine();
