import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Dices,
  Flame,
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
  BALL_RARITY_META,
  BALL_SPIN_COST_FIVE,
  BALL_SPIN_COST_SINGLE,
  BallCollectionState,
  BallSorcererStyle,
  SHUBUA_STYLES,
  getBallStyleById,
  loadBallCollection,
  rollBallStyle,
  saveBallCollection,
} from './shubuaShootingData';
import { MiniGameScores, saveMiniGameScores } from './scores';

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

type MatchPhase = 'MENU' | 'PLAYING' | 'RESULT';

interface HudData {
  playerScore: number;
  aiScore: number;
  clockSec: number;
  hasBall: boolean;
  inDunkRange: boolean;
  isThreeZone: boolean;
  shooting: boolean;
  shotMeter: number;
  powerCd: number;
  powerMaxCd: number;
  ankleCd: number;
  flow: number;
  flowActive: boolean;
  feverSec: number;
  callout: string;
  calloutColor: string;
  streak: number;
  ankleBreaks: number;
  dunks: number;
  greens: number;
  lastReward: number;
  playerWon: boolean;
}

// Reusable math helpers outside render loop
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

const COURT_W = 19;
const COURT_L = 26;
const RIM_X = 0;
const RIM_Y = 3.35;
const RIM_Z = -10.85;
const THREE_PT_R = 7.4;
const TARGET_SCORE = 15;
const MATCH_SECONDS = 90;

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

function playHoopsSfx(kind: 'dribble' | 'swish' | 'dunk' | 'ankle' | 'miss' | 'roll' | 'win' | 'power' | 'steal', muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const w = window as unknown as { __shubuaAudioCtx?: AudioContext };
    if (!w.__shubuaAudioCtx) w.__shubuaAudioCtx = new AudioCtx();
    const ctx = w.__shubuaAudioCtx;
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

    if (kind === 'dribble') {
      tone(145, 58, 0.09, 'sine', 0.14);
    } else if (kind === 'swish') {
      tone(980, 1560, 0.12, 'triangle', 0.12);
      tone(523, 784, 0.22, 'sine', 0.1, 0.04);
      tone(1046, 1318, 0.26, 'sine', 0.09, 0.11);
    } else if (kind === 'dunk') {
      tone(190, 38, 0.34, 'sawtooth', 0.24);
      tone(110, 28, 0.42, 'sine', 0.3);
      tone(440, 220, 0.18, 'square', 0.08, 0.02);
    } else if (kind === 'ankle') {
      tone(540, 180, 0.16, 'sawtooth', 0.16);
      tone(880, 1320, 0.18, 'triangle', 0.12, 0.06);
    } else if (kind === 'miss') {
      tone(220, 95, 0.16, 'square', 0.11);
    } else if (kind === 'roll') {
      tone(480, 720, 0.08, 'triangle', 0.08);
      tone(640, 960, 0.12, 'sine', 0.09, 0.08);
    } else if (kind === 'power') {
      tone(300, 980, 0.26, 'sawtooth', 0.15);
      tone(160, 520, 0.28, 'triangle', 0.12, 0.05);
    } else if (kind === 'steal') {
      tone(420, 180, 0.09, 'triangle', 0.13);
    } else if (kind === 'win') {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.02, 0.28, 'triangle', 0.13, i * 0.09));
    }
  } catch {
    // ignore audio errors
  }
}

function createCourtTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1408;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Sleek dark-slate Shibuya rooftop hardwood base with plank grain
  ctx.fillStyle = '#252834';
  ctx.fillRect(0, 0, w, h);

  const plankCount = 34;
  const plankW = w / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const shade = (i % 3 === 0 ? 4 : i % 2 === 0 ? -3 : 1);
    ctx.fillStyle = `rgb(${54 + shade}, ${42 + shade}, ${34 + shade})`;
    ctx.fillRect(i * plankW, 0, plankW - 1, h);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(i * plankW + plankW - 1, 0, 1, h);
  }

  // Subtle court center sheen gradient
  const vig = ctx.createRadialGradient(w / 2, h * 0.45, 60, w / 2, h * 0.5, h * 0.65);
  vig.addColorStop(0, 'rgba(255, 210, 150, 0.11)');
  vig.addColorStop(1, 'rgba(8, 10, 18, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Outer crimson-obsidian border
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  // Paint / Key area near top (-Z hoop)
  const keyW = w * 0.34;
  const keyH = h * 0.25;
  const keyX = (w - keyW) / 2;
  ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
  ctx.fillRect(keyX, 28, keyW, keyH);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.strokeRect(keyX, 28, keyW, keyH);

  // Free throw circle
  ctx.beginPath();
  ctx.arc(w / 2, 28 + keyH, keyW * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  // 3-Point Arc (matches THREE_PT_R = 7.4 on 19x26 court)
  const rimPxY = 128;
  const threeR = (THREE_PT_R / COURT_W) * (w - 56);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(w / 2, rimPxY, threeR, 0.14 * Math.PI, 0.86 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - Math.cos(0.14 * Math.PI) * threeR, 28);
  ctx.lineTo(w / 2 - Math.cos(0.14 * Math.PI) * threeR, rimPxY + Math.sin(0.14 * Math.PI) * threeR);
  ctx.moveTo(w / 2 + Math.cos(0.14 * Math.PI) * threeR, 28);
  ctx.lineTo(w / 2 + Math.cos(0.14 * Math.PI) * threeR, rimPxY + Math.sin(0.14 * Math.PI) * threeR);
  ctx.stroke();

  // Half-court line & Shibuya crest
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(28, h - 180);
  ctx.lineTo(w - 28, h - 180);
  ctx.stroke();

  ctx.save();
  ctx.translate(w / 2, h * 0.56);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHUBUA', 0, -6);
  ctx.fillStyle = '#facc15';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('SHOOTING', 0, 30);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createWindowTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 10; y < 500; y += 20) {
    for (let x = 10; x < 246; x += 26) {
      const lit = Math.random();
      if (lit > 0.55) {
        ctx.fillStyle = lit > 0.88 ? '#38bdf8' : lit > 0.78 ? '#f43f5e' : '#fef08a';
        ctx.fillRect(x, y, 16, 10);
      } else {
        ctx.fillStyle = '#151c2c';
        ctx.fillRect(x, y, 16, 10);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createPlayerRig(style: { primaryColor: string; accentColor: string; jerseyColor: string; skinColor: string; hairColor: string }): {
  group: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  auraRing: THREE.Mesh;
  jerseyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  auraMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const jerseyMat = new THREE.MeshStandardMaterial({ color: style.jerseyColor, roughness: 0.55, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: style.accentColor, roughness: 0.35, metalness: 0.25, emissive: style.primaryColor, emissiveIntensity: 0.22 });
  const skinMat = new THREE.MeshStandardMaterial({ color: style.skinColor, roughness: 0.72, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: style.hairColor, roughness: 0.65, metalness: 0.1 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.15 });
  const soleMat = new THREE.MeshStandardMaterial({ color: style.primaryColor, roughness: 0.4, metalness: 0.2, emissive: style.primaryColor, emissiveIntensity: 0.35 });

  // Ground contact shadow plane
  const shadowGeo = new THREE.CircleGeometry(0.62, 24);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Energy aura ring flush on floor
  const auraMat = new THREE.MeshBasicMaterial({ color: style.primaryColor, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.88, 32), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  group.add(auraRing);

  // Legs (pivot at hip y = 0.92)
  const makeLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.92, 0);
    const shortPart = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.36, 12), jerseyMat);
    shortPart.position.y = -0.18;
    shortPart.castShadow = true;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.46, 12), skinMat);
    calf.position.y = -0.55;
    calf.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.36), shoeMat);
    shoe.position.set(0, -0.84, -0.05);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.05, 0.38), soleMat);
    sole.position.set(0, -0.9, -0.05);
    pivot.add(shortPart, calf, shoe, sole);
    return pivot;
  };
  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);
  body.add(leftLeg, rightLeg);

  // Pelvis / Shorts band
  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.34), jerseyMat);
  shorts.position.y = 0.96;
  shorts.castShadow = true;
  body.add(shorts);

  // Torso jersey
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 0.34), jerseyMat);
  torso.position.y = 1.38;
  torso.castShadow = true;
  body.add(torso);

  // Jersey chest stripe / emblem
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.36), accentMat);
  stripe.position.y = 1.46;
  body.add(stripe);

  // Head + spiky anime hair + headband
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), skinMat);
  head.position.y = 1.98;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 2.02, 0.02);
  body.add(hair);

  const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 6), hairMat);
  spike1.position.set(-0.13, 2.22, 0.04);
  spike1.rotation.z = 0.45;
  const spike2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 6), hairMat);
  spike2.position.set(0.12, 2.23, 0.03);
  spike2.rotation.z = -0.4;
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 24), accentMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.y = 2.05;
  body.add(spike1, spike2, headband);

  // Arms (pivot at shoulder y = 1.66)
  const makeArm = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.66, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.58, 10), skinMat);
    arm.position.y = -0.28;
    arm.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.09, 10), accentMat);
    band.position.y = -0.48;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skinMat);
    hand.position.y = -0.6;
    pivot.add(arm, band, hand);
    return pivot;
  };
  const leftArm = makeArm(-0.39);
  const rightArm = makeArm(0.39);
  body.add(leftArm, rightArm);

  return { group, body, leftArm, rightArm, leftLeg, rightLeg, auraRing, jerseyMat, accentMat, hairMat, skinMat, auraMat };
}

export function ShubuaShootingGame({ scores, onUpdateScores }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<MatchPhase>('MENU');
  const [muted, setMuted] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [rollOpen, setRollOpen] = useState(false);
  const [coins, setCoins] = useState<number>(() => loadEconomyState().coins);
  const [collection, setCollection] = useState<BallCollectionState>(() => loadBallCollection());
  const [rolling, setRolling] = useState(false);
  const [rollResults, setRollResults] = useState<Array<{ style: BallSorcererStyle; isDup: boolean; refund: number }>>([]);
  const [rollError, setRollError] = useState('');
  const [webglError, setWebglError] = useState(false);

  const [hud, setHud] = useState<HudData>({
    playerScore: 0,
    aiScore: 0,
    clockSec: MATCH_SECONDS,
    hasBall: true,
    inDunkRange: false,
    isThreeZone: true,
    shooting: false,
    shotMeter: 0,
    powerCd: 0,
    powerMaxCd: 10,
    ankleCd: 0,
    flow: 0,
    flowActive: false,
    feverSec: 0,
    callout: 'BREAK ANKLES · GREEN 3S · DUNK!',
    calloutColor: '#facc15',
    streak: 0,
    ankleBreaks: 0,
    dunks: 0,
    greens: 0,
    lastReward: 0,
    playerWon: false,
  });

  const equippedStyle = getBallStyleById(collection.equippedId);
  const equippedRef = useRef<BallSorcererStyle>(equippedStyle);
  const phaseRef = useRef<MatchPhase>(phase);
  const mutedRef = useRef(muted);
  const scoresRef = useRef(scores);
  const onUpdateScoresRef = useRef(onUpdateScores);

  useEffect(() => {
    equippedRef.current = equippedStyle;
  }, [equippedStyle]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    scoresRef.current = scores;
    onUpdateScoresRef.current = onUpdateScores;
  }, [scores, onUpdateScores]);

  // Input ref shared with Three.js loop
  const inputRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    shootHeld: false,
    shootReleased: false,
    crossoverPressed: false,
    powerPressed: false,
    stealPressed: false,
    flowPressed: false,
  });

  const gameStateRef = useRef({
    resetRequested: false,
    px: 0,
    pz: -0.6,
    py: 0,
    pFacing: 0,
    pvx: 0,
    pvz: 0,
    dx: 0,
    dz: -5.4,
    dStun: 0,
    dFacing: Math.PI,
    dJumpY: 0,
    hasBall: true,
    ballState: 'dribble' as 'dribble' | 'shot' | 'dunk' | 'ai-hold' | 'ai-shot' | 'loose',
    ballPos: new THREE.Vector3(0.45, 0.9, -0.6),
    ballVel: new THREE.Vector3(),
    shotTimer: 0,
    shotDuration: 0.9,
    shotStart: new THREE.Vector3(),
    shotTarget: new THREE.Vector3(RIM_X, RIM_Y, RIM_Z),
    shotWillMake: false,
    shotPoints: 3,
    shotIsGreen: false,
    shotMeter: 0,
    shooting: false,
    dunkTimer: 0,
    dunkStart: new THREE.Vector3(),
    dunkPoints: 2,
    dunkLabel: 'SLAM DUNK!',
    dunkColor: '#facc15',
    aiHoldTimer: 0,
    powerCd: 0,
    ankleCd: 0,
    stealCd: 0,
    flow: 0,
    flowActive: false,
    flowTimer: 0,
    feverTimer: 0,
    playerScore: 0,
    aiScore: 0,
    clockSec: MATCH_SECONDS,
    streak: 0,
    ankleBreaks: 0,
    dunks: 0,
    greens: 0,
    shake: 0,
    rimBounce: 0,
    netRipple: 0,
    callout: 'BREAK ANKLES · GREEN 3S · DUNK!',
    calloutColor: '#facc15',
    calloutTimer: 0,
    lastDribbleSign: 1,
    scoreResetDelay: 0,
    lastReward: 0,
    hudTimer: 0,
  });

  const startMatch = useCallback(() => {
    setPhase('PLAYING');
    setRollOpen(false);
    gameStateRef.current.resetRequested = true;
  }, []);

  const handleRoll = useCallback(
    (count: 1 | 5) => {
      if (rolling) return;
      const cost = count === 5 ? BALL_SPIN_COST_FIVE : BALL_SPIN_COST_SINGLE;
      const econ = loadEconomyState();
      if (econ.coins < cost) {
        setRollError(`Need ${cost - econ.coins} more Coins! Play matches to earn fast.`);
        return;
      }
      setRollError('');
      setRolling(true);
      playHoopsSfx('roll', mutedRef.current);

      let workingCoins = econ.coins - cost;
      const unlocked = new Set<string>(collection.unlockedIds);
      const pulls: Array<{ style: BallSorcererStyle; isDup: boolean; refund: number }> = [];

      for (let i = 0; i < count; i++) {
        let pulled = rollBallStyle();
        // Guarantee at least Rare on 5th pull of multi-roll
        if (count === 5 && i === 4 && pulled.rarity === 'common') {
          pulled = SHUBUA_STYLES.filter((s) => s.rarity !== 'common')[0];
        }
        const isDup = unlocked.has(pulled.id);
        const refund = isDup ? BALL_RARITY_META[pulled.rarity].refund : 0;
        if (isDup) workingCoins += refund;
        else unlocked.add(pulled.id);
        pulls.push({ style: pulled, isDup, refund });
      }

      window.setTimeout(() => {
        const bestNew = pulls
          .slice()
          .sort((a, b) => {
            const rank = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
            return rank[b.style.rarity] - rank[a.style.rarity];
          })[0].style;

        const nextEcon = { ...econ, coins: workingCoins };
        saveEconomyState(nextEcon);
        setCoins(workingCoins);

        const nextCol: BallCollectionState = {
          unlockedIds: Array.from(unlocked),
          equippedId: bestNew.id,
          totalRolls: collection.totalRolls + count,
        };
        saveBallCollection(nextCol);
        setCollection(nextCol);
        setRollResults(pulls);
        setRolling(false);
        playHoopsSfx(bestNew.rarity === 'mythic' || bestNew.rarity === 'legendary' ? 'win' : 'swish', mutedRef.current);
      }, 650);
    },
    [rolling, collection]
  );

  const equipStyle = useCallback(
    (id: string) => {
      if (!collection.unlockedIds.includes(id)) return;
      const nextCol: BallCollectionState = { ...collection, equippedId: id };
      saveBallCollection(nextCol);
      setCollection(nextCol);
      playHoopsSfx('roll', mutedRef.current);
    },
    [collection]
  );

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && (e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'KeyF' || e.code === 'KeyG')) return;
      if (e.code === 'KeyH') setDockOpen((v) => !v);
      const inp = inputRef.current;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') inp.up = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') inp.down = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') inp.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') inp.right = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') inp.sprint = true;
      if (e.code === 'Space') {
        e.preventDefault();
        inp.shootHeld = true;
      }
      if (e.code === 'KeyQ') inp.crossoverPressed = true;
      if (e.code === 'KeyE') inp.powerPressed = true;
      if (e.code === 'KeyF') inp.stealPressed = true;
      if (e.code === 'KeyG') inp.flowPressed = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const inp = inputRef.current;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') inp.up = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') inp.down = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') inp.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') inp.right = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') inp.sprint = false;
      if (e.code === 'Space') {
        if (inp.shootHeld) inp.shootReleased = true;
        inp.shootHeld = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Three.js scene lifecycle (mounted once)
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
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 560);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    scene.fog = new THREE.FogExp2(0x0b1120, 0.015);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      54,
      (container.clientWidth || 960) / (container.clientHeight || 560),
      0.1,
      140
    );
    camera.position.set(0, 6.2, 8.8);

    // Warm/cool studio + Shibuya stadium lighting rig
    const hemi = new THREE.HemisphereLight(0x88b4ff, 0x261f1a, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
    key.position.set(12, 24, 14);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -16;
    key.shadow.camera.right = 16;
    key.shadow.camera.top = 16;
    key.shadow.camera.bottom = -16;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rim.position.set(-14, 12, -18);
    scene.add(rim);

    const hoopLight = new THREE.PointLight(0xffedd5, 3.2, 22, 1.4);
    hoopLight.position.set(0, 7.2, -10);
    scene.add(hoopLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Extended rooftop apron
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92, metalness: 0.05 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.04;
    apron.receiveShadow = true;
    scene.add(apron);

    // Main Shibuya basketball court
    const courtTex = createCourtTexture(maxAniso);
    const courtMat = new THREE.MeshStandardMaterial({
      map: courtTex,
      roughness: 0.34,
      metalness: 0.08,
    });
    const court = new THREE.Mesh(new THREE.BoxGeometry(COURT_W, 0.08, COURT_L), courtMat);
    court.position.y = -0.04;
    court.receiveShadow = true;
    scene.add(court);

    // Glowing court perimeter neon rail
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.75,
    });
    const neonStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    [-COURT_W / 2 - 0.3, COURT_W / 2 + 0.3].forEach((x) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, COURT_L + 0.6), railMat);
      bar.position.set(x, 0.18, 0);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, COURT_L + 0.4), neonStripMat);
      strip.position.set(x > 0 ? x - 0.12 : x + 0.12, 0.3, 0);
      scene.add(bar, strip);
    });

    // Shibuya skyline skyscrapers surrounding the rooftop court
    const winTex = createWindowTexture(maxAniso);
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const towerMat = new THREE.MeshStandardMaterial({
      map: winTex,
      roughness: 0.42,
      metalness: 0.62,
      emissive: 0x0e1a32,
      emissiveMap: winTex,
      emissiveIntensity: 0.85,
    });
    const towerCount = 24;
    const towers = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < towerCount; i++) {
      const ang = (i / towerCount) * Math.PI * 2;
      const dist = 30 + (i % 3) * 8;
      const h = 18 + ((i * 13) % 28);
      const w = 4.2 + (i % 4) * 1.4;
      dummy.position.set(Math.cos(ang) * dist, h / 2 - 1, Math.sin(ang) * dist - 4);
      dummy.scale.set(w, h, w);
      dummy.rotation.y = ang * 0.4;
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    }
    towers.instanceMatrix.needsUpdate = true;
    towers.computeBoundingSphere();
    scene.add(towers);

    // 4 Corner Floodlight Towers
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1 });
    [
      [-10.5, -12],
      [10.5, -12],
      [-10.5, 11],
      [10.5, 11],
    ].forEach(([lx, lz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 10.5, 10), poleMat);
      pole.position.set(lx, 5.25, lz);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 0.45), poleMat);
      head.position.set(lx, 10.4, lz);
      head.lookAt(0, 1, -4);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.34, 0.1), lampMat);
      bulb.position.set(0, 0, 0.22);
      head.add(bulb);
      scene.add(pole, head);
    });

    // Composite 3D Basketball Hoop Assembly
    const hoopGroup = new THREE.Group();
    scene.add(hoopGroup);

    const padMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.1 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25, metalness: 0.9 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.5), padMat);
    base.position.set(0, 0.45, -12.85);
    base.castShadow = true;
    const stanchion = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.9, 0.28), steelMat);
    stanchion.position.set(0, 2.1, -12.45);
    stanchion.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.3), steelMat);
    arm.position.set(0, 3.65, -11.9);
    hoopGroup.add(base, stanchion, arm);

    const backboardGroup = new THREE.Group();
    backboardGroup.position.set(0, 3.72, -11.45);
    hoopGroup.add(backboardGroup);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      clearcoat: 1,
    });
    const backboard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.38, 0.08), glassMat);
    backboard.renderOrder = 2;
    backboardGroup.add(backboard);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.4 });
    const sqFrame = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.08, 0.12), frameMat);
    sqFrame.position.y = 0.69;
    const sqBot = sqFrame.clone();
    sqBot.position.y = -0.69;
    const sqLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.46, 0.12), frameMat);
    sqLeft.position.x = -1.1;
    const sqRight = sqLeft.clone();
    sqRight.position.x = 1.1;
    const innerRed = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.34, 4),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    innerRed.rotation.z = Math.PI / 4;
    innerRed.position.set(0, -0.18, 0.05);
    backboardGroup.add(sqFrame, sqBot, sqLeft, sqRight, innerRed);

    const rimGroup = new THREE.Group();
    rimGroup.position.set(RIM_X, RIM_Y, RIM_Z);
    hoopGroup.add(rimGroup);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.28, metalness: 0.85, emissive: 0x9a3412, emissiveIntensity: 0.25 });
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.036, 12, 32), rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.castShadow = true;
    rimGroup.add(rimMesh);

    const netMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.2, 0.62, 12, 3, true),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, wireframe: true, transparent: true, opacity: 0.78 })
    );
    netMesh.position.y = -0.32;
    rimGroup.add(netMesh);

    // Basketball mesh with subtle seam stripes
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.45,
      metalness: 0.08,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 18), ballMat);
    ballMesh.castShadow = true;
    const seam1 = new THREE.Mesh(new THREE.TorusGeometry(0.191, 0.008, 6, 24), new THREE.MeshBasicMaterial({ color: 0x111827 }));
    const seam2 = seam1.clone();
    seam2.rotation.y = Math.PI / 2;
    ballMesh.add(seam1, seam2);
    scene.add(ballMesh);

    // Player & AI Defender Rigs
    const playerRig = createPlayerRig(equippedRef.current);
    scene.add(playerRig.group);

    const aiRig = createPlayerRig({
      primaryColor: '#ef4444',
      accentColor: '#f8fafc',
      jerseyColor: '#7f1d1d',
      skinColor: '#e9baa0',
      hairColor: '#1e1b4b',
    });
    scene.add(aiRig.group);

    // Dynamic FX particles pool (sparks on ankle-break, dunk, green release)
    const fxCount = 38;
    const fxMeshes: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
    const fxGeo = new THREE.OctahedronGeometry(0.12, 0);
    for (let i = 0; i < fxCount; i++) {
      const m = new THREE.Mesh(
        fxGeo,
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0 })
      );
      m.visible = false;
      scene.add(m);
      fxMeshes.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }
    const spawnBurst = (x: number, y: number, z: number, colorHex: string, count = 16, power = 6.5) => {
      let left = count;
      for (const fx of fxMeshes) {
        if (left <= 0) break;
        if (fx.life <= 0) {
          fx.life = 0.55 + Math.random() * 0.25;
          fx.mesh.visible = true;
          fx.mesh.position.set(x, y, z);
          const mat = fx.mesh.material as THREE.MeshBasicMaterial;
          mat.color.set(colorHex);
          mat.opacity = 1;
          fx.vel.set(
            (Math.random() - 0.5) * power * 1.6,
            Math.random() * power + 1.5,
            (Math.random() - 0.5) * power * 1.6
          );
          left--;
        }
      }
    };

    // Shockwave ring on court
    const shockMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.05, 36), shockMat);
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.y = 0.05;
    scene.add(shockRing);
    let shockLife = 0;
    const triggerShock = (x: number, z: number, colorHex: string) => {
      shockRing.position.set(x, 0.06, z);
      shockMat.color.set(colorHex);
      shockLife = 0.5;
    };

    const setCallout = (text: string, color = '#facc15', dur = 2.0) => {
      const gs = gameStateRef.current;
      gs.callout = text;
      gs.calloutColor = color;
      gs.calloutTimer = dur;
    };

    const resetPositions = (playerHasBall: boolean) => {
      const gs = gameStateRef.current;
      gs.px = 0;
      gs.pz = -0.8;
      gs.py = 0;
      gs.pvx = 0;
      gs.pvz = 0;
      gs.dx = 0;
      gs.dz = -5.2;
      gs.dStun = 0;
      gs.dJumpY = 0;
      gs.hasBall = playerHasBall;
      gs.ballState = playerHasBall ? 'dribble' : 'ai-hold';
      gs.shooting = false;
      gs.shotMeter = 0;
      gs.aiHoldTimer = playerHasBall ? 0 : 1.15;
    };

    const awardScore = (byPlayer: boolean, pts: number, label: string, color: string) => {
      const gs = gameStateRef.current;
      if (byPlayer) {
        gs.playerScore += pts;
        gs.streak += 1;
        gs.flow = Math.min(100, gs.flow + 24);
        playHoopsSfx(label.includes('DUNK') || label.includes('SLAM') || label.includes('METEOR') ? 'dunk' : 'swish', mutedRef.current);
      } else {
        gs.aiScore += pts;
        gs.streak = 0;
        playHoopsSfx('miss', mutedRef.current);
      }
      gs.netRipple = 1;
      gs.rimBounce = 1;
      gs.scoreResetDelay = 1.05;
      setCallout(label, color, 2.0);
      spawnBurst(RIM_X, RIM_Y, RIM_Z, color, byPlayer ? 22 : 12, 7.5);
      triggerShock(RIM_X, RIM_Z, color);

      if (gs.playerScore >= TARGET_SCORE || gs.aiScore >= TARGET_SCORE) {
        finishMatch();
      }
    };

    const finishMatch = () => {
      const gs = gameStateRef.current;
      const won = gs.playerScore >= gs.aiScore;
      const reward = (won ? 220 : 75) + gs.playerScore * 12 + gs.ankleBreaks * 20 + gs.dunks * 15;
      gs.lastReward = reward;
      const econ = loadEconomyState();
      const nextCoins = econ.coins + reward;
      saveEconomyState({ ...econ, coins: nextCoins });
      setCoins(nextCoins);

      const curBest = scoresRef.current;
      if (gs.playerScore > (curBest.shubuaBestPoints || 0)) {
        const nextScores = saveMiniGameScores({
          shubuaBestPoints: gs.playerScore,
          shubuaBestAnkles: Math.max(curBest.shubuaBestAnkles || 0, gs.ankleBreaks),
        });
        onUpdateScoresRef.current(nextScores);
      }
      playHoopsSfx(won ? 'win' : 'miss', mutedRef.current);
      setPhase('RESULT');
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let lastEquippedId = '';

    const syncRigColors = (s: BallSorcererStyle) => {
      playerRig.jerseyMat.color.set(s.jerseyColor);
      playerRig.accentMat.color.set(s.accentColor);
      playerRig.accentMat.emissive.set(s.primaryColor);
      playerRig.hairMat.color.set(s.hairColor);
      playerRig.skinMat.color.set(s.skinColor);
      playerRig.auraMat.color.set(s.primaryColor);
    };

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const gs = gameStateRef.current;
      const inp = inputRef.current;
      const style = equippedRef.current;

      if (style.id !== lastEquippedId) {
        lastEquippedId = style.id;
        syncRigColors(style);
      }

      if (gs.resetRequested) {
        gs.resetRequested = false;
        gs.playerScore = 0;
        gs.aiScore = 0;
        gs.clockSec = MATCH_SECONDS;
        gs.streak = 0;
        gs.ankleBreaks = 0;
        gs.dunks = 0;
        gs.greens = 0;
        gs.powerCd = 0;
        gs.ankleCd = 0;
        gs.stealCd = 0;
        gs.flow = 0;
        gs.flowActive = false;
        gs.flowTimer = 0;
        gs.feverTimer = 0;
        gs.scoreResetDelay = 0;
        resetPositions(true);
        setCallout('FIRST TO 15 · BREAK ANKLES!', style.primaryColor, 2.2);
      }

      if (phaseRef.current === 'PLAYING') {
        gs.clockSec = Math.max(0, gs.clockSec - dt);
        if (gs.clockSec <= 0) {
          finishMatch();
        }

        gs.powerCd = Math.max(0, gs.powerCd - dt);
        gs.ankleCd = Math.max(0, gs.ankleCd - dt);
        gs.stealCd = Math.max(0, gs.stealCd - dt);
        gs.dStun = Math.max(0, gs.dStun - dt);
        gs.feverTimer = Math.max(0, gs.feverTimer - dt);
        if (gs.flowActive) {
          gs.flowTimer -= dt;
          gs.flow = Math.max(0, (gs.flowTimer / 12) * 100);
          if (gs.flowTimer <= 0) gs.flowActive = false;
        }
        if (gs.calloutTimer > 0) gs.calloutTimer -= dt;
        if (gs.scoreResetDelay > 0) {
          gs.scoreResetDelay -= dt;
          if (gs.scoreResetDelay <= 0 && phaseRef.current === 'PLAYING') {
            resetPositions(!gs.hasBall);
          }
        }

        // Flow Awakening [G]
        if (inp.flowPressed && !gs.flowActive && gs.flow >= 100) {
          inp.flowPressed = false;
          gs.flowActive = true;
          gs.flowTimer = 12;
          gs.shake = 0.5;
          triggerShock(gs.px, gs.pz, style.primaryColor);
          spawnBurst(gs.px, 1.2, gs.pz, style.primaryColor, 22, 8);
          setCallout(`${style.name.toUpperCase()} FLOW AWAKENED!`, style.primaryColor, 2.4);
          playHoopsSfx('power', mutedRef.current);
        }
        inp.flowPressed = false;

        // Player Movement (when not mid-dunk)
        if (gs.ballState !== 'dunk' && gs.scoreResetDelay <= 0) {
          const moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
          const moveZ = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
          const baseSpd = 6.2 + (style.speed / 100) * 3.4;
          const mult = (inp.sprint ? 1.32 : 1) * (gs.flowActive || gs.feverTimer > 0 ? 1.22 : 1) * (gs.shooting ? 0.42 : 1);
          const mag = Math.hypot(moveX, moveZ) || 1;
          const targetVx = moveX !== 0 || moveZ !== 0 ? (moveX / mag) * baseSpd * mult : 0;
          const targetVz = moveX !== 0 || moveZ !== 0 ? (moveZ / mag) * baseSpd * mult : 0;
          gs.pvx = THREE.MathUtils.damp(gs.pvx, targetVx, 11, dt);
          gs.pvz = THREE.MathUtils.damp(gs.pvz, targetVz, 11, dt);
          gs.px = THREE.MathUtils.clamp(gs.px + gs.pvx * dt, -COURT_W / 2 + 1, COURT_W / 2 - 1);
          gs.pz = THREE.MathUtils.clamp(gs.pz + gs.pvz * dt, -COURT_L / 2 + 1.2, COURT_L / 2 - 2.2);

          if (Math.hypot(gs.pvx, gs.pvz) > 0.6) {
            gs.pFacing = Math.atan2(gs.pvx, gs.pvz);
          } else {
            gs.pFacing = Math.atan2(RIM_X - gs.px, RIM_Z - gs.pz);
          }
        }

        const distRim = Math.hypot(gs.px - RIM_X, gs.pz - RIM_Z);
        const distDef = Math.hypot(gs.px - gs.dx, gs.pz - gs.dz);
        const inDunkRange = distRim < 5.0;
        const isThree = distRim >= THREE_PT_R;

        // Crossover Ankle-Breaker [Q]
        if (inp.crossoverPressed && gs.hasBall && gs.ballState === 'dribble' && gs.ankleCd <= 0) {
          inp.crossoverPressed = false;
          gs.ankleCd = Math.max(1.8, 3.2 - (style.handles / 100) * 1.1);
          const side = gs.px >= 0 ? -1 : 1;
          gs.px = THREE.MathUtils.clamp(gs.px + side * 2.5, -COURT_W / 2 + 1, COURT_W / 2 - 1);
          gs.pz = THREE.MathUtils.clamp(gs.pz - 1.2, -COURT_L / 2 + 1.5, COURT_L / 2 - 2);
          spawnBurst(gs.px, 0.8, gs.pz, style.accentColor, 14, 5.5);
          if (distDef < 4.5 && gs.dStun <= 0) {
            gs.dStun = 2.4;
            gs.ankleBreaks += 1;
            gs.flow = Math.min(100, gs.flow + 28);
            gs.shake = 0.55;
            triggerShock(gs.dx, gs.dz, '#facc15');
            spawnBurst(gs.dx, 0.8, gs.dz, '#facc15', 22, 8);
            setCallout('ANKLE BREAKER!!', '#facc15', 2.0);
            playHoopsSfx('ankle', mutedRef.current);
          } else {
            setCallout('SHARP CROSSOVER!', style.primaryColor, 1.1);
            playHoopsSfx('steal', mutedRef.current);
          }
        }
        inp.crossoverPressed = false;

        // Sorcerer Superpower Skill [E]
        if (inp.powerPressed && gs.hasBall && gs.ballState === 'dribble' && gs.powerCd <= 0 && gs.scoreResetDelay <= 0) {
          inp.powerPressed = false;
          gs.powerCd = style.powerCooldown;
          playHoopsSfx('power', mutedRef.current);
          triggerShock(gs.px, gs.pz, style.primaryColor);
          spawnBurst(gs.px, 1.4, gs.pz, style.primaryColor, 26, 9);

          if (style.powerKind === 'limitless-three') {
            gs.ballState = 'shot';
            gs.shotTimer = 0;
            gs.shotDuration = 0.85;
            gs.shotStart.set(gs.px, 2.5, gs.pz);
            gs.shotTarget.set(RIM_X, RIM_Y, RIM_Z);
            gs.shotWillMake = true;
            gs.shotIsGreen = true;
            gs.shotPoints = 3;
            gs.greens += 1;
            setCallout('HOLLOW DEEP 3!! (+3)', '#38bdf8', 2.2);
          } else if (style.powerKind === 'boogie-swap') {
            const tx = gs.px;
            const tz = gs.pz;
            gs.px = gs.dx;
            gs.pz = gs.dz;
            gs.dx = tx;
            gs.dz = tz;
            gs.dStun = 2.0;
            gs.ankleBreaks += 1;
            setCallout('BOOGIE WOOGIE SWAP!', '#f59e0b', 2.0);
          } else if (style.powerKind === 'lightning-ankle') {
            gs.dStun = 2.8;
            gs.ankleBreaks += 1;
            gs.px = THREE.MathUtils.clamp(gs.dx + (gs.dx >= 0 ? -2.2 : 2.2), -COURT_W / 2 + 1, COURT_W / 2 - 1);
            gs.pz = THREE.MathUtils.clamp(gs.dz - 2.2, -COURT_L / 2 + 2, COURT_L / 2 - 2);
            setCallout('VOLT ANKLE-SNAP!', '#22d3ee', 2.0);
          } else if (style.powerKind === 'jackpot-hot') {
            gs.feverTimer = 6.5;
            gs.flow = Math.min(100, gs.flow + 35);
            setCallout('777 JACKPOT HOT HAND!', '#10b981', 2.2);
          } else if (style.powerKind === 'cleave-dunk' || style.powerKind === 'admin-nova' || style.powerKind === 'agito-oop' || style.powerKind === 'dash-dunk') {
            gs.ballState = 'dunk';
            gs.dunkTimer = 0;
            gs.dunkStart.set(gs.px, 0, gs.pz);
            gs.dunkPoints = style.powerKind === 'cleave-dunk' || style.powerKind === 'admin-nova' ? 4 : style.id === 'yuji_dunker' ? 3 : 2;
            gs.dunkLabel = `${style.powerName.toUpperCase()}! (+${gs.dunkPoints})`;
            gs.dunkColor = style.primaryColor;
            gs.dStun = Math.max(gs.dStun, 1.8);
            gs.dunks += 1;
            gs.shake = 0.7;
            setCallout(gs.dunkLabel, style.primaryColor, 2.0);
          }
        }
        inp.powerPressed = false;

        // Shooting / Dunking [Space]
        if (gs.hasBall && gs.ballState === 'dribble' && gs.scoreResetDelay <= 0) {
          if (inp.shootHeld) {
            if (inDunkRange) {
              // Instant soaring 3D dunk!
              inp.shootHeld = false;
              inp.shootReleased = false;
              gs.ballState = 'dunk';
              gs.dunkTimer = 0;
              gs.dunkStart.set(gs.px, 0, gs.pz);
              gs.dunkPoints = 2;
              gs.dunkLabel = gs.dStun > 0 ? 'POSTER SLAM! (+2)' : 'SHIBUYA DUNK! (+2)';
              gs.dunkColor = style.primaryColor;
              gs.dunks += 1;
              playHoopsSfx('power', mutedRef.current);
            } else {
              gs.shooting = true;
              const chargeSpd = gs.feverTimer > 0 ? 1.15 : 1.48;
              gs.shotMeter = Math.min(100, gs.shotMeter + dt * 100 * chargeSpd);
            }
          }
          if (inp.shootReleased && gs.shooting) {
            inp.shootReleased = false;
            gs.shooting = false;
            const greenMin = gs.flowActive || gs.feverTimer > 0 ? 60 : 71;
            const greenMax = gs.flowActive || gs.feverTimer > 0 ? 94 : 88;
            const isGreen = gs.shotMeter >= greenMin && gs.shotMeter <= greenMax;
            const contested = distDef < 2.2 && gs.dStun <= 0;
            const baseChance = isGreen ? 0.98 : Math.max(0.28, (style.shooting / 100) * 0.78 - Math.abs(gs.shotMeter - 80) * 0.012);
            gs.shotWillMake = Math.random() < (contested ? baseChance * 0.72 : baseChance);
            gs.shotIsGreen = isGreen;
            gs.shotPoints = isThree ? 3 : 2;
            if (isGreen) gs.greens += 1;
            gs.ballState = 'shot';
            gs.shotTimer = 0;
            gs.shotDuration = THREE.MathUtils.clamp(0.65 + distRim * 0.032, 0.7, 1.12);
            gs.shotStart.set(gs.px, 2.4, gs.pz);
            gs.shotTarget.set(RIM_X, RIM_Y, RIM_Z);
            setCallout(isGreen ? `GREEN RELEASE! +${gs.shotPoints}` : contested ? 'CONTESTED...' : 'SHOT UP!', isGreen ? '#4ade80' : '#f8fafc', 1.4);
          }
          inp.shootReleased = false;
        }

        // Defense: Steal / Block [F]
        if (inp.stealPressed && !gs.hasBall && gs.stealCd <= 0 && gs.ballState === 'ai-hold') {
          inp.stealPressed = false;
          gs.stealCd = 1.4;
          if (distDef < 3.4) {
            gs.hasBall = true;
            gs.ballState = 'dribble';
            gs.flow = Math.min(100, gs.flow + 20);
            spawnBurst(gs.dx, 1.3, gs.dz, '#38bdf8', 16, 6);
            setCallout('STRIPPED! STEAL!', '#38bdf8', 1.6);
            playHoopsSfx('steal', mutedRef.current);
          } else {
            setCallout('SWIPE MISSED', '#94a3b8', 0.8);
          }
        }
        inp.stealPressed = false;

        // AI Defender / Ballhandler
        if (gs.dStun <= 0 && gs.scoreResetDelay <= 0) {
          if (gs.hasBall) {
            // Defend between player & rim
            const guardX = THREE.MathUtils.lerp(gs.px, RIM_X, 0.34);
            const guardZ = THREE.MathUtils.lerp(gs.pz, RIM_Z, 0.34);
            gs.dx = THREE.MathUtils.damp(gs.dx, guardX, 4.2, dt);
            gs.dz = THREE.MathUtils.damp(gs.dz, guardZ, 4.2, dt);
            gs.dFacing = Math.atan2(gs.px - gs.dx, gs.pz - gs.dz);
          } else if (gs.ballState === 'ai-hold') {
            gs.aiHoldTimer += dt;
            gs.dx = THREE.MathUtils.damp(gs.dx, Math.sin(t * 2.1) * 3.4, 3, dt);
            gs.dz = THREE.MathUtils.damp(gs.dz, -5.8, 2.6, dt);
            gs.dFacing = Math.atan2(RIM_X - gs.dx, RIM_Z - gs.dz);
            if (gs.aiHoldTimer > 1.85) {
              gs.ballState = 'ai-shot';
              gs.shotTimer = 0;
              gs.shotDuration = 0.88;
              gs.shotStart.set(gs.dx, 2.3, gs.dz);
              gs.shotTarget.set(RIM_X, RIM_Y, RIM_Z);
              const playerBlock = Math.hypot(gs.px - gs.dx, gs.pz - gs.dz) < 2.2;
              gs.shotWillMake = Math.random() < (playerBlock ? 0.36 : 0.62);
              gs.shotPoints = 2;
              setCallout('RIVAL SHOOTS!', '#f87171', 1.1);
            }
          }
        }

        // Advance Ball State
        if (gs.ballState === 'dribble') {
          const bounce = Math.abs(Math.sin(t * 7.8));
          const sign = Math.sin(t * 7.8) >= 0 ? 1 : -1;
          if (sign === -1 && gs.lastDribbleSign === 1) playHoopsSfx('dribble', mutedRef.current);
          gs.lastDribbleSign = sign;
          const handX = Math.cos(gs.pFacing) * 0.42;
          const handZ = -Math.sin(gs.pFacing) * 0.42;
          gs.ballPos.set(gs.px + handX, gs.shooting ? 2.15 : 0.22 + bounce * 0.88, gs.pz + handZ);
          ballMat.emissive.set(gs.flowActive || gs.feverTimer > 0 ? style.primaryColor : '#000000');
          ballMat.emissiveIntensity = gs.flowActive || gs.feverTimer > 0 ? 0.6 : 0;
        } else if (gs.ballState === 'dunk') {
          gs.dunkTimer += dt;
          const p = Math.min(1, gs.dunkTimer / 0.56);
          const arc = Math.sin(p * Math.PI);
          gs.px = THREE.MathUtils.lerp(gs.dunkStart.x, RIM_X, p);
          gs.pz = THREE.MathUtils.lerp(gs.dunkStart.z, RIM_Z + 0.55, p);
          gs.py = arc * 2.55;
          gs.pFacing = Math.PI;
          gs.ballPos.set(gs.px, gs.py + 2.1 - (p > 0.72 ? (p - 0.72) * 3.5 : 0), gs.pz - 0.3);
          ballMat.emissive.set(gs.dunkColor);
          ballMat.emissiveIntensity = 1.1;
          if (p >= 1) {
            gs.py = 0;
            gs.shake = 0.9;
            gs.ballState = 'loose';
            gs.ballVel.set(0, -2, 1.5);
            awardScore(true, gs.dunkPoints, gs.dunkLabel, gs.dunkColor);
          }
        } else if (gs.ballState === 'shot' || gs.ballState === 'ai-shot') {
          gs.shotTimer += dt;
          const p = Math.min(1, gs.shotTimer / gs.shotDuration);
          const arcH = gs.shotIsGreen ? 3.55 : 2.95;
          gs.ballPos.lerpVectors(gs.shotStart, gs.shotTarget, p);
          gs.ballPos.y += Math.sin(p * Math.PI) * arcH;
          ballMesh.rotation.x -= dt * 11;
          ballMat.emissive.set(gs.shotIsGreen ? '#4ade80' : '#000000');
          ballMat.emissiveIntensity = gs.shotIsGreen ? 0.95 : 0;
          if (p >= 1) {
            const byPlayer = gs.ballState === 'shot';
            if (gs.shotWillMake) {
              gs.ballState = 'loose';
              gs.hasBall = !byPlayer;
              gs.ballVel.set(0, -3.5, 0.8);
              awardScore(
                byPlayer,
                gs.shotPoints,
                byPlayer ? (gs.shotIsGreen ? `GREEN SWISH! +${gs.shotPoints}` : `BUCKET! +${gs.shotPoints}`) : 'RIVAL SCORES +2',
                byPlayer ? '#4ade80' : '#f87171'
              );
            } else {
              gs.ballState = 'loose';
              gs.hasBall = !byPlayer;
              gs.scoreResetDelay = 0.95;
              gs.rimBounce = 0.8;
              setCallout(byPlayer ? 'BRICK! REBOUND!' : 'RIVAL MISSED!', '#94a3b8', 1.2);
              playHoopsSfx('miss', mutedRef.current);
              gs.ballVel.set((Math.random() - 0.5) * 4, 2.8, 3.8);
            }
          }
        } else if (gs.ballState === 'ai-hold') {
          const bounce = Math.abs(Math.sin(t * 7.2));
          gs.ballPos.set(gs.dx + 0.36, 0.22 + bounce * 0.82, gs.dz);
        } else if (gs.ballState === 'loose') {
          gs.ballVel.y -= 15 * dt;
          gs.ballPos.addScaledVector(gs.ballVel, dt);
          if (gs.ballPos.y < 0.2) {
            gs.ballPos.y = 0.2;
            gs.ballVel.y *= -0.56;
          }
        }
      } else {
        // Attract mode orbit on MENU / RESULT
        gs.px = Math.sin(t * 0.7) * 2.5;
        gs.pz = -1.6 + Math.cos(t * 0.7) * 1.4;
        gs.pFacing = Math.atan2(RIM_X - gs.px, RIM_Z - gs.pz);
        gs.ballPos.set(gs.px + 0.42, 0.24 + Math.abs(Math.sin(t * 6.4)) * 0.82, gs.pz);
      }

      // Sync 3D meshes
      ballMesh.position.copy(gs.ballPos);

      playerRig.group.position.set(gs.px, gs.py, gs.pz);
      playerRig.group.rotation.y = gs.pFacing + Math.PI;
      const runSpeed = Math.hypot(gs.pvx, gs.pvz);
      const stride = runSpeed > 0.5 ? Math.sin(t * 14) * Math.min(0.85, runSpeed * 0.09) : 0;
      playerRig.leftLeg.rotation.x = stride;
      playerRig.rightLeg.rotation.x = -stride;
      playerRig.leftArm.rotation.x = gs.ballState === 'dunk' ? -2.8 : gs.shooting ? -2.3 : -stride * 0.7;
      playerRig.rightArm.rotation.x = gs.ballState === 'dunk' ? -2.9 : gs.shooting ? -2.4 : gs.hasBall ? -0.9 : stride * 0.7;
      playerRig.auraRing.scale.setScalar(gs.flowActive || gs.feverTimer > 0 ? 1.35 + Math.sin(t * 8) * 0.1 : 1.0);
      playerRig.auraMat.opacity = gs.flowActive || gs.feverTimer > 0 ? 0.92 : 0.42;

      aiRig.group.position.set(gs.dx, gs.dJumpY, gs.dz);
      aiRig.group.rotation.y = gs.dFacing + Math.PI;
      aiRig.body.rotation.x = gs.dStun > 0 ? -Math.PI / 2 + 0.1 : 0;
      aiRig.body.position.y = gs.dStun > 0 ? 0.26 : 0;
      aiRig.auraMat.opacity = gs.dStun > 0 ? 0.15 : 0.35;

      // Rim rattle & net ripple
      if (gs.rimBounce > 0) {
        gs.rimBounce = Math.max(0, gs.rimBounce - dt * 4);
        rimGroup.rotation.x = Math.sin(t * 50) * gs.rimBounce * 0.14;
      } else {
        rimGroup.rotation.x = 0;
      }
      if (gs.netRipple > 0) {
        gs.netRipple = Math.max(0, gs.netRipple - dt * 2.5);
        netMesh.scale.set(1 + Math.sin(t * 32) * gs.netRipple * 0.18, 1, 1 + Math.cos(t * 28) * gs.netRipple * 0.18);
      } else {
        netMesh.scale.set(1, 1, 1);
      }

      // Particles & shockwave
      for (const fx of fxMeshes) {
        if (fx.life > 0) {
          fx.life -= dt;
          fx.vel.y -= 13 * dt;
          fx.mesh.position.addScaledVector(fx.vel, dt);
          fx.mesh.rotation.x += dt * 7;
          fx.mesh.rotation.y += dt * 6;
          (fx.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, fx.life * 1.8);
          if (fx.life <= 0) fx.mesh.visible = false;
        }
      }
      if (shockLife > 0) {
        shockLife -= dt;
        const sc = 1 + (0.5 - shockLife) * 7.5;
        shockRing.scale.setScalar(sc);
        shockMat.opacity = Math.max(0, shockLife * 1.6);
      } else {
        shockMat.opacity = 0;
      }

      // Smooth damped camera tracking
      if (phaseRef.current === 'MENU') {
        _vecA.set(Math.sin(t * 0.32) * 11, 5.6, 5.2 + Math.cos(t * 0.32) * 3.8);
        _vecB.set(0, 2.0, -7.2);
      } else {
        _vecA.set(gs.px * 0.68, 4.9 + gs.py * 0.32, gs.pz + 8.9);
        _vecB.set(gs.px * 0.35, 1.9 + gs.py * 0.25, Math.min(gs.pz - 4.5, -8.8));
      }
      if (gs.shake > 0) {
        gs.shake = Math.max(0, gs.shake - dt * 2.8);
        _vecA.x += (Math.random() - 0.5) * gs.shake * 0.8;
        _vecA.y += (Math.random() - 0.5) * gs.shake * 0.6;
      }
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _vecA.x, 7.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _vecA.y, 7.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _vecA.z, 7.2, dt);
      camera.lookAt(_vecB);

      renderer.render(scene, camera);

      // Throttled HUD updates to React (keeps 60fps silky!)
      gs.hudTimer += dt;
      if (gs.hudTimer >= 0.05) {
        gs.hudTimer = 0;
        const distRimNow = Math.hypot(gs.px - RIM_X, gs.pz - RIM_Z);
        setHud({
          playerScore: gs.playerScore,
          aiScore: gs.aiScore,
          clockSec: Math.ceil(gs.clockSec),
          hasBall: gs.hasBall,
          inDunkRange: distRimNow < 5.0,
          isThreeZone: distRimNow >= THREE_PT_R,
          shooting: gs.shooting,
          shotMeter: Math.round(gs.shotMeter),
          powerCd: gs.powerCd,
          powerMaxCd: equippedRef.current.powerCooldown,
          ankleCd: gs.ankleCd,
          flow: Math.round(gs.flow),
          flowActive: gs.flowActive,
          feverSec: Math.ceil(gs.feverTimer),
          callout: gs.callout,
          calloutColor: gs.calloutColor,
          streak: gs.streak,
          ankleBreaks: gs.ankleBreaks,
          dunks: gs.dunks,
          greens: gs.greens,
          lastReward: gs.lastReward,
          playerWon: gs.playerScore >= gs.aiScore,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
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
      courtTex.dispose();
      winTex.dispose();
      renderer.dispose();
    };
  }, []);

  const rarityMeta = BALL_RARITY_META[equippedStyle.rarity];

  return (
    <div className="relative h-[calc(100vh-125px)] min-h-[580px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1120] select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {webglError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0b1120] p-6 text-center">
          <Trophy className="mb-3 h-10 w-10 text-amber-400" />
          <div className="text-lg font-black text-white">3D Court Unavailable</div>
          <p className="mt-1 max-w-sm text-xs text-slate-400">
            WebGL could not initialize in this browser. Enable hardware acceleration to play Shubua Shooting 3D.
          </p>
        </div>
      )}

      {/* Compact Top Scoreboard */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex flex-wrap items-start justify-between gap-2 px-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-700/80 bg-[#0b1120]/90 px-3.5 py-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Shubua Shooting 3D</div>
            <div className="flex items-center gap-2 text-xs font-black text-white">
              <span style={{ color: equippedStyle.primaryColor }}>{equippedStyle.name}</span>
              <span className="text-slate-500">·</span>
              <span style={{ color: rarityMeta.color }}>{rarityMeta.label}</span>
            </div>
          </div>
        </div>

        {phase === 'PLAYING' && (
          <div className="flex items-center gap-4 rounded-xl border border-slate-700/80 bg-[#0b1120]/92 px-5 py-2 tabular-nums">
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase text-sky-400">You</div>
              <div className="text-2xl font-black leading-none text-white">{hud.playerScore}</div>
            </div>
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase text-slate-400">First to {TARGET_SCORE}</div>
              <div className="text-lg font-black leading-none text-amber-300">
                {Math.floor(hud.clockSec / 60)}:{String(hud.clockSec % 60).padStart(2, '0')}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase text-rose-400">Rival</div>
              <div className="text-2xl font-black leading-none text-white">{hud.aiScore}</div>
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
            className="flex items-center gap-1.5 rounded-xl border border-sky-400/60 bg-sky-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
          >
            <Dices className="h-3.5 w-3.5" />
            <span>Roll Style</span>
          </button>
          <button
            type="button"
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={() => setMuted((m) => !m)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-[#0b1120]/90 text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Live Event Callout */}
      {phase === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-x-0 top-18 z-20 flex justify-center px-3">
          <div
            className="rounded-lg border border-white/15 bg-[#090d16]/85 px-3.5 py-1 text-xs font-black uppercase tracking-wider"
            style={{ color: hud.calloutColor }}
          >
            {hud.callout}
          </div>
        </div>
      )}

      {/* Green-Release Shot Timing Bar */}
      {phase === 'PLAYING' && hud.shooting && (
        <div className="pointer-events-none absolute inset-x-0 bottom-28 z-20 flex flex-col items-center gap-1 px-4">
          <div className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
            Release inside green! {hud.isThreeZone ? '3-Pointer' : '2-Pointer'}
          </div>
          <div className="relative h-4 w-72 overflow-hidden rounded-full border-2 border-white/70 bg-slate-950">
            <div
              className="absolute inset-y-0 bg-emerald-400/90"
              style={{
                left: hud.flowActive || hud.feverSec > 0 ? '60%' : '71%',
                width: hud.flowActive || hud.feverSec > 0 ? '34%' : '17%',
              }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-white/40"
              style={{ width: `${hud.shotMeter}%` }}
            />
            <div
              className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow"
              style={{ left: `${hud.shotMeter}%` }}
            />
          </div>
        </div>
      )}

      {/* MENU Overlay */}
      {phase === 'MENU' && !rollOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#060911]/52 px-4 text-center">
          <div className="text-xs font-black uppercase tracking-[0.22em] text-amber-300">
            3D Basketball Zero · Sorcerer Hoops
          </div>
          <h2 className="mt-1 text-4xl font-black tracking-tight text-white sm:text-5xl">
            SHUBUA SHOOTING
          </h2>
          <p className="mt-2 max-w-md text-xs sm:text-sm text-slate-200">
            Roll for sorcerer styles with coins, break ankles, hit green-release 3-pointers, soar for superpower dunks, and dominate the Shibuya rooftop court.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={startMatch}
              className="rounded-xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              Play 1v1 Match
            </button>
            <button
              type="button"
              onClick={() => setRollOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-sky-400/70 bg-[#0b1120]/90 px-5 py-3 text-sm font-black text-sky-300 hover:bg-slate-900 cursor-pointer"
            >
              <Dices className="h-4 w-4" />
              Roll Sorcerer ({BALL_SPIN_COST_SINGLE} Coins)
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[11px] font-semibold text-slate-300">
            <span>WASD Move</span>
            <span>·</span>
            <span>Shift Sprint</span>
            <span>·</span>
            <span>Q Break Ankles</span>
            <span>·</span>
            <span>Hold Space Shoot / Dunk</span>
            <span>·</span>
            <span>E Superpower</span>
          </div>
        </div>
      )}

      {/* RESULT Overlay */}
      {phase === 'RESULT' && !rollOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#060911]/80 px-4 text-center">
          <Trophy className={`mb-2 h-11 w-11 ${hud.playerWon ? 'text-amber-400' : 'text-slate-400'}`} />
          <h2 className="text-3xl font-black text-white">
            {hud.playerWon ? 'VICTORY!' : 'FINAL BUZZER'}
          </h2>
          <div className="mt-1 text-2xl font-black text-amber-300 tabular-nums">
            {hud.playerScore} – {hud.aiScore}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs font-bold text-slate-200 tabular-nums">
            <span>Ankle Breaks: {hud.ankleBreaks}</span>
            <span>·</span>
            <span>Dunks: {hud.dunks}</span>
            <span>·</span>
            <span>Greens: {hud.greens}</span>
            <span>·</span>
            <span className="text-amber-300">+{hud.lastReward} Coins</span>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={startMatch}
              className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Rematch
            </button>
            <button
              type="button"
              onClick={() => setRollOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-sky-400/70 bg-slate-900 px-5 py-2.5 text-sm font-black text-sky-300 hover:bg-slate-800 cursor-pointer"
            >
              <Dices className="h-4 w-4" />
              Spend Coins to Roll
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Controls Dock */}
      {phase === 'PLAYING' && !rollOpen && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1.5 px-2">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700 bg-[#0b1120]/90 px-3 py-1 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
          </button>
          {dockOpen && (
            <div className="pointer-events-auto flex max-w-[94vw] flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-700/90 bg-[#0b1120]/92 px-3 py-2.5">
              <button
                type="button"
                onPointerDown={() => {
                  inputRef.current.shootHeld = true;
                }}
                onPointerUp={() => {
                  if (inputRef.current.shootHeld) inputRef.current.shootReleased = true;
                  inputRef.current.shootHeld = false;
                }}
                onPointerLeave={() => {
                  if (inputRef.current.shootHeld) inputRef.current.shootReleased = true;
                  inputRef.current.shootHeld = false;
                }}
                disabled={!hud.hasBall}
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {hud.inDunkRange ? 'DUNK [Space]' : hud.isThreeZone ? '3PT SHOT [Hold Space]' : 'SHOOT [Hold Space]'}
              </button>
              <button
                type="button"
                onClick={() => {
                  inputRef.current.crossoverPressed = true;
                }}
                disabled={!hud.hasBall || hud.ankleCd > 0.1}
                className="rounded-xl border border-sky-400/60 bg-slate-900 px-3.5 py-2 text-xs font-black text-sky-300 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {hud.ankleCd > 0.1 ? `Cross ${hud.ankleCd.toFixed(1)}s` : 'Break Ankles [Q]'}
              </button>
              <button
                type="button"
                onClick={() => {
                  inputRef.current.powerPressed = true;
                }}
                disabled={!hud.hasBall || hud.powerCd > 0.1}
                className="flex items-center gap-1 rounded-xl border px-3.5 py-2 text-xs font-black text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: equippedStyle.primaryColor,
                  backgroundColor: hud.powerCd > 0.1 ? '#0f172a' : `${equippedStyle.primaryColor}33`,
                }}
              >
                <Zap className="h-3.5 w-3.5" style={{ color: equippedStyle.primaryColor }} />
                <span>{hud.powerCd > 0.1 ? `${hud.powerCd.toFixed(1)}s` : `${equippedStyle.powerName} [E]`}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  inputRef.current.stealPressed = true;
                }}
                disabled={hud.hasBall}
                className="rounded-xl border border-rose-400/60 bg-slate-900 px-3.5 py-2 text-xs font-black text-rose-300 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Steal [F]
              </button>
              <button
                type="button"
                onClick={() => {
                  inputRef.current.flowPressed = true;
                }}
                disabled={hud.flow < 100 || hud.flowActive}
                className="flex items-center gap-1 rounded-xl border border-amber-400/60 bg-slate-900 px-3.5 py-2 text-xs font-black text-amber-300 disabled:opacity-45 cursor-pointer whitespace-nowrap tabular-nums"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{hud.flowActive ? 'FLOW ON' : `Flow ${hud.flow}% [G]`}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Sorcerer Style Gacha Roll Modal */}
      {rollOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060911]/90 p-4">
          <div className="flex max-h-[92%] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-[#0d1322] p-5 text-slate-100">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-lg font-black text-white">Sorcerer Style Roll</div>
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
                {rolling ? 'Spinning...' : `Roll ×1 (${BALL_SPIN_COST_SINGLE} Coins)`}
              </button>
              <button
                type="button"
                disabled={rolling}
                onClick={() => handleRoll(5)}
                className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {rolling ? 'Spinning...' : `Roll ×5 (${BALL_SPIN_COST_FIVE} Coins)`}
              </button>
              {rollError && <span className="text-xs font-bold text-rose-400">{rollError}</span>}
            </div>

            {rollResults.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                {rollResults.map((r, i) => {
                  const rm = BALL_RARITY_META[r.style.rarity];
                  return (
                    <div
                      key={`${r.style.id}-${i}`}
                      className="rounded-xl border p-3"
                      style={{ borderColor: rm.color, backgroundColor: rm.bg }}
                    >
                      <div className="text-[10px] font-black uppercase" style={{ color: rm.color }}>
                        {rm.label} {r.isDup ? `· Dup +${r.refund}` : '· NEW!'}
                      </div>
                      <div className="text-sm font-black text-white">{r.style.name}</div>
                      <div className="text-[11px] text-slate-300">{r.style.powerName}</div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {SHUBUA_STYLES.map((st) => {
                const owned = collection.unlockedIds.includes(st.id);
                const equipped = collection.equippedId === st.id;
                const rm = BALL_RARITY_META[st.rarity];
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!owned}
                    onClick={() => equipStyle(st.id)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors ${
                      equipped
                        ? 'border-amber-400 bg-slate-800/90'
                        : owned
                        ? 'border-slate-700 bg-slate-900 hover:border-slate-500 cursor-pointer'
                        : 'border-slate-800 bg-slate-950/70 opacity-60 cursor-default'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase" style={{ color: rm.color }}>
                        {rm.label}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {equipped ? 'Equipped' : owned ? 'Equip' : 'Locked'}
                      </span>
                    </div>
                    <div className="text-sm font-black text-white">{st.name}</div>
                    <div className="text-[11px] text-slate-300">{st.powerName} — {st.powerDesc}</div>
                    <div className="mt-1 flex gap-2 text-[10px] font-bold text-slate-400 tabular-nums">
                      <span>SPD {st.speed}</span>
                      <span>3PT {st.shooting}</span>
                      <span>DNK {st.dunk}</span>
                      <span>HND {st.handles}</span>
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
