import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FastForward, Flame, Pause, Play, Trash2, TrendingUp } from 'lucide-react';
import { CustomCharacterDef } from '../game/customStore';
import { arcadeSfx } from '../game/synthSfx';

type TargetPriority = 'first' | 'strong' | 'closest' | 'last';
type EnemyKind = 'normal' | 'runner' | 'tank' | 'healer' | 'boss';

interface TdUnitSpec {
  id: string;
  name: string;
  role: string;
  cost: number;
  damage: number;
  range: number;
  fireRate: number;
  color: string;
  accent: string;
  attackKind: 'beam' | 'slash' | 'orb';
  splash?: number;
  slow?: number;
  isCustom?: boolean;
}

const BASE_TOWERS: TdUnitSpec[] = [
  { id: 'gojo', name: 'Limitless Sorcerer', role: 'Slow + Beam', cost: 120, damage: 24, range: 180, fireRate: 1.05, color: '#38bdf8', accent: '#e0f2fe', attackKind: 'beam', slow: 0.45 },
  { id: 'sukuna', name: 'Shrine Slasher', role: 'Rapid Slash', cost: 160, damage: 20, range: 150, fireRate: 2.35, color: '#ef4444', accent: '#fca5a5', attackKind: 'slash' },
  { id: 'goku', name: 'Ki Blaster', role: 'AoE Splash', cost: 200, damage: 44, range: 195, fireRate: 0.88, color: '#facc15', accent: '#fde68a', attackKind: 'orb', splash: 70 },
  { id: 'naruto', name: 'Shadow Striker', role: 'Long Beam', cost: 140, damage: 30, range: 240, fireRate: 1.15, color: '#f97316', accent: '#fef08a', attackKind: 'beam' },
  { id: 'jinwoo', name: 'Shadow Monarch', role: 'Boss Slayer', cost: 260, damage: 68, range: 175, fireRate: 1.25, color: '#a855f7', accent: '#f0abfc', attackKind: 'beam' },
  { id: 'tanjiro', name: 'Sun Swordsman', role: 'Burn Slash', cost: 180, damage: 32, range: 158, fireRate: 1.5, color: '#fb923c', accent: '#ef4444', attackKind: 'slash', splash: 50 },
];

interface MapSpec {
  id: 'shibuya' | 'leaf' | 'wano';
  name: string;
  bg: string;
  pathColor: string;
  trim: string;
  propColor: string;
  waypoints: Array<[number, number]>;
}

const MAPS: MapSpec[] = [
  {
    id: 'shibuya',
    name: 'Shibuya Crossing',
    bg: '#121622',
    pathColor: '#252b3b',
    trim: '#38bdf8',
    propColor: '#1e293b',
    waypoints: [[0, 180], [260, 180], [260, 460], [580, 460], [580, 160], [880, 160], [880, 480], [1160, 480]],
  },
  {
    id: 'leaf',
    name: 'Hidden Leaf Road',
    bg: '#132118',
    pathColor: '#4b3b2b',
    trim: '#f97316',
    propColor: '#166534',
    waypoints: [[0, 320], [240, 320], [340, 140], [660, 140], [540, 490], [920, 490], [920, 260], [1160, 260]],
  },
  {
    id: 'wano',
    name: 'Wano Courtyard',
    bg: '#231424',
    pathColor: '#3a2736',
    trim: '#f43f5e',
    propColor: '#be185d',
    waypoints: [[0, 140], [960, 140], [960, 320], [220, 320], [220, 520], [1160, 520]],
  },
];

const BEST_WAVE_KEY = 'shibuya_td_best_v1';

function loadBestWaves(): Record<string, number> {
  try {
    const raw = localStorage.getItem(BEST_WAVE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

interface PlacedTower {
  id: number;
  spec: TdUnitSpec;
  x: number;
  y: number;
  tier: number;
  cd: number;
  totalSpent: number;
  kills: number;
  damageDealt: number;
  priority: TargetPriority;
}

interface TdEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  wp: number;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  color: string;
  slowTimer: number;
  healCd: number;
  radius: number;
}

interface TdProj {
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetId: number;
  speed: number;
  damage: number;
  color: string;
  splash: number;
  slow: number;
  towerId: number;
}

interface TdBeamFx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  accent: string;
  life: number;
  kind: 'beam' | 'slash';
}

interface TowerDefenseViewProps {
  customFighters: CustomCharacterDef[];
  onExit: () => void;
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function TowerDefenseView({ customFighters, onExit }: TowerDefenseViewProps) {
  const allUnits = useMemo<TdUnitSpec[]>(() => {
    const customs: TdUnitSpec[] = customFighters.slice(0, 6).map((cf) => ({
      id: `custom-${cf.id}`,
      name: cf.name,
      role: 'Custom Fighter',
      cost: 190,
      damage: 40,
      range: 190,
      fireRate: 1.4,
      color: cf.primaryColor || '#38bdf8',
      accent: cf.secondaryColor || '#f0abfc',
      attackKind: 'orb',
      splash: 45,
      isCustom: true,
    }));
    return [...BASE_TOWERS, ...customs];
  }, [customFighters]);

  const [mapIdx, setMapIdx] = useState(0);
  const [runId, setRunId] = useState(0);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(BASE_TOWERS[0].id);
  const [selectedPlaced, setSelectedPlaced] = useState<PlacedTower | null>(null);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [paused, setPaused] = useState(false);
  const [autoWave, setAutoWave] = useState(true);
  const [bestWaves, setBestWaves] = useState<Record<string, number>>(() => loadBestWaves());
  const [hud, setHud] = useState({
    yen: 420,
    lives: 20,
    wave: 0,
    enemies: 0,
    kills: 0,
    meteorCd: 0,
    outcome: null as 'win' | 'lose' | null,
    banner: 'Select a fighter and click the arena to place!',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    shopId: selectedShopId,
    speed: speedMult,
    paused,
    auto: autoWave,
    cmdStartWave: false,
    cmdUpgradeId: null as number | null,
    cmdSellId: null as number | null,
    cmdPriority: null as { id: number; priority: TargetPriority } | null,
    cmdMeteor: false,
  });
  stateRef.current.shopId = selectedShopId;
  stateRef.current.speed = speedMult;
  stateRef.current.paused = paused;
  stateRef.current.auto = autoWave;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 1160;
    const H = 640;
    canvas.width = W;
    canvas.height = H;
    const map = MAPS[mapIdx];

    let yen = 420;
    let lives = 20;
    let wave = 0;
    let kills = 0;
    let spawning = false;
    let spawnLeft = 0;
    let spawnTimer = 0;
    let autoTimer = 2.0;
    let meteorCd = 0;
    let nextId = 1;
    let outcome: 'win' | 'lose' | null = null;
    let banner = 'Place fighters & hit Send Wave!';
    let bannerTimer = 3.0;
    let hover = { x: -100, y: -100 };
    let selectedTowerId: number | null = null;
    let hudTimer = 0;
    let t = 0;

    const towers: PlacedTower[] = [];
    const enemies: TdEnemy[] = [];
    const projs: TdProj[] = [];
    const beams: TdBeamFx[] = [];
    const rings: Array<{ x: number; y: number; r: number; color: string; life: number }> = [];
    const floats: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];

    // Generate deterministic decorative props off the path
    const props: Array<{ x: number; y: number; r: number; kind: number }> = [];
    for (let i = 0; i < 28; i++) {
      const px = 48 + ((i * 197) % (W - 96));
      const py = 48 + ((i * 313) % (H - 96));
      let safe = true;
      for (let w = 0; w < map.waypoints.length - 1; w++) {
        const [x1, y1] = map.waypoints[w];
        const [x2, y2] = map.waypoints[w + 1];
        if (distToSegment(px, py, x1, y1, x2, y2) < 62) { safe = false; break; }
      }
      if (safe) props.push({ x: px, y: py, r: 10 + (i % 3) * 6, kind: i % 3 });
    }

    const isValidPlacement = (x: number, y: number) => {
      if (x < 34 || x > W - 34 || y < 34 || y > H - 34) return false;
      for (let i = 0; i < map.waypoints.length - 1; i++) {
        const [x1, y1] = map.waypoints[i];
        const [x2, y2] = map.waypoints[i + 1];
        if (distToSegment(x, y, x1, y1, x2, y2) < 44) return false;
      }
      for (const tw of towers) {
        if (Math.hypot(tw.x - x, tw.y - y) < 44) return false;
      }
      return true;
    };

    const recordDamage = (towerId: number, enemy: TdEnemy, amt: number) => {
      const wasAlive = enemy.hp > 0;
      enemy.hp -= amt;
      const tw = towers.find((x) => x.id === towerId);
      if (tw) {
        tw.damageDealt += Math.round(amt);
        if (wasAlive && enemy.hp <= 0) tw.kills += 1;
      }
    };

    const startNextWave = () => {
      if (spawning || outcome) return;
      wave += 1;
      spawning = true;
      const isBossWave = wave % 5 === 0;
      spawnLeft = isBossWave ? 6 + Math.floor(wave * 0.85) : 7 + wave * 2;
      spawnTimer = 0.2;
      banner = isBossWave ? `RAID BOSS WAVE ${wave}!` : `WAVE ${wave} INCOMING`;
      bannerTimer = 2.4;
      setBestWaves((prev) => {
        if (wave <= (prev[map.id] || 0)) return prev;
        const next = { ...prev, [map.id]: wave };
        try { localStorage.setItem(BEST_WAVE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
        return next;
      });
      arcadeSfx.transform();
    };

    const upgradeCost = (tw: PlacedTower) => Math.round(tw.spec.cost * (0.75 + tw.tier * 0.55));

    const onMouseMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      hover.x = ((e.clientX - r.left) / r.width) * W;
      hover.y = ((e.clientY - r.top) / r.height) * H;
    };

    const onMouseDown = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W;
      const y = ((e.clientY - r.top) / r.height) * H;

      const clicked = towers.find((tw) => Math.hypot(tw.x - x, tw.y - y) < 26);
      if (clicked) {
        selectedTowerId = clicked.id;
        setSelectedPlaced({ ...clicked });
        arcadeSfx.click();
        return;
      }

      const sid = stateRef.current.shopId;
      if (!sid) {
        selectedTowerId = null;
        setSelectedPlaced(null);
        return;
      }
      const spec = allUnits.find((u) => u.id === sid);
      if (!spec) return;
      if (yen < spec.cost) {
        banner = `Need ${spec.cost}¥ to place ${spec.name}!`;
        bannerTimer = 1.6;
        arcadeSfx.fail();
        return;
      }
      if (!isValidPlacement(x, y)) return;

      yen -= spec.cost;
      const nt: PlacedTower = {
        id: nextId++, spec, x, y, tier: 1, cd: 0,
        totalSpent: spec.cost, kills: 0, damageDealt: 0, priority: 'first',
      };
      towers.push(nt);
      selectedTowerId = nt.id;
      setSelectedPlaced({ ...nt });
      rings.push({ x, y, r: 42, color: spec.color, life: 0.35 });
      arcadeSfx.coin();
    };

    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dt = stateRef.current.paused ? 0 : rawDt * stateRef.current.speed;
      t += rawDt;

      // UI commands
      if (stateRef.current.cmdStartWave) {
        stateRef.current.cmdStartWave = false;
        startNextWave();
      }
      if (stateRef.current.cmdPriority) {
        const { id, priority } = stateRef.current.cmdPriority;
        stateRef.current.cmdPriority = null;
        const tw = towers.find((x) => x.id === id);
        if (tw) { tw.priority = priority; setSelectedPlaced({ ...tw }); }
      }
      if (stateRef.current.cmdUpgradeId !== null) {
        const uid = stateRef.current.cmdUpgradeId;
        stateRef.current.cmdUpgradeId = null;
        const tw = towers.find((x) => x.id === uid);
        if (tw && tw.tier < 5) {
          const cost = upgradeCost(tw);
          if (yen >= cost) {
            yen -= cost;
            tw.tier += 1;
            tw.totalSpent += cost;
            rings.push({ x: tw.x, y: tw.y, r: 62, color: '#fde047', life: 0.45 });
            floats.push({ x: tw.x, y: tw.y - 30, text: tw.tier === 5 ? 'EVOLVED!' : `TIER ${tw.tier}!`, color: '#fde047', life: 1.0 });
            setSelectedPlaced({ ...tw });
            arcadeSfx.levelUp();
          }
        }
      }
      if (stateRef.current.cmdSellId !== null) {
        const sid = stateRef.current.cmdSellId;
        stateRef.current.cmdSellId = null;
        const idx = towers.findIndex((x) => x.id === sid);
        if (idx >= 0) {
          const refund = Math.round(towers[idx].totalSpent * 0.7);
          yen += refund;
          floats.push({ x: towers[idx].x, y: towers[idx].y - 20, text: `+${refund}¥`, color: '#4ade80', life: 0.9 });
          towers.splice(idx, 1);
          selectedTowerId = null;
          setSelectedPlaced(null);
          arcadeSfx.coin();
        }
      }
      if (stateRef.current.cmdMeteor && meteorCd <= 0 && !outcome) {
        stateRef.current.cmdMeteor = false;
        meteorCd = 18;
        arcadeSfx.thunder();
        banner = 'DOMAIN METEOR STRIKE!';
        bannerTimer = 1.6;
        for (const e of enemies) {
          e.hp -= 140 + wave * 32;
          e.slowTimer = 2.0;
          rings.push({ x: e.x, y: e.y, r: 64, color: '#f97316', life: 0.45 });
        }
      } else {
        stateRef.current.cmdMeteor = false;
      }

      meteorCd = Math.max(0, meteorCd - dt);
      bannerTimer = Math.max(0, bannerTimer - rawDt);
      if (bannerTimer <= 0) banner = '';

      // Wave spawner with distinct archetypes
      if (!outcome && spawning) {
        spawnTimer -= dt;
        if (spawnTimer <= 0 && spawnLeft > 0) {
          spawnTimer = Math.max(0.3, 0.95 - wave * 0.025);
          spawnLeft -= 1;
          const isBoss = spawnLeft === 0 && wave % 5 === 0;
          let kind: EnemyKind = 'normal';
          if (isBoss) kind = 'boss';
          else if (wave >= 3 && spawnLeft % 5 === 0) kind = 'healer';
          else if (wave >= 2 && spawnLeft % 4 === 1) kind = 'tank';
          else if (wave >= 2 && spawnLeft % 3 === 0) kind = 'runner';

          const base = 46 + wave * 26 + wave * wave * 3.8;
          const hp = Math.round(base * (kind === 'boss' ? 5.6 : kind === 'tank' ? 2.2 : kind === 'runner' ? 0.65 : kind === 'healer' ? 1.15 : 1));
          const spd = kind === 'boss' ? 56 : kind === 'runner' ? 132 + Math.min(50, wave * 2) : kind === 'tank' ? 54 : 78 + Math.min(62, wave * 2.8);
          enemies.push({
            id: nextId++,
            kind,
            x: map.waypoints[0][0],
            y: map.waypoints[0][1],
            wp: 1,
            hp,
            maxHp: hp,
            speed: spd,
            reward: kind === 'boss' ? 150 + wave * 14 : kind === 'tank' ? 28 + wave * 2 : kind === 'healer' ? 24 + wave * 2 : 14 + Math.floor(wave * 2.2),
            color: kind === 'boss' ? '#e11d48' : kind === 'runner' ? '#38bdf8' : kind === 'tank' ? '#f59e0b' : kind === 'healer' ? '#10b981' : '#f43f5e',
            slowTimer: 0,
            healCd: 2.2,
            radius: kind === 'boss' ? 23 : kind === 'tank' ? 16 : kind === 'runner' ? 10 : 12,
          });
          if (spawnLeft <= 0) spawning = false;
        }
      } else if (!outcome && !spawning && enemies.length === 0) {
        if (wave === 20) {
          banner = 'WAVE 20 CLEARED! ENDLESS CONTINUES!';
          bannerTimer = 3.2;
          arcadeSfx.levelUp();
        }
        if (stateRef.current.auto && wave > 0) {
          autoTimer -= dt;
          if (autoTimer <= 0) { autoTimer = 2.0; startNextWave(); }
        }
      }

      // Move enemies & Healer pulses
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0) {
          yen += e.reward;
          kills += 1;
          floats.push({ x: e.x, y: e.y - 16, text: `+${e.reward}¥`, color: '#fde047', life: 0.65 });
          enemies.splice(i, 1);
          continue;
        }
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.kind === 'healer' && dt > 0) {
          e.healCd -= dt;
          if (e.healCd <= 0) {
            e.healCd = 2.6;
            rings.push({ x: e.x, y: e.y, r: 68, color: '#10b981', life: 0.35 });
            for (const ally of enemies) {
              if (Math.hypot(ally.x - e.x, ally.y - e.y) < 76) {
                ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.14);
              }
            }
          }
        }
        const [tx, ty] = map.waypoints[e.wp];
        const dx = tx - e.x;
        const dy = ty - e.y;
        const d = Math.hypot(dx, dy);
        const spd = e.speed * (e.slowTimer > 0 ? 0.5 : 1);
        if (d < spd * dt + 2) {
          e.x = tx; e.y = ty; e.wp += 1;
          if (e.wp >= map.waypoints.length) {
            lives = Math.max(0, lives - (e.kind === 'boss' ? 5 : e.kind === 'tank' ? 2 : 1));
            enemies.splice(i, 1);
            arcadeSfx.fail();
            if (lives <= 0) {
              outcome = 'lose';
              banner = 'BASE BREACHED — GAME OVER';
            }
          }
        } else {
          e.x += (dx / d) * spd * dt;
          e.y += (dy / d) * spd * dt;
        }
      }

      // Tower targeting with priority
      for (const tw of towers) {
        tw.cd = Math.max(0, tw.cd - dt);
        if (tw.cd > 0) continue;
        const range = tw.spec.range * (1 + (tw.tier - 1) * 0.14);
        const dmg = tw.spec.damage * (1 + (tw.tier - 1) * 0.65);
        const rate = tw.spec.fireRate * (1 + (tw.tier - 1) * 0.16);
        const inRange = enemies.filter((e) => Math.hypot(e.x - tw.x, e.y - tw.y) <= range);
        if (!inRange.length) continue;

        let best = inRange[0];
        for (const e of inRange) {
          if (tw.priority === 'first' && e.wp > best.wp) best = e;
          else if (tw.priority === 'last' && e.wp < best.wp) best = e;
          else if (tw.priority === 'strong' && e.hp > best.hp) best = e;
          else if (tw.priority === 'closest' && Math.hypot(e.x - tw.x, e.y - tw.y) < Math.hypot(best.x - tw.x, best.y - tw.y)) best = e;
        }

        tw.cd = 1 / rate;
        if (tw.spec.attackKind === 'beam' || tw.spec.attackKind === 'slash') {
          beams.push({ x1: tw.x, y1: tw.y, x2: best.x, y2: best.y, color: tw.spec.color, accent: tw.spec.accent, life: 0.18, kind: tw.spec.attackKind });
          const splash = (tw.spec.splash || 0) * (1 + (tw.tier - 1) * 0.12);
          if (splash > 0) {
            rings.push({ x: best.x, y: best.y, r: splash, color: tw.spec.color, life: 0.24 });
            for (const e of enemies) {
              if (Math.hypot(e.x - best.x, e.y - best.y) <= splash) {
                recordDamage(tw.id, e, dmg);
                if (tw.spec.slow) e.slowTimer = 1.6;
              }
            }
          } else {
            recordDamage(tw.id, best, dmg);
            if (tw.spec.slow) best.slowTimer = 1.6;
          }
          arcadeSfx.towerShot();
        } else {
          projs.push({
            x: tw.x, y: tw.y, tx: best.x, ty: best.y, targetId: best.id,
            speed: 540, damage: dmg, color: tw.spec.color,
            splash: (tw.spec.splash || 0) * (1 + (tw.tier - 1) * 0.12),
            slow: tw.spec.slow || 0,
            towerId: tw.id,
          });
          arcadeSfx.towerShot();
        }
      }

      // Move projectiles
      for (let i = projs.length - 1; i >= 0; i--) {
        const pr = projs[i];
        const target = enemies.find((e) => e.id === pr.targetId);
        if (target) { pr.tx = target.x; pr.ty = target.y; }
        const dx = pr.tx - pr.x;
        const dy = pr.ty - pr.y;
        const d = Math.hypot(dx, dy);
        if (d < pr.speed * dt + 8) {
          if (pr.splash > 0) {
            rings.push({ x: pr.tx, y: pr.ty, r: pr.splash, color: pr.color, life: 0.25 });
            for (const e of enemies) {
              if (Math.hypot(e.x - pr.tx, e.y - pr.ty) <= pr.splash) {
                recordDamage(pr.towerId, e, pr.damage);
                if (pr.slow > 0) e.slowTimer = 1.6;
              }
            }
          } else if (target) {
            recordDamage(pr.towerId, target, pr.damage);
            if (pr.slow > 0) target.slowTimer = 1.6;
          }
          projs.splice(i, 1);
        } else if (dt > 0) {
          pr.x += (dx / d) * pr.speed * dt;
          pr.y += (dy / d) * pr.speed * dt;
        }
      }

      for (let i = beams.length - 1; i >= 0; i--) { beams[i].life -= rawDt; if (beams[i].life <= 0) beams.splice(i, 1); }
      for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= rawDt; if (rings[i].life <= 0) rings.splice(i, 1); }
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= rawDt * 30; floats[i].life -= rawDt; if (floats[i].life <= 0) floats.splice(i, 1); }

      // Render Board
      ctx.fillStyle = map.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy < H; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      // Scenic off-path props (trees, lanterns, buildings)
      for (const pr of props) {
        if (map.id === 'shibuya') {
          ctx.fillStyle = map.propColor;
          ctx.fillRect(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2);
          ctx.fillStyle = pr.kind === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(244,114,182,0.25)';
          ctx.fillRect(pr.x - pr.r + 3, pr.y - pr.r + 3, pr.r * 2 - 6, 4);
        } else {
          ctx.fillStyle = map.propColor;
          ctx.globalAlpha = 0.72;
          ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = map.id === 'wano' ? '#fda4af' : '#4ade80';
          ctx.beginPath(); ctx.arc(pr.x - 3, pr.y - 3, pr.r * 0.48, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Path road
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = map.trim + '44';
      ctx.lineWidth = 54;
      ctx.beginPath();
      map.waypoints.forEach(([wx, wy], i) => (i === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy)));
      ctx.stroke();

      ctx.strokeStyle = map.pathColor;
      ctx.lineWidth = 46;
      ctx.beginPath();
      map.waypoints.forEach(([wx, wy], i) => (i === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy)));
      ctx.stroke();

      // Animated directional chevrons along the path
      ctx.strokeStyle = map.trim + '77';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < map.waypoints.length - 1; i++) {
        const [x1, y1] = map.waypoints[i];
        const [x2, y2] = map.waypoints[i + 1];
        const segLen = Math.hypot(x2 - x1, y2 - y1);
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const step = 68;
        const offset = (t * 42) % step;
        for (let d = offset; d < segLen - 16; d += step) {
          const cx = x1 + Math.cos(ang) * d;
          const cy = y1 + Math.sin(ang) * d;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(-6, -6); ctx.lineTo(4, 0); ctx.lineTo(-6, 6);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Spinning Spawn Portal & Shielded Base Crystal
      const [sx, sy] = map.waypoints[0];
      const [bx, by] = map.waypoints[map.waypoints.length - 1];
      ctx.save();
      ctx.translate(sx + 16, sy);
      ctx.rotate(t * 2.5);
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 1.4); ctx.stroke();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(bx - 16, by);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 25 + Math.sin(t * 4) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(14, 0); ctx.lineTo(0, 16); ctx.lineTo(-14, 0); ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Placement ghost
      const ghostSpec = allUnits.find((u) => u.id === stateRef.current.shopId);
      if (ghostSpec && hover.x > 0 && hover.x < W && hover.y > 0 && hover.y < H) {
        const ok = isValidPlacement(hover.x, hover.y) && yen >= ghostSpec.cost;
        ctx.save();
        ctx.fillStyle = ok ? 'rgba(56, 189, 248, 0.14)' : 'rgba(244, 63, 94, 0.16)';
        ctx.strokeStyle = ok ? '#38bdf8' : '#f43f5e';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(hover.x, hover.y, ghostSpec.range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = ghostSpec.color;
        ctx.beginPath(); ctx.arc(hover.x, hover.y, 18, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Towers with Tier Evolution Visuals (T3 halo, T4 orbiting orbs, T5 evolved domain ring)
      for (const tw of towers) {
        const isSel = tw.id === selectedTowerId;
        if (isSel) {
          ctx.fillStyle = `${tw.spec.color}20`;
          ctx.strokeStyle = tw.spec.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(tw.x, tw.y, tw.spec.range * (1 + (tw.tier - 1) * 0.14), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        if (tw.tier >= 3) {
          ctx.save();
          ctx.translate(tw.x, tw.y);
          ctx.rotate(t * (tw.tier === 5 ? 2.4 : 1.3));
          ctx.strokeStyle = tw.tier === 5 ? '#fde047' : tw.spec.accent;
          ctx.lineWidth = tw.tier === 5 ? 3 : 2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath(); ctx.arc(0, 0, tw.tier === 5 ? 29 : 25, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        if (tw.tier >= 4) {
          for (let k = 0; k < (tw.tier === 5 ? 3 : 2); k++) {
            const a = t * 3.2 + (k * Math.PI * 2) / (tw.tier === 5 ? 3 : 2);
            ctx.fillStyle = tw.tier === 5 ? '#fde047' : tw.spec.accent;
            ctx.beginPath(); ctx.arc(tw.x + Math.cos(a) * 26, tw.y + Math.sin(a) * 26, 3.8, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = tw.tier === 5 ? '#fde047' : tw.spec.color;
        ctx.lineWidth = tw.tier === 5 ? 4 : 3;
        ctx.beginPath(); ctx.arc(tw.x, tw.y, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = tw.spec.color;
        ctx.beginPath(); ctx.arc(tw.x, tw.y, 11, 0, Math.PI * 2); ctx.fill();
        if (tw.tier === 5) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.moveTo(tw.x - 8, tw.y - 22); ctx.lineTo(tw.x - 4, tw.y - 30); ctx.lineTo(tw.x, tw.y - 24); ctx.lineTo(tw.x + 4, tw.y - 30); ctx.lineTo(tw.x + 8, tw.y - 22); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`T${tw.tier}`, tw.x, tw.y + 32);
      }

      // Enemies with distinct silhouettes per archetype
      for (const e of enemies) {
        ctx.fillStyle = e.slowTimer > 0 ? '#38bdf8' : e.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        if (e.kind === 'runner') {
          ctx.beginPath();
          ctx.moveTo(e.x, e.y - e.radius - 2); ctx.lineTo(e.x + e.radius + 2, e.y); ctx.lineTo(e.x, e.y + e.radius + 2); ctx.lineTo(e.x - e.radius - 2, e.y);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (e.kind === 'tank') {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const px = e.x + Math.cos(a) * e.radius;
            const py = e.y + Math.sin(a) * e.radius;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (e.kind === 'healer') {
          ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ecfdf5';
          ctx.fillRect(e.x - 2, e.y - 6, 4, 12);
          ctx.fillRect(e.x - 6, e.y - 2, 12, 4);
        } else {
          ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (e.kind === 'boss') {
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.moveTo(e.x - 10, e.y - 20); ctx.lineTo(e.x - 5, e.y - 31); ctx.lineTo(e.x, e.y - 23); ctx.lineTo(e.x + 5, e.y - 31); ctx.lineTo(e.x + 10, e.y - 20); ctx.closePath(); ctx.fill();
          }
        }
        const bw = e.kind === 'boss' ? 50 : 28;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
      }

      // Laser Beams & Slash Arcs
      for (const bm of beams) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, bm.life / 0.18);
        if (bm.kind === 'beam') {
          ctx.strokeStyle = bm.color;
          ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
          ctx.strokeStyle = bm.accent;
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
        } else {
          const ang = Math.atan2(bm.y2 - bm.y1, bm.x2 - bm.x1);
          ctx.translate(bm.x2, bm.y2);
          ctx.rotate(ang);
          ctx.strokeStyle = bm.color;
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(-6, 0, 22, -1.1, 1.1); ctx.stroke();
        }
        ctx.restore();
      }

      // Projectiles & FX
      for (const pr of projs) {
        ctx.fillStyle = pr.color;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 5.5, 0, Math.PI * 2); ctx.fill();
      }
      for (const rg of rings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rg.life * 2.5);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      for (const f of floats) {
        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = f.color;
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
      }

      hudTimer += rawDt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        setHud({ yen, lives, wave, enemies: enemies.length, kills, meteorCd: Number(meteorCd.toFixed(1)), outcome, banner });
        if (selectedTowerId !== null) {
          const found = towers.find((x) => x.id === selectedTowerId);
          if (found) setSelectedPlaced({ ...found });
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
    };
  }, [mapIdx, allUnits, runId]);

  const curMapId = MAPS[mapIdx].id;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0a0e18] text-slate-100 select-none">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold hover:border-sky-400 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <span className="text-sm font-black text-white">Anime All-Stars Tower Defense</span>
          <div className="flex gap-1">
            {MAPS.map((m, i) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMapIdx(i)}
                className={`rounded px-2 py-1 text-[11px] font-semibold cursor-pointer ${i === mapIdx ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
              >
                {m.name} {bestWaves[m.id] ? `(Best W${bestWaves[m.id]})` : ''}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-bold font-mono-tabular">
          <span className="text-amber-300">{hud.yen}¥</span>
          <span className="text-rose-400">HP {hud.lives}</span>
          <span className="text-sky-300">Wave {hud.wave}</span>
          <span className="text-slate-400">Best {bestWaves[curMapId] || 0}</span>
          <button
            type="button"
            onClick={() => { stateRef.current.cmdMeteor = true; }}
            disabled={hud.meteorCd > 0}
            className="flex items-center gap-1 rounded-lg bg-orange-500/20 border border-orange-500/50 px-2.5 py-1 text-[11px] text-orange-300 disabled:opacity-40 cursor-pointer"
          >
            <Flame className="h-3.5 w-3.5" />
            Meteor {hud.meteorCd > 0 ? `${hud.meteorCd}s` : 'Ready'}
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] cursor-pointer ${paused ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? 'Paused' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={() => setSpeedMult((s) => (s === 1 ? 2 : 1))}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] cursor-pointer ${speedMult === 2 ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
          >
            <FastForward className="h-3.5 w-3.5" />
            {speedMult}x
          </button>
          <button
            type="button"
            onClick={() => setAutoWave((a) => !a)}
            className={`rounded-lg px-2.5 py-1 text-[11px] cursor-pointer ${autoWave ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'}`}
          >
            Auto {autoWave ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => { stateRef.current.cmdStartWave = true; }}
            className="flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1 text-[11px] font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            Send Wave
          </button>
        </div>
      </div>

      {/* Main Play Canvas */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-2">
        <canvas ref={canvasRef} className="max-h-full max-w-full rounded-xl border border-slate-800 shadow-2xl cursor-crosshair" />
        {hud.banner && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-lg border border-sky-400/50 bg-slate-950/92 px-4 py-1 text-xs font-extrabold text-sky-200">
            {hud.banner}
          </div>
        )}
        {selectedPlaced && (
          <div className="absolute right-4 top-4 w-60 rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-xs flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-black text-white truncate">{selectedPlaced.spec.name}</span>
              <span className="font-mono-tabular text-amber-300">T{selectedPlaced.tier}/5</span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono-tabular">
              DMG: {Math.round(selectedPlaced.spec.damage * (1 + (selectedPlaced.tier - 1) * 0.65))} · Kills: {selectedPlaced.kills}
            </div>
            <div className="text-[11px] text-emerald-300 font-mono-tabular">
              Total Damage: {selectedPlaced.damageDealt.toLocaleString()}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['first', 'strong', 'closest', 'last'] as TargetPriority[]).map((pr) => (
                <button
                  key={pr}
                  type="button"
                  onClick={() => { stateRef.current.cmdPriority = { id: selectedPlaced.id, priority: pr }; }}
                  className={`rounded py-1 text-[10px] font-bold capitalize cursor-pointer ${
                    selectedPlaced.priority === pr ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {pr}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={selectedPlaced.tier >= 5 || hud.yen < Math.round(selectedPlaced.spec.cost * (0.75 + selectedPlaced.tier * 0.55))}
              onClick={() => { stateRef.current.cmdUpgradeId = selectedPlaced.id; }}
              className="flex items-center justify-center gap-1 rounded-lg bg-amber-400 py-1.5 font-black text-slate-950 disabled:opacity-35 cursor-pointer"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              {selectedPlaced.tier >= 5 ? 'MAX EVOLVED' : `Upgrade (${Math.round(selectedPlaced.spec.cost * (0.75 + selectedPlaced.tier * 0.55))}¥)`}
            </button>
            <button
              type="button"
              onClick={() => { stateRef.current.cmdSellId = selectedPlaced.id; }}
              className="flex items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 py-1 text-rose-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Sell (+{Math.round(selectedPlaced.totalSpent * 0.7)}¥)
            </button>
          </div>
        )}
      </div>

      {/* Bottom Fighter Roster Shop */}
      <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-800 bg-slate-950 px-4 py-2.5">
        {allUnits.map((u) => {
          const active = selectedShopId === u.id;
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => setSelectedShopId(active ? null : u.id)}
              className={`flex shrink-0 flex-col items-start rounded-lg border px-3 py-1.5 text-left transition-colors cursor-pointer ${
                active ? 'border-sky-400 bg-sky-500/20' : 'border-slate-800 bg-slate-900 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: u.color }} />
                <span className="text-xs font-bold text-white whitespace-nowrap">{u.name}</span>
              </div>
              <div className="text-[10px] text-slate-400 whitespace-nowrap">
                {u.role} · <strong className="text-amber-300">{u.cost}¥</strong>
              </div>
            </button>
          );
        })}
      </div>

      {hud.outcome === 'lose' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-500/50 bg-slate-900 px-8 py-6 text-center">
            <h2 className="text-2xl font-black text-white">Base Breached!</h2>
            <p className="text-xs text-slate-300">Reached Wave {hud.wave} · {hud.kills} Defeated</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setSelectedPlaced(null); setRunId((r) => r + 1); }}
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
