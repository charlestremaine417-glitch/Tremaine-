import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Anchor,
  Backpack,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Dna,
  Flame,
  LogOut,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BLOX_FRUITS,
  BOAT_BY_ID,
  BOATS,
  BloxFruitDef,
  BloxFruitSkill,
  BloxFruitsSave,
  FRUIT_BY_ID,
  ISLAND_BY_ID,
  ISLANDS,
  IslandDef,
  IslandEnemyDef,
  RACE_BY_ID,
  RACE_ROLL_COST,
  RACES,
  RARITY_COLORS,
  loadBloxSave,
  rollFruitCostForLevel,
  rollRandomFruit,
  rollRandomRace,
  saveBloxSave,
  xpNeededForLevel,
} from '../game/bloxFruitsData';
import { soundEngine } from '../game/audio';
import {
  AvatarRig,
  BoatMeshObj,
  applyRaceTraits,
  buildAvatarRig,
  buildBloxFruitCube,
  buildBoatMesh,
  buildIslandMesh,
  buildTreasureChest,
  createContactShadowTexture,
} from './bloxFruitsModels';

interface BloxFruitsViewProps {
  onLeave: () => void;
}

interface EnemyEntity {
  id: string;
  island: IslandDef;
  def: IslandEnemyDef;
  rig: AvatarRig;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  yaw: number;
  alive: boolean;
  respawnTimer: number;
  attackCd: number;
  hitFlash: number;
  animTime: number;
}

interface NpcEntity {
  kind: 'quest' | 'fruit' | 'boat' | 'race';
  island: IslandDef;
  x: number;
  y: number;
  z: number;
  label: string;
}

interface ChestEntity {
  island: IslandDef;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  respawnTimer: number;
}

interface VfxObj {
  mesh: THREE.Object3D;
  kind: 'projectile' | 'beam' | 'nova' | 'meteor' | 'tornado' | 'dome';
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  hitIds: Set<string>;
  tickTimer: number;
  followPlayer?: boolean;
}

interface FloatingNum {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
}

type ModalKind = null | 'dealer' | 'inventory' | 'stats' | 'race' | 'boats' | 'guide' | 'quest';

// Pre-allocated scratch math helpers (zero GC inside frame loop)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function getFruitImagePath(): string {
  return '/assets/aistudio/IMG_0710_052ea21e.jpeg';
}

function getGroundHeightAt(x: number, z: number): { y: number; island: IslandDef | null; onDock: boolean } {
  for (const isl of ISLANDS) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= isl.radius * 0.93) {
      return { y: isl.y, island: isl, onDock: false };
    }
    // Check wooden dock strip extending from island
    const ddx = Math.cos(isl.dockAngle);
    const ddz = Math.sin(isl.dockAngle);
    const along = dx * ddx + dz * ddz;
    const perp = Math.abs(-dx * ddz + dz * ddx);
    const dockStart = isl.radius * 0.82;
    const dockEnd = isl.radius * 0.88 + (isl.theme === 'sky' ? 12 : 16);
    if (along >= dockStart && along <= dockEnd && perp <= 3.8) {
      return { y: isl.theme === 'sky' ? isl.y : 1.32, island: isl, onDock: true };
    }
  }
  return { y: 0, island: null, onDock: false };
}

function nearestIsland(x: number, z: number): IslandDef {
  let best = ISLANDS[0];
  let bestD = Infinity;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < bestD) {
      bestD = d;
      best = isl;
    }
  }
  return best;
}

// Small self-contained 3D Fruit preview canvas rendered cleanly inside the Gacha/Bag modal
function FruitIconBadge({ fruit, size = 56 }: { fruit: BloxFruitDef; size?: number }) {
  const rarity = RARITY_COLORS[fruit.rarity];
  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-xl border-2"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(145deg, ${fruit.color}, ${fruit.accent})`,
        borderColor: rarity.border,
        boxShadow: `0 0 18px ${fruit.glow}66`,
      }}
    >
      <div className="flex flex-col items-center justify-center gap-0.5">
        <div className="flex gap-1.5">
          <span className="block h-2 w-2 rounded-sm bg-slate-950 ring-1 ring-white/80" />
          <span className="block h-2 w-2 rounded-sm bg-slate-950 ring-1 ring-white/80" />
        </div>
        <div className="h-1 w-4 rounded-full bg-slate-950/85" />
      </div>
      <span
        className="absolute -top-1.5 h-2.5 w-1.5 rounded-t-full"
        style={{ backgroundColor: fruit.stemColor }}
      />
    </div>
  );
}

export function BloxFruitsView({ onLeave }: BloxFruitsViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const [save, setSave] = useState<BloxFruitsSave>(() => loadBloxSave());
  const saveRef = useRef<BloxFruitsSave>(save);
  saveRef.current = save;

  const [hp, setHp] = useState(140);
  const [maxHp, setMaxHp] = useState(140);
  const [energy, setEnergy] = useState(120);
  const [maxEnergy, setMaxEnergy] = useState(120);
  const [cooldowns, setCooldowns] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [islandLabel, setIslandLabel] = useState('Pirate Starter');
  const [promptText, setPromptText] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; color: string } | null>(null);
  const [inBoat, setInBoat] = useState(false);
  const [transformTimer, setTransformTimer] = useState(0);
  const [hudExpanded, setHudExpanded] = useState(true);
  const [muted, setMuted] = useState(soundEngine.muted);
  const [modal, setModal] = useState<ModalKind>(null);
  const [rolledFruit, setRolledFruit] = useState<BloxFruitDef | null>(null);
  const [rolling, setRolling] = useState(false);
  const [floatingNums, setFloatingNums] = useState<FloatingNum[]>([]);
  const [questNpcIsland, setQuestNpcIsland] = useState<IslandDef>(ISLANDS[0]);
  const [raceFlash, setRaceFlash] = useState<string | null>(null);

  const floatingIdRef = useRef(1);
  const modalRef = useRef<ModalKind>(null);
  modalRef.current = modal;

  // Imperative bridge into Three.js game loop (avoids React re-render tear-downs)
  const actionsRef = useRef<{
    triggerSkill: (idx: 0 | 1 | 2 | 3) => void;
    triggerM1: () => void;
    triggerDash: () => void;
    triggerInteract: () => void;
    spawnActiveBoat: (boatId?: string) => void;
    syncRaceVisual: (race: BloxFruitsSave['race']) => void;
    syncFruitPedestals: () => void;
    teleportToIsland: (islandId: string) => void;
    healFull: () => void;
  } | null>(null);

  const pushToast = useCallback((text: string, color = '#facc15') => {
    setToast({ text, color });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2800);
  }, []);

  const updateSave = useCallback((updater: (prev: BloxFruitsSave) => BloxFruitsSave) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      saveBloxSave(next);
      return next;
    });
  }, []);

  const spawnDamagePopup = useCallback((text: string, color: string, screenX: number, screenY: number) => {
    const id = floatingIdRef.current++;
    setFloatingNums((prev) => [...prev.slice(-10), { id, text, color, x: screenX, y: screenY }]);
    window.setTimeout(() => {
      setFloatingNums((prev) => prev.filter((item) => item.id !== id));
    }, 780);
  }, []);

  const grantXpAndBeli = useCallback((xpGain: number, beliGain: number, fromEnemyDef?: IslandEnemyDef, island?: IslandDef) => {
    let leveled = false;
    let newLvl = 1;
    let questDone = false;
    let bonusBeli = 0;
    let bonusXp = 0;

    updateSave((prev) => {
      let level = prev.level;
      let xp = prev.xp + xpGain;
      let beli = prev.beli + beliGain;
      let statPoints = prev.statPoints;
      let totalDefeated = prev.totalDefeated + (fromEnemyDef ? 1 : 0);

      let activeQuest = prev.activeQuest ? { ...prev.activeQuest } : null;
      if (fromEnemyDef && island && activeQuest && activeQuest.islandId === island.id) {
        if (fromEnemyDef.name === activeQuest.targetName || fromEnemyDef.isBoss) {
          activeQuest.progress += 1;
          if (activeQuest.progress >= activeQuest.goal) {
            questDone = true;
            bonusXp = activeQuest.rewardXp;
            bonusBeli = activeQuest.rewardBeli;
            xp += bonusXp;
            beli += bonusBeli;
            activeQuest = null;
          }
        }
      }

      while (xp >= xpNeededForLevel(level)) {
        xp -= xpNeededForLevel(level);
        level += 1;
        statPoints += 3;
        leveled = true;
      }
      newLvl = level;
      return { ...prev, level, xp, beli, statPoints, activeQuest, totalDefeated };
    });

    if (questDone) {
      soundEngine.playAwaken(true);
      pushToast(`Quest Complete! +${bonusXp} XP · +$${bonusBeli.toLocaleString()} Beli`, '#4ade80');
    }
    if (leveled) {
      soundEngine.playAwaken(false);
      pushToast(`LEVEL UP! Now Level ${newLvl} (+3 Stat Points)`, '#38bdf8');
      actionsRef.current?.healFull();
    }
  }, [pushToast, updateSave]);

  // ── Main Three.js World Effect (mounted ONCE, cleanly disposed on leave) ──
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#6db8e8');
    scene.fog = new THREE.FogExp2('#7ec2eb', 0.0028);

    // Studio environment map for metallic swords, crowns, gold trims & crystal fruits
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.5, 950);

    // Warm tropical sun + cool hemisphere sky/ocean contrast
    const hemi = new THREE.HemisphereLight('#b9e6ff', '#164e63', 1.15);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff4d6', 2.15);
    sun.position.set(110, 145, 95);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -95;
      sun.shadow.camera.right = 95;
      sun.shadow.camera.top = 95;
      sun.shadow.camera.bottom = -95;
      sun.shadow.camera.near = 20;
      sun.shadow.camera.far = 380;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.03;
    }
    scene.add(sun);
    scene.add(sun.target);

    const rim = new THREE.DirectionalLight('#7dd3fc', 0.55);
    rim.position.set(-120, 48, -110);
    scene.add(rim);

    // ── Animated Shimmering Tropical Ocean (PBR MeshStandardMaterial + onBeforeCompile) ──
    const oceanGeo = new THREE.PlaneGeometry(1300, 1300, 96, 96);
    oceanGeo.rotateX(-Math.PI / 2);
    const waveUniform = { value: 0 };
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#0e87b8',
      roughness: 0.18,
      metalness: 0.35,
      emissive: '#075985',
      emissiveIntensity: 0.18,
    });
    oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waveUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying float vWave;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float w1 = sin(position.x * 0.08 + uTime * 1.6) * 0.34;
           float w2 = cos(position.z * 0.07 + uTime * 1.25) * 0.28;
           float w3 = sin((position.x + position.z) * 0.14 - uTime * 2.1) * 0.14;
           transformed.y += w1 + w2 + w3;
           vWave = w1 + w2 + w3;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vWave;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float crest = smoothstep(0.28, 0.72, vWave);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.93, 1.0), crest * 0.38);`
        );
    };
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.receiveShadow = true;
    scene.add(ocean);

    // Distant stylized sky sun disc & cumulus clouds
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(24, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#fef9c3', fog: false })
    );
    sunDisc.position.set(280, 210, -290);
    scene.add(sunDisc);

    const cloudMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.95, metalness: 0 });
    const cloudInstGeo = new THREE.SphereGeometry(1, 8, 6);
    const clouds: THREE.Group[] = [];
    for (let i = 0; i < 20; i++) {
      const c = new THREE.Group();
      const angle = (i / 20) * Math.PI * 2;
      const dist = 160 + (i % 4) * 65;
      c.position.set(Math.cos(angle) * dist, 58 + (i % 5) * 8, Math.sin(angle) * dist);
      for (let p = 0; p < 3; p++) {
        const m = new THREE.Mesh(cloudInstGeo, cloudMat);
        m.scale.set(12 + p * 3, 4.5, 9 + (p % 2) * 3);
        m.position.set((p - 1) * 9, (p === 1 ? 2 : 0), 0);
        c.add(m);
      }
      clouds.push(c);
      scene.add(c);
    }

    const shadowTex = createContactShadowTexture();

    // ── Build All 10 Islands, NPCs, Chests, Enemies & Rotating Fruit Pedestals ──
    const dockTips = new Map<string, THREE.Vector3>();
    const npcs: NpcEntity[] = [];
    const chests: ChestEntity[] = [];
    const enemies: EnemyEntity[] = [];
    const fruitPedestals: THREE.Group[] = [];
    const vfxList: VfxObj[] = [];

    for (const isl of ISLANDS) {
      const built = buildIslandMesh(isl, maxAniso);
      scene.add(built.group);
      dockTips.set(isl.id, built.dockTipWorld);

      // Quest Giver NPC
      const qPos = built.npcSpots.quest;
      const qRig = buildAvatarRig({
        torsoColor: '#f59e0b', accentColor: '#1e293b', hairColor: '#451a03',
        shadowTex, label: { title: 'Quest Giver', sub: `${isl.enemy.name} (${isl.levelRange})`, color: '#facc15' },
      });
      qRig.root.position.copy(qPos);
      scene.add(qRig.root);
      npcs.push({ kind: 'quest', island: isl, x: qPos.x, y: qPos.y, z: qPos.z, label: 'Talk to Quest Giver [E]' });

      // Blox Fruit Gacha Dealer + Floating 3D Cube Fruit Showcase!
      if (built.npcSpots.fruitDealer) {
        const fPos = built.npcSpots.fruitDealer;
        const fRig = buildAvatarRig({
          torsoColor: '#7e22ce', accentColor: '#facc15', hairColor: '#09090b',
          shadowTex, label: { title: 'Fruit Dealer', sub: 'Roll Random Fruit [E]', color: '#c084fc' },
        });
        fRig.root.position.copy(fPos);
        scene.add(fRig.root);
        npcs.push({ kind: 'fruit', island: isl, x: fPos.x, y: fPos.y, z: fPos.z, label: 'Roll Blox Fruit [E]' });

        // Golden pedestal showcasing rotating 3D fruit cube
        const ped = new THREE.Group();
        ped.position.set(fPos.x + 2.8, fPos.y, fPos.z);
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 1.15, 1.1, 10),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.5 })
        );
        col.position.y = 0.55;
        ped.add(col);
        const showcaseFruit = FRUIT_BY_ID[saveRef.current.equippedFruit ?? 'kitsune'] ?? BLOX_FRUITS[2];
        const fMesh = buildBloxFruitCube(showcaseFruit, maxAniso, 0.95);
        fMesh.position.y = 1.45;
        fMesh.name = 'pedestalFruit';
        ped.add(fMesh);
        scene.add(ped);
        fruitPedestals.push(ped);
      }

      // Boat Dealer NPC
      if (built.npcSpots.boatDealer) {
        const bPos = built.npcSpots.boatDealer;
        const bRig = buildAvatarRig({
          torsoColor: '#0284c7', accentColor: '#fef08a', hairColor: '#451a03',
          shadowTex, label: { title: 'Boat Dealer', sub: 'Spawn / Buy Ship [E]', color: '#38bdf8' },
        });
        bRig.root.position.copy(bPos);
        scene.add(bRig.root);
        npcs.push({ kind: 'boat', island: isl, x: bPos.x, y: bPos.y, z: bPos.z, label: 'Open Boat Dealer [E]' });
      }

      // Race Alchemist NPC
      if (built.npcSpots.raceDealer) {
        const rPos = built.npcSpots.raceDealer;
        const rRig = buildAvatarRig({
          torsoColor: '#be123c', accentColor: '#38bdf8', hairColor: '#e2e8f0',
          race: 'angel',
          shadowTex, label: { title: 'Race Alchemist', sub: 'Roll New Race [E]', color: '#fda4af' },
        });
        rRig.root.position.copy(rPos);
        scene.add(rRig.root);
        npcs.push({ kind: 'race', island: isl, x: rPos.x, y: rPos.y, z: rPos.z, label: 'Roll Race [E]' });
      }

      // Treasure Chest
      const cPos = built.npcSpots.chest;
      const cMesh = buildTreasureChest();
      cMesh.position.copy(cPos);
      scene.add(cMesh);
      chests.push({ island: isl, mesh: cMesh, x: cPos.x, y: cPos.y, z: cPos.z, opened: false, respawnTimer: 0 });

      // Regular Island Enemies
      for (let i = 0; i < isl.enemy.count; i++) {
        const a = (i / isl.enemy.count) * Math.PI * 2 + 0.8;
        const dist = isl.radius * 0.48;
        const ex = isl.x + Math.cos(a) * dist;
        const ez = isl.z + Math.sin(a) * dist;
        const rig = buildAvatarRig({
          torsoColor: isl.enemy.bodyColor,
          accentColor: isl.enemy.accentColor,
          scale: isl.enemy.scale,
          withSword: true,
          showHpBar: true,
          shadowTex,
        });
        rig.root.position.set(ex, isl.y, ez);
        scene.add(rig.root);
        enemies.push({
          id: `${isl.id}-e-${i}`,
          island: isl,
          def: isl.enemy,
          rig,
          x: ex, y: isl.y, z: ez,
          homeX: ex, homeZ: ez,
          hp: isl.enemy.hp,
          maxHp: isl.enemy.hp,
          yaw: Math.random() * Math.PI * 2,
          alive: true,
          respawnTimer: 0,
          attackCd: 1 + Math.random(),
          hitFlash: 0,
          animTime: Math.random() * 10,
        });
      }

      // Island Boss
      if (isl.boss) {
        const bx = isl.x;
        const bz = isl.z - isl.radius * 0.25;
        const rig = buildAvatarRig({
          torsoColor: isl.boss.bodyColor,
          accentColor: isl.boss.accentColor,
          scale: isl.boss.scale,
          withSword: true,
          showHpBar: true,
          isBoss: true,
          label: { title: isl.boss.name, sub: `BOSS · Lv.${isl.boss.level}`, color: '#fb7185' },
          shadowTex,
        });
        rig.root.position.set(bx, isl.y, bz);
        scene.add(rig.root);
        enemies.push({
          id: `${isl.id}-boss`,
          island: isl,
          def: isl.boss,
          rig,
          x: bx, y: isl.y, z: bz,
          homeX: bx, homeZ: bz,
          hp: isl.boss.hp,
          maxHp: isl.boss.hp,
          yaw: 0,
          alive: true,
          respawnTimer: 0,
          attackCd: 1.5,
          hitFlash: 0,
          animTime: 0,
        });
      }
    }

    // ── Player Avatar ──
    const startIsland = ISLAND_BY_ID[saveRef.current.spawnIsland] ?? ISLANDS[0];
    const playerRig = buildAvatarRig({
      torsoColor: '#1e293b',
      accentColor: '#38bdf8',
      hairColor: '#0f172a',
      withSword: true,
      race: saveRef.current.race,
      shadowTex,
    });
    const player = {
      x: startIsland.x + 2,
      y: startIsland.y,
      z: startIsland.z + 10,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      grounded: true,
      airJumps: 0,
      hp: 140 + (saveRef.current.stats.defense - 1) * 18,
      maxHp: 140 + (saveRef.current.stats.defense - 1) * 18,
      energy: 120 + (saveRef.current.stats.melee - 1) * 12,
      maxEnergy: 120 + (saveRef.current.stats.melee - 1) * 12,
      dashTimer: 0,
      dashCd: 0,
      m1Cd: 0,
      swingTimer: 0,
      transformTimer: 0,
      transformColor: '#facc15',
      animTime: 0,
      inBoat: false,
      cds: [0, 0, 0, 0] as [number, number, number, number],
    };
    playerRig.root.position.set(player.x, player.y, player.z);
    scene.add(playerRig.root);

    // ── Active Drivable Boat Instance ──
    let currentBoatId = saveRef.current.activeBoat || 'dinghy';
    let boatObj: BoatMeshObj = buildBoatMesh(BOAT_BY_ID[currentBoatId] ?? BOATS[0], maxAniso);
    const boat = {
      x: dockTips.get(startIsland.id)?.x ?? 0,
      y: 0,
      z: dockTips.get(startIsland.id)?.z ?? 42,
      yaw: startIsland.dockAngle + Math.PI / 2,
      speed: 0,
    };
    boatObj.group.position.set(boat.x, boat.y, boat.z);
    boatObj.group.rotation.y = boat.yaw;
    scene.add(boatObj.group);

    // Camera orbit angles
    let camYaw = Math.PI;
    let camPitch = 0.34;
    let camDist = 17;
    let dragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let shakeAmt = 0;

    // Keyboard state
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keys.add(e.code);
      if (e.code === 'KeyE') actionsRef.current?.triggerInteract();
      if (e.code === 'KeyZ') actionsRef.current?.triggerSkill(0);
      if (e.code === 'KeyX') actionsRef.current?.triggerSkill(1);
      if (e.code === 'KeyC') actionsRef.current?.triggerSkill(2);
      if (e.code === 'KeyV') actionsRef.current?.triggerSkill(3);
      if (e.code === 'KeyQ') actionsRef.current?.triggerDash();
      if (e.code === 'KeyF') actionsRef.current?.triggerM1();
      if (e.code === 'Space' && player.grounded) {
        player.vy = 18 * RACE_BY_ID[saveRef.current.race].jumpMult;
        player.grounded = false;
        player.airJumps = 1;
        soundEngine.playDash();
      } else if (e.code === 'Space' && !player.grounded && !player.inBoat) {
        const race = RACE_BY_ID[saveRef.current.race];
        if (player.airJumps < race.maxAirJumps + 1) {
          player.vy = 16.5 * race.jumpMult;
          player.airJumps += 1;
          soundEngine.playDash();
        }
      }
      if (e.code === 'Escape' && modalRef.current) {
        setModal(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey)) {
        dragging = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      } else if (e.button === 0 && !modalRef.current) {
        actionsRef.current?.triggerM1();
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging) return;
      camYaw -= (e.clientX - lastMouseX) * 0.0065;
      camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastMouseY) * 0.005, 0.12, 1.05);
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };
    const onMouseUp = () => { dragging = false; };
    const onWheel = (e: WheelEvent) => {
      camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.015, 9, 34);
    };
    const onCtx = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
    renderer.domElement.addEventListener('contextmenu', onCtx);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // ── Damage Helper ──
    const projectToScreen = (wx: number, wy: number, wz: number): [number, number] => {
      _proj.set(wx, wy, wz).project(camera);
      return [(_proj.x * 0.5 + 0.5) * container.clientWidth, (-_proj.y * 0.5 + 0.5) * container.clientHeight];
    };

    const damageEnemy = (enemy: EnemyEntity, dmg: number, color: string) => {
      if (!enemy.alive) return;
      const race = RACE_BY_ID[saveRef.current.race];
      const finalDmg = Math.max(1, Math.round(dmg * race.damageMult * (player.transformTimer > 0 ? 1.4 : 1)));
      enemy.hp -= finalDmg;
      enemy.hitFlash = 0.16;
      const [sx, sy] = projectToScreen(enemy.x, enemy.y + 4.2, enemy.z);
      spawnDamagePopup(`${finalDmg}`, color, sx, sy);

      if (race.lifesteal > 0) {
        player.hp = Math.min(player.maxHp, player.hp + Math.round(finalDmg * race.lifesteal));
      }

      if (enemy.hp <= 0) {
        enemy.hp = 0;
        enemy.alive = false;
        enemy.respawnTimer = enemy.def.isBoss ? 22 : 9;
        enemy.rig.root.visible = false;
        soundEngine.playHit(true);
        shakeAmt = Math.max(shakeAmt, enemy.def.isBoss ? 0.55 : 0.25);
        pushToast(`+${enemy.def.xp} XP · +$${enemy.def.beli.toLocaleString()} (${enemy.def.name})`, '#4ade80');
        grantXpAndBeli(enemy.def.xp, enemy.def.beli, enemy.def, enemy.island);
      }
    };

    // ── Spawn 3D Fruit Skill VFX ──
    const spawnSkillVfx = (skill: BloxFruitSkill, baseDmg: number) => {
      const fxColor = new THREE.Color(skill.color);
      const accentColor = new THREE.Color(skill.accent);
      const dirX = Math.sin(player.yaw);
      const dirZ = Math.cos(player.yaw);

      if (skill.kind === 'projectile') {
        const mesh = new THREE.Mesh(
          new THREE.IcosahedronGeometry(skill.radius * 0.38, 1),
          new THREE.MeshStandardMaterial({ color: fxColor, emissive: fxColor, emissiveIntensity: 1.2, roughness: 0.2 })
        );
        mesh.position.set(player.x + dirX * 2, player.y + 2.2, player.z + dirZ * 2);
        scene.add(mesh);
        vfxList.push({
          mesh, kind: 'projectile',
          vx: dirX * 52, vy: 0, vz: dirZ * 52,
          radius: skill.radius, damage: baseDmg,
          life: 1.15, maxLife: 1.15, hitIds: new Set(), tickTimer: 0,
        });
      } else if (skill.kind === 'beam') {
        const len = skill.range;
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(skill.radius * 0.26, skill.radius * 0.38, len, 12),
          new THREE.MeshBasicMaterial({ color: fxColor, transparent: true, opacity: 0.88 })
        );
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(player.x + dirX * (len * 0.5), player.y + 2.2, player.z + dirZ * (len * 0.5));
        const holder = new THREE.Group();
        holder.position.set(player.x, player.y + 2.2, player.z);
        holder.rotation.y = player.yaw;
        mesh.position.set(0, 0, len * 0.5);
        holder.add(mesh);
        scene.add(holder);
        vfxList.push({
          mesh: holder, kind: 'beam', vx: 0, vy: 0, vz: 0,
          radius: skill.radius + 2.5, damage: baseDmg,
          life: 0.5, maxLife: 0.5, hitIds: new Set(), tickTimer: 0,
        });
        // Immediate line hit check
        for (const en of enemies) {
          if (!en.alive) continue;
          const dx = en.x - player.x;
          const dz = en.z - player.z;
          const along = dx * dirX + dz * dirZ;
          const perp = Math.abs(-dx * dirZ + dz * dirX);
          if (along >= -2 && along <= len && perp <= skill.radius + 2.8) {
            damageEnemy(en, baseDmg, skill.accent);
          }
        }
        shakeAmt = Math.max(shakeAmt, 0.35);
      } else if (skill.kind === 'nova' || skill.kind === 'freeze-dome') {
        const geo = skill.kind === 'freeze-dome'
          ? new THREE.SphereGeometry(skill.radius * 0.65, 20, 14)
          : new THREE.TorusGeometry(skill.radius * 0.55, 0.85, 10, 32);
        const mesh = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({
            color: fxColor,
            transparent: true,
            opacity: skill.kind === 'freeze-dome' ? 0.42 : 0.82,
            wireframe: skill.kind === 'freeze-dome',
            depthWrite: false,
          })
        );
        if (skill.kind === 'nova') mesh.rotation.x = Math.PI / 2;
        mesh.position.set(player.x, player.y + 1.8, player.z);
        scene.add(mesh);
        vfxList.push({
          mesh, kind: skill.kind === 'freeze-dome' ? 'dome' : 'nova',
          vx: 0, vy: 0, vz: 0, radius: skill.radius + 3, damage: baseDmg,
          life: skill.kind === 'freeze-dome' ? 1.4 : 0.6,
          maxLife: skill.kind === 'freeze-dome' ? 1.4 : 0.6,
          hitIds: new Set(), tickTimer: 0,
        });
        for (const en of enemies) {
          if (!en.alive) continue;
          if (Math.hypot(en.x - player.x, en.z - player.z) <= skill.radius + 3.2) {
            damageEnemy(en, baseDmg, skill.accent);
          }
        }
        shakeAmt = Math.max(shakeAmt, 0.42);
      } else if (skill.kind === 'meteor-rain' || skill.kind === 'sky-drop') {
        const count = skill.kind === 'meteor-rain' ? 5 : 1;
        for (let i = 0; i < count; i++) {
          const ox = i === 0 ? dirX * 12 : dirX * 14 + (Math.random() - 0.5) * 16;
          const oz = i === 0 ? dirZ * 12 : dirZ * 14 + (Math.random() - 0.5) * 16;
          const size = count === 1 ? skill.radius * 0.48 : 2.1;
          const mesh = new THREE.Mesh(
            new THREE.DodecahedronGeometry(size, 0),
            new THREE.MeshStandardMaterial({ color: accentColor, emissive: fxColor, emissiveIntensity: 1.4 })
          );
          mesh.position.set(player.x + ox, player.y + 24 + i * 5, player.z + oz);
          scene.add(mesh);
          vfxList.push({
            mesh, kind: 'meteor', vx: 0, vy: -44, vz: 0,
            radius: skill.radius * (count === 1 ? 1.15 : 0.72),
            damage: Math.round(baseDmg / (count === 1 ? 1 : 2.2)),
            life: 1.2, maxLife: 1.2, hitIds: new Set(), tickTimer: 0,
          });
        }
        shakeAmt = Math.max(shakeAmt, 0.45);
      } else if (skill.kind === 'tornado') {
        const mesh = new THREE.Mesh(
          new THREE.ConeGeometry(skill.radius * 0.55, 11, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: fxColor, transparent: true, opacity: 0.72, side: THREE.DoubleSide, wireframe: true })
        );
        mesh.rotation.x = Math.PI;
        mesh.position.set(player.x + dirX * 6, player.y + 5.5, player.z + dirZ * 6);
        scene.add(mesh);
        vfxList.push({
          mesh, kind: 'tornado',
          vx: dirX * 22, vy: 0, vz: dirZ * 22,
          radius: skill.radius + 1.5, damage: Math.round(baseDmg * 0.45),
          life: 1.65, maxLife: 1.65, hitIds: new Set(), tickTimer: 0,
        });
      } else if (skill.kind === 'dash-strike' || skill.kind === 'teleport-strike') {
        // Snap forward (or blink directly to nearest enemy in range!)
        let tx = player.x + dirX * skill.range * 0.65;
        let tz = player.z + dirZ * skill.range * 0.65;
        if (skill.kind === 'teleport-strike') {
          let closest: EnemyEntity | null = null;
          let cd = skill.range;
          for (const en of enemies) {
            if (!en.alive) continue;
            const d = Math.hypot(en.x - player.x, en.z - player.z);
            if (d < cd) { cd = d; closest = en; }
          }
          if (closest) {
            tx = closest.x - dirX * 2.5;
            tz = closest.z - dirZ * 2.5;
          }
        }
        const g = getGroundHeightAt(tx, tz);
        player.x = tx;
        player.z = tz;
        player.y = Math.max(player.y, g.y);
        player.swingTimer = 0.25;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(skill.radius * 0.7, 0.55, 8, 24),
          new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(player.x, player.y + 1.6, player.z);
        scene.add(ring);
        vfxList.push({ mesh: ring, kind: 'nova', vx: 0, vy: 0, vz: 0, radius: skill.radius, damage: 0, life: 0.4, maxLife: 0.4, hitIds: new Set(), tickTimer: 0 });
        for (const en of enemies) {
          if (!en.alive) continue;
          if (Math.hypot(en.x - player.x, en.z - player.z) <= skill.radius + 3.5) {
            damageEnemy(en, baseDmg, skill.accent);
          }
        }
      } else if (skill.kind === 'transform') {
        player.transformTimer = 14;
        player.transformColor = skill.color;
        soundEngine.playAwaken(true);
        pushToast(`${skill.name.toUpperCase()} AWAKENED! (+40% Power)`, skill.color);
        const aura = new THREE.Mesh(
          new THREE.RingGeometry(2, 11, 32),
          new THREE.MeshBasicMaterial({ color: fxColor, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
        );
        aura.rotation.x = -Math.PI / 2;
        aura.position.set(player.x, player.y + 0.3, player.z);
        scene.add(aura);
        vfxList.push({ mesh: aura, kind: 'nova', vx: 0, vy: 0, vz: 0, radius: skill.radius, damage: 0, life: 0.7, maxLife: 0.7, hitIds: new Set(), tickTimer: 0 });
        for (const en of enemies) {
          if (!en.alive) continue;
          if (Math.hypot(en.x - player.x, en.z - player.z) <= skill.radius + 2.5) {
            damageEnemy(en, baseDmg, skill.accent);
          }
        }
      }
    };

    // ── Expose Imperative Actions to UI Buttons ──
    actionsRef.current = {
      triggerSkill: (idx) => {
        const fruit = saveRef.current.equippedFruit ? FRUIT_BY_ID[saveRef.current.equippedFruit] : null;
        if (!fruit) {
          pushToast('Eat a Blox Fruit from the Dealer or Bag first!', '#fb7185');
          return;
        }
        const skill = fruit.skills[idx];
        if (player.cds[idx] > 0) return;
        if (player.energy < skill.energy) {
          pushToast('Not enough Energy!', '#38bdf8');
          return;
        }
        player.energy -= skill.energy;
        player.cds[idx] = skill.cooldown;
        player.swingTimer = 0.25;
        const dmg = Math.round(skill.damage * (1 + (saveRef.current.stats.fruit - 1) * 0.14));
        soundEngine.playBlackFlash();
        spawnSkillVfx(skill, dmg);
      },
      triggerM1: () => {
        if (player.m1Cd > 0 || player.inBoat) return;
        player.m1Cd = 0.3;
        player.swingTimer = 0.22;
        soundEngine.playSlash();
        const dirX = Math.sin(player.yaw);
        const dirZ = Math.cos(player.yaw);
        const dmg = Math.round((16 + saveRef.current.level * 1.4) * (1 + (saveRef.current.stats.sword - 1) * 0.12 + (saveRef.current.stats.melee - 1) * 0.08));
        for (const en of enemies) {
          if (!en.alive) continue;
          const dx = en.x - player.x;
          const dz = en.z - player.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= 7.8 && (dx * dirX + dz * dirZ) / Math.max(0.01, dist) > -0.25) {
            damageEnemy(en, dmg, '#facc15');
            soundEngine.playHit(false);
          }
        }
      },
      triggerDash: () => {
        if (player.dashCd > 0 || player.inBoat) return;
        player.dashCd = 1.4;
        player.dashTimer = 0.2;
        soundEngine.playDash();
      },
      triggerInteract: () => {
        // 1. Exit / Board Boat
        if (player.inBoat) {
          player.inBoat = false;
          setInBoat(false);
          const near = nearestIsland(boat.x, boat.z);
          player.x = boat.x + Math.sin(boat.yaw + Math.PI / 2) * 3.2;
          player.z = boat.z + Math.cos(boat.yaw + Math.PI / 2) * 3.2;
          player.y = getGroundHeightAt(player.x, player.z).y + 1.5;
          pushToast(`Disembarked near ${near.name}`, '#38bdf8');
          return;
        }
        if (Math.hypot(player.x - boat.x, player.z - boat.z) <= 10.5) {
          player.inBoat = true;
          setInBoat(true);
          soundEngine.playDash();
          pushToast(`Sailing ${(BOAT_BY_ID[currentBoatId] ?? BOATS[0]).name} — Use WASD to steer!`, '#38bdf8');
          return;
        }
        // 2. Open nearby Treasure Chest
        for (const ch of chests) {
          if (!ch.opened && Math.hypot(player.x - ch.x, player.z - ch.z) <= 6.5) {
            ch.opened = true;
            ch.respawnTimer = 45;
            ch.mesh.visible = false;
            const reward = Math.round(350 + ch.island.recommendedLevel * 22);
            updateSave((p) => ({ ...p, beli: p.beli + reward, chestsOpened: p.chestsOpened + 1 }));
            soundEngine.playAwaken(true);
            pushToast(`Treasure Chest! +$${reward.toLocaleString()} Beli`, '#facc15');
            return;
          }
        }
        // 3. Talk to nearby NPC
        for (const npc of npcs) {
          if (Math.hypot(player.x - npc.x, player.z - npc.z) <= 8.5) {
            if (npc.kind === 'fruit') setModal('dealer');
            else if (npc.kind === 'boat') setModal('boats');
            else if (npc.kind === 'race') setModal('race');
            else if (npc.kind === 'quest') {
              setQuestNpcIsland(npc.island);
              setModal('quest');
            }
            return;
          }
        }
      },
      spawnActiveBoat: (boatId) => {
        const nextId = boatId ?? saveRef.current.activeBoat;
        const def = BOAT_BY_ID[nextId] ?? BOATS[0];
        if (nextId !== currentBoatId) {
          scene.remove(boatObj.group);
          currentBoatId = nextId;
          boatObj = buildBoatMesh(def, maxAniso);
          scene.add(boatObj.group);
        }
        const near = nearestIsland(player.x, player.z);
        const tip = dockTips.get(near.id) ?? new THREE.Vector3(player.x, 0, player.z + 18);
        boat.x = tip.x;
        boat.z = tip.z;
        boat.y = 0;
        boat.speed = 0;
        boat.yaw = near.dockAngle + Math.PI / 2;
        boatObj.group.position.set(boat.x, boat.y, boat.z);
        boatObj.group.rotation.y = boat.yaw;
        player.inBoat = true;
        setInBoat(true);
        pushToast(`Launched ${def.name} at ${near.name} Dock!`, '#38bdf8');
      },
      syncRaceVisual: (race) => {
        applyRaceTraits(playerRig.raceGroup, race);
      },
      syncFruitPedestals: () => {
        const eq = FRUIT_BY_ID[saveRef.current.equippedFruit ?? 'kitsune'] ?? BLOX_FRUITS[2];
        for (const ped of fruitPedestals) {
          const old = ped.getObjectByName('pedestalFruit');
          if (old) ped.remove(old);
          const fresh = buildBloxFruitCube(eq, maxAniso, 0.95);
          fresh.position.y = 1.45;
          fresh.name = 'pedestalFruit';
          ped.add(fresh);
        }
      },
      teleportToIsland: (islandId) => {
        const isl = ISLAND_BY_ID[islandId];
        if (!isl) return;
        player.inBoat = false;
        setInBoat(false);
        player.x = isl.x;
        player.z = isl.z + isl.radius * 0.35;
        player.y = isl.y;
        player.vy = 0;
        updateSave((p) => ({ ...p, spawnIsland: islandId }));
        pushToast(`Arrived at ${isl.name}!`, isl.accentColor);
      },
      healFull: () => {
        player.maxHp = 140 + (saveRef.current.stats.defense - 1) * 18 + (saveRef.current.level - 1) * 8;
        player.maxEnergy = 120 + (saveRef.current.stats.melee - 1) * 12 + (saveRef.current.level - 1) * 5;
        player.hp = player.maxHp;
        player.energy = player.maxEnergy;
      },
    };

    // ── Minimap Drawing Helper ──
    const drawMinimap = () => {
      const mc = minimapRef.current;
      if (!mc) return;
      const ctx = mc.getContext('2d');
      if (!ctx) return;
      const w = mc.width;
      const h = mc.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#073b5c';
      ctx.fillRect(0, 0, w, h);

      // Compass rings
      ctx.strokeStyle = 'rgba(186,230,253,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.25, 0, Math.PI * 2);
      ctx.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2);
      ctx.stroke();

      const scale = w / 510;
      const cx = w / 2;
      const cy = h / 2;

      for (const isl of ISLANDS) {
        const ix = cx + isl.x * scale;
        const iz = cy + isl.z * scale;
        ctx.fillStyle = isl.groundColor;
        ctx.beginPath();
        ctx.arc(ix, iz, Math.max(4.5, isl.radius * scale * 0.85), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isl.accentColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Boat dot
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx + boat.x * scale - 2.5, cy + boat.z * scale - 2.5, 5, 5);

      // Player triangle marker
      const px = cx + player.x * scale;
      const pz = cy + player.z * scale;
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(-player.yaw + Math.PI);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // ── Continuous Game Loop (with software-WebGL afterDraw pacing!) ──
    let frameId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let totalTime = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      totalTime += dt;
      waveUniform.value = totalTime;

      const curSave = saveRef.current;
      const race = RACE_BY_ID[curSave.race];
      player.maxHp = 140 + (curSave.stats.defense - 1) * 18 + (curSave.level - 1) * 8;
      player.maxEnergy = 120 + (curSave.stats.melee - 1) * 12 + (curSave.level - 1) * 5;
      player.energy = Math.min(player.maxEnergy, player.energy + dt * 11 * race.energyRegenMult);
      player.hp = Math.min(player.maxHp, player.hp + dt * 1.4);

      if (player.dashCd > 0) player.dashCd = Math.max(0, player.dashCd - dt);
      if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);
      if (player.m1Cd > 0) player.m1Cd = Math.max(0, player.m1Cd - dt);
      if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
      if (player.transformTimer > 0) player.transformTimer = Math.max(0, player.transformTimer - dt);
      for (let i = 0; i < 4; i++) {
        if (player.cds[i] > 0) player.cds[i] = Math.max(0, player.cds[i] - dt);
      }

      // Keyboard camera turn with Left/Right arrows
      if (keys.has('ArrowLeft')) camYaw += 2.0 * dt;
      if (keys.has('ArrowRight')) camYaw -= 2.0 * dt;

      // ── Movement (Boat vs On-Foot) ──
      const inForward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
      const inTurn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
      const allowMove = !modalRef.current;

      if (player.inBoat) {
        const boatDef = BOAT_BY_ID[currentBoatId] ?? BOATS[0];
        if (allowMove) {
          if (inTurn !== 0) boat.yaw += inTurn * boatDef.turnSpeed * dt;
          const targetSpeed = inForward * boatDef.speed;
          boat.speed = THREE.MathUtils.damp(boat.speed, targetSpeed, 3.2, dt);
        } else {
          boat.speed = THREE.MathUtils.damp(boat.speed, 0, 4, dt);
        }
        const nextBx = boat.x + Math.sin(boat.yaw) * boat.speed * dt;
        const nextBz = boat.z + Math.cos(boat.yaw) * boat.speed * dt;
        // Keep boats off solid island centers
        let blocked = false;
        for (const isl of ISLANDS) {
          if (isl.theme === 'sky') continue;
          if (Math.hypot(nextBx - isl.x, nextBz - isl.z) < isl.radius * 1.08) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          boat.x = THREE.MathUtils.clamp(nextBx, -280, 280);
          boat.z = THREE.MathUtils.clamp(nextBz, -280, 280);
        }
        boat.y = Math.sin(totalTime * 2.2) * 0.25;
        boatObj.group.position.set(boat.x, boat.y, boat.z);
        boatObj.group.rotation.y = boat.yaw;
        boatObj.group.rotation.z = Math.sin(totalTime * 1.7) * 0.04;
        boatObj.wake.visible = Math.abs(boat.speed) > 1.5;

        player.x = boat.x;
        player.z = boat.z;
        player.y = boat.y + 1.1;
        player.yaw = boat.yaw;
      } else {
        // Compute camera-relative ground movement
        _fwd.set(Math.sin(camYaw), 0, Math.cos(camYaw));
        _right.crossVectors(_fwd, _up).normalize();
        let mx = 0;
        let mz = 0;
        if (allowMove) {
          mx += _fwd.x * (keys.has('KeyW') ? 1 : 0) - _fwd.x * (keys.has('KeyS') ? 1 : 0);
          mz += _fwd.z * (keys.has('KeyW') ? 1 : 0) - _fwd.z * (keys.has('KeyS') ? 1 : 0);
          mx += _right.x * (keys.has('KeyD') ? 1 : 0) - _right.x * (keys.has('KeyA') ? 1 : 0);
          mz += _right.z * (keys.has('KeyD') ? 1 : 0) - _right.z * (keys.has('KeyA') ? 1 : 0);
        }
        const mLen = Math.hypot(mx, mz);
        const speedMult = race.speedMult * (player.dashTimer > 0 ? 3.2 : 1.0) * (player.transformTimer > 0 ? 1.25 : 1.0);
        const moveSpeed = 16.5 * speedMult;
        if (mLen > 0.01) {
          mx /= mLen;
          mz /= mLen;
          player.x = THREE.MathUtils.clamp(player.x + mx * moveSpeed * dt, -275, 275);
          player.z = THREE.MathUtils.clamp(player.z + mz * moveSpeed * dt, -275, 275);
          player.yaw = Math.atan2(mx, mz);
          player.animTime += dt * (player.dashTimer > 0 ? 18 : 10);
        } else if (player.dashTimer > 0) {
          player.x += Math.sin(player.yaw) * moveSpeed * dt;
          player.z += Math.cos(player.yaw) * moveSpeed * dt;
        }

        // Check Skylands wind-elevator geyser lift
        const sky = ISLAND_BY_ID.skylands;
        if (sky) {
          const sx = sky.x + Math.cos(sky.dockAngle) * (sky.radius * 0.9);
          const sz = sky.z + Math.sin(sky.dockAngle) * (sky.radius * 0.9);
          if (Math.hypot(player.x - sx, player.z - sz) < 5.5 && player.y < sky.y) {
            player.vy = 20;
            player.grounded = false;
          }
        }

        // Vertical physics & sea surface buoyancy
        const ground = getGroundHeightAt(player.x, player.z);
        const floorY = ground.island ? ground.y : -0.35;
        player.vy -= 38 * dt;
        player.y += player.vy * dt;
        if (player.y <= floorY) {
          player.y = floorY;
          player.vy = 0;
          player.grounded = true;
          player.airJumps = 0;
          // Non-shark players take minor water chip if far out without boat
          if (!ground.island && !race.swimImmune) {
            const equipped = curSave.equippedFruit ? FRUIT_BY_ID[curSave.equippedFruit] : null;
            if (equipped && equipped.id !== 'ice') {
              player.hp = Math.max(12, player.hp - dt * 5.5);
            }
          }
        }
      }

      // ── Animate Player Avatar ──
      const scaleTarget = player.transformTimer > 0 ? 1.85 : 1.0;
      const curScale = THREE.MathUtils.damp(playerRig.root.scale.x, scaleTarget, 6, dt);
      playerRig.root.scale.setScalar(curScale);
      playerRig.root.position.set(player.x, player.y, player.z);
      playerRig.root.rotation.y = player.yaw;

      const moving = (keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD')) && !player.inBoat;
      playerRig.leftLeg.rotation.x = moving ? Math.sin(player.animTime) * 0.72 : 0;
      playerRig.rightLeg.rotation.x = moving ? -Math.sin(player.animTime) * 0.72 : 0;
      playerRig.leftArm.rotation.x = moving ? -Math.sin(player.animTime) * 0.65 : 0;
      playerRig.rightArm.rotation.x = player.swingTimer > 0
        ? -Math.PI * 0.75 + (1 - player.swingTimer / 0.25) * Math.PI * 0.9
        : moving
        ? Math.sin(player.animTime) * 0.5
        : 0;

      const auraMat = playerRig.auraRing.material as THREE.MeshBasicMaterial;
      if (player.transformTimer > 0) {
        auraMat.color.set(player.transformColor);
        auraMat.opacity = 0.75;
        playerRig.auraRing.rotation.z += dt * 3;
      } else {
        auraMat.opacity = 0;
      }

      // ── Rotate Fruit Dealer Pedestal Showcases & Clouds ──
      for (const ped of fruitPedestals) {
        const f = ped.getObjectByName('pedestalFruit');
        if (f) {
          f.rotation.y += dt * 1.4;
          f.position.y = 1.45 + Math.sin(totalTime * 2.5) * 0.22;
        }
      }
      for (const c of clouds) {
        c.position.x += dt * 1.8;
        if (c.position.x > 360) c.position.x = -360;
      }

      // ── Chest Respawns ──
      for (const ch of chests) {
        if (ch.opened) {
          ch.respawnTimer -= dt;
          if (ch.respawnTimer <= 0) {
            ch.opened = false;
            ch.mesh.visible = true;
          }
        }
      }

      // ── Update Enemies & Bosses ──
      for (const en of enemies) {
        if (!en.alive) {
          en.respawnTimer -= dt;
          if (en.respawnTimer <= 0) {
            en.alive = true;
            en.hp = en.maxHp;
            en.x = en.homeX;
            en.z = en.homeZ;
            en.y = en.island.y;
            en.rig.root.visible = true;
            en.rig.root.position.set(en.x, en.y, en.z);
          }
          continue;
        }
        if (en.hitFlash > 0) en.hitFlash -= dt;
        const distP = Math.hypot(player.x - en.x, player.z - en.z);
        const onSameIsland = Math.hypot(player.x - en.island.x, player.z - en.island.z) < en.island.radius * 1.15;

        if (!player.inBoat && onSameIsland && distP < 24) {
          const ang = Math.atan2(player.x - en.x, player.z - en.z);
          en.yaw = ang;
          if (distP > 4.2) {
            const spd = en.def.isBoss ? 7.2 : 5.8;
            en.x += Math.sin(ang) * spd * dt;
            en.z += Math.cos(ang) * spd * dt;
            en.animTime += dt * 8;
          } else {
            en.attackCd -= dt;
            if (en.attackCd <= 0) {
              en.attackCd = en.def.isBoss ? 1.4 : 1.7;
              const eq = curSave.equippedFruit ? FRUIT_BY_ID[curSave.equippedFruit] : null;
              // Elemental fruit grants classic Blox Fruits dodge against lower-level mobs!
              const dodged = Boolean(eq?.elementalDodge && !en.def.isBoss && curSave.level >= en.def.level + 2);
              if (dodged) {
                const [sx, sy] = projectToScreen(player.x, player.y + 4, player.z);
                spawnDamagePopup('DODGE', '#38bdf8', sx, sy);
              } else {
                const dmg = Math.max(2, Math.round(en.def.damage * race.defenseMult));
                player.hp -= dmg;
                const [sx, sy] = projectToScreen(player.x, player.y + 4, player.z);
                spawnDamagePopup(`-${dmg}`, '#fb7185', sx, sy);
                if (player.hp <= 0) {
                  const sp = ISLAND_BY_ID[curSave.spawnIsland] ?? ISLANDS[0];
                  player.x = sp.x;
                  player.z = sp.z + 8;
                  player.y = sp.y;
                  player.hp = player.maxHp;
                  pushToast(`Respawned at ${sp.name}!`, '#facc15');
                }
              }
            }
          }
        } else {
          // Gentle drift back home
          const hd = Math.hypot(en.homeX - en.x, en.homeZ - en.z);
          if (hd > 1.2) {
            const ang = Math.atan2(en.homeX - en.x, en.homeZ - en.z);
            en.x += Math.sin(ang) * 4 * dt;
            en.z += Math.cos(ang) * 4 * dt;
            en.yaw = ang;
            en.animTime += dt * 5;
          }
        }

        en.rig.root.position.set(en.x, en.y, en.z);
        en.rig.root.rotation.y = en.yaw;
        en.rig.leftLeg.rotation.x = Math.sin(en.animTime) * 0.45;
        en.rig.rightLeg.rotation.x = -Math.sin(en.animTime) * 0.45;
        if (en.rig.hpBarFill) {
          const pct = Math.max(0.001, en.hp / en.maxHp);
          en.rig.hpBarFill.scale.x = pct;
        }
      }

      // ── Update 3D Skill VFX Objects ──
      for (let i = vfxList.length - 1; i >= 0; i--) {
        const fx = vfxList[i];
        fx.life -= dt;
        if (fx.life <= 0) {
          scene.remove(fx.mesh);
          vfxList.splice(i, 1);
          continue;
        }
        fx.mesh.position.x += fx.vx * dt;
        fx.mesh.position.y += fx.vy * dt;
        fx.mesh.position.z += fx.vz * dt;

        if (fx.kind === 'projectile') {
          fx.mesh.rotation.y += dt * 6;
          for (const en of enemies) {
            if (!en.alive || fx.hitIds.has(en.id)) continue;
            if (Math.hypot(en.x - fx.mesh.position.x, en.z - fx.mesh.position.z) <= fx.radius + 1.8) {
              fx.hitIds.add(en.id);
              damageEnemy(en, fx.damage, '#fde047');
            }
          }
        } else if (fx.kind === 'nova') {
          const t = 1 - fx.life / fx.maxLife;
          fx.mesh.scale.setScalar(1 + t * 2.2);
          const m = (fx.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
          if (m && 'opacity' in m) m.opacity = (1 - t) * 0.85;
        } else if (fx.kind === 'meteor') {
          const g = getGroundHeightAt(fx.mesh.position.x, fx.mesh.position.z).y;
          if (fx.mesh.position.y <= g + 1.2) {
            for (const en of enemies) {
              if (!en.alive) continue;
              if (Math.hypot(en.x - fx.mesh.position.x, en.z - fx.mesh.position.z) <= fx.radius + 3.2) {
                damageEnemy(en, fx.damage, '#fb923c');
              }
            }
            scene.remove(fx.mesh);
            vfxList.splice(i, 1);
          }
        } else if (fx.kind === 'tornado') {
          fx.mesh.rotation.y += dt * 9;
          fx.tickTimer += dt;
          if (fx.tickTimer >= 0.34) {
            fx.tickTimer = 0;
            for (const en of enemies) {
              if (!en.alive) continue;
              if (Math.hypot(en.x - fx.mesh.position.x, en.z - fx.mesh.position.z) <= fx.radius + 1.8) {
                damageEnemy(en, fx.damage, '#38bdf8');
              }
            }
          }
        } else if (fx.kind === 'dome') {
          fx.mesh.rotation.y += dt * 1.4;
        }
      }

      // ── Smooth Damped Third-Person Camera + Sun Shadow Target Follow ──
      const followDist = player.inBoat ? camDist + 8 : camDist;
      const followY = player.inBoat ? 5.5 : 3.4;
      _camTarget.set(player.x, player.y + followY, player.z);
      _camDesired.set(
        player.x - Math.sin(camYaw) * Math.cos(camPitch) * followDist,
        Math.max(2.2, player.y + followY + Math.sin(camPitch) * followDist),
        player.z - Math.cos(camYaw) * Math.cos(camPitch) * followDist
      );
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 8, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, 8, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 8, dt);
      if (shakeAmt > 0.01) {
        camera.position.x += (Math.random() - 0.5) * shakeAmt;
        camera.position.y += (Math.random() - 0.5) * shakeAmt;
        shakeAmt = Math.max(0, shakeAmt - dt * 1.8);
      }
      camera.lookAt(_camTarget);

      sun.position.set(player.x + 85, 130, player.z + 75);
      sun.target.position.set(player.x, 0, player.z);

      renderer.render(scene, camera);

      // ── Throttled HUD Sync (10Hz so React stays ultra crisp) ──
      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        setHp(Math.round(player.hp));
        setMaxHp(Math.round(player.maxHp));
        setEnergy(Math.round(player.energy));
        setMaxEnergy(Math.round(player.maxEnergy));
        setCooldowns([player.cds[0], player.cds[1], player.cds[2], player.cds[3]]);
        setTransformTimer(player.transformTimer);

        const near = nearestIsland(player.x, player.z);
        const onIsl = Math.hypot(player.x - near.x, player.z - near.z) <= near.radius * 1.25;
        setIslandLabel(onIsl ? `${near.name} (${near.levelRange})` : `Open Sea · Near ${near.name}`);

        let nextPrompt: string | null = null;
        if (player.inBoat) {
          nextPrompt = 'Press [E] to Leave Boat';
        } else if (Math.hypot(player.x - boat.x, player.z - boat.z) <= 10.5) {
          nextPrompt = `Press [E] to Board ${(BOAT_BY_ID[currentBoatId] ?? BOATS[0]).name}`;
        } else {
          for (const ch of chests) {
            if (!ch.opened && Math.hypot(player.x - ch.x, player.z - ch.z) <= 6.5) {
              nextPrompt = 'Press [E] to Open Treasure Chest';
              break;
            }
          }
          if (!nextPrompt) {
            for (const npc of npcs) {
              if (Math.hypot(player.x - npc.x, player.z - npc.z) <= 8.5) {
                nextPrompt = npc.label;
                break;
              }
            }
          }
        }
        setPromptText(nextPrompt);
        drawMinimap();
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onCtx);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      actionsRef.current = null;
    };
  }, [grantXpAndBeli, pushToast, spawnDamagePopup, updateSave]);

  // ── UI Handlers ──
  const equippedFruit = save.equippedFruit ? FRUIT_BY_ID[save.equippedFruit] : null;
  const currentRace = RACE_BY_ID[save.race];
  const rollCost = rollFruitCostForLevel(save.level);
  const neededXp = xpNeededForLevel(save.level);

  const handleRollFruit = () => {
    if (rolling) return;
    if (save.beli < rollCost) {
      pushToast(`Need $${rollCost.toLocaleString()} Beli to roll!`, '#fb7185');
      return;
    }
    setRolling(true);
    setRolledFruit(null);
    updateSave((p) => ({ ...p, beli: p.beli - rollCost, totalRolls: p.totalRolls + 1 }));
    soundEngine.playSlash();

    window.setTimeout(() => {
      const winner = rollRandomFruit();
      setRolledFruit(winner);
      setRolling(false);
      soundEngine.playAwaken(winner.rarity === 'Mythical' || winner.rarity === 'Legendary');
    }, 650);
  };

  const handleEatFruit = (fruit: BloxFruitDef) => {
    updateSave((p) => ({
      ...p,
      equippedFruit: fruit.id,
      storedFruits: p.storedFruits.filter((id, idx) => !(id === fruit.id && p.storedFruits.indexOf(id) === idx)),
    }));
    actionsRef.current?.syncFruitPedestals();
    setRolledFruit(null);
    setModal(null);
    soundEngine.playBlackFlash();
    pushToast(`Ate ${fruit.name} Fruit! Use Z / X / C / V!`, fruit.color);
  };

  const handleStoreFruit = (fruit: BloxFruitDef) => {
    updateSave((p) => ({
      ...p,
      storedFruits: [fruit.id, ...p.storedFruits],
    }));
    setRolledFruit(null);
    pushToast(`Stored ${fruit.name} in Bag!`, '#38bdf8');
  };

  const handleRollRace = () => {
    if (save.beli < RACE_ROLL_COST) {
      pushToast(`Need $${RACE_ROLL_COST.toLocaleString()} Beli to roll race!`, '#fb7185');
      return;
    }
    const next = rollRandomRace(save.race);
    updateSave((p) => ({ ...p, beli: p.beli - RACE_ROLL_COST, race: next.id }));
    actionsRef.current?.syncRaceVisual(next.id);
    setRaceFlash(`${next.name} (${next.buffs})`);
    soundEngine.playAwaken(next.rarity === 'Legendary');
    pushToast(`New Race: ${next.name}!`, next.color);
  };

  const handleBuyOrSpawnBoat = (boatId: string) => {
    const def = BOAT_BY_ID[boatId];
    if (!def) return;
    if (!save.ownedBoats.includes(boatId)) {
      if (save.beli < def.price) {
        pushToast(`Need $${def.price.toLocaleString()} Beli!`, '#fb7185');
        return;
      }
      updateSave((p) => ({
        ...p,
        beli: p.beli - def.price,
        ownedBoats: [...p.ownedBoats, boatId],
        activeBoat: boatId,
      }));
    } else {
      updateSave((p) => ({ ...p, activeBoat: boatId }));
    }
    actionsRef.current?.spawnActiveBoat(boatId);
    setModal(null);
  };

  const handleAllocateStat = (stat: keyof BloxFruitsSave['stats']) => {
    if (save.statPoints <= 0) return;
    updateSave((p) => ({
      ...p,
      statPoints: p.statPoints - 1,
      stats: { ...p.stats, [stat]: p.stats[stat] + 1 },
    }));
    if (stat === 'defense' || stat === 'melee') actionsRef.current?.healFull();
  };

  const handleAcceptQuest = (isl: IslandDef) => {
    updateSave((p) => ({
      ...p,
      activeQuest: {
        islandId: isl.id,
        targetName: isl.enemy.name,
        progress: 0,
        goal: isl.questKills,
        rewardXp: isl.questRewardXp,
        rewardBeli: isl.questRewardBeli,
      },
    }));
    setModal(null);
    pushToast(`Quest Accepted: Defeat ${isl.questKills} ${isl.enemy.name}s!`, '#facc15');
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e5a85] text-slate-100 select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Floating 3D Damage Popups */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {floatingNums.map((f) => (
          <div
            key={f.id}
            className="absolute font-display text-xl font-extrabold drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
            style={{ left: f.x, top: f.y, color: f.color, transform: 'translate(-50%, -100%)' }}
          >
            {f.text}
          </div>
        ))}
      </div>

      {/* Top-Left Minimal Leave + Stats Badge (solid/rgba surface, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-auto absolute top-3 left-3 z-20 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLeave}
            className="flex items-center gap-1.5 rounded-lg border border-rose-400/50 bg-[#0d1424]/92 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-600 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Leave
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              soundEngine.muted = next;
              setMuted(next);
            }}
            className="rounded-lg border border-slate-700 bg-[#0d1424]/90 p-1.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <div className="rounded-lg border border-slate-700/80 bg-[#0d1424]/90 px-2.5 py-1 text-xs font-bold text-sky-200">
            {islandLabel}
          </div>
        </div>

        <div className="w-[240px] rounded-xl border border-slate-700/80 bg-[#0a1220]/90 p-2.5 text-xs shadow-lg">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-display text-sm font-extrabold text-white">
              LV. {save.level}
            </span>
            <span className="flex items-center gap-1 font-mono-tabular font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              ${save.beli.toLocaleString()}
            </span>
          </div>
          {/* HP Bar */}
          <div className="mb-1 h-2.5 w-full overflow-hidden rounded bg-slate-900">
            <div className="h-full bg-emerald-500" style={{ width: `${Math.max(0, (hp / Math.max(1, maxHp)) * 100)}%` }} />
          </div>
          {/* Energy Bar */}
          <div className="mb-1 h-2 w-full overflow-hidden rounded bg-slate-900">
            <div className="h-full bg-sky-400" style={{ width: `${Math.max(0, (energy / Math.max(1, maxEnergy)) * 100)}%` }} />
          </div>
          {/* XP Bar */}
          <div className="h-1.5 w-full overflow-hidden rounded bg-slate-900">
            <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (save.xp / neededXp) * 100)}%` }} />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-300">
            <span style={{ color: currentRace.color }} className="font-bold">
              {currentRace.name} Race
            </span>
            <span>{save.xp}/{neededXp} XP</span>
          </div>
        </div>

        {/* Active Quest Compact Tracker */}
        {save.activeQuest && (
          <div className="w-[240px] rounded-lg border border-amber-400/50 bg-[#0a1220]/90 px-2.5 py-1.5 text-[11px]">
            <div className="font-bold text-amber-300">
              QUEST: {save.activeQuest.targetName}
            </div>
            <div className="text-slate-200">
              {save.activeQuest.progress} / {save.activeQuest.goal} defeated · +${save.activeQuest.rewardBeli.toLocaleString()}
            </div>
          </div>
        )}
      </div>

      {/* Top-Right Compact Ocean Minimap */}
      <div className="pointer-events-auto absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5">
        <div className="overflow-hidden rounded-xl border border-sky-300/40 bg-[#073b5c] shadow-lg">
          <canvas ref={minimapRef} width={132} height={132} className="block" />
        </div>
        <button
          type="button"
          onClick={() => setModal('guide')}
          className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0a1220]/90 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-slate-800 cursor-pointer"
        >
          <Compass className="h-3.5 w-3.5" />
          Islands & Fruits
        </button>
      </div>

      {/* Toast Notice */}
      {toast && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-lg border border-slate-700 bg-[#090f1d]/95 px-4 py-1.5 text-sm font-extrabold shadow-xl" style={{ color: toast.color }}>
          {toast.text}
        </div>
      )}

      {/* Transform Active Indicator */}
      {transformTimer > 0 && (
        <div className="pointer-events-none absolute top-24 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-amber-400/70 bg-[#1f1302]/90 px-3 py-1 text-xs font-extrabold text-amber-300">
          AWAKENED FORM · {transformTimer.toFixed(1)}s
        </div>
      )}

      {/* Context Interaction Prompt */}
      {promptText && !modal && (
        <div className="pointer-events-auto absolute bottom-28 left-1/2 z-20 -translate-x-1/2">
          <button
            type="button"
            onClick={() => actionsRef.current?.triggerInteract()}
            className="rounded-lg border border-amber-300/70 bg-[#0b1324]/95 px-4 py-1.5 text-xs font-extrabold text-amber-200 shadow-lg hover:bg-amber-500 hover:text-slate-950 cursor-pointer"
          >
            {promptText}
          </button>
        </div>
      )}

      {/* Unified Collapsible Bottom Dock */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex max-w-[96vw] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setHudExpanded((v) => !v)}
          className="mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700 bg-[#0a1220]/90 px-3 py-0.5 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
        >
          {hudExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {hudExpanded ? 'Hide Controls' : 'Show Controls'}
        </button>

        {hudExpanded && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-700/90 bg-[#0a1220]/94 px-3 py-2 shadow-2xl">
            {/* Equipped Fruit Chip */}
            <button
              type="button"
              onClick={() => setModal('inventory')}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-2 py-1 hover:border-sky-400 cursor-pointer"
            >
              {equippedFruit ? (
                <>
                  <FruitIconBadge fruit={equippedFruit} size={30} />
                  <div className="text-left leading-tight">
                    <div className="text-[11px] font-extrabold text-white">{equippedFruit.name}</div>
                    <div className="text-[9px] font-bold" style={{ color: RARITY_COLORS[equippedFruit.rarity].text }}>
                      {equippedFruit.rarity}
                    </div>
                  </div>
                </>
              ) : (
                <span className="text-[11px] font-bold text-slate-400">No Fruit</span>
              )}
            </button>

            <div className="h-7 w-px bg-slate-700/80" />

            {/* M1 Sword Attack */}
            <button
              type="button"
              onClick={() => actionsRef.current?.triggerM1()}
              className="flex h-11 w-12 flex-col items-center justify-center rounded-xl border border-slate-600 bg-slate-800 text-xs font-extrabold text-white hover:bg-slate-700 cursor-pointer"
            >
              <Swords className="h-3.5 w-3.5 text-amber-300" />
              <span className="text-[9px]">M1/F</span>
            </button>

            {/* Z / X / C / V Fruit Skills */}
            {([0, 1, 2, 3] as const).map((idx) => {
              const sk = equippedFruit?.skills[idx];
              const cd = cooldowns[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => actionsRef.current?.triggerSkill(idx)}
                  className="relative flex h-11 min-w-[68px] flex-col items-center justify-center overflow-hidden rounded-xl border px-2 text-center cursor-pointer"
                  style={{
                    backgroundColor: sk ? '#0f172a' : '#090d16',
                    borderColor: sk && cd <= 0 ? sk.color : '#334155',
                    opacity: cd > 0 ? 0.65 : 1,
                  }}
                >
                  <span className="text-[10px] font-extrabold" style={{ color: sk?.color ?? '#64748b' }}>
                    {['Z', 'X', 'C', 'V'][idx]}
                  </span>
                  <span className="max-w-[74px] truncate text-[9px] font-semibold text-slate-200">
                    {cd > 0 ? `${cd.toFixed(1)}s` : sk?.name ?? 'Empty'}
                  </span>
                </button>
              );
            })}

            <div className="h-7 w-px bg-slate-700/80" />

            {/* Quick System Buttons */}
            <button
              type="button"
              onClick={() => setModal('dealer')}
              className="flex h-11 flex-col items-center justify-center rounded-xl border border-purple-500/60 bg-purple-950/70 px-2.5 text-[10px] font-bold text-purple-200 hover:bg-purple-800/80 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Dealer
            </button>
            <button
              type="button"
              onClick={() => setModal('inventory')}
              className="flex h-11 flex-col items-center justify-center rounded-xl border border-slate-600 bg-slate-800 px-2.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <Backpack className="h-3.5 w-3.5" />
              Bag ({save.storedFruits.length})
            </button>
            <button
              type="button"
              onClick={() => setModal('race')}
              className="flex h-11 flex-col items-center justify-center rounded-xl border border-rose-500/50 bg-rose-950/60 px-2.5 text-[10px] font-bold text-rose-200 hover:bg-rose-900/70 cursor-pointer"
            >
              <Dna className="h-3.5 w-3.5" />
              Race
            </button>
            <button
              type="button"
              onClick={() => setModal('boats')}
              className="flex h-11 flex-col items-center justify-center rounded-xl border border-sky-500/50 bg-sky-950/60 px-2.5 text-[10px] font-bold text-sky-200 hover:bg-sky-900/70 cursor-pointer"
            >
              <Anchor className="h-3.5 w-3.5" />
              {inBoat ? 'Exit' : 'Boat'}
            </button>
            <button
              type="button"
              onClick={() => setModal('stats')}
              className="flex h-11 flex-col items-center justify-center rounded-xl border border-amber-500/50 bg-amber-950/60 px-2.5 text-[10px] font-bold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5" />
              Stats{save.statPoints > 0 ? ` (${save.statPoints})` : ''}
            </button>
          </div>
        )}
      </div>

      {/* ── MODALS (Solid surfaces, crisp readability) ── */}
      {modal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0d1424] p-5 shadow-2xl">
            <button
              type="button"
              onClick={() => { setModal(null); setRolledFruit(null); }}
              className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {/* 1. BLOX FRUIT GACHA DEALER */}
            {modal === 'dealer' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-purple-300">
                    BLOX FRUIT GACHA DEALER
                  </h2>
                  <p className="text-xs text-slate-400">
                    Roll a random fruit from all {BLOX_FRUITS.length} fruits! Balance: <strong className="text-amber-300">${save.beli.toLocaleString()} Beli</strong>
                  </p>
                </div>

                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-700 bg-[#070b15] p-6">
                  {rolling ? (
                    <div className="flex flex-col items-center gap-2 py-4">
                      <RotateCcw className="h-10 w-10 animate-spin text-purple-400" />
                      <div className="font-display text-lg font-bold text-purple-200">Rolling Fruit...</div>
                    </div>
                  ) : rolledFruit ? (
                    <div className="flex flex-col items-center gap-3 text-center">
                      <FruitIconBadge fruit={rolledFruit} size={86} />
                      <div>
                        <div className="text-xs font-bold uppercase tracking-widest" style={{ color: RARITY_COLORS[rolledFruit.rarity].text }}>
                          {rolledFruit.rarity} · {rolledFruit.type}
                        </div>
                        <h3 className="font-display text-3xl font-extrabold text-white">
                          {rolledFruit.name} Fruit
                        </h3>
                        <p className="mt-1 text-xs text-slate-300">
                          {rolledFruit.skills.map((s) => `${s.key}: ${s.name}`).join('  ·  ')}
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleEatFruit(rolledFruit)}
                          className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                        >
                          Eat Now (Equip)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStoreFruit(rolledFruit)}
                          className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-sky-400 cursor-pointer"
                        >
                          Store in Bag
                        </button>
                        <button
                          type="button"
                          onClick={handleRollFruit}
                          className="rounded-lg border border-purple-400 px-4 py-2 text-xs font-bold text-purple-200 hover:bg-purple-900/60 cursor-pointer"
                        >
                          Roll Again (${rollCost.toLocaleString()})
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3 py-2 text-center">
                      <Flame className="h-12 w-12 text-amber-400" />
                      <div className="text-sm text-slate-200">
                        Try your luck for <strong className="text-rose-300">East/West Dragon</strong>, <strong className="text-sky-300">Kitsune</strong>, <strong className="text-amber-300">Buddha</strong>, <strong className="text-purple-300">Dough</strong> & more!
                      </div>
                      <button
                        type="button"
                        onClick={handleRollFruit}
                        className="rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-lg hover:brightness-110 cursor-pointer"
                      >
                        Roll Random Fruit — ${rollCost.toLocaleString()} Beli
                      </button>
                      <div className="text-[11px] text-slate-400">
                        Total rolls: {save.totalRolls}
                      </div>
                    </div>
                  )}
                </div>

                {/* Reference strip matching the user's attached tier-list image */}
                <div className="overflow-hidden rounded-xl border border-slate-700/80 bg-black/50 p-2">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    All Available Blox Fruits Tier Pool
                  </div>
                  <img
                    src={getFruitImagePath()}
                    alt="Blox Fruits catalog tier pool"
                    className="w-full rounded-lg object-cover"
                  />
                </div>
              </div>
            )}

            {/* 2. INVENTORY / STORED FRUITS */}
            {modal === 'inventory' && (
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-2xl font-extrabold text-white">FRUIT STORAGE</h2>
                {equippedFruit && (
                  <div className="flex items-center gap-3 rounded-xl border border-amber-400/50 bg-slate-900 p-3">
                    <FruitIconBadge fruit={equippedFruit} size={56} />
                    <div className="flex-1">
                      <div className="text-xs font-bold text-amber-300">EQUIPPED</div>
                      <div className="font-display text-xl font-extrabold text-white">{equippedFruit.name}</div>
                      <div className="text-[11px] text-slate-300">
                        {equippedFruit.skills.map((s) => `[${s.key}] ${s.name}`).join(' · ')}
                      </div>
                    </div>
                  </div>
                )}
                <div className="text-xs font-bold text-slate-400">Stored Fruits ({save.storedFruits.length})</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {save.storedFruits.length === 0 ? (
                    <div className="col-span-2 rounded-lg bg-slate-900 p-4 text-center text-xs text-slate-400">
                      Bag empty — visit the Fruit Dealer to roll more fruits!
                    </div>
                  ) : (
                    save.storedFruits.map((fid, i) => {
                      const f = FRUIT_BY_ID[fid];
                      if (!f) return null;
                      return (
                        <div key={`${fid}-${i}`} className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900 p-2.5">
                          <FruitIconBadge fruit={f} size={42} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-white">{f.name}</div>
                            <div className="text-[10px] font-bold" style={{ color: RARITY_COLORS[f.rarity].text }}>
                              {f.rarity}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleEatFruit(f)}
                            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                          >
                            Eat
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* 3. RACES */}
            {modal === 'race' && (
              <div className="flex flex-col gap-3">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-rose-300">RACES & AWAKENING</h2>
                  <p className="text-xs text-slate-400">
                    Your 3D avatar visually transforms with dorsal fins, angel wings, bunny ears, cyborg visor, or ghoul horns!
                  </p>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 p-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Current Race</div>
                    <div className="font-display text-2xl font-extrabold" style={{ color: currentRace.color }}>
                      {currentRace.name}
                    </div>
                    <div className="text-xs text-slate-300">{currentRace.buffs}</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRollRace}
                    className="rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-rose-400 cursor-pointer"
                  >
                    Roll New Race (${RACE_ROLL_COST.toLocaleString()})
                  </button>
                </div>
                {raceFlash && (
                  <div className="rounded-lg border border-amber-400/50 bg-amber-950/40 px-3 py-1.5 text-xs font-bold text-amber-200">
                    Rolled: {raceFlash}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {RACES.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border p-2.5 text-xs"
                      style={{
                        borderColor: save.race === r.id ? r.color : '#334155',
                        backgroundColor: save.race === r.id ? '#172036' : '#0b1020',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold" style={{ color: r.color }}>{r.name}</span>
                        <span className="text-[10px] text-slate-400">{r.rarity}</span>
                      </div>
                      <div className="mt-0.5 text-slate-300">{r.buffs}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. BOATS */}
            {modal === 'boats' && (
              <div className="flex flex-col gap-3">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-sky-300">BOAT DEALER</h2>
                  <p className="text-xs text-slate-400">
                    Spawn your ship at the nearest island dock! Balance: <strong className="text-amber-300">${save.beli.toLocaleString()}</strong>
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {BOATS.map((b) => {
                    const owned = save.ownedBoats.includes(b.id);
                    return (
                      <div key={b.id} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-display text-lg font-extrabold text-white">{b.name}</span>
                            <span className="font-mono-tabular font-bold text-amber-300">
                              {owned ? 'OWNED' : `$${b.price.toLocaleString()}`}
                            </span>
                          </div>
                          <div className="text-slate-400">{b.desc}</div>
                          <div className="mt-1 text-sky-300">Speed: {b.speed} knots</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleBuyOrSpawnBoat(b.id)}
                          className="rounded-lg bg-sky-500 py-2 font-extrabold text-slate-950 hover:bg-sky-400 cursor-pointer"
                        >
                          {owned ? 'Spawn & Board Ship' : `Buy & Sail ($${b.price.toLocaleString()})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. STATS */}
            {modal === 'stats' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-2xl font-extrabold text-amber-300">CHARACTER STATS</h2>
                  <span className="text-xs font-bold text-emerald-300">
                    Points Available: {save.statPoints}
                  </span>
                </div>
                {([
                  ['melee', 'Melee (Energy + Punch)', '#38bdf8'],
                  ['defense', 'Defense (Max Health)', '#4ade80'],
                  ['sword', 'Sword (M1 Slash DMG)', '#facc15'],
                  ['fruit', 'Blox Fruit (Z/X/C/V DMG)', '#c084fc'],
                ] as const).map(([key, label, col]) => (
                  <div key={key} className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5">
                    <div>
                      <div className="text-sm font-bold text-white">{label}</div>
                      <div className="font-mono-tabular text-xs" style={{ color: col }}>
                        Lv. {save.stats[key]}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={save.statPoints <= 0}
                      onClick={() => handleAllocateStat(key)}
                      className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:opacity-35 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* 6. QUEST GIVER */}
            {modal === 'quest' && (
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-2xl font-extrabold text-amber-300">
                  {questNpcIsland.name.toUpperCase()} QUEST
                </h2>
                <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm">
                  <div className="font-bold text-white">
                    Defeat {questNpcIsland.questKills} {questNpcIsland.enemy.name}s ({questNpcIsland.levelRange})
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    Reward: <strong className="text-sky-300">+{questNpcIsland.questRewardXp.toLocaleString()} XP</strong> ·{' '}
                    <strong className="text-amber-300">+${questNpcIsland.questRewardBeli.toLocaleString()} Beli</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAcceptQuest(questNpcIsland)}
                    className="mt-3 rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
                  >
                    Accept Quest
                  </button>
                </div>
              </div>
            )}

            {/* 7. ISLANDS & FULL 40-FRUIT GUIDE / QUICK TELEPORT */}
            {modal === 'guide' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-sky-300">
                    FIRST SEA ISLANDS & FRUITS
                  </h2>
                  <p className="text-xs text-slate-400">
                    Sail by boat OR fast-travel to any island below! Controls: WASD move/sail · Right-drag camera · Space jump · E interact · F/Click M1 · Z/X/C/V Fruit skills · Q dash
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ISLANDS.map((isl) => (
                    <div key={isl.id} className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs">
                      <div>
                        <div className="font-bold text-white">{isl.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {isl.levelRange}
                          {isl.hasFruitDealer ? ' · Dealer' : ''}
                          {isl.boss ? ` · Boss: ${isl.boss.name}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          actionsRef.current?.teleportToIsland(isl.id);
                          setModal(null);
                        }}
                        className="rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                      >
                        Sail To
                      </button>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-1.5 text-xs font-bold text-slate-300">
                    All {BLOX_FRUITS.length} Fruits in This Game
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {BLOX_FRUITS.map((f) => (
                      <div key={f.id} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-1.5">
                        <FruitIconBadge fruit={f} size={28} />
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-bold text-white">{f.name}</div>
                          <div className="text-[9px]" style={{ color: RARITY_COLORS[f.rarity].text }}>
                            {f.rarity}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
