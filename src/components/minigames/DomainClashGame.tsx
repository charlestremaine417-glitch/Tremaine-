import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import {
  CLASH_DIFFICULTIES,
  CLASH_FIGHTERS,
  ClashDifficultyId,
  ClashFighter,
} from './domainClashData';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'READY_TO_OPEN' | 'CLASHING' | 'WIN' | 'LOSE';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

interface CrackMark {
  x: number;
  width: number;
  color: string;
  seed: number;
  alpha: number;
}

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

const TOTAL_FIGHTERS = CLASH_FIGHTERS.length;

export function DomainClashGame({ scores, onUpdateScores }: Props) {
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [difficultyId, setDifficultyId] = useState<ClashDifficultyId>('normal');
  const [playerFighterId, setPlayerFighterId] = useState<string>('gojo');
  const [rivalIdx, setRivalIdx] = useState<number>(14); // Sukuna default rival
  const [rushMode, setRushMode] = useState<boolean>(false);
  const [balance, setBalance] = useState(50);
  const [burstReady, setBurstReady] = useState(0);
  const [clicks, setClicks] = useState(0);
  const [winsRun, setWinsRun] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<Phase>('TITLE_MENU');
  const balRef = useRef(50);
  const burstRef = useRef(0);
  const diffRef = useRef<ClashDifficultyId>('normal');
  const rivalIdxRef = useRef(14);
  const playerIdRef = useRef('gojo');
  const rushRef = useRef(false);
  const shakeRef = useRef(0);
  const openProgressRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const ringsRef = useRef<ShockRing[]>([]);
  const cracksRef = useRef<CrackMark[]>([]);
  const flashRef = useRef(0);

  const getDiff = () => CLASH_DIFFICULTIES.find((d) => d.id === diffRef.current) ?? CLASH_DIFFICULTIES[1];
  const getPlayer = (): ClashFighter =>
    CLASH_FIGHTERS.find((f) => f.id === playerIdRef.current) ?? CLASH_FIGHTERS[13];
  const getRival = (): ClashFighter =>
    CLASH_FIGHTERS[rivalIdxRef.current] ?? CLASH_FIGHTERS[14];

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 260;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 2.5 + Math.random() * 4.5,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        color: i % 3 === 0 ? '#ffffff' : color,
      });
    }
    if (particlesRef.current.length > 160) {
      particlesRef.current.splice(0, particlesRef.current.length - 160);
    }
  }, []);

  const spawnShock = useCallback((x: number, y: number, color: string, maxR = 240) => {
    ringsRef.current.push({ x, y, r: 10, maxR, color, alpha: 0.95 });
    if (ringsRef.current.length > 18) ringsRef.current.shift();
  }, []);

  const spawnCrack = useCallback((x: number, color: string, width = 130) => {
    cracksRef.current.push({ x, width, color, seed: Math.random() * 100, alpha: 0.98 });
    if (cracksRef.current.length > 12) cracksRef.current.shift();
  }, []);

  const recordWin = useCallback(() => {
    const cleared = rushRef.current ? rivalIdxRef.current + 1 : Math.max(1, scores.clashBestRival);
    const nextPatch: Partial<MiniGameScores> = {};
    if (cleared > scores.clashBestRival) nextPatch.clashBestRival = cleared;
    if (diffRef.current === 'special-grade' && scores.clashBestDiff !== 'special-grade') {
      nextPatch.clashBestDiff = 'special-grade';
    } else if (!scores.clashBestDiff) {
      nextPatch.clashBestDiff = diffRef.current;
    }
    if (Object.keys(nextPatch).length > 0) {
      onUpdateScores(saveMiniGameScores(nextPatch));
    }
  }, [onUpdateScores, scores.clashBestDiff, scores.clashBestRival]);

  const openDomain = useCallback(() => {
    if (phaseRef.current !== 'READY_TO_OPEN') return;
    phaseRef.current = 'CLASHING';
    setPhase('CLASHING');
    openProgressRef.current = 0.08;
    balRef.current = 50;
    burstRef.current = 0;
    setBalance(50);
    setBurstReady(0);
    setClicks(0);
    shakeRef.current = 20;
    flashRef.current = 0.85;
    const p = getPlayer();
    const r = getRival();
    spawnShock(300, 210, p.color, 340);
    spawnShock(600, 210, r.color, 340);
    spawnBurst(450, 210, p.color, 26);
    spawnBurst(450, 210, r.color, 22);
    spawnCrack(450, p.color, 220);
    arcadeSfx.transform();
  }, [spawnBurst, spawnCrack, spawnShock]);

  const pushBeam = useCallback(() => {
    if (phaseRef.current !== 'CLASHING') return;
    const diff = getDiff();
    const p = getPlayer();
    balRef.current = Math.min(100, balRef.current + diff.playerPush);
    burstRef.current = Math.min(100, burstRef.current + diff.burstGain);
    setClicks((c) => c + 1);
    setBalance(balRef.current);
    setBurstReady(burstRef.current);
    const seamX = 90 + (balRef.current / 100) * 720;
    spawnBurst(seamX, 200 + (Math.random() - 0.5) * 100, p.color, 10);
    spawnShock(seamX, 200, p.color, 140);
    if (Math.random() < 0.35) spawnCrack(seamX, p.color, 90 + Math.random() * 60);
    shakeRef.current = Math.max(shakeRef.current, 10);
    arcadeSfx.hit(false);

    if (balRef.current >= 100) {
      phaseRef.current = 'WIN';
      setPhase('WIN');
      setWinsRun((w) => w + 1);
      shakeRef.current = 26;
      flashRef.current = 0.95;
      spawnShock(450, 200, p.color, 520);
      spawnShock(450, 200, '#ffffff', 380);
      spawnBurst(450, 200, p.color, 40);
      spawnCrack(450, p.color, 340);
      arcadeSfx.levelUp();
      recordWin();
    }
  }, [recordWin, spawnBurst, spawnCrack, spawnShock]);

  const fireBurst = useCallback(() => {
    if (phaseRef.current !== 'CLASHING' || burstRef.current < 100) return;
    const p = getPlayer();
    burstRef.current = 0;
    balRef.current = Math.min(100, balRef.current + 22);
    setBurstReady(0);
    setBalance(balRef.current);
    const seamX = 90 + (balRef.current / 100) * 720;
    spawnShock(seamX, 200, p.accent, 340);
    spawnShock(seamX, 200, '#ffffff', 240);
    spawnBurst(seamX, 200, p.accent, 32);
    spawnCrack(seamX, p.accent, 210);
    shakeRef.current = 22;
    flashRef.current = 0.72;
    arcadeSfx.beamFire();

    if (balRef.current >= 100) {
      phaseRef.current = 'WIN';
      setPhase('WIN');
      setWinsRun((w) => w + 1);
      recordWin();
      arcadeSfx.levelUp();
    }
  }, [recordWin, spawnBurst, spawnCrack, spawnShock]);

  const startStage = useCallback((idx: number, isRush: boolean) => {
    rushRef.current = isRush;
    setRushMode(isRush);
    rivalIdxRef.current = idx;
    setRivalIdx(idx);
    diffRef.current = difficultyId;
    playerIdRef.current = playerFighterId;
    balRef.current = 50;
    burstRef.current = 0;
    openProgressRef.current = 0;
    particlesRef.current = [];
    ringsRef.current = [];
    cracksRef.current = [];
    shakeRef.current = 0;
    flashRef.current = 0;
    setBalance(50);
    setBurstReady(0);
    setClicks(0);
    phaseRef.current = 'READY_TO_OPEN';
    setPhase('READY_TO_OPEN');
  }, [difficultyId, playerFighterId]);

  useEffect(() => {
    diffRef.current = difficultyId;
  }, [difficultyId]);
  useEffect(() => {
    playerIdRef.current = playerFighterId;
  }, [playerFighterId]);

  // Keyboard bindings: [R] spawn domain, [Space] clash mash, [E] burst
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyR' && phaseRef.current === 'READY_TO_OPEN') {
        e.preventDefault();
        openDomain();
      } else if (e.code === 'Space') {
        if (phaseRef.current === 'CLASHING') {
          e.preventDefault();
          pushBeam();
        } else if (phaseRef.current === 'READY_TO_OPEN') {
          e.preventDefault();
          openDomain();
        }
      } else if (e.code === 'KeyE' && phaseRef.current === 'CLASHING') {
        e.preventDefault();
        fireBurst();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fireBurst, openDomain, pushBeam]);

  // Physics + 2D Canvas Render Loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const W = 900;
    const H = 400;
    const GROUND_Y = 330;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now * 0.001;
      const p = getPlayer();
      const r = getRival();
      const diff = getDiff();

      if (phaseRef.current === 'CLASHING') {
        openProgressRef.current = Math.min(1, openProgressRef.current + dt * 2.4);
        const enemyPush = r.power * diff.enemyMult * (dt * 30);
        balRef.current = Math.max(0, balRef.current - enemyPush);
        setBalance(balRef.current);
        if (Math.random() < 0.35) {
          const seamX = 90 + (balRef.current / 100) * 720;
          particlesRef.current.push({
            x: seamX + (Math.random() - 0.5) * 16,
            y: 100 + Math.random() * 210,
            vx: (Math.random() - 0.5) * 180,
            vy: (Math.random() - 0.5) * 120,
            size: 3,
            life: 0.3,
            maxLife: 0.3,
            color: Math.random() < 0.5 ? p.color : r.color,
          });
        }
        if (balRef.current <= 0) {
          phaseRef.current = 'LOSE';
          setPhase('LOSE');
          shakeRef.current = 24;
          flashRef.current = 0.8;
          spawnShock(450, 200, r.color, 500);
          spawnCrack(450, r.color, 320);
          arcadeSfx.fail();
        }
      }

      shakeRef.current = Math.max(0, shakeRef.current - dt * 28);
      flashRef.current = Math.max(0, flashRef.current - dt * 2.6);

      // Update particles / shockwaves / cracks
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.life -= dt;
        pt.vy += 320 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.life <= 0) particlesRef.current.splice(i, 1);
      }
      for (let i = ringsRef.current.length - 1; i >= 0; i--) {
        const rg = ringsRef.current[i];
        rg.r += (rg.maxR - rg.r) * dt * 7.5 + 90 * dt;
        rg.alpha -= dt * 1.9;
        if (rg.alpha <= 0) ringsRef.current.splice(i, 1);
      }
      for (let i = cracksRef.current.length - 1; i >= 0; i--) {
        cracksRef.current[i].alpha -= dt * 0.14;
        if (cracksRef.current[i].alpha <= 0) cracksRef.current.splice(i, 1);
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.save();
        const sx = (Math.random() - 0.5) * shakeRef.current;
        const sy = (Math.random() - 0.5) * shakeRef.current * 0.7;
        ctx.translate(sx, sy);

        // Backdrop sky
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#05070e');
        sky.addColorStop(1, '#0f172a');
        ctx.fillStyle = sky;
        ctx.fillRect(-30, -30, W + 60, H + 60);

        const seamX = 90 + (balRef.current / 100) * 720;
        const openScale = phaseRef.current === 'READY_TO_OPEN' ? 0.12 : openProgressRef.current;

        // Dual Domain Domes!
        if (phaseRef.current !== 'TITLE_MENU') {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, seamX, GROUND_Y);
          ctx.clip();
          const lg = ctx.createRadialGradient(140, 210, 20, 220, 200, Math.max(80, 560 * openScale));
          lg.addColorStop(0, p.accent + '88');
          lg.addColorStop(0.55, p.color + '44');
          lg.addColorStop(1, '#05070e00');
          ctx.fillStyle = lg;
          ctx.fillRect(0, 0, W, GROUND_Y);
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.rect(seamX, 0, W - seamX, GROUND_Y);
          ctx.clip();
          const rg = ctx.createRadialGradient(W - 140, 210, 20, W - 220, 200, Math.max(80, 560 * openScale));
          rg.addColorStop(0, r.accent + '88');
          rg.addColorStop(0.55, r.color + '44');
          rg.addColorStop(1, '#05070e00');
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, W, GROUND_Y);
          ctx.restore();
        }

        // Ground deck
        ctx.fillStyle = '#090d16';
        ctx.fillRect(-30, GROUND_Y, W + 60, H - GROUND_Y + 40);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-30, GROUND_Y, W + 60, 3);

        // Ground Cracking Decals!
        for (const c of cracksRef.current) {
          ctx.save();
          ctx.globalAlpha = c.alpha;
          const hw = c.width * 0.5;
          const pts: Array<[number, number]> = [
            [c.x - hw, GROUND_Y + 2],
            [c.x - hw * 0.45, GROUND_Y + 12 + Math.sin(c.seed) * 5],
            [c.x - hw * 0.1, GROUND_Y + 22 + Math.cos(c.seed) * 6],
            [c.x + hw * 0.22, GROUND_Y + 14 + Math.sin(c.seed * 2) * 5],
            [c.x + hw * 0.6, GROUND_Y + 18 + Math.cos(c.seed * 1.5) * 4],
            [c.x + hw, GROUND_Y + 2],
          ];
          ctx.strokeStyle = '#02040a';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
          ctx.stroke();
          ctx.strokeStyle = c.color;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
          ctx.stroke();
          ctx.restore();
        }

        // Stylized Fighter Silhouettes
        const drawSil = (x: number, facing: number, fighter: ClashFighter, isWinner: boolean) => {
          ctx.save();
          ctx.translate(x, GROUND_Y);
          const bob = Math.sin(t * 7 + facing) * 3;
          ctx.shadowColor = fighter.color;
          ctx.shadowBlur = isWinner ? 32 : 18;
          // Aura
          ctx.fillStyle = fighter.color + '33';
          ctx.beginPath();
          ctx.ellipse(0, -56 + bob, 38, 58, 0, 0, Math.PI * 2);
          ctx.fill();
          // Torso
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = fighter.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-18, -74 + bob, 36, 48, 8);
          ctx.fill();
          ctx.stroke();
          // Legs
          ctx.fillRect(-15, -28 + bob, 11, 28);
          ctx.fillRect(4, -28 + bob, 11, 28);
          // Head
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(0, -88 + bob, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Glowing eye slash
          ctx.fillStyle = fighter.color;
          ctx.fillRect(facing > 0 ? 3 : -11, -92 + bob, 8, 4);
          // Extended energy hand
          ctx.strokeStyle = fighter.color;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(facing * 12, -60 + bob);
          ctx.lineTo(facing * 42, -64 + bob);
          ctx.stroke();
          ctx.restore();
        };

        drawSil(120, 1, p, phaseRef.current === 'WIN');
        drawSil(W - 120, -1, r, phaseRef.current === 'LOSE');

        // Clash Seam Lightning Column
        if (phaseRef.current === 'CLASHING') {
          ctx.save();
          ctx.shadowColor = '#ffffff';
          ctx.shadowBlur = 24;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 6 + Math.sin(t * 40) * 2;
          ctx.beginPath();
          for (let y = 0; y <= GROUND_Y; y += 22) {
            const jx = seamX + Math.sin(y * 0.08 + t * 38) * 10;
            if (y === 0) ctx.moveTo(jx, y);
            else ctx.lineTo(jx, y);
          }
          ctx.stroke();

          // Horizontal Domain Beam Cores
          const bGradL = ctx.createLinearGradient(160, 0, seamX, 0);
          bGradL.addColorStop(0, p.color);
          bGradL.addColorStop(1, '#ffffff');
          ctx.fillStyle = bGradL;
          ctx.fillRect(160, 248, Math.max(0, seamX - 160), 22);

          const bGradR = ctx.createLinearGradient(W - 160, 0, seamX, 0);
          bGradR.addColorStop(0, r.color);
          bGradR.addColorStop(1, '#ffffff');
          ctx.fillStyle = bGradR;
          ctx.fillRect(seamX, 248, Math.max(0, W - 160 - seamX), 22);
          ctx.restore();
        }

        // Shockwave Rings
        for (const rg of ringsRef.current) {
          ctx.save();
          ctx.globalAlpha = rg.alpha;
          ctx.strokeStyle = rg.color;
          ctx.lineWidth = 5 * rg.alpha + 1;
          ctx.beginPath();
          ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Sparks
        for (const pt of particlesRef.current) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (flashRef.current > 0.01) {
          ctx.fillStyle = `rgba(255,255,255,${flashRef.current * 0.45})`;
          ctx.fillRect(-30, -30, W + 60, H + 60);
        }

        ctx.restore();
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const player = getPlayer();
  const rival = getRival();
  const diff = CLASH_DIFFICULTIES.find((d) => d.id === difficultyId) ?? CLASH_DIFFICULTIES[1];

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
          <span style={{ color: player.color }} className="font-black">
            YOU: {player.name}
          </span>
          <span className="text-slate-500">VS</span>
          <span style={{ color: rival.color }} className="font-black">
            {rushMode ? `${rivalIdx + 1}/${TOTAL_FIGHTERS} ` : ''}
            {rival.name}
          </span>
          <span
            className="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950"
            style={{ backgroundColor: diff.color }}
          >
            {diff.short}
          </span>
          <span className="text-slate-400">
            SURGES <strong className="text-sky-300">{clicks}</strong>
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono-tabular text-slate-400">
          {phase !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={() => {
                phaseRef.current = 'TITLE_MENU';
                setPhase('TITLE_MENU');
              }}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              Change Fighter / Mode
            </button>
          )}
          <span>
            BEST <strong className="text-amber-300">{scores.clashBestRival}/{TOTAL_FIGHTERS}</strong>
          </span>
        </div>
      </div>

      {/* Main Arena */}
      <div
        onPointerDown={() => {
          if (phaseRef.current === 'CLASHING') pushBeam();
        }}
        className="relative flex flex-1 min-h-[430px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 select-none touch-none"
      >
        <canvas
          ref={canvasRef}
          width={900}
          height={400}
          className="h-full w-full flex-1 object-cover"
        />

        {/* Tug-of-War Bar Overlay during Clash */}
        {(phase === 'READY_TO_OPEN' || phase === 'CLASHING') && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-col items-center gap-1.5 px-4">
            <div className="flex w-full max-w-2xl justify-between text-[11px] font-black uppercase tracking-wider drop-shadow">
              <span style={{ color: player.color }}>
                {player.domainName} ({Math.round(balance)}%)
              </span>
              <span style={{ color: rival.color }}>
                {rival.domainName} ({Math.round(100 - balance)}%)
              </span>
            </div>
            <div className="relative h-5 w-full max-w-2xl overflow-hidden rounded-full border border-white/30 bg-slate-950/85">
              <div
                className="h-full transition-[width] duration-75"
                style={{ width: `${balance}%`, backgroundColor: player.color }}
              />
              <div
                className="absolute inset-y-0 right-0 transition-[width] duration-75"
                style={{ width: `${100 - balance}%`, backgroundColor: rival.color }}
              />
              <div
                className="absolute inset-y-0 w-2 -translate-x-1/2 bg-white shadow-[0_0_16px_#ffffff]"
                style={{ left: `${balance}%` }}
              />
            </div>
          </div>
        )}

        {/* READY TO OPEN: Press [R] to spawn your Domain! */}
        {phase === 'READY_TO_OPEN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/55 p-5 text-center">
            <div className="text-xs font-black uppercase tracking-[0.22em]" style={{ color: rival.color }}>
              {rival.name} is opening {rival.domainName}!
            </div>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                openDomain();
              }}
              className="flex items-center gap-2 rounded-2xl border-2 border-white px-8 py-4 font-display text-2xl font-black text-slate-950 shadow-2xl transition-transform active:scale-95 cursor-pointer"
              style={{ backgroundColor: player.color }}
            >
              <Sparkles className="h-6 w-6" />
              PRESS [R] TO SPAWN DOMAIN
            </button>
            <p className="text-xs font-bold text-slate-200">
              Then mash <strong className="text-white">SPACE</strong> or <strong className="text-white">TAP ANYWHERE</strong> on screen to win!
            </p>
          </div>
        )}

        {/* CLASHING Bottom Action Row */}
        {phase === 'CLASHING' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-wrap items-center justify-center gap-2.5 px-3">
            <div className="rounded-xl border border-white/25 bg-slate-950/75 px-4 py-2 text-xs font-black text-white">
              TAP SCREEN / MASH [SPACE]
            </div>
            <button
              type="button"
              disabled={burstReady < 100}
              onPointerDown={(e) => {
                e.stopPropagation();
                fireBurst();
              }}
              className={`pointer-events-auto flex items-center gap-1.5 rounded-xl border-2 px-5 py-2 text-xs font-black transition-all cursor-pointer ${
                burstReady >= 100
                  ? 'border-amber-200 bg-amber-400 text-slate-950 animate-pulse'
                  : 'border-slate-700 bg-slate-900/85 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Zap className="h-4 w-4" />
              [E] BURST {Math.round(burstReady)}%
            </button>
          </div>
        )}

        {/* TITLE MENU: Difficulty + Pick Your Character + Pick Rival (25 Fighters!) */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col gap-3 overflow-y-auto bg-slate-950/92 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
                  <Flame className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-black text-white leading-none">
                    DOMAIN CLASH 2D ({TOTAL_FIGHTERS} FIGHTERS)
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Press <strong className="text-white">[R]</strong> to spawn your domain, then mash <strong className="text-white">Space / Tap Screen</strong> to shatter your rival!
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {CLASH_DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficultyId(d.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-black transition-all cursor-pointer ${
                      difficultyId === d.id
                        ? 'border-white text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                    style={difficultyId === d.id ? { backgroundColor: d.color } : undefined}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Your Fighter */}
            <div>
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-sky-300">
                1. Pick Your Fighter
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
                {CLASH_FIGHTERS.map((f) => {
                  const active = playerFighterId === f.id;
                  return (
                    <button
                      key={`p-${f.id}`}
                      type="button"
                      onClick={() => setPlayerFighterId(f.id)}
                      className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-black transition-all cursor-pointer ${
                        active
                          ? 'border-white text-slate-950 shadow-md'
                          : 'border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-600'
                      }`}
                      style={active ? { backgroundColor: f.color } : undefined}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rival Picker */}
            <div>
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-rose-300">
                2. Pick Rival To Clash ({TOTAL_FIGHTERS} Opponents)
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
                {CLASH_FIGHTERS.map((f, idx) => {
                  const active = rivalIdx === idx;
                  return (
                    <button
                      key={`r-${f.id}`}
                      type="button"
                      onClick={() => setRivalIdx(idx)}
                      className={`flex flex-col rounded-lg border px-2.5 py-1.5 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-white bg-slate-800 ring-1 ring-white/60'
                          : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                      }`}
                    >
                      <span className="text-[11px] font-black" style={{ color: f.color }}>
                        {f.name}
                      </span>
                      <span className="truncate text-[9px] text-slate-400">
                        {f.domainName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => startStage(rivalIdx, false)}
                className="rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                Clash vs {CLASH_FIGHTERS[rivalIdx].name}
              </button>
              <button
                type="button"
                onClick={() => {
                  setWinsRun(0);
                  startStage(0, true);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-rose-500 px-6 py-2.5 text-sm font-black text-white hover:bg-rose-400 cursor-pointer"
              >
                <Trophy className="h-4 w-4" />
                {TOTAL_FIGHTERS}-Rival Gauntlet Rush
              </button>
            </div>
          </div>
        )}

        {phase === 'WIN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/80 p-6 text-center">
            <div className="text-xs font-black tracking-widest text-emerald-400 uppercase">
              Barrier Shattered! ({diff.label})
            </div>
            <div className="font-display text-4xl font-black text-white">
              YOU BEAT {rival.name.toUpperCase()}
            </div>
            <div className="text-xs text-slate-300">
              {player.domainName} crushed {rival.domainName} · Run Wins: {winsRun}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {rushMode && rivalIdx < TOTAL_FIGHTERS - 1 ? (
                <button
                  type="button"
                  onClick={() => startStage(rivalIdx + 1, true)}
                  className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  Next Rival: {CLASH_FIGHTERS[rivalIdx + 1].name}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startStage((rivalIdx + 1) % TOTAL_FIGHTERS, false)}
                  className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  Next: {CLASH_FIGHTERS[(rivalIdx + 1) % TOTAL_FIGHTERS].name}
                </button>
              )}
              <button
                type="button"
                onClick={() => startStage(rivalIdx, rushMode)}
                className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-black text-white hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Rematch
              </button>
            </div>
          </div>
        )}

        {phase === 'LOSE' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/80 p-6 text-center">
            <div className="text-xs font-black tracking-widest text-rose-400 uppercase">
              Domain Overwhelmed
            </div>
            <div className="font-display text-4xl font-black text-white">
              {rival.name} Won
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startStage(rivalIdx, rushMode)}
                className="flex items-center gap-2 rounded-xl bg-rose-500 px-6 py-2.5 text-sm font-black text-white hover:bg-rose-400 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Rematch
              </button>
              <button
                type="button"
                onClick={() => {
                  phaseRef.current = 'TITLE_MENU';
                  setPhase('TITLE_MENU');
                }}
                className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-black text-white hover:bg-slate-700 cursor-pointer"
              >
                Change Mode / Rival
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
