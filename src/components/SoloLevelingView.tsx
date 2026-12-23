import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crown, Shield, ShoppingBag, Sparkles, Swords, Zap } from 'lucide-react';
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
  { id: 'e', rank: 'E-Rank', name: 'Goblin Crypt', floorColor: '#161b26', wallColor: '#0c1018', accent: '#38bdf8', enemyHp: 60, enemySpeed: 95, bossName: 'Hobgoblin Warlord', bossHp: 380, bossSize: 38, bossColor: '#16a34a', xpReward: 95, goldReward: 150, waves: 3 },
  { id: 'c', rank: 'C-Rank', name: 'Frost Elf Cavern', floorColor: '#102033', wallColor: '#08121f', accent: '#22d3ee', enemyHp: 115, enemySpeed: 125, bossName: 'Ice Elf King Baruka', bossHp: 640, bossSize: 40, bossColor: '#38bdf8', xpReward: 185, goldReward: 280, waves: 3 },
  { id: 'a', rank: 'A-Rank', name: 'Red Gate: High Orcs', floorColor: '#261419', wallColor: '#14090d', accent: '#f97316', enemyHp: 190, enemySpeed: 138, bossName: 'Blood Knight Igris', bossHp: 1050, bossSize: 44, bossColor: '#e11d48', xpReward: 340, goldReward: 520, waves: 4 },
  { id: 's', rank: 'S-Rank', name: 'Monarch Throne', floorColor: '#1c1230', wallColor: '#0e081a', accent: '#a855f7', enemyHp: 280, enemySpeed: 158, bossName: 'Shadow Ant King Beru', bossHp: 1680, bossSize: 48, bossColor: '#9333ea', xpReward: 680, goldReward: 1100, waves: 4 },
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
  weaponTier: number;
  armorTier: number;
  shadows: ShadowUnit[];
  cleared: string[];
}

const SAVE_KEY = 'shibuya_solo_leveling_v1';

const WEAPONS = [
  { name: 'Steel Dagger', bonus: 0, cost: 0 },
  { name: 'Knight Killer', bonus: 14, cost: 220 },
  { name: 'Demon King Dagger', bonus: 32, cost: 580 },
  { name: "Kamish's Wrath", bonus: 64, cost: 1200 },
];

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
        weaponTier: Number(p.weaponTier) || 0,
        armorTier: Number(p.armorTier) || 0,
        shadows: Array.isArray(p.shadows) && p.shadows.length > 0 ? p.shadows : [
          { id: 'starter-knight', name: 'Shadow Footman', color: '#818cf8', damage: 14, maxHp: 120, speed: 155, size: 15 },
        ],
        cleared: Array.isArray(p.cleared) ? p.cleared : [],
      };
    }
  } catch { /* ignore */ }
  return {
    level: 1, xp: 0, statPoints: 2, gold: 150, str: 10, agi: 10, vit: 10, int: 10, weaponTier: 0, armorTier: 0,
    shadows: [{ id: 'starter-knight', name: 'Shadow Footman', color: '#818cf8', damage: 14, maxHp: 120, speed: 155, size: 15 }],
    cleared: [],
  };
}

function writeSave(s: HunterSave) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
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
  slamCd: number;
  slamTelegraph: number;
}

interface ActiveShadow { unit: ShadowUnit; x: number; y: number; hp: number; atkCd: number; flash: number; }
interface CorpsePrompt { x: number; y: number; name: string; color: string; isBoss: boolean; life: number; }

interface SoloLevelingViewProps {
  onExit: () => void;
}

export function SoloLevelingView({ onExit }: SoloLevelingViewProps) {
  const [save, setSave] = useState<HunterSave>(() => loadSave());
  const [activeGate, setActiveGate] = useState<GateSpec | null>(null);
  const [panelTab, setPanelTab] = useState<'none' | 'stats' | 'shop'>('none');
  const [command, setCommand] = useState<'hunt' | 'guard' | 'boss'>('hunt');
  const [hud, setHud] = useState({
    hp: 200, maxHp: 200, wave: 1, totalWaves: 3, enemiesLeft: 0, shadowsOut: 0,
    bossName: '', bossHp: 0, bossMaxHp: 0, canArise: '', banner: '', outcome: null as 'win' | 'lose' | null, cds: [0, 0, 0, 0],
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const cmdRef = useRef<{ skill: number | null; arise: boolean; order: 'hunt' | 'guard' | 'boss' }>({ skill: null, arise: false, order: 'hunt' });
  cmdRef.current.order = command;

  const updateSave = (fn: (prev: HunterSave) => HunterSave) => {
    setSave((prev) => { const next = fn(prev); writeSave(next); return next; });
  };

  const spendStat = (stat: 'str' | 'agi' | 'vit' | 'int') => {
    if (save.statPoints <= 0) return;
    arcadeSfx.click();
    updateSave((p) => ({ ...p, statPoints: p.statPoints - 1, [stat]: p[stat] + 2 }));
  };

  const buyWeapon = (tier: number) => {
    const w = WEAPONS[tier];
    if (!w || save.weaponTier >= tier || save.gold < w.cost) return;
    arcadeSfx.levelUp();
    updateSave((p) => ({ ...p, gold: p.gold - w.cost, weaponTier: tier }));
  };

  const summonShadowCrate = () => {
    if (save.gold < 260) return;
    const pool = [
      { name: 'Shadow Mage', color: '#38bdf8', damage: 24, maxHp: 140, speed: 175, size: 17, isBoss: false },
      { name: 'Shadow Iron Knight', color: '#818cf8', damage: 28, maxHp: 260, speed: 155, size: 20, isBoss: false },
      { name: 'Shadow Dragon Wyvern', color: '#c084fc', damage: 42, maxHp: 320, speed: 205, size: 24, isBoss: true },
    ];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    arcadeSfx.arise();
    updateSave((p) => ({
      ...p,
      gold: p.gold - 260,
      shadows: [{ ...pick, id: `crate-${Date.now()}` }, ...p.shadows].slice(0, 14),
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
    const maxHp = 180 + curSave.vit * 10 + curSave.armorTier * 60;
    const maxShadows = Math.min(8, 2 + Math.floor(curSave.int / 6));
    const weaponBonus = WEAPONS[curSave.weaponTier]?.bonus || 0;

    const player = {
      x: W / 2, y: H / 2 + 80, facing: 1, hp: maxHp,
      dashCd: 0, dashTimer: 0, atkCd: 0, invuln: 0, combo: 0,
      slashes: [] as Array<{ x: number; y: number; ang: number; color: string; r: number; life: number }>,
      afterimages: [] as Array<{ x: number; y: number; alpha: number; color: string }>,
    };
    const shadows: ActiveShadow[] = curSave.shadows.slice(0, maxShadows).map((u, idx) => ({
      unit: u, x: W / 2 + Math.cos(idx * 1.4) * 75, y: H / 2 + 80 + Math.sin(idx * 1.4) * 55, hp: u.maxHp, atkCd: 0, flash: 0,
    }));
    const enemies: ActiveEnemy[] = [];
    const corpses: CorpsePrompt[] = [];
    const floats: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    const rings: Array<{ x: number; y: number; r: number; maxR: number; color: string; life: number }> = [];
    const sparks: Array<{ x: number; y: number; vx: number; vy: number; color: string; life: number }> = [];
    const embers = Array.from({ length: 24 }, () => ({ x: 60 + Math.random() * (W - 120), y: 60 + Math.random() * (H - 120), vy: -18 - Math.random() * 22 }));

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
    const mouse = { x: W / 2 + 120, y: H / 2 };
    let hudTimer = 0;
    let t = 0;

    const showBanner = (txt: string, sec = 2.0) => { banner = txt; bannerTimer = sec; };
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
          id: nextId++, x: ex, y: ey, hp: gate.enemyHp + (wNum - 1) * 28, maxHp: gate.enemyHp + (wNum - 1) * 28,
          speed: gate.enemySpeed + Math.random() * 24, size: 17, color: gate.accent, name: `${gate.name.split(' ')[0]} Raider`,
          isBoss: false, hitCd: 0, flash: 0, slamCd: 99, slamTelegraph: 0,
        });
      }
      if (isBossWave) {
        enemies.push({
          id: nextId++, x: W / 2, y: 120, hp: gate.bossHp, maxHp: gate.bossHp, speed: gate.enemySpeed * 0.9,
          size: gate.bossSize, color: gate.bossColor, name: gate.bossName, isBoss: true, hitCd: 0, flash: 0, slamCd: 3.4, slamTelegraph: 0,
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
      floats.push({ x: e.x + (Math.random() - 0.5) * 18, y: e.y - e.size - 8, text: label ? `${label} ${finalDmg}` : crit ? `CRIT ${finalDmg}!` : `${finalDmg}`, color: crit ? '#fde047' : color, life: 0.72 });
      spawnBurst(e.x, e.y, color, e.isBoss ? 8 : 5);
      if (e.hp <= 0) {
        if (e.isBoss || Math.random() < 0.25) corpses.push({ x: e.x, y: e.y, name: e.name, color: e.color, isBoss: e.isBoss, life: 12 });
        floats.push({ x: e.x, y: e.y - 26, text: e.isBoss ? 'BOSS SLAIN — PRESS [R] ARISE!' : '+XP', color: '#e879f9', life: 1.5 });
        spawnBurst(e.x, e.y, '#a855f7', e.isBoss ? 32 : 12);
        arcadeSfx.hit(true);
      }
    };

    const castSkill = (slot: number) => {
      if (outcome || cds[slot] > 0) return;
      const strDmg = saveRef.current.str * 2.4 + weaponBonus;
      if (slot === 0) {
        if (enemies.length === 0) return;
        cds[0] = 2.8;
        const target = enemies.reduce((a, b) => Math.hypot(a.x - player.x, a.y - player.y) < Math.hypot(b.x - player.x, b.y - player.y) ? a : b);
        for (let k = 0; k < 3; k++) {
          player.afterimages.push({ x: player.x, y: player.y, alpha: 0.85, color: '#a855f7' });
          const ang = (k / 3) * Math.PI * 2;
          player.x = Math.max(60, Math.min(W - 60, target.x + Math.cos(ang) * 44));
          player.y = Math.max(60, Math.min(H - 60, target.y + Math.sin(ang) * 44));
          player.slashes.push({ x: target.x, y: target.y, ang, color: '#e879f9', r: 74, life: 0.28 });
          damageEnemy(target, strDmg * 0.95, '#e879f9', 'RUSH');
        }
        arcadeSfx.teleport(); shake = 8; hitstop = 0.05;
      } else if (slot === 1) {
        cds[1] = 4.0;
        rings.push({ x: player.x, y: player.y, r: 20, maxR: 270, color: '#38bdf8', life: 0.45 });
        for (const e of enemies) {
          const d = Math.hypot(e.x - player.x, e.y - player.y);
          if (d < 290) {
            e.x += ((player.x - e.x) / Math.max(1, d)) * Math.min(110, d * 0.55);
            e.y += ((player.y - e.y) / Math.max(1, d)) * Math.min(110, d * 0.55);
            damageEnemy(e, strDmg * 1.45, '#38bdf8', 'CRUSH');
          }
        }
        arcadeSfx.beamFire(); shake = 9;
      } else if (slot === 2) {
        cds[2] = 3.4;
        const anchor = enemies.find((e) => e.isBoss) || shadows[0] || enemies[0];
        if (!anchor) return;
        player.afterimages.push({ x: player.x, y: player.y, alpha: 0.9, color: '#9333ea' });
        rings.push({ x: player.x, y: player.y, r: 10, maxR: 85, color: '#a855f7', life: 0.35 });
        player.x = Math.max(60, Math.min(W - 60, anchor.x + (Math.random() < 0.5 ? -56 : 56)));
        player.y = Math.max(60, Math.min(H - 60, anchor.y));
        rings.push({ x: player.x, y: player.y, r: 10, maxR: 115, color: '#c084fc', life: 0.4 });
        showBanner('SHADOW EXCHANGE!', 1.2); arcadeSfx.teleport();
        for (const e of enemies) {
          if (Math.hypot(e.x - player.x, e.y - player.y) < 120) damageEnemy(e, strDmg * 1.35, '#c084fc', 'BLINK');
        }
      } else if (slot === 3) {
        cds[3] = 6.0;
        rings.push({ x: player.x, y: player.y, r: 24, maxR: 230, color: '#a855f7', life: 0.5 });
        for (let i = 0; i < 6; i++) player.slashes.push({ x: player.x, y: player.y, ang: (i / 6) * Math.PI * 2, color: '#a855f7', r: 150, life: 0.34 });
        for (const e of enemies) {
          if (Math.hypot(e.x - player.x, e.y - player.y) < 195) damageEnemy(e, strDmg * 2.55, '#f0abfc', 'MUTILATE');
        }
        arcadeSfx.thunder(); shake = 14; hitstop = 0.08;
      }
    };

    const tryArise = () => {
      const idx = corpses.findIndex((c) => Math.hypot(c.x - player.x, c.y - player.y) < 130);
      if (idx === -1) return;
      const c = corpses[idx];
      corpses.splice(idx, 1);
      arcadeSfx.arise();
      rings.push({ x: c.x, y: c.y, r: 12, maxR: 140, color: '#a855f7', life: 0.65 });
      showBanner(`ARISE! ${c.name.toUpperCase()} JOINED YOUR ARMY!`, 2.4);
      const newUnit: ShadowUnit = {
        id: `sh-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        name: `Shadow ${c.name}`, color: c.isBoss ? '#c084fc' : '#818cf8',
        damage: c.isBoss ? 24 + Math.floor(saveRef.current.int * 0.9) : 14 + Math.floor(saveRef.current.int * 0.4),
        maxHp: c.isBoss ? 260 : 120, speed: c.isBoss ? 190 : 155, size: c.isBoss ? 24 : 16, isBoss: c.isBoss,
      };
      shadows.push({ unit: newUnit, x: c.x, y: c.y, hp: newUnit.maxHp, atkCd: 0, flash: 0.25 });
      updateSave((prev) => ({ ...prev, shadows: [newUnit, ...prev.shadows].slice(0, 14) }));
    };

    const doBasicSlash = () => {
      if (outcome || player.atkCd > 0) return;
      player.atkCd = Math.max(0.15, 0.26 - saveRef.current.agi * 0.004);
      const ang = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      player.facing = Math.cos(ang) >= 0 ? 1 : -1;
      player.combo = (player.combo + 1) % 3;
      const col = player.combo === 2 ? '#e879f9' : '#38bdf8';
      player.slashes.push({ x: player.x + Math.cos(ang) * 34, y: player.y + Math.sin(ang) * 34, ang, color: col, r: 74, life: 0.18 });
      arcadeSfx.slash();
      for (const e of enemies) {
        if (Math.hypot(e.x - (player.x + Math.cos(ang) * 44), e.y - (player.y + Math.sin(ang) * 44)) < 82 + e.size) {
          damageEnemy(e, saveRef.current.str * 1.9 + weaponBonus + (player.combo === 2 ? 12 : 0), col);
          shake = Math.max(shake, 4.5);
        }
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
      if (k === 'e') {
        const next: 'hunt' | 'guard' | 'boss' = cmdRef.current.order === 'hunt' ? 'boss' : cmdRef.current.order === 'boss' ? 'guard' : 'hunt';
        setCommand(next);
        showBanner(`SHADOW ORDER: ${next.toUpperCase()}`, 1.1);
      }
      if ((k === ' ' || k === 'shift') && player.dashCd <= 0) {
        player.dashCd = 0.8; player.dashTimer = 0.18; player.invuln = 0.28; arcadeSfx.teleport();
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
      if (hitstop > 0) { hitstop -= rawDt; raf = requestAnimationFrame(tick); return; }
      const dt = rawDt;
      t += dt;

      if (cmdRef.current.skill !== null) { castSkill(cmdRef.current.skill); cmdRef.current.skill = null; }
      if (cmdRef.current.arise) { tryArise(); cmdRef.current.arise = false; }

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
        const spd = (250 + saveRef.current.agi * 3.2) * (player.dashTimer > 0 ? 2.5 : 1);
        player.x = Math.max(52, Math.min(W - 52, player.x + mx * spd * dt));
        player.y = Math.max(52, Math.min(H - 52, player.y + my * spd * dt));
        if (player.dashTimer > 0 && Math.random() < 0.7) player.afterimages.push({ x: player.x, y: player.y, alpha: 0.7, color: '#38bdf8' });
      }

      // Shadow Army AI with Orders (Hunt / Focus Boss / Guard Monarch)
      for (const sh of shadows) {
        sh.atkCd = Math.max(0, sh.atkCd - dt);
        let target: ActiveEnemy | undefined;
        if (cmdRef.current.order === 'boss') {
          target = enemies.find((e) => e.isBoss) || enemies[0];
        } else if (cmdRef.current.order === 'guard') {
          target = enemies.find((e) => Math.hypot(e.x - player.x, e.y - player.y) < 220);
        } else if (enemies.length > 0) {
          target = enemies.reduce((a, b) => Math.hypot(a.x - sh.x, a.y - sh.y) < Math.hypot(b.x - sh.x, b.y - sh.y) ? a : b);
        }
        if (target) {
          const dx = target.x - sh.x;
          const dy = target.y - sh.y;
          const dist = Math.hypot(dx, dy);
          if (dist > target.size + sh.unit.size + 14) { sh.x += (dx / dist) * sh.unit.speed * dt; sh.y += (dy / dist) * sh.unit.speed * dt; }
          else if (sh.atkCd <= 0) { sh.atkCd = sh.unit.isBoss ? 0.62 : 0.88; damageEnemy(target, sh.unit.damage, '#818cf8'); }
        } else {
          sh.x += (player.x - sh.x + Math.sin(t * 2 + sh.unit.size) * 65) * dt * 2.5;
          sh.y += (player.y - sh.y + Math.cos(t * 2 + sh.unit.size) * 55) * dt * 2.5;
        }
      }

      // Enemy AI + Boss AoE Slam Telegraph!
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0) { enemies.splice(i, 1); continue; }
        e.flash = Math.max(0, e.flash - dt);
        e.hitCd = Math.max(0, e.hitCd - dt);
        if (e.isBoss && !outcome) {
          e.slamCd -= dt;
          if (e.slamTelegraph > 0) {
            e.slamTelegraph -= dt;
            if (e.slamTelegraph <= 0) {
              rings.push({ x: e.x, y: e.y, r: 20, maxR: 175, color: '#f43f5e', life: 0.45 });
              shake = 12;
              arcadeSfx.thunder();
              if (Math.hypot(player.x - e.x, player.y - e.y) < 168 && player.invuln <= 0) {
                player.hp = Math.max(0, player.hp - 36);
                player.invuln = 0.4;
                floats.push({ x: player.x, y: player.y - 34, text: 'SLAM -36!', color: '#fb7185', life: 0.9 });
              }
            }
          } else if (e.slamCd <= 0 && Math.hypot(player.x - e.x, player.y - e.y) < 220) {
            e.slamTelegraph = 1.05;
            e.slamCd = 4.6;
            showBanner(`${e.name.toUpperCase()} CHARGING SLAM — DASH!`, 1.0);
          }
        }

        const dx = player.x - e.x;
        const dy = player.y - e.y;
        const d = Math.hypot(dx, dy);
        if (e.slamTelegraph <= 0 && d > e.size + 20) {
          e.x += (dx / d) * e.speed * dt;
          e.y += (dy / d) * e.speed * dt;
        } else if (e.hitCd <= 0 && !outcome && player.invuln <= 0 && e.slamTelegraph <= 0) {
          e.hitCd = e.isBoss ? 0.9 : 1.1;
          const dmg = e.isBoss ? 22 : 11;
          player.hp = Math.max(0, player.hp - dmg);
          player.invuln = 0.3;
          floats.push({ x: player.x, y: player.y - 34, text: `-${dmg}`, color: '#fb7185', life: 0.7 });
          shake = Math.max(shake, 6);
          arcadeSfx.hit(false);
          if (player.hp <= 0) { outcome = 'lose'; showBanner('YOU FELL IN THE DUNGEON', 4); arcadeSfx.fail(); }
        }
      }

      if (!outcome && enemies.length === 0) {
        if (wave < gate.waves) {
          waveClearedTimer += dt;
          if (waveClearedTimer > 1.35) { waveClearedTimer = 0; wave += 1; spawnWave(wave); }
        } else {
          outcome = 'win'; arcadeSfx.levelUp(); showBanner(`${gate.rank.toUpperCase()} GATE CLEARED! +${gate.xpReward} XP`, 5);
          updateSave((prev) => {
            let xp = prev.xp + gate.xpReward; let level = prev.level; let statPoints = prev.statPoints;
            while (xp >= level * 100) { xp -= level * 100; level += 1; statPoints += 4; }
            const cleared = prev.cleared.includes(gate.id) ? prev.cleared : [...prev.cleared, gate.id];
            return { ...prev, level, xp, statPoints, gold: prev.gold + gate.goldReward, cleared };
          });
        }
      }

      for (const em of embers) { em.y += em.vy * dt; if (em.y < 40) em.y = H - 50; }
      for (let i = corpses.length - 1; i >= 0; i--) { corpses[i].life -= dt; if (corpses[i].life <= 0) corpses.splice(i, 1); }
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= dt * 36; floats[i].life -= dt; if (floats[i].life <= 0) floats.splice(i, 1); }
      for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
      for (let i = player.slashes.length - 1; i >= 0; i--) { player.slashes[i].life -= dt; if (player.slashes[i].life <= 0) player.slashes.splice(i, 1); }
      for (let i = player.afterimages.length - 1; i >= 0; i--) { player.afterimages[i].alpha -= dt * 3.5; if (player.afterimages[i].alpha <= 0) player.afterimages.splice(i, 1); }
      for (let i = sparks.length - 1; i >= 0; i--) { sparks[i].x += sparks[i].vx * dt; sparks[i].y += sparks[i].vy * dt; sparks[i].life -= dt; if (sparks[i].life <= 0) sparks.splice(i, 1); }

      // Render Dungeon Arena with flickering torches & stylized silhouettes
      ctx.save();
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = gate.wallColor;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = gate.floorColor;
      ctx.fillRect(38, 38, W - 76, H - 76);

      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 1;
      for (let gx = 38; gx < W - 38; gx += 64) { ctx.beginPath(); ctx.moveTo(gx, 38); ctx.lineTo(gx, H - 38); ctx.stroke(); }
      for (let gy = 38; gy < H - 38; gy += 64) { ctx.beginPath(); ctx.moveTo(38, gy); ctx.lineTo(W - 38, gy); ctx.stroke(); }

      // Corner flickering torch braziers
      const torches = [[78, 78], [W - 78, 78], [78, H - 78], [W - 78, H - 78]];
      for (const [tx, ty] of torches) {
        const flicker = 0.85 + Math.sin(t * 14 + tx) * 0.15;
        const grd = ctx.createRadialGradient(tx, ty, 6, tx, ty, 130 * flicker);
        grd.addColorStop(0, 'rgba(251,146,60,0.38)');
        grd.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(tx, ty, 130 * flicker, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(tx, ty, 7 * flicker, 0, Math.PI * 2); ctx.fill();
      }

      // Glowing dungeon rune center
      ctx.strokeStyle = `${gate.accent}45`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 132, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 158, 0, Math.PI * 2); ctx.stroke();

      for (const em of embers) { ctx.fillStyle = `${gate.accent}66`; ctx.fillRect(em.x, em.y, 3, 3); }

      // Corpses with ARISE prompt
      for (const c of corpses) {
        ctx.save();
        ctx.fillStyle = '#09090b'; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.isBoss ? 30 : 16, c.isBoss ? 14 : 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f0abfc'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('[R] ARISE', c.x, c.y - (c.isBoss ? 24 : 16));
        ctx.restore();
      }

      for (const r of rings) {
        const p = 1 - r.life / 0.5;
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.life * 2);
        ctx.strokeStyle = r.color; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(8, r.maxR * Math.min(1, p + 0.15)), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      for (const a of player.afterimages) {
        ctx.save(); ctx.globalAlpha = a.alpha * 0.45; ctx.fillStyle = a.color;
        ctx.beginPath(); ctx.arc(a.x, a.y, 18, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }

      // Shadow Army silhouettes with horned knights & glowing eyes
      for (const sh of shadows) {
        ctx.save();
        ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 14;
        // Flowing cloak
        ctx.fillStyle = '#090714';
        ctx.beginPath(); ctx.moveTo(sh.x - sh.unit.size, sh.y + sh.unit.size * 0.9); ctx.lineTo(sh.x, sh.y - sh.unit.size * 1.15); ctx.lineTo(sh.x + sh.unit.size, sh.y + sh.unit.size * 0.9); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = sh.unit.color; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(sh.x - 5, sh.y - 3, 3, 3);
        ctx.fillRect(sh.x + 2, sh.y - 3, 3, 3);
        ctx.restore();
      }

      // Enemies + Boss AoE Slam Warning Ring
      for (const e of enemies) {
        ctx.save();
        if (e.slamTelegraph > 0) {
          ctx.fillStyle = 'rgba(244,63,94,0.16)';
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(e.x, e.y, 168, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Horns & glowing monster eyes
        ctx.strokeStyle = e.isBoss ? '#fde047' : '#e2e8f0'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(e.x - e.size * 0.55, e.y - e.size * 0.7); ctx.lineTo(e.x - e.size * 0.85, e.y - e.size * 1.35);
        ctx.moveTo(e.x + e.size * 0.55, e.y - e.size * 0.7); ctx.lineTo(e.x + e.size * 0.85, e.y - e.size * 1.35);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(e.x - 6, e.y - 4, 4, 3);
        ctx.fillRect(e.x + 2, e.y - 4, 4, 3);
        if (!e.isBoss) {
          ctx.fillStyle = '#0f172a'; ctx.fillRect(e.x - 17, e.y - e.size - 11, 34, 4);
          ctx.fillStyle = '#fb7185'; ctx.fillRect(e.x - 17, e.y - e.size - 11, 34 * Math.max(0, e.hp / e.maxHp), 4);
        }
        ctx.restore();
      }

      // Detailed Shadow Monarch with cloak & dual daggers
      ctx.save();
      ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 20;
      ctx.fillStyle = '#090912';
      ctx.beginPath();
      ctx.moveTo(player.x - 20, player.y + 18);
      ctx.lineTo(player.x - 10, player.y - 16);
      ctx.lineTo(player.x + 10, player.y - 16);
      ctx.lineTo(player.x + 20, player.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2; ctx.stroke();
      // Dual glowing daggers
      ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(player.x + player.facing * 12, player.y + 4); ctx.lineTo(player.x + player.facing * 32, player.y - 10);
      ctx.moveTo(player.x - player.facing * 10, player.y + 6); ctx.lineTo(player.x - player.facing * 26, player.y - 4);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(player.x + player.facing * 2 - 5, player.y - 9, 4, 3);
      ctx.fillRect(player.x + player.facing * 2 + 2, player.y - 9, 4, 3);
      ctx.restore();

      for (const s of player.slashes) {
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
        ctx.globalAlpha = Math.min(1, s.life * 6); ctx.strokeStyle = s.color; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, s.r * 0.55, -0.95, 0.95); ctx.stroke(); ctx.restore();
      }
      for (const sp of sparks) { ctx.fillStyle = sp.color; ctx.globalAlpha = Math.max(0, sp.life * 2); ctx.fillRect(sp.x, sp.y, 4, 4); }
      ctx.globalAlpha = 1;
      for (const f of floats) { ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = f.color; ctx.textAlign = 'center'; ctx.fillText(f.text, f.x, f.y); }
      ctx.restore();

      hudTimer += dt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        const boss = enemies.find((e) => e.isBoss);
        const nearCorpse = corpses.find((c) => Math.hypot(c.x - player.x, c.y - player.y) < 130);
        setHud({
          hp: Math.round(player.hp), maxHp, wave, totalWaves: gate.waves, enemiesLeft: enemies.length, shadowsOut: shadows.length,
          bossName: boss?.name || '', bossHp: Math.round(boss?.hp || 0), bossMaxHp: boss?.maxHp || 1,
          canArise: nearCorpse?.name || '', banner, outcome, cds: cds.map((v) => Number(v.toFixed(1))),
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
              <button type="button" onClick={onExit} className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-violet-400 cursor-pointer">
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <div>
                <h1 className="text-2xl font-black text-white">Solo Leveling: Dungeon Raids</h1>
                <p className="text-xs text-violet-300">Lv. {save.level} · {save.gold} Gold · {WEAPONS[save.weaponTier]?.name} · {save.shadows.length} Shadows</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPanelTab((t) => (t === 'stats' ? 'none' : 'stats'))} className="rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
                Stats & Army {save.statPoints > 0 ? `(+${save.statPoints})` : ''}
              </button>
              <button type="button" onClick={() => setPanelTab((t) => (t === 'shop' ? 'none' : 'shop'))} className="flex items-center gap-1 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-black text-slate-950 cursor-pointer">
                <ShoppingBag className="h-3.5 w-3.5" /> Monarch Shop
              </button>
            </div>
          </div>

          {panelTab === 'stats' && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-violet-800/60 bg-slate-950/90 p-5 md:grid-cols-2">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-white">Hunter Stats</span>
                  <span className="text-xs font-semibold text-amber-300">{save.statPoints} Points Left</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {([['str', 'STR · Dagger DMG', save.str], ['agi', 'AGI · Speed & Crit', save.agi], ['vit', 'VIT · Max HP', save.vit], ['int', 'INT · Shadow Slots', save.int]] as const).map(([key, label, val]) => (
                    <div key={key} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                      <div>
                        <div className="text-[11px] text-slate-400">{label}</div>
                        <div className="text-base font-black text-white font-mono-tabular">{val}</div>
                      </div>
                      <button type="button" disabled={save.statPoints <= 0} onClick={() => spendStat(key)} className="rounded bg-violet-600 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-35 cursor-pointer">+2</button>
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

          {panelTab === 'shop' && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-amber-500/40 bg-slate-950/90 p-5 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <div className="text-sm font-bold text-white">Dagger Upgrades</div>
                {WEAPONS.slice(1).map((w, i) => {
                  const tier = i + 1;
                  const owned = save.weaponTier >= tier;
                  return (
                    <div key={w.name} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs">
                      <div>
                        <div className="font-bold text-white">{w.name}</div>
                        <div className="text-[10px] text-amber-300">+{w.bonus} Dagger DMG</div>
                      </div>
                      <button type="button" disabled={owned || save.gold < w.cost} onClick={() => buyWeapon(tier)} className="rounded bg-amber-400 px-3 py-1 font-black text-slate-950 disabled:opacity-35 cursor-pointer">
                        {owned ? 'Owned' : `${w.cost}G`}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-violet-700/40 bg-violet-950/20 p-4">
                <div>
                  <div className="text-sm font-bold text-white">Shadow Extraction Crate</div>
                  <p className="mt-1 text-xs text-slate-300">Summon a random Shadow Mage, Iron Knight, or Wyvern Boss directly into your army!</p>
                </div>
                <button type="button" disabled={save.gold < 260} onClick={summonShadowCrate} className="rounded-lg bg-violet-500 py-2.5 text-xs font-black text-white disabled:opacity-35 cursor-pointer">
                  Summon Shadow (260G)
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {GATES.map((g) => (
              <div key={g.id} className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/90 p-5">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span style={{ color: g.accent }}>{g.rank}</span>
                    {save.cleared.includes(g.id) && <span className="text-emerald-400">Cleared</span>}
                  </div>
                  <h2 className="mt-1 text-xl font-black text-white">{g.name}</h2>
                  <p className="mt-1 text-xs text-slate-400">{g.waves} waves · Boss: <strong className="text-slate-200">{g.bossName}</strong> · +{g.xpReward} XP · +{g.goldReward}G</p>
                </div>
                <button type="button" onClick={() => { arcadeSfx.arise(); setActiveGate(g); }} className="w-full rounded-lg py-2.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer" style={{ backgroundColor: g.accent }}>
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

      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-4 p-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button type="button" onClick={() => setActiveGate(null)} className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer">
            <ArrowLeft className="h-3.5 w-3.5" /> Gates
          </button>
          <div className="rounded-lg border border-violet-500/40 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-violet-200">
            Lv.{save.level} · HP {hud.hp}/{hud.maxHp} · Shadows {hud.shadowsOut}
          </div>
          <button
            type="button"
            onClick={() => setCommand((c) => (c === 'hunt' ? 'boss' : c === 'boss' ? 'guard' : 'hunt'))}
            className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-950/60 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-200 cursor-pointer"
          >
            [E] Order: {command.toUpperCase()}
          </button>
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
              <div className="h-2.5 overflow-hidden rounded bg-slate-800"><div className="h-full bg-rose-500" style={{ width: `${(hud.bossHp / hud.bossMaxHp) * 100}%` }} /></div>
            </div>
          )}
          {hud.banner && <div className="rounded-lg border border-violet-400 bg-slate-950/95 px-4 py-1 text-xs font-black text-violet-200">{hud.banner}</div>}
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-1.5 text-xs font-mono-tabular text-amber-300">{save.gold} Gold</div>
      </div>

      <div className="fixed bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/92 px-3 py-2">
        {[
          { key: '1', label: 'Dagger Rush', icon: Swords, cd: hud.cds[0] },
          { key: '2', label: "Ruler's Pull", icon: Shield, cd: hud.cds[1] },
          { key: '3', label: 'Shadow Exchange', icon: Sparkles, cd: hud.cds[2] },
          { key: '4', label: 'Mutilation', icon: Zap, cd: hud.cds[3] },
        ].map((sk, idx) => (
          <button key={sk.key} type="button" onClick={() => { cmdRef.current.skill = idx; }} className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${sk.cd > 0 ? 'border-slate-800 bg-slate-900 text-slate-500' : 'border-violet-500/50 bg-violet-950/50 text-violet-100'}`}>
            <sk.icon className="h-3.5 w-3.5" /> [{sk.key}] {sk.label} {sk.cd > 0 ? `(${sk.cd}s)` : ''}
          </button>
        ))}
        <button type="button" onClick={() => { cmdRef.current.arise = true; }} className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black cursor-pointer ${hud.canArise ? 'bg-fuchsia-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
          <Crown className="h-3.5 w-3.5" /> [R] Arise
        </button>
      </div>

      {hud.outcome && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/70">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-violet-400/50 bg-slate-900 px-8 py-6 text-center">
            <h2 className="text-2xl font-black text-white">{hud.outcome === 'win' ? 'Dungeon Cleared!' : 'Hunter Down'}</h2>
            <p className="text-xs text-slate-300">{hud.outcome === 'win' ? `+${activeGate.xpReward} XP & +${activeGate.goldReward} Gold!` : 'Upgrade gear or stats and try again.'}</p>
            <button type="button" onClick={() => setActiveGate(null)} className="rounded-lg bg-violet-600 px-5 py-2 text-xs font-bold text-white cursor-pointer">Return to Gates</button>
          </div>
        </div>
      )}
    </div>
  );
}
