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
  Crown,
  Dna,
  Eye,
  Flame,
  Gift,
  LogOut,
  Plus,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  ACCESSORIES,
  ACCESSORY_BY_ID,
  AWAKENING_SKILL_TREE,
  AwakeningNodeDef,
  BLOX_CODES,
  BLOX_FRUITS,
  BOAT_BY_ID,
  BOATS,
  BloxFruitDef,
  BloxFruitSkill,
  BloxFruitsSave,
  FIGHTING_STYLES,
  FRUIT_BY_ID,
  FRUIT_SHEET_COLS,
  FRUIT_SHEET_ROWS,
  FRUIT_SHEET_URL,
  ISLAND_BY_ID,
  ISLANDS,
  IslandDef,
  IslandEnemyDef,
  RACE_BY_ID,
  RACE_ROLL_COST,
  RACES,
  RARITY_COLORS,
  SEA_INFO,
  SPECIAL_QUESTS,
  STYLE_BY_ID,
  SWORD_BY_ID,
  SWORDS,
  canUnlockAwakeningNode,
  computeAwakeningBoosts,
  getBountyTitle,
  getDealerStock,
  getIslandsForSea,
  loadBloxSave,
  rollFruitCostForLevel,
  rollRandomFruit,
  rollRandomRace,
  saveBloxSave,
  xpNeededForLevel,
} from '../game/bloxFruitsData';
import { FruitAwakeningModal } from '../components/FruitAwakeningModal';
import { soundEngine } from '../game/audio';
import {
  AvatarRig,
  BEAST_FORM_INFO,
  BoatMeshObj,
  animateBeastTransformation,
  applyAccessoryMesh,
  applyAuraHaki,
  applyBeastTransformation,
  applyRaceTraits,
  applySwordMesh,
  buildAvatarRig,
  buildBloxFruitCube,
  buildBoatMesh,
  buildIslandMesh,
  buildSeaBeastMesh,
  buildSkyDome,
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
  animTime: number;
}

interface NpcEntity {
  kind: 'quest' | 'fruit' | 'boat' | 'race' | 'sword' | 'style';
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

interface WildFruitEntity {
  fruit: BloxFruitDef;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  active: boolean;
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
}

interface FloatingNum {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
}

type ModalKind = null | 'dealer' | 'inventory' | 'stats' | 'race' | 'boats' | 'guide' | 'quest' | 'swords' | 'styles' | 'shop' | 'awakening' | 'beasts';

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function getGroundHeightAt(x: number, z: number, seaIslands: IslandDef[] = ISLANDS): { y: number; island: IslandDef | null; onDock: boolean } {
  for (const isl of seaIslands) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    if (Math.hypot(dx, dz) <= isl.radius * 0.94) return { y: isl.y, island: isl, onDock: false };
    const ddx = Math.cos(isl.dockAngle);
    const ddz = Math.sin(isl.dockAngle);
    const along = dx * ddx + dz * ddz;
    const perp = Math.abs(-dx * ddz + dz * ddx);
    if (along >= isl.radius * 0.82 && along <= isl.radius * 0.9 + (isl.theme === 'sky' ? 12 : 17) && perp <= 4.0) {
      return { y: isl.theme === 'sky' ? isl.y : 1.38, island: isl, onDock: true };
    }
  }
  return { y: 0, island: null, onDock: false };
}

function nearestIsland(x: number, z: number, seaIslands: IslandDef[] = ISLANDS): IslandDef {
  let best = seaIslands[0] ?? ISLANDS[0];
  let bestD = Infinity;
  for (const isl of seaIslands) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < bestD) { bestD = d; best = isl; }
  }
  return best;
}

// 100% AUTHENTIC Blox Fruits sprite cropped directly from the user's attached tier list image,
// plus stylized radiant emblem tiles for all newly added Beast / Mythical fruits!
function FruitArtwork({ fruit, size = 56 }: { fruit: BloxFruitDef; size?: number }) {
  const rarity = RARITY_COLORS[fruit.rarity];
  if (fruit.useProceduralArt) {
    return (
      <div
        className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border-2"
        style={{
          width: size,
          height: size,
          borderColor: rarity.border,
          background: `radial-gradient(circle at 35% 30%, ${fruit.accent}55, ${fruit.color} 68%, #090d16)`,
          boxShadow: `0 0 14px ${fruit.glow}66`,
          fontSize: Math.round(size * 0.48),
        }}
        title={`${fruit.name} (${fruit.rarity})`}
      >
        <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">{fruit.iconSymbol || '★'}</span>
      </div>
    );
  }
  const posX = (fruit.spriteCol / (FRUIT_SHEET_COLS - 1)) * 100;
  const posY = (fruit.spriteRow / (FRUIT_SHEET_ROWS - 1)) * 100;
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-xl border-2 bg-[#121622]"
      style={{
        width: size,
        height: size,
        borderColor: rarity.border,
        boxShadow: `0 0 14px ${fruit.glow}55`,
        backgroundImage: `url(${FRUIT_SHEET_URL})`,
        backgroundSize: `${FRUIT_SHEET_COLS * 100}% ${FRUIT_SHEET_ROWS * 100}%`,
        backgroundPosition: `${posX}% ${posY}%`,
        backgroundRepeat: 'no-repeat',
      }}
      title={`${fruit.name} (${fruit.rarity})`}
    />
  );
}

export function BloxFruitsView({ onLeave }: BloxFruitsViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const [save, setSave] = useState<BloxFruitsSave>(() => loadBloxSave());
  const saveRef = useRef<BloxFruitsSave>(save);
  saveRef.current = save;
  const activeSea: 1 | 2 | 3 = save.currentSea === 2 || save.currentSea === 3 ? save.currentSea : 1;
  const seaInfo = SEA_INFO[activeSea];
  const beastCount = Object.keys(BEAST_FORM_INFO).length;

  const [hp, setHp] = useState(140);
  const [maxHp, setMaxHp] = useState(140);
  const [energy, setEnergy] = useState(120);
  const [maxEnergy, setMaxEnergy] = useState(120);
  const [cooldowns, setCooldowns] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [islandLabel, setIslandLabel] = useState('Pirate Starter');
  const [promptText, setPromptText] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; color: string } | null>(null);
  const [inBoat, setInBoat] = useState(false);
  const [auraOn, setAuraOn] = useState(false);
  const [instinctOn, setInstinctOn] = useState(false);
  const [instinctDodges, setInstinctDodges] = useState(4);
  const [transformTimer, setTransformTimer] = useState(0);
  const [activeBeastId, setActiveBeastId] = useState<string | null>(null);
  const [hudExpanded, setHudExpanded] = useState(true);
  const [muted, setMuted] = useState(soundEngine.muted);
  const [modal, setModal] = useState<ModalKind>(null);
  const [dealerTab, setDealerTab] = useState<'gacha' | 'stock'>('gacha');
  const [rolledFruit, setRolledFruit] = useState<BloxFruitDef | null>(null);
  const [rolling, setRolling] = useState(false);
  const [floatingNums, setFloatingNums] = useState<FloatingNum[]>([]);
  const [questNpcIsland, setQuestNpcIsland] = useState<IslandDef>(ISLANDS[0]);
  const [raceFlash, setRaceFlash] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [seaBeastHpPct, setSeaBeastHpPct] = useState<number | null>(null);

  const floatingIdRef = useRef(1);
  const modalRef = useRef<ModalKind>(null);
  modalRef.current = modal;
  const auraOnRef = useRef(false);
  auraOnRef.current = auraOn;
  const instinctOnRef = useRef(false);
  instinctOnRef.current = instinctOn;
  const instinctDodgesRef = useRef(4);
  instinctDodgesRef.current = instinctDodges;

  const actionsRef = useRef<{
    triggerSkill: (idx: 0 | 1 | 2 | 3) => void;
    triggerM1: () => void;
    triggerDash: () => void;
    triggerInteract: () => void;
    toggleAura: () => void;
    toggleInstinct: () => void;
    toggleBeastForm: (forceOn?: boolean) => void;
    spawnActiveBoat: (boatId?: string) => void;
    syncAvatarGear: () => void;
    syncFruitPedestals: () => void;
    teleportToIsland: (islandId: string) => void;
    healFull: () => void;
  } | null>(null);

  const pushToast = useCallback((text: string, color = '#facc15') => {
    setToast({ text, color });
    window.setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 2800);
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
    window.setTimeout(() => setFloatingNums((prev) => prev.filter((item) => item.id !== id)), 780);
  }, []);

  const grantRewards = useCallback((xpGain: number, beliGain: number, bountyGain = 0, fragGain = 0, fromEnemyDef?: IslandEnemyDef, island?: IslandDef) => {
    let leveled = false;
    let newLvl = 1;
    let questDone = false;
    let bonusBeli = 0;
    let bonusXp = 0;

    updateSave((prev) => {
      let level = prev.level;
      let xp = prev.xp + xpGain;
      let beli = prev.beli + beliGain;
      let bounty = prev.bounty + bountyGain;
      let fragments = prev.fragments + fragGain;
      let statPoints = prev.statPoints;
      const totalDefeated = prev.totalDefeated + (fromEnemyDef ? 1 : 0);

      // Increment Fruit Mastery (boosted by Awakening Tree Resonance!)
      const fruitMastery = { ...prev.fruitMastery };
      if (prev.equippedFruit && fromEnemyDef) {
        const curM = fruitMastery[prev.equippedFruit] ?? 1;
        const wkBoosts = computeAwakeningBoosts(prev.awakenedNodes[prev.equippedFruit] ?? []);
        const gain = Math.round((fromEnemyDef.isBoss ? 8 : 2) * wkBoosts.masteryMult);
        fruitMastery[prev.equippedFruit] = Math.min(600, curM + gain);
      }

      let activeQuest = prev.activeQuest ? { ...prev.activeQuest } : null;
      if (fromEnemyDef && island && activeQuest && activeQuest.islandId === island.id && (activeQuest.kind === 'kill' || activeQuest.kind === 'boss' || !activeQuest.kind)) {
        const matchesBoss = activeQuest.kind === 'boss' && fromEnemyDef.isBoss && fromEnemyDef.name === activeQuest.targetName;
        const matchesKill = (!activeQuest.kind || activeQuest.kind === 'kill') && (fromEnemyDef.name === activeQuest.targetName || fromEnemyDef.isBoss);
        if (matchesBoss || matchesKill) {
          activeQuest.progress += 1;
          if (activeQuest.progress >= activeQuest.goal) {
            questDone = true;
            bonusXp = activeQuest.rewardXp;
            bonusBeli = activeQuest.rewardBeli;
            xp += bonusXp;
            beli += bonusBeli;
            fragments += activeQuest.rewardFragments ?? (activeQuest.kind === 'boss' ? 95 : 35);
            bounty += activeQuest.kind === 'boss' ? 12000 : 2500;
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
      return { ...prev, level, xp, beli, bounty, fragments, statPoints, fruitMastery, activeQuest, totalDefeated };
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

  // ── Main Three.js World Effect ──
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

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.35));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const curSea: 1 | 2 | 3 = activeSea;
    const curSeaInfo = SEA_INFO[curSea];
    const activeIslands = getIslandsForSea(curSea);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(curSeaInfo.fogColor);
    scene.fog = new THREE.FogExp2(curSeaInfo.fogColor, 0.00125);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.5, 1650);

    // Sea-themed Atmospheric Sky Dome! (First Sea tropical, Second Sea dusk, Third Sea sunset!)
    scene.add(buildSkyDome(curSeaInfo.skyTop, curSeaInfo.skyHorizon));

    const hemi = new THREE.HemisphereLight('#c8edff', curSea === 3 ? '#1e1b4b' : '#155e75', 1.25);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff6db', 2.3);
    sun.position.set(120, 150, 95);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -85;
      sun.shadow.camera.right = 85;
      sun.shadow.camera.top = 85;
      sun.shadow.camera.bottom = -85;
      sun.shadow.camera.near = 20;
      sun.shadow.camera.far = 360;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.03;
    }
    scene.add(sun);
    scene.add(sun.target);

    const rim = new THREE.DirectionalLight('#7dd3fc', 0.65);
    rim.position.set(-120, 52, -110);
    scene.add(rim);

    // ── Sparkling Turquoise-to-Cobalt Ocean Shader (expanded map & optimized vertices) ──
    const oceanGeo = new THREE.PlaneGeometry(2400, 2400, 52, 52);
    oceanGeo.rotateX(-Math.PI / 2);
    const waveUniform = { value: 0 };
    const oceanMat = new THREE.MeshStandardMaterial({
      color: curSeaInfo.oceanColor,
      roughness: 0.14,
      metalness: 0.4,
      emissive: curSea === 3 ? '#0f172a' : curSea === 2 ? '#164e63' : '#075985',
      emissiveIntensity: 0.24,
    });
    oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waveUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying float vWave;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float w1 = sin(position.x * 0.08 + uTime * 1.7) * 0.36;
           float w2 = cos(position.z * 0.075 + uTime * 1.35) * 0.3;
           float w3 = sin((position.x + position.z) * 0.15 - uTime * 2.2) * 0.16;
           transformed.y += w1 + w2 + w3;
           vWave = w1 + w2 + w3;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vWave;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float crest = smoothstep(0.32, 0.78, vWave);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.96, 1.0), crest * 0.45);`
        );
    };
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.receiveShadow = false;
    scene.add(ocean);

    // Stylized floating multi-puff clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, metalness: 0 });
    const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
    const clouds: THREE.Group[] = [];
    for (let i = 0; i < 24; i++) {
      const c = new THREE.Group();
      const angle = (i / 24) * Math.PI * 2;
      const dist = 240 + (i % 5) * 115;
      c.position.set(Math.cos(angle) * dist, 68 + (i % 5) * 10, Math.sin(angle) * dist);
      for (let p = 0; p < 4; p++) {
        const m = new THREE.Mesh(cloudGeo, cloudMat);
        m.scale.set(11 + (p % 2) * 4.5, 4.4, 8.5 + (p % 3) * 2.5);
        m.position.set((p - 1.5) * 8.2, p === 1 || p === 2 ? 2.2 : 0, (p % 2 === 0 ? 1 : -1) * 1.5);
        c.add(m);
      }
      clouds.push(c);
      scene.add(c);
    }

    const shadowTex = createContactShadowTexture();
    const dockTips = new Map<string, THREE.Vector3>();
    const npcs: NpcEntity[] = [];
    const chests: ChestEntity[] = [];
    const enemies: EnemyEntity[] = [];
    const fruitPedestals: THREE.Group[] = [];
    const spinners: THREE.Object3D[] = [];
    const foamRings: THREE.Mesh[] = [];
    const vfxList: VfxObj[] = [];

    for (const isl of activeIslands) {
      const built = buildIslandMesh(isl, maxAniso);
      scene.add(built.group);
      dockTips.set(isl.id, built.dockTipWorld);
      spinners.push(...built.spinners);
      if (built.foamRing) foamRings.push(built.foamRing);

      // Quest Giver
      const qPos = built.npcSpots.quest;
      const qRig = buildAvatarRig({ torsoColor: '#f59e0b', accentColor: '#1e293b', hairColor: '#451a03', shadowTex, label: { title: 'Quest Giver', sub: `${isl.enemy.name} (${isl.levelRange})`, color: '#facc15' } });
      qRig.root.position.copy(qPos);
      scene.add(qRig.root);
      npcs.push({ kind: 'quest', island: isl, x: qPos.x, y: qPos.y, z: qPos.z, label: 'Talk to Quest Giver [E]' });

      // Fruit Dealer + Authentic 3D Showcase Pedestal
      if (built.npcSpots.fruitDealer) {
        const fPos = built.npcSpots.fruitDealer;
        const fRig = buildAvatarRig({ torsoColor: '#7e22ce', accentColor: '#facc15', hairColor: '#09090b', shadowTex, label: { title: 'Fruit Dealer', sub: 'Gacha + Stock [E]', color: '#c084fc' } });
        fRig.root.position.copy(fPos);
        scene.add(fRig.root);
        npcs.push({ kind: 'fruit', island: isl, x: fPos.x, y: fPos.y, z: fPos.z, label: 'Open Fruit Dealer [E]' });

        const ped = new THREE.Group();
        ped.position.set(fPos.x + 3.2, fPos.y, fPos.z + 0.8);
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.32, 1.25, 12),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.68 })
        );
        col.position.y = 0.62;
        ped.add(col);
        const showcase = FRUIT_BY_ID[saveRef.current.equippedFruit ?? 'kitsune'] ?? BLOX_FRUITS[2];
        const fMesh = buildBloxFruitCube(showcase, maxAniso, 1.0);
        fMesh.position.y = 1.45;
        fMesh.name = 'pedestalFruit';
        ped.add(fMesh);
        scene.add(ped);
        fruitPedestals.push(ped);
      }

      if (built.npcSpots.boatDealer) {
        const bPos = built.npcSpots.boatDealer;
        const bRig = buildAvatarRig({ torsoColor: '#0284c7', accentColor: '#fef08a', hairColor: '#451a03', shadowTex, label: { title: 'Boat Dealer', sub: 'Spawn / Buy Ship [E]', color: '#38bdf8' } });
        bRig.root.position.copy(bPos);
        scene.add(bRig.root);
        npcs.push({ kind: 'boat', island: isl, x: bPos.x, y: bPos.y, z: bPos.z, label: 'Open Boat Dealer [E]' });
      }

      if (built.npcSpots.raceDealer) {
        const rPos = built.npcSpots.raceDealer;
        const rRig = buildAvatarRig({ torsoColor: '#be123c', accentColor: '#38bdf8', hairColor: '#e2e8f0', race: 'angel', shadowTex, label: { title: 'Race Alchemist', sub: 'Switch Race [E]', color: '#fda4af' } });
        rRig.root.position.copy(rPos);
        scene.add(rRig.root);
        npcs.push({ kind: 'race', island: isl, x: rPos.x, y: rPos.y, z: rPos.z, label: 'Roll Race [E]' });
      }

      if (built.npcSpots.swordDealer) {
        const sPos = built.npcSpots.swordDealer;
        const sRig = buildAvatarRig({ torsoColor: '#991b1b', accentColor: '#facc15', withSword: true, swordId: 'saber', shadowTex, label: { title: 'Sword Dealer', sub: 'Buy Blades [E]', color: '#fb7185' } });
        sRig.root.position.copy(sPos);
        scene.add(sRig.root);
        npcs.push({ kind: 'sword', island: isl, x: sPos.x, y: sPos.y, z: sPos.z, label: 'Open Sword Dealer [E]' });
      }

      if (built.npcSpots.styleTeacher) {
        const stPos = built.npcSpots.styleTeacher;
        const stRig = buildAvatarRig({ torsoColor: '#ea580c', accentColor: '#fde047', shadowTex, label: { title: 'Style Teacher', sub: 'Fighting Styles [E]', color: '#fb923c' } });
        stRig.root.position.copy(stPos);
        scene.add(stRig.root);
        npcs.push({ kind: 'style', island: isl, x: stPos.x, y: stPos.y, z: stPos.z, label: 'Learn Fighting Style [E]' });
      }

      const cPos = built.npcSpots.chest;
      const cMesh = buildTreasureChest();
      cMesh.position.copy(cPos);
      scene.add(cMesh);
      chests.push({ island: isl, mesh: cMesh, x: cPos.x, y: cPos.y, z: cPos.z, opened: false, respawnTimer: 0 });

      for (let i = 0; i < isl.enemy.count; i++) {
        const a = (i / isl.enemy.count) * Math.PI * 2 + 0.8;
        const dist = isl.radius * 0.48;
        const ex = isl.x + Math.cos(a) * dist;
        const ez = isl.z + Math.sin(a) * dist;
        const rig = buildAvatarRig({ torsoColor: isl.enemy.bodyColor, accentColor: isl.enemy.accentColor, scale: isl.enemy.scale, withSword: true, showHpBar: true, shadowTex });
        rig.root.position.set(ex, isl.y, ez);
        scene.add(rig.root);
        enemies.push({ id: `${isl.id}-e-${i}`, island: isl, def: isl.enemy, rig, x: ex, y: isl.y, z: ez, homeX: ex, homeZ: ez, hp: isl.enemy.hp, maxHp: isl.enemy.hp, yaw: Math.random() * Math.PI * 2, alive: true, respawnTimer: 0, attackCd: 1 + Math.random(), animTime: Math.random() * 10 });
      }

      if (isl.boss) {
        const bx = isl.x;
        const bz = isl.z - isl.radius * 0.25;
        const rig = buildAvatarRig({ torsoColor: isl.boss.bodyColor, accentColor: isl.boss.accentColor, scale: isl.boss.scale, withSword: true, swordId: 'saber', showHpBar: true, isBoss: true, label: { title: isl.boss.name, sub: `BOSS · Lv.${isl.boss.level}`, color: '#fb7185' }, shadowTex });
        rig.root.position.set(bx, isl.y, bz);
        scene.add(rig.root);
        enemies.push({ id: `${isl.id}-boss`, island: isl, def: isl.boss, rig, x: bx, y: isl.y, z: bz, homeX: bx, homeZ: bz, hp: isl.boss.hp, maxHp: isl.boss.hp, yaw: 0, alive: true, respawnTimer: 0, attackCd: 1.5, animTime: 0 });
      }
    }

    // ── Wild Spawned Blox Fruit under a Starter Tree (Beacon!) ──
    const wildFruits: WildFruitEntity[] = [];
    const spawnWildFruit = (isl: IslandDef) => {
      const fruit = rollRandomFruit();
      const mesh = buildBloxFruitCube(fruit, maxAniso, 1.05);
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 1.1, 32, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: fruit.glow, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
      );
      beacon.position.y = 16;
      mesh.add(beacon);
      const wx = isl.x + 12;
      const wz = isl.z + 4;
      mesh.position.set(wx, isl.y, wz);
      scene.add(mesh);
      wildFruits.push({ fruit, mesh, x: wx, y: isl.y, z: wz, active: true });
    };
    spawnWildFruit(activeIslands[0]);
    if (activeIslands[1]) spawnWildFruit(activeIslands[1]);

    // ── Roaring Open-Ocean Sea Beast World Boss ──
    const seaBeastMesh = buildSeaBeastMesh();
    const seaBeast = {
      x: 42, y: -1, z: 72,
      hp: 2400 * (curSea === 3 ? 4 : curSea === 2 ? 2 : 1),
      maxHp: 2400 * (curSea === 3 ? 4 : curSea === 2 ? 2 : 1),
      alive: true, respawnTimer: 0, attackCd: 2.0,
    };
    seaBeastMesh.position.set(seaBeast.x, seaBeast.y, seaBeast.z);
    scene.add(seaBeastMesh);

    // ── Player Avatar with Visible Swords, Accessories, Race & Haki ──
    const savedStart = ISLAND_BY_ID[saveRef.current.spawnIsland];
    const startIsland = savedStart && (savedStart.sea ?? 1) === curSea ? savedStart : activeIslands[0];
    const playerRig = buildAvatarRig({
      torsoColor: '#1e293b',
      accentColor: '#38bdf8',
      hairColor: '#0f172a',
      withSword: true,
      swordId: saveRef.current.equippedSword,
      accessoryId: saveRef.current.equippedAccessory,
      race: saveRef.current.race,
      shadowTex,
    });
    const player = {
      x: startIsland.x + 2, y: startIsland.y, z: startIsland.z + 11,
      vy: 0, yaw: Math.PI, grounded: true, airJumps: 0,
      hp: 160, maxHp: 160, energy: 140, maxEnergy: 140,
      dashTimer: 0, dashCd: 0, m1Cd: 0, swingTimer: 0,
      transformTimer: 0, transformColor: '#facc15', beastFruitId: null as string | null,
      animTime: 0, inBoat: false,
      cds: [0, 0, 0, 0] as [number, number, number, number],
    };
    playerRig.root.position.set(player.x, player.y, player.z);
    scene.add(playerRig.root);

    // ── Active Drivable Ship ──
    let currentBoatId = saveRef.current.activeBoat || 'dinghy';
    let boatObj: BoatMeshObj = buildBoatMesh(BOAT_BY_ID[currentBoatId] ?? BOATS[0], maxAniso);
    const boat = {
      x: dockTips.get(startIsland.id)?.x ?? 0, y: 0,
      z: dockTips.get(startIsland.id)?.z ?? 44,
      yaw: startIsland.dockAngle + Math.PI / 2, speed: 0,
    };
    boatObj.group.position.set(boat.x, boat.y, boat.z);
    boatObj.group.rotation.y = boat.yaw;
    scene.add(boatObj.group);

    let camYaw = Math.PI;
    let camPitch = 0.32;
    let camDist = 17.5;
    let dragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let shakeAmt = 0;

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
      if (e.code === 'KeyJ') actionsRef.current?.toggleAura();
      if (e.code === 'KeyK') actionsRef.current?.toggleInstinct();
      if (e.code === 'KeyB') actionsRef.current?.toggleBeastForm();
      if (e.code === 'Space' && player.grounded) {
        player.vy = 18.5 * RACE_BY_ID[saveRef.current.race].jumpMult;
        player.grounded = false;
        player.airJumps = 1;
        soundEngine.playDash();
      } else if (e.code === 'Space' && !player.grounded && !player.inBoat) {
        const race = RACE_BY_ID[saveRef.current.race];
        if (player.airJumps < race.maxAirJumps + 1) {
          player.vy = 17 * race.jumpMult;
          player.airJumps += 1;
          soundEngine.playDash();
        }
      }
      if (e.code === 'Escape' && modalRef.current) setModal(null);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey)) {
        dragging = true; lastMouseX = e.clientX; lastMouseY = e.clientY;
      } else if (e.button === 0 && !modalRef.current) {
        actionsRef.current?.triggerM1();
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging) return;
      camYaw -= (e.clientX - lastMouseX) * 0.0065;
      camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastMouseY) * 0.005, 0.12, 1.05);
      lastMouseX = e.clientX; lastMouseY = e.clientY;
    };
    const onMouseUp = () => { dragging = false; };
    const onWheel = (e: WheelEvent) => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.015, 8.5, 36); };
    const onCtx = (e: MouseEvent) => e.preventDefault();
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
    renderer.domElement.addEventListener('contextmenu', onCtx);

    const projectToScreen = (wx: number, wy: number, wz: number): [number, number] => {
      _proj.set(wx, wy, wz).project(camera);
      return [(_proj.x * 0.5 + 0.5) * container.clientWidth, (-_proj.y * 0.5 + 0.5) * container.clientHeight];
    };

    const damageEnemy = (enemy: EnemyEntity, dmg: number, color: string) => {
      if (!enemy.alive) return;
      const cur = saveRef.current;
      const race = RACE_BY_ID[cur.race];
      const acc = cur.equippedAccessory ? ACCESSORY_BY_ID[cur.equippedAccessory] : null;
      const hakiMult = auraOnRef.current ? 1.28 + cur.auraLevel * 0.03 : 1.0;
      const finalDmg = Math.max(1, Math.round(dmg * race.damageMult * (acc?.dmgMult ?? 1) * hakiMult * (player.transformTimer > 0 ? 1.45 : 1)));
      enemy.hp -= finalDmg;
      const [sx, sy] = projectToScreen(enemy.x, enemy.y + 4.3, enemy.z);
      spawnDamagePopup(`${finalDmg}`, auraOnRef.current ? '#c084fc' : color, sx, sy);

      const wkBoosts = cur.equippedFruit ? computeAwakeningBoosts(cur.awakenedNodes[cur.equippedFruit] ?? []) : null;
      const totalLifesteal = race.lifesteal + (wkBoosts?.lifesteal ?? 0);
      if (totalLifesteal > 0) player.hp = Math.min(player.maxHp, player.hp + Math.round(finalDmg * totalLifesteal));
      if (enemy.hp <= 0) {
        enemy.hp = 0; enemy.alive = false;
        enemy.respawnTimer = enemy.def.isBoss ? 22 : 9;
        enemy.rig.root.visible = false;
        soundEngine.playHit(true);
        shakeAmt = Math.max(shakeAmt, enemy.def.isBoss ? 0.55 : 0.25);
        pushToast(`+${enemy.def.xp} XP · +$${enemy.def.beli.toLocaleString()} · +${enemy.def.bounty.toLocaleString()} Bounty`, '#4ade80');
        grantRewards(enemy.def.xp, enemy.def.beli, enemy.def.bounty, enemy.def.isBoss ? 120 : 12, enemy.def, enemy.island);
      }
    };

    const damageSeaBeast = (dmg: number, color: string) => {
      if (!seaBeast.alive) return;
      seaBeast.hp -= dmg;
      const [sx, sy] = projectToScreen(seaBeast.x, 14, seaBeast.z);
      spawnDamagePopup(`${dmg}`, color, sx, sy);
      if (seaBeast.hp <= 0) {
        seaBeast.alive = false;
        seaBeast.respawnTimer = 42;
        seaBeastMesh.visible = false;
        const drop = rollRandomFruit();
        updateSave((p) => {
          let activeQuest = p.activeQuest ? { ...p.activeQuest } : null;
          let extraXp = 0;
          let extraBeli = 0;
          let extraFrags = 0;
          if (activeQuest && activeQuest.kind === 'seabeast') {
            activeQuest.progress += 1;
            if (activeQuest.progress >= activeQuest.goal) {
              extraXp = activeQuest.rewardXp;
              extraBeli = activeQuest.rewardBeli;
              extraFrags = activeQuest.rewardFragments ?? 300;
              activeQuest = null;
              window.setTimeout(() => pushToast('SEA BEAST QUEST COMPLETE!', '#facc15'), 120);
            }
          }
          return {
            ...p,
            xp: p.xp + extraXp,
            beli: p.beli + extraBeli,
            fragments: p.fragments + extraFrags,
            storedFruits: [drop.id, ...p.storedFruits],
            seaBeastsSlain: p.seaBeastsSlain + 1,
            activeQuest,
          };
        });
        grantRewards(1600, 15000, 45000, 250);
        soundEngine.playAwaken(true);
        pushToast(`SEA BEAST SLAIN! +$15,000 · +250 Frag · Dropped ${drop.name}!`, '#38bdf8');
      }
    };

    const spawnSkillVfx = (skill: BloxFruitSkill, baseDmg: number, radiusMult = 1) => {
      const fxColor = new THREE.Color(skill.color);
      const accentColor = new THREE.Color(skill.accent);
      const dirX = Math.sin(player.yaw);
      const dirZ = Math.cos(player.yaw);
      const scaledRadius = skill.radius * radiusMult;

      const checkSeaBeastHit = (px: number, pz: number, r: number) => {
        if (seaBeast.alive && Math.hypot(seaBeast.x - px, seaBeast.z - pz) <= r + 8.5) {
          damageSeaBeast(baseDmg, skill.accent);
        }
      };

      if (skill.kind === 'projectile') {
        const mesh = new THREE.Mesh(
          new THREE.IcosahedronGeometry(scaledRadius * 0.4, 1),
          new THREE.MeshStandardMaterial({ color: fxColor, emissive: fxColor, emissiveIntensity: 1.4, roughness: 0.16 })
        );
        mesh.position.set(player.x + dirX * 2, player.y + 2.2, player.z + dirZ * 2);
        scene.add(mesh);
        vfxList.push({ mesh, kind: 'projectile', vx: dirX * 56, vy: 0, vz: dirZ * 56, radius: scaledRadius, damage: baseDmg, life: 1.2, maxLife: 1.2, hitIds: new Set(), tickTimer: 0 });
      } else if (skill.kind === 'beam') {
        const len = skill.range;
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(scaledRadius * 0.28, scaledRadius * 0.42, len, 14),
          new THREE.MeshBasicMaterial({ color: fxColor, transparent: true, opacity: 0.9 })
        );
        mesh.rotation.x = Math.PI / 2;
        const holder = new THREE.Group();
        holder.position.set(player.x, player.y + 2.2, player.z);
        holder.rotation.y = player.yaw;
        mesh.position.set(0, 0, len * 0.5);
        holder.add(mesh);
        scene.add(holder);
        vfxList.push({ mesh: holder, kind: 'beam', vx: 0, vy: 0, vz: 0, radius: scaledRadius + 2.5, damage: baseDmg, life: 0.52, maxLife: 0.52, hitIds: new Set(), tickTimer: 0 });
        for (const en of enemies) {
          if (!en.alive) continue;
          const dx = en.x - player.x;
          const dz = en.z - player.z;
          const along = dx * dirX + dz * dirZ;
          const perp = Math.abs(-dx * dirZ + dz * dirX);
          if (along >= -2 && along <= len && perp <= scaledRadius + 3.0) damageEnemy(en, baseDmg, skill.accent);
        }
        checkSeaBeastHit(player.x + dirX * 18, player.z + dirZ * 18, 14);
        shakeAmt = Math.max(shakeAmt, 0.35);
      } else if (skill.kind === 'nova' || skill.kind === 'freeze-dome') {
        const geo = skill.kind === 'freeze-dome'
          ? new THREE.SphereGeometry(scaledRadius * 0.68, 22, 16)
          : new THREE.TorusGeometry(scaledRadius * 0.58, 0.9, 10, 36);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: fxColor, transparent: true, opacity: skill.kind === 'freeze-dome' ? 0.44 : 0.86, wireframe: skill.kind === 'freeze-dome', depthWrite: false }));
        if (skill.kind === 'nova') mesh.rotation.x = Math.PI / 2;
        mesh.position.set(player.x, player.y + 1.8, player.z);
        scene.add(mesh);
        vfxList.push({ mesh, kind: skill.kind === 'freeze-dome' ? 'dome' : 'nova', vx: 0, vy: 0, vz: 0, radius: scaledRadius + 3, damage: baseDmg, life: skill.kind === 'freeze-dome' ? 1.4 : 0.6, maxLife: skill.kind === 'freeze-dome' ? 1.4 : 0.6, hitIds: new Set(), tickTimer: 0 });
        for (const en of enemies) if (en.alive && Math.hypot(en.x - player.x, en.z - player.z) <= scaledRadius + 3.5) damageEnemy(en, baseDmg, skill.accent);
        checkSeaBeastHit(player.x, player.z, scaledRadius + 4);
        shakeAmt = Math.max(shakeAmt, 0.42);
      } else if (skill.kind === 'meteor-rain' || skill.kind === 'sky-drop') {
        const count = skill.kind === 'meteor-rain' ? 5 : 1;
        for (let i = 0; i < count; i++) {
          const ox = i === 0 ? dirX * 12 : dirX * 14 + (Math.random() - 0.5) * 16;
          const oz = i === 0 ? dirZ * 12 : dirZ * 14 + (Math.random() - 0.5) * 16;
          const mesh = new THREE.Mesh(
            new THREE.DodecahedronGeometry(count === 1 ? scaledRadius * 0.5 : 2.2, 0),
            new THREE.MeshStandardMaterial({ color: accentColor, emissive: fxColor, emissiveIntensity: 1.5 })
          );
          mesh.position.set(player.x + ox, player.y + 24 + i * 5, player.z + oz);
          scene.add(mesh);
          vfxList.push({ mesh, kind: 'meteor', vx: 0, vy: -46, vz: 0, radius: scaledRadius * (count === 1 ? 1.15 : 0.72), damage: Math.round(baseDmg / (count === 1 ? 1 : 2.1)), life: 1.2, maxLife: 1.2, hitIds: new Set(), tickTimer: 0 });
        }
        shakeAmt = Math.max(shakeAmt, 0.46);
      } else if (skill.kind === 'tornado') {
        const mesh = new THREE.Mesh(new THREE.ConeGeometry(scaledRadius * 0.58, 12, 16, 1, true), new THREE.MeshBasicMaterial({ color: fxColor, transparent: true, opacity: 0.76, side: THREE.DoubleSide, wireframe: true }));
        mesh.rotation.x = Math.PI;
        mesh.position.set(player.x + dirX * 6, player.y + 6, player.z + dirZ * 6);
        scene.add(mesh);
        vfxList.push({ mesh, kind: 'tornado', vx: dirX * 22, vy: 0, vz: dirZ * 22, radius: scaledRadius + 1.5, damage: Math.round(baseDmg * 0.48), life: 1.65, maxLife: 1.65, hitIds: new Set(), tickTimer: 0 });
      } else if (skill.kind === 'dash-strike' || skill.kind === 'teleport-strike') {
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
          if (closest) { tx = closest.x - dirX * 2.5; tz = closest.z - dirZ * 2.5; }
        }
        const g = getGroundHeightAt(tx, tz, activeIslands);
        player.x = tx; player.z = tz; player.y = Math.max(player.y, g.y);
        player.swingTimer = 0.25;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(scaledRadius * 0.7, 0.55, 8, 24), new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.88 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(player.x, player.y + 1.6, player.z);
        scene.add(ring);
        vfxList.push({ mesh: ring, kind: 'nova', vx: 0, vy: 0, vz: 0, radius: scaledRadius, damage: 0, life: 0.4, maxLife: 0.4, hitIds: new Set(), tickTimer: 0 });
        for (const en of enemies) if (en.alive && Math.hypot(en.x - player.x, en.z - player.z) <= skill.radius + 3.5) damageEnemy(en, baseDmg, skill.accent);
      } else if (skill.kind === 'transform') {
        const eqFruitId = saveRef.current.equippedFruit;
        const beastInfo = eqFruitId ? BEAST_FORM_INFO[eqFruitId] : null;
        player.transformTimer = 24;
        player.transformColor = beastInfo?.color ?? skill.color;
        player.beastFruitId = beastInfo ? eqFruitId : null;
        if (beastInfo && eqFruitId) {
          applyBeastTransformation(playerRig, eqFruitId, true);
          setActiveBeastId(eqFruitId);
        }
        soundEngine.playAwaken(true);
        shakeAmt = Math.max(shakeAmt, 0.55);
        pushToast(`${beastInfo ? beastInfo.label.toUpperCase() : skill.name.toUpperCase()} TRANSFORM! (+45% Power)`, player.transformColor);
        const aura = new THREE.Mesh(new THREE.RingGeometry(2, 13, 36), new THREE.MeshBasicMaterial({ color: fxColor, transparent: true, opacity: 0.88, side: THREE.DoubleSide }));
        aura.rotation.x = -Math.PI / 2;
        aura.position.set(player.x, player.y + 0.3, player.z);
        scene.add(aura);
        vfxList.push({ mesh: aura, kind: 'nova', vx: 0, vy: 0, vz: 0, radius: skill.radius, damage: 0, life: 0.8, maxLife: 0.8, hitIds: new Set(), tickTimer: 0 });
        for (const en of enemies) if (en.alive && Math.hypot(en.x - player.x, en.z - player.z) <= skill.radius + 3) damageEnemy(en, baseDmg, skill.accent);
      }
    };

    actionsRef.current = {
      triggerSkill: (idx) => {
        const cur = saveRef.current;
        const fruit = cur.equippedFruit ? FRUIT_BY_ID[cur.equippedFruit] : null;
        if (!fruit) { pushToast('Eat a Blox Fruit from Dealer or Bag first!', '#fb7185'); return; }
        const skill = fruit.skills[idx];
        const wk = computeAwakeningBoosts(cur.awakenedNodes[fruit.id] ?? []);
        const energyCost = Math.max(4, Math.round(skill.energy * wk.energyCostMult));
        if (player.cds[idx] > 0) return;
        if (player.energy < energyCost) { pushToast('Not enough Energy!', '#38bdf8'); return; }
        player.energy -= energyCost;
        player.cds[idx] = Math.max(0.5, skill.cooldown * wk.cooldownMult);
        player.swingTimer = 0.25;
        const mastery = cur.fruitMastery[fruit.id] ?? 1;
        const dmg = Math.round(skill.damage * (1 + (cur.stats.fruit - 1) * 0.14 + (mastery - 1) * 0.01) * wk.fruitDmgMult);
        soundEngine.playBlackFlash();
        spawnSkillVfx(skill, dmg, wk.radiusMult);
      },
      triggerM1: () => {
        if (player.m1Cd > 0 || player.inBoat) return;
        const cur = saveRef.current;
        const sword = SWORD_BY_ID[cur.equippedSword] ?? SWORDS[0];
        const style = STYLE_BY_ID[cur.equippedStyle] ?? FIGHTING_STYLES[0];
        const wk = cur.equippedFruit ? computeAwakeningBoosts(cur.awakenedNodes[cur.equippedFruit] ?? []) : null;
        player.m1Cd = 0.28 / style.speedMult;
        player.swingTimer = 0.22;
        soundEngine.playSlash();
        const dirX = Math.sin(player.yaw);
        const dirZ = Math.cos(player.yaw);
        const dmg = Math.round(((16 + sword.damageBonus + cur.level * 1.4) * style.damageMult) * (1 + (cur.stats.sword - 1) * 0.12 + (cur.stats.melee - 1) * 0.08) * (wk?.m1DmgMult ?? 1));
        const reach = 8.2 + sword.rangeBonus;
        for (const en of enemies) {
          if (!en.alive) continue;
          const dx = en.x - player.x;
          const dz = en.z - player.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= reach && (dx * dirX + dz * dirZ) / Math.max(0.01, dist) > -0.25) {
            damageEnemy(en, dmg, style.color);
            soundEngine.playHit(false);
          }
        }
        if (seaBeast.alive && Math.hypot(seaBeast.x - player.x, seaBeast.z - player.z) <= 14) {
          damageSeaBeast(dmg, style.color);
        }
      },
      triggerDash: () => {
        if (player.dashCd > 0 || player.inBoat) return;
        player.dashCd = 1.3;
        player.dashTimer = 0.2;
        soundEngine.playDash();
      },
      toggleAura: () => {
        const next = !auraOnRef.current;
        auraOnRef.current = next;
        setAuraOn(next);
        if (player.beastFruitId) {
          applyBeastTransformation(playerRig, player.beastFruitId, true);
        } else {
          applyAuraHaki(playerRig, next, saveRef.current.auraLevel);
        }
        soundEngine.playAwaken(false);
        pushToast(next ? 'Buso Aura (Haki) ON — +28% DMG!' : 'Buso Aura OFF', '#c084fc');
      },
      toggleBeastForm: (forceOn) => {
        const cur = saveRef.current;
        const fruit = cur.equippedFruit ? FRUIT_BY_ID[cur.equippedFruit] : null;
        if (!fruit || fruit.type !== 'Beast' || !BEAST_FORM_INFO[fruit.id]) {
          pushToast('Equip a Beast Fruit (Dragon, Kitsune, Buddha, Yeti, T-Rex, etc.) to transform!', '#fb7185');
          return;
        }
        const shouldEnable = forceOn !== undefined ? forceOn : player.transformTimer <= 0 || player.beastFruitId !== fruit.id;
        if (shouldEnable) {
          const info = BEAST_FORM_INFO[fruit.id];
          player.transformTimer = 24;
          player.transformColor = info.color;
          player.beastFruitId = fruit.id;
          applyBeastTransformation(playerRig, fruit.id, true);
          setActiveBeastId(fruit.id);
          setTransformTimer(24);
          shakeAmt = Math.max(shakeAmt, 0.55);
          soundEngine.playAwaken(true);
          const burst = new THREE.Mesh(new THREE.RingGeometry(2, 13, 36), new THREE.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
          burst.rotation.x = -Math.PI / 2;
          burst.position.set(player.x, player.y + 0.35, player.z);
          scene.add(burst);
          vfxList.push({ mesh: burst, kind: 'nova', vx: 0, vy: 0, vz: 0, radius: 14, damage: 0, life: 0.85, maxLife: 0.85, hitIds: new Set(), tickTimer: 0 });
          pushToast(`${info.label.toUpperCase()} ACTIVE! (${info.powerText})`, info.color);
        } else {
          player.transformTimer = 0;
          player.beastFruitId = null;
          applyBeastTransformation(playerRig, null, false);
          applyAuraHaki(playerRig, auraOnRef.current, cur.auraLevel);
          setActiveBeastId(null);
          setTransformTimer(0);
          soundEngine.playDash();
          pushToast('Exited Beast Form', '#94a3b8');
        }
      },
      toggleInstinct: () => {
        const next = !instinctOnRef.current;
        instinctOnRef.current = next;
        setInstinctOn(next);
        if (next && instinctDodgesRef.current <= 0) setInstinctDodges(4);
        soundEngine.playDash();
        pushToast(next ? 'Instinct (Observation) ON — Auto-Dodge Active!' : 'Instinct OFF', '#38bdf8');
      },
      triggerInteract: () => {
        // Grab Wild Spawned Fruit under tree!
        for (const wf of wildFruits) {
          if (wf.active && Math.hypot(player.x - wf.x, player.z - wf.z) <= 6.5) {
            wf.active = false;
            wf.mesh.visible = false;
            updateSave((p) => ({ ...p, storedFruits: [wf.fruit.id, ...p.storedFruits] }));
            soundEngine.playAwaken(true);
            pushToast(`Found Wild ${wf.fruit.name} Fruit! Stored in Bag!`, wf.fruit.glow);
            return;
          }
        }
        if (player.inBoat) {
          player.inBoat = false; setInBoat(false);
          const near = nearestIsland(boat.x, boat.z, activeIslands);
          player.x = boat.x + Math.sin(boat.yaw + Math.PI / 2) * 3.4;
          player.z = boat.z + Math.cos(boat.yaw + Math.PI / 2) * 3.4;
          player.y = getGroundHeightAt(player.x, player.z, activeIslands).y + 1.5;
          pushToast(`Disembarked near ${near.name}`, '#38bdf8');
          return;
        }
        if (Math.hypot(player.x - boat.x, player.z - boat.z) <= 11) {
          player.inBoat = true; setInBoat(true);
          soundEngine.playDash();
          pushToast(`Sailing ${(BOAT_BY_ID[currentBoatId] ?? BOATS[0]).name}!`, '#38bdf8');
          return;
        }
        for (const ch of chests) {
          if (!ch.opened && Math.hypot(player.x - ch.x, player.z - ch.z) <= 6.5) {
            ch.opened = true; ch.respawnTimer = 45; ch.mesh.visible = false;
            const reward = Math.round(450 + ch.island.recommendedLevel * 25);
            updateSave((p) => {
              let activeQuest = p.activeQuest ? { ...p.activeQuest } : null;
              let extraXp = 0;
              let extraBeli = 0;
              let extraFrags = 0;
              if (activeQuest && activeQuest.kind === 'chest') {
                activeQuest.progress += 1;
                if (activeQuest.progress >= activeQuest.goal) {
                  extraXp = activeQuest.rewardXp;
                  extraBeli = activeQuest.rewardBeli;
                  extraFrags = activeQuest.rewardFragments ?? 80;
                  activeQuest = null;
                  window.setTimeout(() => pushToast('TREASURE QUEST COMPLETE!', '#facc15'), 120);
                }
              }
              return {
                ...p,
                xp: p.xp + extraXp,
                beli: p.beli + reward + extraBeli,
                fragments: p.fragments + extraFrags,
                chestsOpened: p.chestsOpened + 1,
                activeQuest,
              };
            });
            soundEngine.playAwaken(true);
            pushToast(`Treasure Chest! +$${reward.toLocaleString()} Beli`, '#facc15');
            return;
          }
        }
        for (const npc of npcs) {
          if (Math.hypot(player.x - npc.x, player.z - npc.z) <= 9) {
            if (npc.kind === 'fruit') setModal('dealer');
            else if (npc.kind === 'boat') setModal('boats');
            else if (npc.kind === 'race') setModal('race');
            else if (npc.kind === 'sword') setModal('swords');
            else if (npc.kind === 'style') setModal('styles');
            else if (npc.kind === 'quest') { setQuestNpcIsland(npc.island); setModal('quest'); }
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
        const near = nearestIsland(player.x, player.z, activeIslands);
        const tip = dockTips.get(near.id) ?? new THREE.Vector3(player.x, 0, player.z + 18);
        boat.x = tip.x; boat.z = tip.z; boat.y = 0; boat.speed = 0;
        boat.yaw = near.dockAngle + Math.PI / 2;
        boatObj.group.position.set(boat.x, boat.y, boat.z);
        boatObj.group.rotation.y = boat.yaw;
        player.inBoat = true; setInBoat(true);
        pushToast(`Launched ${def.name} at ${near.name} Dock!`, '#38bdf8');
      },
      syncAvatarGear: () => {
        const cur = saveRef.current;
        applyRaceTraits(playerRig.raceGroup, cur.race);
        applySwordMesh(playerRig.swordPivot, playerRig.leftSwordPivot, cur.equippedSword);
        applyAccessoryMesh(playerRig.accessoryGroup, cur.equippedAccessory);
        applyAuraHaki(playerRig, auraOnRef.current, cur.auraLevel);
      },
      syncFruitPedestals: () => {
        const eq = FRUIT_BY_ID[saveRef.current.equippedFruit ?? 'kitsune'] ?? BLOX_FRUITS[2];
        if (player.beastFruitId && player.beastFruitId !== saveRef.current.equippedFruit) {
          player.transformTimer = 0;
          player.beastFruitId = null;
          applyBeastTransformation(playerRig, null, false);
          applyAuraHaki(playerRig, auraOnRef.current, saveRef.current.auraLevel);
          setActiveBeastId(null);
          setTransformTimer(0);
        }
        for (const ped of fruitPedestals) {
          const old = ped.getObjectByName('pedestalFruit');
          if (old) ped.remove(old);
          const fresh = buildBloxFruitCube(eq, maxAniso, 1.0);
          fresh.position.y = 1.45;
          fresh.name = 'pedestalFruit';
          ped.add(fresh);
        }
      },
      teleportToIsland: (islandId) => {
        const isl = ISLAND_BY_ID[islandId];
        if (!isl) return;
        const targetSea: 1 | 2 | 3 = isl.sea ?? 1;
        if (targetSea !== curSea) {
          updateSave((p) => ({ ...p, spawnIsland: islandId, currentSea: targetSea }));
          pushToast(`Sailing to ${SEA_INFO[targetSea].name}: ${isl.name}!`, isl.accentColor);
          return;
        }
        player.inBoat = false; setInBoat(false);
        player.x = isl.x; player.z = isl.z + isl.radius * 0.35; player.y = isl.y; player.vy = 0;
        updateSave((p) => ({ ...p, spawnIsland: islandId }));
        pushToast(`Arrived at ${isl.name}!`, isl.accentColor);
      },
      healFull: () => {
        const cur = saveRef.current;
        const acc = cur.equippedAccessory ? ACCESSORY_BY_ID[cur.equippedAccessory] : null;
        const wk = cur.equippedFruit ? computeAwakeningBoosts(cur.awakenedNodes[cur.equippedFruit] ?? []) : null;
        player.maxHp = 140 + (cur.stats.defense - 1) * 20 + (cur.level - 1) * 8 + (acc?.hpBonus ?? 0) + (wk?.hpBonus ?? 0);
        player.maxEnergy = 120 + (cur.stats.melee - 1) * 14 + (cur.level - 1) * 5 + (wk?.energyBonus ?? 0);
        player.hp = player.maxHp;
        player.energy = player.maxEnergy;
      },
    };

    const drawMinimap = () => {
      const mc = minimapRef.current;
      if (!mc) return;
      const ctx = mc.getContext('2d');
      if (!ctx) return;
      const w = mc.width;
      const h = mc.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#063d61';
      ctx.fillRect(0, 0, w, h);
      const scale = w / 860;
      const cx = w / 2;
      const cy = h / 2;
      for (const isl of activeIslands) {
        ctx.fillStyle = isl.groundColor;
        ctx.beginPath();
        ctx.arc(cx + isl.x * scale, cy + isl.z * scale, Math.max(4.5, isl.radius * scale * 0.85), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isl.accentColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      if (seaBeast.alive) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx + seaBeast.x * scale, cy + seaBeast.z * scale, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx + boat.x * scale - 2.5, cy + boat.z * scale - 2.5, 5, 5);
      ctx.save();
      ctx.translate(cx + player.x * scale, cy + player.z * scale);
      ctx.rotate(-player.yaw + Math.PI);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(-4.5, 5); ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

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
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else { gl.deleteSync(sync); frameId = window.setTimeout(cb, 80); }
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
      const acc = curSave.equippedAccessory ? ACCESSORY_BY_ID[curSave.equippedAccessory] : null;
      const wkBoosts = curSave.equippedFruit ? computeAwakeningBoosts(curSave.awakenedNodes[curSave.equippedFruit] ?? []) : null;
      player.maxHp = 140 + (curSave.stats.defense - 1) * 20 + (curSave.level - 1) * 8 + (acc?.hpBonus ?? 0) + (wkBoosts?.hpBonus ?? 0);
      player.maxEnergy = 120 + (curSave.stats.melee - 1) * 14 + (curSave.level - 1) * 5 + (wkBoosts?.energyBonus ?? 0);
      player.energy = Math.min(player.maxEnergy, player.energy + dt * 12 * race.energyRegenMult * (wkBoosts?.energyRegenMult ?? 1));
      player.hp = Math.min(player.maxHp, player.hp + dt * (1.5 + (wkBoosts?.hpRegenBonus ?? 0)));

      if (player.dashCd > 0) player.dashCd = Math.max(0, player.dashCd - dt);
      if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);
      if (player.m1Cd > 0) player.m1Cd = Math.max(0, player.m1Cd - dt);
      if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
      if (player.transformTimer > 0) {
        player.transformTimer = Math.max(0, player.transformTimer - dt);
        if (player.transformTimer === 0 && player.beastFruitId) {
          player.beastFruitId = null;
          applyBeastTransformation(playerRig, null, false);
          applyAuraHaki(playerRig, auraOnRef.current, curSave.auraLevel);
          setActiveBeastId(null);
          pushToast('Beast Form ended', '#94a3b8');
        }
      }
      for (let i = 0; i < 4; i++) if (player.cds[i] > 0) player.cds[i] = Math.max(0, player.cds[i] - dt);

      if (keys.has('ArrowLeft')) camYaw += 2.0 * dt;
      if (keys.has('ArrowRight')) camYaw -= 2.0 * dt;

      const inForward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
      const inTurn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
      const allowMove = !modalRef.current;

      if (player.inBoat) {
        const boatDef = BOAT_BY_ID[currentBoatId] ?? BOATS[0];
        if (allowMove) {
          if (inTurn !== 0) boat.yaw += inTurn * boatDef.turnSpeed * dt;
          boat.speed = THREE.MathUtils.damp(boat.speed, inForward * boatDef.speed, 3.4, dt);
        } else {
          boat.speed = THREE.MathUtils.damp(boat.speed, 0, 4, dt);
        }
        const nx = boat.x + Math.sin(boat.yaw) * boat.speed * dt;
        const nz = boat.z + Math.cos(boat.yaw) * boat.speed * dt;
        let blocked = false;
        for (const isl of activeIslands) {
          if (isl.theme === 'sky') continue;
          if (Math.hypot(nx - isl.x, nz - isl.z) < isl.radius * 1.1) { blocked = true; break; }
        }
        if (!blocked) { boat.x = THREE.MathUtils.clamp(nx, -485, 485); boat.z = THREE.MathUtils.clamp(nz, -485, 485); }
        boat.y = Math.sin(totalTime * 2.2) * 0.25;
        boatObj.group.position.set(boat.x, boat.y, boat.z);
        boatObj.group.rotation.y = boat.yaw;
        boatObj.group.rotation.z = Math.sin(totalTime * 1.7) * 0.04;
        boatObj.wake.visible = Math.abs(boat.speed) > 1.5;
        player.x = boat.x; player.z = boat.z; player.y = boat.y + 1.25; player.yaw = boat.yaw;
      } else {
        _fwd.set(Math.sin(camYaw), 0, Math.cos(camYaw));
        _right.crossVectors(_fwd, _up).normalize();
        let mx = 0; let mz = 0;
        if (allowMove) {
          mx += _fwd.x * (keys.has('KeyW') ? 1 : 0) - _fwd.x * (keys.has('KeyS') ? 1 : 0);
          mz += _fwd.z * (keys.has('KeyW') ? 1 : 0) - _fwd.z * (keys.has('KeyS') ? 1 : 0);
          mx += _right.x * (keys.has('KeyD') ? 1 : 0) - _right.x * (keys.has('KeyA') ? 1 : 0);
          mz += _right.z * (keys.has('KeyD') ? 1 : 0) - _right.z * (keys.has('KeyA') ? 1 : 0);
        }
        const mLen = Math.hypot(mx, mz);
        const speedMult = race.speedMult * (acc?.speedMult ?? 1) * (wkBoosts?.speedMult ?? 1) * (player.dashTimer > 0 ? 3.2 : 1.0) * (player.transformTimer > 0 ? 1.28 : 1.0);
        const moveSpeed = 16.5 * speedMult;
        if (mLen > 0.01) {
          mx /= mLen; mz /= mLen;
          player.x = THREE.MathUtils.clamp(player.x + mx * moveSpeed * dt, -480, 480);
          player.z = THREE.MathUtils.clamp(player.z + mz * moveSpeed * dt, -480, 480);
          player.yaw = Math.atan2(mx, mz);
          player.animTime += dt * (player.dashTimer > 0 ? 18 : 10);
        } else if (player.dashTimer > 0) {
          player.x += Math.sin(player.yaw) * moveSpeed * dt;
          player.z += Math.cos(player.yaw) * moveSpeed * dt;
        }
        const sky = ISLAND_BY_ID.skylands;
        if (sky && Math.hypot(player.x - (sky.x + Math.cos(sky.dockAngle) * sky.radius * 0.9), player.z - (sky.z + Math.sin(sky.dockAngle) * sky.radius * 0.9)) < 5.5 && player.y < sky.y) {
          player.vy = 20; player.grounded = false;
        }
        const ground = getGroundHeightAt(player.x, player.z, activeIslands);
        const floorY = ground.island ? ground.y : -0.35;
        player.vy -= 38 * dt;
        player.y += player.vy * dt;
        if (player.y <= floorY) {
          player.y = floorY; player.vy = 0; player.grounded = true; player.airJumps = 0;
          if (!ground.island && !race.swimImmune) {
            const eq = curSave.equippedFruit ? FRUIT_BY_ID[curSave.equippedFruit] : null;
            if (eq && eq.id !== 'ice') player.hp = Math.max(12, player.hp - dt * 5);
          }
        }
      }

      // Animate player rig & active 3D Beast transformation anatomy
      const targetScale = player.transformTimer > 0 ? (playerRig.activeBeastId ? playerRig.beastTargetScale : 1.85) : 1.0;
      const curScale = THREE.MathUtils.damp(playerRig.root.scale.x, targetScale, 6, dt);
      playerRig.root.scale.setScalar(curScale);
      playerRig.root.position.set(player.x, player.y, player.z);
      playerRig.root.rotation.y = player.yaw;
      if (player.transformTimer > 0 && playerRig.activeBeastId) {
        animateBeastTransformation(playerRig, totalTime);
      }

      const moving = (keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD')) && !player.inBoat;
      playerRig.leftLeg.rotation.x = moving ? Math.sin(player.animTime) * 0.72 : 0;
      playerRig.rightLeg.rotation.x = moving ? -Math.sin(player.animTime) * 0.72 : 0;
      playerRig.leftArm.rotation.x = moving ? -Math.sin(player.animTime) * 0.65 : 0;
      playerRig.rightArm.rotation.x = player.swingTimer > 0
        ? -Math.PI * 0.75 + (1 - player.swingTimer / 0.25) * Math.PI * 0.9
        : moving ? Math.sin(player.animTime) * 0.5 : 0;

      const auraMat = playerRig.auraRing.material as THREE.MeshBasicMaterial;
      if (player.transformTimer > 0) {
        auraMat.color.set(player.transformColor); auraMat.opacity = 0.78; playerRig.auraRing.rotation.z += dt * 3;
      } else if (auraOnRef.current) {
        auraMat.color.set('#c084fc'); auraMat.opacity = 0.55; playerRig.auraRing.rotation.z += dt * 2;
      } else {
        auraMat.opacity = 0;
      }

      // Spin windmill blades, Sky Bell ring, fruit pedestals, clouds & shoreline foam!
      for (const sp of spinners) sp.rotation.z += dt * 1.1;
      for (const fr of foamRings) {
        const s = 1 + Math.sin(totalTime * 1.9) * 0.025;
        fr.scale.setScalar(s);
      }
      for (const ped of fruitPedestals) {
        const f = ped.getObjectByName('pedestalFruit');
        if (f) { f.rotation.y += dt * 1.4; f.position.y = 1.45 + Math.sin(totalTime * 2.5) * 0.22; }
      }
      for (const wf of wildFruits) {
        if (wf.active) { wf.mesh.rotation.y += dt * 1.8; wf.mesh.position.y = wf.y + 0.15 + Math.sin(totalTime * 3) * 0.25; }
      }
      for (const c of clouds) { c.position.x += dt * 1.8; if (c.position.x > 360) c.position.x = -360; }

      // Animate Sea Beast
      if (seaBeast.alive) {
        seaBeast.y = Math.sin(totalTime * 1.6) * 0.9 - 0.5;
        seaBeastMesh.position.set(seaBeast.x, seaBeast.y, seaBeast.z);
        seaBeastMesh.rotation.y = Math.atan2(player.x - seaBeast.x, player.z - seaBeast.z);
      } else {
        seaBeast.respawnTimer -= dt;
        if (seaBeast.respawnTimer <= 0) {
          seaBeast.alive = true; seaBeast.hp = seaBeast.maxHp; seaBeastMesh.visible = true;
        }
      }

      for (const ch of chests) {
        if (ch.opened) { ch.respawnTimer -= dt; if (ch.respawnTimer <= 0) { ch.opened = false; ch.mesh.visible = true; } }
      }

      for (const en of enemies) {
        if (!en.alive) {
          en.respawnTimer -= dt;
          if (en.respawnTimer <= 0) {
            en.alive = true; en.hp = en.maxHp; en.x = en.homeX; en.z = en.homeZ; en.y = en.island.y;
            en.rig.root.visible = true; en.rig.root.position.set(en.x, en.y, en.z);
          }
          continue;
        }
        const distP = Math.hypot(player.x - en.x, player.z - en.z);
        const onSame = Math.hypot(player.x - en.island.x, player.z - en.island.z) < en.island.radius * 1.15;
        if (!player.inBoat && onSame && distP < 24) {
          const ang = Math.atan2(player.x - en.x, player.z - en.z);
          en.yaw = ang;
          if (distP > 4.2) {
            const spd = en.def.isBoss ? 7.2 : 5.8;
            en.x += Math.sin(ang) * spd * dt; en.z += Math.cos(ang) * spd * dt; en.animTime += dt * 8;
          } else {
            en.attackCd -= dt;
            if (en.attackCd <= 0) {
              en.attackCd = en.def.isBoss ? 1.4 : 1.7;
              const eq = curSave.equippedFruit ? FRUIT_BY_ID[curSave.equippedFruit] : null;
              const logiaDodge = Boolean(eq?.elementalDodge && !en.def.isBoss && curSave.level >= en.def.level + 2);
              const kenDodge = instinctOnRef.current && instinctDodgesRef.current > 0;
              if (logiaDodge || kenDodge) {
                if (kenDodge && !logiaDodge) setInstinctDodges((d) => Math.max(0, d - 1));
                const [sx, sy] = projectToScreen(player.x, player.y + 4, player.z);
                spawnDamagePopup(logiaDodge ? 'ELEMENTAL' : 'DODGE!', '#38bdf8', sx, sy);
              } else {
                const auraDef = auraOnRef.current ? 0.85 : 1.0;
                const dmg = Math.max(2, Math.round(en.def.damage * race.defenseMult * auraDef));
                player.hp -= dmg;
                const [sx, sy] = projectToScreen(player.x, player.y + 4, player.z);
                spawnDamagePopup(`-${dmg}`, '#fb7185', sx, sy);
                if (player.hp <= 0) {
                  const sp = ISLAND_BY_ID[curSave.spawnIsland] ?? ISLANDS[0];
                  player.x = sp.x; player.z = sp.z + 8; player.y = sp.y; player.hp = player.maxHp;
                  pushToast(`Respawned at ${sp.name}!`, '#facc15');
                }
              }
            }
          }
        } else {
          const hd = Math.hypot(en.homeX - en.x, en.homeZ - en.z);
          if (hd > 1.2) {
            const ang = Math.atan2(en.homeX - en.x, en.homeZ - en.z);
            en.x += Math.sin(ang) * 4 * dt; en.z += Math.cos(ang) * 4 * dt; en.yaw = ang; en.animTime += dt * 5;
          }
        }
        en.rig.root.position.set(en.x, en.y, en.z);
        en.rig.root.rotation.y = en.yaw;
        en.rig.leftLeg.rotation.x = Math.sin(en.animTime) * 0.45;
        en.rig.rightLeg.rotation.x = -Math.sin(en.animTime) * 0.45;
        if (en.rig.hpBarFill) en.rig.hpBarFill.scale.x = Math.max(0.001, en.hp / en.maxHp);
      }

      for (let i = vfxList.length - 1; i >= 0; i--) {
        const fx = vfxList[i];
        fx.life -= dt;
        if (fx.life <= 0) { scene.remove(fx.mesh); vfxList.splice(i, 1); continue; }
        fx.mesh.position.x += fx.vx * dt;
        fx.mesh.position.y += fx.vy * dt;
        fx.mesh.position.z += fx.vz * dt;
        if (fx.kind === 'projectile') {
          fx.mesh.rotation.y += dt * 6;
          for (const en of enemies) {
            if (!en.alive || fx.hitIds.has(en.id)) continue;
            if (Math.hypot(en.x - fx.mesh.position.x, en.z - fx.mesh.position.z) <= fx.radius + 1.8) { fx.hitIds.add(en.id); damageEnemy(en, fx.damage, '#fde047'); }
          }
          if (seaBeast.alive && !fx.hitIds.has('sb') && Math.hypot(seaBeast.x - fx.mesh.position.x, seaBeast.z - fx.mesh.position.z) <= fx.radius + 7) {
            fx.hitIds.add('sb'); damageSeaBeast(fx.damage, '#38bdf8');
          }
        } else if (fx.kind === 'nova') {
          const t = 1 - fx.life / fx.maxLife;
          fx.mesh.scale.setScalar(1 + t * 2.3);
          const m = (fx.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
          if (m && 'opacity' in m) m.opacity = (1 - t) * 0.85;
        } else if (fx.kind === 'meteor') {
          const g = getGroundHeightAt(fx.mesh.position.x, fx.mesh.position.z, activeIslands).y;
          if (fx.mesh.position.y <= g + 1.2) {
            for (const en of enemies) if (en.alive && Math.hypot(en.x - fx.mesh.position.x, en.z - fx.mesh.position.z) <= fx.radius + 3.2) damageEnemy(en, fx.damage, '#fb923c');
            scene.remove(fx.mesh); vfxList.splice(i, 1);
          }
        } else if (fx.kind === 'tornado') {
          fx.mesh.rotation.y += dt * 9;
          fx.tickTimer += dt;
          if (fx.tickTimer >= 0.34) {
            fx.tickTimer = 0;
            for (const en of enemies) if (en.alive && Math.hypot(en.x - fx.mesh.position.x, en.z - fx.mesh.position.z) <= fx.radius + 1.8) damageEnemy(en, fx.damage, '#38bdf8');
          }
        } else if (fx.kind === 'dome') {
          fx.mesh.rotation.y += dt * 1.4;
        }
      }

      const followDist = player.inBoat ? camDist + 8.5 : camDist;
      const followY = player.inBoat ? 5.6 : 3.5;
      _camTarget.set(player.x, player.y + followY, player.z);
      _camDesired.set(
        player.x - Math.sin(camYaw) * Math.cos(camPitch) * followDist,
        Math.max(2.2, player.y + followY + Math.sin(camPitch) * followDist),
        player.z - Math.cos(camYaw) * Math.cos(camPitch) * followDist
      );
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 8.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, 8.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 8.5, dt);
      if (shakeAmt > 0.01) {
        camera.position.x += (Math.random() - 0.5) * shakeAmt;
        camera.position.y += (Math.random() - 0.5) * shakeAmt;
        shakeAmt = Math.max(0, shakeAmt - dt * 1.8);
      }
      camera.lookAt(_camTarget);
      sun.position.set(player.x + 85, 130, player.z + 75);
      sun.target.position.set(player.x, 0, player.z);

      renderer.render(scene, camera);

      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        setHp(Math.round(player.hp));
        setMaxHp(Math.round(player.maxHp));
        setEnergy(Math.round(player.energy));
        setMaxEnergy(Math.round(player.maxEnergy));
        setCooldowns([player.cds[0], player.cds[1], player.cds[2], player.cds[3]]);
        setTransformTimer(player.transformTimer);
        setSeaBeastHpPct(seaBeast.alive && Math.hypot(player.x - seaBeast.x, player.z - seaBeast.z) < 60 ? (seaBeast.hp / seaBeast.maxHp) * 100 : null);

        const near = nearestIsland(player.x, player.z, activeIslands);
        const onIsl = Math.hypot(player.x - near.x, player.z - near.z) <= near.radius * 1.25;
        setIslandLabel(onIsl ? `${near.name} (${near.levelRange})` : `Open Sea · Near ${near.name}`);

        let nextPrompt: string | null = null;
        for (const wf of wildFruits) {
          if (wf.active && Math.hypot(player.x - wf.x, player.z - wf.z) <= 6.5) { nextPrompt = `Pick Up Wild ${wf.fruit.name} [E]`; break; }
        }
        if (!nextPrompt && player.inBoat) nextPrompt = 'Press [E] to Leave Boat';
        else if (!nextPrompt && Math.hypot(player.x - boat.x, player.z - boat.z) <= 11) nextPrompt = `Press [E] to Board ${(BOAT_BY_ID[currentBoatId] ?? BOATS[0]).name}`;
        if (!nextPrompt) {
          for (const ch of chests) if (!ch.opened && Math.hypot(player.x - ch.x, player.z - ch.z) <= 6.5) { nextPrompt = 'Open Treasure Chest [E]'; break; }
        }
        if (!nextPrompt) {
          for (const npc of npcs) if (Math.hypot(player.x - npc.x, player.z - npc.z) <= 9) { nextPrompt = npc.label; break; }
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
      cancelAnimationFrame(frameId); clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onCtx);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      actionsRef.current = null;
    };
  }, [activeSea, grantRewards, pushToast, spawnDamagePopup, updateSave]);

  // ── UI Actions ──
  const equippedFruit = save.equippedFruit ? FRUIT_BY_ID[save.equippedFruit] : null;
  const currentRace = RACE_BY_ID[save.race];
  const currentSword = SWORD_BY_ID[save.equippedSword] ?? SWORDS[0];
  const currentStyle = STYLE_BY_ID[save.equippedStyle] ?? FIGHTING_STYLES[0];
  const rollCost = rollFruitCostForLevel(save.level);
  const neededXp = xpNeededForLevel(save.level);
  const fruitMastery = equippedFruit ? save.fruitMastery[equippedFruit.id] ?? 1 : 0;
  const equippedAwakenedIds = equippedFruit ? save.awakenedNodes[equippedFruit.id] ?? [] : [];
  const equippedAwakeningBoosts = computeAwakeningBoosts(equippedAwakenedIds);
  const hasAffordableAwakening = equippedFruit
    ? AWAKENING_SKILL_TREE.some(
        (n) => canUnlockAwakeningNode(equippedAwakenedIds, n) && save.fragments >= n.costFragments
      )
    : false;

  const handleUnlockAwakeningNode = (fruitId: string, node: AwakeningNodeDef) => {
    const curUnlocked = save.awakenedNodes[fruitId] ?? [];
    if (curUnlocked.includes(node.id) || save.fragments < node.costFragments) return;
    if (!canUnlockAwakeningNode(curUnlocked, node)) return;
    updateSave((prev) => {
      const prevList = prev.awakenedNodes[fruitId] ?? [];
      if (prevList.includes(node.id) || prev.fragments < node.costFragments) return prev;
      return {
        ...prev,
        fragments: prev.fragments - node.costFragments,
        awakenedNodes: {
          ...prev.awakenedNodes,
          [fruitId]: [...prevList, node.id],
        },
      };
    });
    soundEngine.playAwaken(node.tier >= 3);
    pushToast(`Awakened: ${node.name}!`, FRUIT_BY_ID[fruitId]?.glow ?? '#c084fc');
    actionsRef.current?.healFull();
  };

  const handleResetFruitAwakening = (fruitId: string, refund: number) => {
    updateSave((prev) => ({
      ...prev,
      fragments: prev.fragments + refund,
      awakenedNodes: {
        ...prev.awakenedNodes,
        [fruitId]: [],
      },
    }));
    soundEngine.playDash();
    pushToast(`Reset Awakening — Refunded ƒ ${refund.toLocaleString()}!`, '#38bdf8');
  };

  const handleRollFruit = () => {
    if (rolling) return;
    if (save.beli < rollCost) { pushToast(`Need $${rollCost.toLocaleString()} Beli!`, '#fb7185'); return; }
    setRolling(true); setRolledFruit(null);
    updateSave((p) => ({ ...p, beli: p.beli - rollCost, totalRolls: p.totalRolls + 1 }));
    soundEngine.playSlash();
    window.setTimeout(() => {
      const winner = rollRandomFruit();
      setRolledFruit(winner); setRolling(false);
      soundEngine.playAwaken(winner.rarity === 'Mythical' || winner.rarity === 'Legendary');
    }, 620);
  };

  const handleBuyStockFruit = (f: BloxFruitDef) => {
    if (save.beli < f.stockPrice) { pushToast(`Need $${f.stockPrice.toLocaleString()} Beli!`, '#fb7185'); return; }
    updateSave((p) => ({ ...p, beli: p.beli - f.stockPrice, equippedFruit: f.id }));
    actionsRef.current?.syncFruitPedestals();
    soundEngine.playBlackFlash();
    pushToast(`Bought & Equipped ${f.name} Fruit!`, f.glow);
    setModal(null);
  };

  const handleEatFruit = (fruit: BloxFruitDef) => {
    updateSave((p) => ({
      ...p,
      equippedFruit: fruit.id,
      storedFruits: p.storedFruits.filter((id, idx) => !(id === fruit.id && p.storedFruits.indexOf(id) === idx)),
    }));
    actionsRef.current?.syncFruitPedestals();
    setRolledFruit(null); setModal(null);
    soundEngine.playBlackFlash();
    pushToast(`Ate ${fruit.name} Fruit!`, fruit.glow);
  };

  const handleStoreFruit = (fruit: BloxFruitDef) => {
    updateSave((p) => ({ ...p, storedFruits: [fruit.id, ...p.storedFruits] }));
    setRolledFruit(null);
    pushToast(`Stored ${fruit.name} in Bag!`, '#38bdf8');
  };

  const handleRollRace = () => {
    if (save.beli < RACE_ROLL_COST) { pushToast(`Need $${RACE_ROLL_COST.toLocaleString()} Beli!`, '#fb7185'); return; }
    const next = rollRandomRace(save.race);
    updateSave((p) => ({ ...p, beli: p.beli - RACE_ROLL_COST, race: next.id }));
    actionsRef.current?.syncAvatarGear();
    setRaceFlash(`${next.name} (${next.buffs})`);
    soundEngine.playAwaken(next.rarity === 'Legendary');
  };

  const handleEquipSword = (id: string) => {
    const def = SWORD_BY_ID[id];
    if (!def) return;
    if (!save.ownedSwords.includes(id)) {
      if (save.beli < def.price) { pushToast(`Need $${def.price.toLocaleString()} Beli!`, '#fb7185'); return; }
      updateSave((p) => ({ ...p, beli: p.beli - def.price, ownedSwords: [...p.ownedSwords, id], equippedSword: id }));
    } else {
      updateSave((p) => ({ ...p, equippedSword: id }));
    }
    actionsRef.current?.syncAvatarGear();
    pushToast(`Equipped ${def.name}!`, def.bladeColor);
  };

  const handleEquipStyle = (id: string) => {
    const def = STYLE_BY_ID[id];
    if (!def) return;
    if (!save.ownedStyles.includes(id)) {
      if (save.beli < def.price) { pushToast(`Need $${def.price.toLocaleString()} Beli!`, '#fb7185'); return; }
      updateSave((p) => ({ ...p, beli: p.beli - def.price, ownedStyles: [...p.ownedStyles, id], equippedStyle: id }));
    } else {
      updateSave((p) => ({ ...p, equippedStyle: id }));
    }
    pushToast(`Style: ${def.name}!`, def.color);
  };

  const handleEquipAccessory = (id: string) => {
    const def = ACCESSORY_BY_ID[id];
    if (!def) return;
    if (!save.ownedAccessories.includes(id)) {
      if (save.beli < def.price) { pushToast(`Need $${def.price.toLocaleString()} Beli!`, '#fb7185'); return; }
      updateSave((p) => ({ ...p, beli: p.beli - def.price, ownedAccessories: [...p.ownedAccessories, id], equippedAccessory: id }));
    } else {
      updateSave((p) => ({ ...p, equippedAccessory: p.equippedAccessory === id ? null : id }));
    }
    actionsRef.current?.syncAvatarGear();
    actionsRef.current?.healFull();
    pushToast(`Accessory updated: ${def.name}`, def.accent);
  };

  const handleRedeemCode = () => {
    const key = codeInput.trim().toUpperCase();
    const reward = BLOX_CODES[key];
    if (!reward) { pushToast('Invalid code! Try: SEA2KING, SEA3GOD, BEASTPACK, ALLSWORDS', '#fb7185'); return; }
    if (save.redeemedCodes.includes(key)) { pushToast('Code already redeemed!', '#facc15'); return; }
    updateSave((p) => ({ ...p, redeemedCodes: [...p.redeemedCodes, key] }));
    grantRewards(reward.xp, reward.beli, 0, reward.fragments);
    soundEngine.playAwaken(true);
    pushToast(`Redeemed ${key}: ${reward.label}`, '#4ade80');
    setCodeInput('');
  };

  const handleBuyOrSpawnBoat = (boatId: string) => {
    const def = BOAT_BY_ID[boatId];
    if (!def) return;
    if (!save.ownedBoats.includes(boatId)) {
      if (save.beli < def.price) { pushToast(`Need $${def.price.toLocaleString()} Beli!`, '#fb7185'); return; }
      updateSave((p) => ({ ...p, beli: p.beli - def.price, ownedBoats: [...p.ownedBoats, boatId], activeBoat: boatId }));
    } else {
      updateSave((p) => ({ ...p, activeBoat: boatId }));
    }
    actionsRef.current?.spawnActiveBoat(boatId);
    setModal(null);
  };

  const handleAllocateStat = (stat: keyof BloxFruitsSave['stats']) => {
    if (save.statPoints <= 0) return;
    updateSave((p) => ({ ...p, statPoints: p.statPoints - 1, stats: { ...p.stats, [stat]: p.stats[stat] + 1 } }));
    if (stat === 'defense' || stat === 'melee') actionsRef.current?.healFull();
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e5a85] text-slate-100 select-none">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Instinct blue observation vignette */}
      {instinctOn && (
        <div className="pointer-events-none fixed inset-0 z-10 border-4 border-sky-400/50 shadow-[inset_0_0_90px_rgba(56,189,248,0.28)]" />
      )}

      {/* Damage Popups */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {floatingNums.map((f) => (
          <div key={f.id} className="absolute font-display text-xl font-extrabold drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]" style={{ left: f.x, top: f.y, color: f.color, transform: 'translate(-50%, -100%)' }}>
            {f.text}
          </div>
        ))}
      </div>

      {/* Top-Left Minimal Leave + Status */}
      <div className="pointer-events-auto absolute top-3 left-3 z-20 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onLeave} className="flex items-center gap-1.5 rounded-lg border border-rose-400/60 bg-[#0d1424]/92 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-600 hover:text-white cursor-pointer">
            <LogOut className="h-3.5 w-3.5" />
            Leave
          </button>
          <button type="button" onClick={() => { const n = !muted; soundEngine.muted = n; setMuted(n); }} className="rounded-lg border border-slate-700 bg-[#0d1424]/90 p-1.5 text-slate-200 hover:bg-slate-800 cursor-pointer">
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <div className="rounded-lg border border-slate-700/80 bg-[#0d1424]/90 px-2.5 py-1 text-xs font-bold text-sky-200">
            {islandLabel}
          </div>
        </div>

        {/* Sea 1 / Sea 2 / Sea 3 Switcher */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#0a1220]/90 p-1 w-fit">
          {([1, 2, 3] as const).map((seaNum) => {
            const info = SEA_INFO[seaNum];
            const isSel = activeSea === seaNum;
            return (
              <button
                key={seaNum}
                type="button"
                onClick={() => {
                  if (seaNum === activeSea) return;
                  const first = getIslandsForSea(seaNum)[0];
                  updateSave((p) => ({ ...p, currentSea: seaNum, spawnIsland: first.id }));
                  pushToast(`Entered ${info.name} (${info.levelRange})!`, info.accent);
                }}
                className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition-colors cursor-pointer ${
                  isSel ? 'text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'
                }`}
                style={isSel ? { backgroundColor: info.accent } : undefined}
                title={`${info.name} · ${info.levelRange}`}
              >
                Sea {seaNum}
              </button>
            );
          })}
          <span className="px-1.5 text-[9px] font-bold text-slate-400">{seaInfo.levelRange}</span>
        </div>

        <div className="w-[252px] rounded-xl border border-slate-700/80 bg-[#0a1220]/90 p-2.5 text-xs shadow-lg">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-display text-sm font-extrabold text-white">LV. {save.level}</span>
            <span className="flex items-center gap-1 font-mono-tabular font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />${save.beli.toLocaleString()}
            </span>
          </div>
          <div className="mb-1 h-2.5 w-full overflow-hidden rounded bg-slate-900">
            <div className="h-full bg-emerald-500" style={{ width: `${Math.max(0, (hp / Math.max(1, maxHp)) * 100)}%` }} />
          </div>
          <div className="mb-1 h-2 w-full overflow-hidden rounded bg-slate-900">
            <div className="h-full bg-sky-400" style={{ width: `${Math.max(0, (energy / Math.max(1, maxEnergy)) * 100)}%` }} />
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded bg-slate-900">
            <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (save.xp / neededXp) * 100)}%` }} />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-300">
            <span className="font-bold" style={{ color: currentRace.color }}>{currentRace.name}</span>
            <span className="font-bold text-purple-300">ƒ {save.fragments}</span>
            <span className="font-bold text-rose-300">{getBountyTitle(save.bounty)}</span>
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
            <span>Bounty: ${save.bounty.toLocaleString()}</span>
            <span>{currentSword.name} · {currentStyle.name}</span>
          </div>
        </div>

        {save.activeQuest ? (
          <div className="pointer-events-auto w-[258px] rounded-xl border border-amber-400/60 bg-[#0a1220]/92 px-3 py-2 text-[11px] shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <div className="font-extrabold text-amber-300 truncate">QUEST: {save.activeQuest.targetName}</div>
              <button
                type="button"
                onClick={() => updateSave((p) => ({ ...p, activeQuest: null }))}
                className="text-[10px] font-bold text-slate-400 hover:text-rose-300 cursor-pointer"
                title="Abandon Quest"
              >
                Abandon
              </button>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-slate-200">
              <span className="font-bold">{save.activeQuest.progress} / {save.activeQuest.goal}</span>
              <span>
                +{save.activeQuest.rewardXp.toLocaleString()} XP · +${save.activeQuest.rewardBeli.toLocaleString()}
                {save.activeQuest.rewardFragments ? ` · +${save.activeQuest.rewardFragments}ƒ` : ''}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-slate-900">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${Math.min(100, (save.activeQuest.progress / Math.max(1, save.activeQuest.goal)) * 100)}%` }}
              />
            </div>
            {save.activeQuest.islandId !== 'sea' && (
              <button
                type="button"
                onClick={() => actionsRef.current?.teleportToIsland(save.activeQuest!.islandId)}
                className="mt-1.5 w-full rounded bg-sky-500/20 py-0.5 text-[10px] font-bold text-sky-300 hover:bg-sky-500/35 cursor-pointer"
              >
                Sail To Target Island
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => { setQuestNpcIsland(ISLANDS.find((i) => i.recommendedLevel <= save.level) ?? ISLANDS[0]); setModal('quest'); }}
            className="pointer-events-auto flex w-[258px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-[#0a1220]/90 px-3 py-1.5 text-xs font-extrabold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
          >
            <ScrollText className="h-3.5 w-3.5" />
            Open Quest Board
          </button>
        )}
      </div>

      {/* Sea Beast Boss Bar when near */}
      {seaBeastHpPct !== null && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-20 w-[300px] -translate-x-1/2 rounded-xl border border-sky-400/60 bg-[#081524]/92 px-3 py-2 text-center shadow-xl">
          <div className="font-display text-sm font-extrabold tracking-wide text-sky-300">SEA BEAST</div>
          <div className="mt-1 h-2.5 w-full overflow-hidden rounded bg-slate-900">
            <div className="h-full bg-sky-400" style={{ width: `${Math.max(0, seaBeastHpPct)}%` }} />
          </div>
        </div>
      )}

      {/* Top-Right Compact Minimap + Compass + Quests */}
      <div className="pointer-events-auto absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5">
        <div className="overflow-hidden rounded-xl border border-sky-300/40 bg-[#063d61] shadow-lg">
          <canvas ref={minimapRef} width={132} height={132} className="block" />
        </div>
        <button type="button" onClick={() => setModal('quest')} className="flex w-[132px] items-center justify-center gap-1 rounded-lg border border-amber-400/60 bg-amber-500/90 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer">
          <ScrollText className="h-3.5 w-3.5" />
          Quest Board
        </button>
        <button type="button" onClick={() => setModal('guide')} className="flex w-[132px] items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#0a1220]/90 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-slate-800 cursor-pointer">
          <Compass className="h-3.5 w-3.5" />
          Islands & Fruits
        </button>
      </div>

      {toast && (
        <div className="pointer-events-none absolute top-16 left-1/2 z-30 -translate-x-1/2 rounded-lg border border-slate-700 bg-[#090f1d]/95 px-4 py-1.5 text-sm font-extrabold shadow-xl" style={{ color: toast.color }}>
          {toast.text}
        </div>
      )}

      {transformTimer > 0 && (
        <div
          className="pointer-events-auto absolute top-28 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border bg-[#0c1020]/94 px-3.5 py-1.5 text-xs font-extrabold shadow-xl"
          style={{
            borderColor: (activeBeastId && BEAST_FORM_INFO[activeBeastId]?.color) ?? '#f59e0b',
            color: (activeBeastId && BEAST_FORM_INFO[activeBeastId]?.accent) ?? '#fcd34d',
          }}
        >
          <span>
            {activeBeastId && BEAST_FORM_INFO[activeBeastId]
              ? `${BEAST_FORM_INFO[activeBeastId].label.toUpperCase()} FORM · ${transformTimer.toFixed(1)}s`
              : `AWAKENED FORM · ${transformTimer.toFixed(1)}s`}
          </span>
          <button
            type="button"
            onClick={() => actionsRef.current?.toggleBeastForm(false)}
            className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-rose-500/80 cursor-pointer"
          >
            Exit
          </button>
        </div>
      )}

      {promptText && !modal && (
        <div className="pointer-events-auto absolute bottom-28 left-1/2 z-20 -translate-x-1/2">
          <button type="button" onClick={() => actionsRef.current?.triggerInteract()} className="rounded-lg border border-amber-300/70 bg-[#0b1324]/95 px-4 py-1.5 text-xs font-extrabold text-amber-200 shadow-lg hover:bg-amber-500 hover:text-slate-950 cursor-pointer">
            {promptText}
          </button>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex max-w-[97vw] -translate-x-1/2 flex-col items-center">
        <button type="button" onClick={() => setHudExpanded((v) => !v)} className="mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700 bg-[#0a1220]/90 px-3 py-0.5 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer">
          {hudExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {hudExpanded ? 'Hide Controls' : 'Show Controls'}
        </button>

        {hudExpanded && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-700/90 bg-[#0a1220]/94 px-3 py-2 shadow-2xl">
            {/* Equipped Authentic Blox Fruit Slot */}
            <button type="button" onClick={() => setModal('inventory')} className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-2 py-1 hover:border-sky-400 cursor-pointer">
              {equippedFruit ? (
                <>
                  <FruitArtwork fruit={equippedFruit} size={36} />
                  <div className="text-left leading-tight">
                    <div className="text-[11px] font-extrabold text-white">
                      {equippedFruit.name}{equippedAwakeningBoosts.isFullyAwakened ? ' V2' : ''}
                    </div>
                    <div className="text-[9px] font-bold" style={{ color: RARITY_COLORS[equippedFruit.rarity].text }}>
                      {equippedFruit.rarity} · M.{fruitMastery}
                    </div>
                  </div>
                </>
              ) : (
                <span className="text-[11px] font-bold text-slate-400">No Fruit</span>
              )}
            </button>

            <button type="button" onClick={() => actionsRef.current?.triggerM1()} className="flex h-11 w-11 flex-col items-center justify-center rounded-xl border border-slate-600 bg-slate-800 text-xs font-extrabold text-white hover:bg-slate-700 cursor-pointer">
              <Swords className="h-3.5 w-3.5 text-amber-300" />
              <span className="text-[9px]">M1/F</span>
            </button>

            {([0, 1, 2, 3] as const).map((idx) => {
              const sk = equippedFruit?.skills[idx];
              const cd = cooldowns[idx];
              return (
                <button key={idx} type="button" onClick={() => actionsRef.current?.triggerSkill(idx)} className="relative flex h-11 min-w-[66px] flex-col items-center justify-center overflow-hidden rounded-xl border px-2 text-center cursor-pointer" style={{ backgroundColor: sk ? '#0f172a' : '#090d16', borderColor: sk && cd <= 0 ? sk.color : '#334155', opacity: cd > 0 ? 0.65 : 1 }}>
                  <span className="text-[10px] font-extrabold" style={{ color: sk?.color ?? '#64748b' }}>{['Z', 'X', 'C', 'V'][idx]}</span>
                  <span className="max-w-[72px] truncate text-[9px] font-semibold text-slate-200">{cd > 0 ? `${cd.toFixed(1)}s` : sk?.name ?? 'Empty'}</span>
                </button>
              );
            })}

            {equippedFruit?.type === 'Beast' && BEAST_FORM_INFO[equippedFruit.id] && (
              <button
                type="button"
                onClick={() => actionsRef.current?.toggleBeastForm()}
                className="flex h-11 flex-col items-center justify-center rounded-xl border px-2.5 text-[9px] font-extrabold cursor-pointer shadow-lg"
                style={{
                  borderColor: transformTimer > 0 ? '#ffffff' : BEAST_FORM_INFO[equippedFruit.id].color,
                  backgroundColor: transformTimer > 0 ? BEAST_FORM_INFO[equippedFruit.id].color : '#1e1b4b',
                  color: transformTimer > 0 ? '#020617' : BEAST_FORM_INFO[equippedFruit.id].accent,
                }}
                title={`Toggle ${BEAST_FORM_INFO[equippedFruit.id].label} 3D Transformation [B]`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {transformTimer > 0 ? 'Exit [B]' : 'Beast [B]'}
              </button>
            )}
            <button type="button" onClick={() => actionsRef.current?.toggleAura()} className={`flex h-11 flex-col items-center justify-center rounded-xl border px-2 text-[9px] font-bold cursor-pointer ${auraOn ? 'border-purple-400 bg-purple-700/80 text-white' : 'border-slate-700 bg-slate-900 text-purple-300'}`}>
              <Zap className="h-3.5 w-3.5" />Aura [J]
            </button>
            <button type="button" onClick={() => actionsRef.current?.toggleInstinct()} className={`flex h-11 flex-col items-center justify-center rounded-xl border px-2 text-[9px] font-bold cursor-pointer ${instinctOn ? 'border-sky-400 bg-sky-700/80 text-white' : 'border-slate-700 bg-slate-900 text-sky-300'}`}>
              <Eye className="h-3.5 w-3.5" />Ken ({instinctDodges})
            </button>

            <div className="h-7 w-px bg-slate-700/80" />

            <button
              type="button"
              onClick={() => setModal('beasts')}
              className="flex h-11 flex-col items-center justify-center rounded-xl border border-amber-400/70 bg-amber-950/75 px-2.5 text-[9px] font-extrabold text-amber-200 hover:bg-amber-800/80 cursor-pointer"
              title={`Browse & Transform into All ${beastCount} Beast Fruit Forms`}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Beasts ({beastCount})
            </button>
            <button
              type="button"
              onClick={() => setModal('awakening')}
              className={`flex h-11 flex-col items-center justify-center rounded-xl border px-2.5 text-[9px] font-extrabold cursor-pointer ${
                hasAffordableAwakening
                  ? 'border-fuchsia-300 bg-fuchsia-600/80 text-white shadow-[0_0_16px_rgba(217,70,239,0.55)]'
                  : 'border-fuchsia-500/50 bg-fuchsia-950/60 text-fuchsia-200 hover:bg-fuchsia-900/70'
              }`}
              title="Open Fruit Awakening Skill Tree"
            >
              <Crown className="h-3.5 w-3.5" />
              Awaken
            </button>
            <button type="button" onClick={() => setModal('dealer')} className="flex h-11 flex-col items-center justify-center rounded-xl border border-purple-500/60 bg-purple-950/70 px-2.5 text-[9px] font-bold text-purple-200 hover:bg-purple-800/80 cursor-pointer"><Sparkles className="h-3.5 w-3.5" />Fruits</button>
            <button type="button" onClick={() => setModal('swords')} className="flex h-11 flex-col items-center justify-center rounded-xl border border-slate-600 bg-slate-800 px-2 text-[9px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"><Sword className="h-3.5 w-3.5" />Swords</button>
            <button type="button" onClick={() => setModal('styles')} className="flex h-11 flex-col items-center justify-center rounded-xl border border-orange-500/50 bg-orange-950/60 px-2 text-[9px] font-bold text-orange-200 hover:bg-orange-900/70 cursor-pointer"><Flame className="h-3.5 w-3.5" />Styles</button>
            <button type="button" onClick={() => setModal('race')} className="flex h-11 flex-col items-center justify-center rounded-xl border border-rose-500/50 bg-rose-950/60 px-2 text-[9px] font-bold text-rose-200 hover:bg-rose-900/70 cursor-pointer"><Dna className="h-3.5 w-3.5" />Race</button>
            <button type="button" onClick={() => setModal('boats')} className="flex h-11 flex-col items-center justify-center rounded-xl border border-sky-500/50 bg-sky-950/60 px-2 text-[9px] font-bold text-sky-200 hover:bg-sky-900/70 cursor-pointer"><Anchor className="h-3.5 w-3.5" />{inBoat ? 'Exit' : 'Boat'}</button>
            <button type="button" onClick={() => setModal('inventory')} className="flex h-11 flex-col items-center justify-center rounded-xl border border-slate-600 bg-slate-800 px-2 text-[9px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"><Backpack className="h-3.5 w-3.5" />Bag ({save.storedFruits.length})</button>
            <button type="button" onClick={() => setModal('stats')} className="flex h-11 flex-col items-center justify-center rounded-xl border border-amber-500/50 bg-amber-950/60 px-2 text-[9px] font-bold text-amber-200 hover:bg-amber-900/70 cursor-pointer"><Shield className="h-3.5 w-3.5" />Stats{save.statPoints > 0 ? `(${save.statPoints})` : ''}</button>
            <button type="button" onClick={() => setModal('shop')} className="flex h-11 flex-col items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-2 text-[9px] font-bold text-emerald-200 hover:bg-emerald-900/70 cursor-pointer"><Gift className="h-3.5 w-3.5" />Gear/Codes</button>
          </div>
        )}
      </div>

      {/* ── MODALS ── */}
      {modal === 'awakening' && (
        <FruitAwakeningModal
          equippedFruitId={save.equippedFruit}
          storedFruitIds={save.storedFruits}
          fragments={save.fragments}
          awakenedNodes={save.awakenedNodes}
          onUnlockNode={handleUnlockAwakeningNode}
          onResetFruit={handleResetFruitAwakening}
          onClose={() => setModal(null)}
        />
      )}

      {modal && modal !== 'awakening' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
          <div className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0d1424] p-5 shadow-2xl">
            <button type="button" onClick={() => { setModal(null); setRolledFruit(null); }} className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"><X className="h-5 w-5" /></button>

            {modal === 'dealer' && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between pr-8">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-purple-300">BLOX FRUIT DEALER</h2>
                    <p className="text-xs text-slate-400">Balance: <strong className="text-amber-300">${save.beli.toLocaleString()} Beli</strong> · All {BLOX_FRUITS.length} authentic fruits</p>
                  </div>
                  <div className="flex gap-1 rounded-lg bg-slate-950 p-1 text-xs">
                    <button type="button" onClick={() => setDealerTab('gacha')} className={`rounded px-3 py-1 font-bold cursor-pointer ${dealerTab === 'gacha' ? 'bg-purple-600 text-white' : 'text-slate-400'}`}>Gacha Roll</button>
                    <button type="button" onClick={() => setDealerTab('stock')} className={`rounded px-3 py-1 font-bold cursor-pointer ${dealerTab === 'stock' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'}`}>Stock Shop</button>
                  </div>
                </div>

                {dealerTab === 'gacha' ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-700 bg-[#070b15] p-6">
                    {rolling ? (
                      <div className="flex flex-col items-center gap-2 py-4">
                        <RotateCcw className="h-10 w-10 animate-spin text-purple-400" />
                        <div className="font-display text-lg font-bold text-purple-200">Spinning Fruit...</div>
                      </div>
                    ) : rolledFruit ? (
                      <div className="flex flex-col items-center gap-3 text-center">
                        <FruitArtwork fruit={rolledFruit} size={108} />
                        <div>
                          <div className="text-xs font-bold uppercase tracking-widest" style={{ color: RARITY_COLORS[rolledFruit.rarity].text }}>{rolledFruit.rarity} · {rolledFruit.type}</div>
                          <h3 className="font-display text-3xl font-extrabold text-white">{rolledFruit.name}</h3>
                          <p className="mt-1 text-xs text-slate-300">{rolledFruit.skills.map((s) => `${s.key}: ${s.name}`).join(' · ')}</p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button type="button" onClick={() => handleEatFruit(rolledFruit)} className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer">Eat Now</button>
                          <button type="button" onClick={() => handleStoreFruit(rolledFruit)} className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-sky-400 cursor-pointer">Store in Bag</button>
                          <button type="button" onClick={handleRollFruit} className="rounded-lg border border-purple-400 px-4 py-2 text-xs font-bold text-purple-200 hover:bg-purple-900/60 cursor-pointer">Roll Again (${rollCost.toLocaleString()})</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-3 py-2 text-center">
                        <div className="flex gap-2">
                          <FruitArtwork fruit={FRUIT_BY_ID['east-dragon']} size={60} />
                          <FruitArtwork fruit={FRUIT_BY_ID.kitsune} size={60} />
                          <FruitArtwork fruit={FRUIT_BY_ID.dough} size={60} />
                          <FruitArtwork fruit={FRUIT_BY_ID.buddha} size={60} />
                        </div>
                        <div className="text-xs text-slate-300">Roll for Mythical Dragon, Kitsune, Leopard, Gas, Dough, Yeti & all {BLOX_FRUITS.length} fruits!</div>
                        <button type="button" onClick={handleRollFruit} className="rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-lg hover:brightness-110 cursor-pointer">
                          Roll Random Fruit — ${rollCost.toLocaleString()} Beli
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {getDealerStock().map((f) => (
                      <div key={f.id} className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 p-2.5">
                        <FruitArtwork fruit={f} size={56} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-bold text-white">{f.name}</div>
                          <div className="text-[10px] font-bold" style={{ color: RARITY_COLORS[f.rarity].text }}>{f.rarity} · ${f.stockPrice.toLocaleString()}</div>
                        </div>
                        <button type="button" onClick={() => handleBuyStockFruit(f)} className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer">Buy</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {modal === 'inventory' && (
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-2xl font-extrabold text-white">FRUIT STORAGE ({save.storedFruits.length})</h2>
                {equippedFruit && (
                  <div className="flex items-center gap-3 rounded-xl border border-amber-400/50 bg-slate-900 p-3">
                    <FruitArtwork fruit={equippedFruit} size={64} />
                    <div className="flex-1">
                      <div className="text-xs font-bold text-amber-300">EQUIPPED · MASTERY {fruitMastery} · {equippedAwakenedIds.length}/{AWAKENING_SKILL_TREE.length} AWAKENED</div>
                      <div className="font-display text-xl font-extrabold text-white">{equippedFruit.name}</div>
                      <div className="text-[11px] text-slate-300">{equippedFruit.skills.map((s) => `[${s.key}] ${s.name}`).join(' · ')}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModal('awakening')}
                      className="rounded-lg bg-fuchsia-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-fuchsia-400 cursor-pointer"
                    >
                      Skill Tree
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {save.storedFruits.map((fid, i) => {
                    const f = FRUIT_BY_ID[fid];
                    if (!f) return null;
                    return (
                      <div key={`${fid}-${i}`} className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900 p-2.5">
                        <FruitArtwork fruit={f} size={48} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold text-white">{f.name}</div>
                          <div className="text-[10px] font-bold" style={{ color: RARITY_COLORS[f.rarity].text }}>{f.rarity}</div>
                        </div>
                        <button type="button" onClick={() => handleEatFruit(f)} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer">Eat</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {modal === 'swords' && (
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-2xl font-extrabold text-rose-300">SWORD DEALER</h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SWORDS.map((sw) => {
                    const owned = save.ownedSwords.includes(sw.id);
                    const eq = save.equippedSword === sw.id;
                    return (
                      <div key={sw.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs">
                        <div>
                          <div className="font-bold text-white">{sw.name}</div>
                          <div className="text-[10px]" style={{ color: RARITY_COLORS[sw.rarity].text }}>+{sw.damageBonus} DMG · {sw.desc}</div>
                        </div>
                        <button type="button" onClick={() => handleEquipSword(sw.id)} className={`rounded-lg px-3 py-1.5 font-extrabold cursor-pointer ${eq ? 'bg-emerald-500 text-slate-950' : 'bg-sky-500 text-slate-950'}`}>
                          {eq ? 'Equipped' : owned ? 'Equip' : `$${sw.price.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {modal === 'styles' && (
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-2xl font-extrabold text-orange-300">FIGHTING STYLES</h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {FIGHTING_STYLES.map((st) => {
                    const owned = save.ownedStyles.includes(st.id);
                    const eq = save.equippedStyle === st.id;
                    return (
                      <div key={st.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs">
                        <div>
                          <div className="font-bold" style={{ color: st.color }}>{st.name}</div>
                          <div className="text-[10px] text-slate-300">{st.desc}</div>
                        </div>
                        <button type="button" onClick={() => handleEquipStyle(st.id)} className={`rounded-lg px-3 py-1.5 font-extrabold cursor-pointer ${eq ? 'bg-emerald-500 text-slate-950' : 'bg-orange-400 text-slate-950'}`}>
                          {eq ? 'Active' : owned ? 'Use' : `$${st.price.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {modal === 'race' && (
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-2xl font-extrabold text-rose-300">RACES & AWAKENING</h2>
                <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 p-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Current Race</div>
                    <div className="font-display text-2xl font-extrabold" style={{ color: currentRace.color }}>{currentRace.name}</div>
                    <div className="text-xs text-slate-300">{currentRace.buffs}</div>
                  </div>
                  <button type="button" onClick={handleRollRace} className="rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-rose-400 cursor-pointer">
                    Roll Race (${RACE_ROLL_COST.toLocaleString()})
                  </button>
                </div>
                {raceFlash && <div className="rounded-lg border border-amber-400/50 bg-amber-950/40 px-3 py-1.5 text-xs font-bold text-amber-200">Rolled: {raceFlash}</div>}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {RACES.map((r) => (
                    <div key={r.id} className="rounded-xl border p-2.5 text-xs" style={{ borderColor: save.race === r.id ? r.color : '#334155', backgroundColor: save.race === r.id ? '#172036' : '#0b1020' }}>
                      <div className="flex items-center justify-between"><span className="font-bold" style={{ color: r.color }}>{r.name}</span><span className="text-[10px] text-slate-400">{r.rarity}</span></div>
                      <div className="mt-0.5 text-slate-300">{r.buffs}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {modal === 'boats' && (
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-2xl font-extrabold text-sky-300">BOAT DEALER</h2>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {BOATS.map((b) => {
                    const owned = save.ownedBoats.includes(b.id);
                    return (
                      <div key={b.id} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs">
                        <div>
                          <div className="flex items-center justify-between"><span className="font-display text-lg font-extrabold text-white">{b.name}</span><span className="font-mono-tabular font-bold text-amber-300">{owned ? 'OWNED' : `$${b.price.toLocaleString()}`}</span></div>
                          <div className="text-slate-400">{b.desc} · {b.speed} knots</div>
                        </div>
                        <button type="button" onClick={() => handleBuyOrSpawnBoat(b.id)} className="rounded-lg bg-sky-500 py-2 font-extrabold text-slate-950 hover:bg-sky-400 cursor-pointer">
                          {owned ? 'Spawn & Board Ship' : `Buy & Sail ($${b.price.toLocaleString()})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {modal === 'stats' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between pr-8">
                  <h2 className="font-display text-2xl font-extrabold text-amber-300">CHARACTER STATS</h2>
                  <span className="text-xs font-bold text-emerald-300">Points: {save.statPoints}</span>
                </div>
                {([
                  ['melee', 'Melee (Energy + Punch)', '#38bdf8'],
                  ['defense', 'Defense (Max Health)', '#4ade80'],
                  ['sword', 'Sword (Blade DMG)', '#facc15'],
                  ['fruit', 'Blox Fruit (Z/X/C/V DMG)', '#c084fc'],
                ] as const).map(([key, label, col]) => (
                  <div key={key} className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5">
                    <div><div className="text-sm font-bold text-white">{label}</div><div className="font-mono-tabular text-xs" style={{ color: col }}>Lv. {save.stats[key]}</div></div>
                    <button type="button" disabled={save.statPoints <= 0} onClick={() => handleAllocateStat(key)} className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:opacity-35 cursor-pointer"><Plus className="h-3.5 w-3.5" /> Add</button>
                  </div>
                ))}
              </div>
            )}

            {modal === 'shop' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-emerald-300 flex items-center gap-2"><Crown className="h-6 w-6 text-amber-400" /> ACCESSORIES & CODES</h2>
                  <p className="text-xs text-slate-400">Equip visible 3D capes, shades, and hats + redeem codes for free Beli & Fragments!</p>
                </div>
                <div className="flex gap-2">
                  <input value={codeInput} onChange={(e) => setCodeInput(e.target.value)} placeholder="Try: KITSUNE, DRAGON2026, BLOXKING" className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                  <button type="button" onClick={handleRedeemCode} className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer">Redeem</button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ACCESSORIES.map((acc) => {
                    const owned = save.ownedAccessories.includes(acc.id);
                    const eq = save.equippedAccessory === acc.id;
                    return (
                      <div key={acc.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs">
                        <div>
                          <div className="font-bold text-white">{acc.name}</div>
                          <div className="text-[10px] text-slate-300">+{acc.hpBonus} HP · {acc.desc}</div>
                        </div>
                        <button type="button" onClick={() => handleEquipAccessory(acc.id)} className={`rounded-lg px-3 py-1.5 font-extrabold cursor-pointer ${eq ? 'bg-emerald-500 text-slate-950' : 'bg-amber-400 text-slate-950'}`}>
                          {eq ? 'Remove' : owned ? 'Wear' : `$${acc.price.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {modal === 'quest' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-amber-300">QUEST BOARD</h2>
                  <p className="text-xs text-slate-400">Accept island hunts, boss bounties, treasure quests, or the Sea Beast hunt to earn XP, Beli & Fragments.</p>
                </div>

                {/* Featured Current Island Quest */}
                <div className="rounded-xl border border-amber-400/60 bg-amber-950/25 p-3.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-extrabold tracking-wider text-amber-300">FEATURED · {questNpcIsland.name.toUpperCase()}</div>
                      <div className="font-bold text-white">Defeat {questNpcIsland.questKills} {questNpcIsland.enemy.name}s ({questNpcIsland.levelRange})</div>
                      <div className="mt-0.5 text-xs text-slate-300">Reward: <strong className="text-sky-300">+{questNpcIsland.questRewardXp.toLocaleString()} XP</strong> · <strong className="text-amber-300">+${questNpcIsland.questRewardBeli.toLocaleString()}</strong> · <strong className="text-purple-300">+35ƒ</strong></div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateSave((p) => ({
                          ...p,
                          activeQuest: {
                            islandId: questNpcIsland.id,
                            targetName: questNpcIsland.enemy.name,
                            kind: 'kill',
                            progress: 0,
                            goal: questNpcIsland.questKills,
                            rewardXp: questNpcIsland.questRewardXp,
                            rewardBeli: questNpcIsland.questRewardBeli,
                            rewardFragments: 35,
                          },
                        }));
                        setModal(null);
                        pushToast('Quest Accepted!', '#facc15');
                      }}
                      className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      Accept
                    </button>
                  </div>
                </div>

                {/* Special Sea & Treasure Quests */}
                <div>
                  <h3 className="mb-1.5 text-xs font-extrabold tracking-wider text-sky-300">SPECIAL SEA & TREASURE QUESTS</h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {SPECIAL_QUESTS.map((sq) => (
                      <div key={sq.id} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs">
                        <div>
                          <div className="font-extrabold text-white">{sq.title}</div>
                          <div className="text-[11px] text-slate-400">{sq.desc}</div>
                          <div className="mt-1 text-[10px] text-slate-300">+{sq.rewardXp.toLocaleString()} XP · +${sq.rewardBeli.toLocaleString()} · <span className="text-purple-300">+{sq.rewardFragments}ƒ</span></div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            updateSave((p) => ({
                              ...p,
                              activeQuest: {
                                islandId: 'sea',
                                targetName: sq.targetName,
                                kind: sq.kind,
                                progress: 0,
                                goal: sq.goal,
                                rewardXp: sq.rewardXp,
                                rewardBeli: sq.rewardBeli,
                                rewardFragments: sq.rewardFragments,
                              },
                            }));
                            setModal(null);
                            pushToast(`Accepted: ${sq.title}!`, '#38bdf8');
                          }}
                          className="rounded-lg bg-sky-500 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-sky-400 cursor-pointer"
                        >
                          Accept Special Quest
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* All Island Quests & Boss Bounties */}
                <div>
                  <h3 className="mb-1.5 text-xs font-extrabold tracking-wider text-emerald-300">ALL ISLAND & BOSS QUESTS</h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {ISLANDS.map((isl) => (
                      <div key={isl.id} className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-white">
                              <span className="mr-1 rounded px-1 py-0.5 text-[9px] font-black text-slate-950" style={{ backgroundColor: SEA_INFO[isl.sea ?? 1].accent }}>S{isl.sea ?? 1}</span>
                              {isl.name} <span className="text-[10px] text-slate-400">({isl.levelRange})</span>
                            </div>
                            <div className="text-[10px] text-slate-300">{isl.questKills}× {isl.enemy.name} · +${isl.questRewardBeli.toLocaleString()} · +35ƒ</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => { actionsRef.current?.teleportToIsland(isl.id); setModal(null); }}
                            className="rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300 hover:bg-sky-500/30 cursor-pointer"
                          >
                            Sail To
                          </button>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              updateSave((p) => ({
                                ...p,
                                activeQuest: {
                                  islandId: isl.id,
                                  targetName: isl.enemy.name,
                                  kind: 'kill',
                                  progress: 0,
                                  goal: isl.questKills,
                                  rewardXp: isl.questRewardXp,
                                  rewardBeli: isl.questRewardBeli,
                                  rewardFragments: 35,
                                },
                              }));
                              setModal(null);
                              pushToast(`${isl.name} Quest Accepted!`, '#facc15');
                            }}
                            className="flex-1 rounded-lg bg-amber-400 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
                          >
                            Take Quest
                          </button>
                          {isl.boss && (
                            <button
                              type="button"
                              onClick={() => {
                                updateSave((p) => ({
                                  ...p,
                                  activeQuest: {
                                    islandId: isl.id,
                                    targetName: isl.boss!.name,
                                    kind: 'boss',
                                    progress: 0,
                                    goal: 1,
                                    rewardXp: isl.boss!.xp * 2,
                                    rewardBeli: isl.boss!.beli * 2,
                                    rewardFragments: 95,
                                  },
                                }));
                                setModal(null);
                                pushToast(`Boss Hunt: ${isl.boss!.name}!`, '#fb7185');
                              }}
                              className="flex-1 rounded-lg bg-rose-500 py-1 text-[11px] font-extrabold text-white hover:bg-rose-400 cursor-pointer"
                            >
                              Boss Hunt
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {modal === 'beasts' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-amber-300">ALL {beastCount} BEAST TRANSFORMATIONS</h2>
                  <p className="text-xs text-slate-400">Pick any Beast Fruit below to equip it and immediately trigger its 3D transformation (press <strong className="text-white">B</strong> or <strong className="text-white">V</strong> anytime to toggle).</p>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {BLOX_FRUITS.filter((f) => f.type === 'Beast' && BEAST_FORM_INFO[f.id]).map((f) => {
                    const info = BEAST_FORM_INFO[f.id];
                    const isActive = activeBeastId === f.id && transformTimer > 0;
                    const isEquipped = save.equippedFruit === f.id;
                    return (
                      <div
                        key={f.id}
                        className="flex items-center gap-3 rounded-xl border bg-slate-900/90 p-2.5"
                        style={{ borderColor: isActive ? '#ffffff' : isEquipped ? info.color : '#334155' }}
                      >
                        <FruitArtwork fruit={f} size={48} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-extrabold text-sm text-white">{info.label}</div>
                          <div className="truncate text-[10px] font-bold" style={{ color: info.accent }}>{f.name} · {f.rarity}</div>
                          <div className="truncate text-[10px] text-slate-400">{info.powerText}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            updateSave((p) => ({
                              ...p,
                              equippedFruit: f.id,
                              storedFruits: p.storedFruits.includes(f.id) ? p.storedFruits : p.storedFruits,
                            }));
                            actionsRef.current?.syncFruitPedestals();
                            window.setTimeout(() => actionsRef.current?.toggleBeastForm(true), 20);
                            setModal(null);
                          }}
                          className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 hover:brightness-110 cursor-pointer"
                          style={{ backgroundColor: info.color }}
                        >
                          {isActive ? 'Active' : 'Transform'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {modal === 'guide' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-sky-300">3 SEAS ({ISLANDS.length} ISLANDS) & ALL {BLOX_FRUITS.length} FRUITS</h2>
                  <p className="text-xs text-slate-400">Switch Seas anytime · WASD move/sail · Right-drag camera · Space jump · E interact · F/Click M1 · Z/X/C/V Fruit skills · B Beast Form</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {([1, 2, 3] as const).map((seaNum) => {
                    const info = SEA_INFO[seaNum];
                    const isSel = activeSea === seaNum;
                    return (
                      <button
                        key={seaNum}
                        type="button"
                        onClick={() => {
                          const first = getIslandsForSea(seaNum)[0];
                          updateSave((p) => ({ ...p, currentSea: seaNum, spawnIsland: first.id }));
                          setModal(null);
                          pushToast(`Entered ${info.name}!`, info.accent);
                        }}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold cursor-pointer ${isSel ? 'border-white text-slate-950' : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'}`}
                        style={isSel ? { backgroundColor: info.accent } : undefined}
                      >
                        Sea {seaNum}: {info.name} ({info.levelRange})
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ISLANDS.map((isl) => (
                    <div key={isl.id} className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs">
                      <div>
                        <div className="font-bold text-white">
                          <span className="mr-1 rounded px-1 py-0.5 text-[9px] font-black text-slate-950" style={{ backgroundColor: SEA_INFO[isl.sea ?? 1].accent }}>S{isl.sea ?? 1}</span>
                          {isl.name}
                        </div>
                        <div className="text-[10px] text-slate-400">{isl.levelRange}{isl.boss ? ` · Boss: ${isl.boss.name}` : ''}</div>
                      </div>
                      <button type="button" onClick={() => { actionsRef.current?.teleportToIsland(isl.id); setModal(null); }} className="rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400 cursor-pointer">Sail To</button>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {BLOX_FRUITS.map((f) => (
                    <div key={f.id} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-1.5">
                      <FruitArtwork fruit={f} size={36} />
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-white">{f.name}</div>
                        <div className="text-[9px]" style={{ color: RARITY_COLORS[f.rarity].text }}>{f.rarity}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
