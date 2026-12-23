// Lightweight procedural Web Audio API sound effects shared across all arcade modes.
// Zero external audio files required.

let audioCtx: AudioContext | null = null;
let globalMuted = false;

function getCtx(): AudioContext | null {
  if (globalMuted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setArcadeMuted(muted: boolean) {
  globalMuted = muted;
}

export function playTone(
  freqStart: number,
  freqEnd: number,
  duration = 0.14,
  type: OscillatorType = 'triangle',
  volume = 0.12
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playNoiseBurst(duration = 0.12, filterFreq = 1200, volume = 0.11) {
  const ctx = getCtx();
  if (!ctx) return;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.9;
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export const arcadeSfx = {
  slash: () => {
    playNoiseBurst(0.11, 1800, 0.09);
    playTone(540, 160, 0.1, 'sawtooth', 0.06);
  },
  parry: () => {
    playTone(1480, 920, 0.22, 'triangle', 0.16);
    playTone(2220, 1680, 0.16, 'sine', 0.1);
    playNoiseBurst(0.06, 3600, 0.08);
  },
  hit: (heavy = false) => {
    playTone(heavy ? 180 : 280, 52, heavy ? 0.18 : 0.1, 'square', heavy ? 0.12 : 0.07);
    playNoiseBurst(heavy ? 0.13 : 0.07, heavy ? 600 : 1100, heavy ? 0.11 : 0.06);
  },
  teleport: () => {
    playTone(760, 1680, 0.07, 'sine', 0.09);
    playTone(1500, 220, 0.11, 'triangle', 0.07);
  },
  kiBlast: () => {
    playTone(680, 190, 0.15, 'sawtooth', 0.08);
    playNoiseBurst(0.08, 1600, 0.06);
  },
  transform: () => {
    playTone(140, 520, 0.35, 'sawtooth', 0.11);
    playTone(280, 1040, 0.42, 'triangle', 0.09);
    playNoiseBurst(0.32, 900, 0.1);
  },
  beamFire: () => {
    playTone(160, 420, 0.48, 'sawtooth', 0.13);
    playNoiseBurst(0.45, 700, 0.12);
  },
  levelUp: () => {
    playTone(523, 523, 0.12, 'triangle', 0.11);
    setTimeout(() => playTone(659, 659, 0.12, 'triangle', 0.11), 80);
    setTimeout(() => playTone(784, 784, 0.14, 'triangle', 0.12), 160);
    setTimeout(() => playTone(1047, 1047, 0.28, 'sine', 0.13), 240);
  },
  arise: () => {
    playTone(190, 62, 0.5, 'sawtooth', 0.13);
    playTone(440, 220, 0.5, 'triangle', 0.08);
    playNoiseBurst(0.35, 380, 0.11);
  },
  seal: (pitch = 0) => {
    playTone(440 + pitch * 75, 520 + pitch * 75, 0.07, 'triangle', 0.09);
  },
  thunder: () => {
    playTone(980, 120, 0.24, 'sawtooth', 0.11);
    playNoiseBurst(0.28, 2200, 0.12);
  },
  click: () => {
    playTone(620, 740, 0.045, 'sine', 0.06);
  },
  towerShot: () => {
    playTone(520, 240, 0.07, 'triangle', 0.05);
  },
  coin: () => {
    playTone(988, 1318, 0.09, 'sine', 0.07);
  },
  fail: () => {
    playTone(260, 95, 0.35, 'sawtooth', 0.1);
  },
};
