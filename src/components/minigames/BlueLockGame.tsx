import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Crosshair,
  Dices,
  Flame,
  RotateCcw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { loadEconomyState, saveEconomyState } from '../../game/economy';
import { MiniGameInviteModal, TouchJoystickPad } from './MiniGameControls';
import { AnimeCutInData, AnimeCutInOverlay, JjsCooldownDock } from './AnimeJuiceOverlay';
import { useMiniGameRoom } from './miniGameNet';
import {
  TrailRibbon,
  createBillboardTexture,
  createCurvedFaceMesh,
  createGradientSkyDome,
  createOverheadLightRig,
} from './arenaVisuals';
import {
  BLUE_LOCK_STYLES,
  EGO_RARITY_META,
  EGO_SPIN_COST_FIVE,
  EGO_SPIN_COST_SINGLE,
  EgoCollectionState,
  EgoistStyle,
  getEgoStyleById,
  loadEgoCollection,
  rollEgoStyle,
  saveEgoCollection,
} from './blueLockData';
import { MiniGameScores, saveMiniGameScores } from './scores';

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
  initialRoomCode?: string | null;
  playerName?: string;
}

type MatchPhase = 'LOBBY' | 'PLAYING' | 'RESULT';
type Difficulty = 'rookie' | 'pro' | 'egoist';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface Shockwave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface HudData {
  playerGoals: number;
  aiGoals: number;
  clockSec: number;
  hasBall: boolean;
  charging: boolean;
  shotMeter: number;
  feintCd: number;
  weaponCd: number;
  flow: number;
  flowActive: boolean;
  anklesBroken: number;
  saves: number;
  banner: string;
  bannerColor: string;
  coinsEarned: number;
}

const PITCH_W = 24;
const PITCH_L = 40;
const HALF_W = PITCH_W / 2;
const HALF_L = PITCH_L / 2;
const GOAL_W = 7.4;
const GOAL_H = 3.2;
const BALL_R = 0.42;
const MAX_PARTICLES = 180;

function damp(curr: number, target: number, lambda: number, dt: number): number {
  return curr + (target - curr) * (1 - Math.exp(-lambda * dt));
}

function dampAngle(curr: number, target: number, lambda: number, dt: number): number {
  let diff = target - curr;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return curr + diff * (1 - Math.exp(-lambda * dt));
}

function makePitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  // Mowed emerald stripes
  const stripes = 12;
  const sh = c.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#116d43' : '#0f5f3a';
    ctx.fillRect(0, i * sh, c.width, sh);
  }
  // White pitch markings
  ctx.strokeStyle = 'rgba(236,253,245,0.88)';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, c.width - 40, c.height - 40);
  // Midfield line & circle
  ctx.beginPath();
  ctx.moveTo(20, c.height / 2);
  ctx.lineTo(c.width - 20, c.height / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  // Blue Lock diamond accent inside center circle
  ctx.strokeStyle = 'rgba(34,211,238,0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(c.width / 2, c.height / 2 - 44);
  ctx.lineTo(c.width / 2 + 30, c.height / 2);
  ctx.lineTo(c.width / 2, c.height / 2 + 44);
  ctx.lineTo(c.width / 2 - 30, c.height / 2);
  ctx.closePath();
  ctx.stroke();
  // Penalty boxes
  ctx.strokeStyle = 'rgba(236,253,245,0.88)';
  ctx.lineWidth = 6;
  ctx.strokeRect(110, 20, c.width - 220, 150);
  ctx.strokeRect(110, c.height - 170, c.width - 220, 150);
  // Goal crease arcs
  ctx.beginPath();
  ctx.arc(c.width / 2, 170, 50, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height - 170, 50, Math.PI, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeHexWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#071326';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = 'rgba(34,211,238,0.34)';
  ctx.lineWidth = 2;
  const r = 28;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < 8; row++) {
    for (let col = -1; col < 14; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 ? dy / 2 : 0);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        const px = cx + Math.cos(a) * (r - 2);
        const py = cy + Math.sin(a) * (r - 2);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoccerBallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 256);
  // Crisp Blue Lock hex panels
  const drawPent = (cx: number, cy: number, rad: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 3;
    ctx.stroke();
  };
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const cx = (col + (row % 2 ? 0.5 : 0.15)) * 102;
      const cy = 48 + row * 80;
      drawPent(cx, cy, 24, '#0b1120');
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStrikerRig(jersey: string, accent: string, hairColor = '#0f172a'): {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  auraRing: THREE.Mesh;
} {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: jersey, roughness: 0.42, metalness: 0.15 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f3d0b5', roughness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.28,
    roughness: 0.3,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#0b1120', roughness: 0.35 });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.26, 0.85, 0.26);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(-0.2, 0.42, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.position.set(0.2, 0.42, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Shorts
  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.38, 0.42), bootMat);
  shorts.position.y = 0.88;
  group.add(shorts);

  // Torso jersey + sculpted shoulders
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.44), bodyMat);
  torso.position.y = 1.48;
  torso.castShadow = true;
  group.add(torso);
  [-0.44, 0.44].forEach((sx) => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), bodyMat);
    sh.position.set(sx, 1.76, 0);
    group.add(sh);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.62, 8), skinMat);
    arm.position.set(sx * 1.08, 1.38, 0);
    group.add(arm);
  });

  // Chest chevron accent + crisp collar
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.46), trimMat);
  stripe.position.y = 1.62;
  group.add(stripe);

  // Head + sharp anime eye face decal + spiky hair cluster
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 16), skinMat);
  head.position.y = 2.18;
  head.castShadow = true;
  group.add(head);

  // Curved transparent anime face hugging the sphere head cleanly (zero flat square sticker!)
  const face = createCurvedFaceMesh(0.29, accent, false);
  face.position.y = 2.18;
  group.add(face);

  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.48 });
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  hairCap.position.set(0, 2.24, -0.02);
  group.add(hairCap);
  [[-0.16, 2.48, -0.04, 0.42], [0.16, 2.48, -0.04, -0.42], [0, 2.54, -0.06, 0]].forEach(([hx, hy, hz, rz]) => {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 6), hairMat);
    sp.position.set(hx, hy, hz);
    sp.rotation.z = rz;
    group.add(sp);
  });

  // Ground Ego aura ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.94, 28),
    new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  group.add(auraRing);

  return { group, leftLeg, rightLeg, auraRing };
}

function buildGoalFrame(zPos: number, accent: string): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.25,
    metalness: 0.55,
    emissive: accent,
    emissiveIntensity: 0.22,
  });
  const dir = zPos < 0 ? -1 : 1;

  // Left & Right posts
  [-1, 1].forEach((side) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, GOAL_H, 12), postMat);
    post.position.set(side * (GOAL_W / 2), GOAL_H / 2, zPos);
    g.add(post);

    const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, GOAL_H, 10), postMat);
    backPost.position.set(side * (GOAL_W / 2), GOAL_H / 2, zPos + dir * 2.2);
    g.add(backPost);
  });

  // Crossbar
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, GOAL_W + 0.22, 12), postMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, GOAL_H, zPos);
  g.add(bar);

  // Translucent woven net panels
  const netMat = new THREE.MeshBasicMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0.28,
    wireframe: true,
    side: THREE.DoubleSide,
  });
  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, GOAL_H, 14, 7), netMat);
  backNet.position.set(0, GOAL_H / 2, zPos + dir * 2.2);
  g.add(backNet);
  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, 2.2, 14, 4), netMat);
  topNet.rotation.x = Math.PI / 2;
  topNet.position.set(0, GOAL_H, zPos + dir * 1.1);
  g.add(topNet);
  [-1, 1].forEach((side) => {
    const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, GOAL_H, 4, 7), netMat);
    sideNet.rotation.y = Math.PI / 2;
    sideNet.position.set(side * (GOAL_W / 2), GOAL_H / 2, zPos + dir * 1.1);
    g.add(sideNet);
  });

  return g;
}

function playSoccerSfx(kind: 'kick' | 'goal' | 'save' | 'feint' | 'weapon' | 'brick' | 'flow', muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'kick') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(62, t + 0.11);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.start(t);
      osc.stop(t + 0.13);
    } else if (kind === 'weapon' || kind === 'flow') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(kind === 'flow' ? 220 : 280, t);
      osc.frequency.exponentialRampToValueAtTime(980, t + 0.24);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.start(t);
      osc.stop(t + 0.3);
    } else if (kind === 'feint') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.12);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.start(t);
      osc.stop(t + 0.15);
    } else if (kind === 'save' || kind === 'brick') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(kind === 'brick' ? 140 : 240, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.14);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.start(t);
      osc.stop(t + 0.17);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, t);
      osc.frequency.setValueAtTime(659.25, t + 0.11);
      osc.frequency.setValueAtTime(783.99, t + 0.22);
      osc.frequency.setValueAtTime(1046.5, t + 0.34);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.start(t);
      osc.stop(t + 0.68);
    }
    window.setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // ignore WebAudio restrictions
  }
}

export function BlueLockGame({ scores, onUpdateScores, initialRoomCode = null, playerName = 'Egoist' }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<MatchPhase>('LOBBY');
  const [difficulty, setDifficulty] = useState<Difficulty>('pro');
  const [muted, setMuted] = useState(false);
  const [showRollModal, setShowRollModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [collection, setCollection] = useState<EgoCollectionState>(() => loadEgoCollection());
  const [coins, setCoins] = useState<number>(() => loadEconomyState().coins);
  const [rolledStyles, setRolledStyles] = useState<EgoistStyle[] | null>(null);
  const [rollToast, setRollToast] = useState('');
  const [cutIn, setCutIn] = useState<AnimeCutInData | null>(null);
  const cutInIdRef = useRef(0);
  const fireCutIn = useCallback((title: string, subtitle: string, color: string, impact = false) => {
    cutInIdRef.current += 1;
    setCutIn({ id: cutInIdRef.current, title, subtitle, color, impact });
  }, []);

  const [hud, setHud] = useState<HudData>({
    playerGoals: 0,
    aiGoals: 0,
    clockSec: 90,
    hasBall: true,
    charging: false,
    shotMeter: 0,
    feintCd: 0,
    weaponCd: 0,
    flow: 0,
    flowActive: false,
    anklesBroken: 0,
    saves: 0,
    banner: '',
    bannerColor: '#22d3ee',
    coinsEarned: 0,
  });

  const phaseRef = useRef<MatchPhase>('LOBBY');
  const diffRef = useRef<Difficulty>('pro');
  const mutedRef = useRef(false);
  const equippedRef = useRef<EgoistStyle>(getEgoStyleById(collection.equippedId));
  const scoresRef = useRef(scores);
  const onUpdateScoresRef = useRef(onUpdateScores);
  const keysRef = useRef<Set<string>>(new Set());
  const joyRef = useRef({ dx: 0, dz: 0 });
  const peerRef = useRef<{ x: number; z: number; active: boolean; lastTs: number }>({
    x: 0,
    z: -10,
    active: false,
    lastTs: 0,
  });

  const startMatchRef = useRef<() => void>(() => {});
  const startChargeRef = useRef<() => void>(() => {});
  const releaseShotRef = useRef<() => void>(() => {});
  const triggerFeintRef = useRef<() => void>(() => {});
  const triggerWeaponRef = useRef<() => void>(() => {});
  const triggerFlowRef = useRef<() => void>(() => {});

  phaseRef.current = phase;
  diffRef.current = difficulty;
  mutedRef.current = muted;
  equippedRef.current = getEgoStyleById(collection.equippedId);
  scoresRef.current = scores;
  onUpdateScoresRef.current = onUpdateScores;

  const { status: roomStatus, joinRoom, leaveRoom, sendState, sendEvent } = useMiniGameRoom(
    'blue_lock',
    playerName,
    initialRoomCode,
    (peer) => {
      peerRef.current = { x: peer.x, z: peer.z, active: true, lastTs: performance.now() };
    },
    (ev) => {
      if (ev.event === 'start_match') startMatchRef.current();
    }
  );
  const sendStateRef = useRef(sendState);
  sendStateRef.current = sendState;
  const peerConnectedRef = useRef(false);
  peerConnectedRef.current = roomStatus.peerCount > 0;

  const awardCoins = useCallback((amount: number) => {
    const eco = loadEconomyState();
    const nextCoins = eco.coins + amount;
    saveEconomyState({ ...eco, coins: nextCoins });
    setCoins(nextCoins);
  }, []);

  const handleRoll = (count: 1 | 5) => {
    const cost = count === 5 ? EGO_SPIN_COST_FIVE : EGO_SPIN_COST_SINGLE;
    const eco = loadEconomyState();
    if (eco.coins < cost) {
      setRollToast(`Need ${cost} coins (you have ${eco.coins}). Score goals to earn fast!`);
      return;
    }
    let nextCoins = eco.coins - cost;
    const pulled: EgoistStyle[] = [];
    const unlocked = new Set(collection.unlockedIds);
    let refundTotal = 0;
    for (let i = 0; i < count; i++) {
      const s = rollEgoStyle();
      pulled.push(s);
      if (unlocked.has(s.id)) refundTotal += EGO_RARITY_META[s.rarity].refund;
      else unlocked.add(s.id);
    }
    nextCoins += refundTotal;
    saveEconomyState({ ...eco, coins: nextCoins });
    setCoins(nextCoins);

    const best = [...pulled].sort((a, b) => {
      const order = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
      return order[b.rarity] - order[a.rarity];
    })[0];
    const nextCol: EgoCollectionState = {
      unlockedIds: Array.from(unlocked),
      equippedId: best ? best.id : collection.equippedId,
      totalRolls: collection.totalRolls + count,
    };
    saveEgoCollection(nextCol);
    setCollection(nextCol);
    setRolledStyles(pulled);
    setRollToast(refundTotal > 0 ? `Duplicate refund: +${refundTotal} coins!` : `Equipped ${best.name}!`);
    playSoccerSfx('goal', muted);
  };

  const handleEquip = (id: string) => {
    if (!collection.unlockedIds.includes(id)) return;
    const nextCol = { ...collection, equippedId: id };
    saveEgoCollection(nextCol);
    setCollection(nextCol);
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        if (phaseRef.current === 'PLAYING') e.preventDefault();
      }
      if (!e.repeat && phaseRef.current === 'PLAYING') {
        if (k === ' ') startChargeRef.current();
        if (k === 'q') triggerFeintRef.current();
        if (k === 'e') triggerWeaponRef.current();
        if (k === 'g') triggerFlowRef.current();
      }
      keysRef.current.add(k);
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      if (k === ' ' && phaseRef.current === 'PLAYING') releaseShotRef.current();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040a18');
    scene.fog = new THREE.Fog('#050d20', 38, 86);
    scene.add(createGradientSkyDome('#020611', '#071b38', '#0284c7', 96));

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 130);
    camera.position.set(0, 12, 22);
    camera.lookAt(0, 1, -6);

    scene.add(new THREE.HemisphereLight('#bae6fd', '#0f3f2a', 1.1));
    const sun = new THREE.DirectionalLight('#f8fafc', 2.0);
    sun.position.set(10, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    scene.add(sun);

    const cyanRim = new THREE.PointLight('#22d3ee', 22, 46);
    cyanRim.position.set(-11, 8, -14);
    scene.add(cyanRim);
    const blueRim = new THREE.PointLight('#3b82f6', 20, 46);
    blueRim.position.set(11, 8, -14);
    scene.add(blueRim);

    // Emerald Striped Soccer Pitch
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_W, PITCH_L),
      new THREE.MeshStandardMaterial({ map: makePitchTexture(), roughness: 0.65, metalness: 0.06 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    scene.add(pitch);

    // Sleek Architectural Blue Lock Ribbed Steel Arches Overhead (zero low-poly wireframe sphere!)
    const archMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.8, roughness: 0.28 });
    const ribLedMat = new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.72 });
    [-16, -8, 0, 8, 16].forEach((az) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.34, 8, 40, Math.PI), archMat);
      arch.position.set(0, 4.5, az);
      scene.add(arch);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(15.15, 0.08, 6, 40, Math.PI), ribLedMat);
      rib.position.set(0, 4.5, az);
      scene.add(rib);
    });

    // Overhead Blue Lock Floodlight Truss Ring
    scene.add(createOverheadLightRig(16.5, 16.5, '#22d3ee'));

    // Mounted Steel-Framed Blue Lock Jumbotron Scoreboards
    const blSigns: Array<[string, string, string, string, string, number, number, number, number]> = [
      ['BLUE LOCK', 'EGOIST STRIKER PROJECT', '#041227', '#0f172a', '#22d3ee', 0, 8.2, -HALF_L - 2.3, 0],
      ['METAVISION', 'BREAK THEIR ANKLES', '#091124', '#172554', '#facc15', -HALF_W - 0.12, 7.6, -6, Math.PI / 2],
      ['FLOW STATE', '14 EGOIST STYLES', '#091124', '#172554', '#38bdf8', HALF_W + 0.12, 7.6, -6, -Math.PI / 2],
    ];
    blSigns.forEach(([title, sub, a, b, acc, x, y, z, ry]) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(11.8, 4.1, 0.28),
        archMat
      );
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(11.3, 3.6),
        new THREE.MeshBasicMaterial({ map: createBillboardTexture(title, sub, a, b, acc) })
      );
      face.position.z = 0.15;
      frame.add(face);
      frame.position.set(x, y, z);
      frame.rotation.y = ry;
      scene.add(frame);
    });

    // Crisp Corner Flags at all 4 corners of the pitch
    const flagPoleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.7, roughness: 0.3 });
    const flagClothMat = new THREE.MeshBasicMaterial({ color: '#22d3ee', side: THREE.DoubleSide });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), flagPoleMat);
      pole.position.set(sx * (HALF_W - 0.1), 0.75, sz * (HALF_L - 0.1));
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.38), flagClothMat);
      cloth.position.set(sx * (HALF_W - 0.38), 1.32, sz * (HALF_L - 0.1));
      scene.add(pole, cloth);
    });

    // Lush Volumetric Soccer Ball Motion Trail
    const ballTrail = new TrailRibbon(14, '#22d3ee', 0.32);
    scene.add(ballTrail.mesh);

    // Iconic Blue Lock Hexagonal Perimeter Walls
    const hexTex = makeHexWallTexture();
    const wallMat = new THREE.MeshStandardMaterial({
      map: hexTex,
      roughness: 0.4,
      metalness: 0.55,
      emissive: '#0c4a6e',
      emissiveIntensity: 0.3,
    });
    const stripMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    [-1, 1].forEach((side) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.5, PITCH_L + 4), wallMat);
      w.position.set(side * (HALF_W + 0.5), 2.75, 0);
      scene.add(w);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, PITCH_L + 4), stripMat);
      s.position.set(side * (HALF_W + 0.15), 5.5, 0);
      scene.add(s);
    });
    [-1, 1].forEach((end) => {
      const bw = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 1.5, 5.5, 0.6), wallMat);
      bw.position.set(0, 2.75, end * (HALF_L + 2.6));
      scene.add(bw);
    });

    // Goals
    scene.add(buildGoalFrame(-HALF_L, '#22d3ee'));
    scene.add(buildGoalFrame(HALF_L, '#fb7185'));

    // PBR Hex Soccer Ball
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R, 24, 24),
      new THREE.MeshPhysicalMaterial({
        map: makeSoccerBallTexture(),
        roughness: 0.24,
        metalness: 0.08,
        clearcoat: 0.72,
      })
    );
    ballMesh.castShadow = true;
    scene.add(ballMesh);

    const ballHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 24),
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ballHalo.rotation.x = -Math.PI / 2;
    scene.add(ballHalo);

    // Striker Rigs
    let pRig = buildStrikerRig(equippedRef.current.primaryColor, equippedRef.current.accentColor);
    scene.add(pRig.group);
    const defRig = buildStrikerRig('#dc2626', '#fda4af', '#1e293b');
    scene.add(defRig.group);
    const gkRig = buildStrikerRig('#f59e0b', '#fef08a', '#0f172a');
    scene.add(gkRig.group);

    // Particles & Shockwaves
    const pPositions = new Float32Array(MAX_PARTICLES * 3);
    const pColors = new Float32Array(MAX_PARTICLES * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
    const pPoints = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        size: 0.42,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(pPoints);
    const particles: Particle[] = [];
    const shockwaves: Shockwave[] = [];

    const spawnBurst = (x: number, y: number, z: number, colors: string[], count: number, spd = 10) => {
      for (let i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.4 + Math.random() * 0.9);
        particles.push({
          x,
          y,
          z,
          vx: Math.cos(a) * s,
          vy: 2 + Math.random() * s * 0.85,
          vz: Math.sin(a) * s,
          life: 0.45 + Math.random() * 0.5,
          maxLife: 0.95,
          color: new THREE.Color(colors[i % colors.length]),
        });
      }
    };

    const spawnShockwave = (x: number, y: number, z: number, color: string, maxScale: number) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.72, 28),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      scene.add(m);
      shockwaves.push({ mesh: m, life: 0.45, maxLife: 0.45, maxScale });
    };

    // Game Simulation State
    let px = 0, pz = 9, pvx = 0, pvz = 0, pFacing = Math.PI;
    let dx = 0, dz = -5.5, dvx = 0, dvz = 0, defStun = 0;
    let gkx = 0, gkDive = 0;
    let bx = 0, by = BALL_R, bz = 8, bvx = 0, bvy = 0, bvz = 0, bCurve = 0;
    let hasBall = true;
    let shotLock = 0;
    let dribbleDodgeTimer = 0;
    let charging = false;
    let shotMeter = 0;
    let feintCd = 0;
    let weaponCd = 0;
    let flow = 0;
    let flowActive = false;
    let flowTimer = 0;
    let pGoals = 0;
    let aGoals = 0;
    let clockSec = 90;
    let anklesBroken = 0;
    let saves = 0;
    let resetTimer = 0;
    let hitstop = 0;
    let shake = 0;
    let banner = '';
    let bannerColor = '#22d3ee';
    let bannerTimer = 0;
    let coinsEarned = 0;
    let hudTick = 0;
    let lastStyleId = equippedRef.current.id;

    const showBanner = (t: string, c: string, dur = 1.6) => {
      banner = t;
      bannerColor = c;
      bannerTimer = dur;
    };

    const resetKickoff = (playerGetsBall: boolean) => {
      px = 0; pz = playerGetsBall ? 9.5 : 11; pvx = 0; pvz = 0; pFacing = Math.PI;
      dx = 0; dz = -5.5; dvx = 0; dvz = 0; defStun = 0;
      gkx = 0; gkDive = 0;
      bx = 0; by = BALL_R; bz = playerGetsBall ? 8.2 : -3.5; bvx = 0; bvy = 0; bvz = 0; bCurve = 0;
      hasBall = playerGetsBall;
      charging = false;
      shotMeter = 0;
      shotLock = 0.25;
    };

    const rebuildPlayerRig = (s: EgoistStyle) => {
      scene.remove(pRig.group);
      pRig = buildStrikerRig(s.primaryColor, s.accentColor);
      scene.add(pRig.group);
      lastStyleId = s.id;
    };

    const startNewMatch = () => {
      rebuildPlayerRig(equippedRef.current);
      pGoals = 0;
      aGoals = 0;
      clockSec = 90;
      anklesBroken = 0;
      saves = 0;
      flow = 25;
      flowActive = false;
      flowTimer = 0;
      feintCd = 0;
      weaponCd = 0;
      coinsEarned = 0;
      resetTimer = 0;
      resetKickoff(true);
      showBanner('KICKOFF · EGO ON!', '#22d3ee', 1.4);
      phaseRef.current = 'PLAYING';
      setPhase('PLAYING');
    };
    startMatchRef.current = startNewMatch;

    const fireShot = (power: number, curveAmt: number, isWeapon = false) => {
      const style = equippedRef.current;
      hasBall = false;
      shotLock = 0.45;
      charging = false;

      let aimX = Math.sin(pFacing) * -1.4 + joyRef.current.dx * 3.1;
      if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) aimX -= 2.4;
      if (keysRef.current.has('d') || keysRef.current.has('arrowright')) aimX += 2.4;
      aimX = Math.max(-GOAL_W * 0.44, Math.min(GOAL_W * 0.44, aimX));

      // Strict green-only mechanic: shooting over 86% skies/bricks WIDE!
      const overGreen = !isWeapon && power > 0.86;
      const inGreen = isWeapon || (power >= 0.68 && power <= 0.86);

      let targetX = aimX;
      let speed = 22 + style.shoot * 0.14 + (flowActive ? 8 : 0);
      let lift = 3.2;

      if (overGreen) {
        targetX = (aimX >= 0 ? 1 : -1) * (GOAL_W * 0.72 + Math.random() * 2.2);
        lift = 7.4;
        speed = 29;
        showBanner('OVER GREEN · SKYED!!', '#fb7185', 1.3);
        playSoccerSfx('brick', mutedRef.current);
      } else if (inGreen) {
        targetX = aimX === 0 ? (gkx > 0 ? -2.85 : 2.85) : aimX;
        speed += isWeapon ? 11 : 6;
        lift = 2.6;
        if (!isWeapon) showBanner('EGOIST GREEN SHOT!!', '#4ade80', 1.1);
        flow = Math.min(100, flow + 18);
        spawnBurst(bx, by, bz, [style.auraColor, '#4ade80', '#ffffff'], 34, 8);
        playSoccerSfx(isWeapon ? 'weapon' : 'kick', mutedRef.current);
      } else {
        // Early release = weaker shot toward center
        speed = 14 + power * 10;
        targetX *= 0.4;
        showBanner('EARLY SHOT', '#cbd5e1', 0.8);
        playSoccerSfx('kick', mutedRef.current);
      }

      const ddx = targetX - bx;
      const ddz = -HALF_L - bz;
      const dist = Math.max(0.5, Math.hypot(ddx, ddz));
      bvx = (ddx / dist) * speed;
      bvz = (ddz / dist) * speed;
      bvy = lift;
      bCurve = curveAmt * (0.6 + style.curve / 100);
      shake = Math.max(shake, isWeapon ? 0.38 : 0.18);
    };

    startChargeRef.current = () => {
      if (phaseRef.current !== 'PLAYING' || !hasBall || resetTimer > 0) return;
      charging = true;
      shotMeter = 0;
    };
    releaseShotRef.current = () => {
      if (!charging) return;
      const curveDir = keysRef.current.has('a') || keysRef.current.has('arrowleft') ? 1 : keysRef.current.has('d') || keysRef.current.has('arrowright') ? -1 : 0.4;
      fireShot(shotMeter, curveDir * 10, false);
    };
    triggerFeintRef.current = () => {
      if (phaseRef.current !== 'PLAYING' || feintCd > 0) return;
      feintCd = 2.6;
      dribbleDodgeTimer = 0.72; // Real Blue Lock Rivals dribble-dodge i-frames!
      const dir = (joyRef.current.dx || (keysRef.current.has('d') ? 1 : keysRef.current.has('a') ? -1 : Math.random() > 0.5 ? 1 : -1));
      pvx += dir * 19;
      pvz -= 9.5;
      spawnBurst(px, 0.6, pz, ['#22d3ee', '#ffffff'], 26, 7);
      playSoccerSfx('feint', mutedRef.current);
      const distDef = Math.hypot(dx - px, dz - pz);
      if (distDef < 4.8 && hasBall) {
        defStun = 2.25;
        anklesBroken += 1;
        flow = Math.min(100, flow + 26);
        shake = Math.max(shake, 0.34);
        fireCutIn('ANKLE BREAKER', 'PERFECT DRIBBLE DODGE', '#facc15', true);
        showBanner('ANKLES SHATTERED!!', '#facc15', 1.25);
        spawnShockwave(dx, 0.1, dz, '#facc15', 4.6);
      } else {
        showBanner('METAVISION FEINT!', '#22d3ee', 0.85);
      }
    };
    triggerWeaponRef.current = () => {
      if (phaseRef.current !== 'PLAYING' || weaponCd > 0) return;
      const style = equippedRef.current;
      weaponCd = 5.4;
      fireCutIn(style.weaponName.toUpperCase(), style.name.toUpperCase(), style.accentColor, true);
      if (style.weaponKind === 'godspeed_sprint' || style.weaponKind === 'monster_dribble' || style.weaponKind === 'king_chop') {
        pvz -= 21;
        pvx += (Math.random() > 0.5 ? 1 : -1) * 7;
        defStun = Math.hypot(dx - px, dz - pz) < 6.5 ? 2.0 : defStun;
        flow = Math.min(100, flow + 20);
        spawnBurst(px, 0.8, pz, [style.auraColor, '#facc15', '#ffffff'], 42, 9);
        spawnShockwave(px, 0.15, pz, style.auraColor, 4.8);
        showBanner(`${style.weaponName.toUpperCase()}!!`, style.accentColor, 1.25);
        playSoccerSfx('weapon', mutedRef.current);
        shake = Math.max(shake, 0.34);
      } else if (hasBall || Math.hypot(bx - px, bz - pz) < 4.5) {
        hasBall = true;
        bx = px;
        bz = pz - 0.8;
        const curveBoost = style.weaponKind === 'curve_shot' || style.weaponKind === 'beautiful_pass' ? 22 : style.weaponKind === 'kaiser_impact' ? 14 : 6;
        showBanner(`${style.weaponName.toUpperCase()}!!`, style.accentColor, 1.45);
        fireShot(0.78, (gkx >= 0 ? 1 : -1) * curveBoost, true);
        spawnShockwave(px, 0.2, pz, style.auraColor, 5.5);
      } else {
        // Magnetic Black-Hole Trap pull to player feet!
        bx = px;
        bz = pz - 0.9;
        bvx = 0; bvy = 0; bvz = 0;
        hasBall = true;
        showBanner('BLACK HOLE TRAP!', '#38bdf8', 1.1);
        playSoccerSfx('weapon', mutedRef.current);
      }
    };
    triggerFlowRef.current = () => {
      if (phaseRef.current !== 'PLAYING' || flow < 100 || flowActive) return;
      flowActive = true;
      flowTimer = 8.5;
      flow = 100;
      const style = equippedRef.current;
      spawnShockwave(px, 0.15, pz, '#22d3ee', 7.2);
      spawnBurst(px, 1.2, pz, ['#22d3ee', '#38bdf8', '#facc15', '#ffffff'], 78, 12);
      shake = Math.max(shake, 0.58);
      fireCutIn('FLOW AWAKENED', `${style.name.toUpperCase()} · EGO 100%`, '#22d3ee', true);
      showBanner('FLOW EGO AWAKENED!!', '#22d3ee', 1.6);
      playSoccerSfx('flow', mutedRef.current);
    };

    const scoreGoal = (who: 'player' | 'ai') => {
      if (resetTimer > 0) return;
      if (who === 'player') {
        pGoals += 1;
        flow = Math.min(100, flow + 25);
        fireCutIn('GOAL!', `${equippedRef.current.name.toUpperCase()} STRIKE`, '#22d3ee', true);
        showBanner('GOOOOAL!! EGOIST STRIKE!', '#22d3ee', 1.85);
        spawnBurst(bx, 1.6, -HALF_L, ['#22d3ee', '#facc15', '#4ade80', '#ffffff'], 96, 14);
        spawnShockwave(bx, 0.2, -HALF_L, '#22d3ee', 9.0);
      } else {
        aGoals += 1;
        showBanner('RIVAL COUNTER GOAL!', '#fb7185', 1.7);
        spawnBurst(bx, 1.6, HALF_L, ['#fb7185', '#f97316', '#ffffff'], 72, 12);
        spawnShockwave(bx, 0.2, HALF_L, '#fb7185', 7.5);
      }
      shake = 0.78;
      hitstop = 0.1;
      resetTimer = 1.65;
      playSoccerSfx('goal', mutedRef.current);
    };

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += rawDt;

      if (hitstop > 0) {
        hitstop = Math.max(0, hitstop - rawDt);
      } else {
        const dt = rawDt;

        if (phaseRef.current === 'LOBBY') {
          if (lastStyleId !== equippedRef.current.id) rebuildPlayerRig(equippedRef.current);
          const a = elapsed * 0.28;
          camera.position.set(Math.sin(a) * 19, 10.5, Math.cos(a) * 19);
          camera.lookAt(0, 1.2, -2);
          pRig.group.position.set(0, 0, 5.5);
          pRig.group.rotation.y = Math.PI;
          defRig.group.position.set(0, 0, -5.5);
          gkRig.group.position.set(Math.sin(elapsed * 1.4) * 2.1, 0, -HALF_L + 1.2);
          ballMesh.position.set(0, BALL_R + Math.abs(Math.sin(elapsed * 2.2)) * 0.2, 4.1);
          ballHalo.position.set(ballMesh.position.x, 0.05, ballMesh.position.z);
        }

        if (phaseRef.current === 'PLAYING') {
          if (resetTimer > 0) {
            resetTimer -= dt;
            if (resetTimer <= 0) resetKickoff(true);
          } else {
            clockSec = Math.max(0, clockSec - dt);
            if (clockSec <= 0) {
              const won = pGoals >= aGoals;
              const reward = (won ? (diffRef.current === 'egoist' ? 140 : diffRef.current === 'pro' ? 95 : 65) : 30) + pGoals * 10;
              coinsEarned = reward;
              awardCoins(reward);
              const nextScores = saveMiniGameScores({
                blueLockBestGoals: Math.max(scoresRef.current.blueLockBestGoals, pGoals),
                blueLockBestWins: won ? scoresRef.current.blueLockBestWins + 1 : scoresRef.current.blueLockBestWins,
              });
              onUpdateScoresRef.current(nextScores);
              phaseRef.current = 'RESULT';
              setPhase('RESULT');
            }

            feintCd = Math.max(0, feintCd - dt);
            weaponCd = Math.max(0, weaponCd - dt);
            shotLock = Math.max(0, shotLock - dt);
            dribbleDodgeTimer = Math.max(0, dribbleDodgeTimer - dt);
            defStun = Math.max(0, defStun - dt);
            // Dynamic Industrial Flow Lighting Shift!
            cyanRim.intensity = flowActive ? 38 : 22;
            blueRim.intensity = flowActive ? 32 : 20;
            if (flowActive) {
              scene.fog = new THREE.Fog('#031830', 34, 80);
            } else {
              scene.fog = new THREE.Fog('#050d20', 38, 86);
            }
            if (flowActive) {
              flowTimer -= dt;
              flow = Math.max(0, (flowTimer / 8.5) * 100);
              if (flowTimer <= 0) flowActive = false;
            } else {
              flow = Math.min(100, flow + 1.8 * dt);
            }

            if (charging) {
              shotMeter = Math.min(1, shotMeter + 1.15 * dt);
              if (shotMeter >= 1) releaseShotRef.current();
            }

            // Player movement
            let mx = joyRef.current.dx;
            let mz = joyRef.current.dz;
            if (keysRef.current.has('w') || keysRef.current.has('arrowup')) mz -= 1;
            if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) mz += 1;
            if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) mx -= 1;
            if (keysRef.current.has('d') || keysRef.current.has('arrowright')) mx += 1;
            const mLen = Math.hypot(mx, mz);
            if (mLen > 1) {
              mx /= mLen;
              mz /= mLen;
            }
            const style = equippedRef.current;
            const maxSpd = (10.5 + style.speed * 0.065) * (flowActive ? 1.28 : 1) * (charging ? 0.62 : 1);
            pvx = damp(pvx, mx * maxSpd, 11, dt);
            pvz = damp(pvz, mz * maxSpd, 11, dt);
            px = Math.max(-HALF_W + 0.8, Math.min(HALF_W - 0.8, px + pvx * dt));
            pz = Math.max(-HALF_L + 1.4, Math.min(HALF_L - 1.2, pz + pvz * dt));
            if (Math.hypot(pvx, pvz) > 0.5) {
              pFacing = dampAngle(pFacing, Math.atan2(pvx, pvz), 12, dt);
            }

            // Defender AI (or live peer rival)
            const usingPeer = peerConnectedRef.current && peerRef.current.active && performance.now() - peerRef.current.lastTs < 1500;
            if (usingPeer) {
              dx = damp(dx, peerRef.current.x, 12, dt);
              dz = damp(dz, peerRef.current.z, 12, dt);
            } else if (defStun <= 0) {
              const diffMult = diffRef.current === 'egoist' ? 1.08 : diffRef.current === 'pro' ? 0.88 : 0.64;
              const targetX = hasBall ? px : bx;
              const targetZ = hasBall ? Math.min(pz - 1.5, pz) : bz;
              const ddx = targetX - dx;
              const ddz = targetZ - dz;
              const dDist = Math.max(0.1, Math.hypot(ddx, ddz));
              const dSpd = 10.6 * diffMult;
              dvx = damp(dvx, (ddx / dDist) * dSpd, 7, dt);
              dvz = damp(dvz, (ddz / dDist) * dSpd, 7, dt);
              dx = Math.max(-HALF_W + 1, Math.min(HALF_W - 1, dx + dvx * dt));
              dz = Math.max(-HALF_L + 2.5, Math.min(HALF_L - 2, dz + dvz * dt));
              // Tackle attempt — dodged cleanly during dribble-dodge i-frames!
              if (hasBall && Math.hypot(dx - px, dz - pz) < 1.3 && !flowActive) {
                if (dribbleDodgeTimer > 0) {
                  defStun = 1.6;
                  anklesBroken += 1;
                  flow = Math.min(100, flow + 16);
                  showBanner('DRIBBLE DODGE!!', '#38bdf8', 0.9);
                  playSoccerSfx('feint', mutedRef.current);
                } else {
                  hasBall = false;
                  shotLock = 0.6;
                  bvz = 16;
                  bvx = (dx > px ? -1 : 1) * 5;
                  showBanner('TACKLED!', '#fb7185', 0.9);
                  playSoccerSfx('save', mutedRef.current);
                }
              }
            }

            // Goalkeeper AI
            const gkSpd = diffRef.current === 'egoist' ? 9.5 : diffRef.current === 'pro' ? 7.6 : 5.4;
            const gkTargetX = Math.max(-GOAL_W * 0.42, Math.min(GOAL_W * 0.42, bx));
            gkx = damp(gkx, gkTargetX, gkSpd * 0.8, dt);
            if (gkDive > 0) gkDive = Math.max(0, gkDive - dt * 2);

            // Ball physics & dribble magnet
            if (hasBall) {
              const targetBx = px + Math.sin(pFacing) * 1.15;
              const targetBz = pz + Math.cos(pFacing) * 1.15;
              bx = damp(bx, targetBx, 16, dt);
              bz = damp(bz, targetBz, 16, dt);
              by = BALL_R;
              ballMesh.rotation.x += Math.hypot(pvx, pvz) * dt * 1.6;
            } else {
              // Curve magnus force!
              bvx += bCurve * dt;
              bCurve *= Math.exp(-1.4 * dt);
              bvy -= 14.5 * dt;
              bx += bvx * dt;
              by += bvy * dt;
              bz += bvz * dt;
              if (by <= BALL_R) {
                by = BALL_R;
                if (bvy < -2) bvy = -bvy * 0.55;
                else bvy = 0;
                bvx *= Math.exp(-1.1 * dt);
                bvz *= Math.exp(-1.1 * dt);
              }
              ballMesh.rotation.x -= bvz * dt * 1.4;
              ballMesh.rotation.z -= bvx * dt * 1.4;

              // Pickup ball again
              if (shotLock <= 0 && by < 1.8 && Math.hypot(bx - px, bz - pz) < 1.45) {
                hasBall = true;
              }

              // Side wall bounce
              if (Math.abs(bx) > HALF_W - BALL_R) {
                bx = Math.sign(bx) * (HALF_W - BALL_R);
                bvx = -bvx * 0.72;
              }

              // Check GK save!
              const nearGk = Math.abs(bz - (-HALF_L + 1.2)) < 1.15 && Math.abs(bx - gkx) < 1.5 && by < GOAL_H;
              if (nearGk && bvz < -2) {
                const saveChance = bvz < -30 ? 0.14 : 0.72;
                if (Math.random() < saveChance) {
                  bvz = Math.abs(bvz) * 0.58 + 5;
                  bvx = (bx - gkx) * 6;
                  gkDive = 1;
                  saves += 1;
                  showBanner('KEEPER SAVE!!', '#facc15', 1.0);
                  spawnBurst(bx, by, bz, ['#facc15', '#ffffff'], 24, 6);
                  playSoccerSfx('save', mutedRef.current);
                }
              }

              // Check goal lines
              if (bz < -HALF_L - 0.15) {
                if (Math.abs(bx) < GOAL_W / 2 - 0.2 && by < GOAL_H) {
                  scoreGoal('player');
                } else {
                  showBanner(by >= GOAL_H ? 'OVER THE BAR!' : 'WIDE OF POST!', '#cbd5e1', 1.0);
                  resetTimer = 1.1;
                }
              } else if (bz > HALF_L + 0.15) {
                if (Math.abs(bx) < GOAL_W / 2 - 0.2 && by < GOAL_H) {
                  scoreGoal('ai');
                } else {
                  bz = HALF_L - 0.5;
                  bvz = -Math.abs(bvz) * 0.65;
                }
              }
            }

            if (peerConnectedRef.current) {
              sendStateRef.current({ x: px, z: pz, score: pGoals });
            }

            // Smooth camera follow looking downfield toward rival goal
            const camX = damp(camera.position.x, px * 0.58, 4.5, dt);
            const camZ = damp(camera.position.z, pz + 11.8, 4.5, dt);
            camera.position.set(camX, damp(camera.position.y, 7.6, 4.5, dt), camZ);
            camera.lookAt(px * 0.45, 1.35, Math.min(pz - 8, -4));
          }

          // Animate rigs
          const pWalk = Math.hypot(pvx, pvz);
          pRig.group.position.set(px, 0, pz);
          pRig.group.rotation.y = pFacing;
          pRig.leftLeg.rotation.x = Math.sin(elapsed * 14) * Math.min(0.65, pWalk * 0.05);
          pRig.rightLeg.rotation.x = -Math.sin(elapsed * 14) * Math.min(0.65, pWalk * 0.05);
          (pRig.auraRing.material as THREE.MeshBasicMaterial).opacity = flowActive ? 0.92 : 0.45;
          (pRig.auraRing.material as THREE.MeshBasicMaterial).color.set(flowActive ? '#22d3ee' : equippedRef.current.accentColor);

          defRig.group.position.set(dx, defStun > 0 ? 0.22 : 0, dz);
          defRig.group.rotation.z = defStun > 0 ? 0.68 : 0;
          gkRig.group.position.set(gkx, 0, -HALF_L + 1.2);
          gkRig.group.rotation.z = gkDive > 0 ? Math.sign(bx - gkx) * 0.72 : 0;

          ballMesh.position.set(bx, by, bz);
          ballHalo.position.set(bx, 0.05, bz);
          (ballHalo.material as THREE.MeshBasicMaterial).opacity = charging || flowActive ? 0.85 : 0.35;
        }

        if (shake > 0.005) {
          camera.position.x += (Math.random() - 0.5) * shake;
          camera.position.y += (Math.random() - 0.5) * shake * 0.55;
          shake *= Math.exp(-8.5 * dt);
        } else {
          shake = 0;
        }

        if (bannerTimer > 0) {
          bannerTimer -= dt;
          if (bannerTimer <= 0) banner = '';
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life -= dt;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          p.vy -= 13 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
        }
        for (let i = 0; i < MAX_PARTICLES; i++) {
          if (i < particles.length) {
            const p = particles[i];
            pPositions[i * 3] = p.x;
            pPositions[i * 3 + 1] = p.y;
            pPositions[i * 3 + 2] = p.z;
            const fade = Math.max(0.1, p.life / p.maxLife);
            pColors[i * 3] = p.color.r * fade;
            pColors[i * 3 + 1] = p.color.g * fade;
            pColors[i * 3 + 2] = p.color.b * fade;
          } else {
            pPositions[i * 3] = 0;
            pPositions[i * 3 + 1] = -99;
            pPositions[i * 3 + 2] = 0;
          }
        }
        pGeo.attributes.position.needsUpdate = true;
        pGeo.attributes.color.needsUpdate = true;

        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.life -= dt;
          if (sw.life <= 0) {
            scene.remove(sw.mesh);
            sw.mesh.geometry.dispose();
            (sw.mesh.material as THREE.Material).dispose();
            shockwaves.splice(i, 1);
            continue;
          }
          const u = 1 - sw.life / sw.maxLife;
          const sc = 0.6 + u * sw.maxScale;
          sw.mesh.scale.set(sc, sc, 1);
          (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9;
        }
      }

      // Drive blazing Blue Lock ball speed ribbon when flying or in Flow!
      if (phaseRef.current === 'PLAYING' && (!hasBall || flowActive)) {
        ballTrail.push(bx, by, bz, flowActive ? '#22d3ee' : equippedRef.current.auraColor, 0.9);
      } else {
        ballTrail.clear();
      }

      renderer.render(scene, camera);

      hudTick += rawDt;
      if (hudTick >= 0.065) {
        hudTick = 0;
        setHud({
          playerGoals: pGoals,
          aiGoals: aGoals,
          clockSec,
          hasBall,
          charging,
          shotMeter,
          feintCd,
          weaponCd,
          flow,
          flowActive,
          anklesBroken,
          saves,
          banner,
          bannerColor,
          coinsEarned,
        });
      }

      if (isSoftwareGl) {
        window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 42);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      pmrem.dispose();
      envTex.dispose();
      ballTrail.dispose();
      pGeo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [awardCoins]);

  const equipped = getEgoStyleById(collection.equippedId);
  const mins = Math.floor(hud.clockSec / 60);
  const secs = Math.floor(hud.clockSec % 60);

  return (
    <div className="relative h-[calc(100vh-145px)] min-h-[520px] w-full overflow-hidden rounded-2xl border-2 border-cyan-500/50 bg-[#060b18] select-none">
      <div ref={mountRef} className="h-full w-full" />

      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3">
        {phase !== 'LOBBY' ? (
          <div className="pointer-events-auto flex items-center gap-4 rounded-xl border border-cyan-500/40 bg-[#060d1c]/90 px-4 py-2">
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase tracking-wider text-cyan-400">YOU</div>
              <div className="font-mono-tabular text-2xl font-black text-white">{hud.playerGoals}</div>
            </div>
            <div className="border-x border-slate-700 px-4 text-center">
              <div className="font-mono-tabular text-lg font-black text-amber-300">
                {mins}:{secs.toString().padStart(2, '0')}
              </div>
              <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">BLUE LOCK</div>
            </div>
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase tracking-wider text-rose-400">RIVAL</div>
              <div className="font-mono-tabular text-2xl font-black text-white">{hud.aiGoals}</div>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-[#060d1c]/90 px-3 py-2">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="font-mono-tabular text-sm font-black text-amber-300">{coins.toLocaleString()}</span>
            <span className="text-[10px] font-bold text-slate-400">COINS</span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/50 bg-[#060d1c]/90 px-3 py-2 text-xs font-bold text-sky-300 hover:border-sky-300 cursor-pointer"
          >
            <Users className="h-4 w-4" />
            <span>{roomStatus.roomCode ? roomStatus.roomCode : 'Invite'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label="Toggle Sound"
            className="rounded-xl border border-slate-700 bg-[#060d1c]/90 p-2 text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Center Shot Meter (Strict Green Zone: 68% - 86%!) */}
      {phase === 'PLAYING' && hud.charging && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-20 w-56 -translate-x-1/2 rounded-xl border border-white/25 bg-[#060d1c]/92 p-2">
          <div className="mb-1 flex justify-between text-[10px] font-black">
            <span className="text-slate-300">RELEASE IN GREEN</span>
            <span className={hud.shotMeter > 0.86 ? 'text-rose-400' : hud.shotMeter >= 0.68 ? 'text-emerald-400' : 'text-sky-300'}>
              {hud.shotMeter > 0.86 ? 'OVER!' : hud.shotMeter >= 0.68 ? 'GREEN!' : 'POWER'}
            </span>
          </div>
          <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="absolute inset-y-0 left-[68%] right-[14%] bg-emerald-400/75" />
            <div className="absolute inset-y-0 left-[86%] right-0 bg-rose-500/65" />
            <div
              className="absolute inset-y-0 w-1.5 bg-white shadow-[0_0_8px_#fff]"
              style={{ left: `${Math.min(99, hud.shotMeter * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Event Banner */}
      {hud.banner && phase === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-x-0 top-36 z-20 flex justify-center">
          <div
            className="rounded-xl border border-white/20 bg-[#050a16]/90 px-5 py-1.5 font-display text-lg sm:text-2xl font-black uppercase tracking-wide"
            style={{ color: hud.bannerColor }}
          >
            {hud.banner}
          </div>
        </div>
      )}

      {/* Main 3D Lobby */}
      {phase === 'LOBBY' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 bg-gradient-to-t from-[#050914] via-[#050914]/90 to-transparent p-4 sm:p-6">
          <div className="pointer-events-auto flex w-full max-w-3xl flex-col gap-3 rounded-2xl border border-cyan-500/40 bg-[#081122]/95 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                  3D Egoist Striker Arena · {BLUE_LOCK_STYLES.length} Styles
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-black text-white">Blue Lock</h2>
                <div className="mt-1 text-xs text-slate-300">
                  Break ankles with <span className="font-bold text-cyan-300">Metavision Feint</span>, unleash your <span className="font-bold text-amber-300">Egoist Weapon</span>, and hit the <span className="font-bold text-emerald-300">Green Zone</span>!
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-right">
                <div className="text-sm font-black text-white">{equipped.name}</div>
                <div className="text-[10px] font-semibold text-cyan-300">Weapon: {equipped.weaponName}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-1.5">
                {(['rookie', 'pro', 'egoist'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-black uppercase cursor-pointer ${
                      difficulty === d
                        ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRollModal(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/20 px-4 py-2.5 text-xs font-black text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                >
                  <Dices className="h-4 w-4" />
                  Roll Egoists ({collection.unlockedIds.length}/{BLUE_LOCK_STYLES.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (roomStatus.roomCode && roomStatus.peerCount > 0) sendEvent('start_match');
                    startMatchRef.current();
                  }}
                  className="flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-cyan-300 cursor-pointer"
                >
                  <Flame className="h-4 w-4" />
                  PLAY MATCH
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Playing Controls: Touch Joystick + JJS-Style Minimalist Bottom-Center Ability Dock */}
      {phase === 'PLAYING' && (
        <>
          <div className="absolute bottom-4 left-4 z-20">
            <TouchJoystickPad
              accentColor="#22d3ee"
              onChange={(dx, dz) => {
                joyRef.current = { dx, dz };
              }}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
            <JjsCooldownDock
              meterLabel="FLOW"
              meterValue={hud.flow}
              meterColor="#22d3ee"
              meterActive={hud.flowActive}
              onActivateMeter={() => triggerFlowRef.current()}
              slots={[
                {
                  keyLabel: 'Q',
                  name: 'Dribble',
                  cooldown: hud.feintCd,
                  maxCooldown: 2.6,
                  accent: '#38bdf8',
                  onPress: () => triggerFeintRef.current(),
                },
                {
                  keyLabel: 'E',
                  name: 'Weapon',
                  cooldown: hud.weaponCd,
                  maxCooldown: 5.4,
                  accent: '#facc15',
                  onPress: () => triggerWeaponRef.current(),
                },
                {
                  keyLabel: 'Space',
                  name: 'Shoot',
                  cooldown: 0,
                  maxCooldown: 1,
                  accent: '#4ade80',
                  active: hud.charging,
                  onPress: () => startChargeRef.current(),
                  onHoldEnd: () => releaseShotRef.current(),
                },
              ]}
            />
          </div>
        </>
      )}

      {/* Cinematic Anime Cut-In + Stark Impact Frame Overlay */}
      <AnimeCutInOverlay cutIn={cutIn} />

      {/* Match Result */}
      {phase === 'RESULT' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050914]/88 p-4">
          <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border-2 border-cyan-400/70 bg-[#091224] p-6 text-center">
            <div className="text-xs font-black uppercase tracking-widest text-cyan-400">
              {hud.playerGoals >= hud.aiGoals ? 'EGOIST VICTORY!' : 'MATCH OVER'}
            </div>
            <h3 className="font-display text-4xl font-black text-white">
              {hud.playerGoals} - {hud.aiGoals}
            </h3>
            <div className="grid w-full grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
              <div>
                <div className="text-slate-400">Ankles</div>
                <div className="font-mono-tabular text-lg font-black text-white">{hud.anklesBroken}</div>
              </div>
              <div>
                <div className="text-slate-400">GK Saves</div>
                <div className="font-mono-tabular text-lg font-black text-cyan-300">{hud.saves}</div>
              </div>
              <div>
                <div className="text-slate-400">Coins</div>
                <div className="font-mono-tabular text-lg font-black text-amber-300">+{hud.coinsEarned}</div>
              </div>
            </div>
            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={() => {
                  phaseRef.current = 'LOBBY';
                  setPhase('LOBBY');
                }}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Lobby &amp; Roll
              </button>
              <button
                type="button"
                onClick={() => startMatchRef.current()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-black text-slate-950 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Rematch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Roll Egoist Styles Modal */}
      {showRollModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#050914]/92 p-4">
          <div className="flex max-h-[90%] w-full max-w-2xl flex-col gap-3 overflow-hidden rounded-2xl border border-slate-700 bg-[#0b1326] p-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="text-base font-black text-white">Roll Blue Lock Egoists ({BLUE_LOCK_STYLES.length})</div>
                <div className="text-[11px] text-amber-300">Balance: {coins.toLocaleString()} coins</div>
              </div>
              <button
                type="button"
                onClick={() => setShowRollModal(false)}
                aria-label="Close Roll Modal"
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleRoll(1)}
                className="flex-1 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                Roll x1 ({EGO_SPIN_COST_SINGLE} coins)
              </button>
              <button
                type="button"
                onClick={() => handleRoll(5)}
                className="flex-1 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-cyan-300 cursor-pointer"
              >
                Roll x5 ({EGO_SPIN_COST_FIVE} coins)
              </button>
            </div>
            {rollToast && <div className="text-center text-xs font-bold text-cyan-300">{rollToast}</div>}
            {rolledStyles && (
              <div className="flex flex-wrap justify-center gap-2 rounded-xl border border-cyan-500/40 bg-slate-950 p-2.5">
                {rolledStyles.map((s, i) => (
                  <div
                    key={`${s.id}-${i}`}
                    className="rounded-lg border px-2.5 py-1 text-xs font-black"
                    style={{
                      borderColor: EGO_RARITY_META[s.rarity].color,
                      color: EGO_RARITY_META[s.rarity].color,
                      backgroundColor: EGO_RARITY_META[s.rarity].bg,
                    }}
                  >
                    {s.name}
                  </div>
                ))}
              </div>
            )}
            <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {BLUE_LOCK_STYLES.map((s) => {
                const owned = collection.unlockedIds.includes(s.id);
                const active = collection.equippedId === s.id;
                const rar = EGO_RARITY_META[s.rarity];
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!owned}
                    onClick={() => handleEquip(s.id)}
                    className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-cyan-400 bg-cyan-950/35'
                        : owned
                          ? 'border-slate-700 bg-slate-900/90 hover:border-slate-500 cursor-pointer'
                          : 'border-slate-800 bg-slate-950/60 opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-white">{s.name}</span>
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase"
                        style={{ backgroundColor: rar.bg, color: rar.color }}
                      >
                        {rar.label}
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-cyan-300">
                      {s.title} · {s.weaponName}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      SPD {s.speed} · SHO {s.shoot} · DRB {s.dribble} · CRV {s.curve}
                    </div>
                    <div className="text-[10px] text-slate-300">
                      {active ? 'Equipped' : owned ? 'Tap to Equip' : 'Locked — Roll to unlock'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Invite Anyone Modal */}
      {showInviteModal && (
        <MiniGameInviteModal
          gameId="blue_lock"
          gameTitle="Blue Lock"
          status={roomStatus}
          onJoinRoom={joinRoom}
          onLeaveRoom={leaveRoom}
          onClose={() => setShowInviteModal(false)}
        />
      )}
    </div>
  );
}
