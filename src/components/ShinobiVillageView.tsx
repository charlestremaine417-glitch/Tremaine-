import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flame, Shield, Sparkles, Zap } from 'lucide-react';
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
  kind: 'fireball' | 'rasengan' | 'chidori' | 'clones';
}

const JUTSUS: JutsuSpec[] = [
  { id: 'fireball', name: 'Fireball Jutsu', combo: ['tiger', 'dragon', 'tiger'], color: '#f97316', damage: 64, cost: 20, kind: 'fireball' },
  { id: 'rasengan', name: 'Rasengan Sphere', combo: ['dragon', 'tiger', 'ram'], color: '#38bdf8', damage: 78, cost: 24, kind: 'rasengan' },
  { id: 'chidori', name: 'Chidori Blitz', combo: ['ram', 'tiger', 'dragon'], color: '#facc15', damage: 72, cost: 22, kind: 'chidori' },
  { id: 'clones', name: 'Shadow Clone Army', combo: ['ram', 'ram', 'tiger'], color: '#fbbf24', damage: 28, cost: 28, kind: 'clones' },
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
  const [hud, setHud] = useState({
    hp: 260,
    maxHp: 260,
    chakra: 100,
    targetName: 'Sand Rogue',
    targetDist: 800,
    targetHp: 220,
    targetMaxHp: 220,
    banner: 'Weave Z / X / C hand signs or press 1–4 for Jutsu!',
    wallRunning: false,
    clones: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const formRef = useRef<FormId>('none');
  formRef.current = form;
  const cmdRef = useRef<{ seal: SealId | null; jutsu: string | null }>({ seal: null, jutsu: null });

  const saveProgress = (next: ShinobiSave) => {
    setSave(next);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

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
      subCd: 0, atkCd: 0, invuln: 0,
    };
    const enemies = BOUNTIES.map((b) => ({ ...b, y: GROUND_Y, maxHp: b.hp, hitFlash: 0, atkCd: 1.5, alive: true }));
    const clones: Array<{ x: number; y: number; life: number; atkCd: number }> = [];
    const projs: Array<{ x: number; y: number; vx: number; vy: number; color: string; r: number; dmg: number; life: number }> = [];
    const puffs: Array<{ x: number; y: number; r: number; color: string; life: number }> = [];
    const floats: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    const leaves: Array<{ x: number; y: number; vx: number; vy: number }> = Array.from({ length: 30 }, () => ({
      x: Math.random() * WORLD_W, y: Math.random() * GROUND_Y, vx: -30 - Math.random() * 25, vy: 18 + Math.random() * 18,
    }));

    let seals: SealId[] = [];
    let camX = 0;
    let banner = 'Explore the village rooftops & hunt Rogue Ninja Bounties!';
    let bannerTimer = 3.0;
    let shake = 0;
    const keys = new Set<string>();
    let hudTimer = 0;
    let t = 0;

    const showBanner = (txt: string, sec = 1.8) => { banner = txt; bannerTimer = sec; };
    const spawnPuff = (x: number, y: number, color = '#e2e8f0', r = 28) => {
      puffs.push({ x, y, r, color, life: 0.38 });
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
          if (e.alive && Math.abs(e.x - p.x) < 120 && Math.abs(e.y - p.y) < 100) {
            e.hp -= dmg; e.hitFlash = 0.2;
            floats.push({ x: e.x, y: e.y - 90, text: `-${dmg}`, color: '#facc15', life: 0.9 });
          }
        }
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
      if (k === '1') castJutsu(JUTSUS[0]);
      if (k === '2') castJutsu(JUTSUS[1]);
      if (k === '3') castJutsu(JUTSUS[2]);
      if (k === '4') castJutsu(JUTSUS[3]);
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
          if (e.alive && Math.abs(e.x - (p.x + p.facing * 52)) < 90 && Math.abs(e.y - p.y) < 88) {
            const dmg = Math.round(28 * mult);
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

      if (cmdRef.current.seal) { pushSeal(cmdRef.current.seal); cmdRef.current.seal = null; }
      if (cmdRef.current.jutsu) {
        const j = JUTSUS.find((x) => x.id === cmdRef.current.jutsu);
        if (j) castJutsu(j);
        cmdRef.current.jutsu = null;
      }

      p.subCd = Math.max(0, p.subCd - dt);
      p.atkCd = Math.max(0, p.atkCd - dt);
      p.invuln = Math.max(0, p.invuln - dt);
      bannerTimer = Math.max(0, bannerTimer - dt);
      if (bannerTimer <= 0) banner = '';
      shake = Math.max(0, shake - dt * 20);

      const charging = keys.has('e');
      p.chakra = Math.min(100, p.chakra + dt * (charging ? 34 : 9));
      if (formRef.current === 'cloak') p.hp = Math.min(p.maxHp, p.hp + dt * 4.5);

      let mv = 0;
      if (keys.has('a') || keys.has('arrowleft')) mv -= 1;
      if (keys.has('d') || keys.has('arrowright')) mv += 1;
      if (mv !== 0) p.facing = mv;
      const spd = formRef.current === 'cloak' ? 420 : formRef.current === 'sage' ? 370 : 320;
      p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + mv * (charging ? 80 : spd) * dt));

      // Chakra wall-running check against building sides!
      p.wallRunning = false;
      for (const b of BUILDINGS) {
        const touchingLeft = Math.abs(p.x - b.x) < 22 && p.y > b.y + 8 && p.y <= b.y + b.h + 10;
        const touchingRight = Math.abs(p.x - (b.x + b.w)) < 22 && p.y > b.y + 8 && p.y <= b.y + b.h + 10;
        if ((touchingLeft && keys.has('d')) || (touchingRight && keys.has('a')) || ((touchingLeft || touchingRight) && keys.has('w'))) {
          p.wallRunning = true;
          p.vy = -340;
          p.jumps = 0;
          if (Math.random() < 0.35) spawnPuff(p.x, p.y - 6, '#38bdf8', 10);
        }
      }

      const prevY = p.y;
      p.vy += 1280 * dt;
      p.y += p.vy * dt;
      p.onGround = false;

      // Rooftop landing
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
          if (Math.abs(dx) > 48) c.x += Math.sign(dx) * 280 * dt;
          else if (c.atkCd <= 0) {
            c.atkCd = 0.65; tgt.hp -= 18; tgt.hitFlash = 0.1;
            floats.push({ x: tgt.x, y: tgt.y - 78, text: 'CLONE -18', color: '#fde047', life: 0.6 });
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
            spawnPuff(pr.x, pr.y, pr.color, 44);
            floats.push({ x: e.x, y: e.y - 95, text: `-${pr.dmg}`, color: pr.color, life: 0.9 });
            pr.life = 0;
            arcadeSfx.hit(true);
            break;
          }
        }
        if (pr.life <= 0) projs.splice(i, 1);
      }

      // Enemies AI + Bounty Clear
      for (const e of enemies) {
        if (!e.alive) continue;
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.atkCd = Math.max(0, e.atkCd - dt);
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
        if (d < 460 && d > 72) e.x += Math.sign(p.x - e.x) * 140 * dt;
        if (d < 85 && Math.abs(e.y - p.y) < 70 && e.atkCd <= 0 && p.invuln <= 0) {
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

      // Distant Hokage Monument Cliff silhouette (parallax)
      ctx.save();
      ctx.translate(-camX * 0.2, 0);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(180, 260);
      ctx.lineTo(780, 240);
      ctx.lineTo(980, 310);
      ctx.lineTo(1600, 250);
      ctx.lineTo(2200, 300);
      ctx.lineTo(2600, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.translate(-camX + (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      // Buildings with tiled roofs
      for (const b of BUILDINGS) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#334155';
        ctx.fillRect(b.x + 12, b.y + 20, b.w - 24, b.h - 32);
        // Windows
        ctx.fillStyle = '#fde68a';
        for (let wy = b.y + 38; wy < b.y + b.h - 40; wy += 48) {
          for (let wx = b.x + 28; wx < b.x + b.w - 36; wx += 48) {
            ctx.fillRect(wx, wy, 20, 22);
          }
        }
        // Slanted roof eaves
        ctx.fillStyle = b.roofColor;
        ctx.fillRect(b.x - 14, b.y - 12, b.w + 28, 18);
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
        ctx.fillStyle = 'rgba(249,115,22,0.75)';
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
        ctx.fillRect(e.x - 18, e.y - 66, 36, 20);
        ctx.fillStyle = '#f3d2b8';
        ctx.beginPath(); ctx.arc(e.x, e.y - 88, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(e.x - 32, e.y - 114, 64, 6);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(e.x - 32, e.y - 114, 64 * Math.max(0, e.hp / e.maxHp), 6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(e.name, e.x, e.y - 122);
      }

      // Player Shinobi + Transformation Aura!
      ctx.save();
      ctx.translate(p.x, p.y);
      if (formRef.current === 'susanoo') {
        ctx.fillStyle = 'rgba(139, 92, 246, 0.25)';
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -64, 78 + Math.sin(t * 8) * 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (formRef.current === 'cloak') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -48, 48 + Math.sin(t * 16) * 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (formRef.current === 'sage') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -46, 40 + Math.sin(t * 10) * 4, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = formRef.current === 'cloak' ? '#ea580c' : '#0f172a';
      ctx.fillRect(-15, -72, 30, 72);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-15, -66, 30, 26);
      ctx.fillStyle = '#f3d2b8';
      ctx.beginPath(); ctx.arc(0, -84, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(0, -90, 14, Math.PI, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Projectiles, Puffs, Floats
      for (const pr of projs) {
        ctx.fillStyle = pr.color;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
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
              Shinobi Village War · {rank} ({save.ryo} Ryo)
            </div>
          </div>

          <div className="w-60 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 text-[11px]">
            <div className="mb-1 flex justify-between font-bold text-white">
              <span>{form === 'none' ? 'Base Shinobi' : form === 'sage' ? 'Sage Mode' : form === 'cloak' ? 'Tailed Beast Cloak' : 'Susanoo'}</span>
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

        <div className="w-64 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 text-[11px]">
          <div className="font-bold text-rose-300">Bounty: {hud.targetName}</div>
          <div className="text-slate-400">
            {hud.targetDist === 0 ? 'Cleared' : `${hud.targetDist > 0 ? '→ Right' : '← Left'} ${Math.abs(hud.targetDist)}m`}
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded bg-slate-800">
            <div className="h-full bg-rose-500" style={{ width: `${(hud.targetHp / hud.targetMaxHp) * 100}%` }} />
          </div>
        </div>
      </div>

      {/* Bottom Hand-Sign Jutsu + Transformation Bar */}
      <div className="fixed bottom-4 left-1/2 z-10 flex w-[min(980px,96vw)] -translate-x-1/2 flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/92 p-2.5">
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

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {JUTSUS.map((j, idx) => (
            <button
              key={j.id}
              type="button"
              onClick={() => { cmdRef.current.jutsu = j.id; }}
              className="flex flex-col items-start rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-left hover:border-orange-400 cursor-pointer"
            >
              <span className="flex items-center gap-1 text-[11px] font-bold text-white">
                {j.kind === 'fireball' ? <Flame className="h-3 w-3 text-orange-400" /> : j.kind === 'rasengan' ? <Sparkles className="h-3 w-3 text-sky-400" /> : j.kind === 'chidori' ? <Zap className="h-3 w-3 text-yellow-400" /> : <Shield className="h-3 w-3 text-amber-400" />}
                [{idx + 1}] {j.name}
              </span>
              <span className="text-[10px] text-slate-400">{j.combo.join('-')}</span>
            </button>
          ))}
        </div>
        <div className="text-center text-[10px] text-slate-400">
          A/D Run · W/Space Double-Jump · Hold into Walls for Chakra Wall-Run · J Strike · Shift Substitution · Hold E Charge Chakra
        </div>
      </div>
    </div>
  );
}
