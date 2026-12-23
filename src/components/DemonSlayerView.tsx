import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flame, Moon, Shield, Sun, Wind, Zap } from 'lucide-react';
import { arcadeSfx } from '../game/synthSfx';

type BreathingId = 'water' | 'flame' | 'thunder' | 'sun' | 'moon' | 'blood';

interface BreathingSpec {
  id: BreathingId;
  name: string;
  color: string;
  accent: string;
  forms: [string, string, string, string];
  desc: string;
}

const BREATHINGS: BreathingSpec[] = [
  { id: 'water', name: 'Water Breathing', color: '#38bdf8', accent: '#e0f2fe', forms: ['Water Surface Slash', 'Water Wheel', 'Flowing Dance', 'Dead Calm'], desc: 'Fluid wave slashes with a counter-ready Dead Calm barrier.' },
  { id: 'flame', name: 'Flame Breathing', color: '#f97316', accent: '#fde047', forms: ['Unknowing Fire', 'Rising Scorching Sun', 'Blooming Flame', 'Ninth Form: Rengoku'], desc: 'Heavy blazing arcs with fiery dash finishers.' },
  { id: 'thunder', name: 'Thunder Breathing', color: '#facc15', accent: '#fef9c3', forms: ['Thunderclap & Flash', 'Rice Spirit', 'Thunder Swarm', 'Godspeed'], desc: 'Instant lightning blinks that slice clean through bosses.' },
  { id: 'sun', name: 'Sun Breathing', color: '#ef4444', accent: '#fde047', forms: ['Dance', 'Clear Blue Sky', 'Raging Sun', 'Thirteenth Form'], desc: 'Scorching solar rings that burn away demon regeneration.' },
  { id: 'moon', name: 'Moon Breathing', color: '#a855f7', accent: '#e9d5ff', forms: ['Dark Moon', 'Pearl Flower', 'Calamity Moon', 'Perpetual Night'], desc: 'Wide crescent blade storms with chaotic mini-moons.' },
  { id: 'blood', name: 'Demon Blood Art', color: '#e11d48', accent: '#fda4af', forms: ['Blood Thread', 'Crimson Cage', 'Vein Surge', 'Scarlet Requiem'], desc: 'Razor blood ribbons that steal HP on every hit.' },
];

interface MoonBoss {
  name: string;
  title: string;
  hp: number;
  speed: number;
  color: string;
  accent: string;
  atkRate: number;
}

const UPPER_MOONS: MoonBoss[] = [
  { name: 'Rui', title: 'Lower Moon 5', hp: 360, speed: 155, color: '#e2e8f0', accent: '#ef4444', atkRate: 2.0 },
  { name: 'Gyutaro', title: 'Upper Moon 6', hp: 520, speed: 190, color: '#10b981', accent: '#e11d48', atkRate: 1.7 },
  { name: 'Akaza', title: 'Upper Moon 3', hp: 720, speed: 225, color: '#3b82f6', accent: '#ec4899', atkRate: 1.45 },
  { name: 'Kokushibo', title: 'Upper Moon 1', hp: 960, speed: 245, color: '#7e22ce', accent: '#fde047', atkRate: 1.28 },
  { name: 'Muzan', title: 'Demon King', hp: 1280, speed: 265, color: '#be123c', accent: '#0f172a', atkRate: 1.12 },
];

const SAVE_KEY = 'shibuya_demon_slayer_v1';

function loadCleared(): number {
  try {
    return Number(localStorage.getItem(SAVE_KEY)) || 0;
  } catch {
    return 0;
  }
}

interface DemonSlayerViewProps {
  onExit: () => void;
}

export function DemonSlayerView({ onExit }: DemonSlayerViewProps) {
  const [styleId, setStyleId] = useState<BreathingId>('water');
  const [bossIdx, setBossIdx] = useState(0);
  const [runId, setRunId] = useState(0);
  const [clearedMax, setClearedMax] = useState(() => loadCleared());
  const [hud, setHud] = useState({
    hp: 260,
    maxHp: 260,
    breath: 100,
    bossHp: 360,
    bossMaxHp: 360,
    telegraph: false,
    parryWindow: false,
    banner: '',
    cds: [0, 0, 0, 0],
    outcome: null as 'win' | 'lose' | null,
    combo: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const styleRef = useRef<BreathingId>('water');
  styleRef.current = styleId;
  const cmdRef = useRef<{ form: number | null; parry: boolean; restart: boolean }>({ form: null, parry: false, restart: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 1280;
    const H = 720;
    const GROUND = 570;
    canvas.width = W;
    canvas.height = H;

    const bossSpec = UPPER_MOONS[bossIdx];
    const p = {
      x: 280, y: GROUND, vx: 0, vy: 0, facing: 1,
      hp: 260, maxHp: 260, breath: 100,
      atkCd: 0, parryTimer: 0, dashCd: 0, invuln: 0, deadCalm: 0,
      combo: 0, hitFlash: 0,
    };
    const b = {
      x: 960, y: GROUND, vx: 0, facing: -1,
      hp: bossSpec.hp, maxHp: bossSpec.hp,
      atkTimer: 1.5, telegraphTimer: 0, stunTimer: 0, hitFlash: 0,
    };

    const arcs: Array<{ x: number; y: number; ang: number; r: number; color: string; accent: string; kind: BreathingId; life: number; maxLife: number }> = [];
    const petals: Array<{ x: number; y: number; vx: number; vy: number; s: number }> = [];
    for (let i = 0; i < 28; i++) {
      petals.push({ x: Math.random() * W, y: Math.random() * H, vx: -25 - Math.random() * 25, vy: 18 + Math.random() * 24, s: 2 + Math.random() * 3 });
    }
    const floats: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    const sparks: Array<{ x: number; y: number; vx: number; vy: number; color: string; life: number }> = [];
    let shake = 0;
    let hitstop = 0;
    let banner = `${bossSpec.title.toUpperCase()}: ${bossSpec.name.toUpperCase()}`;
    let bannerTimer = 2.2;
    let outcome: 'win' | 'lose' | null = null;
    const cds = [0, 0, 0, 0];
    const keys = new Set<string>();
    let hudTimer = 0;
    let t = 0;

    const showBanner = (txt: string, sec = 1.6) => { banner = txt; bannerTimer = sec; };
    const spawnSparks = (x: number, y: number, color: string, count = 14) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 260;
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 0.35 + Math.random() * 0.25 });
      }
    };

    const damageBoss = (dmg: number, label?: string, lifesteal = false) => {
      const style = BREATHINGS.find((s) => s.id === styleRef.current)!;
      const mult = b.stunTimer > 0 ? 1.5 : 1 + (p.breath / 100) * 0.28;
      const final = Math.round(dmg * mult);
      b.hp = Math.max(0, b.hp - final);
      b.hitFlash = 0.14;
      p.combo += 1;
      if (lifesteal || style.id === 'blood') {
        p.hp = Math.min(p.maxHp, p.hp + Math.round(final * 0.18));
      }
      floats.push({ x: b.x, y: b.y - 105, text: label ? `${label} -${final}` : `-${final}`, color: style.accent, life: 0.85 });
      spawnSparks(b.x, b.y - 52, style.color, 12);
      shake = Math.max(shake, dmg >= 45 ? 11 : 5);
      hitstop = dmg >= 45 ? 0.055 : 0.02;
      arcadeSfx.hit(dmg >= 45);
      if (b.hp <= 0 && !outcome) {
        outcome = 'win';
        arcadeSfx.levelUp();
        showBanner(`${bossSpec.name.toUpperCase()} DECAPITATED!`, 4);
        const nextClear = Math.max(clearedMax, bossIdx + 1);
        setClearedMax(nextClear);
        try { localStorage.setItem(SAVE_KEY, String(nextClear)); } catch { /* ignore */ }
      }
    };

    const castForm = (slot: number) => {
      if (outcome || cds[slot] > 0) return;
      const style = BREATHINGS.find((s) => s.id === styleRef.current)!;
      const cost = slot === 3 ? 28 : 16;
      if (p.breath < cost) return;
      p.breath -= cost;
      cds[slot] = slot === 3 ? 5.5 : 2.6;
      const dir = b.x >= p.x ? 1 : -1;
      p.facing = dir;
      showBanner(`${style.forms[slot].toUpperCase()}!`, 1.3);

      if (style.id === 'thunder' && (slot === 0 || slot === 3)) {
        arcadeSfx.thunder();
        const prevX = p.x;
        p.x = Math.max(80, Math.min(W - 80, b.x + dir * 105));
        arcs.push({ x: (prevX + p.x) / 2, y: p.y - 48, ang: 0, r: Math.abs(p.x - prevX) * 0.55, color: style.color, accent: style.accent, kind: style.id, life: 0.36, maxLife: 0.36 });
        damageBoss(slot === 3 ? 92 : 52, style.id === 'thunder' ? 'FLASH' : undefined);
        return;
      }

      if (style.id === 'water' && slot === 3) {
        p.deadCalm = 2.0;
        p.invuln = 2.0;
        arcadeSfx.parry();
        arcs.push({ x: p.x, y: p.y - 48, ang: 0, r: 120, color: style.color, accent: style.accent, kind: style.id, life: 0.65, maxLife: 0.65 });
        return;
      }

      // Lunge forward into dramatic painted elemental slash!
      p.x = Math.max(80, Math.min(W - 80, p.x + dir * (slot === 3 ? 220 : 120)));
      const hits = slot === 3 ? 3 : slot === 2 ? 2 : 1;
      for (let h = 0; h < hits; h++) {
        arcs.push({
          x: p.x + dir * 56,
          y: p.y - 52 + (h - 1) * 14,
          ang: (h - 1) * 0.45 + (dir < 0 ? Math.PI : 0),
          r: slot === 3 ? 130 : 96,
          color: style.color,
          accent: style.accent,
          kind: style.id,
          life: 0.42,
          maxLife: 0.42,
        });
      }
      arcadeSfx.slash();
      if (Math.abs(b.x - p.x) < 250) {
        damageBoss(slot === 3 ? 86 : 44 + slot * 10, undefined, style.id === 'blood');
      }
    };

    const doParry = () => {
      if (outcome || p.parryTimer > 0) return;
      p.parryTimer = 0.34;
      if (b.telegraphTimer > 0) {
        b.telegraphTimer = 0;
        b.stunTimer = 2.1;
        b.atkTimer = 2.3;
        p.breath = Math.min(100, p.breath + 26);
        arcadeSfx.parry();
        spawnSparks((p.x + b.x) / 2, GROUND - 58, '#fde047', 26);
        showBanner('PERFECT PARRY! BOSS STAGGERED!', 1.8);
        shake = 10;
        hitstop = 0.08;
      }
    };

    const doSlash = () => {
      if (outcome || p.atkCd > 0) return;
      const style = BREATHINGS.find((s) => s.id === styleRef.current)!;
      p.atkCd = 0.24;
      p.facing = b.x >= p.x ? 1 : -1;
      arcs.push({
        x: p.x + p.facing * 52,
        y: p.y - 50,
        ang: (Math.random() - 0.5) * 0.8 + (p.facing < 0 ? Math.PI : 0),
        r: 72,
        color: style.color,
        accent: style.accent,
        kind: style.id,
        life: 0.24,
        maxLife: 0.24,
      });
      arcadeSfx.slash();
      if (Math.abs(b.x - p.x) < 160 && Math.abs(b.y - p.y) < 100) {
        damageBoss(22, undefined, style.id === 'blood');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === 'j') doSlash();
      if (k === 'f') doParry();
      if (k === '1') castForm(0);
      if (k === '2') castForm(1);
      if (k === '3') castForm(2);
      if (k === '4') castForm(3);
      if ((k === 'shift' || k === ' ') && p.dashCd <= 0) {
        p.dashCd = 0.65;
        p.invuln = 0.24;
        const dir = keys.has('a') ? -1 : keys.has('d') ? 1 : p.facing;
        p.x = Math.max(70, Math.min(W - 70, p.x + dir * 185));
        arcadeSfx.teleport();
      }
      if (k === 'w' && p.y >= GROUND - 1) p.vy = -520;
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onMouseDown = (e: MouseEvent) => { if (e.button === 2) doParry(); else doSlash(); };
    const onContext = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('contextmenu', onContext);

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (hitstop > 0) { hitstop -= rawDt; raf = requestAnimationFrame(tick); return; }
      const dt = rawDt;
      t += dt;

      if (cmdRef.current.form !== null) { castForm(cmdRef.current.form); cmdRef.current.form = null; }
      if (cmdRef.current.parry) { doParry(); cmdRef.current.parry = false; }

      p.atkCd = Math.max(0, p.atkCd - dt);
      p.parryTimer = Math.max(0, p.parryTimer - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.invuln = Math.max(0, p.invuln - dt);
      p.deadCalm = Math.max(0, p.deadCalm - dt);
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      b.stunTimer = Math.max(0, b.stunTimer - dt);
      bannerTimer = Math.max(0, bannerTimer - dt);
      if (bannerTimer <= 0) banner = '';
      shake = Math.max(0, shake - dt * 24);
      for (let i = 0; i < 4; i++) cds[i] = Math.max(0, cds[i] - dt);

      const breathingHold = keys.has('e');
      p.breath = Math.min(100, p.breath + dt * (breathingHold ? 28 : 9.5));

      if (!outcome) {
        let mv = 0;
        if (keys.has('a') || keys.has('arrowleft')) mv -= 1;
        if (keys.has('d') || keys.has('arrowright')) mv += 1;
        if (mv !== 0) p.facing = mv;
        p.x = Math.max(70, Math.min(W - 70, p.x + mv * (breathingHold ? 150 : 320) * dt));
        p.vy += 1300 * dt;
        p.y += p.vy * dt;
        if (p.y > GROUND) { p.y = GROUND; p.vy = 0; }

        // Upper Moon Boss AI
        if (b.stunTimer <= 0) {
          b.facing = p.x >= b.x ? 1 : -1;
          const dist = Math.abs(p.x - b.x);
          if (b.telegraphTimer > 0) {
            b.telegraphTimer -= dt;
            if (b.telegraphTimer <= 0) {
              // Execute attack!
              b.x = Math.max(80, Math.min(W - 80, b.x + b.facing * Math.min(170, dist * 0.7)));
              arcs.push({ x: b.x + b.facing * 50, y: GROUND - 50, ang: b.facing < 0 ? Math.PI : 0, r: 95, color: bossSpec.accent, accent: bossSpec.color, kind: 'moon', life: 0.35, maxLife: 0.35 });
              if (Math.abs(p.x - b.x) < 165) {
                if (p.deadCalm > 0) {
                  showBanner('DEAD CALM COUNTER!', 1.4);
                  damageBoss(75, 'COUNTER');
                  p.deadCalm = 0;
                } else if (p.parryTimer > 0) {
                  doParry();
                } else if (p.invuln <= 0) {
                  const dmg = 26 + bossIdx * 6;
                  p.hp = Math.max(0, p.hp - dmg);
                  p.hitFlash = 0.2;
                  p.combo = 0;
                  shake = 9;
                  floats.push({ x: p.x, y: p.y - 102, text: `-${dmg}`, color: '#fb7185', life: 0.8 });
                  arcadeSfx.hit(true);
                  if (p.hp <= 0) {
                    outcome = 'lose';
                    showBanner('SLAIN BY THE UPPER MOON', 4);
                    arcadeSfx.fail();
                  }
                }
              }
              b.atkTimer = bossSpec.atkRate;
            }
          } else {
            if (dist > 130) b.x += b.facing * bossSpec.speed * dt;
            b.atkTimer -= dt;
            if (b.atkTimer <= 0 && dist < 240) {
              b.telegraphTimer = 0.62;
              showBanner('RED FLASH — PARRY [F]!', 0.6);
            }
          }
        }
      }

      // Update FX
      for (const pt of petals) {
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        if (pt.y > H) pt.y = -10;
        if (pt.x < -10) pt.x = W + 10;
      }
      for (let i = arcs.length - 1; i >= 0; i--) { arcs[i].life -= dt; if (arcs[i].life <= 0) arcs.splice(i, 1); }
      for (let i = sparks.length - 1; i >= 0; i--) { sparks[i].x += sparks[i].vx * dt; sparks[i].y += sparks[i].vy * dt; sparks[i].life -= dt; if (sparks[i].life <= 0) sparks.splice(i, 1); }
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= dt * 36; floats[i].life -= dt; if (floats[i].life <= 0) floats.splice(i, 1); }

      // Render Moonlit Bamboo Arena
      ctx.save();
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
      sky.addColorStop(0, '#090b18');
      sky.addColorStop(0.65, '#191f38');
      sky.addColorStop(1, '#261f33');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Full crimson-white moon
      ctx.fillStyle = '#fef3c7';
      ctx.shadowColor = '#fde68a';
      ctx.shadowBlur = 42;
      ctx.beginPath(); ctx.arc(W * 0.72, 130, 68, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;

      // Bamboo silhouettes
      for (let i = 0; i < 18; i++) {
        const bx = (i * 84 + 22) % W;
        ctx.fillStyle = i % 2 === 0 ? '#0c1524' : '#111b2e';
        ctx.fillRect(bx, 0, 12 + (i % 3) * 4, GROUND);
      }

      // Ground path
      ctx.fillStyle = '#141724';
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, GROUND, W, 3);

      // Petals/embers
      ctx.fillStyle = 'rgba(248, 250, 252, 0.38)';
      for (const pt of petals) { ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.s, 0, Math.PI * 2); ctx.fill(); }

      const style = BREATHINGS.find((s) => s.id === styleRef.current)!;

      // Player Slayer silhouette with haori cape & nichirin blade
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.facing, 1);
      if (p.deadCalm > 0) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -48, 66 + Math.sin(t * 14) * 5, 0, Math.PI * 2); ctx.stroke();
      }
      if (p.parryTimer > 0) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(16, -48, 42, -1.1, 1.1); ctx.stroke();
      }
      // Body & haori
      ctx.fillStyle = p.hitFlash > 0 ? '#fff' : '#0f172a';
      ctx.fillRect(-16, -74, 32, 74);
      ctx.fillStyle = style.color;
      ctx.fillRect(-18, -68, 36, 40);
      // Head
      ctx.fillStyle = '#f3d2b8';
      ctx.beginPath(); ctx.arc(0, -86, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath(); ctx.arc(0, -90, 14, Math.PI, Math.PI * 2); ctx.fill();
      // Katana
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, -50); ctx.lineTo(54, -68); ctx.stroke();
      ctx.restore();

      // Upper Moon Boss silhouette
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(b.facing, 1);
      if (b.telegraphTimer > 0) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -56, 58 + Math.sin(t * 28) * 6, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = b.hitFlash > 0 ? '#fff' : b.stunTimer > 0 ? '#64748b' : bossSpec.color;
      ctx.fillRect(-20, -86, 40, 86);
      ctx.fillStyle = bossSpec.accent;
      ctx.fillRect(-22, -78, 44, 24);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(0, -100, 16, 0, Math.PI * 2); ctx.fill();
      // Demon eyes
      ctx.fillStyle = '#facc15';
      ctx.fillRect(3, -103, 5, 4);
      ctx.restore();

      // Painted elemental slash arcs!
      for (const a of arcs) {
        const prog = 1 - a.life / a.maxLife;
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.ang);
        ctx.globalAlpha = Math.max(0, 1 - prog);
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 18 * (1 - prog * 0.6);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, a.r, -1.05, 1.05);
        ctx.stroke();
        ctx.strokeStyle = a.accent;
        ctx.lineWidth = 7 * (1 - prog * 0.6);
        ctx.beginPath();
        ctx.arc(0, 0, a.r * 0.94, -0.95, 0.95);
        ctx.stroke();
        ctx.restore();
      }

      for (const sp of sparks) {
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x, sp.y, 4, 4);
      }
      for (const f of floats) {
        ctx.font = 'bold 17px sans-serif';
        ctx.fillStyle = f.color;
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
      }

      ctx.restore();

      hudTimer += dt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        setHud({
          hp: Math.round(p.hp),
          maxHp: p.maxHp,
          breath: Math.round(p.breath),
          bossHp: Math.round(b.hp),
          bossMaxHp: b.maxHp,
          telegraph: b.telegraphTimer > 0,
          parryWindow: p.parryTimer > 0,
          banner,
          cds: cds.map((v) => Number(v.toFixed(1))),
          outcome,
          combo: p.combo,
        });
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('contextmenu', onContext);
    };
  }, [bossIdx, runId]);

  const activeStyle = BREATHINGS.find((s) => s.id === styleId)!;
  const curBoss = UPPER_MOONS[bossIdx];
  const StyleIcon = styleId === 'water' ? Shield : styleId === 'flame' ? Flame : styleId === 'thunder' ? Zap : styleId === 'sun' ? Sun : styleId === 'moon' ? Moon : Wind;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b18] select-none">
      <canvas ref={canvasRef} className="h-full w-full object-contain" />

      {/* Top HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-4 p-4">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <div className="rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-white">
              Demon Slayer: Night Boss Rush
            </div>
          </div>

          <div className="w-64 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5">
            <div className="mb-1 flex justify-between text-[11px] font-bold">
              <span className="text-white">{activeStyle.name}</span>
              <span className="font-mono-tabular text-amber-300">{hud.combo} Hit</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded bg-slate-800">
              <div className="h-full bg-emerald-400" style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }} />
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded bg-slate-800">
              <div className="h-full" style={{ width: `${hud.breath}%`, backgroundColor: activeStyle.color }} />
            </div>
            <div className="mt-1 flex justify-between text-[10px] font-mono-tabular text-slate-400">
              <span>HP {hud.hp}/{hud.maxHp}</span>
              <span>Breath {hud.breath}%</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          {hud.banner && (
            <div className={`rounded-lg border px-4 py-1 text-xs font-black tracking-wider ${hud.telegraph ? 'border-rose-400 bg-rose-950/95 text-rose-200' : 'border-slate-600 bg-slate-950/92 text-white'}`}>
              {hud.banner}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex w-72 flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5">
          <div className="flex justify-between text-[11px] font-bold">
            <span className="text-rose-300">{curBoss.title}: {curBoss.name}</span>
            <span className="font-mono-tabular text-slate-400">{hud.bossHp}/{hud.bossMaxHp}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded bg-slate-800">
            <div className="h-full bg-rose-500" style={{ width: `${(hud.bossHp / hud.bossMaxHp) * 100}%` }} />
          </div>
          <div className="flex flex-wrap gap-1">
            {UPPER_MOONS.map((m, i) => (
              <button
                key={m.name}
                type="button"
                onClick={() => setBossIdx(i)}
                className={`rounded px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                  i === bossIdx ? 'bg-rose-500 text-white' : i < clearedMax ? 'bg-emerald-900/60 text-emerald-300' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Breathing Switcher + Forms */}
      <div className="fixed bottom-4 left-1/2 z-10 flex w-[min(980px,96vw)] -translate-x-1/2 flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/92 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {BREATHINGS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStyleId(st.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  st.id === styleId ? 'text-slate-950 border-white' : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
                style={st.id === styleId ? { backgroundColor: st.color } : undefined}
              >
                {st.name.replace(' Breathing', '')}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => { cmdRef.current.parry = true; }}
            className="rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-black text-slate-950 cursor-pointer"
          >
            [F] Parry
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {activeStyle.forms.map((formName, idx) => (
            <button
              key={formName}
              type="button"
              onClick={() => { cmdRef.current.form = idx; }}
              className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:border-sky-400 cursor-pointer"
            >
              <span className="flex items-center gap-1.5 truncate">
                <StyleIcon className="h-3.5 w-3.5 shrink-0" style={{ color: activeStyle.color }} />
                [{idx + 1}] {formName}
              </span>
              {hud.cds[idx] > 0 && <span className="font-mono-tabular text-[10px] text-slate-400">{hud.cds[idx]}s</span>}
            </button>
          ))}
        </div>
        <div className="text-center text-[10px] text-slate-400">
          A/D Move · W Jump · Shift Dash · Click/J Slash · F/Right-Click Parry · Hold E Focus Breath · 1–4 Forms
        </div>
      </div>

      {hud.outcome && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/70">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900 px-8 py-6 text-center">
            <h2 className="text-2xl font-black text-white">
              {hud.outcome === 'win' ? `${curBoss.name} Defeated!` : 'You Were Defeated'}
            </h2>
            <div className="flex gap-2">
              {hud.outcome === 'win' && bossIdx < UPPER_MOONS.length - 1 && (
                <button
                  type="button"
                  onClick={() => setBossIdx((i) => Math.min(UPPER_MOONS.length - 1, i + 1))}
                  className="rounded-lg bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 cursor-pointer"
                >
                  Next Upper Moon
                </button>
              )}
              <button
                type="button"
                onClick={() => setRunId((r) => r + 1)}
                className="rounded-lg bg-sky-500 px-5 py-2 text-xs font-black text-slate-950 cursor-pointer"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-lg bg-slate-700 px-5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
