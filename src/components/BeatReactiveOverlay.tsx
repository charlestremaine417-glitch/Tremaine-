import { useEffect, useRef, useState } from 'react';
import { Music } from 'lucide-react';
import { BeatSnapshot, hypeMusic } from '../game/hypeMusic';

interface BeatReactiveOverlayProps {
  accentColor?: string;
  secondaryColor?: string;
  compact?: boolean;
}

/**
 * Zero-lag beat-synced visual layer for 2D & 3D Shibuya arenas.
 * Reacts to the REAL bass, kick drums, drops, and live BPM of any uploaded MP3/M4A/WAV
 * (and also pulses cleanly to the built-in synth tracks).
 */
export function BeatReactiveOverlay({
  accentColor = '#38bdf8',
  secondaryColor = '#a855f7',
  compact = false,
}: BeatReactiveOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef(0);
  const dropRingRef = useRef(0);
  const snapRef = useRef<BeatSnapshot>(hypeMusic.getLiveSnapshot());
  const [badge, setBadge] = useState<{
    name: string;
    bpm: number;
    isCustom: boolean;
    playing: boolean;
    bins: number[];
    kick: boolean;
  }>({
    name: '',
    bpm: 138,
    isCustom: false,
    playing: false,
    bins: Array(12).fill(0.15),
    kick: false,
  });

  useEffect(() => {
    let lastBadgeAt = 0;
    const unsub = hypeMusic.subscribeBeat((snap) => {
      snapRef.current = snap;
      if (snap.isKick) {
        pulseRef.current = Math.max(pulseRef.current, snap.isDrop ? 1.0 : 0.72);
      }
      if (snap.isDrop) {
        dropRingRef.current = 1.0;
      }
      const now = performance.now();
      if (now - lastBadgeAt > 65 || snap.isKick) {
        lastBadgeAt = now;
        const sampled: number[] = [];
        for (let i = 0; i < 12; i++) {
          const srcIdx = Math.min(snap.bins.length - 1, Math.floor((i / 12) * snap.bins.length));
          sampled.push(snap.bins[srcIdx] ?? 0.12);
        }
        setBadge({
          name: snap.trackName,
          bpm: snap.bpm,
          isCustom: snap.isCustom,
          playing: snap.isPlaying,
          bins: sampled,
          kick: snap.isKick,
        });
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      pulseRef.current = Math.max(0, pulseRef.current - dt * 3.8);
      dropRingRef.current = Math.max(0, dropRingRef.current - dt * 1.45);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const snap = snapRef.current;
      if (snap.isPlaying) {
        const energy = Math.max(snap.bass * 0.85, pulseRef.current);

        // 1. Subtle neon beat-reactive edge glow vignette (never blinding white!)
        if (energy > 0.08) {
          const alpha = Math.min(0.28, energy * (snap.isCustom ? 0.28 : 0.18));
          const leftG = ctx.createLinearGradient(0, 0, w * 0.18, 0);
          leftG.addColorStop(0, `${accentColor}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
          leftG.addColorStop(1, 'transparent');
          ctx.fillStyle = leftG;
          ctx.fillRect(0, 0, w * 0.18, h);

          const rightG = ctx.createLinearGradient(w, 0, w * 0.82, 0);
          rightG.addColorStop(0, `${secondaryColor}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
          rightG.addColorStop(1, 'transparent');
          ctx.fillStyle = rightG;
          ctx.fillRect(w * 0.82, 0, w * 0.18, h);
        }

        // 2. Side vertical audio visualizer ticks mirroring the live song
        const barCount = 14;
        const stepY = (h * 0.56) / barCount;
        const startY = h * 0.22;
        ctx.save();
        for (let i = 0; i < barCount; i++) {
          const binIdx = Math.min(snap.bins.length - 1, Math.floor((i / barCount) * snap.bins.length));
          const v = snap.bins[binIdx] ?? 0;
          const barLen = 6 + v * (snap.isCustom ? 44 : 28);
          ctx.globalAlpha = 0.28 + v * 0.52;
          ctx.fillStyle = i % 2 === 0 ? accentColor : secondaryColor;
          ctx.fillRect(4, startY + i * stepY, barLen, Math.max(2, stepY * 0.48));
          ctx.fillRect(w - 4 - barLen, startY + i * stepY, barLen, Math.max(2, stepY * 0.48));
        }
        ctx.restore();

        // 3. Expanding bass drop shockwave ring
        if (dropRingRef.current > 0.02) {
          const prog = 1 - dropRingRef.current;
          const r = 80 + prog * Math.max(w, h) * 0.62;
          ctx.save();
          ctx.globalAlpha = dropRingRef.current * 0.45;
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 6 * dropRingRef.current + 1.5;
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [accentColor, secondaryColor]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      />
      {badge.playing && !compact && (
        <div
          className={`pointer-events-none fixed left-1/2 top-14 sm:top-16 z-20 -translate-x-1/2 flex items-center gap-2 rounded-full border bg-slate-950/75 px-3 py-1 backdrop-blur-sm transition-transform duration-75 ${
            badge.kick ? 'scale-105' : 'scale-100'
          }`}
          style={{
            borderColor: badge.isCustom ? `${accentColor}aa` : 'rgba(148,163,184,0.28)',
            boxShadow: badge.kick ? `0 0 18px ${accentColor}66` : 'none',
          }}
        >
          <Music className="h-3 w-3 shrink-0" style={{ color: accentColor }} />
          <div className="flex h-3 items-end gap-[2px]">
            {badge.bins.map((v, i) => (
              <span
                key={i}
                className="w-[2.5px] rounded-full transition-all duration-75"
                style={{
                  height: `${Math.max(20, Math.round(v * 100))}%`,
                  backgroundColor: i % 2 === 0 ? accentColor : secondaryColor,
                }}
              />
            ))}
          </div>
          <span className="max-w-[120px] truncate text-[10px] font-bold text-slate-200">
            {badge.isCustom ? badge.name : 'BEAT SYNC'}
          </span>
          <span
            className="font-mono-tabular text-[10px] font-black"
            style={{ color: badge.isCustom ? '#fde047' : accentColor }}
          >
            {badge.bpm} BPM
          </span>
        </div>
      )}
    </>
  );
}
