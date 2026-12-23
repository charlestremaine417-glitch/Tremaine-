import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crown, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { arcadeSfx } from '../game/synthSfx';

interface GateSpec {
  id: 'e' | 'c' | 'a' | 's';
  rank: string;
  name: string;
  floorColor: string;
  wallColor: string;
  accent: string;
  enemyHp: number;
  enemySpeed: number;
  bossName: string;
  bossHp: number;
  bossSize: number;
  bossColor: string;
  xpReward: number;
  goldReward: number;
  waves: number;
}

const GATES: GateSpec[] = [
  { id: 'e', rank: 'E-Rank', name: 'Goblin Crypt', floorColor: '#161b26', wallColor: '#0c1018', accent: '#38bdf8', enemyHp: 60, enemySpeed: 95, bossName: 'Hobgoblin Warlord', bossHp: 340, bossSize: 38, bossColor: '#16a34a', xpReward: 95, goldReward: 120, waves: 3 },
  { id: 'c', rank: 'C-Rank', name: 'Frost Elf Cavern', floorColor: '#102033', wallColor: '#08121f', accent: '#22d3ee', enemyHp: 110, enemySpeed: 125, bossName: 'Ice Elf King Baruka', bossHp: 580, bossSize: 40, bossColor: '#38bdf8', xpReward: 170, goldReward: 240, waves: 3 },
  { id: 'a', rank: 'A-Rank', name: 'Red Gate: High Orcs', floorColor: '#261419', wallColor: '#14090d', accent: '#f97316', enemyHp: 180, enemySpeed: 135, bossName: 'Blood Knight Igris', bossHp: 940, bossSize: 44, bossColor: '#e11d48', xpReward: 320, goldReward: 480, waves: 4 },
  { id: 's', rank: 'S-Rank', name: 'Monarch Throne', floorColor: '#1c1230', wallColor: '#0e081a', accent: '#a855f7', enemyHp: 260, enemySpeed: 155, bossName: 'Shadow Ant King Beru', bossHp: 1500, bossSize: 48, bossColor: '#9333ea', xpReward: 620, goldReward: 950, waves: 4 },
];

interface ShadowUnit {
  id: string;
  name: string;
  color: string;
  damage: number;
  maxHp: number;
  speed: number;
  size: number;
  isBoss?: boolean;
}

interface HunterSave {
  level: number;
  xp: number;
  statPoints: number;
  gold: number;
  str: number;
  agi: number;
  vit: number;
  int: number;
  shadows: ShadowUnit[];
  cleared: string[];
}

const SAVE_KEY = 'shibuya_solo_leveling_v1';

function loadSave(): HunterSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<HunterSave>;
      return {
        level: Number(p.level) || 1,
        xp: Number(p.xp) || 0,
        statPoints: Number(p.statPoints) || 0,
        gold: Number(p.gold) || 0,
        str: Number(p.str) || 10,
        agi: Number(p.agi) || 10,
        vit: Number(p.vit) || 10,
        int: Number(p.int) || 10,
        shadows: Array.isArray(p.shadows) && p.shadows.length > 0 ? p.shadows : [
          { id: 'starter-knight', name: 'Shadow Footman', color: '#818cf8', damage: 14, maxHp: 120, speed: 155, size: 15 },
        ],
        cleared: Array.isArray(p.cleared) ? p.cleared : [],
      };
    }
  } catch {
    // ignore
  }
  return {
    level: 1,
    xp: 0,
    statPoints: 2,
    gold: 100,
    str: 10,
    agi: 10,
    vit: 10,
    int: 10,
    shadows: [
      { id: 'starter-knight', name: 'Shadow Footman', color: '#818cf8', damage: 14, maxHp: 120, speed: 155, size: 15 },
    ],
    cleared: [],
  };
}

function writeSave(s: HunterSave) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

interface ActiveEnemy {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  size: number;
  color: string;
  name: string;
  isBoss: boolean;
  hitCd: number;
  flash: number;
}

interface ActiveShadow {
  unit: ShadowUnit;
  x: number;
  y: number;
  hp: number;
  atkCd: number;
  flash: number;
}

interface CorpsePrompt {
  x: number;
  y: number;
  name: string;
  color: string;
  isBoss: boolean;
  life: number;
}

interface SoloLevelingViewProps {
  onExit: () => void;
}

export function SoloLevelingView({ onExit }: SoloLevelingViewProps) {
  const [save, setSave] = useState<HunterSave>(() => loadSave());
  const [activeGate, setActiveGate] = useState<GateSpec | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [hud, setHud] = useState({
    hp: 200,
    maxHp: 200,
    mp: 100,
    wave: 1,
    totalWaves: 3,
    enemiesLeft: 0,
    shadowsOut: 0,
    bossName: '',
    bossHp: 0,
    bossMaxHp: 0,
    canArise: '',
    banner: '',
    outcome: null as 'win' | 'lose' | null,
    cds: [0, 0, 0, 0],
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const cmdRef = useRef<{ skill: number | null; arise: boolean; restart: boolean }>({ skill: null, arise: false, restart: false });

  const updateSave = (fn: (prev: HunterSave) => HunterSave) => {
    setSave((prev) => {
      const next = fn(prev);
      writeSave(next);
      return next;
    });
  };

  const spendStat = (stat: 'str' | 'agi' | 'vit' | 'int') => {
    if (save.statPoints <= 0) return;
    arcadeSfx.click();
    updateSave((p) => ({
      ...p,
      statPoints: p.statPoints - 1,
      [stat]: p[stat] + 2,
    }));
  };

  useEffect(() => {
    if (!activeGate) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 1280;
    const H = 720;
    canvas.width = W;
    canvas.height = H;

    const gate = activeGate;
    const curSave = saveRef.current;
    const maxHp = 180 + curSave.vit * 10;
    const maxShadows = Math.min(8, 2 + Math.floor(curSave.int / 6));

    const player = {
      x: W / 2,
      y: H / 2 + 80,
      facing: 1,
      hp: maxHp,
      mp: 100,
      dashCd: 0,
      dashTimer: 0,
      atkCd: 0,
      invuln: 0,
      combo: 0,
      slashes: [] as Array<{ x: number; y: number; ang: number; color: string; r: number; life: number }>,
      afterimages: [] as Array<{ x: number; y: number; alpha: number; color: string }>,
    };

    const shadows: ActiveShadow[] = curSave.shadows.slice(0, maxShadows).map((u, idx) => ({
      unit: u,
      x: W / 2 + Math.cos(idx * 1.4) * 75,
      y: H / 2 + 80 + Math.sin(idx * 1.4) * 55,
      hp: u.maxHp,
      atkCd: 0,
      flash: 0,
    }));

    const enemies: ActiveEnemy[] = [];
    const corpses: CorpsePrompt[] = [];
    const floats: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    const rings: Array<{ x: number; y: number; r: number; maxR: number; color: string; life: number }> = [];
    const sparks: Array<{ x: number; y: number; vx: number; vy: number; color: string; life: number }> = [];

    let nextId = 1;
    let wave = 1;
    let waveClearedTimer = 0;
    let shake = 0;
    let hitstop = 0;
    let banner = `${gate.rank.toUpperCase()} GATE: ${gate.name.toUpperCase()}`;
    let bannerTimer = 2.4;
    let outcome: 'win' | 'lose' | null = null;
    const cds = [0, 0, 0, 0];
    const keys = new Set<string>();
    let mouse = { x: W / 2 + 120, y: H / 2 };
    let hudTimer = 0;
    let t = 0;

    const showBanner = (txt: string, sec = 2.0) => {
      banner = txt;
      bannerTimer = sec;
    };

    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 210;
        sparks.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color, life: 0.35 + Math.random() * 0.25 });
      }
    };

    const spawnWave = (wNum: number) => {
      const isBossWave = wNum === gate.waves;
      const count = isBossWave ? 4 : 5 + wNum * 2;
      for (let i = 0; i < count; i++) {
        const edge = i % 4;
        const ex = edge === 0 ? 70 : edge === 1 ? W - 70 : 120 + Math.random() * (W - 240);
        const ey = edge === 2 ? 90 : edge === 3 ? H - 90 : 120 + Math.random() * (H - 240);
        enemies.push({
          id: nextId++,
          x: ex,
          y: ey,
          hp: gate.enemyHp + (wNum - 1) * 28,
          maxHp: gate.enemyHp + (wNum - 1) * 28,
          speed: gate.enemySpeed + Math.random() * 24,
          size: 16,
          color: gate.accent,
          name: `${gate.name.split(' ')[0]} Minion`,
          isBoss: false,
          hitCd: 0,
          flash: 0,
        });
      }
      if (isBossWave) {
        enemies.push({
          id: nextId++,
          x: W / 2,
          y: 120,
          hp: gate.bossHp,
          maxHp: gate.bossHp,
          speed: gate.enemySpeed * 0.9,
          size: gate.bossSize,
          color: gate.bossColor,
          name: gate.bossName,
          isBoss: true,
          hitCd: 0,
          flash: 0,
        });
        showBanner(`BOSS APPEARED: ${gate.bossName.toUpperCase()}!`, 2.6);
        arcadeSfx.transform();
      } else {
        showBanner(`WAVE ${wNum} / ${gate.waves}`, 1.6);
      }
    };

    spawnWave(1);

    const damageEnemy = (e: ActiveEnemy, dmg: number, color = '#c084fc', label?: string) => {
      const crit = Math.random() < Math.min(0.45, 0.1 + saveRef.current.agi * 0.008);
      const finalDmg = Math.round(dmg * (crit ? 1.65 : 1));
      e.hp -= finalDmg;
      e.flash = 0.12;
      floats.push({
        x: e.x + (Math.random() - 0.5) * 18,
        y: e.y - e.size - 8,
        text: label ? `${label} ${finalDmg}` : crit ? `CRIT ${finalDmg}!` : `${finalDmg}`,
        color: crit ? '#fde047' : color,
        life: 0.72,
      });
      spawnBurst(e.x, e.y, color, e.isBoss ? 8 : 5);
      if (e.hp <= 0) {
        if (e.isBoss || Math.random() < 0.25) {
          corpses.push({ x: e.x, y: e.y, name: e.name, color: e.color, isBoss: e.isBoss, life: 12 });
        }
        floats.push({ x: e.x, y: e.y - 26, text: e.isBoss ? 'BOSS SLAIN — PRESS [R] ARISE!' : '+XP', color: '#e879f9', life: 1.5 });
        spawnBurst(e.x, e.y, '#a855f7', e.isBoss ? 32 : 12);
        arcadeSfx.hit(true);
      }
    };

    const castSkill = (slot: number) => {
      if (outcome || cds[slot] > 0) return;
      const strDmg = saveRef.current.str * 2.4;
      if (slot === 0) {
        // Dagger Rush (multi-blink through nearest enemy)
        if (enemies.length === 0) return;
        cds[0] = 3.0;
        const target = enemies.reduce((a, b) => Math.hypot(a.x - player.x, a.y - player.y) < Math.hypot(b.x - player.x, b.y - player.y) ? a : b);
        for (let k = 0; k < 3; k++) {
          player.afterimages.push({ x: player.x, y: player.y, alpha: 0.85, color: '#a855f7' });
          const ang = (k / 3) * Math.PI * 2;
          player.x = Math.max(60, Math.min(W - 60, target.x + Math.cos(ang) * 44));
          player.y = Math.max(60, Math.min(H - 60, target.y + Math.sin(ang) * 44));
          player.slashes.push({ x: target.x, y: target.y, ang, color: '#e879f9', r: 70, life: 0.28 });
          damageEnemy(target, strDmg * 0.95, '#e879f9', 'RUSH');
        }
        arcadeSfx.teleport();
        shake = 8;
        hitstop = 0.05;
      } else if (slot === 1) {
        // Ruler's Authority (telekinetic pull + crush)
        cds[1] = 4.2;
        rings.push({ x: player.x, y: player.y, r: 20, maxR: 260, color: '#38bdf8', life: 0.45 });
        for (const e of enemies) {
          const d = Math.hypot(e.x - player.x, e.y - player.y);
          if (d < 280) {
            const nx = (player.x - e.x) / Math.max(1, d);
            const ny = (player.y - e.y) / Math.max(1, d);
            e.x += nx * Math.min(110, d * 0.55);
            e.y += ny * Math.min(110, d * 0.55);
            damageEnemy(e, strDmg * 1.45, '#38bdf8', 'CRUSH');
          }
        }
        arcadeSfx.beamFire();
        shake = 9;
      } else if (slot === 2) {
        // Shadow Exchange (swap with nearest shadow or boss back!)
        cds[2] = 3.6;
        const anchor = enemies.find((e) => e.isBoss) || shadows[0] || enemies[0];
        if (!anchor) return;
        player.afterimages.push({ x: player.x, y: player.y, alpha: 0.9, color: '#9333ea' });
        rings.push({ x: player.x, y: player.y, r: 10, maxR: 85, color: '#a855f7', life: 0.35 });
        player.x = Math.max(60, Math.min(W - 60, anchor.x + (Math.random() < 0.5 ? -56 : 56)));
        player.y = Math.max(60, Math.min(H - 60, anchor.y));
        rings.push({ x: player.x, y: player.y, r: 10, maxR: 110, color: '#c084fc', life: 0.4 });
        showBanner('SHADOW EXCHANGE!', 1.2);
        arcadeSfx.teleport();
        for (const e of enemies) {
          if (Math.hypot(e.x - player.x, e.y - player.y) < 115) {
            damageEnemy(e, strDmg * 1.35, '#c084fc', 'BLINK');
          }
        }
      } else if (slot === 3) {
        // Sovereign Mutilation
        cds[3] = 6.5;
        rings.push({ x: player.x, y: player.y, r: 24, maxR: 220, color: '#a855f7', life: 0.5 });
        for (let i = 0; i < 6; i++) {
          player.slashes.push({ x: player.x, y: player.y, ang: (i / 6) * Math.PI * 2, color: '#a855f7', r: 145, life: 0.34 });
        }
        for (const e of enemies) {
          if (Math.hypot(e.x - player.x, e.y - player.y) < 190) {
            damageEnemy(e, strDmg * 2.5, '#f0abfc', 'MUTILATE');
          }
        }
        arcadeSfx.thunder();
        shake = 14;
        hitstop = 0.08;
      }
    };

    const tryArise = () => {
      const idx = corpses.findIndex((c) => Math.hypot(c.x - player.x, c.y - player.y) < 120);
      if (idx === -1) return;
      const c = corpses[idx];
      corpses.splice(idx, 1);
      arcadeSfx.arise();
      rings.push({ x: c.x, y: c.y, r: 12, maxR: 140, color: '#a855f7', life: 0.65 });
      showBanner(`ARISE! ${c.name.toUpperCase()} JOINED YOUR ARMY!`, 2.4);
      const newUnit: ShadowUnit = {
        id: `sh-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        name: `Shadow ${c.name}`,
        color: c.isBoss ? '#c084fc' : '#818cf8',
        damage: c.isBoss ? 22 + Math.floor(saveRef.current.int * 0.9) : 14 + Math.floor(saveRef.current.int * 0.4),
        maxHp: c.isBoss ? 260 : 120,
        speed: c.isBoss ? 190 : 155,
        size: c.isBoss ? 24 : 15,
        isBoss: c.isBoss,
      };
      shadows.push({ unit: newUnit, x: c.x, y: c.y, hp: newUnit.maxHp, atkCd: 0, flash: 0.25 });
      updateSave((prev) => ({
        ...prev,
        shadows: [newUnit, ...prev.shadows].slice(0, 12),
      }));
    };

    const doBasicSlash = () => {
      if (outcome || player.atkCd > 0) return;
      player.atkCd = Math.max(0.16, 0.28 - saveRef.current.agi * 0.004);
      const ang = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      player.facing = Math.cos(ang) >= 0 ? 1 : -1;
      player.combo = (player.combo + 1) % 3;
      const col = player.combo === 2 ? '#e879f9' : '#38bdf8';
      player.slashes.push({ x: player.x + Math.cos(ang) * 34, y: player.y + Math.sin(ang) * 34, ang, color: col, r: 68, life: 0.18 });
      arcadeSfx.slash();
      let hitAny = false;
      for (const e of enemies) {
        if (Math.hypot(e.x - (player.x + Math.cos(ang) * 42), e.y - (player.y + Math.sin(ang) * 42)) < 78 + e.size) {
          damageEnemy(e, saveRef.current.str * 1.9 + (player.combo === 2 ? 12 : 0), col);
          hitAny = true;
        }
      }
      if (hitAny) {
        shake = Math.max(shake, 4.5);
        arcadeSfx.hit(player.combo === 2);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (k === 'j') doBasicSlash();
      if (k === '1') castSkill(0);
      if (k === '2') castSkill(1);
      if (k === '3') castSkill(2);
      if (k === '4') castSkill(3);
      if (k === 'r') tryArise();
      if ((k === ' ' || k === 'shift') && player.dashCd <= 0) {
        player.dashCd = 0.85;
        player.dashTimer = 0.18;
        player.invuln = 0.28;
        arcadeSfx.teleport();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * W;
      mouse.y = ((e.clientY - rect.top) / rect.height) * H;
    };
    const onMouseDown = () => doBasicSlash();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (hitstop > 0) {
        hitstop -= rawDt;
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = rawDt;
      t += dt;

      if (cmdRef.current.skill !== null) {
        castSkill(cmdRef.current.skill);
        cmdRef.current.skill = null;
      }
      if (cmdRef.current.arise) {
        tryArise();
        cmdRef.current.arise = false;
      }

      player.atkCd = Math.max(0, player.atkCd - dt);
      player.dashCd = Math.max(0, player.dashCd - dt);
      player.dashTimer = Math.max(0, player.dashTimer - dt);
      player.invuln = Math.max(0, player.invuln - dt);
      bannerTimer = Math.max(0, bannerTimer - dt);
      if (bannerTimer <= 0) banner = '';
      shake = Math.max(0, shake - dt * 26);
      for (let i = 0; i < 4; i++) cds[i] = Math.max(0, cds[i] - dt);

      if (!outcome) {
        let mx = 0, my = 0;
        if (keys.has('w') || keys.has('arrowup')) my -= 1;
        if (keys.has('s') || keys.has('arrowdown')) my += 1;
        if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
        if (keys.has('d') || keys.has('arrowright')) mx += 1;
        const mag = Math.hypot(mx, my);
        if (mag > 0) { mx /= mag; my /= mag; player.facing = mx >= 0 ? 1 : -1; }
        const spd = (240 + saveRef.current.agi * 3.2) * (player.dashTimer > 0 ? 2.45 : 1);
        player.x = Math.max(52, Math.min(W - 52, player.x + mx * spd * dt));
        player.y = Math.max(52, Math.min(H - 52, player.y + my * spd * dt));
        if (player.dashTimer > 0 && Math.random() < 0.7) {
          player.afterimages.push({ x: player.x, y: player.y, alpha: 0.7, color: '#38bdf8' });
        }
      }

      // Shadow Army AI
      for (const sh of shadows) {
        sh.atkCd = Math.max(0, sh.atkCd - dt);
        sh.flash = Math.max(0, sh.flash - dt);
        if (enemies.length > 0) {
          const target = enemies.reduce((a, b) => Math.hypot(a.x - sh.x, a.y - sh.y) < Math.hypot(b.x - sh.x, b.y - sh.y) ? a : b);
          const dx = target.x - sh.x;
          const dy = target.y - sh.y;
          const dist = Math.hypot(dx, dy);
          if (dist > target.size + sh.unit.size + 14) {
            sh.x += (dx / dist) * sh.unit.speed * dt;
            sh.y += (dy / dist) * sh.unit.speed * dt;
          } else if (sh.atkCd <= 0) {
            sh.atkCd = sh.unit.isBoss ? 0.65 : 0.9;
            damageEnemy(target, sh.unit.damage, '#818cf8');
          }
        } else {
          // Follow monarch
          sh.x += (player.x - sh.x + Math.sin(t * 2 + sh.unit.size) * 60) * dt * 2.2;
          sh.y += (player.y - sh.y + Math.cos(t * 2 + sh.unit.size) * 50) * dt * 2.2;
        }
      }

      // Enemy AI
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0) {
          enemies.splice(i, 1);
          continue;
        }
        e.flash = Math.max(0, e.flash - dt);
        e.hitCd = Math.max(0, e.hitCd - dt);
        const dx = player.x - e.x;
        const dy = player.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d > e.size + 20) {
          e.x += (dx / d) * e.speed * dt;
          e.y += (dy / d) * e.speed * dt;
        } else if (e.hitCd <= 0 && !outcome && player.invuln <= 0) {
          e.hitCd = e.isBoss ? 0.9 : 1.1;
          const dmg = e.isBoss ? 22 : 11;
          player.hp = Math.max(0, player.hp - dmg);
          player.invuln = 0.3;
          floats.push({ x: player.x, y: player.y - 34, text: `-${dmg}`, color: '#fb7185', life: 0.7 });
          shake = Math.max(shake, 6);
          arcadeSfx.hit(false);
          if (player.hp <= 0) {
            outcome = 'lose';
            showBanner('YOU FELL IN THE DUNGEON', 4);
            arcadeSfx.fail();
          }
        }
      }

      // Wave progression
      if (!outcome && enemies.length === 0) {
        if (wave < gate.waves) {
          waveClearedTimer += dt;
          if (waveClearedTimer > 1.35) {
            waveClearedTimer = 0;
            wave += 1;
            spawnWave(wave);
          }
        } else {
          outcome = 'win';
          arcadeSfx.levelUp();
          showBanner(`${gate.rank.toUpperCase()} GATE CLEARED! +${gate.xpReward} XP`, 5);
          updateSave((prev) => {
            let xp = prev.xp + gate.xpReward;
            let level = prev.level;
            let statPoints = prev.statPoints;
            while (xp >= level * 100) {
              xp -= level * 100;
              level += 1;
              statPoints += 4;
            }
            const cleared = prev.cleared.includes(gate.id) ? prev.cleared : [...prev.cleared, gate.id];
            return { ...prev, level, xp, statPoints, gold: prev.gold + gate.goldReward, cleared };
          });
        }
      }

      // Cleanup effects
      for (let i = corpses.length - 1; i >= 0; i--) { corpses[i].life -= dt; if (corpses[i].life <= 0) corpses.splice(i, 1); }
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= dt * 36; floats[i].life -= dt; if (floats[i].life <= 0) floats.splice(i, 1); }
      for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
      for (let i = player.slashes.length - 1; i >= 0; i--) { player.slashes[i].life -= dt; if (player.slashes[i].life <= 0) player.slashes.splice(i, 1); }
      for (let i = player.afterimages.length - 1; i >= 0; i--) { player.afterimages[i].alpha -= dt * 3.5; if (player.afterimages[i].alpha <= 0) player.afterimages.splice(i, 1); }
      for (let i = sparks.length - 1; i >= 0; i--) {
        sparks[i].x += sparks[i].vx * dt;
        sparks[i].y += sparks[i].vy * dt;
        sparks[i].life -= dt;
        if (sparks[i].life <= 0) sparks.splice(i, 1);
      }

      // Render Dungeon Arena
      ctx.save();
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = gate.wallColor;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = gate.floorColor;
      ctx.fillRect(38, 38, W - 76, H - 76);

      // Stone floor tiles & rune circle
      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 1;
      for (let gx = 38; gx < W - 38; gx += 64) {
        ctx.beginPath(); ctx.moveTo(gx, 38); ctx.lineTo(gx, H - 38); ctx.stroke();
      }
      for (let gy = 38; gy < H - 38; gy += 64) {
        ctx.beginPath(); ctx.moveTo(38, gy); ctx.lineTo(W - 38, gy); ctx.stroke();
      }
      // Glowing dungeon rune center
      ctx.strokeStyle = `${gate.accent}35`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 130, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 155, 0, Math.PI * 2); ctx.stroke();

      // Corpses with ARISE prompt
      for (const c of corpses) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = '#09090b';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.isBoss ? 30 : 16, c.isBoss ? 14 : 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e879f9';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[R] ARISE', c.x, c.y - (c.isBoss ? 24 : 16));
        ctx.restore();
      }

      // Expanding rings
      for (const r of rings) {
        const p = 1 - r.life / 0.5;
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.life * 2);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(r.x, r.y, Math.max(8, r.maxR * Math.min(1, p + 0.15)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Player afterimages
      for (const a of player.afterimages) {
        ctx.save();
        ctx.globalAlpha = a.alpha * 0.45;
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Shadow Army units
      for (const sh of shadows) {
        ctx.save();
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#0b0a14';
        ctx.strokeStyle = sh.unit.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, sh.unit.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Glowing eyes
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(sh.x - 5, sh.y - 3, 3, 3);
        ctx.fillRect(sh.x + 2, sh.y - 3, 3, 3);
        ctx.restore();
      }

      // Enemies
      for (const e of enemies) {
        ctx.save();
        ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (e.isBoss) {
          // Boss crown/horns
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(e.x - 20, e.y - e.size + 4);
          ctx.lineTo(e.x - 28, e.y - e.size - 16);
          ctx.lineTo(e.x - 6, e.y - e.size + 2);
          ctx.moveTo(e.x + 20, e.y - e.size + 4);
          ctx.lineTo(e.x + 28, e.y - e.size - 16);
          ctx.lineTo(e.x + 6, e.y - e.size + 2);
          ctx.stroke();
        }
        // HP bar above enemy
        if (!e.isBoss) {
          const bw = 34;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(e.x - bw / 2, e.y - e.size - 10, bw, 4);
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(e.x - bw / 2, e.y - e.size - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
        }
        ctx.restore();
      }

      // Shadow Monarch Player
      ctx.save();
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 18;
      // Coat silhouette
      ctx.fillStyle = '#090910';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(player.x + player.facing * 3 - 5, player.y - 4, 4, 3);
      ctx.fillRect(player.x + player.facing * 3 + 2, player.y - 4, 4, 3);
      ctx.restore();

      // Slashes
      for (const s of player.slashes) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.ang);
        ctx.globalAlpha = Math.min(1, s.life * 6);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, s.r * 0.55, -0.95, 0.95);
        ctx.stroke();
        ctx.restore();
      }

      // Sparks & floating damage numbers
      for (const sp of sparks) {
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.fillRect(sp.x, sp.y, 4, 4);
      }
      ctx.globalAlpha = 1;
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
        const boss = enemies.find((e) => e.isBoss);
        const nearCorpse = corpses.find((c) => Math.hypot(c.x - player.x, c.y - player.y) < 120);
        setHud({
          hp: Math.round(player.hp),
          maxHp,
          mp: Math.round(player.mp),
          wave,
          totalWaves: gate.waves,
          enemiesLeft: enemies.length,
          shadowsOut: shadows.length,
          bossName: boss?.name || '',
          bossHp: Math.round(boss?.hp || 0),
          bossMaxHp: boss?.maxHp || 1,
          canArise: nearCorpse?.name || '',
          banner,
          outcome,
          cds: cds.map((v) => Number(v.toFixed(1))),
        });
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
    };
  }, [activeGate]);

  if (!activeGate) {
    return (
      <div className="min-h-screen w-screen bg-[#07060f] p-6 text-slate-100">
        <div className="mx-auto flex max-w-5xl flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-violet-900/50 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onExit}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-violet-400 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-white">Solo Leveling: Dungeon Raids</h1>
                <p className="text-xs text-violet-300">Lv. {save.level} Shadow Monarch · {save.gold} Gold · {save.shadows.length} Shadows Extracted</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowStats((s) => !s)}
              className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 cursor-pointer"
            >
              Stats & Shadow Army {save.statPoints > 0 ? `(+${save.statPoints} pts)` : ''}
            </button>
          </div>

          {showStats && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-violet-800/60 bg-slate-950/90 p-5 md:grid-cols-2">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-white">Hunter Stats</span>
                  <span className="text-xs font-semibold text-amber-300">{save.statPoints} Stat Points Available</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {([
                    ['str', 'STR · Dagger DMG', save.str],
                    ['agi', 'AGI · Speed & Crit', save.agi],
                    ['vit', 'VIT · Max HP', save.vit],
                    ['int', 'INT · Shadow Army', save.int],
                  ] as const).map(([key, label, val]) => (
                    <div key={key} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                      <div>
                        <div className="text-[11px] text-slate-400">{label}</div>
                        <div className="text-base font-black text-white font-mono-tabular">{val}</div>
                      </div>
                      <button
                        type="button"
                        disabled={save.statPoints <= 0}
                        onClick={() => spendStat(key)}
                        className="rounded bg-violet-600 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-35 hover:bg-violet-500 cursor-pointer"
                      >
                        +2
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-3 text-sm font-bold text-white">Shadow Army ({save.shadows.length})</div>
                <div className="flex max-h-40 flex-col gap-1.5 overflow-y-auto pr-1">
                  {save.shadows.map((sh) => (
                    <div key={sh.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs">
                      <span className="font-semibold text-violet-200">{sh.name}</span>
                      <span className="font-mono-tabular text-slate-400">{sh.damage} DMG · {sh.maxHp} HP</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {GATES.map((g) => (
              <div
                key={g.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/90 p-5"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span style={{ color: g.accent }}>{g.rank}</span>
                    {save.cleared.includes(g.id) && <span className="text-emerald-400">Cleared</span>}
                  </div>
                  <h2 className="mt-1 text-xl font-black text-white">{g.name}</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {g.waves} waves · Boss: <strong className="text-slate-200">{g.bossName}</strong> · +{g.xpReward} XP · +{g.goldReward} Gold
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { arcadeSfx.arise(); setActiveGate(g); }}
                  className="w-full rounded-lg py-2.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
                  style={{ backgroundColor: g.accent }}
                >
                  Enter Gate
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#07060f] select-none">
      <canvas ref={canvasRef} className="h-full w-full object-contain cursor-crosshair" />

      {/* Top HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-4 p-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveGate(null)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-violet-400 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Gates
          </button>
          <div className="rounded-lg border border-violet-500/40 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-violet-200">
            Lv.{save.level} · HP {hud.hp}/{hud.maxHp} · Shadows {hud.shadowsOut}
          </div>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div className="rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1 text-xs font-bold text-white">
            Wave {hud.wave}/{hud.totalWaves} · {hud.enemiesLeft} Left
          </div>
          {hud.bossName && (
            <div className="w-72 rounded-lg border border-rose-500/60 bg-slate-950/92 p-2">
              <div className="mb-1 flex justify-between text-[11px] font-bold text-rose-300">
                <span>{hud.bossName}</span>
                <span className="font-mono-tabular">{hud.bossHp}/{hud.bossMaxHp}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded bg-slate-800">
                <div className="h-full bg-rose-500 transition-all duration-75" style={{ width: `${(hud.bossHp / hud.bossMaxHp) * 100}%` }} />
              </div>
            </div>
          )}
          {hud.banner && (
            <div className="rounded-lg border border-violet-400 bg-slate-950/95 px-4 py-1 text-xs font-black tracking-wider text-violet-200">
              {hud.banner}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-1.5 text-xs font-mono-tabular text-amber-300">
          {save.gold} Gold
        </div>
      </div>

      {/* Bottom Skill Hotbar */}
      <div className="fixed bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/92 px-3 py-2">
        {[
          { key: '1', label: 'Dagger Rush', icon: Swords, cd: hud.cds[0] },
          { key: '2', label: "Ruler's Pull", icon: Shield, cd: hud.cds[1] },
          { key: '3', label: 'Shadow Exchange', icon: Sparkles, cd: hud.cds[2] },
          { key: '4', label: 'Mutilation', icon: Zap, cd: hud.cds[3] },
        ].map((sk, idx) => (
          <button
            key={sk.key}
            type="button"
            onClick={() => { cmdRef.current.skill = idx; }}
            className={`relative flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
              sk.cd > 0
                ? 'border-slate-800 bg-slate-900 text-slate-500'
                : 'border-violet-500/50 bg-violet-950/50 text-violet-100 hover:bg-violet-900/60'
            }`}
          >
            <sk.icon className="h-3.5 w-3.5" />
            <span>[{sk.key}] {sk.label}</span>
            {sk.cd > 0 && <span className="font-mono-tabular text-[10px]">({sk.cd}s)</span>}
          </button>
        ))}
        <button
          type="button"
          onClick={() => { cmdRef.current.arise = true; }}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black cursor-pointer ${
            hud.canArise ? 'bg-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/30' : 'bg-slate-800 text-slate-400'
          }`}
        >
          <Crown className="h-3.5 w-3.5" />
          [R] Arise
        </button>
      </div>

      {hud.outcome && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/70">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-violet-400/50 bg-slate-900 px-8 py-6 text-center">
            <h2 className="text-2xl font-black text-white">
              {hud.outcome === 'win' ? 'Dungeon Cleared!' : 'Hunter Down'}
            </h2>
            <p className="text-xs text-slate-300">
              {hud.outcome === 'win'
                ? `Earned +${activeGate.xpReward} XP & +${activeGate.goldReward} Gold. Check Stats to level up!`
                : 'Upgrade your stats or bring more shadows and try again.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActiveGate(null)}
                className="rounded-lg bg-violet-600 px-5 py-2 text-xs font-bold text-white hover:bg-violet-500 cursor-pointer"
              >
                Return to Gates
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
