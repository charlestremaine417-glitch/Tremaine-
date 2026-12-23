import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Zap } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Bolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  color: string;
}

export function BlackFlashGame({ scores, onUpdateScores }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [hud, setHud] = useState({
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: 3,
    speed: 1,
    lastCall: '',
    lastColor: '#facc15',
  });

  const stateRef = useRef({
    phase: 'TITLE_MENU' as Phase,
    score: 0,
    streak: 0,
    runBestStreak: 0,
    lives: 3,
    ringRadius: 1,
    targetRadius: 0.42,
    tolerance: 0.085,
    speed: 0.85,
    hitstop: 0,
    flash: 0,
    flashColor: '#ef4444',
    shake: 0,
    lastCall: '',
    lastColor: '#facc15',
    callTimer: 0,
    resolved: false,
    sparks: [] as Spark[],
    bolts: [] as Bolt[],
    ringGlow: '#38bdf8',
    roundCount: 0,
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      score: s.score,
      streak: s.streak,
      bestStreak: s.runBestStreak,
      lives: s.lives,
      speed: Number(s.speed.toFixed(2)),
      lastCall: s.lastCall,
      lastColor: s.lastColor,
    });
  }, []);

  const spawnImpact = useCallback((cx: number, cy: number, blackFlash: boolean) => {
    const s = stateRef.current;
    const count = blackFlash ? 38 : 14;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const spd = blackFlash ? 220 + Math.random() * 380 : 120 + Math.random() * 180;
      s.sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: blackFlash ? 0.55 + Math.random() * 0.25 : 0.3 + Math.random() * 0.15,
        maxLife: blackFlash ? 0.8 : 0.45,
        color: blackFlash ? (i % 3 === 0 ? '#09090b' : i % 2 === 0 ? '#ef4444' : '#facc15') : '#38bdf8',
        size: blackFlash ? 3 + Math.random() * 4 : 2 + Math.random() * 2.5,
      });
    }
    if (blackFlash) {
      for (let b = 0; b < 8; b++) {
        const ang = (Math.PI * 2 * b) / 8 + Math.random() * 0.3;
        const pts: Array<{ x: number; y: number }> = [{ x: cx, y: cy }];
        let dist = 0;
        for (let seg = 1; seg <= 6; seg++) {
          dist += 28 + Math.random() * 26;
          const jitter = (Math.random() - 0.5) * 34;
          pts.push({
            x: cx + Math.cos(ang) * dist + Math.cos(ang + Math.PI / 2) * jitter,
            y: cy + Math.sin(ang) * dist + Math.sin(ang + Math.PI / 2) * jitter,
          });
        }
        s.bolts.push({ points: pts, life: 0.32, color: b % 2 === 0 ? '#ef4444' : '#fca5a5' });
      }
    }
  }, []);

  const resetNextRing = useCallback(() => {
    const s = stateRef.current;
    s.roundCount += 1;
    s.ringRadius = 1.05;
    s.targetRadius = 0.28 + Math.random() * 0.22;
    s.tolerance = Math.max(0.048, 0.095 - s.roundCount * 0.0022);
    s.speed = Math.min(2.35, 0.82 + s.roundCount * 0.06 + s.streak * 0.03);
    s.resolved = false;
    s.ringGlow = s.streak >= 3 ? '#ef4444' : '#38bdf8';
  }, []);

  const finishGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'GAME_OVER';
    setPhase('GAME_OVER');
    arcadeSfx.fail();
    const patch: Partial<MiniGameScores> = {};
    if (s.score > scores.blackflashBestScore) patch.blackflashBestScore = s.score;
    if (s.runBestStreak > scores.blackflashBestStreak) patch.blackflashBestStreak = s.runBestStreak;
    if (Object.keys(patch).length > 0) {
      onUpdateScores(saveMiniGameScores(patch));
    }
    syncHud();
  }, [onUpdateScores, scores.blackflashBestScore, scores.blackflashBestStreak, syncHud]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.score = 0;
    s.streak = 0;
    s.runBestStreak = 0;
    s.lives = 3;
    s.hitstop = 0;
    s.flash = 0;
    s.shake = 0;
    s.lastCall = '';
    s.callTimer = 0;
    s.roundCount = 0;
    s.sparks = [];
    s.bolts = [];
    resetNextRing();
    setPhase('PLAYING');
    arcadeSfx.click();
    syncHud();
  }, [resetNextRing, syncHud]);

  const triggerStrike = useCallback(() => {
    const s = stateRef.current;
    const canvas = canvasRef.current;
    if (s.phase !== 'PLAYING' || s.resolved || !canvas) return;
    s.resolved = true;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const diff = Math.abs(s.ringRadius - s.targetRadius);

    if (diff <= s.tolerance) {
      // Black Flash!
      s.streak += 1;
      if (s.streak > s.runBestStreak) s.runBestStreak = s.streak;
      const mult = s.streak >= 5 ? 3 : s.streak >= 3 ? 2 : 1.5;
      s.score += Math.round(250 * mult);
      s.hitstop = 0.085;
      s.flash = 0.36;
      s.flashColor = '#dc2626';
      s.shake = 18;
      s.lastCall = s.streak > 1 ? `BLACK FLASH x${s.streak}!` : 'BLACK FLASH!';
      s.lastColor = '#f87171';
      s.callTimer = 0.75;
      arcadeSfx.hit(true);
      arcadeSfx.thunder();
      spawnImpact(cx, cy, true);
      resetNextRing();
    } else if (diff <= s.tolerance * 2.1) {
      // Solid normal hit, breaks Black Flash streak
      s.streak = 0;
      s.score += 80;
      s.hitstop = 0.03;
      s.flash = 0.14;
      s.flashColor = '#38bdf8';
      s.shake = 7;
      s.lastCall = 'GOOD HIT';
      s.lastColor = '#38bdf8';
      s.callTimer = 0.55;
      arcadeSfx.hit(false);
      spawnImpact(cx, cy, false);
      resetNextRing();
    } else {
      // Missed window
      s.streak = 0;
      s.lives -= 1;
      s.flash = 0.25;
      s.flashColor = '#7f1d1d';
      s.shake = 12;
      s.lastCall = diff < s.targetRadius ? 'TOO LATE' : 'TOO EARLY';
      s.lastColor = '#fda4af';
      s.callTimer = 0.65;
      arcadeSfx.fail();
      if (s.lives <= 0) {
        finishGame();
        return;
      }
      resetNextRing();
    }
    syncHud();
  }, [finishGame, resetNextRing, spawnImpact, syncHud]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (stateRef.current.phase === 'PLAYING' && e.code === 'Space') {
          e.preventDefault();
          triggerStrike();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerStrike]);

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
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (s.hitstop > 0) {
        s.hitstop = Math.max(0, s.hitstop - rawDt);
      } else if (s.phase === 'PLAYING') {
        s.ringRadius -= s.speed * rawDt * 0.68;
        if (s.ringRadius < Math.max(0.06, s.targetRadius - s.tolerance * 2.3)) {
          s.streak = 0;
          s.lives -= 1;
          s.lastCall = 'MISSED!';
          s.lastColor = '#fb7185';
          s.callTimer = 0.6;
          s.flash = 0.24;
          s.flashColor = '#7f1d1d';
          s.shake = 10;
          arcadeSfx.fail();
          if (s.lives <= 0) {
            finishGame();
          } else {
            resetNextRing();
            syncHud();
          }
        }
      }

      if (s.flash > 0) s.flash = Math.max(0, s.flash - rawDt * 1.4);
      if (s.shake > 0) s.shake = Math.max(0, s.shake - rawDt * 58);
      if (s.callTimer > 0) s.callTimer = Math.max(0, s.callTimer - rawDt);

      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * rawDt;
        sp.y += sp.vy * rawDt;
        sp.vx *= 0.96;
        sp.vy *= 0.96;
        sp.life -= rawDt;
        if (sp.life <= 0) s.sparks.splice(i, 1);
      }
      for (let i = s.bolts.length - 1; i >= 0; i--) {
        s.bolts[i].life -= rawDt;
        if (s.bolts[i].life <= 0) s.bolts.splice(i, 1);
      }

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.min(w, h) * 0.42;

      ctx.save();
      if (s.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Dark cursed arena background
      const bg = ctx.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR * 1.4);
      bg.addColorStop(0, s.streak >= 3 ? '#2a080d' : '#111827');
      bg.addColorStop(1, '#06080d');
      ctx.fillStyle = bg;
      ctx.fillRect(-30, -30, w + 60, h + 60);

      // Subtle crosshair guides
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - maxR * 1.15, cy);
      ctx.lineTo(cx + maxR * 1.15, cy);
      ctx.moveTo(cx, cy - maxR * 1.15);
      ctx.lineTo(cx, cy + maxR * 1.15);
      ctx.stroke();

      // Target sweet-spot ring
      const tR = maxR * s.targetRadius;
      const tolPx = maxR * s.tolerance;
      const insideSweet = s.phase === 'PLAYING' && Math.abs(s.ringRadius - s.targetRadius) <= s.tolerance;

      ctx.beginPath();
      ctx.arc(cx, cy, tR, 0, Math.PI * 2);
      ctx.strokeStyle = insideSweet ? 'rgba(250, 204, 21, 0.45)' : 'rgba(239, 68, 68, 0.28)';
      ctx.lineWidth = Math.max(8, tolPx * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, tR, 0, Math.PI * 2);
      ctx.strokeStyle = insideSweet ? '#facc15' : '#ef4444';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Center strike core
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(18, maxR * 0.11), 0, Math.PI * 2);
      ctx.fillStyle = insideSweet ? '#09090b' : '#18181b';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = insideSweet ? '#facc15' : '#ef4444';
      ctx.stroke();

      // Contracting cursed energy ring
      if (s.phase === 'PLAYING') {
        const curR = Math.max(8, maxR * s.ringRadius);
        ctx.beginPath();
        ctx.arc(cx, cy, curR, 0, Math.PI * 2);
        ctx.strokeStyle = insideSweet ? '#fef08a' : s.ringGlow;
        ctx.lineWidth = insideSweet ? 9 : 6;
        ctx.stroke();
      } else {
        const pulseR = maxR * (0.55 + Math.sin(now * 0.004) * 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      // Black Flash lightning bolts
      for (const bolt of s.bolts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, bolt.life / 0.32);
        ctx.strokeStyle = bolt.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        bolt.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Sparks
      for (const sp of s.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Callout text
      if (s.callTimer > 0 && s.lastCall) {
        ctx.font = `900 ${Math.round(maxR * 0.16)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#09090b';
        ctx.fillText(s.lastCall, cx + 3, cy - maxR * 0.62 + 3);
        ctx.fillStyle = s.lastColor;
        ctx.fillText(s.lastCall, cx, cy - maxR * 0.62);
      }

      if (s.flash > 0.01) {
        ctx.fillStyle = s.flashColor;
        ctx.globalAlpha = s.flash;
        ctx.fillRect(-30, -30, w + 60, h + 60);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [finishGame, resetNextRing, syncHud]);

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
          <span className="text-slate-400">
            SCORE <strong className="ml-1 text-base text-white">{hud.score}</strong>
          </span>
          <span className="text-slate-400">
            STREAK <strong className="ml-1 text-base text-red-400">{hud.streak}</strong>
          </span>
          <span className="text-slate-400">
            SPEED <strong className="ml-1 text-amber-300">{hud.speed}x</strong>
          </span>
          <span className="text-slate-400">
            LIVES <strong className="ml-1 text-rose-400">{'●'.repeat(hud.lives)}{'○'.repeat(Math.max(0, 3 - hud.lives))}</strong>
          </span>
        </div>
        <div className="font-mono-tabular text-slate-400">
          BEST <strong className="text-amber-300">{scores.blackflashBestScore}</strong> · MAX STREAK{' '}
          <strong className="text-red-400">{scores.blackflashBestStreak}</strong>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={() => triggerStrike()}
          className="h-full min-h-[420px] w-full cursor-pointer touch-none select-none block"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/70 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/20 text-red-400">
              <Zap className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black tracking-tight text-white">BLACK FLASH TIMING</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                Tap <strong className="text-white">Space</strong> or <strong className="text-white">Click</strong> the
                instant the shrinking energy ring hits the red/gold sweet spot to chain Black Flashes.
              </p>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="rounded-xl bg-red-500 px-7 py-3 text-sm font-black text-white shadow-lg transition-transform hover:bg-red-400 active:scale-95 cursor-pointer"
            >
              Start Challenge
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/80 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-red-400 uppercase">Out of Lives</div>
            <div className="font-display text-4xl font-black text-white font-mono-tabular">{hud.score} PTS</div>
            <div className="flex items-center gap-6 text-sm text-slate-300 font-mono-tabular">
              <span>Max Streak: <strong className="text-red-400">{hud.bestStreak}</strong></span>
              <span>Record: <strong className="text-amber-300">{Math.max(scores.blackflashBestScore, hud.score)}</strong></span>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="flex items-center gap-2 rounded-xl bg-red-500 px-6 py-2.5 text-sm font-black text-white hover:bg-red-400 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        )}

        {phase === 'PLAYING' && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Space / Tap to Strike
          </div>
        )}
      </div>
    </div>
  );
}
