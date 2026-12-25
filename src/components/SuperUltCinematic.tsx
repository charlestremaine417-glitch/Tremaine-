import { useEffect, useRef } from 'react';
import { SuperUltStyle } from '../game/superUltimates';
import { CharacterConfig } from '../game/types';
import { FighterPortrait } from './FighterPortrait';

export interface SuperUltCinematicData {
  id: number;
  character: CharacterConfig;
  title: string;
  castName: string;
  voiceLine: string;
  style: SuperUltStyle;
  color: string;
  accentColor: string;
}

interface SuperUltCinematicProps {
  data: SuperUltCinematicData;
  onComplete: () => void;
}

const STYLE_GLYPH: Record<SuperUltStyle, string> = {
  'purple-nuke': '虚',
  'sky-beam': '天',
  'horizontal-beam': '極',
  'slash-storm': '斬',
  'meteor-hell': '隕',
  'black-flash-chain': '閃',
  'ice-age': '氷',
  'comedy-nuke': '七',
};

/**
 * Full-screen canvas + anime cut-in animation for every character's Stage-2 Super Ultimate finisher.
 * Tailors speed lines, energy rings, blade slashes, lightning arcs, meteors, ice shards & shatter climax
 * to each fighter's SuperUltStyle and dual color palette.
 */
export function SuperUltCinematic({ data, onComplete }: SuperUltCinematicProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    completedRef.current = false;
    const finish = () => {
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
      }
    };
    const canvas = canvasRef.current;
    if (!canvas) {
      const id = window.setTimeout(finish, 2150);
      return () => window.clearTimeout(id);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const id = window.setTimeout(finish, 2150);
      return () => window.clearTimeout(id);
    }

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const start = performance.now();
    const totalMs = 2150;
    const { color, accentColor, style } = dataRef.current;

    // Pre-generate deterministic shards, slash lines, and speed lines
    const speedLines = Array.from({ length: 48 }, (_, i) => ({
      angle: (i / 48) * Math.PI * 2 + Math.random() * 0.08,
      width: 1.5 + Math.random() * 5.5,
      dist: 0.14 + Math.random() * 0.18,
      len: 0.45 + Math.random() * 0.55,
      alt: i % 3 === 0,
    }));

    const shards = Array.from({ length: 32 }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = 280 + Math.random() * 880;
      return {
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 16 + Math.random() * 38,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        alt: Math.random() < 0.45,
      };
    });

    const slashes = Array.from({ length: 14 }, (_, i) => ({
      angle: -0.55 + (i % 5) * 0.28 + (Math.random() - 0.5) * 0.22,
      yOff: (Math.random() - 0.5) * 0.72,
      delay: 0.08 + i * 0.055,
      alt: i % 2 === 0,
    }));

    let rafId = 0;
    const draw = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / totalMs);
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(w, h) * 0.62;

      ctx.clearRect(0, 0, w, h);

      // 1. Dark dramatic anime vignette base fading in & out
      const bgAlpha = t < 0.12 ? t / 0.12 : t > 0.8 ? (1 - t) / 0.2 : 0.76;
      const radGrad = ctx.createRadialGradient(cx, cy, maxR * 0.05, cx, cy, maxR);
      radGrad.addColorStop(0, `${color}55`);
      radGrad.addColorStop(0.55, '#05070e');
      radGrad.addColorStop(1, '#020308');
      ctx.save();
      ctx.globalAlpha = bgAlpha;
      ctx.fillStyle = radGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // 2. Spinning manga speed lines exploding outward
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (style === 'purple-nuke' ? 2.2 : 0.85));
      for (const l of speedLines) {
        const pulse = 0.7 + Math.sin(t * 26 + l.angle * 9) * 0.3;
        ctx.globalAlpha = bgAlpha * 0.75 * pulse;
        ctx.strokeStyle = l.alt ? accentColor : color;
        ctx.lineWidth = l.width * (1 + Math.sin(t * 18) * 0.25);
        const r0 = maxR * l.dist * (0.75 + Math.sin(t * 12 + l.angle) * 0.25);
        const r1 = r0 + maxR * l.len;
        ctx.beginPath();
        ctx.moveTo(Math.cos(l.angle) * r0, Math.sin(l.angle) * r0);
        ctx.lineTo(Math.cos(l.angle) * r1, Math.sin(l.angle) * r1);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Rotating sacred geometric sigil rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = bgAlpha * 0.85;
      for (let ring = 0; ring < 3; ring++) {
        const r = maxR * (0.24 + ring * 0.14) * (0.85 + t * 0.28);
        ctx.save();
        ctx.rotate((ring % 2 === 0 ? 1 : -1) * t * (1.8 + ring * 0.6));
        ctx.strokeStyle = ring === 1 ? accentColor : color;
        ctx.lineWidth = ring === 0 ? 3.5 : 2;
        ctx.setLineDash(ring === 1 ? [18, 12] : []);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        // Polygon vertices
        if (ring === 0) {
          ctx.setLineDash([]);
          const sides = style === 'ice-age' ? 6 : style === 'slash-storm' ? 4 : 8;
          ctx.beginPath();
          for (let s = 0; s <= sides; s++) {
            const a = (s / sides) * Math.PI * 2;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // 4. Style-specific signature finisher VFX
      if (style === 'slash-storm' || style === 'black-flash-chain') {
        for (const sl of slashes) {
          if (t < sl.delay) continue;
          const lt = Math.min(1, (t - sl.delay) / 0.26);
          const fade = 1 - lt * 0.72;
          ctx.save();
          ctx.translate(cx, cy + sl.yOff * h);
          ctx.rotate(sl.angle);
          ctx.globalAlpha = fade * bgAlpha;
          ctx.fillStyle = sl.alt ? '#ffffff' : color;
          ctx.shadowColor = sl.alt ? accentColor : color;
          ctx.shadowBlur = 24;
          const sw = w * 1.45 * Math.min(1, lt * 3.5);
          const sh = (style === 'black-flash-chain' ? 14 : 9) * (1 - lt * 0.65);
          ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
          ctx.restore();
        }
      } else if (style === 'horizontal-beam' || style === 'sky-beam') {
        const beamPulse = 0.55 + Math.sin(t * 40) * 0.45;
        ctx.save();
        ctx.translate(cx, cy);
        if (style === 'sky-beam') ctx.rotate(Math.PI / 2);
        const bw = (56 + beamPulse * 78) * (t < 0.75 ? 1 : (1 - t) / 0.25);
        ctx.globalAlpha = bgAlpha * 0.78;
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 40;
        ctx.fillRect(-w, -bw * 0.5, w * 2, bw);
        ctx.fillStyle = accentColor === '#09090B' ? '#fef08a' : accentColor;
        ctx.globalAlpha = bgAlpha * 0.65;
        ctx.fillRect(-w, -bw * 0.22, w * 2, bw * 0.44);
        ctx.restore();
      } else if (style === 'purple-nuke' || style === 'comedy-nuke') {
        const coreR = Math.min(w, h) * (0.09 + t * 0.24 + Math.sin(t * 32) * 0.015);
        const core = ctx.createRadialGradient(cx, cy, coreR * 0.1, cx, cy, coreR);
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.35, accentColor);
        core.addColorStop(0.7, color);
        core.addColorStop(1, 'transparent');
        ctx.save();
        ctx.globalAlpha = bgAlpha * 0.9;
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // meteor-hell / ice-age dramatic streaking projectiles
        for (let i = 0; i < 16; i++) {
          const prog = (t * 2.2 + i * 0.17) % 1;
          const x = w * (0.1 + ((i * 0.19) % 0.9)) - prog * w * 0.35;
          const y = -60 + prog * (h + 120);
          ctx.save();
          ctx.globalAlpha = bgAlpha * 0.85;
          ctx.strokeStyle = i % 2 === 0 ? accentColor : color;
          ctx.lineWidth = style === 'ice-age' ? 4 : 8;
          ctx.shadowColor = color;
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.moveTo(x + 75, y - 105);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5. Phase 3 Climax Shattering Glass Shards (t >= 0.72)
      if (t >= 0.72) {
        const st = (t - 0.72) / 0.28;
        ctx.save();
        ctx.translate(cx, cy);
        for (const sh of shards) {
          ctx.save();
          ctx.translate(sh.vx * st, sh.vy * st);
          ctx.rotate(sh.rot + sh.vrot * st);
          ctx.globalAlpha = (1 - st) * 0.95;
          ctx.fillStyle = sh.alt ? '#ffffff' : color;
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -sh.size);
          ctx.lineTo(sh.size * 0.65, sh.size * 0.45);
          ctx.lineTo(-sh.size * 0.5, sh.size * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        // Giant expanding detonation ring
        ctx.globalAlpha = (1 - st) * 0.95;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 18 * (1 - st);
        ctx.beginPath();
        ctx.arc(0, 0, st * maxR * 1.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Subtle tinted anime impact pulses (no blinding white flashbangs)
      if (t < 0.08) {
        const ft = 1 - t / 0.08;
        ctx.fillStyle = color;
        ctx.globalAlpha = ft * 0.34;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      } else if (t > 0.71 && t < 0.81) {
        const ft = 1 - Math.abs(t - 0.75) / 0.06;
        if (ft > 0) {
          ctx.fillStyle = accentColor === '#09090B' ? color : accentColor;
          ctx.globalAlpha = Math.min(0.28, ft * 0.28);
          ctx.fillRect(0, 0, w, h);
          ctx.globalAlpha = 1;
        }
      }

      if (elapsed < totalMs) {
        rafId = requestAnimationFrame(draw);
      } else {
        finish();
      }
    };

    const safetyTimer = window.setTimeout(finish, totalMs + 120);
    rafId = requestAnimationFrame(draw);
    return () => {
      window.clearTimeout(safetyTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [data.id]);

  const glyph =
    data.character.id === 'heian_sukuna'
      ? '禍'
      : data.character.id === 'meguna'
      ? '影'
      : data.character.id === 'admin'
      ? '神'
      : STYLE_GLYPH[data.style] ?? '極';
  const isApexFighter =
    data.character.id === 'heian_sukuna' ||
    data.character.id === 'meguna' ||
    data.character.id === 'admin';

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden select-none">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Slanted Anime Letterbox Cut-In Banner */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className={`relative w-[112%] -rotate-3 ${isApexFighter ? 'border-y-[6px] py-6 sm:py-8' : 'border-y-4 py-4 sm:py-6'} shadow-2xl overflow-hidden animate-[superCutIn_2.15s_ease-out_forwards]`}
          style={{
            borderColor: isApexFighter ? '#fde047' : data.accentColor,
            background: isApexFighter
              ? `linear-gradient(105deg, rgba(5,3,10,0.98) 0%, ${data.color}ee 38%, ${data.accentColor}cc 62%, rgba(5,3,10,0.98) 100%)`
              : `linear-gradient(105deg, rgba(5,7,15,0.96) 0%, ${data.color}dd 45%, rgba(5,7,15,0.96) 100%)`,
            boxShadow: isApexFighter
              ? `0 0 110px ${data.color}, 0 0 160px ${data.accentColor}99, inset 0 0 50px rgba(0,0,0,0.7)`
              : `0 0 80px ${data.color}aa, inset 0 0 40px rgba(0,0,0,0.65)`,
          }}
        >
          {/* Giant Translucent Kanji Watermark */}
          <div
            className={`pointer-events-none absolute -right-4 top-1/2 -translate-y-1/2 font-black leading-none select-none ${isApexFighter ? 'opacity-30' : 'opacity-20'}`}
            style={{ fontSize: 'clamp(140px, 28vw, 300px)', color: isApexFighter ? '#fef08a' : '#ffffff' }}
          >
            {glyph}
          </div>

          <div className="relative z-10 mx-auto flex max-w-5xl items-center justify-center gap-4 sm:gap-8 px-6 sm:px-12 rotate-3">
            {/* Fighter Portrait Frame */}
            <div
              className="relative h-24 w-24 sm:h-36 sm:w-36 shrink-0 overflow-hidden rounded-2xl border-4 shadow-2xl bg-slate-950"
              style={{
                borderColor: '#ffffff',
                boxShadow: `0 0 40px ${data.color}, 0 0 75px ${data.accentColor}88`,
              }}
            >
              <FighterPortrait character={data.character} className="scale-110" />
              <div
                className="absolute inset-0 mix-blend-screen opacity-30"
                style={{ background: `linear-gradient(135deg, ${data.color}, transparent 65%)` }}
              />
            </div>

            {/* Dramatic Typography */}
            <div className="min-w-0 text-left">
              <div
                className="font-mono-tabular inline-block rounded px-2.5 py-0.5 text-[10px] sm:text-xs font-black uppercase tracking-[0.26em] text-slate-950 mb-1.5"
                style={{ backgroundColor: data.accentColor === '#09090B' ? '#facc15' : data.accentColor }}
              >
                {data.character.name.toUpperCase()} · FINAL SUPER ULTIMATE
              </div>
              <div className="font-display text-3xl sm:text-6xl font-black italic uppercase tracking-tight leading-none text-white drop-shadow-[0_6px_22px_rgba(0,0,0,0.95)]">
                {data.title}
              </div>
              <div
                className="mt-1.5 font-display text-lg sm:text-2xl font-extrabold italic tracking-wide drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)]"
                style={{ color: '#fef08a' }}
              >
                “{data.voiceLine}”
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes superCutIn {
          0% { transform: scaleX(0.05) scaleY(1.4) rotate(-3deg); opacity: 0; }
          10% { transform: scaleX(1.04) scaleY(1) rotate(-3deg); opacity: 1; }
          16% { transform: scaleX(1) scaleY(1) rotate(-3deg); opacity: 1; }
          74% { transform: scaleX(1.02) scaleY(1.02) rotate(-3deg); opacity: 1; }
          100% { transform: scaleX(1.18) scaleY(0.15) rotate(-3deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
