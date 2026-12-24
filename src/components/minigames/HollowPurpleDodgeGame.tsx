import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, ShieldAlert } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface Hazard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  kind: 'blue' | 'red' | 'purple';
}

interface SlashLine {
  y: number;
  warn: number;
  active: number;
  color: string;
}

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

export function HollowPurpleDodgeGame({ scores, onUpdateScores }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [hud, setHud] = useState({ survived: 0, score: 0, dashReady: true, tier: 1 });

  const stateRef = useRef({
    phase: 'TITLE_MENU' as Phase,
    px: 0.5,
    py: 0.5,
    dashTimer: 0,
    dashCd: 0,
    survived: 0,
    score: 0,
    spawnTimer: 0.5,
    slashTimer: 3.5,
    hazards: [] as Hazard[],
    slashes: [] as SlashLine[],
    keys: new Set<string>(),
    dragging: false,
    pointerX: 0.5,
    pointerY: 0.5,
    shake: 0,
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      survived: Number(s.survived.toFixed(1)),
      score: Math.floor(s.score),
      dashReady: s.dashCd <= 0,
      tier: 1 + Math.floor(s.survived / 10),
    });
  }, []);

  const endGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'GAME_OVER';
    s.shake = 18;
    setPhase('GAME_OVER');
    arcadeSfx.fail();
    const sec = Number(s.survived.toFixed(1));
    if (sec > scores.dodgeBestSec) {
      onUpdateScores(saveMiniGameScores({ dodgeBestSec: sec }));
    }
    syncHud();
  }, [onUpdateScores, scores.dodgeBestSec, syncHud]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.px = 0.5;
    s.py = 0.5;
    s.dashTimer = 0;
    s.dashCd = 0;
    s.survived = 0;
    s.score = 0;
    s.spawnTimer = 0.35;
    s.slashTimer = 3.2;
    s.hazards = [];
    s.slashes = [];
    s.shake = 0;
    setPhase('PLAYING');
    arcadeSfx.click();
    syncHud();
  }, [syncHud]);

  const triggerDash = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING' || s.dashCd > 0) return;
    s.dashTimer = 0.32;
    s.dashCd = 2.0;
    arcadeSfx.teleport();
    syncHud();
  }, [syncHud]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      stateRef.current.keys.add(e.code);
      if (e.code === 'Space' && stateRef.current.phase === 'PLAYING') {
        e.preventDefault();
        triggerDash();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.code);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [triggerDash]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const toNorm = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / Math.max(1, rect.width))),
        y: Math.max(0.04, Math.min(0.96, (e.clientY - rect.top) / Math.max(1, rect.height))),
      };
    };

    const onPtrDown = (e: PointerEvent) => {
      if (stateRef.current.phase !== 'PLAYING') return;
      stateRef.current.dragging = true;
      const p = toNorm(e);
      stateRef.current.pointerX = p.x;
      stateRef.current.pointerY = p.y;
    };
    const onPtrMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const p = toNorm(e);
      stateRef.current.pointerX = p.x;
      stateRef.current.pointerY = p.y;
    };
    const onPtrUp = () => {
      stateRef.current.dragging = false;
    };

    canvas.addEventListener('pointerdown', onPtrDown);
    canvas.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerup', onPtrUp);

    let raf = 0;
    let last = performance.now();
    let hudTick = 0;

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
      const scale = Math.min(w, h) / 560;

      if (s.phase === 'PLAYING') {
        s.survived += dt;
        const tier = 1 + Math.floor(s.survived / 10);
        s.score += dt * (40 + tier * 15);
        if (s.dashTimer > 0) s.dashTimer = Math.max(0, s.dashTimer - dt);
        if (s.dashCd > 0) s.dashCd = Math.max(0, s.dashCd - dt);

        // Move player
        let mx = 0;
        let my = 0;
        if (s.keys.has('KeyA') || s.keys.has('ArrowLeft')) mx -= 1;
        if (s.keys.has('KeyD') || s.keys.has('ArrowRight')) mx += 1;
        if (s.keys.has('KeyW') || s.keys.has('ArrowUp')) my -= 1;
        if (s.keys.has('KeyS') || s.keys.has('ArrowDown')) my += 1;
        const spd = s.dashTimer > 0 ? 0.85 : 0.48;
        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          s.px = Math.max(0.03, Math.min(0.97, s.px + (mx / len) * spd * dt));
          s.py = Math.max(0.04, Math.min(0.96, s.py + (my / len) * spd * dt));
        } else if (s.dragging) {
          s.px += (s.pointerX - s.px) * Math.min(1, dt * 11);
          s.py += (s.pointerY - s.py) * Math.min(1, dt * 11);
        }

        // Spawn orbs
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const side = Math.floor(Math.random() * 4);
          let sx = Math.random();
          let sy = Math.random();
          if (side === 0) sy = -0.05;
          if (side === 1) sy = 1.05;
          if (side === 2) sx = -0.05;
          if (side === 3) sx = 1.05;
          const dx = s.px - sx;
          const dy = s.py - sy;
          const len = Math.max(0.01, Math.hypot(dx, dy));
          const roll = Math.random();
          const kind = roll > 0.82 ? 'purple' : roll > 0.45 ? 'red' : 'blue';
          const bSpd = (kind === 'purple' ? 0.24 : kind === 'red' ? 0.34 : 0.29) + Math.min(0.22, tier * 0.03);
          s.hazards.push({
            x: sx,
            y: sy,
            vx: (dx / len) * bSpd,
            vy: (dy / len) * bSpd,
            r: kind === 'purple' ? 28 : kind === 'red' ? 16 : 14,
            color: kind === 'purple' ? '#a855f7' : kind === 'red' ? '#ef4444' : '#38bdf8',
            kind,
          });
          s.spawnTimer = Math.max(0.2, 0.72 - tier * 0.065);
        }

        // Spawn Malevolent Shrine slash lines
        s.slashTimer -= dt;
        if (s.slashTimer <= 0) {
          s.slashes.push({ y: 0.12 + Math.random() * 0.76, warn: 0.85, active: 0.28, color: '#ef4444' });
          s.slashTimer = Math.max(1.3, 3.8 - tier * 0.32);
        }

        // Update hazards & check collision
        const pPxX = s.px * w;
        const pPxY = s.py * h;
        const pR = 13 * scale;
        const invuln = s.dashTimer > 0;

        for (let i = s.hazards.length - 1; i >= 0; i--) {
          const hz = s.hazards[i];
          hz.x += hz.vx * dt;
          hz.y += hz.vy * dt;
          if (hz.x < -0.15 || hz.x > 1.15 || hz.y < -0.15 || hz.y > 1.15) {
            s.hazards.splice(i, 1);
            continue;
          }
          if (!invuln) {
            const dist = Math.hypot(hz.x * w - pPxX, hz.y * h - pPxY);
            if (dist < hz.r * scale + pR * 0.8) {
              endGame();
              break;
            }
          }
        }

        for (let i = s.slashes.length - 1; i >= 0; i--) {
          const sl = s.slashes[i];
          if (sl.warn > 0) {
            sl.warn -= dt;
            if (sl.warn <= 0) arcadeSfx.slash();
          } else {
            sl.active -= dt;
            if (!invuln && Math.abs(s.py - sl.y) < 0.028) {
              endGame();
              break;
            }
            if (sl.active <= 0) s.slashes.splice(i, 1);
          }
        }

        hudTick += dt;
        if (hudTick >= 0.12) {
          hudTick = 0;
          syncHud();
        }
      }

      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 50);

      ctx.save();
      if (s.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      ctx.fillStyle = '#070912';
      ctx.fillRect(-20, -20, w + 40, h + 40);

      // Subtle grid
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo((w * i) / 8, 0);
        ctx.lineTo((w * i) / 8, h);
        ctx.stroke();
      }
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (h * i) / 5);
        ctx.lineTo(w, (h * i) / 5);
        ctx.stroke();
      }

      // Shrine slash lines
      for (const sl of s.slashes) {
        const y = sl.y * h;
        if (sl.warn > 0) {
          ctx.strokeStyle = `rgba(248, 113, 113, ${0.35 + Math.sin(now * 0.03) * 0.25})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
          ctx.fillRect(0, y - 9 * scale, w, 18 * scale);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, y - 3 * scale, w, 6 * scale);
        }
      }

      // Energy hazards
      for (const hz of s.hazards) {
        const hx = hz.x * w;
        const hy = hz.y * h;
        const r = hz.r * scale;
        ctx.beginPath();
        ctx.arc(hx, hy, r * 1.45, 0, Math.PI * 2);
        ctx.fillStyle = `${hz.color}33`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        ctx.fillStyle = hz.color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Player sorcerer core
      const px = s.px * w;
      const py = s.py * h;
      const pr = 14 * scale;
      ctx.beginPath();
      ctx.arc(px, py, pr * (s.dashTimer > 0 ? 1.8 : 1.35), 0, Math.PI * 2);
      ctx.fillStyle = s.dashTimer > 0 ? 'rgba(56, 189, 248, 0.5)' : 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = s.dashTimer > 0 ? '#38bdf8' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.restore();
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPtrDown);
      canvas.removeEventListener('pointermove', onPtrMove);
      window.removeEventListener('pointerup', onPtrUp);
    };
  }, [endGame, syncHud]);

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-4 font-mono-tabular">
          <span className="text-slate-400">TIME <strong className="ml-1 text-base text-white">{hud.survived}s</strong></span>
          <span className="text-slate-400">SCORE <strong className="ml-1 text-purple-300">{hud.score}</strong></span>
          <span className="text-slate-400">TIER <strong className="ml-1 text-amber-300">{hud.tier}</strong></span>
          <span className={hud.dashReady ? 'font-bold text-sky-300' : 'text-slate-500'}>
            [SPACE] DASH {hud.dashReady ? 'READY' : 'CD'}
          </span>
        </div>
        <div className="font-mono-tabular text-slate-400">
          BEST <strong className="text-purple-300">{scores.dodgeBestSec}s</strong>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <canvas ref={canvasRef} className="h-full min-h-[420px] w-full touch-none select-none block" />
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/75 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-500/20 text-purple-400">
              <ShieldAlert className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black text-white">HOLLOW PURPLE DODGE</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                Move with <strong className="text-white">WASD / Arrows / Drag</strong> to survive Blue, Red, Hollow Purple orbs & Shrine slashes. Press <strong className="text-sky-300">Space</strong> to Blink-Dash!
              </p>
            </div>
            <button type="button" onClick={startGame} className="rounded-xl bg-purple-500 px-7 py-3 text-sm font-black text-white hover:bg-purple-400 cursor-pointer">
              Start Surviving
            </button>
          </div>
        )}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/82 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-purple-400 uppercase">Struck Down</div>
            <div className="font-display text-4xl font-black text-white font-mono-tabular">{hud.survived}s</div>
            <div className="text-sm text-slate-300 font-mono-tabular">
              Best: <strong className="text-purple-300">{Math.max(scores.dodgeBestSec, hud.survived)}s</strong>
            </div>
            <button type="button" onClick={startGame} className="flex items-center gap-2 rounded-xl bg-purple-500 px-6 py-2.5 text-sm font-black text-white hover:bg-purple-400 cursor-pointer">
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
