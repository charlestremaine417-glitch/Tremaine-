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
  arena: 'bamboo' | 'district' | 'compass' | 'castle' | 'sunrise';
}

const UPPER_MOONS: MoonBoss[] = [
  { name: 'Rui', title: 'Lower Moon 5', hp: 380, speed: 158, color: '#e2e8f0', accent: '#ef4444', atkRate: 2.0, arena: 'bamboo' },
  { name: 'Gyutaro', title: 'Upper Moon 6', hp: 540, speed: 192, color: '#10b981', accent: '#e11d48', atkRate: 1.7, arena: 'district' },
  { name: 'Akaza', title: 'Upper Moon 3', hp: 740, speed: 228, color: '#3b82f6', accent: '#ec4899', atkRate: 1.45, arena: 'compass' },
  { name: 'Kokushibo', title: 'Upper Moon 1', hp: 980, speed: 248, color: '#7e22ce', accent: '#fde047', atkRate: 1.28, arena: 'castle' },
  { name: 'Muzan', title: 'Demon King', hp: 1320, speed: 268, color: '#be123c', accent: '#0f172a', atkRate: 1.12, arena: 'sunrise' },
];

const SAVE_KEY = 'shibuya_demon_slayer_v1';

function loadCleared(): number {
  try {
    return Number(localStorage.getItem(SAVE_KEY)) || 0;
  } catch {
    return 0;
  }
}

interface SlashArc {
  x: number;
  y: number;
  ang: number;
  r: number;
  color: string;
  accent: string;
  kind: BreathingId;
  life: number;
  maxLife: number;
  seed: number;
}

interface SlashWaveProj {
  x: number;
  y: number;
  vx: number;
  color: string;
  accent: string;
  reflected: boolean;
  dmg: number;
  life: number;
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
    bossHp: 380,
    bossMaxHp: 380,
    bossPhase2: false,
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
  const cmdRef = useRef<{ form: number | null; parry: boolean }>({ form: null, parry: false });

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
      combo: 0, hitFlash: 0, slashAnim: 0,
    };
    const b = {
      x: 960, y: GROUND, vx: 0, facing: -1,
      hp: bossSpec.hp, maxHp: bossSpec.hp,
      atkTimer: 1.5, waveTimer: 3.4, telegraphTimer: 0, stunTimer: 0, hitFlash: 0,
      phase2: false,
    };

    const arcs: SlashArc[] = [];
    const waves: SlashWaveProj[] = [];
    const petals: Array<{ x: number; y: number; vx: number; vy: number; s: number }> = [];
    for (let i = 0; i < 34; i++) {
      petals.push({ x: Math.random() * W, y: Math.random() * H, vx: -28 - Math.random() * 28, vy: 16 + Math.random() * 26, s: 2 + Math.random() * 3.2 });
    }
    const floats: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    const sparks: Array<{ x: number; y: number; vx: number; vy: number; color: string; life: number; r: number }> = [];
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
        const spd = 90 + Math.random() * 270;
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 0.35 + Math.random() * 0.25, r: 2 + Math.random() * 3 });
      }
    };

    const damageBoss = (dmg: number, label?: string, lifesteal = false) => {
      const style = BREATHINGS.find((s) => s.id === styleRef.current)!;
      const mult = b.stunTimer > 0 ? 1.55 : 1 + (p.breath / 100) * 0.3;
      const final = Math.round(dmg * mult);
      b.hp = Math.max(0, b.hp - final);
      b.hitFlash = 0.14;
      p.combo += 1;
      if (lifesteal || style.id === 'blood') {
        p.hp = Math.min(p.maxHp, p.hp + Math.round(final * 0.18));
      }
      floats.push({ x: b.x, y: b.y - 108, text: label ? `${label} -${final}` : `-${final}`, color: style.accent, life: 0.85 });
      spawnSparks(b.x, b.y - 52, style.color, 13);
      shake = Math.max(shake, dmg >= 45 ? 11 : 5);
      hitstop = dmg >= 45 ? 0.055 : 0.02;
      arcadeSfx.hit(dmg >= 45);

      if (!b.phase2 && b.hp > 0 && b.hp <= b.maxHp * 0.5) {
        b.phase2 = true;
        b.atkTimer = 1.0;
        b.waveTimer = 1.4;
        spawnSparks(b.x, b.y - 54, bossSpec.accent, 34);
        shake = 14;
        arcadeSfx.transform();
        showBanner(`${bossSpec.name.toUpperCase()} ENRAGED — PHASE 2! PARRY [F] WAVES!`, 2.6);
      }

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
      p.slashAnim = 0.28;
      showBanner(`${style.forms[slot].toUpperCase()}!`, 1.3);

      if (style.id === 'thunder' && (slot === 0 || slot === 3)) {
        arcadeSfx.thunder();
        const prevX = p.x;
        p.x = Math.max(80, Math.min(W - 80, b.x + dir * 115));
        arcs.push({ x: (prevX + p.x) / 2, y: p.y - 50, ang: 0, r: Math.abs(p.x - prevX) * 0.56, color: style.color, accent: style.accent, kind: style.id, life: 0.4, maxLife: 0.4, seed: Math.random() * 10 });
        damageBoss(slot === 3 ? 96 : 54, 'FLASH');
        return;
      }

      if (style.id === 'water' && slot === 3) {
        p.deadCalm = 2.1;
        p.invuln = 2.1;
        arcadeSfx.parry();
        arcs.push({ x: p.x, y: p.y - 48, ang: 0, r: 128, color: style.color, accent: style.accent, kind: style.id, life: 0.7, maxLife: 0.7, seed: Math.random() * 10 });
        return;
      }

      p.x = Math.max(80, Math.min(W - 80, p.x + dir * (slot === 3 ? 220 : 120)));
      const hits = slot === 3 ? 3 : slot === 2 ? 2 : 1;
      for (let h = 0; h < hits; h++) {
        arcs.push({
          x: p.x + dir * 58,
          y: p.y - 52 + (h - 1) * 16,
          ang: (h - 1) * 0.42 + (dir < 0 ? Math.PI : 0),
          r: slot === 3 ? 132 : 98,
          color: style.color,
          accent: style.accent,
          kind: style.id,
          life: 0.46,
          maxLife: 0.46,
          seed: Math.random() * 10 + h,
        });
      }
      arcadeSfx.slash();
      if (Math.abs(b.x - p.x) < 255) {
        damageBoss(slot === 3 ? 90 : 46 + slot * 10, undefined, style.id === 'blood');
      }
    };

    const doParry = () => {
      if (outcome || p.parryTimer > 0) return;
      p.parryTimer = 0.36;

      // Check reflecting incoming slash wave projectile first!
      let reflectedAny = false;
      for (const wv of waves) {
        if (!wv.reflected && Math.abs(wv.x - p.x) < 125 && Math.abs(wv.y - (p.y - 50)) < 110) {
          wv.reflected = true;
          wv.vx = -wv.vx * 1.45;
          wv.color = '#fde047';
          wv.accent = '#ffffff';
          wv.dmg = Math.round(wv.dmg * 2.2);
          wv.life = 2.0;
          reflectedAny = true;
          p.breath = Math.min(100, p.breath + 22);
          spawnSparks(wv.x, wv.y, '#fde047', 24);
          arcadeSfx.parry();
          shake = 9;
          hitstop = 0.065;
          showBanner('WAVE DEFLECTED! +COUNTER!', 1.4);
        }
      }
      if (reflectedAny) return;

      if (b.telegraphTimer > 0) {
        b.telegraphTimer = 0;
        b.stunTimer = 2.2;
        b.atkTimer = 2.3;
        p.breath = Math.min(100, p.breath + 28);
        arcadeSfx.parry();
        spawnSparks((p.x + b.x) / 2, GROUND - 58, '#fde047', 28);
        showBanner('PERFECT PARRY! BOSS STAGGERED!', 1.8);
        shake = 11;
        hitstop = 0.08;
      }
    };

    const doSlash = () => {
      if (outcome || p.atkCd > 0) return;
      const style = BREATHINGS.find((s) => s.id === styleRef.current)!;
      p.atkCd = 0.23;
      p.slashAnim = 0.18;
      p.facing = b.x >= p.x ? 1 : -1;
      arcs.push({
        x: p.x + p.facing * 54,
        y: p.y - 50,
        ang: (Math.random() - 0.5) * 0.75 + (p.facing < 0 ? Math.PI : 0),
        r: 76,
        color: style.color,
        accent: style.accent,
        kind: style.id,
        life: 0.28,
        maxLife: 0.28,
        seed: Math.random() * 10,
      });
      arcadeSfx.slash();
      if (Math.abs(b.x - p.x) < 165 && Math.abs(b.y - p.y) < 100) {
        damageBoss(24, undefined, style.id === 'blood');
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
        p.dashCd = 0.62;
        p.invuln = 0.24;
        const dir = keys.has('a') ? -1 : keys.has('d') ? 1 : p.facing;
        p.x = Math.max(70, Math.min(W - 70, p.x + dir * 195));
        spawnSparks(p.x, p.y - 45, '#e2e8f0', 8);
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
      p.slashAnim = Math.max(0, p.slashAnim - dt);
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      b.stunTimer = Math.max(0, b.stunTimer - dt);
      bannerTimer = Math.max(0, bannerTimer - dt);
      if (bannerTimer <= 0) banner = '';
      shake = Math.max(0, shake - dt * 24);
      for (let i = 0; i < 4; i++) cds[i] = Math.max(0, cds[i] - dt);

      const breathingHold = keys.has('e');
      p.breath = Math.min(100, p.breath + dt * (breathingHold ? 30 : 10));

      if (!outcome) {
        let mv = 0;
        if (keys.has('a') || keys.has('arrowleft')) mv -= 1;
        if (keys.has('d') || keys.has('arrowright')) mv += 1;
        if (mv !== 0) p.facing = mv;
        p.x = Math.max(70, Math.min(W - 70, p.x + mv * (breathingHold ? 150 : 330) * dt));
        p.vy += 1300 * dt;
        p.y += p.vy * dt;
        if (p.y > GROUND) { p.y = GROUND; p.vy = 0; }

        // Upper Moon Boss AI
        if (b.stunTimer <= 0) {
          b.facing = p.x >= b.x ? 1 : -1;
          const dist = Math.abs(p.x - b.x);
          const rateScale = b.phase2 ? 0.72 : 1;

          // Phase 2 ranged slash waves that can be PARRIED [F] back!
          if (b.phase2) {
            b.waveTimer -= dt;
            if (b.waveTimer <= 0) {
              b.waveTimer = Math.max(2.1, bossSpec.atkRate * 1.9);
              waves.push({
                x: b.x + b.facing * 42,
                y: GROUND - 56,
                vx: b.facing * (440 + bossIdx * 36),
                color: bossSpec.accent,
                accent: bossSpec.color,
                reflected: false,
                dmg: 22 + bossIdx * 5,
                life: 3.0,
              });
              arcadeSfx.slash();
              showBanner('INCOMING SLASH WAVE — PARRY [F]!', 0.9);
            }
          }

          if (b.telegraphTimer > 0) {
            b.telegraphTimer -= dt;
            if (b.telegraphTimer <= 0) {
              b.x = Math.max(80, Math.min(W - 80, b.x + b.facing * Math.min(185, dist * 0.75)));
              arcs.push({ x: b.x + b.facing * 50, y: GROUND - 52, ang: b.facing < 0 ? Math.PI : 0, r: 98, color: bossSpec.accent, accent: bossSpec.color, kind: 'moon', life: 0.36, maxLife: 0.36, seed: t });
              if (Math.abs(p.x - b.x) < 168) {
                if (p.deadCalm > 0) {
                  showBanner('DEAD CALM COUNTER!', 1.4);
                  damageBoss(78, 'COUNTER');
                  p.deadCalm = 0;
                } else if (p.parryTimer > 0) {
                  doParry();
                } else if (p.invuln <= 0) {
                  const dmg = 24 + bossIdx * 6 + (b.phase2 ? 6 : 0);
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
              b.atkTimer = bossSpec.atkRate * rateScale;
            }
          } else {
            if (dist > 130) b.x += b.facing * bossSpec.speed * (b.phase2 ? 1.24 : 1) * dt;
            b.atkTimer -= dt;
            if (b.atkTimer <= 0 && dist < 245) {
              b.telegraphTimer = b.phase2 ? 0.56 : 0.65;
              showBanner('RED FLASH — PARRY [F]!', 0.6);
            }
          }
        }
      }

      // Slash wave projectiles update
      for (let i = waves.length - 1; i >= 0; i--) {
        const wv = waves[i];
        wv.x += wv.vx * dt;
        wv.life -= dt;
        if (!wv.reflected) {
          if (Math.abs(wv.x - p.x) < 42 && Math.abs(wv.y - (p.y - 50)) < 68) {
            if (p.deadCalm > 0 || p.parryTimer > 0) {
              wv.reflected = true;
              wv.vx = -wv.vx * 1.45;
              wv.color = '#fde047';
              wv.accent = '#ffffff';
              wv.dmg = Math.round(wv.dmg * 2.2);
              p.breath = Math.min(100, p.breath + 22);
              arcadeSfx.parry();
              showBanner('WAVE DEFLECTED!', 1.2);
              spawnSparks(wv.x, wv.y, '#fde047', 22);
              continue;
            }
            if (p.invuln <= 0) {
              p.hp = Math.max(0, p.hp - wv.dmg);
              p.hitFlash = 0.2;
              p.combo = 0;
              shake = 8;
              floats.push({ x: p.x, y: p.y - 102, text: `-${wv.dmg}`, color: '#fb7185', life: 0.8 });
              arcadeSfx.hit(true);
              wv.life = 0;
              if (p.hp <= 0) {
                outcome = 'lose';
                showBanner('SLAIN BY THE UPPER MOON', 4);
                arcadeSfx.fail();
              }
            }
          }
        } else if (Math.abs(wv.x - b.x) < 52) {
          b.stunTimer = Math.max(b.stunTimer, 1.5);
          damageBoss(wv.dmg, 'DEFLECT');
          wv.life = 0;
        }
        if (wv.life <= 0 || wv.x < -80 || wv.x > W + 80) waves.splice(i, 1);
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

      // Render Distinct Per-Boss Arena Theme
      ctx.save();
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
      if (bossSpec.arena === 'bamboo') {
        sky.addColorStop(0, '#070b1a'); sky.addColorStop(0.65, '#122038'); sky.addColorStop(1, '#1d243b');
      } else if (bossSpec.arena === 'district') {
        sky.addColorStop(0, '#1a0c1f'); sky.addColorStop(0.6, '#3b1838'); sky.addColorStop(1, '#582532');
      } else if (bossSpec.arena === 'compass') {
        sky.addColorStop(0, '#060c1f'); sky.addColorStop(0.65, '#12254d'); sky.addColorStop(1, '#1f1c3d');
      } else if (bossSpec.arena === 'castle') {
        sky.addColorStop(0, '#160d0b'); sky.addColorStop(0.55, '#2b1912'); sky.addColorStop(1, '#3f2214');
      } else {
        sky.addColorStop(0, '#1c0b16'); sky.addColorStop(0.5, '#7c1d2c'); sky.addColorStop(0.85, '#ea580c'); sky.addColorStop(1, '#fde047');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Theme backdrops
      if (bossSpec.arena === 'bamboo') {
        ctx.fillStyle = '#fef3c7';
        ctx.shadowColor = '#fde68a'; ctx.shadowBlur = 44;
        ctx.beginPath(); ctx.arc(W * 0.74, 130, 68, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        for (let i = 0; i < 18; i++) {
          const bx = (i * 84 + 22) % W;
          ctx.fillStyle = i % 2 === 0 ? '#091522' : '#0f1f30';
          ctx.fillRect(bx, 0, 12 + (i % 3) * 5, GROUND);
          ctx.fillStyle = '#1e3a4c';
          for (let ny = 60; ny < GROUND; ny += 90) ctx.fillRect(bx - 1, ny, 14 + (i % 3) * 5, 3);
        }
      } else if (bossSpec.arena === 'district') {
        // Pagoda rooflines & glowing red lanterns
        for (let i = 0; i < 6; i++) {
          const rx = i * 240 - 20;
          ctx.fillStyle = '#241023';
          ctx.fillRect(rx, 240 + (i % 2) * 35, 190, GROUND);
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(rx - 18, 226 + (i % 2) * 35, 226, 18);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
          for (let wy = 265 + (i % 2) * 35; wy < GROUND - 60; wy += 62) {
            ctx.fillRect(rx + 28, wy, 40, 32); ctx.fillRect(rx + 108, wy, 40, 32);
          }
        }
        // Lantern string
        ctx.strokeStyle = '#1f0b18'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 140); ctx.quadraticCurveTo(W * 0.5, 225, W, 140); ctx.stroke();
        for (let i = 1; i <= 9; i++) {
          const lx = (W / 10) * i;
          const u = i / 10;
          const ly = (1 - u) * (1 - u) * 140 + 2 * (1 - u) * u * 225 + u * u * 140;
          ctx.fillStyle = i % 2 === 0 ? '#f43f5e' : '#fb923c';
          ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 18;
          ctx.beginPath(); ctx.ellipse(lx, ly + 14, 12, 16, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowBlur = 0;
      } else if (bossSpec.arena === 'compass') {
        // Moon + Akaza snowflake compass floor sigil
        ctx.fillStyle = '#dbeafe';
        ctx.shadowColor = '#60a5fa'; ctx.shadowBlur = 36;
        ctx.beginPath(); ctx.arc(W * 0.5, 130, 56, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.save();
        ctx.translate(b.x, GROUND + 18);
        ctx.scale(1, 0.25);
        ctx.rotate(t * 0.45);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, 180, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * 200, Math.sin(ang) * 200); ctx.stroke();
        }
        ctx.restore();
      } else if (bossSpec.arena === 'castle') {
        // Infinity Castle floating wooden beams & golden shoji doors
        for (let i = 0; i < 8; i++) {
          const bx = (i * 190 + Math.sin(t * 0.4 + i) * 24) % W;
          const by = 80 + (i % 3) * 125;
          ctx.fillStyle = '#4c2817';
          ctx.fillRect(bx, by, 140, 18);
          ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
          ctx.fillRect(bx + 18, by - 78, 56, 78);
          ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
          ctx.strokeRect(bx + 18, by - 78, 56, 78);
        }
      } else {
        // Sunrise final battle blazing sun on horizon
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = '#f97316'; ctx.shadowBlur = 70;
        ctx.beginPath(); ctx.arc(W * 0.5, GROUND - 20, 128 + Math.sin(t * 2) * 5, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        for (let i = 0; i < 12; i++) {
          const rx = i * 115;
          ctx.fillStyle = '#1f0d12';
          ctx.fillRect(rx, GROUND - 38 - (i % 4) * 28, 70, 38 + (i % 4) * 28);
        }
      }

      // Ground path
      ctx.fillStyle = bossSpec.arena === 'castle' ? '#2c1810' : bossSpec.arena === 'sunrise' ? '#1c0f12' : '#111625';
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = bossSpec.arena === 'compass' ? '#38bdf8' : bossSpec.arena === 'sunrise' ? '#fb923c' : '#334155';
      ctx.fillRect(0, GROUND, W, 3);

      // Ambient petals / embers
      ctx.fillStyle = bossSpec.arena === 'sunrise' ? 'rgba(251, 191, 36, 0.72)' : bossSpec.arena === 'district' ? 'rgba(251, 113, 133, 0.55)' : 'rgba(248, 250, 252, 0.42)';
      for (const pt of petals) { ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.s, 0, Math.PI * 2); ctx.fill(); }

      const style = BREATHINGS.find((s) => s.id === styleRef.current)!;

      // Player Slayer silhouette with patterned fluttering haori cape & nichirin blade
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
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(18, -48, 44, -1.15, 1.15); ctx.stroke();
      }
      // Fluttering haori cape
      const flutter = Math.sin(t * 11) * 7;
      ctx.fillStyle = style.color;
      ctx.beginPath();
      ctx.moveTo(-12, -68);
      ctx.lineTo(-42 - flutter, -18);
      ctx.lineTo(-8, -22);
      ctx.closePath();
      ctx.fill();
      // Torso & legs
      ctx.fillStyle = p.hitFlash > 0 ? '#fff' : '#0f172a';
      ctx.fillRect(-15, -74, 30, 74);
      // Haori front checkered trim
      ctx.fillStyle = style.color;
      ctx.fillRect(-17, -68, 34, 38);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-14, -56, 10, 10); ctx.fillRect(4, -56, 10, 10);
      ctx.fillRect(-4, -44, 10, 10);
      // Head & hair
      ctx.fillStyle = '#f3d2b8';
      ctx.beginPath(); ctx.arc(0, -86, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath(); ctx.arc(0, -90, 14, Math.PI, Math.PI * 2); ctx.fill();
      // Glowing Nichirin Blade (swings on slash!)
      ctx.save();
      ctx.translate(10, -52);
      ctx.rotate(p.slashAnim > 0 ? -0.9 + (0.28 - p.slashAnim) * 5.2 : -0.35);
      ctx.strokeStyle = style.accent;
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(62, -6); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();
      ctx.restore();

      // Upper Moon Boss detailed silhouette
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(b.facing, 1);
      if (b.phase2) {
        ctx.strokeStyle = bossSpec.accent;
        ctx.globalAlpha = 0.55 + Math.sin(t * 16) * 0.25;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -58, 66 + Math.sin(t * 12) * 6, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (b.telegraphTimer > 0) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, -56, 62 + Math.sin(t * 28) * 7, 0, Math.PI * 2); ctx.stroke();
      }
      // Muzan dark tendrils
      if (bossSpec.arena === 'sunrise' || bossSpec.arena === 'district') {
        ctx.strokeStyle = bossSpec.arena === 'sunrise' ? '#1e0a14' : '#be123c';
        ctx.lineWidth = 5;
        for (let k = -1; k <= 1; k += 2) {
          ctx.beginPath();
          ctx.moveTo(-8, -68);
          ctx.quadraticCurveTo(-52, -92 + Math.sin(t * 6 + k) * 18, -76, -34 + k * 24);
          ctx.stroke();
        }
      }
      ctx.fillStyle = b.hitFlash > 0 ? '#fff' : b.stunTimer > 0 ? '#64748b' : bossSpec.color;
      ctx.fillRect(-21, -88, 42, 88);
      ctx.fillStyle = bossSpec.accent;
      ctx.fillRect(-23, -78, 46, 26);
      // Head
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(0, -102, 16, 0, Math.PI * 2); ctx.fill();
      // Eyes (6 eyes for Kokushibo!)
      ctx.fillStyle = '#facc15';
      if (bossSpec.arena === 'castle') {
        ctx.fillRect(2, -110, 4, 3); ctx.fillRect(8, -109, 4, 3);
        ctx.fillRect(2, -104, 4, 3); ctx.fillRect(8, -103, 4, 3);
        ctx.fillRect(2, -98, 4, 3); ctx.fillRect(8, -97, 4, 3);
      } else {
        ctx.fillRect(3, -105, 5, 4);
      }
      // Curved demon blade for Kokushibo/Gyutaro
      if (bossSpec.arena === 'castle' || bossSpec.arena === 'district') {
        ctx.strokeStyle = bossSpec.accent;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(14, -56); ctx.quadraticCurveTo(48, -72, 68, -42); ctx.stroke();
      }
      ctx.restore();

      // Incoming / Reflected Slash Wave Projectiles
      for (const wv of waves) {
        ctx.save();
        ctx.translate(wv.x, wv.y);
        ctx.scale(wv.vx >= 0 ? 1 : -1, 1);
        ctx.strokeStyle = wv.color;
        ctx.shadowColor = wv.color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(-18, 0, 44, -1.05, 1.05); ctx.stroke();
        ctx.strokeStyle = wv.accent;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(-14, 0, 40, -0.95, 0.95); ctx.stroke();
        ctx.restore();
      }

      // Per-Style Painted Elemental Slash VFX
      for (const a of arcs) {
        const prog = 1 - a.life / a.maxLife;
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.ang);
        ctx.globalAlpha = Math.max(0, 1 - prog);
        ctx.lineCap = 'round';

        if (a.kind === 'thunder') {
          ctx.strokeStyle = a.color;
          ctx.shadowColor = a.color; ctx.shadowBlur = 22;
          ctx.lineWidth = 10 * (1 - prog * 0.5);
          ctx.beginPath();
          ctx.moveTo(-a.r, (Math.sin(a.seed) * 18));
          for (let i = 1; i <= 7; i++) {
            const px = -a.r + (i / 7) * (a.r * 2);
            const py = (i % 2 === 0 ? -1 : 1) * (18 + Math.sin(a.seed + i * 3) * 14);
            ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.strokeStyle = a.accent; ctx.lineWidth = 4; ctx.stroke();
        } else if (a.kind === 'flame' || a.kind === 'sun') {
          ctx.strokeStyle = a.color;
          ctx.shadowColor = a.color; ctx.shadowBlur = 20;
          ctx.lineWidth = 22 * (1 - prog * 0.6);
          ctx.beginPath(); ctx.arc(0, 0, a.r, -1.15, 1.15); ctx.stroke();
          // Jagged fire tongues / solar rays
          ctx.fillStyle = a.accent;
          for (let k = -4; k <= 4; k++) {
            const ang = k * 0.24;
            const r1 = a.r - 4;
            const r2 = a.r + 20 + Math.sin(a.seed + k * 2) * 10;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang - 0.08) * r1, Math.sin(ang - 0.08) * r1);
            ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
            ctx.lineTo(Math.cos(ang + 0.08) * r1, Math.sin(ang + 0.08) * r1);
            ctx.fill();
          }
        } else if (a.kind === 'water') {
          ctx.strokeStyle = a.color;
          ctx.lineWidth = 22 * (1 - prog * 0.55);
          ctx.beginPath(); ctx.arc(0, 0, a.r, -1.1, 1.1); ctx.stroke();
          ctx.strokeStyle = a.accent;
          ctx.lineWidth = 7 * (1 - prog * 0.5);
          ctx.beginPath(); ctx.arc(0, 0, a.r * 0.9, -1.0, 1.0); ctx.stroke();
          // Foam droplets
          ctx.fillStyle = '#f0f9ff';
          for (let k = 0; k < 6; k++) {
            const ang = -0.9 + k * 0.36;
            const dr = a.r + 12 + prog * 26;
            ctx.beginPath(); ctx.arc(Math.cos(ang) * dr, Math.sin(ang) * dr, 4.5, 0, Math.PI * 2); ctx.fill();
          }
        } else if (a.kind === 'moon') {
          ctx.strokeStyle = a.color;
          ctx.shadowColor = a.color; ctx.shadowBlur = 18;
          ctx.lineWidth = 18 * (1 - prog * 0.6);
          ctx.beginPath(); ctx.arc(0, 0, a.r, -1.05, 1.05); ctx.stroke();
          ctx.strokeStyle = a.accent; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(0, 0, a.r * 0.93, -0.95, 0.95); ctx.stroke();
          // Scattering crescent mini-moons
          for (let k = 0; k < 4; k++) {
            const ang = -0.8 + k * 0.55 + prog * 0.4;
            const mx = Math.cos(ang) * (a.r + 14);
            const my = Math.sin(ang) * (a.r + 14);
            ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(mx, my, 9, -1.1, 1.1); ctx.stroke();
          }
        } else {
          // Demon Blood Art razor ribbons
          ctx.strokeStyle = a.color;
          ctx.shadowColor = a.color; ctx.shadowBlur = 16;
          ctx.lineWidth = 14 * (1 - prog * 0.5);
          ctx.beginPath(); ctx.arc(0, 0, a.r, -1.15, 1.15); ctx.stroke();
          ctx.strokeStyle = a.accent; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-a.r * 0.6, -a.r * 0.4); ctx.lineTo(a.r * 0.95, a.r * 0.35); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-a.r * 0.4, a.r * 0.5); ctx.lineTo(a.r * 0.9, -a.r * 0.4); ctx.stroke();
        }
        ctx.restore();
      }

      for (const sp of sparks) {
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x, sp.y, sp.r, sp.r);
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
          bossPhase2: b.phase2,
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
  }, [bossIdx, runId, clearedMax]);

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
            <span className="text-rose-300">
              {curBoss.title}: {curBoss.name} {hud.bossPhase2 ? '· RAGE' : ''}
            </span>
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
          A/D Move · W Jump · Shift Dash · Click/J Slash · F/Right-Click Parry (Deflects Phase 2 Waves!) · Hold E Focus Breath · 1–4 Forms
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
