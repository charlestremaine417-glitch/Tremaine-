import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, RotateCcw } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type OrbKind = 'gold' | 'moving' | 'core' | 'hakai';

interface Orb {
  id: number;
  kind: OrbKind;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  vx: number;
  vy: number;
  r: number; // base px radius (scaled in render)
  life: number;
  maxLife: number;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
}

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

export function KiTargetBlitzGame({ scores, onUpdateScores }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [hud, setHud] = useState({ score: 0, timeLeft: 30, combo: 0, hits: 0, shots: 0, accuracy: 100 });

  const stateRef = useRef({
    phase: 'TITLE_MENU' as Phase,
    score: 0,
    timeLeft: 30,
    combo: 0,
    hits: 0,
    shots: 0,
    nextId: 1,
    spawnTimer: 0.25,
    orbs: [] as Orb[],
    rings: [] as Ring[],
    popups: [] as Array<{ x: number; y: number; text: string; color: string; life: number }>,
    shake: 0,
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    const accuracy = s.shots > 0 ? Math.round((s.hits / s.shots) * 100) : 100;
    setHud({
      score: s.score,
      timeLeft: Math.ceil(s.timeLeft),
      combo: s.combo,
      hits: s.hits,
      shots: s.shots,
      accuracy,
    });
  }, []);

  const finishGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'GAME_OVER';
    setPhase('GAME_OVER');
    arcadeSfx.levelUp();
    const acc = s.shots > 0 ? Math.round((s.hits / s.shots) * 100) : 0;
    const patch: Partial<MiniGameScores> = {};
    if (s.score > scores.kiblitzBestScore) patch.kiblitzBestScore = s.score;
    if (acc > scores.kiblitzBestAccuracy) patch.kiblitzBestAccuracy = acc;
    if (Object.keys(patch).length > 0) {
      onUpdateScores(saveMiniGameScores(patch));
    }
    syncHud();
  }, [onUpdateScores, scores.kiblitzBestAccuracy, scores.kiblitzBestScore, syncHud]);

  const spawnOrb = useCallback(() => {
    const s = stateRef.current;
    const roll = Math.random();
    let kind: OrbKind = 'gold';
    if (roll > 0.86) kind = 'hakai';
    else if (roll > 0.72) kind = 'core';
    else if (roll > 0.44) kind = 'moving';

    const maxLife = kind === 'core' ? 1.55 : kind === 'hakai' ? 2.2 : kind === 'moving' ? 2.4 : 2.1;
    s.orbs.push({
      id: s.nextId++,
      kind,
      x: 0.1 + Math.random() * 0.8,
      y: 0.16 + Math.random() * 0.72,
      vx: kind === 'moving' ? (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.14) : 0,
      vy: kind === 'moving' ? (Math.random() - 0.5) * 0.12 : 0,
      r: kind === 'core' ? 26 : kind === 'hakai' ? 30 : 34,
      life: maxLife,
      maxLife,
    });
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.score = 0;
    s.timeLeft = 30;
    s.combo = 0;
    s.hits = 0;
    s.shots = 0;
    s.orbs = [];
    s.rings = [];
    s.popups = [];
    s.spawnTimer = 0.2;
    s.shake = 0;
    spawnOrb();
    spawnOrb();
    setPhase('PLAYING');
    arcadeSfx.click();
    syncHud();
  }, [spawnOrb, syncHud]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const onDown = (e: PointerEvent) => {
      const s = stateRef.current;
      if (s.phase !== 'PLAYING') return;
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / Math.max(1, rect.width);
      const px = (e.clientX - rect.left) * dpr;
      const py = (e.clientY - rect.top) * dpr;
      const scale = Math.min(canvas.width, canvas.height) / 560;
      s.shots += 1;

      let hitIdx = -1;
      for (let i = s.orbs.length - 1; i >= 0; i--) {
        const o = s.orbs[i];
        const ox = o.x * canvas.width;
        const oy = o.y * canvas.height;
        const lifeRatio = Math.max(0.45, o.life / o.maxLife);
        const rPx = o.kind === 'core' ? o.r * scale * lifeRatio + 10 : o.r * scale + 10;
        if (Math.hypot(px - ox, py - oy) <= rPx) {
          hitIdx = i;
          break;
        }
      }

      if (hitIdx >= 0) {
        const o = s.orbs[hitIdx];
        const ox = o.x * canvas.width;
        const oy = o.y * canvas.height;
        s.orbs.splice(hitIdx, 1);

        if (o.kind === 'hakai') {
          s.combo = 0;
          s.score = Math.max(0, s.score - 150);
          s.shake = 14;
          s.rings.push({ x: ox, y: oy, r: 16, color: '#ef4444', life: 0.35 });
          s.popups.push({ x: ox, y: oy, text: '-150 HAKAI', color: '#f87171', life: 0.65 });
          arcadeSfx.fail();
        } else {
          s.hits += 1;
          s.combo += 1;
          const mult = Math.min(5, 1 + Math.floor(s.combo / 4));
          const base = o.kind === 'core' ? 350 : o.kind === 'moving' ? 200 : 100;
          const pts = base * mult;
          s.score += pts;
          const color = o.kind === 'core' ? '#f87171' : o.kind === 'moving' ? '#38bdf8' : '#facc15';
          s.rings.push({ x: ox, y: oy, r: 14, color, life: 0.32 });
          s.popups.push({
            x: ox,
            y: oy - 10,
            text: mult > 1 ? `+${pts} x${mult}` : `+${pts}`,
            color,
            life: 0.58,
          });
          s.shake = Math.max(s.shake, o.kind === 'core' ? 7 : 3);
          arcadeSfx.kiBlast();
        }
      } else {
        s.combo = 0;
        s.rings.push({ x: px, y: py, r: 8, color: '#64748b', life: 0.22 });
        arcadeSfx.click();
      }
      syncHud();
    };

    canvas.addEventListener('pointerdown', onDown);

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
        s.timeLeft -= dt;
        hudTick += dt;
        if (hudTick >= 0.2) {
          hudTick = 0;
          syncHud();
        }
        if (s.timeLeft <= 0) {
          s.timeLeft = 0;
          finishGame();
        }

        s.spawnTimer -= dt;
        const maxOrbs = s.timeLeft < 10 ? 5 : 4;
        if (s.spawnTimer <= 0 && s.orbs.length < maxOrbs) {
          spawnOrb();
          s.spawnTimer = Math.max(0.38, 0.72 - (30 - s.timeLeft) * 0.01);
        }

        for (let i = s.orbs.length - 1; i >= 0; i--) {
          const o = s.orbs[i];
          o.life -= dt;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          if (o.x < 0.08 || o.x > 0.92) o.vx *= -1;
          if (o.y < 0.14 || o.y > 0.88) o.vy *= -1;
          if (o.life <= 0) s.orbs.splice(i, 1);
        }
      }

      for (let i = s.rings.length - 1; i >= 0; i--) {
        const r = s.rings[i];
        r.r += 190 * dt;
        r.life -= dt;
        if (r.life <= 0) s.rings.splice(i, 1);
      }

      for (let i = s.popups.length - 1; i >= 0; i--) {
        s.popups[i].y -= 42 * dt;
        s.popups[i].life -= dt;
        if (s.popups[i].life <= 0) s.popups.splice(i, 1);
      }

      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 42);

      ctx.save();
      if (s.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#05070c');
      ctx.fillStyle = bg;
      ctx.fillRect(-30, -30, w + 60, h + 60);

      // Subtle arena grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= 8; gx++) {
        ctx.beginPath();
        ctx.moveTo((w * gx) / 8, 0);
        ctx.lineTo((w * gx) / 8, h);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 5; gy++) {
        ctx.beginPath();
        ctx.moveTo(0, (h * gy) / 5);
        ctx.lineTo(w, (h * gy) / 5);
        ctx.stroke();
      }

      for (const o of s.orbs) {
        const ox = o.x * w;
        const oy = o.y * h;
        const ratio = Math.max(0.4, o.life / o.maxLife);
        const r = (o.kind === 'core' ? o.r * ratio : o.r) * scale;
        const mainColor =
          o.kind === 'hakai'
            ? '#a855f7'
            : o.kind === 'core'
            ? '#ef4444'
            : o.kind === 'moving'
            ? '#38bdf8'
            : '#facc15';

        ctx.beginPath();
        ctx.arc(ox, oy, r * 1.25, 0, Math.PI * 2);
        ctx.fillStyle = `${mainColor}28`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.fillStyle = o.kind === 'hakai' ? '#1e1b4b' : mainColor;
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = o.kind === 'hakai' ? '#e879f9' : '#ffffff';
        ctx.stroke();

        // Life arc
        ctx.beginPath();
        ctx.arc(ox, oy, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 3;
        ctx.stroke();

        if (o.kind === 'hakai') {
          ctx.fillStyle = '#f0abfc';
          ctx.font = `900 ${Math.round(r * 0.9)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', ox, oy + 1);
        }
      }

      for (const r of s.rings) {
        ctx.globalAlpha = Math.max(0, r.life / 0.35);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      for (const pp of s.popups) {
        ctx.globalAlpha = Math.max(0, pp.life / 0.65);
        ctx.font = '900 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#09090b';
        ctx.fillText(pp.text, pp.x + 2, pp.y + 2);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [finishGame, spawnOrb, syncHud]);

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
          <span className="text-slate-400">
            TIME <strong className={`ml-1 text-base ${hud.timeLeft <= 6 ? 'text-rose-400' : 'text-white'}`}>{hud.timeLeft}s</strong>
          </span>
          <span className="text-slate-400">
            SCORE <strong className="ml-1 text-base text-amber-300">{hud.score}</strong>
          </span>
          <span className="text-slate-400">
            COMBO <strong className="ml-1 text-sky-300">{hud.combo}</strong>
          </span>
          <span className="text-slate-400">
            ACC <strong className="ml-1 text-emerald-400">{hud.accuracy}%</strong>
          </span>
        </div>
        <div className="font-mono-tabular text-slate-400">
          BEST <strong className="text-amber-300">{scores.kiblitzBestScore}</strong> · BEST ACC{' '}
          <strong className="text-emerald-400">{scores.kiblitzBestAccuracy}%</strong>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <canvas
          ref={canvasRef}
          className="h-full min-h-[420px] w-full cursor-crosshair touch-none select-none block"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/75 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Crosshair className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black tracking-tight text-white">KI TARGET BLITZ</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                30-second aim rush! Blast <strong className="text-amber-300">Gold</strong>,{' '}
                <strong className="text-sky-300">Moving Blue</strong>, and shrinking{' '}
                <strong className="text-red-400">Red Cores</strong>. Do NOT shoot purple{' '}
                <strong className="text-fuchsia-300">Hakai Decoys</strong>!
              </p>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="rounded-xl bg-amber-400 px-7 py-3 text-sm font-black text-slate-950 shadow-lg hover:bg-amber-300 cursor-pointer"
            >
              Start 30s Blitz
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/82 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-amber-300 uppercase">Time Up</div>
            <div className="font-display text-4xl font-black text-white font-mono-tabular">{hud.score} PTS</div>
            <div className="flex items-center gap-6 text-sm text-slate-300 font-mono-tabular">
              <span>Hits: <strong className="text-white">{hud.hits}/{hud.shots}</strong></span>
              <span>Accuracy: <strong className="text-emerald-400">{hud.accuracy}%</strong></span>
              <span>Best: <strong className="text-amber-300">{Math.max(scores.kiblitzBestScore, hud.score)}</strong></span>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
