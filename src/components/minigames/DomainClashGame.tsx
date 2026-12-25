import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { hypeMusic } from '../../game/hypeMusic';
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
  isShard?: boolean;
  rot?: number;
  vrot?: number;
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
  const [rivalIdx, setRivalIdx] = useState<number>(14);
  const [rushMode, setRushMode] = useState<boolean>(false);
  const [balance, setBalance] = useState(50);
  const [burstReady, setBurstReady] = useState(0);
  const [clicks, setClicks] = useState(0);
  const [winsRun, setWinsRun] = useState(0);
  const [rivalAlert, setRivalAlert] = useState<'none' | 'telegraph' | 'surge' | 'overdrive'>('none');
  const [muted, setMuted] = useState(() => hypeMusic.isMuted());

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
  const tapTimesRef = useRef<number[]>([]);
  const surgeTimerRef = useRef(3.2);
  const surgeTelegraphRef = useRef(0);
  const surgeFlashTimerRef = useRef(0);
  const lastAlertRef = useRef<'none' | 'telegraph' | 'surge' | 'overdrive'>('none');

  const getDiff = () => CLASH_DIFFICULTIES.find((d) => d.id === diffRef.current) ?? CLASH_DIFFICULTIES[1];
  const getPlayer = (): ClashFighter =>
    CLASH_FIGHTERS.find((f) => f.id === playerIdRef.current) ?? CLASH_FIGHTERS[13];
  const getRival = (): ClashFighter =>
    CLASH_FIGHTERS[rivalIdxRef.current] ?? CLASH_FIGHTERS[14];

  useEffect(() => {
    return () => {
      hypeMusic.stop();
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    hypeMusic.setMuted(next);
  };

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 14, shards = false) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (shards ? 160 : 90) + Math.random() * (shards ? 360 : 260);
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (shards ? 110 : 40),
        size: shards ? 6 + Math.random() * 10 : 2.5 + Math.random() * 4.5,
        life: shards ? 1.15 : 0.45 + Math.random() * 0.3,
        maxLife: shards ? 1.15 : 0.75,
        color: i % 3 === 0 ? '#ffffff' : color,
        isShard: shards,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
    if (particlesRef.current.length > 180) {
      particlesRef.current.splice(0, particlesRef.current.length - 180);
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
    const diffOrder = ['easy', 'normal', 'hard', 'special-grade', 'calamity'];
    const curRank = diffOrder.indexOf(diffRef.current);
    const bestRank = diffOrder.indexOf(scores.clashBestDiff);
    if (curRank > bestRank) {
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
    tapTimesRef.current = [];
    const diff = getDiff();
    surgeTimerRef.current = diff.surgeInterval;
    surgeTelegraphRef.current = 0;
    surgeFlashTimerRef.current = 0;
    lastAlertRef.current = 'none';
    setRivalAlert('none');
    setBalance(50);
    setBurstReady(0);
    setClicks(0);
    shakeRef.current = 20;
    flashRef.current = 0.36;
    const p = getPlayer();
    const r = getRival();
    spawnShock(300, 210, p.color, 360);
    spawnShock(600, 210, r.color, 360);
    spawnBurst(450, 210, p.color, 26);
    spawnBurst(450, 210, r.color, 22);
    spawnCrack(450, p.color, 240);
    if (hypeMusic.hasCustomAudio()) {
      hypeMusic.startCustom((_s, isKick, isDrop) => {
        if (isKick && phaseRef.current === 'CLASHING') {
          shakeRef.current = Math.max(shakeRef.current, isDrop ? 16 : 8);
          if (isDrop) {
            const seamX = 90 + (balRef.current / 100) * 720;
            spawnShock(seamX, 200, p.color, 260);
          }
        }
      });
    } else {
      hypeMusic.startSynth('shibuya');
    }
    arcadeSfx.transform();
  }, [spawnBurst, spawnCrack, spawnShock]);

  const pushBeam = useCallback(() => {
    if (phaseRef.current !== 'CLASHING') return;
    const diff = getDiff();
    const p = getPlayer();
    const now = performance.now();
    tapTimesRef.current.push(now);
    tapTimesRef.current = tapTimesRef.current.filter((ts) => now - ts < 1000);
    balRef.current = Math.min(100, balRef.current + diff.playerPush);
    burstRef.current = Math.min(100, burstRef.current + diff.burstGain);
    setClicks((c) => c + 1);
    setBalance(balRef.current);
    setBurstReady(burstRef.current);
    const seamX = 90 + (balRef.current / 100) * 720;
    spawnBurst(seamX, 200 + (Math.random() - 0.5) * 100, p.color, 10);
    spawnShock(seamX, 200, p.color, 150);
    if (Math.random() < 0.35) spawnCrack(seamX, p.color, 95 + Math.random() * 65);
    shakeRef.current = Math.max(shakeRef.current, 11);
    arcadeSfx.hit(false);

    if (balRef.current >= 100) {
      hypeMusic.stop();
      phaseRef.current = 'WIN';
      setPhase('WIN');
      setWinsRun((w) => w + 1);
      shakeRef.current = 26;
      flashRef.current = 0.42;
      spawnShock(450, 200, p.color, 560);
      spawnShock(450, 200, '#ffffff', 420);
      spawnBurst(450, 200, p.color, 44, true);
      spawnCrack(450, p.color, 360);
      arcadeSfx.levelUp();
      recordWin();
    }
  }, [recordWin, spawnBurst, spawnCrack, spawnShock]);

  const fireBurst = useCallback(() => {
    if (phaseRef.current !== 'CLASHING' || burstRef.current < 100) return;
    const diff = getDiff();
    const p = getPlayer();
    burstRef.current = 0;
    // Bonus push when canceling an incoming Rival Surge!
    const counterBonus = surgeTelegraphRef.current > 0 ? 5 : 0;
    if (surgeTelegraphRef.current > 0) {
      surgeTelegraphRef.current = 0;
      surgeTimerRef.current = diff.surgeInterval;
    }
    balRef.current = Math.min(100, balRef.current + diff.burstPush + counterBonus);
    setBurstReady(0);
    setBalance(balRef.current);
    const seamX = 90 + (balRef.current / 100) * 720;
    spawnShock(seamX, 200, p.accent, 380);
    spawnShock(seamX, 200, '#ffffff', 260);
    spawnBurst(seamX, 200, p.accent, 32, true);
    spawnCrack(seamX, p.accent, 230);
    shakeRef.current = 22;
    flashRef.current = 0.34;
    arcadeSfx.beamFire();

    if (balRef.current >= 100) {
      hypeMusic.stop();
      phaseRef.current = 'WIN';
      setPhase('WIN');
      setWinsRun((w) => w + 1);
      recordWin();
      arcadeSfx.levelUp();
    }
  }, [recordWin, spawnBurst, spawnCrack, spawnShock]);

  const startStage = useCallback((idx: number, isRush: boolean) => {
    hypeMusic.stop();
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
    tapTimesRef.current = [];
    shakeRef.current = 0;
    flashRef.current = 0;
    surgeTelegraphRef.current = 0;
    surgeFlashTimerRef.current = 0;
    lastAlertRef.current = 'none';
    setRivalAlert('none');
    setBalance(50);
    setBurstReady(0);
    setClicks(0);
    phaseRef.current = 'READY_TO_OPEN';
    setPhase('READY_TO_OPEN');
  }, [difficultyId, playerFighterId]);

  useEffect(() => { diffRef.current = difficultyId; }, [difficultyId]);
  useEffect(() => { playerIdRef.current = playerFighterId; }, [playerFighterId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyR' && phaseRef.current === 'READY_TO_OPEN') {
        e.preventDefault();
        openDomain();
      } else if (e.code === 'Space') {
        if (phaseRef.current === 'CLASHING') { e.preventDefault(); pushBeam(); }
        else if (phaseRef.current === 'READY_TO_OPEN') { e.preventDefault(); openDomain(); }
      } else if (e.code === 'KeyE' && phaseRef.current === 'CLASHING') {
        e.preventDefault();
        fireBurst();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fireBurst, openDomain, pushBeam]);

  // High-Energy 2D Canvas Renderer with Speed Lines, Sigil Rings & Shattering Glass Shards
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
        const isOverdrive = balRef.current >= 68;
        const rushEscalation = rushRef.current ? 1 + Math.min(0.45, rivalIdxRef.current * 0.03) : 1;
        const enemyPush =
          r.power *
          diff.enemyMult *
          rushEscalation *
          (isOverdrive ? diff.overdriveMult : 1) *
          (dt * 30);
        balRef.current = Math.max(0, balRef.current - enemyPush);

        // Rival Counter-Surge cadence
        if (surgeFlashTimerRef.current > 0) {
          surgeFlashTimerRef.current = Math.max(0, surgeFlashTimerRef.current - dt);
        }
        if (surgeTelegraphRef.current > 0) {
          surgeTelegraphRef.current -= dt;
          if (surgeTelegraphRef.current <= 0) {
            // Unleash brutal Rival Counter-Surge!
            const surgeHit = diff.surgePower * (isOverdrive ? 1.15 : 1);
            balRef.current = Math.max(0, balRef.current - surgeHit);
            surgeFlashTimerRef.current = 0.72;
            surgeTimerRef.current = diff.surgeInterval;
            const sxPos = 90 + (balRef.current / 100) * 720;
            spawnShock(sxPos, 200, r.color, 340);
            spawnBurst(sxPos, 200, r.color, 22, true);
            spawnCrack(sxPos, r.color, 180);
            shakeRef.current = Math.max(shakeRef.current, 18);
            flashRef.current = Math.max(flashRef.current, 0.24);
            arcadeSfx.hit(true);
          }
        } else {
          surgeTimerRef.current -= dt;
          if (surgeTimerRef.current <= 0) {
            surgeTelegraphRef.current = 0.85;
          }
        }

        const nextAlert: 'none' | 'telegraph' | 'surge' | 'overdrive' =
          surgeFlashTimerRef.current > 0
            ? 'surge'
            : surgeTelegraphRef.current > 0
              ? 'telegraph'
              : isOverdrive
                ? 'overdrive'
                : 'none';
        if (nextAlert !== lastAlertRef.current) {
          lastAlertRef.current = nextAlert;
          setRivalAlert(nextAlert);
        }

        setBalance(balRef.current);
        if (Math.random() < (isOverdrive ? 0.65 : 0.4)) {
          const seamX = 90 + (balRef.current / 100) * 720;
          particlesRef.current.push({
            x: seamX + (Math.random() - 0.5) * 18,
            y: 90 + Math.random() * 220,
            vx: (Math.random() - 0.5) * (isOverdrive ? 290 : 200),
            vy: (Math.random() - 0.5) * 150,
            size: isOverdrive ? 4.2 : 3.2,
            life: 0.3,
            maxLife: 0.3,
            color: Math.random() < 0.5 ? p.color : r.color,
          });
        }
        if (balRef.current <= 0) {
          hypeMusic.stop();
          phaseRef.current = 'LOSE';
          setPhase('LOSE');
          lastAlertRef.current = 'none';
          setRivalAlert('none');
          shakeRef.current = 24;
          flashRef.current = 0.34;
          spawnShock(450, 200, r.color, 540);
          spawnBurst(450, 200, r.color, 40, true);
          spawnCrack(450, r.color, 340);
          arcadeSfx.fail();
        }
      }

      shakeRef.current = Math.max(0, shakeRef.current - dt * 26);
      flashRef.current = Math.max(0, flashRef.current - dt * 2.5);

      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.life -= dt;
        pt.vy += (pt.isShard ? 420 : 320) * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.rot !== undefined && pt.vrot !== undefined) pt.rot += pt.vrot * dt;
        if (pt.life <= 0) particlesRef.current.splice(i, 1);
      }
      for (let i = ringsRef.current.length - 1; i >= 0; i--) {
        const rg = ringsRef.current[i];
        rg.r += (rg.maxR - rg.r) * dt * 7.5 + 90 * dt;
        rg.alpha -= dt * 1.8;
        if (rg.alpha <= 0) ringsRef.current.splice(i, 1);
      }
      for (let i = cracksRef.current.length - 1; i >= 0; i--) {
        cracksRef.current[i].alpha -= dt * 0.13;
        if (cracksRef.current[i].alpha <= 0) cracksRef.current.splice(i, 1);
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.save();
        const sx = (Math.random() - 0.5) * shakeRef.current;
        const sy = (Math.random() - 0.5) * shakeRef.current * 0.7;
        ctx.translate(sx, sy);

        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#04060d');
        sky.addColorStop(1, '#0d1424');
        ctx.fillStyle = sky;
        ctx.fillRect(-30, -30, W + 60, H + 60);

        const seamX = 90 + (balRef.current / 100) * 720;
        const openScale = phaseRef.current === 'READY_TO_OPEN' ? 0.12 : openProgressRef.current;

        // Dual Domain Domes + Rotating Sacred Barrier Rings
        if (phaseRef.current !== 'TITLE_MENU') {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, seamX, GROUND_Y);
          ctx.clip();
          const lg = ctx.createRadialGradient(140, 210, 20, 220, 200, Math.max(80, 580 * openScale));
          lg.addColorStop(0, p.accent + '99');
          lg.addColorStop(0.55, p.color + '44');
          lg.addColorStop(1, '#05070e00');
          ctx.fillStyle = lg;
          ctx.fillRect(0, 0, W, GROUND_Y);
          ctx.translate(160, 200);
          ctx.rotate(t * 0.45);
          ctx.strokeStyle = p.color + '44';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 145 * openScale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, 195 * openScale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.rect(seamX, 0, W - seamX, GROUND_Y);
          ctx.clip();
          const rg = ctx.createRadialGradient(W - 140, 210, 20, W - 220, 200, Math.max(80, 580 * openScale));
          rg.addColorStop(0, r.accent + '99');
          rg.addColorStop(0.55, r.color + '44');
          rg.addColorStop(1, '#05070e00');
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, W, GROUND_Y);
          ctx.translate(W - 160, 200);
          ctx.rotate(-t * 0.45);
          ctx.strokeStyle = r.color + '44';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 145 * openScale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, 195 * openScale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Anime Impact Speed Lines during Clash!
        if (phaseRef.current === 'CLASHING') {
          ctx.save();
          ctx.globalAlpha = 0.22;
          for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2 + t * 0.8;
            ctx.strokeStyle = i % 2 === 0 ? p.color : r.color;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(seamX + Math.cos(ang) * 90, 210 + Math.sin(ang) * 60);
            ctx.lineTo(seamX + Math.cos(ang) * 420, 210 + Math.sin(ang) * 280);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Ground deck
        ctx.fillStyle = '#090d16';
        ctx.fillRect(-30, GROUND_Y, W + 60, H - GROUND_Y + 40);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-30, GROUND_Y, W + 60, 3);

        // Ground Cracking Decals
        for (const c of cracksRef.current) {
          ctx.save();
          ctx.globalAlpha = c.alpha;
          const hw = c.width * 0.5;
          const pts: Array<[number, number]> = [
            [c.x - hw, GROUND_Y + 2],
            [c.x - hw * 0.45, GROUND_Y + 12 + Math.sin(c.seed) * 5],
            [c.x - hw * 0.1, GROUND_Y + 24 + Math.cos(c.seed) * 6],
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
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
          ctx.stroke();
          ctx.restore();
        }

        const drawSil = (x: number, facing: number, fighter: ClashFighter, isWinner: boolean) => {
          ctx.save();
          ctx.translate(x, GROUND_Y);
          const bob = Math.sin(t * 7 + facing) * 3;
          ctx.shadowColor = fighter.color;
          ctx.shadowBlur = isWinner ? 36 : 20;
          ctx.fillStyle = fighter.color + '33';
          ctx.beginPath();
          ctx.ellipse(0, -56 + bob, 42, 62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = fighter.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-18, -74 + bob, 36, 48, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillRect(-15, -28 + bob, 11, 28);
          ctx.fillRect(4, -28 + bob, 11, 28);
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(0, -88 + bob, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = fighter.color;
          ctx.fillRect(facing > 0 ? 3 : -11, -92 + bob, 8, 4);
          ctx.strokeStyle = fighter.color;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(facing * 12, -60 + bob);
          ctx.lineTo(facing * 44, -64 + bob);
          ctx.stroke();
          ctx.restore();
        };
        drawSil(120, 1, p, phaseRef.current === 'WIN');
        drawSil(W - 120, -1, r, phaseRef.current === 'LOSE');

        if (phaseRef.current === 'CLASHING') {
          ctx.save();
          ctx.shadowColor = '#ffffff';
          ctx.shadowBlur = 26;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 6.5 + Math.sin(t * 40) * 2.2;
          ctx.beginPath();
          for (let y = 0; y <= GROUND_Y; y += 22) {
            const jx = seamX + Math.sin(y * 0.08 + t * 40) * 11;
            if (y === 0) ctx.moveTo(jx, y);
            else ctx.lineTo(jx, y);
          }
          ctx.stroke();
          const bGradL = ctx.createLinearGradient(160, 0, seamX, 0);
          bGradL.addColorStop(0, p.color);
          bGradL.addColorStop(1, '#ffffff');
          ctx.fillStyle = bGradL;
          ctx.fillRect(160, 246, Math.max(0, seamX - 160), 24);
          const bGradR = ctx.createLinearGradient(W - 160, 0, seamX, 0);
          bGradR.addColorStop(0, r.color);
          bGradR.addColorStop(1, '#ffffff');
          ctx.fillStyle = bGradR;
          ctx.fillRect(seamX, 246, Math.max(0, W - 160 - seamX), 24);
          ctx.restore();
        }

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

        for (const pt of particlesRef.current) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          if (pt.isShard) {
            ctx.translate(pt.x, pt.y);
            ctx.rotate(pt.rot || 0);
            ctx.beginPath();
            ctx.moveTo(0, -pt.size);
            ctx.lineTo(pt.size * 0.65, pt.size * 0.5);
            ctx.lineTo(-pt.size * 0.55, pt.size * 0.7);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (flashRef.current > 0.01) {
          ctx.fillStyle = `rgba(255,255,255,${flashRef.current * 0.52})`;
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
  const cps = tapTimesRef.current.length;

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
          <span style={{ color: player.color }} className="font-black">YOU: {player.name}</span>
          <span className="text-slate-500">VS</span>
          <span style={{ color: rival.color }} className="font-black">
            {rushMode ? `${rivalIdx + 1}/${TOTAL_FIGHTERS} ` : ''}
            {rival.name}
          </span>
          <span className="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950" style={{ backgroundColor: diff.color }}>
            {diff.short}
          </span>
          <span className="text-slate-400">SURGES <strong className="text-sky-300">{clicks}</strong></span>
          {phase === 'CLASHING' && (
            <span className="text-slate-400">CPS <strong className="text-amber-300">{cps}/s</strong></span>
          )}
        </div>
        <div className="flex items-center gap-2 font-mono-tabular text-slate-400">
          <button
            type="button"
            onClick={toggleMute}
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
            {muted ? 'Muted' : 'Music'}
          </button>
          {phase !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={() => { hypeMusic.stop(); phaseRef.current = 'TITLE_MENU'; setPhase('TITLE_MENU'); }}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              Change Fighter / Mode
            </button>
          )}
          <span>BEST <strong className="text-amber-300">{scores.clashBestRival}/{TOTAL_FIGHTERS}</strong></span>
        </div>
      </div>

      <div
        onPointerDown={() => {
          if (phaseRef.current === 'CLASHING') pushBeam();
        }}
        className="relative flex flex-1 min-h-[430px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 select-none touch-none"
      >
        <canvas ref={canvasRef} width={900} height={400} className="h-full w-full flex-1 object-cover" />

        {(phase === 'READY_TO_OPEN' || phase === 'CLASHING') && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-col items-center gap-1.5 px-4">
            <div className="flex w-full max-w-2xl justify-between text-[11px] font-black uppercase tracking-wider drop-shadow">
              <span style={{ color: player.color }}>{player.domainName} ({Math.round(balance)}%)</span>
              <span style={{ color: rival.color }}>{rival.domainName} ({Math.round(100 - balance)}%)</span>
            </div>
            <div className="relative h-5 w-full max-w-2xl overflow-hidden rounded-full border border-white/30 bg-slate-950/85">
              <div className="h-full transition-[width] duration-75" style={{ width: `${balance}%`, backgroundColor: player.color }} />
              <div className="absolute inset-y-0 right-0 transition-[width] duration-75" style={{ width: `${100 - balance}%`, backgroundColor: rival.color }} />
              <div className="absolute inset-y-0 w-2 -translate-x-1/2 bg-white shadow-[0_0_16px_#ffffff]" style={{ left: `${balance}%` }} />
            </div>
            {phase === 'CLASHING' && rivalAlert !== 'none' && (
              <div
                className={`rounded-full px-3 py-0.5 text-[11px] font-black uppercase tracking-wider shadow-lg ${
                  rivalAlert === 'surge'
                    ? 'bg-rose-600 text-white animate-bounce'
                    : rivalAlert === 'telegraph'
                      ? 'bg-amber-400 text-slate-950 animate-pulse'
                      : 'bg-fuchsia-600 text-white'
                }`}
              >
                {rivalAlert === 'surge'
                  ? `RIVAL SURGE! -${Math.round(diff.surgePower)}%`
                  : rivalAlert === 'telegraph'
                    ? '⚠ INCOMING SURGE — MASH OR [E] BURST!'
                    : `${rival.name.toUpperCase()} OVERDRIVE!`}
              </div>
            )}
          </div>
        )}

        {phase === 'READY_TO_OPEN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/55 p-5 text-center">
            <div className="text-xs font-black uppercase tracking-[0.22em]" style={{ color: rival.color }}>
              {rival.name} is opening {rival.domainName}!
            </div>
            <button
              type="button"
              onPointerDown={(e) => { e.stopPropagation(); openDomain(); }}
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

        {phase === 'CLASHING' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-wrap items-center justify-center gap-2.5 px-3">
            <div className="rounded-xl border border-white/25 bg-slate-950/75 px-4 py-2 text-xs font-black text-white">
              TAP SCREEN / MASH [SPACE]
            </div>
            <button
              type="button"
              disabled={burstReady < 100}
              onPointerDown={(e) => { e.stopPropagation(); fireBurst(); }}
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
                    Press <strong className="text-white">[R]</strong> to drop the music & spawn your domain, then shatter your rival with <strong className="text-white">Space / Tap</strong>!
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

            <div>
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-sky-300">1. Pick Your Fighter</div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
                {CLASH_FIGHTERS.map((f) => {
                  const active = playerFighterId === f.id;
                  return (
                    <button
                      key={`p-${f.id}`}
                      type="button"
                      onClick={() => setPlayerFighterId(f.id)}
                      className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-black transition-all cursor-pointer ${
                        active ? 'border-white text-slate-950 shadow-md' : 'border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-600'
                      }`}
                      style={active ? { backgroundColor: f.color } : undefined}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>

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
                        active ? 'border-white bg-slate-800 ring-1 ring-white/60' : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                      }`}
                    >
                      <span className="text-[11px] font-black" style={{ color: f.color }}>{f.name}</span>
                      <span className="truncate text-[9px] text-slate-400">{f.domainName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-center gap-3 pt-2">
              <button type="button" onClick={() => startStage(rivalIdx, false)} className="rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-sky-400 cursor-pointer">
                Clash vs {CLASH_FIGHTERS[rivalIdx].name}
              </button>
              <button type="button" onClick={() => { setWinsRun(0); startStage(0, true); }} className="flex items-center gap-1.5 rounded-xl bg-rose-500 px-6 py-2.5 text-sm font-black text-white hover:bg-rose-400 cursor-pointer">
                <Trophy className="h-4 w-4" /> {TOTAL_FIGHTERS}-Rival Gauntlet Rush
              </button>
            </div>
          </div>
        )}

        {phase === 'WIN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/80 p-6 text-center">
            <div className="text-xs font-black tracking-widest text-emerald-400 uppercase">Barrier Shattered! ({diff.label})</div>
            <div className="font-display text-4xl font-black text-white">YOU BEAT {rival.name.toUpperCase()}</div>
            <div className="text-xs text-slate-300">{player.domainName} crushed {rival.domainName} · Run Wins: {winsRun}</div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startStage((rivalIdx + 1) % TOTAL_FIGHTERS, rushMode && rivalIdx < TOTAL_FIGHTERS - 1)}
                className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                Next Rival: {CLASH_FIGHTERS[(rivalIdx + 1) % TOTAL_FIGHTERS].name}
              </button>
              <button type="button" onClick={() => startStage(rivalIdx, rushMode)} className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-black text-white hover:bg-slate-700 cursor-pointer">
                <RotateCcw className="h-4 w-4" /> Rematch
              </button>
            </div>
          </div>
        )}

        {phase === 'LOSE' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/80 p-6 text-center">
            <div className="text-xs font-black tracking-widest text-rose-400 uppercase">Domain Overwhelmed</div>
            <div className="font-display text-4xl font-black text-white">{rival.name} Won</div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button type="button" onClick={() => startStage(rivalIdx, rushMode)} className="flex items-center gap-2 rounded-xl bg-rose-500 px-6 py-2.5 text-sm font-black text-white hover:bg-rose-400 cursor-pointer">
                <RotateCcw className="h-4 w-4" /> Rematch
              </button>
              <button type="button" onClick={() => { phaseRef.current = 'TITLE_MENU'; setPhase('TITLE_MENU'); }} className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-black text-white hover:bg-slate-700 cursor-pointer">
                Change Mode / Rival
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
