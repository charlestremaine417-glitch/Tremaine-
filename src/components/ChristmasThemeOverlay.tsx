import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  driftPhase: number;
  driftSpeed: number;
  opacity: number;
}

const BULB_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#e0f2fe', '#facc15', '#dc2626'];

export function ChristmasThemeOverlay({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(95, Math.max(40, Math.floor(width / 18)));
    const flakes: Snowflake[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.8,
      vy: 22 + Math.random() * 44,
      vx: -10 + Math.random() * 20,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.7 + Math.random() * 1.1,
      opacity: 0.25 + Math.random() * 0.55,
    }));

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(241, 245, 249, ${f.opacity})`;
        ctx.fill();
      }
    };

    if (prefersReducedMotion) {
      drawStatic();
      return () => window.removeEventListener('resize', resize);
    }

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.driftPhase += f.driftSpeed * dt;
        f.x += (f.vx + Math.sin(f.driftPhase) * 18) * dt;
        f.y += f.vy * dt;

        if (f.y > height + 10) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x < -12) f.x = width + 10;
        if (f.x > width + 12) f.x = -10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248, 250, 252, ${f.opacity})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;

  const bulbCount = 22;

  return (
    <div className="pointer-events-none fixed inset-0 z-[5] overflow-hidden" aria-hidden="true">
      {/* Subtle Evergreen & Crimson Winter Sky Tint */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 45% at 15% 0%, rgba(16, 185, 129, 0.14), transparent 65%), radial-gradient(ellipse 80% 45% at 88% 0%, rgba(220, 38, 38, 0.14), transparent 65%), linear-gradient(180deg, rgba(6, 20, 18, 0.55) 0%, rgba(9, 11, 16, 0.25) 45%, rgba(18, 8, 12, 0.45) 100%)',
        }}
      />

      {/* Top Fairy-Light Garland */}
      <div className="absolute inset-x-0 top-0 h-12 overflow-hidden">
        <svg
          className="h-full w-full"
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0,4 Q120,30 240,10 T480,10 T720,10 T960,10 T1200,10 T1440,6"
            stroke="rgba(15, 23, 42, 0.9)"
            strokeWidth="2.5"
          />
          {Array.from({ length: bulbCount }, (_, i) => {
            const t = (i + 0.5) / bulbCount;
            const x = t * 1440;
            const wave = Math.sin(t * Math.PI * 6) * 8 + 15;
            const color = BULB_COLORS[i % BULB_COLORS.length];
            const delay = (i * 0.28) % 2.4;
            return (
              <g key={i}>
                <circle
                  cx={x}
                  cy={wave + 4}
                  r="11"
                  fill={color}
                  opacity="0.16"
                >
                  <animate
                    attributeName="opacity"
                    values="0.10;0.24;0.10"
                    dur={`${2.6 + (i % 3) * 0.6}s`}
                    begin={`${delay}s`}
                    repeatCount="indefinite"
                  />
                </circle>
                <rect x={x - 2} y={wave - 2} width="4" height="4" rx="1" fill="#1e293b" />
                <ellipse cx={x} cy={wave + 4.5} rx="3.4" ry="4.5" fill={color} opacity="0.92">
                  <animate
                    attributeName="opacity"
                    values="0.72;1;0.72"
                    dur={`${2.6 + (i % 3) * 0.6}s`}
                    begin={`${delay}s`}
                    repeatCount="indefinite"
                  />
                </ellipse>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Gentle Snowfall Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle Frost Vignette Along Bottom Corners */}
      <div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{
          background:
            'linear-gradient(0deg, rgba(226, 232, 240, 0.08) 0%, transparent 100%)',
        }}
      />
    </div>
  );
}
