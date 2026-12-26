import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Coins,
  Dices,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { loadEconomyState, saveEconomyState } from '../../game/economy';
import {
  BEY_CATALOG,
  BEY_RARITY_META,
  BEY_SPIN_COST_FIVE,
  BEY_SPIN_COST_SINGLE,
  BeyBladeSpec,
  BeyCollectionState,
  getBeyById,
  loadBeyCollection,
  rollBeyBlade,
  saveBeyCollection,
} from './beyReyvlesData';
import { MiniGameScores, saveMiniGameScores } from './scores';

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

type MatchPhase = 'MENU' | 'LAUNCH' | 'BATTLE' | 'ROUND_END' | 'RESULT';

interface HudData {
  playerPts: number;
  aiPts: number;
  countdownLabel: string;
  launchPower: number;
  pRpm: number;
  aiRpm: number;
  pBurst: number;
  aiBurst: number;
  boostCd: number;
  specialCd: number;
  clashes: number;
  callout: string;
  calloutColor: string;
  roundBanner: string;
  lastReward: number;
  playerWon: boolean;
  enemyName: string;
  enemyColor: string;
  cameraMode: 'bey' | 'arena';
}

const STADIUM_R = 8.4;
const POCKET_ANGLES = [0.55, 2.65, 4.75];
const WIN_POINTS = 3;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function stadiumHeight(r: number): number {
  const n = Math.min(1, r / STADIUM_R);
  return 0.08 + Math.pow(n, 2.15) * 1.65;
}

function playBeySfx(kind: 'count' | 'rip' | 'clang' | 'burst' | 'special' | 'ko' | 'win' | 'roll', muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const w = window as unknown as { __beyAudioCtx?: AudioContext };
    if (!w.__beyAudioCtx) w.__beyAudioCtx = new AudioCtx();
    const ctx = w.__beyAudioCtx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    const tone = (freq: number, endFreq: number, dur: number, type: OscillatorType, gainAmt: number, delay = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + delay + dur);
      gain.gain.setValueAtTime(gainAmt, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    if (kind === 'count') {
      tone(520, 480, 0.12, 'triangle', 0.14);
    } else if (kind === 'rip') {
      tone(220, 1480, 0.32, 'sawtooth', 0.2);
      tone(110, 620, 0.38, 'square', 0.1, 0.04);
    } else if (kind === 'clang') {
      tone(1850, 680, 0.12, 'triangle', 0.16);
      tone(980, 290, 0.14, 'sawtooth', 0.1);
    } else if (kind === 'burst') {
      tone(160, 32, 0.42, 'sawtooth', 0.26);
      tone(1600, 190, 0.36, 'square', 0.14, 0.02);
    } else if (kind === 'special') {
      tone(340, 1180, 0.28, 'sawtooth', 0.16);
      tone(680, 1520, 0.3, 'triangle', 0.13, 0.05);
    } else if (kind === 'ko') {
      tone(240, 65, 0.36, 'sawtooth', 0.22);
    } else if (kind === 'roll') {
      tone(520, 880, 0.09, 'triangle', 0.1);
    } else if (kind === 'win') {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.01, 0.28, 'triangle', 0.14, i * 0.09));
    }
  } catch {
    // ignore audio errors
  }
}

function createStadiumTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, s * 0.5);
  bg.addColorStop(0, '#1e293b');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(0.88, '#09101f');
  bg.addColorStop(1, '#020617');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // Scuffed brushed battle rings
  for (let r = 80; r < s * 0.48; r += 55) {
    ctx.strokeStyle = r % 110 === 0 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(248, 250, 252, 0.14)';
    ctx.lineWidth = r % 110 === 0 ? 5 : 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Center clash crest
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 104, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 120, cy);
  ctx.lineTo(cx + 120, cy);
  ctx.moveTo(cx, cy - 120);
  ctx.lineTo(cx, cy + 120);
  ctx.stroke();

  ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BEY REYVLES', cx, cy - 135);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createBeyMesh(spec: BeyBladeSpec): {
  root: THREE.Group;
  spinner: THREE.Group;
  auraRing: THREE.Mesh;
  parts: THREE.Object3D[];
  rebuild: (next: BeyBladeSpec) => void;
} {
  const root = new THREE.Group();
  const spinner = new THREE.Group();
  root.add(spinner);

  // Soft ground shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Glowing spin aura ring
  const auraMat = new THREE.MeshBasicMaterial({
    color: spec.primaryColor,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.18, 32), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  root.add(auraRing);

  const parts: THREE.Object3D[] = [];

  const build = (s: BeyBladeSpec) => {
    while (spinner.children.length > 0) {
      spinner.remove(spinner.children[0]);
    }
    parts.length = 0;

    const metalMat = new THREE.MeshStandardMaterial({
      color: s.metalColor,
      metalness: 0.92,
      roughness: 0.18,
    });
    const primMat = new THREE.MeshStandardMaterial({
      color: s.primaryColor,
      metalness: 0.35,
      roughness: 0.25,
      emissive: s.primaryColor,
      emissiveIntensity: 0.28,
    });
    const accMat = new THREE.MeshStandardMaterial({
      color: s.accentColor,
      metalness: 0.45,
      roughness: 0.22,
      emissive: s.accentColor,
      emissiveIntensity: 0.45,
    });
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: s.primaryColor,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1,
      transparent: true,
      opacity: 0.85,
    });

    // 1. Performance Driver Tip
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 14), accMat);
    tip.rotation.x = Math.PI;
    tip.position.y = 0.19;
    tip.castShadow = true;

    // 2. Spin Track Core
    const track = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.32, 0.26, 16), metalMat);
    track.position.y = 0.42;

    // 3. Heavy Forged Metal Fusion Ring
    const fusion = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.14, 12, 28), metalMat);
    fusion.rotation.x = Math.PI / 2;
    fusion.position.y = 0.54;
    fusion.castShadow = true;

    // 4. Inner Energy Layer Disc
    const layer = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.58, 0.18, 18), primMat);
    layer.position.y = 0.62;
    layer.castShadow = true;

    // 5. Custom Multi-Wing Blade Fins (depends on spec.wingCount!)
    for (let i = 0; i < s.wingCount; i++) {
      const a = (i / s.wingCount) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.18), i % 2 === 0 ? primMat : accMat);
      fin.position.set(Math.cos(a) * 0.72, 0.62, Math.sin(a) * 0.72);
      fin.rotation.y = -a + 0.38;
      fin.castShadow = true;
      spinner.add(fin);
      parts.push(fin);
    }

    // 6. Clearcoat Bit-Beast Crest Dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
    dome.position.y = 0.68;

    // 7. Crown Lock Bolt
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 6), accMat);
    bolt.position.y = 0.9;

    spinner.add(tip, track, fusion, layer, dome, bolt);
    parts.push(tip, track, fusion, layer, dome, bolt);
    auraMat.color.set(s.primaryColor);
  };

  build(spec);
  return { root, spinner, auraRing, parts, rebuild: build };
}

export function BeyReyvlesGame({ scores, onUpdateScores }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<MatchPhase>('MENU');
  const [muted, setMuted] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [rollOpen, setRollOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'bey' | 'arena'>('bey');
  const [coins, setCoins] = useState<number>(() => loadEconomyState().coins);
  const [collection, setCollection] = useState<BeyCollectionState>(() => loadBeyCollection());
  const [rolling, setRolling] = useState(false);
  const [rollResults, setRollResults] = useState<Array<{ bey: BeyBladeSpec; isDup: boolean; refund: number }>>([]);
  const [rollError, setRollError] = useState('');
  const [webglError, setWebglError] = useState(false);

  const equippedBey = getBeyById(collection.equippedId);
  const equippedRef = useRef<BeyBladeSpec>(equippedBey);
  const phaseRef = useRef<MatchPhase>(phase);
  const mutedRef = useRef(muted);
  const cameraModeRef = useRef<'bey' | 'arena'>(cameraMode);
  const scoresRef = useRef(scores);
  const onUpdateScoresRef = useRef(onUpdateScores);

  useEffect(() => {
    equippedRef.current = equippedBey;
  }, [equippedBey]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);
  useEffect(() => {
    scoresRef.current = scores;
    onUpdateScoresRef.current = onUpdateScores;
  }, [scores, onUpdateScores]);

  const [hud, setHud] = useState<HudData>({
    playerPts: 0,
    aiPts: 0,
    countdownLabel: '3',
    launchPower: 80,
    pRpm: 100,
    aiRpm: 100,
    pBurst: 100,
    aiBurst: 100,
    boostCd: 0,
    specialCd: 0,
    clashes: 0,
    callout: '3... 2... 1... LET IT RIP!',
    calloutColor: '#facc15',
    roundBanner: '',
    lastReward: 0,
    playerWon: false,
    enemyName: 'Crimson Shrine',
    enemyColor: '#dc2626',
    cameraMode: 'bey',
  });

  const inputRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    boostPressed: false,
    specialPressed: false,
    ripPressed: false,
  });

  const gameRef = useRef({
    startMatchReq: false,
    startRoundReq: false,
    enemySpec: BEY_CATALOG[5],
    px: -2.8,
    pz: 2.8,
    pvx: 0,
    pvz: 0,
    pRpm: 100,
    pBurst: 100,
    pSpinAngle: 0,
    pHeading: -Math.PI * 0.25,
    ax: 2.8,
    az: -2.8,
    avx: 0,
    avz: 0,
    aRpm: 100,
    aBurst: 100,
    aSpinAngle: 0,
    playerPts: 0,
    aiPts: 0,
    boostCd: 0,
    specialCd: 0,
    aiSpecialCd: 3.5,
    clashCd: 0,
    clashes: 0,
    hitstop: 0,
    shake: 0,
    countdownTimer: 3.2,
    lastCountBeep: 4,
    launchGauge: 0,
    launchDir: 1,
    callout: '3... 2... 1... LET IT RIP!',
    calloutColor: '#facc15',
    roundBanner: '',
    roundEndTimer: 0,
    burstAnim: 0,
    burstSide: 'none' as 'none' | 'player' | 'ai',
    lastReward: 0,
    hudTimer: 0,
  });

  const startNewMatch = useCallback(() => {
    setRollOpen(false);
    gameRef.current.startMatchReq = true;
    setPhase('LAUNCH');
  }, []);

  const triggerRip = useCallback(() => {
    inputRef.current.ripPressed = true;
  }, []);

  const handleRoll = useCallback(
    (count: 1 | 5) => {
      if (rolling) return;
      const cost = count === 5 ? BEY_SPIN_COST_FIVE : BEY_SPIN_COST_SINGLE;
      const econ = loadEconomyState();
      if (econ.coins < cost) {
        setRollError(`Need ${cost - econ.coins} more Coins! Win battles to earn fast.`);
        return;
      }
      setRollError('');
      setRolling(true);
      playBeySfx('roll', mutedRef.current);

      let workingCoins = econ.coins - cost;
      const unlocked = new Set<string>(collection.unlockedIds);
      const pulls: Array<{ bey: BeyBladeSpec; isDup: boolean; refund: number }> = [];

      for (let i = 0; i < count; i++) {
        let pulled = rollBeyBlade();
        if (count === 5 && i === 4 && pulled.rarity === 'common') {
          pulled = BEY_CATALOG.filter((b) => b.rarity !== 'common')[0];
        }
        const isDup = unlocked.has(pulled.id);
        const refund = isDup ? BEY_RARITY_META[pulled.rarity].refund : 0;
        if (isDup) workingCoins += refund;
        else unlocked.add(pulled.id);
        pulls.push({ bey: pulled, isDup, refund });
      }

      window.setTimeout(() => {
        const rank = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
        const bestNew = pulls.slice().sort((a, b) => rank[b.bey.rarity] - rank[a.bey.rarity])[0].bey;
        const nextEcon = { ...econ, coins: workingCoins };
        saveEconomyState(nextEcon);
        setCoins(workingCoins);

        const nextCol: BeyCollectionState = {
          unlockedIds: Array.from(unlocked),
          equippedId: bestNew.id,
          totalRolls: collection.totalRolls + count,
        };
        saveBeyCollection(nextCol);
        setCollection(nextCol);
        setRollResults(pulls);
        setRolling(false);
        playBeySfx(bestNew.rarity === 'mythic' || bestNew.rarity === 'legendary' ? 'win' : 'rip', mutedRef.current);
      }, 650);
    },
    [rolling, collection]
  );

  const equipBey = useCallback(
    (id: string) => {
      if (!collection.unlockedIds.includes(id)) return;
      const nextCol: BeyCollectionState = { ...collection, equippedId: id };
      saveBeyCollection(nextCol);
      setCollection(nextCol);
      playBeySfx('roll', mutedRef.current);
    },
    [collection]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') setDockOpen((v) => !v);
      if (e.code === 'KeyC') setCameraMode((m) => (m === 'bey' ? 'arena' : 'bey'));
      const inp = inputRef.current;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') inp.up = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') inp.down = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') inp.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') inp.right = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') inp.boostPressed = true;
      if (e.code === 'Space') {
        e.preventDefault();
        if (phaseRef.current === 'LAUNCH') inp.ripPressed = true;
        else inp.specialPressed = true;
      }
      if (e.code === 'KeyE') inp.specialPressed = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const inp = inputRef.current;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') inp.up = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') inp.down = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') inp.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') inp.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 560);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070a14);
    scene.fog = new THREE.FogExp2(0x070a14, 0.018);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || 960) / (container.clientHeight || 560),
      0.1,
      120
    );
    camera.position.set(0, 10, 13);

    // Arena 3-point lighting rig
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1f1422, 0.85));
    const key = new THREE.DirectionalLight(0xfff4d6, 2.4);
    key.position.set(10, 22, 10);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -12;
    key.shadow.camera.right = 12;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.3);
    rim.position.set(-12, 10, -14);
    scene.add(rim);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const stadiumTex = createStadiumTexture(maxAniso);

    // Curved Bowl Stadium via LatheGeometry
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 18; i++) {
      const r = (i / 18) * STADIUM_R;
      pts.push(new THREE.Vector2(r, stadiumHeight(r)));
    }
    pts.push(new THREE.Vector2(STADIUM_R + 0.8, 2.15));
    pts.push(new THREE.Vector2(STADIUM_R + 1.1, 0));
    const bowlGeo = new THREE.LatheGeometry(pts, 48);
    const bowlMat = new THREE.MeshStandardMaterial({
      map: stadiumTex,
      roughness: 0.28,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });
    const bowl = new THREE.Mesh(bowlGeo, bowlMat);
    bowl.receiveShadow = true;
    scene.add(bowl);

    // Glowing X-Treme Gear Rail Rim (InstancedMesh teeth!)
    const railRim = new THREE.Mesh(
      new THREE.TorusGeometry(STADIUM_R + 0.08, 0.2, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.8,
        roughness: 0.22,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.35,
      })
    );
    railRim.rotation.x = Math.PI / 2;
    railRim.position.y = 1.85;
    scene.add(railRim);

    const toothCount = 48;
    const toothGeo = new THREE.BoxGeometry(0.28, 0.26, 0.26);
    const toothMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.6 });
    const teeth = new THREE.InstancedMesh(toothGeo, toothMat, toothCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < toothCount; i++) {
      const a = (i / toothCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * (STADIUM_R - 0.15), 1.66, Math.sin(a) * (STADIUM_R - 0.15));
      dummy.rotation.y = -a;
      dummy.updateMatrix();
      teeth.setMatrixAt(i, dummy.matrix);
    }
    teeth.instanceMatrix.needsUpdate = true;
    teeth.computeBoundingSphere();
    scene.add(teeth);

    // 3 Glowing Over-Finish KO Pockets around the rim
    POCKET_ANGLES.forEach((a) => {
      const pocket = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.48, 0.65),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.82 })
      );
      pocket.position.set(Math.cos(a) * (STADIUM_R + 0.05), 1.98, Math.sin(a) * (STADIUM_R + 0.05));
      pocket.rotation.y = -a + Math.PI / 2;
      scene.add(pocket);
    });

    // Overhead Arena Halo Light Ring
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(10.8, 0.18, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 8.4;
    scene.add(halo);

    // Arena floor beyond stadium
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9, metalness: 0.1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.05;
    scene.add(floor);

    // Player & Enemy 3D Beyblades
    const playerBey = createBeyMesh(equippedRef.current);
    scene.add(playerBey.root);

    const enemyBey = createBeyMesh(gameRef.current.enemySpec);
    scene.add(enemyBey.root);

    // Spark particles pool
    const sparks: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.16, 0);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0 }));
      m.visible = false;
      scene.add(m);
      sparks.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }
    const spawnSparks = (x: number, y: number, z: number, colorHex: string, count = 18, power = 9) => {
      let left = count;
      for (const sp of sparks) {
        if (left <= 0) break;
        if (sp.life <= 0) {
          sp.life = 0.45 + Math.random() * 0.25;
          sp.mesh.visible = true;
          sp.mesh.position.set(x, y, z);
          const mat = sp.mesh.material as THREE.MeshBasicMaterial;
          mat.color.set(colorHex);
          mat.opacity = 1;
          sp.vel.set((Math.random() - 0.5) * power * 1.8, Math.random() * power + 2, (Math.random() - 0.5) * power * 1.8);
          left--;
        }
      }
    };

    // Bit-Beast Shock Ring
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.35, 36), ringMat);
    shockRing.rotation.x = -Math.PI / 2;
    scene.add(shockRing);
    let ringLife = 0;
    const triggerRing = (x: number, y: number, z: number, colorHex: string) => {
      shockRing.position.set(x, y + 0.15, z);
      ringMat.color.set(colorHex);
      ringLife = 0.52;
    };

    const pickEnemy = () => {
      const pool = BEY_CATALOG.filter((b) => b.id !== equippedRef.current.id);
      const spec = pool[Math.floor(Math.random() * pool.length)] ?? BEY_CATALOG[0];
      gameRef.current.enemySpec = spec;
      enemyBey.rebuild(spec);
    };

    const resetRoundPositions = (launchMult = 1) => {
      const g = gameRef.current;
      g.px = -3.4;
      g.pz = 3.2;
      g.pvx = 4.6 * launchMult;
      g.pvz = -2.4 * launchMult;
      g.pRpm = Math.min(100, 82 + launchMult * 18);
      g.pBurst = 100;
      g.ax = 3.4;
      g.az = -3.2;
      g.avx = -4.2;
      g.avz = 2.6;
      g.aRpm = 100;
      g.aBurst = 100;
      g.boostCd = 0;
      g.specialCd = 0;
      g.aiSpecialCd = 3.2;
      g.burstAnim = 0;
      g.burstSide = 'none';
      g.countdownTimer = 2.7;
      g.lastCountBeep = 4;
      g.launchGauge = 0;
      g.launchDir = 1;
      playerBey.parts.forEach((p, idx) => {
        p.position.y = idx < 6 ? p.position.y : p.position.y;
      });
    };

    const endRound = (playerWonRound: boolean, finishLabel: string, pts: number) => {
      const g = gameRef.current;
      if (playerWonRound) g.playerPts += pts;
      else g.aiPts += pts;
      g.roundBanner = `${finishLabel}! +${pts}`;
      g.callout = playerWonRound ? `YOU WIN THE ROUND! ${finishLabel}!` : `RIVAL SCORES! ${finishLabel}!`;
      g.calloutColor = playerWonRound ? '#facc15' : '#fb7185';
      g.roundEndTimer = 2.1;

      if (finishLabel.includes('BURST')) {
        playBeySfx('burst', mutedRef.current);
        g.burstAnim = 1;
        g.burstSide = playerWonRound ? 'ai' : 'player';
        spawnSparks(playerWonRound ? g.ax : g.px, 1.0, playerWonRound ? g.az : g.pz, '#facc15', 36, 14);
      } else if (finishLabel.includes('OVER')) {
        playBeySfx('ko', mutedRef.current);
      } else {
        playBeySfx('win', mutedRef.current);
      }

      if (g.playerPts >= WIN_POINTS || g.aiPts >= WIN_POINTS) {
        const wonMatch = g.playerPts >= g.aiPts;
        const reward = (wonMatch ? 240 : 80) + g.clashes * 8 + g.playerPts * 30;
        g.lastReward = reward;
        const econ = loadEconomyState();
        const nextCoins = econ.coins + reward;
        saveEconomyState({ ...econ, coins: nextCoins });
        setCoins(nextCoins);

        const cur = scoresRef.current;
        if (wonMatch || g.clashes > (cur.beyBestClashes || 0)) {
          const nextScores = saveMiniGameScores({
            beyBestWins: (cur.beyBestWins || 0) + (wonMatch ? 1 : 0),
            beyBestClashes: Math.max(cur.beyBestClashes || 0, g.clashes),
          });
          onUpdateScoresRef.current(nextScores);
        }
        setPhase('RESULT');
      } else {
        setPhase('ROUND_END');
      }
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let lastPlayerBeyId = '';

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const g = gameRef.current;
      const inp = inputRef.current;
      const pSpec = equippedRef.current;

      if (pSpec.id !== lastPlayerBeyId) {
        lastPlayerBeyId = pSpec.id;
        playerBey.rebuild(pSpec);
      }

      if (g.startMatchReq) {
        g.startMatchReq = false;
        g.playerPts = 0;
        g.aiPts = 0;
        g.clashes = 0;
        pickEnemy();
        resetRoundPositions(1);
        setPhase('LAUNCH');
      }
      if (g.startRoundReq) {
        g.startRoundReq = false;
        resetRoundPositions(1);
        setPhase('LAUNCH');
      }

      if (g.hitstop > 0) {
        g.hitstop -= dt;
      } else if (phaseRef.current === 'LAUNCH') {
        g.countdownTimer -= dt;
        g.launchGauge += dt * 155 * g.launchDir;
        if (g.launchGauge >= 100) {
          g.launchGauge = 100;
          g.launchDir = -1;
        } else if (g.launchGauge <= 0) {
          g.launchGauge = 0;
          g.launchDir = 1;
        }

        const cNum = Math.ceil(g.countdownTimer);
        if (cNum !== g.lastCountBeep && cNum >= 1 && cNum <= 3) {
          g.lastCountBeep = cNum;
          playBeySfx('count', mutedRef.current);
          g.callout = `${cNum}...`;
          g.calloutColor = '#f8fafc';
        }

        if (inp.ripPressed || g.countdownTimer <= -0.35) {
          inp.ripPressed = false;
          const power = g.launchGauge;
          const mult = power >= 72 && power <= 94 ? 1.32 : 0.92 + (power / 100) * 0.25;
          resetRoundPositions(mult);
          g.callout = mult >= 1.25 ? 'PERFECT RIP!! GO!' : 'LET IT RIP!';
          g.calloutColor = mult >= 1.25 ? '#4ade80' : '#facc15';
          playBeySfx('rip', mutedRef.current);
          triggerRing(g.px, stadiumHeight(Math.hypot(g.px, g.pz)), g.pz, pSpec.primaryColor);
          spawnSparks(g.px, 1.0, g.pz, pSpec.accentColor, 20, 8);
          setPhase('BATTLE');
        }
      } else if (phaseRef.current === 'BATTLE') {
        g.boostCd = Math.max(0, g.boostCd - dt);
        g.specialCd = Math.max(0, g.specialCd - dt);
        g.aiSpecialCd = Math.max(0, g.aiSpecialCd - dt);
        g.clashCd = Math.max(0, g.clashCd - dt);

        // Player Bey steering relative to camera view ("YOU BECOME THE BEY")
        const mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        const mz = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
        const steerForce = 18 + (pSpec.speed / 100) * 14;
        if (mx !== 0 || mz !== 0) {
          const forwardX = Math.sin(g.pHeading);
          const forwardZ = Math.cos(g.pHeading);
          const rightX = Math.cos(g.pHeading);
          const rightZ = -Math.sin(g.pHeading);
          if (cameraModeRef.current === 'bey') {
            g.pvx += (forwardX * -mz + rightX * mx) * steerForce * dt;
            g.pvz += (forwardZ * -mz + rightZ * mx) * steerForce * dt;
          } else {
            g.pvx += mx * steerForce * dt;
            g.pvz += mz * steerForce * dt;
          }
        }

        // X-Treme Dash Boost [Shift]
        if (inp.boostPressed && g.boostCd <= 0) {
          inp.boostPressed = false;
          g.boostCd = 2.4;
          const dx = g.ax - g.px;
          const dz = g.az - g.pz;
          const d = Math.hypot(dx, dz) || 1;
          g.pvx += (dx / d) * 12;
          g.pvz += (dz / d) * 12;
          g.pRpm = Math.max(10, g.pRpm - 3);
          triggerRing(g.px, stadiumHeight(Math.hypot(g.px, g.pz)), g.pz, '#38bdf8');
          spawnSparks(g.px, 0.8, g.pz, '#38bdf8', 14, 7);
          playBeySfx('rip', mutedRef.current);
          g.callout = 'X-TREME DASH!';
          g.calloutColor = '#38bdf8';
        }
        inp.boostPressed = false;

        // Bit-Beast Special Attack [Space / E]
        if (inp.specialPressed && g.specialCd <= 0) {
          inp.specialPressed = false;
          g.specialCd = 5.5;
          playBeySfx('special', mutedRef.current);
          triggerRing(g.px, stadiumHeight(Math.hypot(g.px, g.pz)), g.pz, pSpec.primaryColor);
          spawnSparks(g.px, 1.1, g.pz, pSpec.accentColor, 26, 11);
          g.shake = 0.65;
          g.callout = `${pSpec.specialName.toUpperCase()}!!`;
          g.calloutColor = pSpec.primaryColor;

          const dx = g.ax - g.px;
          const dz = g.az - g.pz;
          const d = Math.hypot(dx, dz) || 1;
          if (pSpec.specialKind === 'repulse' || pSpec.specialKind === 'supernova') {
            if (d < 5.8) {
              g.avx += (dx / d) * 14.5;
              g.avz += (dz / d) * 14.5;
              g.aBurst = Math.max(0, g.aBurst - (pSpec.specialKind === 'supernova' ? 32 : 22));
              g.aRpm = Math.max(0, g.aRpm - 18);
            }
          } else if (pSpec.specialKind === 'vortex') {
            g.avx -= (dx / d) * 8;
            g.avz -= (dz / d) * 8;
            g.aRpm = Math.max(0, g.aRpm - 16);
            g.pRpm = Math.min(100, g.pRpm + 10);
          } else {
            g.pvx += (dx / d) * 16;
            g.pvz += (dz / d) * 16;
          }
        }
        inp.specialPressed = false;

        // AI steering & special
        const toPx = g.px - g.ax;
        const toPz = g.pz - g.az;
        const dist = Math.hypot(toPx, toPz) || 1;
        g.avx += ((toPx / dist) * 12 + Math.sin(t * 2.2) * 5) * dt;
        g.avz += ((toPz / dist) * 12 + Math.cos(t * 2.2) * 5) * dt;
        if (g.aiSpecialCd <= 0) {
          g.aiSpecialCd = 5.8;
          g.avx += (toPx / dist) * 10;
          g.avz += (toPz / dist) * 10;
        }

        // Bowl gravity pulls both Beys toward center + X-treme rail swirl boost near outer edge
        const applyBowlPhysics = (
          x: number,
          z: number,
          vx: number,
          vz: number,
          isPlayer: boolean
        ) => {
          const r = Math.hypot(x, z) || 0.001;
          const grav = 10.5 * (r / STADIUM_R);
          vx -= (x / r) * grav * dt;
          vz -= (z / r) * grav * dt;

          // Subtle rail acceleration around perimeter
          if (r > STADIUM_R - 1.5 && r < STADIUM_R) {
            const tangX = -z / r;
            const tangZ = x / r;
            vx += tangX * 6.5 * dt;
            vz += tangZ * 6.5 * dt;
          }

          vx *= Math.pow(0.76, dt);
          vz *= Math.pow(0.76, dt);
          x += vx * dt;
          z += vz * dt;

          const nr = Math.hypot(x, z);
          if (nr > STADIUM_R - 0.65) {
            const ang = Math.atan2(z, x);
            const nearPocket = POCKET_ANGLES.some((pa) => {
              let diff = Math.abs(ang - pa);
              if (diff > Math.PI) diff = Math.PI * 2 - diff;
              return diff < 0.24;
            });
            const speed = Math.hypot(vx, vz);
            if (nearPocket && speed > 7.5 && nr > STADIUM_R - 0.25) {
              endRound(!isPlayer, 'OVER FINISH (KO!)', 2);
            } else if (nr > STADIUM_R - 0.62) {
              const nx = x / nr;
              const nz = z / nr;
              x = nx * (STADIUM_R - 0.62);
              z = nz * (STADIUM_R - 0.62);
              const dot = vx * nx + vz * nz;
              if (dot > 0) {
                vx -= 1.68 * dot * nx;
                vz -= 1.68 * dot * nz;
                spawnSparks(x, stadiumHeight(nr) + 0.3, z, '#38bdf8', 5, 4);
              }
            }
          }
          return { x, z, vx, vz };
        };

        const pNext = applyBowlPhysics(g.px, g.pz, g.pvx, g.pvz, true);
        g.px = pNext.x;
        g.pz = pNext.z;
        g.pvx = pNext.vx;
        g.pvz = pNext.vz;

        const aNext = applyBowlPhysics(g.ax, g.az, g.avx, g.avz, false);
        g.ax = aNext.x;
        g.az = aNext.z;
        g.avx = aNext.vx;
        g.avz = aNext.vz;

        // Beyblade Collision Clash!
        const cDx = g.ax - g.px;
        const cDz = g.az - g.pz;
        const cDist = Math.hypot(cDx, cDz);
        if (cDist < 1.68 && g.clashCd <= 0) {
          g.clashCd = 0.22;
          g.clashes += 1;
          const nx = cDx / (cDist || 0.001);
          const nz = cDz / (cDist || 0.001);
          const relSpeed = Math.hypot(g.pvx - g.avx, g.pvz - g.avz);
          const impact = Math.max(7.5, Math.min(18, relSpeed * 0.95 + 5.5));
          const pAtkMult = 0.8 + (pSpec.attack / 100) * 0.65;
          const aAtkMult = 0.78 + (g.enemySpec.attack / 100) * 0.52;

          g.pvx -= nx * impact * 0.92;
          g.pvz -= nz * impact * 0.92;
          g.avx += nx * impact * 1.05 * pAtkMult;
          g.avz += nz * impact * 1.05 * pAtkMult;

          g.aBurst = Math.max(0, g.aBurst - (8 + impact * 0.9) * pAtkMult);
          g.pBurst = Math.max(0, g.pBurst - (5.5 + impact * 0.65) * aAtkMult);
          g.aRpm = Math.max(0, g.aRpm - 5.2 * pAtkMult);
          g.pRpm = Math.max(0, g.pRpm - 3.6 * aAtkMult);

          g.hitstop = 0.055;
          g.shake = Math.min(1, 0.35 + impact * 0.04);
          const mxSpot = (g.px + g.ax) * 0.5;
          const mzSpot = (g.pz + g.az) * 0.5;
          spawnSparks(mxSpot, stadiumHeight(Math.hypot(mxSpot, mzSpot)) + 0.6, mzSpot, '#facc15', 18, 10);
          triggerRing(mxSpot, stadiumHeight(Math.hypot(mxSpot, mzSpot)), mzSpot, '#ffffff');
          playBeySfx('clang', mutedRef.current);

          if (g.aBurst <= 0) {
            endRound(true, 'BURST FINISH', 2);
          } else if (g.pBurst <= 0) {
            endRound(false, 'BURST FINISH', 2);
          }
        }

        // Smooth heading tracks velocity (for "Become the Bey" chase cam)
        if (Math.hypot(g.pvx, g.pvz) > 0.8) {
          const desired = Math.atan2(g.ax - g.px, g.az - g.pz);
          let diff = desired - g.pHeading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          g.pHeading += diff * Math.min(1, dt * 4.5);
        }

        // Natural Stamina Drain
        g.pRpm = Math.max(0, g.pRpm - dt * (3.1 - (pSpec.stamina / 100) * 1.15));
        g.aRpm = Math.max(0, g.aRpm - dt * (3.35 - (g.enemySpec.stamina / 100) * 0.95));

        if (g.aRpm <= 0) endRound(true, 'SPIN FINISH', 1);
        else if (g.pRpm <= 0) endRound(false, 'SPIN FINISH', 1);
      } else if (phaseRef.current === 'ROUND_END') {
        g.roundEndTimer -= dt;
        if (g.roundEndTimer <= 0) {
          resetRoundPositions(1);
          setPhase('LAUNCH');
        }
      } else {
        // Attract orbit on MENU / RESULT
        g.px = Math.cos(t * 1.4) * 3.2;
        g.pz = Math.sin(t * 1.4) * 3.2;
        g.ax = Math.cos(t * 1.4 + Math.PI) * 3.2;
        g.az = Math.sin(t * 1.4 + Math.PI) * 3.2;
        g.pHeading = Math.atan2(g.ax - g.px, g.az - g.pz);
      }

      // Spin & position meshes flush on curved stadium bowl
      g.pSpinAngle += dt * (8 + g.pRpm * 0.42);
      g.aSpinAngle += dt * (8 + g.aRpm * 0.42);

      const py = stadiumHeight(Math.hypot(g.px, g.pz));
      const ay = stadiumHeight(Math.hypot(g.ax, g.az));

      playerBey.root.position.set(g.px, py, g.pz);
      playerBey.spinner.rotation.y = g.pSpinAngle;
      playerBey.root.rotation.z = g.pRpm < 30 ? Math.sin(t * 20) * (1 - g.pRpm / 30) * 0.45 : -g.pvx * 0.015;
      playerBey.root.rotation.x = g.pvz * 0.015;
      playerBey.auraRing.scale.setScalar(1 + Math.sin(t * 10) * 0.08 + (g.boostCd > 1.8 ? 0.4 : 0));

      enemyBey.root.position.set(g.ax, ay, g.az);
      enemyBey.spinner.rotation.y = -g.aSpinAngle;
      enemyBey.root.rotation.z = g.aRpm < 30 ? Math.sin(t * 18) * (1 - g.aRpm / 30) * 0.45 : -g.avx * 0.015;

      // Exploding burst animation visual
      if (g.burstAnim > 0) {
        g.burstAnim = Math.max(0, g.burstAnim - dt * 1.4);
        const target = g.burstSide === 'ai' ? enemyBey : playerBey;
        target.spinner.scale.setScalar(1 + (1 - g.burstAnim) * 0.85);
      } else {
        playerBey.spinner.scale.setScalar(1);
        enemyBey.spinner.scale.setScalar(1);
      }

      // Sparks & shock ring
      for (const sp of sparks) {
        if (sp.life > 0) {
          sp.life -= dt;
          sp.vel.y -= 18 * dt;
          sp.mesh.position.addScaledVector(sp.vel, dt);
          (sp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, sp.life * 2);
          if (sp.life <= 0) sp.mesh.visible = false;
        }
      }
      if (ringLife > 0) {
        ringLife -= dt;
        shockRing.scale.setScalar(1 + (0.52 - ringLife) * 6.5);
        ringMat.opacity = Math.max(0, ringLife * 1.7);
      } else {
        ringMat.opacity = 0;
      }

      // Smooth Dynamic Camera ("BECOME THE BEY" vs Arena Overview)
      const pSpeed = Math.hypot(g.pvx, g.pvz);
      const targetFov = cameraModeRef.current === 'bey' && phaseRef.current === 'BATTLE' ? Math.min(72, 58 + pSpeed * 0.7) : 54;
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
      camera.updateProjectionMatrix();

      if (phaseRef.current === 'MENU') {
        _v1.set(Math.cos(t * 0.35) * 12, 7.6, Math.sin(t * 0.35) * 12);
        _v2.set(0, 0.8, 0);
      } else if (cameraModeRef.current === 'bey' && phaseRef.current === 'BATTLE') {
        _v1.set(g.px - Math.sin(g.pHeading) * 5.2, py + 3.25, g.pz - Math.cos(g.pHeading) * 5.2);
        _v2.set((g.px * 0.45 + g.ax * 0.55), (py + ay) * 0.45 + 0.65, (g.pz * 0.45 + g.az * 0.55));
      } else {
        _v1.set(0, 11.4, 12.2);
        _v2.set(0, 0.8, 0);
      }

      if (g.shake > 0) {
        g.shake = Math.max(0, g.shake - dt * 3.1);
        _v1.x += (Math.random() - 0.5) * g.shake * 0.9;
        _v1.y += (Math.random() - 0.5) * g.shake * 0.7;
      }
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _v1.x, 7, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _v1.y, 7, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _v1.z, 7, dt);
      camera.lookAt(_v2);

      renderer.render(scene, camera);

      g.hudTimer += dt;
      if (g.hudTimer >= 0.05) {
        g.hudTimer = 0;
        setHud({
          playerPts: g.playerPts,
          aiPts: g.aiPts,
          countdownLabel: g.countdownTimer > 0.2 ? String(Math.ceil(g.countdownTimer)) : 'LET IT RIP!',
          launchPower: Math.round(g.launchGauge),
          pRpm: Math.round(g.pRpm),
          aiRpm: Math.round(g.aRpm),
          pBurst: Math.round(g.pBurst),
          aiBurst: Math.round(g.aBurst),
          boostCd: g.boostCd,
          specialCd: g.specialCd,
          clashes: g.clashes,
          callout: g.callout,
          calloutColor: g.calloutColor,
          roundBanner: g.roundBanner,
          lastReward: g.lastReward,
          playerWon: g.playerPts >= g.aiPts,
          enemyName: g.enemySpec.name,
          enemyColor: g.enemySpec.primaryColor,
          cameraMode: cameraModeRef.current,
        });
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      stadiumTex.dispose();
      renderer.dispose();
    };
  }, []);

  const rm = BEY_RARITY_META[equippedBey.rarity];

  return (
    <div className="relative h-[calc(100vh-125px)] min-h-[580px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#070a14] select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {webglError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#070a14] p-6 text-center">
          <Trophy className="mb-3 h-10 w-10 text-amber-400" />
          <div className="text-lg font-black text-white">3D Stadium Unavailable</div>
          <p className="mt-1 max-w-sm text-xs text-slate-400">
            WebGL could not initialize in this browser. Enable hardware acceleration to play Bey Reyvles 3D.
          </p>
        </div>
      )}

      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex flex-wrap items-start justify-between gap-2 px-3">
        <div className="pointer-events-auto rounded-xl border border-slate-700/80 bg-[#070a14]/90 px-3.5 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bey Reyvles 3D</div>
          <div className="flex items-center gap-2 text-xs font-black text-white">
            <span style={{ color: equippedBey.primaryColor }}>{equippedBey.name}</span>
            <span className="text-slate-500">·</span>
            <span style={{ color: rm.color }}>{rm.label}</span>
          </div>
        </div>

        {(phase === 'BATTLE' || phase === 'LAUNCH' || phase === 'ROUND_END') && (
          <div className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#070a14]/92 px-4 py-2">
            <div className="flex items-center gap-5 tabular-nums">
              <div className="text-center">
                <div className="text-[9px] font-bold uppercase text-sky-400">You ({hud.playerPts}/{WIN_POINTS})</div>
                <div className="text-xs font-black text-white">RPM {hud.pRpm}% · Burst {hud.pBurst}%</div>
              </div>
              <div className="text-xs font-black text-amber-300">VS</div>
              <div className="text-center">
                <div className="text-[9px] font-bold uppercase text-rose-400">{hud.enemyName} ({hud.aiPts}/{WIN_POINTS})</div>
                <div className="text-xs font-black text-white">RPM {hud.aiRpm}% · Burst {hud.aiBurst}%</div>
              </div>
            </div>
            <div className="flex w-full gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-sky-400" style={{ width: `${hud.pRpm}%` }} />
              </div>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-rose-500" style={{ width: `${hud.aiRpm}%` }} />
              </div>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-[#1a1306]/90 px-3 py-2 text-xs font-black text-amber-300 tabular-nums">
            <Coins className="h-3.5 w-3.5" />
            <span>{coins.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={() => setRollOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
          >
            <Dices className="h-3.5 w-3.5" />
            <span>Roll Bey</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraMode((m) => (m === 'bey' ? 'arena' : 'bey'))}
            aria-label="Toggle Camera"
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-[#070a14]/90 px-2.5 py-2 text-[11px] font-bold text-slate-200 hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>{cameraMode === 'bey' ? 'Bey Cam' : 'Arena Cam'}</span>
          </button>
          <button
            type="button"
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={() => setMuted((m) => !m)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-[#070a14]/90 text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Live Battle Callout */}
      {phase === 'BATTLE' && (
        <div className="pointer-events-none absolute inset-x-0 top-22 z-20 flex justify-center">
          <div
            className="rounded-lg border border-white/15 bg-[#070a14]/88 px-3.5 py-1 text-xs font-black uppercase tracking-wider"
            style={{ color: hud.calloutColor }}
          >
            {hud.callout}
          </div>
        </div>
      )}

      {/* 3... 2... 1... LET IT RIP Launch Overlay */}
      {phase === 'LAUNCH' && !rollOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#060911]/45 px-4 text-center">
          <div className="text-xs font-black uppercase tracking-[0.22em] text-amber-300">
            Hold & Tap Inside Green for Max RPM
          </div>
          <div className="mt-1 text-6xl font-black tracking-tight text-white tabular-nums">
            {hud.countdownLabel}
          </div>
          <div className="relative mt-4 h-5 w-72 overflow-hidden rounded-full border-2 border-white/75 bg-slate-950">
            <div className="absolute inset-y-0 bg-emerald-400/90" style={{ left: '72%', width: '22%' }} />
            <div className="absolute inset-y-0 w-2 -translate-x-1/2 bg-white" style={{ left: `${hud.launchPower}%` }} />
          </div>
          <button
            type="button"
            onClick={triggerRip}
            className="mt-5 rounded-xl bg-amber-400 px-8 py-3 text-base font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            LET IT RIP! [Space]
          </button>
        </div>
      )}

      {/* Round Banner */}
      {phase === 'ROUND_END' && !rollOpen && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#060911]/45">
          <div className="text-4xl font-black text-amber-300">{hud.roundBanner}</div>
          <div className="mt-1 text-sm font-bold text-white">{hud.callout}</div>
        </div>
      )}

      {/* MENU Overlay */}
      {phase === 'MENU' && !rollOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#060911]/55 px-4 text-center">
          <div className="text-xs font-black uppercase tracking-[0.22em] text-sky-300">
            3D Spinning Arena · Become Your Bey
          </div>
          <h2 className="mt-1 text-4xl font-black tracking-tight text-white sm:text-5xl">
            BEY REYVLES
          </h2>
          <p className="mt-2 max-w-md text-xs sm:text-sm text-slate-200">
            3… 2… 1… Let it rip! Roll for Legendary &amp; Mythic Beys with coins, lock into the Bey chase camera, ride the X-treme rail, and win by Spin, Over KO, or Burst Finish.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={startNewMatch}
              className="rounded-xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              Launch Battle
            </button>
            <button
              type="button"
              onClick={() => setRollOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-sky-400/70 bg-[#070a14]/90 px-5 py-3 text-sm font-black text-sky-300 hover:bg-slate-900 cursor-pointer"
            >
              <Dices className="h-4 w-4" />
              Roll Bey ({BEY_SPIN_COST_SINGLE} Coins)
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[11px] font-semibold text-slate-300">
            <span>WASD Steer Bey</span>
            <span>·</span>
            <span>Shift X-Treme Dash</span>
            <span>·</span>
            <span>Space / E Bit-Beast Special</span>
            <span>·</span>
            <span>C Camera Toggle</span>
          </div>
        </div>
      )}

      {/* RESULT Overlay */}
      {phase === 'RESULT' && !rollOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#060911]/82 px-4 text-center">
          <Trophy className={`mb-2 h-11 w-11 ${hud.playerWon ? 'text-amber-400' : 'text-slate-400'}`} />
          <h2 className="text-3xl font-black text-white">
            {hud.playerWon ? 'ARENA CHAMPION!' : 'STADIUM DEFEAT'}
          </h2>
          <div className="mt-1 text-2xl font-black text-amber-300 tabular-nums">
            {hud.playerPts} – {hud.aiPts}
          </div>
          <div className="mt-3 flex items-center gap-4 text-xs font-bold text-slate-200 tabular-nums">
            <span>Clashes: {hud.clashes}</span>
            <span>·</span>
            <span className="text-amber-300">+{hud.lastReward} Coins</span>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={startNewMatch}
              className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Battle Again
            </button>
            <button
              type="button"
              onClick={() => setRollOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-sky-400/70 bg-slate-900 px-5 py-2.5 text-sm font-black text-sky-300 hover:bg-slate-800 cursor-pointer"
            >
              <Dices className="h-4 w-4" />
              Roll New Bey
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Controls Dock */}
      {phase === 'BATTLE' && !rollOpen && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1.5 px-2">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700 bg-[#070a14]/90 px-3 py-1 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
          </button>
          {dockOpen && (
            <div className="pointer-events-auto flex max-w-[94vw] flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-700/90 bg-[#070a14]/92 px-3 py-2.5">
              <button
                type="button"
                onClick={() => {
                  inputRef.current.boostPressed = true;
                }}
                disabled={hud.boostCd > 0.1}
                className="rounded-xl border border-sky-400/70 bg-slate-900 px-4 py-2 text-xs font-black text-sky-300 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {hud.boostCd > 0.1 ? `Dash ${hud.boostCd.toFixed(1)}s` : 'X-Treme Dash [Shift]'}
              </button>
              <button
                type="button"
                onClick={() => {
                  inputRef.current.specialPressed = true;
                }}
                disabled={hud.specialCd > 0.1}
                className="flex items-center gap-1 rounded-xl border px-4 py-2 text-xs font-black text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: equippedBey.primaryColor,
                  backgroundColor: hud.specialCd > 0.1 ? '#0f172a' : `${equippedBey.primaryColor}35`,
                }}
              >
                <Zap className="h-3.5 w-3.5" style={{ color: equippedBey.primaryColor }} />
                <span>{hud.specialCd > 0.1 ? `${hud.specialCd.toFixed(1)}s` : `${equippedBey.specialName} [Space]`}</span>
              </button>
              <button
                type="button"
                onClick={() => setCameraMode((m) => (m === 'bey' ? 'arena' : 'bey'))}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-slate-500 cursor-pointer whitespace-nowrap"
              >
                {cameraMode === 'bey' ? 'Switch to Arena Cam [C]' : 'Become The Bey [C]'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Beyblade Gacha Roll Modal */}
      {rollOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060911]/92 p-4">
          <div className="flex max-h-[92%] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-[#0d1322] p-5 text-slate-100">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-lg font-black text-white">Beyblade Roll</div>
                <div className="text-xs text-slate-400">
                  Common 34% · Rare 30% · Epic 20% · Legendary 12% · Mythic 4%
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-xs font-black text-amber-300 tabular-nums">
                  <Coins className="h-3.5 w-3.5" />
                  <span>{coins.toLocaleString()}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRollOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={rolling}
                onClick={() => handleRoll(1)}
                className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
              >
                <Dices className="h-4 w-4" />
                {rolling ? 'Ripping...' : `Roll ×1 (${BEY_SPIN_COST_SINGLE} Coins)`}
              </button>
              <button
                type="button"
                disabled={rolling}
                onClick={() => handleRoll(5)}
                className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {rolling ? 'Ripping...' : `Roll ×5 (${BEY_SPIN_COST_FIVE} Coins)`}
              </button>
              {rollError && <span className="text-xs font-bold text-rose-400">{rollError}</span>}
            </div>

            {rollResults.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                {rollResults.map((r, i) => {
                  const rmeta = BEY_RARITY_META[r.bey.rarity];
                  return (
                    <div
                      key={`${r.bey.id}-${i}`}
                      className="rounded-xl border p-3"
                      style={{ borderColor: rmeta.color, backgroundColor: rmeta.bg }}
                    >
                      <div className="text-[10px] font-black uppercase" style={{ color: rmeta.color }}>
                        {rmeta.label} {r.isDup ? `· Dup +${r.refund}` : '· NEW!'}
                      </div>
                      <div className="text-sm font-black text-white">{r.bey.name}</div>
                      <div className="text-[11px] text-slate-300">{r.bey.beyType} · {r.bey.specialName}</div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {BEY_CATALOG.map((b) => {
                const owned = collection.unlockedIds.includes(b.id);
                const equipped = collection.equippedId === b.id;
                const bmeta = BEY_RARITY_META[b.rarity];
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!owned}
                    onClick={() => equipBey(b.id)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors ${
                      equipped
                        ? 'border-amber-400 bg-slate-800/90'
                        : owned
                        ? 'border-slate-700 bg-slate-900 hover:border-slate-500 cursor-pointer'
                        : 'border-slate-800 bg-slate-950/70 opacity-60 cursor-default'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase" style={{ color: bmeta.color }}>
                        {bmeta.label} · {b.beyType}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {equipped ? 'Equipped' : owned ? 'Equip' : 'Locked'}
                      </span>
                    </div>
                    <div className="text-sm font-black text-white">{b.name}</div>
                    <div className="text-[11px] text-slate-300">{b.specialName} — {b.specialDesc}</div>
                    <div className="mt-1 flex gap-2 text-[10px] font-bold text-slate-400 tabular-nums">
                      <span>ATK {b.attack}</span>
                      <span>DEF {b.defense}</span>
                      <span>STM {b.stamina}</span>
                      <span>SPD {b.speed}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
