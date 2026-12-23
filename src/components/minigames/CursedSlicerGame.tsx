import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Swords } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type ItemKind = 'spirit' | 'special' | 'finger' | 'bomb' | 'heart';

interface SliceItem {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vrot: number;
  sliced: boolean;
}

interface Half {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  side: -1 | 1;
  color: string;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

export function CursedSlicerGame({ scores, onUpdateScores }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [hud, setHud] = useState({ score: 0, lives: 3, combo: 0, bestCombo: 0, wave: 1 });

  const stateRef = useRef({
    phase: 'TITLE_MENU' as Phase,
    score: 0,
    lives: 3,
    combo: 0,
    runBestCombo: 0,
    comboTimer: 0,
    wave: 1,
    elapsed: 0,
    spawnTimer: 0.7,
    nextId: 1,
    items: [] as SliceItem[],
    halves: [] as Half[],
    particles: [] as Particle[],
    popups: [] as Popup[],
    trail: [] as Array<{ x: number; y: number; life: number }>,
    pointerDown: false,
    lastPx: 0,
    lastPy: 0,
    shake: 0,
    flash: 0,
    slowMo: 0,
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      score: s.score,
      lives: s.lives,
      combo: s.combo,
      bestCombo: s.runBestCombo,
      wave: s.wave,
    });
  }, []);

  const finishGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'GAME_OVER';
    setPhase('GAME_OVER');
    arcadeSfx.fail();
    const patch: Partial<MiniGameScores> = {};
    if (s.score > scores.slashBestScore) patch.slashBestScore = s.score;
    if (s.runBestCombo > scores.slashBestCombo) patch.slashBestCombo = s.runBestCombo;
    if (Object.keys(patch).length > 0) {
      onUpdateScores(saveMiniGameScores(patch));
    }
    syncHud();
  }, [onUpdateScores, scores.slashBestCombo, scores.slashBestScore, syncHud]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.score = 0;
    s.lives = 3;
    s.combo = 0;
    s.runBestCombo = 0;
    s.comboTimer = 0;
    s.wave = 1;
    s.elapsed = 0;
    s.spawnTimer = 0.45;
    s.items = [];
    s.halves = [];
    s.particles = [];
    s.popups = [];
    s.trail = [];
    s.shake = 0;
    s.flash = 0;
    s.slowMo = 0;
    setPhase('PLAYING');
    arcadeSfx.click();
    syncHud();
  }, [syncHud]);

  const spawnBurst = (x: number, y: number, color: string, count: number) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 280;
      s.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        color,
        size: 2.5 + Math.random() * 4,
        life: 0.4 + Math.random() * 0.28,
      });
    }
  };

  const sliceItem = useCallback(
    (item: SliceItem) => {
      const s = stateRef.current;
      if (item.sliced) return;
      item.sliced = true;

      if (item.kind === 'bomb') {
        s.combo = 0;
        s.lives -= 1;
        s.shake = 18;
        s.flash = 0.35;
        arcadeSfx.hit(true);
        spawnBurst(item.x, item.y, '#ef4444', 24);
        s.popups.push({ x: item.x, y: item.y, text: 'CURSED BOMB!', color: '#f87171', life: 0.85 });
        if (s.lives <= 0) {
          finishGame();
        } else {
          syncHud();
        }
        return;
      }

      s.combo += 1;
      s.comboTimer = 0.85;
      if (s.combo > s.runBestCombo) s.runBestCombo = s.combo;
      const mult = Math.min(4, 1 + Math.floor(s.combo / 4) * 0.5);

      let pts = 100;
      let color = '#818cf8';
      let label = `+${Math.round(100 * mult)}`;

      if (item.kind === 'special') {
        pts = 180;
        color = '#c084fc';
        label = `GRADE 1 +${Math.round(pts * mult)}`;
      } else if (item.kind === 'finger') {
        pts = 300;
        color = '#facc15';
        s.slowMo = 1.6;
        label = `FINGER +${Math.round(pts * mult)}`;
        arcadeSfx.coin();
      } else if (item.kind === 'heart') {
        pts = 150;
        color = '#34d399';
        if (s.lives < 3) {
          s.lives += 1;
          label = '+1 LIFE!';
        } else {
          label = `+${Math.round(pts * mult)}`;
        }
        arcadeSfx.levelUp();
      }

      s.score += Math.round(pts * mult);
      if (item.kind !== 'finger' && item.kind !== 'heart') {
        arcadeSfx.slash();
      }
      s.shake = Math.max(s.shake, item.kind === 'finger' ? 10 : 5);
      spawnBurst(item.x, item.y, color, item.kind === 'finger' ? 22 : 14);

      s.halves.push(
        {
          x: item.x - 8,
          y: item.y,
          vx: item.vx - 110,
          vy: item.vy - 90,
          r: item.r,
          rot: item.rot,
          side: -1,
          color,
          life: 0.75,
        },
        {
          x: item.x + 8,
          y: item.y,
          vx: item.vx + 110,
          vy: item.vy - 90,
          r: item.r,
          rot: item.rot,
          side: 1,
          color,
          life: 0.75,
        }
      );

      s.popups.push({
        x: item.x,
        y: item.y - 12,
        text: s.combo >= 3 ? `${label} · ${s.combo}x` : label,
        color,
        life: 0.72,
      });
      syncHud();
    },
    [finishGame, syncHud]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const toCanvasCoords = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / Math.max(1, rect.width);
      return {
        x: (e.clientX - rect.left) * dpr,
        y: (e.clientY - rect.top) * dpr,
      };
    };

    const segHitsCircle = (x1: number, y1: number, x2: number, y2: number, cx: number, cy: number, r: number) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1) return Math.hypot(cx - x1, cy - y1) <= r + 18;
      const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq));
      const nx = x1 + t * dx;
      const ny = y1 + t * dy;
      return Math.hypot(cx - nx, cy - ny) <= r + 14;
    };

    const onDown = (e: PointerEvent) => {
      const s = stateRef.current;
      if (s.phase !== 'PLAYING') return;
      const pt = toCanvasCoords(e);
      s.pointerDown = true;
      s.lastPx = pt.x;
      s.lastPy = pt.y;
      s.trail.push({ x: pt.x, y: pt.y, life: 0.16 });
      for (const item of s.items) {
        if (!item.sliced && Math.hypot(item.x - pt.x, item.y - pt.y) <= item.r + 22) {
          sliceItem(item);
        }
      }
    };

    const onMove = (e: PointerEvent) => {
      const s = stateRef.current;
      if (!s.pointerDown || s.phase !== 'PLAYING') return;
      const pt = toCanvasCoords(e);
      s.trail.push({ x: pt.x, y: pt.y, life: 0.18 });
      for (const item of s.items) {
        if (!item.sliced && segHitsCircle(s.lastPx, s.lastPy, pt.x, pt.y, item.x, item.y, item.r)) {
          sliceItem(item);
        }
      }
      s.lastPx = pt.x;
      s.lastPy = pt.y;
    };

    const onUp = () => {
      stateRef.current.pointerDown = false;
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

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
      const timeScale = s.slowMo > 0 ? 0.52 : 1;
      const dt = rawDt * timeScale;
      if (s.slowMo > 0) s.slowMo = Math.max(0, s.slowMo - rawDt);

      const w = canvas.width;
      const h = canvas.height;
      const gravity = h * 0.92;

      if (s.phase === 'PLAYING') {
        s.elapsed += rawDt;
        s.wave = 1 + Math.floor(s.elapsed / 14);
        if (s.comboTimer > 0) {
          s.comboTimer -= rawDt;
          if (s.comboTimer <= 0 && s.combo > 0) {
            s.combo = 0;
            syncHud();
          }
        }
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const burst = Math.min(4, 1 + Math.floor(Math.random() * (1 + s.wave * 0.55)));
          for (let i = 0; i < burst; i++) {
            const roll = Math.random();
            let kind: ItemKind = 'spirit';
            if (roll > 0.94 && s.lives < 3) kind = 'heart';
            else if (roll > 0.87) kind = 'finger';
            else if (roll > 0.72) kind = 'bomb';
            else if (roll > 0.5) kind = 'special';

            const spawnX = w * (0.14 + Math.random() * 0.72);
            const targetX = w * (0.2 + Math.random() * 0.6);
            const flightSpeed = Math.sqrt(2 * gravity * h * (0.64 + Math.random() * 0.24));
            s.items.push({
              id: s.nextId++,
              kind,
              x: spawnX,
              y: h + 46,
              vx: (targetX - spawnX) * 0.85,
              vy: -flightSpeed,
              r: kind === 'finger' ? 28 : kind === 'bomb' ? 32 : 34,
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 4.5,
              sliced: false,
            });
          }
          s.spawnTimer = Math.max(0.65, 1.48 - s.wave * 0.11);
        }
      }

      for (let i = s.items.length - 1; i >= 0; i--) {
        const it = s.items[i];
        it.vy += gravity * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;
        if (it.sliced) {
          s.items.splice(i, 1);
          continue;
        }
        if (it.y > h + 90 && it.vy > 0) {
          if (s.phase === 'PLAYING' && (it.kind === 'spirit' || it.kind === 'special')) {
            s.combo = 0;
            s.lives -= 1;
            s.popups.push({ x: Math.max(60, Math.min(w - 60, it.x)), y: h - 36, text: 'MISSED', color: '#fb7185', life: 0.55 });
            if (s.lives <= 0) {
              s.items.splice(i, 1);
              finishGame();
              continue;
            }
            syncHud();
          }
          s.items.splice(i, 1);
        }
      }

      for (let i = s.halves.length - 1; i >= 0; i--) {
        const hf = s.halves[i];
        hf.vy += gravity * dt;
        hf.x += hf.vx * dt;
        hf.y += hf.vy * dt;
        hf.rot += hf.side * 3.5 * dt;
        hf.life -= rawDt;
        if (hf.life <= 0) s.halves.splice(i, 1);
      }

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= rawDt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.popups.length - 1; i >= 0; i--) {
        s.popups[i].y -= 48 * rawDt;
        s.popups[i].life -= rawDt;
        if (s.popups[i].life <= 0) s.popups.splice(i, 1);
      }

      for (let i = s.trail.length - 1; i >= 0; i--) {
        s.trail[i].life -= rawDt;
        if (s.trail[i].life <= 0) s.trail.splice(i, 1);
      }

      if (s.shake > 0) s.shake = Math.max(0, s.shake - rawDt * 48);
      if (s.flash > 0) s.flash = Math.max(0, s.flash - rawDt * 1.6);

      // Draw
      ctx.save();
      if (s.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, s.slowMo > 0 ? '#1c1208' : '#090b12');
      bg.addColorStop(1, s.slowMo > 0 ? '#311a08' : '#140f1e');
      ctx.fillStyle = bg;
      ctx.fillRect(-30, -30, w + 60, h + 60);

      // Draw sliced halves
      for (const hf of s.halves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, hf.life / 0.75);
        ctx.translate(hf.x, hf.y);
        ctx.rotate(hf.rot);
        ctx.fillStyle = hf.color;
        ctx.beginPath();
        ctx.arc(0, 0, hf.r * 0.9, hf.side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, hf.side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Draw flying targets
      for (const it of s.items) {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);

        if (it.kind === 'bomb') {
          // Spiked cursed bomb
          ctx.fillStyle = '#1f2937';
          ctx.beginPath();
          ctx.arc(0, 0, it.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 4;
          ctx.stroke();
          for (let a = 0; a < 8; a++) {
            const ang = (a * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * (it.r - 2), Math.sin(ang) * (it.r - 2));
            ctx.lineTo(Math.cos(ang) * (it.r + 10), Math.sin(ang) * (it.r + 10));
            ctx.stroke();
          }
          ctx.fillStyle = '#ef4444';
          ctx.font = '900 26px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', 0, 1);
        } else if (it.kind === 'finger') {
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.roundRect(-14, -30, 28, 60, 12);
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(-10, -24, 20, 14);
        } else if (it.kind === 'heart') {
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(0, 0, it.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#6ee7b7';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillStyle = '#ecfdf5';
          ctx.font = '900 28px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('+', 0, 1);
        } else {
          const isSpec = it.kind === 'special';
          ctx.fillStyle = isSpec ? '#9333ea' : '#4f46e5';
          ctx.beginPath();
          ctx.arc(0, 0, it.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isSpec ? '#f0abfc' : '#a5b4fc';
          ctx.lineWidth = 3.5;
          ctx.stroke();
          // Glowing spirit eyes
          ctx.fillStyle = isSpec ? '#facc15' : '#e0e7ff';
          ctx.beginPath();
          ctx.ellipse(-10, -4, 6, 4, -0.2, 0, Math.PI * 2);
          ctx.ellipse(10, -4, 6, 4, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Particles
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life / 0.68);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Crimson slash trail
      if (s.trail.length > 1) {
        for (let i = 1; i < s.trail.length; i++) {
          const a = s.trail[i - 1];
          const b = s.trail[i];
          const alpha = Math.max(0, b.life / 0.18);
          ctx.strokeStyle = `rgba(248, 113, 113, ${alpha})`;
          ctx.lineWidth = Math.max(2, alpha * 14);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
          ctx.lineWidth = Math.max(1, alpha * 5);
          ctx.stroke();
        }
      }

      // Popups
      for (const pp of s.popups) {
        ctx.globalAlpha = Math.max(0, pp.life / 0.75);
        ctx.font = '900 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#09090b';
        ctx.fillText(pp.text, pp.x + 2, pp.y + 2);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
      }
      ctx.globalAlpha = 1;

      if (s.flash > 0.01) {
        ctx.fillStyle = '#ef4444';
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
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [finishGame, sliceItem, syncHud]);

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
          <span className="text-slate-400">
            SCORE <strong className="ml-1 text-base text-white">{hud.score}</strong>
          </span>
          <span className="text-slate-400">
            COMBO <strong className="ml-1 text-base text-fuchsia-400">{hud.combo}x</strong>
          </span>
          <span className="text-slate-400">
            WAVE <strong className="ml-1 text-sky-300">{hud.wave}</strong>
          </span>
          <span className="text-slate-400">
            LIVES <strong className="ml-1 text-emerald-400">{'●'.repeat(hud.lives)}{'○'.repeat(Math.max(0, 3 - hud.lives))}</strong>
          </span>
        </div>
        <div className="font-mono-tabular text-slate-400">
          BEST <strong className="text-amber-300">{scores.slashBestScore}</strong> · MAX COMBO{' '}
          <strong className="text-fuchsia-400">{scores.slashBestCombo}x</strong>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <canvas
          ref={canvasRef}
          className="h-full min-h-[420px] w-full cursor-crosshair touch-none select-none block"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/70 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-fuchsia-500/20 text-fuchsia-400">
              <Swords className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black tracking-tight text-white">CURSED SLASH SLICER</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                Swipe or click to bisect <strong className="text-indigo-300">Cursed Spirits</strong> and golden{' '}
                <strong className="text-amber-300">Sukuna Fingers</strong> (slow-mo bonus). Avoid spiked{' '}
                <strong className="text-red-400">Red Bombs</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="rounded-xl bg-fuchsia-500 px-7 py-3 text-sm font-black text-white shadow-lg transition-transform hover:bg-fuchsia-400 active:scale-95 cursor-pointer"
            >
              Start Slicing
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/80 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-fuchsia-400 uppercase">Session Over</div>
            <div className="font-display text-4xl font-black text-white font-mono-tabular">{hud.score} PTS</div>
            <div className="flex items-center gap-6 text-sm text-slate-300 font-mono-tabular">
              <span>Best Combo: <strong className="text-fuchsia-400">{hud.bestCombo}x</strong></span>
              <span>Record: <strong className="text-amber-300">{Math.max(scores.slashBestScore, hud.score)}</strong></span>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="flex items-center gap-2 rounded-xl bg-fuchsia-500 px-6 py-2.5 text-sm font-black text-white hover:bg-fuchsia-400 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        )}

        {phase === 'PLAYING' && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Swipe / Click Spirits · Dodge Red Bombs
          </div>
        )}
      </div>
    </div>
  );
}
