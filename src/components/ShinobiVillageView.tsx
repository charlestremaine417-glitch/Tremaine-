import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Droplets, Flame, RefreshCw, Shield, Sparkles, Zap } from 'lucide-react';
import { arcadeSfx } from '../game/synthSfx';

type SealId = 'tiger' | 'dragon' | 'ram';
type FormId = 'none' | 'sage' | 'cloak' | 'susanoo';

interface JutsuSpec {
  id: string;
  name: string;
  combo: [SealId, SealId, SealId];
  color: string;
  damage: number;
  cost: number;
  kind: 'fireball' | 'rasengan' | 'chidori' | 'clones' | 'waterdragon' | 'amaterasu';
}

const JUTSUS: JutsuSpec[] = [
  { id: 'fireball', name: 'Fireball', combo: ['tiger', 'dragon', 'tiger'], color: '#f97316', damage: 64, cost: 20, kind: 'fireball' },
  { id: 'rasengan', name: 'Rasengan', combo: ['dragon', 'tiger', 'ram'], color: '#38bdf8', damage: 78, cost: 24, kind: 'rasengan' },
  { id: 'chidori', name: 'Chidori', combo: ['ram', 'tiger', 'dragon'], color: '#facc15', damage: 72, cost: 22, kind: 'chidori' },
  { id: 'clones', name: 'Clone Army', combo: ['ram', 'ram', 'tiger'], color: '#fbbf24', damage: 28, cost: 28, kind: 'clones' },
  { id: 'waterdragon', name: 'Water Dragon', combo: ['ram', 'dragon', 'ram'], color: '#06b6d4', damage: 88, cost: 26, kind: 'waterdragon' },
  { id: 'amaterasu', name: 'Amaterasu', combo: ['tiger', 'tiger', 'dragon'], color: '#a855f7', damage: 108, cost: 34, kind: 'amaterasu' },
];

interface BountySpec {
  id: string;
  name: string;
  rank: string;
  hp: number;
  ryo: number;
  x: number;
  color: string;
}

const BOUNTIES: BountySpec[] = [
  { id: 'sand', name: 'Sand Rogue', rank: 'C-Rank', hp: 220, ryo: 300, x: 1120, color: '#d97706' },
  { id: 'mist', name: 'Mist Assassin', rank: 'B-Rank', hp: 360, ryo: 600, x: 1780, color: '#0ea5e9' },
  { id: 'cloud', name: 'Cloud Lightning Rogue', rank: 'A-Rank', hp: 520, ryo: 1000, x: 2440, color: '#facc15' },
  { id: 'akatsuki', name: 'Crimson Cloud Leader', rank: 'S-Rank', hp: 780, ryo: 2200, x: 3080, color: '#e11d48' },
];

const SAVE_KEY = 'shibuya_shinobi_v1';

interface ShinobiSave {
  ryo: number;
  bountiesCleared: string[];
}

function loadSave(): ShinobiSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return { ryo: Number(p.ryo) || 0, bountiesCleared: Array.isArray(p.bountiesCleared) ? p.bountiesCleared : [] };
    }
  } catch { /* ignore */ }
  return { ryo: 0, bountiesCleared: [] };
}

function getRank(ryo: number) {
  if (ryo >= 7500) return 'Six Paths Legend';
  if (ryo >= 3500) return 'Hokage';
  if (ryo >= 1800) return 'ANBU';
  if (ryo >= 900) return 'Jonin';
  if (ryo >= 300) return 'Chunin';
  return 'Genin';
}

interface Building {
  x: number;
  y: number;
  w: number;
  h: number;
  roofColor: string;
}

const WORLD_W = 3400;
const GROUND_Y = 580;
const BUILDINGS: Building[] = [
  { x: 240, y: 390, w: 180, h: 190, roofColor: '#b91c1c' },
  { x: 560, y: 320, w: 210, h: 260, roofColor: '#0f766e' },
  { x: 960, y: 360, w: 200, h: 220, roofColor: '#991b1b' },
  { x: 1360, y: 290, w: 220, h: 290, roofColor: '#1e3a8a' },
  { x: 1760, y: 340, w: 210, h: 240, roofColor: '#b91c1c' },
  { x: 2160, y: 280, w: 240, h: 300, roofColor: '#065f46' },
  { x: 2560, y: 340, w: 210, h: 240, roofColor: '#9a3412' },
  { x: 2920, y: 260, w: 260, h: 320, roofColor: '#7f1d1d' },
];

interface ShinobiVillageViewProps {
  onExit: () => void;
}

export function ShinobiVillageView({ onExit }: ShinobiVillageViewProps) {
  const [save, setSave] = useState<ShinobiSave>(() => loadSave());
  const [form, setForm] = useState<FormId>('none');
  const [activeSeals, setActiveSeals] = useState<SealId[]>([]);
  const [waveNum, setWaveNum] = useState(1);
  const [hud, setHud] = useState({
    hp: 260,
    maxHp: 260,
    chakra: 100,
    targetName: 'Sand Rogue',
    targetDist: 800,
    targetHp: 220,
    targetMaxHp: 220,
    allCleared: false,
    banner: 'Weave Z / X / C hand signs, press Q Kunai, or 1–6 for Jutsu!',
    wallRunning: false,
    clones: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const formRef = useRef<FormId>('none');
  formRef.current = form;
  const cmdRef = useRef<{ seal: SealId | null; jutsu: string | null; respawn: boolean }>({ seal: null, jutsu: null, respawn: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 1280;
    const H = 720;
    canvas.width = W;
    canvas.height = H;

    const p = {
      x: 160, y: GROUND_Y, vx: 0, vy: 0, facing: 1,
      hp: 260, maxHp: 260, chakra: 100,
      onGround: true, jumps: 0, wallRunning: false,
      subCd: 0, atkCd: 0, kunaiCd: 0, invuln: 0, moving: false,
    };
    let enemies = BOUNTIES.map((b) => ({ ...b, y: GROUND_Y, maxHp: b.hp, hitFlash: 0, atkCd: 1.5, alive: true, burnTimer: 0 }));
    const clones: Array<{ x: number; y: number; life: number; atkCd: number }> = [];
    const projs: Array<{ x: number; y: number; vx: number; vy: number; color: string; r: number; dmg: number; life: number; kind?: 'kunai' | 'burn' | 'dragon' }> = [];
    const puffs: Array<{ x: number; y: number; r: number; color: string; life: number }> = [];
    const floats: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    const leaves: Array<{ x: number; y: number; vx: number; vy: number }> = Array.from({ length: 34 }, () => ({
      x: Math.random() * WORLD_W, y: Math.random() * GROUND_Y, vx: -30 - Math.random() * 25, vy: 18 + Math.random() * 18,
    }));

    let seals: SealId[] = [];
    let camX = 0;
    let banner = 'Explore the village rooftops & hunt Rogue Ninja Bounties!';
    let bannerTimer = 3.0;
    let shake = 0;
    let wave = 1;
    const keys = new Set<string>();
    let hudTimer = 0;
    let t = 0;

    const showBanner = (txt: string, sec = 1.8) => { banner = txt; bannerTimer = sec; };
    const spawnPuff = (x: number, y: number, color = '#e2e8f0', r = 28) => {
      puffs.push({ x, y, r, color, life: 0.38 });
    };

    const respawnWave = () => {
      wave += 1;
      setWaveNum(wave);
      const scale = 1 + (wave - 1) * 0.25;
      enemies = BOUNTIES.map((b) => ({
        ...b,
        hp: Math.round(b.hp * scale),
        maxHp: Math.round(b.hp * scale),
        ryo: Math.round(b.ryo * (1 + (wave - 1) * 0.2)),
        y: GROUND_Y,
        hitFlash: 0,
        atkCd: 1.5,
        alive: true,
        burnTimer: 0,
      }));
      arcadeSfx.transform();
      showBanner(`WAR WAVE ${wave} — STRONGER ROGUE NINJA APPEARED!`, 2.6);
    };

    const throwKunai = () => {
      if (p.kunaiCd > 0) return;
      p.kunaiCd = 0.28;
      const mult = formRef.current === 'susanoo' ? 1.8 : formRef.current === 'cloak' ? 1.45 : formRef.current === 'sage' ? 1.25 : 1;
      projs.push({
        x: p.x + p.facing * 26, y: p.y - 46,
        vx: p.facing * 780, vy: 0,
        color: '#e2e8f0', r: 9, dmg: Math.round(24 * mult), life: 0.9, kind: 'kunai',
      });
      arcadeSfx.slash();
    };

    const castJutsu = (j: JutsuSpec, mastered = false) => {
      if (p.chakra < j.cost) {
        showBanner('Not enough Chakra! Hold E to charge.', 1.2);
        return;
      }
      p.chakra -= j.cost;
      const formMult = formRef.current === 'susanoo' ? 1.85 : formRef.current === 'cloak' ? 1.55 : formRef.current === 'sage' ? 1.35 : 1;
      const dmg = Math.round(j.damage * formMult * (mastered ? 1.35 : 1));
      showBanner(`${j.name.toUpperCase()}${mastered ? ' (HAND-SIGN MASTERY +35%!)' : '!'}`, 1.8);

      if (j.kind === 'fireball') {
        projs.push({ x: p.x + p.facing * 36, y: p.y - 44, vx: p.facing * 560, vy: 0, color: '#f97316', r: 28, dmg, life: 1.5 });
        arcadeSfx.beamFire();
      } else if (j.kind === 'rasengan') {
        p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + p.facing * 120));
        projs.push({ x: p.x + p.facing * 30, y: p.y - 44, vx: p.facing * 360, vy: 0, color: '#38bdf8', r: 24, dmg, life: 0.85 });
        arcadeSfx.transform();
      } else if (j.kind === 'chidori') {
        p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + p.facing * 260));
        spawnPuff(p.x, p.y - 42, '#facc15', 46);
        arcadeSfx.thunder();
        for (const e of enemies) {
          if (e.alive && Math.abs(e.x - p.x) < 130 && Math.abs(e.y - p.y) < 100) {
            e.hp -= dmg; e.hitFlash = 0.2;
            floats.push({ x: e.x, y: e.y - 90, text: `-${dmg}`, color: '#facc15', life: 0.9 });
          }
        }
      } else if (j.kind === 'waterdragon') {
        projs.push({ x: p.x + p.facing * 42, y: p.y - 54, vx: p.facing * 640, vy: 0, color: '#06b6d4', r: 34, dmg, life: 1.4, kind: 'dragon' });
        arcadeSfx.beamFire();
      } else if (j.kind === 'amaterasu') {
        // Ignites nearest alive rogue ninja within range with black flames!
        const tgt = enemies.find((e) => e.alive && Math.abs(e.x - p.x) < 580);
        if (tgt) {
          tgt.hp -= dmg; tgt.burnTimer = 4.0; tgt.hitFlash = 0.25;
          spawnPuff(tgt.x, tgt.y - 48, '#09090b', 58);
          spawnPuff(tgt.x, tgt.y - 48, '#a855f7', 42);
          floats.push({ x: tgt.x, y: tgt.y - 102, text: `AMATERASU -${dmg}`, color: '#c084fc', life: 1.1 });
        } else {
          projs.push({ x: p.x + p.facing * 36, y: p.y - 46, vx: p.facing * 520, vy: 0, color: '#a855f7', r: 30, dmg, life: 1.1, kind: 'burn' });
        }
        arcadeSfx.thunder();
      } else if (j.kind === 'clones') {
        for (let i = 0; i < 3; i++) {
          clones.push({ x: p.x + (i - 1) * 48, y: p.y, life: 12, atkCd: 0.5 });
          spawnPuff(p.x + (i - 1) * 48, p.y - 36, '#e2e8f0', 28);
        }
        arcadeSfx.teleport();
      }
      shake = 8;
    };

    const pushSeal = (s: SealId) => {
      arcadeSfx.seal(s === 'tiger' ? 0 : s === 'dragon' ? 2 : 4);
      seals = [...seals, s].slice(-3);
      setActiveSeals(seals);
      if (seals.length === 3) {
        const match = JUTSUS.find((j) => j.combo[0] === seals[0] && j.combo[1] === seals[1] && j.combo[2] === seals[2]);
        if (match) {
          castJutsu(match, true);
          seals = [];
          setActiveSeals([]);
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === 'z') pushSeal('tiger');
      if (k === 'x') pushSeal('dragon');
      if (k === 'c') pushSeal('ram');
      if (k === 'q') throwKunai();
      if (k === '1') castJutsu(JUTSUS[0]);
      if (k === '2') castJutsu(JUTSUS[1]);
      if (k === '3') castJutsu(JUTSUS[2]);
      if (k === '4') castJutsu(JUTSUS[3]);
      if (k === '5') castJutsu(JUTSUS[4]);
      if (k === '6') castJutsu(JUTSUS[5]);
      if (k === 'g') {
        const order: FormId[] = ['none', 'sage', 'cloak', 'susanoo'];
        const next = order[(order.indexOf(formRef.current) + 1) % order.length];
        setForm(next);
        arcadeSfx.transform();
        showBanner(next === 'none' ? 'Base Form' : next === 'sage' ? 'SAGE MODE!' : next === 'cloak' ? 'TAILED BEAST CLOAK!' : 'PERFECT SUSANOO!');
      }
      if ((k === 'w' || k === ' ') && p.jumps < 2) {
        p.vy = -560;
        p.jumps += 1;
        p.onGround = false;
      }
      if (k === 'shift' && p.subCd <= 0) {
        p.subCd = 1.2;
        p.invuln = 0.35;
        spawnPuff(p.x, p.y - 36, '#fde68a', 34);
        p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + p.facing * 175));
        arcadeSfx.teleport();
        showBanner('SUBSTITUTION!', 0.9);
      }
      if (k === 'j' && p.atkCd <= 0) {
        p.atkCd = 0.25;
        arcadeSfx.slash();
        const mult = formRef.current === 'susanoo' ? 2.0 : formRef.current === 'cloak' ? 1.55 : formRef.current === 'sage' ? 1.3 : 1;
        for (const e of enemies) {
          if (e.alive && Math.abs(e.x - (p.x + p.facing * 52)) < 98 && Math.abs(e.y - p.y) < 92) {
            const dmg = Math.round(30 * mult);
            e.hp -= dmg; e.hitFlash = 0.14;
            floats.push({ x: e.x, y: e.y - 84, text: `-${dmg}`, color: '#fde047', life: 0.7 });
            arcadeSfx.hit(false);
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      if (cmdRef.current.respawn) { respawnWave(); cmdRef.current.respawn = false; }
      if (cmdRef.current.seal) { pushSeal(cmdRef.current.seal); cmdRef.current.seal = null; }
      if (cmdRef.current.jutsu) {
        const j = JUTSUS.find((x) => x.id === cmdRef.current.jutsu);
        if (j) castJutsu(j);
        cmdRef.current.jutsu = null;
      }

      p.subCd = Math.max(0, p.subCd - dt);
      p.atkCd = Math.max(0, p.atkCd - dt);
      p.kunaiCd = Math.max(0, p.kunaiCd - dt);
      p.invuln = Math.max(0, p.invuln - dt);
      bannerTimer = Math.max(0, bannerTimer - dt);
      if (bannerTimer <= 0) banner = '';
      shake = Math.max(0, shake - dt * 20);

      const charging = keys.has('e');
      p.chakra = Math.min(100, p.chakra + dt * (charging ? 36 : 10));
      if (formRef.current === 'cloak') p.hp = Math.min(p.maxHp, p.hp + dt * 5);

      let mv = 0;
      if (keys.has('a') || keys.has('arrowleft')) mv -= 1;
      if (keys.has('d') || keys.has('arrowright')) mv += 1;
      p.moving = mv !== 0;
      if (mv !== 0) p.facing = mv;
      const spd = formRef.current === 'cloak' ? 430 : formRef.current === 'sage' ? 375 : 325;
      p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + mv * (charging ? 80 : spd) * dt));

      // Chakra wall-running
      p.wallRunning = false;
      for (const b of BUILDINGS) {
        const touchingLeft = Math.abs(p.x - b.x) < 22 && p.y > b.y + 8 && p.y <= b.y + b.h + 10;
        const touchingRight = Math.abs(p.x - (b.x + b.w)) < 22 && p.y > b.y + 8 && p.y <= b.y + b.h + 10;
        if ((touchingLeft && keys.has('d')) || (touchingRight && keys.has('a')) || ((touchingLeft || touchingRight) && keys.has('w'))) {
          p.wallRunning = true;
          p.vy = -345;
          p.jumps = 0;
          if (Math.random() < 0.35) spawnPuff(p.x, p.y - 6, '#38bdf8', 10);
        }
      }

      const prevY = p.y;
      p.vy += 1280 * dt;
      p.y += p.vy * dt;
      p.onGround = false;

      if (p.vy >= 0) {
        for (const b of BUILDINGS) {
          if (p.x > b.x + 6 && p.x < b.x + b.w - 6 && prevY <= b.y + 8 && p.y >= b.y) {
            p.y = b.y; p.vy = 0; p.onGround = true; p.jumps = 0;
          }
        }
      }
      if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.onGround = true; p.jumps = 0; }

      // Clones AI
      for (let i = clones.length - 1; i >= 0; i--) {
        const c = clones[i];
        c.life -= dt; c.atkCd = Math.max(0, c.atkCd - dt);
        const tgt = enemies.find((e) => e.alive);
        if (tgt) {
          const dx = tgt.x - c.x;
          if (Math.abs(dx) > 48) c.x += Math.sign(dx) * 285 * dt;
          else if (c.atkCd <= 0) {
            c.atkCd = 0.62; tgt.hp -= 19; tgt.hitFlash = 0.1;
            floats.push({ x: tgt.x, y: tgt.y - 78, text: 'CLONE -19', color: '#fde047', life: 0.6 });
          }
        }
        if (c.life <= 0) { spawnPuff(c.x, c.y - 30); clones.splice(i, 1); }
      }

      // Projectiles
      for (let i = projs.length - 1; i >= 0; i--) {
        const pr = projs[i];
        pr.x += pr.vx * dt; pr.life -= dt;
        for (const e of enemies) {
          if (e.alive && Math.hypot(e.x - pr.x, e.y - 44 - pr.y) < pr.r + 36) {
            e.hp -= pr.dmg; e.hitFlash = 0.18;
            if (pr.kind === 'burn') e.burnTimer = 3.5;
            spawnPuff(pr.x, pr.y, pr.color, pr.kind === 'kunai' ? 14 : 46);
            floats.push({ x: e.x, y: e.y - 95, text: `-${pr.dmg}`, color: pr.color, life: 0.9 });
            pr.life = 0;
            arcadeSfx.hit(pr.kind !== 'kunai');
            break;
          }
        }
        if (pr.life <= 0) projs.splice(i, 1);
      }

      // Enemies AI + Amaterasu burn + Bounty clear
      for (const e of enemies) {
        if (!e.alive) continue;
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.atkCd = Math.max(0, e.atkCd - dt);
        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          e.hp -= dt * 22;
          if (Math.random() < 0.25) spawnPuff(e.x + (Math.random() - 0.5) * 24, e.y - 48, '#a855f7', 12);
        }
        if (e.hp <= 0) {
          e.alive = false;
          spawnPuff(e.x, e.y - 44, '#facc15', 56);
          showBanner(`BOUNTY CLEARED: ${e.name.toUpperCase()}! +${e.ryo} RYO`, 3);
          arcadeSfx.levelUp();
          setSave((prev) => {
            const next = {
              ryo: prev.ryo + e.ryo,
              bountiesCleared: prev.bountiesCleared.includes(e.id) ? prev.bountiesCleared : [...prev.bountiesCleared, e.id],
            };
            try { localStorage.setItem(SAVE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
            return next;
          });
          continue;
        }
        const d = Math.abs(e.x - p.x);
        if (d < 480 && d > 72) e.x += Math.sign(p.x - e.x) * 142 * dt;
        if (d < 86 && Math.abs(e.y - p.y) < 70 && e.atkCd <= 0 && p.invuln <= 0) {
          e.atkCd = 1.4;
          p.hp = Math.max(0, p.hp - 18);
          floats.push({ x: p.x, y: p.y - 92, text: '-18', color: '#fb7185', life: 0.7 });
          if (p.hp <= 0) { p.hp = p.maxHp; p.x = 160; showBanner('Respawned at Village Gate!', 2); }
        }
      }

      // FX
      for (const lf of leaves) { lf.x += lf.vx * dt; lf.y += lf.vy * dt; if (lf.y > GROUND_Y) { lf.y = 0; lf.x = Math.random() * WORLD_W; } }
      for (let i = puffs.length - 1; i >= 0; i--) { puffs[i].life -= dt; if (puffs[i].life <= 0) puffs.splice(i, 1); }
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= dt * 36; floats[i].life -= dt; if (floats[i].life <= 0) floats.splice(i, 1); }

      camX += (Math.max(0, Math.min(WORLD_W - W, p.x - W * 0.42)) - camX) * Math.min(1, dt * 8);

      // Render Village World
      ctx.save();
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#0f2b4c');
      sky.addColorStop(0.55, '#fb923c');
      sky.addColorStop(1, '#fde68a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Distant Hokage Monument Cliff with carved stone faces silhouette (parallax)
      ctx.save();
      ctx.translate(-camX * 0.2, 0);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(180, 250);
      ctx.lineTo(840, 232);
      ctx.lineTo(1060, 300);
      ctx.lineTo(1650, 245);
      ctx.lineTo(2300, 290);
      ctx.lineTo(2700, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      // Carved Hokage stone silhouettes
      for (let f = 0; f < 4; f++) {
        const fx = 280 + f * 130;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(fx, 258, 72, 92);
        ctx.fillStyle = '#334155';
        ctx.fillRect(fx + 14, 286, 18, 8);
        ctx.fillRect(fx + 42, 286, 18, 8);
        ctx.fillRect(fx + 26, 314, 20, 6);
      }
      ctx.restore();

      ctx.translate(-camX + (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      // Giant Red Torii Entrance Gate near start
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(92, GROUND_Y - 210, 18, 210);
      ctx.fillRect(198, GROUND_Y - 210, 18, 210);
      ctx.fillRect(68, GROUND_Y - 224, 172, 22);
      ctx.fillRect(82, GROUND_Y - 178, 144, 14);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(142, GROUND_Y - 204, 24, 28);

      // Swaying Lantern Strings between buildings
      for (let i = 0; i < BUILDINGS.length - 1; i++) {
        const a = BUILDINGS[i];
        const b = BUILDINGS[i + 1];
        const x1 = a.x + a.w;
        const y1 = a.y + 34;
        const x2 = b.x;
        const y2 = b.y + 34;
        ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 46, x2, y2); ctx.stroke();
        for (let k = 1; k <= 3; k++) {
          const u = k / 4;
          const lx = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * ((x1 + x2) / 2) + u * u * x2;
          const ly = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * (Math.max(y1, y2) + 46) + u * u * y2;
          ctx.fillStyle = k % 2 === 0 ? '#fde047' : '#f43f5e';
          ctx.beginPath(); ctx.arc(lx, ly + 8, 6, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Wooden training posts
      for (const tx of [480, 880, 1280]) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(tx, GROUND_Y - 76, 16, 76);
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.arc(tx + 8, GROUND_Y - 52, 8, 0, Math.PI * 2); ctx.fill();
      }

      // Buildings with tiled roofs + Ramen Shop sign on first building
      for (let bi = 0; bi < BUILDINGS.length; bi++) {
        const b = BUILDINGS[bi];
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#334155';
        ctx.fillRect(b.x + 12, b.y + 20, b.w - 24, b.h - 32);
        ctx.fillStyle = '#fde68a';
        for (let wy = b.y + 38; wy < b.y + b.h - 40; wy += 48) {
          for (let wx = b.x + 28; wx < b.x + b.w - 36; wx += 48) {
            ctx.fillRect(wx, wy, 20, 22);
          }
        }
        ctx.fillStyle = b.roofColor;
        ctx.fillRect(b.x - 14, b.y - 12, b.w + 28, 18);
        if (bi === 0) {
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(b.x + 32, GROUND_Y - 54, 116, 26);
          ctx.fillStyle = '#b91c1c';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('ICHIRAKU RAMEN', b.x + 90, GROUND_Y - 37);
        }
      }

      // Ground street
      ctx.fillStyle = '#292524';
      ctx.fillRect(0, GROUND_Y, WORLD_W, H - GROUND_Y);
      ctx.fillStyle = '#78716c';
      ctx.fillRect(0, GROUND_Y, WORLD_W, 5);

      // Falling autumn leaves
      ctx.fillStyle = '#fb923c';
      for (const lf of leaves) ctx.fillRect(lf.x, lf.y, 5, 3);

      // Clones
      for (const c of clones) {
        ctx.fillStyle = 'rgba(249,115,22,0.78)';
        ctx.fillRect(c.x - 14, c.y - 68, 28, 68);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(c.x, c.y - 78, 12, 0, Math.PI * 2); ctx.fill();
      }

      // Rogue Ninja Bounties
      for (const e of enemies) {
        if (!e.alive) continue;
        ctx.fillStyle = e.hitFlash > 0 ? '#fff' : '#0f172a';
        ctx.fillRect(e.x - 16, e.y - 76, 32, 76);
        ctx.fillStyle = e.color;
        ctx.fillRect(e.x - 18, e.y - 66, 36, 22);
        ctx.fillStyle = '#f3d2b8';
        ctx.beginPath(); ctx.arc(e.x, e.y - 88, 13, 0, Math.PI * 2); ctx.fill();
        if (e.burnTimer > 0) {
          ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(e.x, e.y - 44, 30 + Math.sin(t * 20) * 4, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(e.x - 32, e.y - 114, 64, 6);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(e.x - 32, e.y - 114, 64 * Math.max(0, e.hp / e.maxHp), 6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(e.name, e.x, e.y - 122);
      }

      // Player Shinobi + Iconic Animated Forms
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.facing, 1);

      // Towering Perfect Susanoo spectral samurai ribcage/wings + blade!
      if (formRef.current === 'susanoo') {
        ctx.save();
        ctx.fillStyle = 'rgba(139, 92, 246, 0.24)';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 4;
        // Wings
        ctx.beginPath();
        ctx.moveTo(-20, -96); ctx.lineTo(-108, -148 + Math.sin(t * 5) * 6); ctx.lineTo(-76, -56);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(20, -96); ctx.lineTo(108, -148 + Math.sin(t * 5) * 6); ctx.lineTo(76, -56);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Ribcage torso & samurai helmet
        ctx.beginPath(); ctx.rect(-46, -138, 92, 118); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -158, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Giant spectral blade
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(36, -96); ctx.lineTo(118, -156 + Math.sin(t * 6) * 8); ctx.stroke();
        ctx.restore();
      } else if (formRef.current === 'cloak') {
        // Swaying Fox Tails + fiery chakra shroud
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(-10, -28);
          ctx.quadraticCurveTo(-56, -42 - k * 14 + Math.sin(t * 9 + k) * 10, -78, -22 - k * 20 + Math.cos(t * 8 + k) * 10);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(249, 115, 22, 0.3)';
        ctx.beginPath(); ctx.arc(0, -48, 52 + Math.sin(t * 16) * 5, 0, Math.PI * 2); ctx.fill();
      } else if (formRef.current === 'sage') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -48, 44 + Math.sin(t * 10) * 4, 0, Math.PI * 2); ctx.stroke();
      }

      // Lean slightly when running + fluttering headband tails
      const runBob = p.moving && p.onGround ? Math.abs(Math.sin(t * 16)) * 5 : 0;
      ctx.rotate(p.moving ? 0.14 : 0);
      // Legs run cycle
      const swing = p.moving ? Math.sin(t * 16) * 10 : 0;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-11 + swing * 0.5, -24, 9, 24);
      ctx.fillRect(2 - swing * 0.5, -24, 9, 24);
      // Torso
      ctx.fillStyle = formRef.current === 'cloak' ? '#ea580c' : '#0f172a';
      ctx.fillRect(-15, -72 - runBob, 30, 48);
      ctx.fillStyle = formRef.current === 'sage' ? '#be123c' : '#f97316';
      ctx.fillRect(-15, -66 - runBob, 30, 26);
      // Head & fluttering headband
      ctx.fillStyle = '#f3d2b8';
      ctx.beginPath(); ctx.arc(0, -84 - runBob, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(0, -90 - runBob, 14, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-12, -88 - runBob); ctx.quadraticCurveTo(-28, -94 - runBob + Math.sin(t * 12) * 5, -42, -84 - runBob + Math.cos(t * 12) * 6); ctx.stroke();
      // Sage Mode orange eye markings
      if (formRef.current === 'sage') {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(3, -86 - runBob, 7, 4);
      }
      ctx.restore();

      // Projectiles (Kunai, Fireball, Water Dragon, Amaterasu)
      for (const pr of projs) {
        if (pr.kind === 'kunai') {
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.scale(pr.vx >= 0 ? 1 : -1, 1);
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-14, 0); ctx.stroke();
          ctx.restore();
        } else if (pr.kind === 'dragon') {
          ctx.fillStyle = '#06b6d4';
          ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 18;
          ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.r * 1.4, pr.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          ctx.fillStyle = pr.color;
          ctx.shadowColor = pr.color; ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
      for (const pf of puffs) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pf.life * 2.5);
        ctx.fillStyle = pf.color;
        ctx.beginPath(); ctx.arc(pf.x, pf.y, pf.r * (1.2 - pf.life), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (const f of floats) {
        ctx.font = 'bold 15px sans-serif';
        ctx.fillStyle = f.color;
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
      }

      ctx.restore();

      // Minimap Radar Bar along top-center
      const mmW = 300;
      const mmH = 26;
      const mmX = (W - mmW) / 2;
      const mmY = 62;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.fillRect(mmX, mmY, mmW, mmH);
      ctx.strokeRect(mmX, mmY, mmW, mmH);
      for (const b of BUILDINGS) {
        const bx = mmX + (b.x / WORLD_W) * mmW;
        const bw = Math.max(4, (b.w / WORLD_W) * mmW);
        ctx.fillStyle = '#475569';
        ctx.fillRect(bx, mmY + 10, bw, 12);
      }
      for (const e of enemies) {
        if (!e.alive) continue;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(mmX + (e.x / WORLD_W) * mmW, mmY + 13, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(mmX + (p.x / WORLD_W) * mmW, mmY + 13, 4.2, 0, Math.PI * 2); ctx.fill();

      hudTimer += dt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        const aliveTarget = enemies.find((e) => e.alive);
        setHud({
          hp: Math.round(p.hp),
          maxHp: p.maxHp,
          chakra: Math.round(p.chakra),
          targetName: aliveTarget?.name || 'All Bounties Cleared!',
          targetDist: aliveTarget ? Math.round(aliveTarget.x - p.x) : 0,
          targetHp: Math.round(aliveTarget?.hp || 0),
          targetMaxHp: aliveTarget?.maxHp || 1,
          allCleared: !aliveTarget,
          banner,
          wallRunning: p.wallRunning,
          clones: clones.length,
        });
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const rank = getRank(save.ryo);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 select-none">
      <canvas ref={canvasRef} className="h-full w-full object-contain" />

      {/* Top HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-4 p-4">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-white hover:border-orange-400 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <div className="rounded-lg border border-orange-500/40 bg-slate-950/90 px-3 py-1.5 text-xs font-extrabold text-orange-300">
              Shinobi War · Wave {waveNum} · {rank} ({save.ryo} Ryo)
            </div>
          </div>

          <div className="w-60 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 text-[11px]">
            <div className="mb-1 flex justify-between font-bold text-white">
              <span>{form === 'none' ? 'Base Shinobi' : form === 'sage' ? 'Sage Mode' : form === 'cloak' ? 'Tailed Beast Cloak' : 'Perfect Susanoo'}</span>
              {hud.wallRunning && <span className="text-sky-300">Wall Run!</span>}
            </div>
            <div className="h-2.5 overflow-hidden rounded bg-slate-800"><div className="h-full bg-emerald-400" style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }} /></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded bg-slate-800"><div className="h-full bg-sky-400" style={{ width: `${hud.chakra}%` }} /></div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          {hud.banner && (
            <div className="rounded-lg border border-orange-400/60 bg-slate-950/92 px-4 py-1 text-xs font-black text-orange-200">
              {hud.banner}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex w-64 flex-col gap-1.5 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 text-[11px]">
          <div className="font-bold text-rose-300">Bounty: {hud.targetName}</div>
          <div className="text-slate-400">
            {hud.allCleared ? 'Ready for next wave!' : `${hud.targetDist > 0 ? '→ Right' : '← Left'} ${Math.abs(hud.targetDist)}m`}
          </div>
          <div className="h-2 overflow-hidden rounded bg-slate-800">
            <div className="h-full bg-rose-500" style={{ width: `${(hud.targetHp / hud.targetMaxHp) * 100}%` }} />
          </div>
          <button
            type="button"
            onClick={() => { cmdRef.current.respawn = true; }}
            className="mt-1 flex items-center justify-center gap-1 rounded-lg bg-orange-500/20 border border-orange-400/50 py-1 text-[10px] font-bold text-orange-200 hover:bg-orange-500/30 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            New War Wave (Respawn Bounties)
          </button>
        </div>
      </div>

      {/* Bottom Hand-Sign Jutsu + Transformation Bar */}
      <div className="fixed bottom-4 left-1/2 z-10 flex w-[min(1060px,96vw)] -translate-x-1/2 flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/92 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400">Hand Signs:</span>
            {([['tiger', 'Z · Tiger'], ['dragon', 'X · Dragon'], ['ram', 'C · Ram']] as const).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => { cmdRef.current.seal = id; }}
                className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-900/50 cursor-pointer"
              >
                {lbl}
              </button>
            ))}
            <span className="ml-2 text-[11px] font-mono-tabular text-sky-300">
              {activeSeals.length ? activeSeals.join(' → ') : 'Chain 3 for +35% DMG'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              const order: FormId[] = ['none', 'sage', 'cloak', 'susanoo'];
              setForm(order[(order.indexOf(form) + 1) % order.length]);
              arcadeSfx.transform();
            }}
            className="rounded-lg bg-orange-500 px-3 py-1 text-[11px] font-black text-slate-950 cursor-pointer"
          >
            [G] Form: {form.toUpperCase()}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {JUTSUS.map((j, idx) => (
            <button
              key={j.id}
              type="button"
              onClick={() => { cmdRef.current.jutsu = j.id; }}
              className="flex flex-col items-start rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-left hover:border-orange-400 cursor-pointer"
            >
              <span className="flex items-center gap-1 text-[11px] font-bold text-white whitespace-nowrap">
                {j.kind === 'fireball' ? <Flame className="h-3 w-3 text-orange-400" />
                  : j.kind === 'rasengan' ? <Sparkles className="h-3 w-3 text-sky-400" />
                  : j.kind === 'chidori' ? <Zap className="h-3 w-3 text-yellow-400" />
                  : j.kind === 'waterdragon' ? <Droplets className="h-3 w-3 text-cyan-400" />
                  : j.kind === 'amaterasu' ? <Flame className="h-3 w-3 text-purple-400" />
                  : <Shield className="h-3 w-3 text-amber-400" />}
                [{idx + 1}] {j.name}
              </span>
              <span className="text-[10px] text-slate-400">{j.combo.join('-')}</span>
            </button>
          ))}
        </div>
        <div className="text-center text-[10px] text-slate-400">
          A/D Run · W/Space Double-Jump · Wall-Run · Q Kunai · J Strike · Shift Sub · Hold E Charge · G Transform
        </div>
      </div>
    </div>
  );
}
