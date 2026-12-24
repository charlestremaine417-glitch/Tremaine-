import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Wind } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface Gate {
  x: number;
  gapY: number;
  gapH: number;
  passed: boolean;
  ringCollected: boolean;
}

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

export function ShibuyaFlightGame({ scores, onUpdateScores }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [score, setScore] = useState(0);

  const stateRef = useRef({
    phase: 'TITLE_MENU' as Phase,
    y: 0.45,
    vy: 0,
    score: 0,
    speed: 0.36,
    gates: [] as Gate[],
    spawnTimer: 0.5,
  });

  const flap = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING') return;
    s.vy = -0.68;
    arcadeSfx.teleport();
  }, []);

  const endGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'GAME_OVER';
    setPhase('GAME_OVER');
    arcadeSfx.fail();
    if (s.score > scores.flightBestScore) {
      onUpdateScores(saveMiniGameScores({ flightBestScore: s.score }));
    }
  }, [onUpdateScores, scores.flightBestScore]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.y = 0.48;
    s.vy = -0.3;
    s.score = 0;
    s.speed = 0.38;
    s.gates = [];
    s.spawnTimer = 0.25;
    setScore(0);
    setPhase('PLAYING');
    arcadeSfx.click();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && stateRef.current.phase === 'PLAYING') {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flap]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(320, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;

      if (s.phase === 'PLAYING') {
        s.vy += 1.75 * dt;
        s.y += s.vy * dt;
        s.speed = Math.min(0.68, 0.38 + s.score * 0.008);

        if (s.y < 0.04 || s.y > 0.96) {
          endGame();
        }

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const gapH = Math.max(0.24, 0.34 - s.score * 0.0025);
          s.gates.push({
            x: 1.08,
            gapY: 0.22 + Math.random() * (0.56 - (gapH - 0.24)),
            gapH,
            passed: false,
            ringCollected: false,
          });
          s.spawnTimer = Math.max(1.15, 1.85 - s.score * 0.02);
        }

        for (let i = s.gates.length - 1; i >= 0; i--) {
          const g = s.gates[i];
          g.x -= s.speed * dt;
          if (!g.passed && g.x < 0.22) {
            g.passed = true;
            s.score += 1;
            setScore(s.score);
            arcadeSfx.coin();
          }
          // Collision box
          const hitX = g.x > 0.165 && g.x < 0.275;
          if (hitX) {
            if (s.y < g.gapY - g.gapH / 2 + 0.028 || s.y > g.gapY + g.gapH / 2 - 0.028) {
              endGame();
              break;
            }
          }
          if (g.x < -0.12) s.gates.splice(i, 1);
        }
      }

      // Draw Shibuya night sky
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#090d1a');
      bg.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 97 - now * 0.03) % w + w) % w;
        const sy = (i * 53) % (h * 0.8);
        ctx.fillRect(sx, sy, 2, 2);
      }

      // Cursed Gates
      for (const g of s.gates) {
        const gx = g.x * w;
        const pw = Math.max(42, w * 0.068);
        const topH = (g.gapY - g.gapH / 2) * h;
        const botY = (g.gapY + g.gapH / 2) * h;

        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.fillRect(gx - pw / 2, 0, pw, Math.max(0, topH));
        ctx.strokeRect(gx - pw / 2, 0, pw, Math.max(0, topH));
        ctx.fillRect(gx - pw / 2, botY, pw, h - botY);
        ctx.strokeRect(gx - pw / 2, botY, pw, h - botY);

        if (!g.passed) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(gx, g.gapY * h, 10, 22, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Flying Fighter Aura
      const px = w * 0.22;
      const py = s.y * h;
      ctx.beginPath();
      ctx.arc(px, py, 26, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [endGame]);

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="font-mono-tabular text-slate-400">
          GATES <strong className="ml-1 text-base text-amber-300">{score}</strong>
        </div>
        <div className="font-mono-tabular text-slate-400">
          BEST <strong className="text-amber-300">{scores.flightBestScore}</strong>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={() => flap()}
          className="h-full min-h-[420px] w-full cursor-pointer touch-none select-none block"
        />
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/70 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-400">
              <Wind className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black text-white">SHIBUYA KI FLIGHT</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                Tap <strong className="text-white">Space / Click</strong> to soar between glowing cursed-energy gates and collect golden Ki rings!
              </p>
            </div>
            <button type="button" onClick={startGame} className="rounded-xl bg-sky-500 px-7 py-3 text-sm font-black text-slate-950 hover:bg-sky-400 cursor-pointer">
              Take Flight
            </button>
          </div>
        )}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/82 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-sky-400 uppercase">Crashed</div>
            <div className="font-display text-4xl font-black text-white font-mono-tabular">{score} GATES</div>
            <div className="text-sm text-slate-300 font-mono-tabular">
              Best: <strong className="text-amber-300">{Math.max(scores.flightBestScore, score)}</strong>
            </div>
            <button type="button" onClick={startGame} className="flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-sky-400 cursor-pointer">
              <RotateCcw className="h-4 w-4" />
              Fly Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
