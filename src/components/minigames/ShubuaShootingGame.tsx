import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Coins,
  Dices,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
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
  createShotClockTexture,
  createSkyscraperFacadeTexture,
  createStadiumCrowdRing,
} from './arenaVisuals';
import {
  BALL_RARITY_META,
  BALL_SPIN_COST_FIVE,
  BALL_SPIN_COST_SINGLE,
  BallCollectionState,
  BallSorcererStyle,
  BallZoneSpec,
  SHUBUA_STYLES,
  SHUBUA_ZONES,
  ZONE_SPIN_COST,
  getBallStyleById,
  getBallZoneById,
  loadBallCollection,
  rollBallStyle,
  rollBallZone,
  saveBallCollection,
} from './shubuaShootingData';
import { MiniGameScores, saveMiniGameScores } from './scores';

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
  initialRoomCode?: string | null;
  playerName?: string;
}

type MatchPhase = 'LOBBY' | 'PLAYING' | 'RESULT';
type Difficulty = 'rookie' | 'pro' | 'demon';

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
  greenMin: number;
  greenMax: number;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

const COURT_W = 20;
const COURT_L = 27;
const RIM_X = 0;
const RIM_Y = 3.38;
const RIM_Z = -11.0;
const THREE_PT_R = 7.6;
const TARGET_SCORE = 15;
const MATCH_SECONDS = 95;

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

function dampAngle(cur: number, target: number, lambda: number, dt: number): number {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * (1 - Math.exp(-lambda * dt));
}

function playHoopsSfx(
  kind: 'dribble' | 'swish' | 'dunk' | 'ankle' | 'brick' | 'roll' | 'win' | 'power' | 'steal' | 'block',
  muted: boolean
) {
  if (muted) return;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const w = window as unknown as { __shubuaAudioCtx?: AudioContext };
    if (!w.__shubuaAudioCtx) w.__shubuaAudioCtx = new AC();
    const ctx = w.__shubuaAudioCtx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const tone = (f0: number, f1: number, d: number, t: OscillatorType, g: number, delay = 0) => {
      const o = ctx.createOscillator();
      const gn = ctx.createGain();
      o.type = t;
      o.frequency.setValueAtTime(f0, now + delay);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + delay + d);
      gn.gain.setValueAtTime(g, now + delay);
      gn.gain.exponentialRampToValueAtTime(0.001, now + delay + d);
      o.connect(gn);
      gn.connect(ctx.destination);
      o.start(now + delay);
      o.stop(now + delay + d + 0.02);
    };
    if (kind === 'dribble') tone(138, 54, 0.085, 'sine', 0.14);
    else if (kind === 'swish') {
      tone(1040, 1780, 0.12, 'triangle', 0.13);
      tone(587, 880, 0.22, 'sine', 0.1, 0.03);
      tone(1174, 1568, 0.26, 'sine', 0.09, 0.1);
    } else if (kind === 'dunk') {
      tone(210, 34, 0.36, 'sawtooth', 0.26);
      tone(118, 26, 0.44, 'sine', 0.3);
      tone(520, 180, 0.2, 'square', 0.1, 0.02);
    } else if (kind === 'ankle') {
      tone(620, 160, 0.15, 'sawtooth', 0.18);
      tone(980, 1480, 0.2, 'triangle', 0.14, 0.05);
    } else if (kind === 'brick') {
      tone(260, 92, 0.18, 'square', 0.15);
      tone(180, 74, 0.15, 'triangle', 0.11, 0.08);
    } else if (kind === 'block') {
      tone(340, 72, 0.2, 'sawtooth', 0.22);
    } else if (kind === 'roll') {
      tone(500, 760, 0.08, 'triangle', 0.09);
      tone(660, 990, 0.12, 'sine', 0.09, 0.08);
    } else if (kind === 'power') {
      tone(280, 1080, 0.28, 'sawtooth', 0.17);
      tone(160, 560, 0.3, 'triangle', 0.14, 0.04);
    } else if (kind === 'steal') {
      tone(440, 190, 0.09, 'triangle', 0.13);
    } else if (kind === 'win') {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f * 1.01, 0.3, 'triangle', 0.14, i * 0.08));
    }
  } catch {
    // ignore audio errors
  }
}

function createLeatherBallTextures(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Deep burnt-orange pro leather gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#f97316');
  grad.addColorStop(0.5, '#c2410c');
  grad.addColorStop(1, '#ea580c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Pebble grain dots
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 1 + Math.random() * 1.6;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 190, 130, 0.22)' : 'rgba(67, 20, 7, 0.26)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = '#c8c8c8';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Deep recessed black channels / seams
  const drawSeams = (target: CanvasRenderingContext2D, color: string, lw: number) => {
    target.strokeStyle = color;
    target.lineWidth = lw;
    target.beginPath();
    target.moveTo(0, h / 2);
    target.lineTo(w, h / 2);
    target.moveTo(w / 4, 0);
    target.lineTo(w / 4, h);
    target.moveTo((w * 3) / 4, 0);
    target.lineTo((w * 3) / 4, h);
    target.stroke();
    // Curved side ribs
    target.beginPath();
    target.ellipse(w / 4, h / 2, w * 0.14, h * 0.42, 0, 0, Math.PI * 2);
    target.stroke();
    target.beginPath();
    target.ellipse((w * 3) / 4, h / 2, w * 0.14, h * 0.42, 0, 0, Math.PI * 2);
    target.stroke();
  };
  drawSeams(ctx, '#0f0a09', 6);
  drawSeams(bCtx, '#181818', 7);

  // Subtle gold embossed logo stamp
  ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHUBUA PRO', w / 2, h / 2 - 14);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, maxAniso);

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.anisotropy = Math.min(4, maxAniso);
  return { map, bump };
}

function createCourtTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1408;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1e202b';
  ctx.fillRect(0, 0, w, h);

  const plankCount = 36;
  const plankW = w / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const tone = i % 3 === 0 ? 8 : i % 2 === 0 ? -5 : 2;
    ctx.fillStyle = `rgb(${112 + tone}, ${74 + tone}, ${46 + tone})`;
    ctx.fillRect(i * plankW, 0, plankW - 1, h);
    ctx.fillStyle = 'rgba(30, 18, 10, 0.22)';
    ctx.fillRect(i * plankW + plankW - 1, 0, 1, h);
  }

  // Painted dark outer court apron inside lines
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  // Key paint
  const keyW = w * 0.34;
  const keyH = h * 0.255;
  const keyX = (w - keyW) / 2;
  ctx.fillStyle = 'rgba(185, 28, 28, 0.85)';
  ctx.fillRect(keyX, 26, keyW, keyH);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;
  ctx.strokeRect(keyX, 26, keyW, keyH);

  // Free throw circle
  ctx.beginPath();
  ctx.arc(w / 2, 26 + keyH, keyW * 0.35, 0, Math.PI * 2);
  ctx.stroke();

  // 3-Point Arc
  const rimPxY = 128;
  const threeR = (THREE_PT_R / COURT_W) * (w - 52);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(w / 2, rimPxY, threeR, 0.14 * Math.PI, 0.86 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - Math.cos(0.14 * Math.PI) * threeR, 26);
  ctx.lineTo(w / 2 - Math.cos(0.14 * Math.PI) * threeR, rimPxY + Math.sin(0.14 * Math.PI) * threeR);
  ctx.moveTo(w / 2 + Math.cos(0.14 * Math.PI) * threeR, 26);
  ctx.lineTo(w / 2 + Math.cos(0.14 * Math.PI) * threeR, rimPxY + Math.sin(0.14 * Math.PI) * threeR);
  ctx.stroke();

  // Center emblem
  ctx.save();
  ctx.translate(w / 2, h * 0.57);
  ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
  ctx.beginPath();
  ctx.arc(0, 0, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHUBUA', 0, -4);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText('SHOOTING', 0, 32);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createPlayerRig(style: { primaryColor: string; accentColor: string; jerseyColor: string; skinColor: string; hairColor: string }) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const jerseyMat = new THREE.MeshStandardMaterial({ color: style.jerseyColor, roughness: 0.52, metalness: 0.1 });
  const accentMat = new THREE.MeshStandardMaterial({ color: style.accentColor, roughness: 0.3, metalness: 0.28, emissive: style.primaryColor, emissiveIntensity: 0.26 });
  const skinMat = new THREE.MeshStandardMaterial({ color: style.skinColor, roughness: 0.72, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: style.hairColor, roughness: 0.62, metalness: 0.12 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.18 });
  const soleMat = new THREE.MeshStandardMaterial({ color: style.primaryColor, roughness: 0.35, metalness: 0.25, emissive: style.primaryColor, emissiveIntensity: 0.4 });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const auraMat = new THREE.MeshBasicMaterial({ color: style.primaryColor, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.94, 32), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  group.add(auraRing);

  const makeLeg = (x: number) => {
    const p = new THREE.Group();
    p.position.set(x, 0.94, 0);
    const shortPart = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.38, 12), jerseyMat);
    shortPart.position.y = -0.19;
    shortPart.castShadow = true;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.46, 12), skinMat);
    calf.position.y = -0.56;
    calf.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.38), shoeMat);
    shoe.position.set(0, -0.86, -0.05);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.4), soleMat);
    sole.position.set(0, -0.92, -0.05);
    p.add(shortPart, calf, shoe, sole);
    return p;
  };
  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);
  body.add(leftLeg, rightLeg);

  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.25, 0.35), jerseyMat);
  shorts.position.y = 0.98;
  shorts.castShadow = true;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.35), jerseyMat);
  torso.position.y = 1.4;
  torso.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.37), accentMat);
  stripe.position.y = 1.48;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), skinMat);
  head.position.y = 2.0;
  head.castShadow = true;
  // Curved transparent anime face hugging the sphere head (zero floating square edges!)
  const faceMesh = createCurvedFaceMesh(0.24, style.primaryColor, true);
  faceMesh.position.y = 2.0;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.258, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 2.05, 0.03);
  const spikeL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 6), hairMat);
  spikeL.position.set(-0.14, 2.25, 0.05);
  spikeL.rotation.z = 0.42;
  const spikeR = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 6), hairMat);
  spikeR.position.set(0.14, 2.26, 0.04);
  spikeR.rotation.z = -0.38;
  const spikeC = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), hairMat);
  spikeC.position.set(0, 2.29, 0.02);
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.028, 8, 24), accentMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.y = 2.08;
  // Sculpted shoulder trims for heroic silhouette
  const shL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), jerseyMat);
  shL.position.set(-0.34, 1.66, 0);
  const shR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), jerseyMat);
  shR.position.set(0.34, 1.66, 0);
  body.add(shorts, torso, stripe, shL, shR, head, faceMesh, hair, spikeL, spikeR, spikeC, headband);

  const makeArm = (x: number) => {
    const p = new THREE.Group();
    p.position.set(x, 1.68, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.58, 10), skinMat);
    arm.position.y = -0.28;
    arm.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.09, 10), accentMat);
    band.position.y = -0.49;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), skinMat);
    hand.position.y = -0.61;
    p.add(arm, band, hand);
    return p;
  };
  const leftArm = makeArm(-0.4);
  const rightArm = makeArm(0.4);
  body.add(leftArm, rightArm);

  return { group, body, leftArm, rightArm, leftLeg, rightLeg, auraRing, jerseyMat, accentMat, hairMat, skinMat, soleMat, auraMat };
}

export function ShubuaShootingGame({ scores, onUpdateScores, initialRoomCode, playerName = 'Player' }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<MatchPhase>('LOBBY');
  const [difficulty, setDifficulty] = useState<Difficulty>('pro');
  const [muted, setMuted] = useState(false);
  const [rollOpen, setRollOpen] = useState(false);
  const [rollTab, setRollTab] = useState<'styles' | 'zones'>('styles');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [coins, setCoins] = useState<number>(() => loadEconomyState().coins);
  const [collection, setCollection] = useState<BallCollectionState>(() => loadBallCollection());
  const [rolling, setRolling] = useState(false);
  const [rollResults, setRollResults] = useState<Array<{ style: BallSorcererStyle; isDup: boolean; refund: number }>>([]);
  const [zoneRollResult, setZoneRollResult] = useState<{ zone: BallZoneSpec; isDup: boolean; refund: number } | null>(null);
  const [rollError, setRollError] = useState('');
  const [webglError, setWebglError] = useState(false);
  const [cutIn, setCutIn] = useState<AnimeCutInData | null>(null);
  const cutInIdRef = useRef(0);
  const fireCutIn = useCallback((title: string, subtitle: string, color: string, impact = false) => {
    cutInIdRef.current += 1;
    setCutIn({ id: cutInIdRef.current, title, subtitle, color, impact });
  }, []);

  const equippedStyle = getBallStyleById(collection.equippedId);
  const equippedZone = getBallZoneById(collection.equippedZoneId);
  const equippedRef = useRef<BallSorcererStyle>(equippedStyle);
  const zoneRef = useRef<BallZoneSpec>(equippedZone);
  const phaseRef = useRef<MatchPhase>(phase);
  const difficultyRef = useRef<Difficulty>(difficulty);
  const mutedRef = useRef(muted);
  const scoresRef = useRef(scores);
  const onUpdateScoresRef = useRef(onUpdateScores);
  const remotePeerRef = useRef<{
    x: number;
    y: number;
    z: number;
    facing: number;
    active: boolean;
    score: number;
    lastTs: number;
    hasBall: boolean;
    bx: number;
    by: number;
    bz: number;
    hasBallCoords: boolean;
    shooting: boolean;
    dunking: boolean;
    stunned: boolean;
    flowActive: boolean;
  }>({
    x: 0,
    y: 0,
    z: -5.4,
    facing: Math.PI,
    active: false,
    score: 0,
    lastTs: 0,
    hasBall: false,
    bx: 0,
    by: 1,
    bz: -5.4,
    hasBallCoords: false,
    shooting: false,
    dunking: false,
    stunned: false,
    flowActive: false,
  });
  const resetStartsWithBallRef = useRef(true);
  const peerNameRef = useRef<string | null>(null);
  const remoteScoreFxRef = useRef<{ pending: boolean; pts: number; color: string }>({
    pending: false,
    pts: 0,
    color: '#fb7185',
  });
  const finishMatchRef = useRef<(() => void) | null>(null);

  useEffect(() => { equippedRef.current = equippedStyle; }, [equippedStyle]);
  useEffect(() => { zoneRef.current = equippedZone; }, [equippedZone]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { difficultyRef.current = difficulty; }, [difficulty]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => { scoresRef.current = scores; onUpdateScoresRef.current = onUpdateScores; }, [scores, onUpdateScores]);

  const room = useMiniGameRoom(
    'shubua_shooting',
    playerName,
    initialRoomCode,
    (peer) => {
      remotePeerRef.current = {
        x: peer.x,
        y: peer.y ?? 0,
        z: peer.z,
        facing: peer.facing ?? Math.PI,
        active: true,
        score: peer.score ?? remotePeerRef.current.score,
        lastTs: Date.now(),
        hasBall: Boolean(peer.hasBall),
        bx: typeof peer.bx === 'number' ? peer.bx : remotePeerRef.current.bx,
        by: typeof peer.by === 'number' ? peer.by : remotePeerRef.current.by,
        bz: typeof peer.bz === 'number' ? peer.bz : remotePeerRef.current.bz,
        hasBallCoords: typeof peer.bx === 'number' && typeof peer.by === 'number' && typeof peer.bz === 'number',
        shooting: Boolean(peer.shooting),
        dunking: Boolean(peer.dunking),
        stunned: Boolean(peer.stunned),
        flowActive: Boolean(peer.flowActive),
      };
    },
    (ev) => {
      const gs = gameStateRef.current;
      const friendLabel = (peerNameRef.current || 'FRIEND').toUpperCase();
      if (ev.event === 'start_match') {
        resetStartsWithBallRef.current = Boolean(ev.payload?.guestStarts);
        setInviteOpen(false);
        setRollOpen(false);
        setPhase('PLAYING');
        gs.resetRequested = true;
      } else if (ev.event === 'scored' && typeof ev.payload?.pts === 'number') {
        const pts = ev.payload.pts;
        gs.aiScore += pts;
        gs.streak = 0;
        gs.hasBall = true;
        gs.ballState = 'loose';
        gs.scoreResetDelay = 1.05;
        gs.rimBounce = 1;
        gs.netRipple = 1;
        gs.shake = Math.max(gs.shake, 0.45);
        gs.callout = `${friendLabel} SCORED +${pts}! YOUR BALL!`;
        gs.calloutColor = '#fb7185';
        remoteScoreFxRef.current = { pending: true, pts, color: '#fb7185' };
        playHoopsSfx('brick', mutedRef.current);
        if (gs.aiScore >= TARGET_SCORE) {
          finishMatchRef.current?.();
        }
      } else if (ev.event === 'steal') {
        if (gs.hasBall) {
          gs.hasBall = false;
          gs.shooting = false;
          gs.shotMeter = 0;
          gs.ballState = 'ai-hold';
          gs.callout = `${friendLabel} RIPPED THE BALL!`;
          gs.calloutColor = '#fb7185';
          gs.shake = Math.max(gs.shake, 0.35);
          playHoopsSfx('block', mutedRef.current);
        }
      } else if (ev.event === 'ankle_break') {
        gs.pStun = Math.max(gs.pStun, typeof ev.payload?.dur === 'number' ? ev.payload.dur : 1.7);
        gs.shake = Math.max(gs.shake, 0.72);
        gs.callout = `${friendLabel} BROKE YOUR ANKLES!`;
        gs.calloutColor = '#fb7185';
        playHoopsSfx('ankle', mutedRef.current);
      } else if (ev.event === 'reset_round') {
        gs.hasBall = true;
        gs.ballState = 'dribble';
        gs.shooting = false;
        gs.shotMeter = 0;
        gs.scoreResetDelay = 0.25;
      }
    }
  );
  const sendStateRef = useRef(room.sendState);
  const sendEventRef = useRef(room.sendEvent);
  const roomActiveRef = useRef(false);
  useEffect(() => {
    sendStateRef.current = room.sendState;
    sendEventRef.current = room.sendEvent;
    peerNameRef.current = room.status.peerName;
    roomActiveRef.current = room.status.connected && room.status.peerCount > 0;
  }, [room]);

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
    powerMaxCd: 9,
    ankleCd: 0,
    flow: 0,
    flowActive: false,
    feverSec: 0,
    callout: 'FIRST TO 15 · RELEASE INSIDE GREEN!',
    calloutColor: '#facc15',
    streak: 0,
    ankleBreaks: 0,
    dunks: 0,
    greens: 0,
    lastReward: 0,
    playerWon: false,
    greenMin: 64,
    greenMax: 88,
  });

  const inputRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    joyX: 0,
    joyZ: 0,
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
    pFacing: Math.PI,
    pvx: 0,
    pvz: 0,
    dx: 0,
    dz: -5.4,
    dvx: 0,
    dvz: 0,
    dStun: 0,
    pStun: 0,
    dFacing: 0,
    dJumpY: 0,
    hasBall: true,
    ballState: 'dribble' as 'dribble' | 'shot' | 'dunk' | 'ai-hold' | 'ai-shot' | 'ai-dunk' | 'loose',
    ballPos: new THREE.Vector3(0.45, 0.9, -0.6),
    ballVel: new THREE.Vector3(),
    shotTimer: 0,
    shotDuration: 0.9,
    shotStart: new THREE.Vector3(),
    shotTarget: new THREE.Vector3(RIM_X, RIM_Y, RIM_Z),
    shotWillMake: false,
    shotPoints: 3,
    shotIsGreen: false,
    shotWasOver: false,
    shotMeter: 0,
    shooting: false,
    dunkTimer: 0,
    dunkStart: new THREE.Vector3(),
    dunkPoints: 2,
    dunkLabel: 'SLAM DUNK!',
    dunkColor: '#facc15',
    aiHoldTimer: 0,
    aiMoveDir: 1,
    aiStealCd: 1.5,
    aiPlan: 'drive' as 'drive' | 'shoot',
    aiDunkTimer: 0,
    aiDunkStart: new THREE.Vector3(),
    crossHandSide: 1,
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
    hitstop: 0,
    rimBounce: 0,
    netRipple: 0,
    callout: 'FIRST TO 15 · GREEN OR PAST GREEN GOES IN!',
    calloutColor: '#facc15',
    lastDribbleSign: 1,
    scoreResetDelay: 0,
    lastReward: 0,
    hudTimer: 0,
  });

  const startMatch = useCallback(() => {
    setInviteOpen(false);
    setRollOpen(false);
    resetStartsWithBallRef.current = true;
    setPhase('PLAYING');
    gameStateRef.current.resetRequested = true;
    if (roomActiveRef.current) {
      sendEventRef.current('start_match', { guestStarts: false });
    }
  }, []);

  const handleRoll = useCallback(
    (count: 1 | 5) => {
      if (rolling) return;
      const cost = count === 5 ? BALL_SPIN_COST_FIVE : BALL_SPIN_COST_SINGLE;
      const econ = loadEconomyState();
      if (econ.coins < cost) {
        setRollError(`Need ${cost - econ.coins} more Coins!`);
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
        if (count === 5 && i === 4 && pulled.rarity === 'common') {
          pulled = SHUBUA_STYLES.find((s) => s.rarity === 'rare') ?? pulled;
        }
        const isDup = unlocked.has(pulled.id);
        const refund = isDup ? BALL_RARITY_META[pulled.rarity].refund : 0;
        if (isDup) workingCoins += refund;
        else unlocked.add(pulled.id);
        pulls.push({ style: pulled, isDup, refund });
      }

      window.setTimeout(() => {
        const rank = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
        const bestNew = pulls.slice().sort((a, b) => rank[b.style.rarity] - rank[a.style.rarity])[0].style;
        saveEconomyState({ ...econ, coins: workingCoins });
        setCoins(workingCoins);
        const nextCol: BallCollectionState = {
          ...collection,
          unlockedIds: Array.from(unlocked),
          equippedId: bestNew.id,
          totalRolls: collection.totalRolls + count,
        };
        saveBallCollection(nextCol);
        setCollection(nextCol);
        setRollResults(pulls);
        setRolling(false);
        playHoopsSfx(bestNew.rarity === 'mythic' || bestNew.rarity === 'legendary' ? 'win' : 'swish', mutedRef.current);
      }, 500);
    },
    [rolling, collection]
  );

  const handleRollZone = useCallback(() => {
    if (rolling) return;
    const econ = loadEconomyState();
    if (econ.coins < ZONE_SPIN_COST) {
      setRollError(`Need ${ZONE_SPIN_COST - econ.coins} more Coins!`);
      return;
    }
    setRollError('');
    setRolling(true);
    playHoopsSfx('roll', mutedRef.current);

    let workingCoins = econ.coins - ZONE_SPIN_COST;
    const unlockedZ = new Set<string>(collection.unlockedZoneIds ?? ['street_flow']);
    const pulled = rollBallZone();
    const isDup = unlockedZ.has(pulled.id);
    const refund = isDup ? BALL_RARITY_META[pulled.rarity].refund : 0;
    if (isDup) workingCoins += refund;
    else unlockedZ.add(pulled.id);

    window.setTimeout(() => {
      saveEconomyState({ ...econ, coins: workingCoins });
      setCoins(workingCoins);
      const nextCol: BallCollectionState = {
        ...collection,
        unlockedZoneIds: Array.from(unlockedZ),
        equippedZoneId: pulled.id,
        totalRolls: collection.totalRolls + 1,
      };
      saveBallCollection(nextCol);
      setCollection(nextCol);
      setZoneRollResult({ zone: pulled, isDup, refund });
      setRolling(false);
      playHoopsSfx(pulled.rarity === 'mythic' || pulled.rarity === 'legendary' ? 'win' : 'swish', mutedRef.current);
    }, 450);
  }, [rolling, collection]);

  const equipStyle = useCallback(
    (id: string) => {
      if (!collection.unlockedIds.includes(id)) return;
      const nextCol = { ...collection, equippedId: id };
      saveBallCollection(nextCol);
      setCollection(nextCol);
      playHoopsSfx('roll', mutedRef.current);
    },
    [collection]
  );

  const equipZone = useCallback(
    (id: string) => {
      if (!(collection.unlockedZoneIds ?? ['street_flow']).includes(id)) return;
      const nextCol = { ...collection, equippedZoneId: id };
      saveBallCollection(nextCol);
      setCollection(nextCol);
      playHoopsSfx('roll', mutedRef.current);
    },
    [collection]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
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
    scene.background = new THREE.Color(0x0c1026);
    scene.fog = new THREE.FogExp2(0x161430, 0.0085);
    scene.add(createGradientSkyDome('#070b22', '#261a4c', '#b45309', 96));

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(54, (container.clientWidth || 960) / (container.clientHeight || 560), 0.1, 160);
    camera.position.set(0, 5.2, 8.2);

    // Arena 3-point warm/cool lighting
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x2c2017, 1.0));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.3);
    key.position.set(12, 24, 14);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -16;
    key.shadow.camera.right = 16;
    key.shadow.camera.top = 16;
    key.shadow.camera.bottom = -16;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.25);
    rimLight.position.set(-14, 12, -18);
    scene.add(rimLight);

    const hoopLight = new THREE.PointLight(0xffedd5, 3.6, 24, 1.3);
    hoopLight.position.set(0, 7.6, -10);
    scene.add(hoopLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Extended rooftop apron
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.94 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.05;
    scene.add(apron);

    // Hardwood Shibuya court
    const courtTex = createCourtTexture(maxAniso);
    const court = new THREE.Mesh(
      new THREE.BoxGeometry(COURT_W, 0.08, COURT_L),
      new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.28, metalness: 0.1 })
    );
    court.position.y = -0.04;
    court.receiveShadow = true;
    scene.add(court);

    // Neon court side rails
    [-COURT_W / 2 - 0.35, COURT_W / 2 + 0.35].forEach((x) => {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.22, COURT_L + 0.6),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      strip.position.set(x, 0.11, 0);
      scene.add(strip);
    });

    // Illuminated Shibuya skyscrapers with glowing window facades!
    const facadeTex = createSkyscraperFacadeTexture('#38bdf8', '#facc15');
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const towerMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: 0.32,
      metalness: 0.55,
      emissive: '#ffffff',
      emissiveMap: facadeTex,
      emissiveIntensity: 0.72,
    });
    const towers = new THREE.InstancedMesh(towerGeo, towerMat, 26);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const dist = 36 + (i % 3) * 9;
      const h = 22 + ((i * 13) % 32);
      dummy.position.set(Math.cos(a) * dist, h / 2 - 2, Math.sin(a) * dist - 4);
      dummy.scale.set(6.4, h, 6.4);
      dummy.rotation.y = a * 0.5;
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    }
    towers.instanceMatrix.needsUpdate = true;
    towers.computeBoundingSphere();
    scene.add(towers);

    // Clean Architectural Arena Bleachers + Overhead Light Ring
    scene.add(createStadiumCrowdRing(17.8, 3, 1.35, 0, '#38bdf8', 0));
    scene.add(createOverheadLightRig(16.2, 13.8, '#facc15'));

    // Baseline & sideline score banners (rear left open so camera is NEVER blocked!)
    const bbConfigs: Array<[string, string, string, string, string, number, number, number]> = [
      ['SHUBUA HOOPS', 'BASKETBALL ZERO ARENA', '#0f172a', '#1e3a8a', '#facc15', 0, 5.4, -17.6],
      ['FLOW ZONE', 'GREEN RELEASE ONLY', '#1e1b4b', '#7f1d1d', '#38bdf8', -16.8, 4.9, -4],
      ['ANKLE BREAK', '16 SORCERER STYLES', '#064e3b', '#0f172a', '#4ade80', 16.8, 4.9, -4],
    ];
    bbConfigs.forEach(([title, sub, a, b, acc, x, y, z]) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(9.2, 3.0, 0.25),
        new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.7, roughness: 0.35 })
      );
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(8.9, 2.7),
        new THREE.MeshBasicMaterial({ map: createBillboardTexture(title, sub, a, b, acc) })
      );
      face.position.z = 0.14;
      frame.add(face);
      frame.position.set(x, y, z);
      if (Math.abs(x) > 10) frame.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      scene.add(frame);
    });

    // Overhead Shot Clock above Backboard
    const shotClock = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.9, 0.28),
      new THREE.MeshBasicMaterial({ map: createShotClockTexture('24', 'SHUBUA') })
    );
    shotClock.position.set(0, 5.1, -11.58);
    scene.add(shotClock);

    // Lush Volumetric Basketball Shot Trail
    const ballTrail = new TrailRibbon(14, '#facc15', 0.22);
    scene.add(ballTrail.mesh);

    // Composite Hoop & Backboard
    const hoopGroup = new THREE.Group();
    scene.add(hoopGroup);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.22, metalness: 0.9 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 1.5), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 }));
    pad.position.set(0, 0.48, -13.0);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.0, 0.3), steelMat);
    pole.position.set(0, 2.1, -12.6);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.35), steelMat);
    arm.position.set(0, 3.68, -12.0);
    const bb = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.42, 0.08),
      new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.08, transparent: true, opacity: 0.56, depthWrite: false, clearcoat: 1 })
    );
    bb.position.set(0, 3.74, -11.58);
    bb.renderOrder = 2;
    const redSq = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.34, 4), new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }));
    redSq.rotation.z = Math.PI / 4;
    redSq.position.set(0, 3.56, -11.52);
    hoopGroup.add(pad, pole, arm, bb, redSq);

    const rimGroup = new THREE.Group();
    rimGroup.position.set(RIM_X, RIM_Y, RIM_Z);
    hoopGroup.add(rimGroup);
    const rimMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.04, 12, 32),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.25, metalness: 0.85, emissive: 0x9a3412, emissiveIntensity: 0.3 })
    );
    rimMesh.rotation.x = Math.PI / 2;
    const netMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.21, 0.65, 14, 3, true),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, wireframe: true, transparent: true, opacity: 0.82 })
    );
    netMesh.position.y = -0.33;
    rimGroup.add(rimMesh, netMesh);

    // Rich PBR Pro Leather Basketball (bigger, brighter contrast, crisp depth shadow!)
    const ballTex = createLeatherBallTextures(maxAniso);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: ballTex.map,
      bumpMap: ballTex.bump,
      bumpScale: 0.035,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.55,
      clearcoatRoughness: 0.25,
      emissive: 0x220a00,
      emissiveIntensity: 0.25,
    });
    const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.255, 32, 24), ballMat);
    ballMesh.castShadow = true;
    // Glowing outer trail halo when shot is Green, Zone, or Dunking
    const ballHaloMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, depthWrite: false });
    const ballHalo = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), ballHaloMat);
    ballMesh.add(ballHalo);
    scene.add(ballMesh);

    // Dynamic ground drop-shadow under basketball so 3D shot/dribble height is crystal clear!
    const ballShadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false });
    const ballShadow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), ballShadowMat);
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.035;
    scene.add(ballShadow);

    // Rigs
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

    // Dazzling multi-color spark & confetti burst pool (84 particles!)
    const fxPool: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
    const fxGeo = new THREE.OctahedronGeometry(0.14, 0);
    for (let i = 0; i < 84; i++) {
      const m = new THREE.Mesh(fxGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0 }));
      m.visible = false;
      scene.add(m);
      fxPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }
    const burstColors = ['#facc15', '#38bdf8', '#f43f5e', '#4ade80', '#c084fc', '#ffffff'];
    const spawnBurst = (x: number, y: number, z: number, colorHex: string, count = 24, power = 8, rainbow = false) => {
      let left = count;
      for (const fx of fxPool) {
        if (left <= 0) break;
        if (fx.life <= 0) {
          fx.life = 0.65 + Math.random() * 0.45;
          fx.mesh.visible = true;
          fx.mesh.position.set(x, y, z);
          const mat = fx.mesh.material as THREE.MeshBasicMaterial;
          mat.color.set(rainbow ? burstColors[Math.floor(Math.random() * burstColors.length)] : colorHex);
          mat.opacity = 1;
          fx.vel.set((Math.random() - 0.5) * power * 1.9, Math.random() * power + 2.2, (Math.random() - 0.5) * power * 1.9);
          left--;
        }
      }
    };

    // Dual expanding shockwave rings
    const rings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number }> = [0, 1].map(() => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.08, 36), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06;
      scene.add(mesh);
      return { mesh, mat, life: 0 };
    });
    const triggerShock = (x: number, z: number, colorHex: string, secondColor?: string) => {
      rings[0].mesh.position.set(x, 0.06, z);
      rings[0].mat.color.set(colorHex);
      rings[0].life = 0.58;
      if (secondColor) {
        rings[1].mesh.position.set(x, 0.09, z);
        rings[1].mat.color.set(secondColor);
        rings[1].life = 0.45;
      }
    };

    const setCallout = (text: string, color = '#facc15') => {
      gameStateRef.current.callout = text;
      gameStateRef.current.calloutColor = color;
    };

    const resetPositions = (playerHasBall: boolean) => {
      const gs = gameStateRef.current;
      gs.px = 0;
      gs.pz = -0.5;
      gs.py = 0;
      gs.pvx = 0;
      gs.pvz = 0;
      gs.dx = 0;
      gs.dz = -5.6;
      gs.dvx = 0;
      gs.dvz = 0;
      gs.dStun = 0;
      gs.dJumpY = 0;
      gs.hasBall = playerHasBall;
      gs.ballState = playerHasBall ? 'dribble' : 'ai-hold';
      gs.shooting = false;
      gs.shotMeter = 0;
      gs.aiHoldTimer = 0;
      gs.aiPlan = Math.random() < 0.5 ? 'drive' : 'shoot';
      gs.aiDunkTimer = 0;
    };

    const finishMatch = () => {
      const gs = gameStateRef.current;
      const won = gs.playerScore >= gs.aiScore;
      const diffMult = difficultyRef.current === 'demon' ? 1.55 : difficultyRef.current === 'pro' ? 1.2 : 1.0;
      const reward = Math.round(((won ? 240 : 80) + gs.playerScore * 14 + gs.ankleBreaks * 22 + gs.dunks * 16) * diffMult);
      gs.lastReward = reward;
      const econ = loadEconomyState();
      const nextCoins = econ.coins + reward;
      saveEconomyState({ ...econ, coins: nextCoins });
      setCoins(nextCoins);

      if (won) {
        gs.shake = 1.1;
        spawnBurst(gs.px, 2.2, gs.pz, '#facc15', 56, 11, true);
        triggerShock(gs.px, gs.pz, '#facc15', '#38bdf8');
      }

      const curBest = scoresRef.current;
      if (gs.playerScore > (curBest.shubuaBestPoints || 0)) {
        onUpdateScoresRef.current(
          saveMiniGameScores({
            shubuaBestPoints: gs.playerScore,
            shubuaBestAnkles: Math.max(curBest.shubuaBestAnkles || 0, gs.ankleBreaks),
          })
        );
      }
      playHoopsSfx(won ? 'win' : 'brick', mutedRef.current);
      setPhase('RESULT');
    };
    finishMatchRef.current = finishMatch;

    const awardScore = (byPlayer: boolean, pts: number, label: string, color: string) => {
      const gs = gameStateRef.current;
      if (byPlayer) {
        gs.playerScore += pts;
        gs.streak += 1;
        gs.flow = Math.min(100, gs.flow + 26);
        if (roomActiveRef.current) sendEventRef.current('scored', { pts });
        playHoopsSfx(label.includes('DUNK') || label.includes('SLAM') || label.includes('METEOR') ? 'dunk' : 'swish', mutedRef.current);
      } else {
        gs.aiScore += pts;
        gs.streak = 0;
        playHoopsSfx('brick', mutedRef.current);
      }
      gs.netRipple = 1;
      gs.rimBounce = 1;
      gs.shake = Math.max(gs.shake, byPlayer ? 0.65 : 0.35);
      gs.scoreResetDelay = 1.05;
      setCallout(label, color);
      spawnBurst(RIM_X, RIM_Y, RIM_Z, color, byPlayer ? 36 : 16, 9, byPlayer && (pts >= 3 || label.includes('DUNK')));
      triggerShock(RIM_X, RIM_Z, color, byPlayer ? '#ffffff' : undefined);
      if (gs.playerScore >= TARGET_SCORE || gs.aiScore >= TARGET_SCORE) finishMatch();
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let lastEquippedId = '';

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const gs = gameStateRef.current;
      const inp = inputRef.current;
      const style = equippedRef.current;
      const zone = zoneRef.current;
      const diffCfg =
        difficultyRef.current === 'demon'
          ? { guardSpeed: 7.8, contestRange: 3.0, stealChance: 0.22, aiMake: 0.72, aiDunkProb: 0.58 }
          : difficultyRef.current === 'pro'
          ? { guardSpeed: 6.1, contestRange: 2.5, stealChance: 0.13, aiMake: 0.56, aiDunkProb: 0.42 }
          : { guardSpeed: 4.5, contestRange: 2.1, stealChance: 0.05, aiMake: 0.40, aiDunkProb: 0.25 };

      if (style.id !== lastEquippedId) {
        lastEquippedId = style.id;
        playerRig.jerseyMat.color.set(style.jerseyColor);
        playerRig.accentMat.color.set(style.accentColor);
        playerRig.accentMat.emissive.set(style.primaryColor);
        playerRig.hairMat.color.set(style.hairColor);
        playerRig.skinMat.color.set(style.skinColor);
        playerRig.soleMat.color.set(style.primaryColor);
      }
      playerRig.auraMat.color.set(gs.flowActive ? zone.color : style.primaryColor);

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
        gs.dStun = 0;
        gs.pStun = 0;
        gs.scoreResetDelay = 0;
        resetPositions(roomActiveRef.current ? resetStartsWithBallRef.current : true);
        setCallout(
          roomActiveRef.current
            ? resetStartsWithBallRef.current
              ? 'LIVE 1v1! YOUR BALL FIRST!'
              : `LIVE 1v1! DEFEND ${String(peerNameRef.current || 'FRIEND').toUpperCase()}!`
            : 'FIRST TO 15 · RELEASE INSIDE GREEN!',
          roomActiveRef.current ? '#34d399' : style.primaryColor
        );
      }

      if (remoteScoreFxRef.current.pending) {
        const fx = remoteScoreFxRef.current;
        remoteScoreFxRef.current = { pending: false, pts: 0, color: '#fb7185' };
        spawnBurst(RIM_X, RIM_Y, RIM_Z, fx.color, 26, 8.5, true);
        triggerShock(RIM_X, RIM_Z, fx.color, '#ffffff');
      }

      if (gs.hitstop > 0) {
        gs.hitstop -= dt;
      } else if (phaseRef.current === 'PLAYING') {
        const isLivePeer = roomActiveRef.current && Date.now() - remotePeerRef.current.lastTs < 3500;
        gs.clockSec = Math.max(0, gs.clockSec - dt);
        if (gs.clockSec <= 0) finishMatch();

        gs.powerCd = Math.max(0, gs.powerCd - dt);
        gs.ankleCd = Math.max(0, gs.ankleCd - dt);
        gs.stealCd = Math.max(0, gs.stealCd - dt);
        gs.aiStealCd = Math.max(0, gs.aiStealCd - dt);
        gs.dStun = Math.max(0, gs.dStun - dt);
        gs.pStun = Math.max(0, gs.pStun - dt);
        gs.feverTimer = Math.max(0, gs.feverTimer - dt);

        if (gs.flowActive) {
          gs.flowTimer -= dt;
          gs.flow = Math.max(0, (gs.flowTimer / 12) * 100);
          if (gs.flowTimer <= 0) gs.flowActive = false;
        }
        if (gs.scoreResetDelay > 0) {
          gs.scoreResetDelay -= dt;
          if (gs.scoreResetDelay <= 0 && phaseRef.current === 'PLAYING') {
            resetPositions(isLivePeer ? gs.hasBall : !gs.hasBall);
          }
        }

        // Flow / Zone Awakening [G]
        if (inp.flowPressed && !gs.flowActive && gs.flow >= 100) {
          inp.flowPressed = false;
          gs.flowActive = true;
          gs.flowTimer = 12;
          gs.hitstop = 0.085;
          gs.shake = 0.92;
          triggerShock(gs.px, gs.pz, style.primaryColor, '#facc15');
          spawnBurst(gs.px, 1.4, gs.pz, style.primaryColor, 46, 11, true);
          fireCutIn('ZONE AWAKENED', `${style.name.toUpperCase()} · 100%`, style.primaryColor, true);
          setCallout(`${style.name.toUpperCase()} ZONE AWAKENED!`, style.primaryColor);
          playHoopsSfx('power', mutedRef.current);
        }
        inp.flowPressed = false;

        // Silky smooth running & walking (keyboard + mobile joystick!)
        if (gs.ballState !== 'dunk' && gs.scoreResetDelay <= 0 && gs.pStun <= 0) {
          let moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0) + inp.joyX;
          let moveZ = (inp.down ? 1 : 0) - (inp.up ? 1 : 0) + inp.joyZ;
          const mag = Math.hypot(moveX, moveZ);
          if (mag > 1) {
            moveX /= mag;
            moveZ /= mag;
          }
          const maxSpd =
            (7.0 + (style.speed / 100) * 3.8) *
            zone.speedMult *
            (inp.sprint || mag > 0.85 ? 1.24 : 1) *
            (gs.flowActive || gs.feverTimer > 0 ? 1.22 : 1) *
            (gs.shooting ? 0.34 : 1);
          const accel = mag > 0.05 ? 15.0 : 12.0;
          gs.pvx = THREE.MathUtils.damp(gs.pvx, moveX * maxSpd, accel, dt);
          gs.pvz = THREE.MathUtils.damp(gs.pvz, moveZ * maxSpd, accel, dt);
          gs.px = THREE.MathUtils.clamp(gs.px + gs.pvx * dt, -COURT_W / 2 + 1.1, COURT_W / 2 - 1.1);
          gs.pz = THREE.MathUtils.clamp(gs.pz + gs.pvz * dt, -COURT_L / 2 + 1.4, COURT_L / 2 - 2.2);

          const spdNow = Math.hypot(gs.pvx, gs.pvz);
          const wantFacing = spdNow > 0.55 && !gs.shooting ? Math.atan2(gs.pvx, gs.pvz) : Math.atan2(RIM_X - gs.px, RIM_Z - gs.pz);
          gs.pFacing = dampAngle(gs.pFacing, wantFacing, 14, dt);
        } else if (gs.pStun > 0) {
          gs.pvx = THREE.MathUtils.damp(gs.pvx, 0, 10, dt);
          gs.pvz = THREE.MathUtils.damp(gs.pvz, 0, 10, dt);
        }

        const distRim = Math.hypot(gs.px - RIM_X, gs.pz - RIM_Z);
        const distDef = Math.hypot(gs.px - gs.dx, gs.pz - gs.dz);
        const dunkRange = 5.0 * Math.min(1.25, zone.dunkBonus);
        const inDunkRange = distRim < dunkRange;
        const isThree = distRim >= THREE_PT_R;

        // Crossover Ankle-Breaker [Q]
        if (inp.crossoverPressed && gs.hasBall && gs.ballState === 'dribble' && gs.ankleCd <= 0) {
          inp.crossoverPressed = false;
          gs.ankleCd = Math.max(1.4, 2.8 - (style.handles / 100) * 1.1);
          const side = gs.px >= 0 ? -1 : 1;
          gs.crossHandSide *= -1;
          gs.pvx += side * 15.5;
          gs.pvz -= 6.5;
          spawnBurst(gs.px, 0.8, gs.pz, style.accentColor, 20, 7);
          if (distDef < 4.9 && gs.dStun <= 0) {
            gs.dStun = isLivePeer ? 1.8 : 2.6;
            gs.ankleBreaks += 1;
            gs.flow = Math.min(100, gs.flow + 30 * zone.flowGainMult);
            gs.hitstop = 0.085;
            gs.shake = 0.85;
            if (isLivePeer) sendEventRef.current('ankle_break', { dur: 1.65 });
            triggerShock(gs.dx, gs.dz, '#facc15', '#38bdf8');
            spawnBurst(gs.dx, 0.9, gs.dz, '#facc15', 38, 11, true);
            fireCutIn('ANKLE BREAKER', 'CROSSOVER STUN', '#facc15', true);
            setCallout('ANKLE BREAKER!!', '#facc15');
            playHoopsSfx('ankle', mutedRef.current);
          } else {
            setCallout('QUICK CROSSOVER!', style.primaryColor);
            playHoopsSfx('steal', mutedRef.current);
          }
        }
        inp.crossoverPressed = false;

        // Sorcerer Style Superpower [E]
        if (inp.powerPressed && gs.hasBall && gs.ballState === 'dribble' && gs.powerCd <= 0 && gs.scoreResetDelay <= 0) {
          inp.powerPressed = false;
          gs.powerCd = style.powerCooldown;
          gs.hitstop = 0.075;
          gs.shake = 0.88;
          playHoopsSfx('power', mutedRef.current);
          fireCutIn(style.powerName.toUpperCase(), style.name.toUpperCase(), style.primaryColor, true);
          triggerShock(gs.px, gs.pz, style.primaryColor, style.accentColor);
          spawnBurst(gs.px, 1.4, gs.pz, style.primaryColor, 34, 10, true);

          if (style.powerKind === 'limitless-three') {
            gs.ballState = 'shot';
            gs.shotTimer = 0;
            gs.shotDuration = 0.88;
            gs.shotStart.set(gs.px, 2.55, gs.pz);
            gs.shotTarget.set(RIM_X, RIM_Y, RIM_Z);
            gs.shotWillMake = true;
            gs.shotIsGreen = true;
            gs.shotWasOver = false;
            gs.shotPoints = 3;
            gs.greens += 1;
            setCallout('HOLLOW DEEP 3!! (+3)', '#38bdf8');
          } else if (style.powerKind === 'crimson-stepback') {
            gs.pz = Math.min(COURT_L / 2 - 2.5, gs.pz + 3.0);
            gs.dStun = Math.max(gs.dStun, 1.6);
            setCallout(`${style.powerName.toUpperCase()}! SPACE CREATED!`, style.primaryColor);
          } else if (style.powerKind === 'boogie-swap') {
            const tx = gs.px;
            const tz = gs.pz;
            gs.px = gs.dx;
            gs.pz = gs.dz;
            gs.dx = tx;
            gs.dz = tz;
            gs.dStun = 2.2;
            gs.ankleBreaks += 1;
            setCallout('BOOGIE WOOGIE SWAP!', '#f59e0b');
          } else if (style.powerKind === 'lightning-ankle' || style.powerKind === 'shadow-phantom') {
            gs.dStun = 2.6;
            gs.ankleBreaks += 1;
            gs.px = THREE.MathUtils.clamp(gs.dx + (gs.dx >= 0 ? -2.2 : 2.2), -COURT_W / 2 + 1.1, COURT_W / 2 - 1.1);
            gs.pz = THREE.MathUtils.clamp(gs.dz - 2.4, -COURT_L / 2 + 2.2, COURT_L / 2 - 2.4);
            setCallout(`${style.powerName.toUpperCase()}!`, style.primaryColor);
          } else if (style.powerKind === 'jackpot-hot') {
            gs.feverTimer = 6.5;
            gs.flow = Math.min(100, gs.flow + 35);
            setCallout('777 JACKPOT HOT HAND!', '#10b981');
          } else {
            gs.ballState = 'dunk';
            gs.dunkTimer = 0;
            gs.dunkStart.set(gs.px, 0, gs.pz);
            gs.dunkPoints = style.powerKind === 'cleave-dunk' || style.powerKind === 'admin-nova' ? 4 : style.id === 'yuji_dunker' ? 3 : 2;
            gs.dunkLabel = `${style.powerName.toUpperCase()}! (+${gs.dunkPoints})`;
            gs.dunkColor = style.primaryColor;
            gs.dStun = Math.max(gs.dStun, 2.0);
            gs.dunks += 1;
            setCallout(gs.dunkLabel, style.primaryColor);
          }
        }
        inp.powerPressed = false;

        // Shooting / Dunking [Space] — Fixed Pump Fake (NO RAF freeze!) & Green OR Over-Green goes IN!
        if (gs.hasBall && gs.ballState === 'dribble' && gs.scoreResetDelay <= 0) {
          if (inp.shootHeld) {
            if (inDunkRange) {
              inp.shootHeld = false;
              inp.shootReleased = false;
              gs.ballState = 'dunk';
              gs.dunkTimer = 0;
              gs.dunkStart.set(gs.px, 0, gs.pz);
              gs.dunkPoints = 2;
              gs.dunkLabel = gs.dStun > 0 ? 'POSTER SLAM! (+2)' : 'TOMAHAWK DUNK! (+2)';
              gs.dunkColor = gs.flowActive ? zone.color : style.primaryColor;
              gs.dunks += 1;
              playHoopsSfx('power', mutedRef.current);
            } else {
              gs.shooting = true;
              const chargeSpd = gs.flowActive || gs.feverTimer > 0 ? 1.0 : 1.26;
              gs.shotMeter = Math.min(100, gs.shotMeter + dt * 100 * chargeSpd);
            }
          }
          if (inp.shootReleased && gs.shooting) {
            inp.shootReleased = false;
            gs.shooting = false;
            // Real Basketball: Zero Pump Fake! Quick tap (<18%) baits defender sky-high WITHOUT freezing the loop!
            if (gs.shotMeter < 18) {
              gs.shotMeter = 0;
              if (distDef < 4.8) {
                gs.dJumpY = 1.75;
                gs.dStun = Math.max(gs.dStun, 0.85);
                gs.flow = Math.min(100, gs.flow + 15 * zone.flowGainMult);
                spawnBurst(gs.dx, 1.5, gs.dz, '#38bdf8', 18, 6);
                setCallout('PUMP FAKE! BAITED!', '#38bdf8');
                playHoopsSfx('steal', mutedRef.current);
              } else {
                setCallout('PUMP FAKE!', '#cbd5e1');
              }
            } else {
              const baseMin = gs.flowActive || gs.feverTimer > 0 ? 54 : 64;
              const greenMin = Math.max(40, baseMin - zone.greenBonus);
              const greenMax = Math.min(92, (gs.flowActive || gs.feverTimer > 0 ? 90 : 86) + Math.round(zone.greenBonus * 0.35));
              const isGreen = gs.shotMeter >= greenMin && gs.shotMeter <= greenMax;
              const isOver = gs.shotMeter > greenMax;
              const contested = distDef < diffCfg.contestRange && gs.dStun <= 0;

              gs.shotIsGreen = isGreen || isOver;
              gs.shotWasOver = isOver;
              gs.shotPoints = isThree ? 3 : 2;
              if (isGreen) {
                gs.shotWillMake = true;
                gs.greens += 1;
                gs.flow = Math.min(100, gs.flow + 12 * zone.flowGainMult);
                setCallout(`PERFECT GREEN! +${gs.shotPoints}`, '#4ade80');
              } else if (isOver) {
                // Shooting past/over the green GOES IN as requested!
                gs.shotWillMake = true;
                gs.greens += 1;
                setCallout(`OVER-GREEN ROLL! +${gs.shotPoints}`, '#a3e635');
              } else {
                const err = greenMin - gs.shotMeter;
                const earlyChance = Math.max(0.14, (style.shooting / 100) * 0.56 - err * 0.012);
                gs.shotWillMake = Math.random() < (contested ? earlyChance * 0.65 : earlyChance);
                setCallout(contested ? 'EARLY & CONTESTED!' : 'EARLY RELEASE...', '#fbbf24');
              }

              gs.shotMeter = 0;
              gs.ballState = 'shot';
              gs.shotTimer = 0;
              gs.shotDuration = THREE.MathUtils.clamp(0.64 + distRim * 0.032, 0.72, 1.12);
              gs.shotStart.set(gs.px, 2.48, gs.pz);
              gs.shotTarget.set(RIM_X, RIM_Y, RIM_Z);
            }
          }
          inp.shootReleased = false;
        }

        // Defense: Steal / Contest [F] (works against both AI & live friend!)
        if (inp.stealPressed && !gs.hasBall && gs.stealCd <= 0 && (gs.ballState === 'ai-hold' || isLivePeer) && gs.scoreResetDelay <= 0) {
          inp.stealPressed = false;
          gs.stealCd = 1.25;
          if (distDef < 3.8) {
            gs.hasBall = true;
            gs.ballState = 'dribble';
            gs.flow = Math.min(100, gs.flow + 20);
            if (isLivePeer) sendEventRef.current('steal');
            spawnBurst(gs.dx, 1.3, gs.dz, '#38bdf8', 22, 7.5);
            setCallout('RIPPED! STEAL!', '#38bdf8');
            playHoopsSfx('steal', mutedRef.current);
          } else {
            setCallout('SWIPE MISSED', '#94a3b8');
          }
        }
        inp.stealPressed = false;

        // Live friend avatar vs SMART AI Defender/Scorer (drives, dunks, stepbacks, contests!)
        if (isLivePeer) {
          const prevDx = gs.dx;
          const prevDz = gs.dz;
          gs.dx = THREE.MathUtils.damp(gs.dx, remotePeerRef.current.x, 12, dt);
          gs.dz = THREE.MathUtils.damp(gs.dz, remotePeerRef.current.z, 12, dt);
          gs.dJumpY = THREE.MathUtils.damp(gs.dJumpY, remotePeerRef.current.y, 14, dt);
          gs.dFacing = dampAngle(gs.dFacing, remotePeerRef.current.facing, 13, dt);
          gs.dvx = (gs.dx - prevDx) / Math.max(0.008, dt);
          gs.dvz = (gs.dz - prevDz) / Math.max(0.008, dt);
          if (remotePeerRef.current.stunned) {
            gs.dStun = Math.max(gs.dStun, 0.25);
          }
        } else if (gs.dStun <= 0 && gs.scoreResetDelay <= 0) {
          if (gs.hasBall) {
            // Smart closeout defense between player & rim + aggressive shot/dunk contest
            const guardRatio = gs.shooting ? 0.16 : gs.ballState === 'dunk' ? 0.12 : 0.32;
            const targetDx = THREE.MathUtils.lerp(gs.px, RIM_X, guardRatio);
            const targetDz = THREE.MathUtils.lerp(gs.pz, RIM_Z, guardRatio);
            const prevDx = gs.dx;
            const prevDz = gs.dz;
            gs.dx = THREE.MathUtils.damp(gs.dx, targetDx, diffCfg.guardSpeed, dt);
            gs.dz = THREE.MathUtils.damp(gs.dz, targetDz, diffCfg.guardSpeed, dt);
            gs.dvx = (gs.dx - prevDx) / Math.max(0.008, dt);
            gs.dvz = (gs.dz - prevDz) / Math.max(0.008, dt);
            gs.dFacing = dampAngle(gs.dFacing, Math.atan2(gs.px - gs.dx, gs.pz - gs.dz), 11, dt);
            gs.dJumpY =
              (gs.shooting || gs.ballState === 'dunk') && distDef < 3.5
                ? THREE.MathUtils.damp(gs.dJumpY, Math.abs(Math.sin(t * 10)) * 1.28, 12, dt)
                : THREE.MathUtils.damp(gs.dJumpY, 0, 9, dt);

            // Smart AI steal pressure if dribbling right in front of defender
            if (distDef < 1.32 && gs.aiStealCd <= 0 && !gs.shooting && gs.ballState === 'dribble') {
              gs.aiStealCd = 2.5;
              if (Math.random() < diffCfg.stealChance) {
                gs.hasBall = false;
                gs.ballState = 'ai-hold';
                gs.aiHoldTimer = 0;
                gs.aiPlan = Math.random() < diffCfg.aiDunkProb ? 'drive' : 'shoot';
                setCallout('TURNOVER! STOLEN!', '#fb7185');
                playHoopsSfx('block', mutedRef.current);
              }
            }
          } else if (gs.ballState === 'ai-hold') {
            gs.aiHoldTimer += dt;
            const prevDx = gs.dx;
            const prevDz = gs.dz;
            const aiDistRim = Math.hypot(gs.dx - RIM_X, gs.dz - RIM_Z);

            if (gs.aiPlan === 'drive') {
              // Drive around player straight to the rack and DUNK!
              const laneShift = gs.px >= 0 ? -2.4 : 2.4;
              const targetX = gs.aiHoldTimer < 0.75 ? laneShift : RIM_X;
              const targetZ = gs.aiHoldTimer < 0.75 ? -6.2 : RIM_Z + 1.4;
              gs.dx = THREE.MathUtils.damp(gs.dx, targetX, diffCfg.guardSpeed * 0.92, dt);
              gs.dz = THREE.MathUtils.damp(gs.dz, targetZ, diffCfg.guardSpeed * 0.92, dt);
              gs.dFacing = dampAngle(gs.dFacing, Math.atan2(RIM_X - gs.dx, RIM_Z - gs.dz), 11, dt);
              if (aiDistRim < 4.2 && gs.aiHoldTimer > 0.7) {
                gs.ballState = 'ai-dunk';
                gs.aiDunkTimer = 0;
                gs.aiDunkStart.set(gs.dx, 0, gs.dz);
                setCallout('RIVAL DRIVES FOR A DUNK!', '#fb7185');
                playHoopsSfx('power', mutedRef.current);
              }
            } else {
              // Perimeter weave + stepback jumper
              if (Math.floor(gs.aiHoldTimer * 2) % 2 === 0 && Math.random() < 0.03) gs.aiMoveDir *= -1;
              const targetX = THREE.MathUtils.clamp(gs.aiMoveDir * 4.2 + Math.sin(t * 3.4) * 1.4, -6.8, 6.8);
              const targetZ = gs.aiHoldTimer > 0.9 ? -6.8 : -4.2;
              gs.dx = THREE.MathUtils.damp(gs.dx, targetX, diffCfg.guardSpeed * 0.85, dt);
              gs.dz = THREE.MathUtils.damp(gs.dz, targetZ, diffCfg.guardSpeed * 0.75, dt);
              gs.dFacing = dampAngle(gs.dFacing, Math.atan2(RIM_X - gs.dx, RIM_Z - gs.dz), 10, dt);
              if (gs.aiHoldTimer > 1.55) {
                gs.ballState = 'ai-shot';
                gs.shotTimer = 0;
                gs.shotDuration = 0.88;
                gs.shotStart.set(gs.dx, 2.38, gs.dz);
                gs.shotTarget.set(RIM_X, RIM_Y, RIM_Z);
                const playerContest = Math.hypot(gs.px - gs.dx, gs.pz - gs.dz) < 2.8;
                gs.shotWillMake = Math.random() < (playerContest ? diffCfg.aiMake * 0.52 : diffCfg.aiMake);
                gs.shotPoints = Math.hypot(gs.dx - RIM_X, gs.dz - RIM_Z) >= THREE_PT_R ? 3 : 2;
                setCallout(playerContest ? 'GREAT CONTEST!' : 'RIVAL PULL-UP!', playerContest ? '#38bdf8' : '#f87171');
              }
            }
            gs.dvx = (gs.dx - prevDx) / Math.max(0.008, dt);
            gs.dvz = (gs.dz - prevDz) / Math.max(0.008, dt);
          }
        } else {
          gs.dvx = 0;
          gs.dvz = 0;
        }

        // Advance Ball Physics (supports player dunk + AI dunk + crisp dribble hand swap!)
        if (gs.ballState === 'dribble') {
          const bounce = Math.abs(Math.sin(t * 8.6));
          const sign = Math.sin(t * 8.6) >= 0 ? 1 : -1;
          if (sign === -1 && gs.lastDribbleSign === 1) playHoopsSfx('dribble', mutedRef.current);
          gs.lastDribbleSign = sign;
          const handX = Math.cos(gs.pFacing) * 0.46 * gs.crossHandSide;
          const handZ = -Math.sin(gs.pFacing) * 0.46 * gs.crossHandSide;
          gs.ballPos.set(gs.px + handX, gs.shooting ? 2.32 : 0.25 + bounce * 0.88, gs.pz + handZ);
          ballMesh.rotation.x += dt * 5.2;
          ballMesh.rotation.z += dt * 1.4;
          ballMat.emissive.set(gs.flowActive || gs.feverTimer > 0 ? zone.color : '#220a00');
          ballMat.emissiveIntensity = gs.flowActive || gs.feverTimer > 0 ? 0.7 : 0.22;
          ballHaloMat.color.set(zone.color);
          ballHaloMat.opacity = gs.flowActive || gs.feverTimer > 0 ? 0.42 : 0;
        } else if (gs.ballState === 'dunk') {
          gs.dunkTimer += dt;
          const p = Math.min(1, gs.dunkTimer / 0.58);
          const eased = 1 - Math.pow(1 - p, 2);
          const arc = Math.sin(p * Math.PI);
          gs.px = THREE.MathUtils.lerp(gs.dunkStart.x, RIM_X, eased);
          gs.pz = THREE.MathUtils.lerp(gs.dunkStart.z, RIM_Z + 0.58, eased);
          gs.py = arc * 2.75;
          gs.pFacing = Math.PI;
          gs.ballPos.set(gs.px, gs.py + 2.2 - (p > 0.72 ? (p - 0.72) * 4.4 : 0), gs.pz - 0.34);
          ballMat.emissive.set(gs.dunkColor);
          ballMat.emissiveIntensity = 1.25;
          ballHaloMat.color.set(gs.dunkColor);
          ballHaloMat.opacity = 0.62;
          if (p >= 1) {
            gs.py = 0;
            gs.hitstop = 0.09;
            gs.shake = 1.1;
            gs.ballState = 'loose';
            gs.ballVel.set(0, -2.5, 1.4);
            awardScore(true, gs.dunkPoints, gs.dunkLabel, gs.dunkColor);
          }
        } else if ((gs.ballState as string) === 'ai-dunk') {
          gs.aiDunkTimer += dt;
          const p = Math.min(1, gs.aiDunkTimer / 0.56);
          const arc = Math.sin(p * Math.PI);
          gs.dx = THREE.MathUtils.lerp(gs.aiDunkStart.x, RIM_X, p);
          gs.dz = THREE.MathUtils.lerp(gs.aiDunkStart.z, RIM_Z + 0.6, p);
          gs.dJumpY = arc * 2.55;
          gs.dFacing = Math.PI;
          gs.ballPos.set(gs.dx, gs.dJumpY + 2.15 - (p > 0.74 ? (p - 0.74) * 4.0 : 0), gs.dz - 0.32);
          ballHaloMat.color.set('#fb7185');
          ballHaloMat.opacity = 0.45;
          if (p >= 1) {
            gs.dJumpY = 0;
            gs.ballState = 'loose';
            gs.hasBall = true;
            gs.ballVel.set(0, -2.4, 1.2);
            awardScore(false, 2, 'RIVAL SLAM DUNK! (+2)', '#fb7185');
          }
        } else if (gs.ballState === 'shot' || gs.ballState === 'ai-shot') {
          gs.shotTimer += dt;
          const p = Math.min(1, gs.shotTimer / gs.shotDuration);
          const arcH = gs.shotWasOver ? 4.0 : gs.shotIsGreen ? 3.55 : 2.95;
          gs.ballPos.lerpVectors(gs.shotStart, gs.shotTarget, p);
          gs.ballPos.y += Math.sin(p * Math.PI) * arcH;
          ballMesh.rotation.x -= dt * 15;
          ballHaloMat.color.set(gs.shotIsGreen ? '#4ade80' : '#facc15');
          ballHaloMat.opacity = gs.shotIsGreen ? 0.58 : 0.2;
          if (p >= 1) {
            const byPlayer = gs.ballState === 'shot';
            if (gs.shotWillMake) {
              gs.ballState = 'loose';
              gs.hasBall = !byPlayer;
              gs.ballVel.set(0, -3.6, 0.8);
              awardScore(
                byPlayer,
                gs.shotPoints,
                byPlayer
                  ? gs.shotWasOver
                    ? `OVER-GREEN IN! +${gs.shotPoints}`
                    : gs.shotIsGreen
                    ? `GREEN SWISH! +${gs.shotPoints}`
                    : `BUCKET! +${gs.shotPoints}`
                  : `RIVAL SCORES +${gs.shotPoints}`,
                byPlayer ? '#4ade80' : '#f87171'
              );
            } else {
              gs.ballState = 'loose';
              gs.hasBall = !byPlayer;
              gs.scoreResetDelay = 0.95;
              if (isLivePeer && byPlayer) sendEventRef.current('reset_round');
              gs.rimBounce = 1.0;
              gs.shake = 0.25;
              spawnBurst(RIM_X, RIM_Y, RIM_Z, '#cbd5e1', 10, 5);
              setCallout(gs.shotWasOver ? 'BRICK · TOO LONG!' : byPlayer ? 'MISSED OFF RIM!' : 'RIVAL MISSED!', '#fbbf24');
              playHoopsSfx('brick', mutedRef.current);
              gs.ballVel.set((Math.random() - 0.5) * 4.5, 3.8, gs.shotWasOver ? 5.2 : 3.2);
            }
          }
        } else if (gs.ballState === 'ai-hold') {
          if (isLivePeer && remotePeerRef.current.hasBallCoords) {
            gs.ballPos.lerp(
              new THREE.Vector3(remotePeerRef.current.bx, remotePeerRef.current.by, remotePeerRef.current.bz),
              Math.min(1, dt * 16)
            );
            ballHaloMat.color.set('#fb7185');
            ballHaloMat.opacity = remotePeerRef.current.dunking || remotePeerRef.current.flowActive ? 0.55 : 0.14;
          } else {
            gs.ballPos.set(gs.dx + 0.38, 0.22 + Math.abs(Math.sin(t * 7.8)) * 0.82, gs.dz);
            ballHaloMat.opacity = 0;
          }
        } else if (gs.ballState === 'loose') {
          gs.ballVel.y -= 15.5 * dt;
          gs.ballPos.addScaledVector(gs.ballVel, dt);
          if (gs.ballPos.y < 0.22) {
            gs.ballPos.y = 0.22;
            gs.ballVel.y *= -0.55;
          }
          ballHaloMat.opacity = 0;
        }

        if (isLivePeer && !gs.hasBall && gs.ballState !== 'loose' && remotePeerRef.current.hasBallCoords) {
          gs.ballPos.lerp(
            new THREE.Vector3(remotePeerRef.current.bx, remotePeerRef.current.by, remotePeerRef.current.bz),
            Math.min(1, dt * 18)
          );
        }

        if (roomActiveRef.current) {
          sendStateRef.current({
            x: gs.px,
            y: gs.py,
            z: gs.pz,
            facing: gs.pFacing,
            styleId: style.id,
            score: gs.playerScore,
            hasBall: gs.hasBall,
            bx: Number(gs.ballPos.x.toFixed(2)),
            by: Number(gs.ballPos.y.toFixed(2)),
            bz: Number(gs.ballPos.z.toFixed(2)),
            shooting: gs.shooting,
            dunking: gs.ballState === 'dunk',
            stunned: gs.pStun > 0,
            flowActive: gs.flowActive,
            ballState: gs.ballState,
          });
        }
      } else {
        // Live 3D Main Lobby showcase: player smoothly dribbles under spotlight!
        gs.px = Math.sin(t * 0.65) * 1.4;
        gs.pz = -1.8 + Math.cos(t * 0.65) * 0.5;
        gs.pFacing = Math.PI + Math.sin(t * 0.65) * 0.25;
        gs.ballPos.set(gs.px + 0.44, 0.24 + Math.abs(Math.sin(t * 6.8)) * 0.84, gs.pz);
        ballMesh.rotation.x += dt * 4;
      }

      // Sync 3D meshes with silky running/dribbling animation + ball ground drop-shadow!
      ballMesh.position.copy(gs.ballPos);
      ballShadow.position.set(gs.ballPos.x, 0.035, gs.ballPos.z);
      const sScale = THREE.MathUtils.clamp(1.25 - gs.ballPos.y * 0.14, 0.38, 1.25);
      ballShadow.scale.setScalar(sScale);
      ballShadowMat.opacity = THREE.MathUtils.clamp(0.48 - gs.ballPos.y * 0.06, 0.1, 0.48);

      playerRig.group.position.set(gs.px, gs.py, gs.pz);
      playerRig.group.rotation.y = gs.pFacing + Math.PI;
      const runSpd = Math.hypot(gs.pvx, gs.pvz);
      const stride = runSpd > 0.35 ? Math.sin(t * 15) * Math.min(0.95, runSpd * 0.11) : 0;
      playerRig.body.position.y = gs.pStun > 0 ? 0.28 : runSpd > 0.6 && gs.ballState !== 'dunk' ? Math.abs(Math.sin(t * 15)) * 0.09 : 0;
      playerRig.body.rotation.x = gs.pStun > 0 ? -Math.PI / 2 + 0.15 : THREE.MathUtils.damp(playerRig.body.rotation.x, runSpd > 2 ? 0.15 : 0, 10, dt);
      playerRig.leftLeg.rotation.x = gs.ballState === 'dunk' ? -0.45 : stride;
      playerRig.rightLeg.rotation.x = gs.ballState === 'dunk' ? 0.35 : -stride;
      playerRig.leftArm.rotation.x = gs.ballState === 'dunk' ? -2.9 : gs.shooting ? -2.35 : -stride * 0.72;
      playerRig.rightArm.rotation.x = gs.ballState === 'dunk' ? -3.0 : gs.shooting ? -2.45 : gs.hasBall ? -0.95 + Math.sin(t * 8.6) * 0.25 : stride * 0.72;
      playerRig.auraRing.scale.setScalar(gs.flowActive || gs.feverTimer > 0 ? 1.42 + Math.sin(t * 8) * 0.12 : 1.0);
      playerRig.auraMat.opacity = gs.flowActive || gs.feverTimer > 0 ? 0.94 : 0.48;

      // Full animated AI or LIVE friend defender/attacker limbs + dramatic tumbling Ankle-Breaker!
      aiRig.group.position.set(gs.dx, gs.dJumpY, gs.dz);
      aiRig.group.rotation.y = gs.dFacing + Math.PI;
      const aiSpd = Math.hypot(gs.dvx, gs.dvz);
      const aiStride = aiSpd > 0.35 ? Math.sin(t * 14) * Math.min(0.88, aiSpd * 0.1) : 0;
      const remoteLive = roomActiveRef.current && Date.now() - remotePeerRef.current.lastTs < 3500;
      if (gs.dStun > 0 || (remoteLive && remotePeerRef.current.stunned)) {
        aiRig.body.rotation.x = -Math.PI / 2 + 0.15;
        aiRig.body.rotation.z = Math.sin(t * 12) * 0.25;
        aiRig.body.position.y = 0.28;
        aiRig.leftArm.rotation.x = -1.9;
        aiRig.rightArm.rotation.x = -1.2;
      } else {
        aiRig.body.rotation.x = THREE.MathUtils.damp(aiRig.body.rotation.x, aiSpd > 2 ? 0.12 : 0, 10, dt);
        aiRig.body.rotation.z = THREE.MathUtils.damp(aiRig.body.rotation.z, 0, 10, dt);
        aiRig.body.position.y = aiSpd > 0.5 ? Math.abs(Math.sin(t * 14)) * 0.08 : 0;
        aiRig.leftLeg.rotation.x = aiStride;
        aiRig.rightLeg.rotation.x = -aiStride;
        const aiDunking = (gs.ballState as string) === 'ai-dunk' || (remoteLive && remotePeerRef.current.dunking);
        const aiShooting = remoteLive && remotePeerRef.current.shooting;
        aiRig.leftArm.rotation.x = aiDunking || gs.dJumpY > 0.3 ? -2.7 : aiShooting ? -2.35 : -aiStride * 0.7;
        aiRig.rightArm.rotation.x =
          aiDunking || gs.dJumpY > 0.3
            ? -2.8
            : aiShooting
            ? -2.45
            : gs.ballState === 'ai-hold' || (remoteLive && remotePeerRef.current.hasBall)
            ? -0.9
            : aiStride * 0.7;
      }

      // Rim rattle & net whip
      if (gs.rimBounce > 0) {
        gs.rimBounce = Math.max(0, gs.rimBounce - dt * 3.8);
        rimGroup.rotation.x = Math.sin(t * 52) * gs.rimBounce * 0.16;
      } else rimGroup.rotation.x = 0;

      if (gs.netRipple > 0) {
        gs.netRipple = Math.max(0, gs.netRipple - dt * 2.4);
        netMesh.scale.set(1 + Math.sin(t * 32) * gs.netRipple * 0.2, 1, 1 + Math.cos(t * 28) * gs.netRipple * 0.2);
      } else netMesh.scale.set(1, 1, 1);

      // Update particle bursts & dual shockwaves
      for (const fx of fxPool) {
        if (fx.life > 0) {
          fx.life -= dt;
          fx.vel.y -= 13.5 * dt;
          fx.mesh.position.addScaledVector(fx.vel, dt);
          fx.mesh.rotation.x += dt * 8;
          fx.mesh.rotation.y += dt * 7;
          (fx.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, fx.life * 1.6);
          if (fx.life <= 0) fx.mesh.visible = false;
        }
      }
      for (const r of rings) {
        if (r.life > 0) {
          r.life -= dt;
          r.mesh.scale.setScalar(1 + (0.6 - r.life) * 8.2);
          r.mat.opacity = Math.max(0, r.life * 1.6);
        } else r.mat.opacity = 0;
      }

      // Smooth damped camera tracking
      if (phaseRef.current === 'LOBBY') {
        _vecA.set(Math.sin(t * 0.28) * 6.5, 3.6, 4.6 + Math.cos(t * 0.28) * 1.5);
        _vecB.set(0, 1.8, -5.5);
      } else {
        _vecA.set(gs.px * 0.68, 4.8 + gs.py * 0.34, gs.pz + 9.1);
        _vecB.set(gs.px * 0.35, 1.9 + gs.py * 0.22, Math.min(gs.pz - 4.8, -9.0));
      }
      if (gs.shake > 0) {
        gs.shake = Math.max(0, gs.shake - dt * 2.7);
        _vecA.x += (Math.random() - 0.5) * gs.shake * 0.95;
        _vecA.y += (Math.random() - 0.5) * gs.shake * 0.7;
      }
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _vecA.x, 7.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _vecA.y, 7.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _vecA.z, 7.5, dt);
      camera.lookAt(_vecB);

      // Drive glowing ball motion trail when shooting/dunking/on-fire
      if (gs.ballState === 'shot' || gs.ballState === 'dunk' || gs.flowActive) {
        ballTrail.push(
          ballMesh.position.x,
          ballMesh.position.y,
          ballMesh.position.z,
          gs.shotIsGreen || gs.flowActive ? '#4ade80' : equippedRef.current.primaryColor,
          0.9
        );
      } else {
        ballTrail.clear();
      }

      renderer.render(scene, camera);

      gs.hudTimer += dt;
      if (gs.hudTimer >= 0.05) {
        gs.hudTimer = 0;
        const dr = Math.hypot(gs.px - RIM_X, gs.pz - RIM_Z);
        const baseMin = gs.flowActive || gs.feverTimer > 0 ? 54 : 64;
        const gMin = Math.max(40, baseMin - zone.greenBonus);
        const gMax = Math.min(92, (gs.flowActive || gs.feverTimer > 0 ? 90 : 86) + Math.round(zone.greenBonus * 0.35));
        setHud({
          playerScore: gs.playerScore,
          aiScore: gs.aiScore,
          clockSec: Math.ceil(gs.clockSec),
          hasBall: gs.hasBall,
          inDunkRange: dr < 5.0 * Math.min(1.25, zone.dunkBonus),
          isThreeZone: dr >= THREE_PT_R,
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
          greenMin: gMin,
          greenMax: gMax,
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
      courtTex.dispose();
      ballTex.map.dispose();
      ballTex.bump.dispose();
      facadeTex.dispose();
      ballTrail.dispose();
      renderer.dispose();
    };
  }, []);

  const rm = BALL_RARITY_META[equippedStyle.rarity];

  return (
    <div className="relative h-[calc(100vh-120px)] min-h-[580px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1224] select-none touch-none">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {webglError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0b1224] p-6 text-center">
          <Trophy className="mb-3 h-10 w-10 text-amber-400" />
          <div className="text-lg font-black text-white">3D Court Unavailable</div>
          <p className="mt-1 max-w-sm text-xs text-slate-400">Enable hardware acceleration / WebGL to play Shubua Shooting 3D.</p>
        </div>
      )}

      {/* Top Scoreboard & Actions */}
      <div className="pointer-events-none absolute inset-x-0 top-2.5 z-20 flex flex-wrap items-start justify-between gap-2 px-3">
        <div className="pointer-events-auto rounded-xl border border-slate-700/80 bg-[#0b1224]/90 px-3 py-1.5">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <span>Shubua Shooting 3D</span>
            {room.status.connected && room.status.peerCount > 0 && (
              <span className="rounded bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-[9px] font-black text-emerald-300">
                LIVE 1v1 · vs {room.status.peerName || 'Friend'}
              </span>
            )}
          </div>
          <div className="text-xs font-black text-white">
            <span style={{ color: equippedStyle.primaryColor }}>{equippedStyle.name}</span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span style={{ color: equippedZone.color }}>{equippedZone.name}</span>
          </div>
        </div>

        {phase === 'PLAYING' && (
          <div className="flex items-center gap-4 rounded-xl border border-slate-700/80 bg-[#0b1224]/92 px-4 py-1.5 tabular-nums">
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase text-sky-400">You</div>
              <div className="text-2xl font-black leading-none text-white">{hud.playerScore}</div>
            </div>
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase text-slate-400">To {TARGET_SCORE}</div>
              <div className="text-base font-black leading-none text-amber-300">
                {Math.floor(hud.clockSec / 60)}:{String(hud.clockSec % 60).padStart(2, '0')}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[9px] font-bold uppercase text-rose-400">
                {room.status.peerCount > 0 ? room.status.peerName || 'Friend' : difficulty.toUpperCase()}
              </div>
              <div className="text-2xl font-black leading-none text-white">{hud.aiScore}</div>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-xl border border-amber-500/40 bg-[#1a1306]/90 px-2.5 py-2 text-xs font-black text-amber-300 tabular-nums">
            <Coins className="h-3.5 w-3.5" />
            <span>{coins.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="flex items-center gap-1 rounded-xl border border-emerald-400/60 bg-slate-900 px-2.5 py-2 text-xs font-black text-emerald-300 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Users className="h-3.5 w-3.5" />
            <span>{room.status.roomCode ? room.status.roomCode : 'Invite'}</span>
          </button>
          <button
            type="button"
            onClick={() => setRollOpen(true)}
            className="flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
          >
            <Dices className="h-3.5 w-3.5" />
            <span>Roll</span>
          </button>
          <button
            type="button"
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={() => setMuted((m) => !m)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-[#0b1224]/90 text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Event Callout */}
      {phase === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center px-3">
          <div className="rounded-lg border border-white/15 bg-[#090d16]/85 px-3 py-1 text-xs font-black uppercase tracking-wider" style={{ color: hud.calloutColor }}>
            {hud.callout}
          </div>
        </div>
      )}

      {/* Green & Over-Green Release Shot Bar (GREEN OR PAST GREEN = GOES IN!) */}
      {phase === 'PLAYING' && hud.shooting && (
        <div className="pointer-events-none absolute inset-x-0 bottom-36 z-20 flex flex-col items-center gap-1 px-4">
          <div className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
            Green or Past Green = IN! · Quick Tap = Pump Fake · {hud.isThreeZone ? '3PT' : '2PT'}
          </div>
          <div className="relative h-5 w-72 overflow-hidden rounded-full border-2 border-white/85 bg-slate-950">
            <div
              className="absolute inset-y-0 bg-emerald-400"
              style={{
                left: `${hud.greenMin}%`,
                width: `${Math.max(12, hud.greenMax - hud.greenMin)}%`,
              }}
            />
            <div
              className="absolute inset-y-0 bg-lime-400/85"
              style={{
                left: `${hud.greenMax}%`,
                right: 0,
              }}
            />
            <div className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow" style={{ left: `${hud.shotMeter}%` }} />
          </div>
        </div>
      )}

      {/* 3D Main Lobby Overlay with Style + Zone Showcase */}
      {phase === 'LOBBY' && !rollOpen && !inviteOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-end bg-gradient-to-t from-[#060911]/95 via-[#060911]/35 to-transparent px-4 pb-6 text-center">
          <div className="text-xs font-black uppercase tracking-[0.22em] text-amber-300">
            Basketball Zero · 16 Styles + 6 Zones · Live Invites
          </div>
          <h2 className="mt-1 text-4xl font-black tracking-tight text-white sm:text-5xl">
            SHUBUA SHOOTING
          </h2>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-[#0b1224]/90 px-4 py-2 text-xs">
            <span className="font-black text-white">
              Style: <span style={{ color: equippedStyle.primaryColor }}>{equippedStyle.name}</span> ({rm.label})
            </span>
            <span className="text-slate-600">|</span>
            <span className="font-black text-white">
              Zone: <span style={{ color: equippedZone.color }}>{equippedZone.name}</span>
            </span>
            <span className="text-slate-600">|</span>
            <span className="font-bold text-slate-300">
              SPD {equippedStyle.speed} · 3PT {equippedStyle.shooting} · DNK {equippedStyle.dunk} · HDL {equippedStyle.handles}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {room.status.connected && room.status.peerCount > 0 ? (
              <div className="rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-emerald-300">
                Live 1v1 Ready · vs {room.status.peerName || 'Friend'} (Room {room.status.roomCode})
              </div>
            ) : (
              (['rookie', 'pro', 'demon'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`rounded-lg border px-3.5 py-1.5 text-xs font-black uppercase cursor-pointer ${
                    difficulty === d
                      ? 'border-amber-300 bg-amber-400 text-slate-950'
                      : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {d} AI
                </button>
              ))
            )}
          </div>
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={startMatch}
              className={`rounded-xl px-7 py-3 text-sm font-black text-slate-950 cursor-pointer ${
                room.status.connected && room.status.peerCount > 0
                  ? 'bg-emerald-400 hover:bg-emerald-300'
                  : 'bg-amber-400 hover:bg-amber-300'
              }`}
            >
              {room.status.connected && room.status.peerCount > 0 ? 'Start Live 1v1' : 'Play 1v1 Match'}
            </button>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-400/70 bg-[#0b1224]/92 px-5 py-3 text-sm font-black text-emerald-300 hover:bg-slate-900 cursor-pointer"
            >
              <Users className="h-4 w-4" />
              Invite Friend
            </button>
            <button
              type="button"
              onClick={() => { setRollTab('styles'); setRollOpen(true); }}
              className="flex items-center gap-1.5 rounded-xl border border-sky-400/70 bg-[#0b1224]/92 px-5 py-3 text-sm font-black text-sky-300 hover:bg-slate-900 cursor-pointer"
            >
              <Dices className="h-4 w-4" />
              Roll Styles &amp; Zones
            </button>
          </div>
        </div>
      )}

      {/* RESULT Overlay */}
      {phase === 'RESULT' && !rollOpen && !inviteOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#060911]/82 px-4 text-center">
          <Trophy className={`mb-2 h-12 w-12 ${hud.playerWon ? 'text-amber-400' : 'text-slate-400'}`} />
          <h2 className="text-3xl font-black text-white">{hud.playerWon ? 'VICTORY!' : 'FINAL BUZZER'}</h2>
          <div className="mt-1 text-2xl font-black text-amber-300 tabular-nums">{hud.playerScore} – {hud.aiScore}</div>
          <div className="mt-3 flex flex-wrap justify-center gap-3 text-xs font-bold text-slate-200 tabular-nums">
            <span>Ankles: {hud.ankleBreaks}</span><span>·</span>
            <span>Dunks: {hud.dunks}</span><span>·</span>
            <span>Greens: {hud.greens}</span><span>·</span>
            <span className="text-amber-300">+{hud.lastReward} Coins</span>
          </div>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={startMatch} className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 cursor-pointer">
              <RotateCcw className="h-4 w-4" />Rematch
            </button>
            <button type="button" onClick={() => setPhase('LOBBY')} className="rounded-xl border border-slate-600 bg-slate-900 px-5 py-2.5 text-sm font-bold text-white cursor-pointer">
              Main Lobby
            </button>
            <button type="button" onClick={() => setRollOpen(true)} className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-black text-slate-950 cursor-pointer">
              Roll Style
            </button>
          </div>
        </div>
      )}

      {/* Mobile Touch Joystick (bottom-left) */}
      {phase === 'PLAYING' && !rollOpen && !inviteOpen && (
        <div className="pointer-events-auto absolute bottom-3 left-3 z-20 sm:bottom-4 sm:left-4">
          <TouchJoystickPad
            accentColor={equippedStyle.primaryColor}
            onChange={(dx, dz) => {
              inputRef.current.joyX = dx;
              inputRef.current.joyZ = dz;
            }}
          />
        </div>
      )}

      {/* Minimalist JJS-Style Bottom-Center Ability Dock (with Zone Meter) */}
      {phase === 'PLAYING' && !rollOpen && !inviteOpen && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
          <JjsCooldownDock
            meterLabel="ZONE"
            meterValue={hud.flow}
            meterColor={equippedStyle.primaryColor}
            meterActive={hud.flowActive}
            onActivateMeter={() => { inputRef.current.flowPressed = true; }}
            slots={[
              {
                keyLabel: 'Q',
                name: 'Cross',
                cooldown: hud.ankleCd,
                maxCooldown: 3,
                accent: '#38bdf8',
                onPress: () => { inputRef.current.crossoverPressed = true; },
              },
              {
                keyLabel: 'E',
                name: 'Power',
                cooldown: hud.powerCd,
                maxCooldown: hud.powerMaxCd,
                accent: equippedStyle.primaryColor,
                onPress: () => { inputRef.current.powerPressed = true; },
              },
              {
                keyLabel: 'F',
                name: 'Steal',
                cooldown: 0,
                maxCooldown: 1,
                accent: '#fb7185',
                onPress: () => { inputRef.current.stealPressed = true; },
              },
              {
                keyLabel: 'Space',
                name: hud.inDunkRange ? 'Dunk' : 'Shoot',
                cooldown: 0,
                maxCooldown: 1,
                accent: '#facc15',
                active: hud.shooting,
                onPress: () => { inputRef.current.shootHeld = true; },
                onHoldEnd: () => {
                  if (inputRef.current.shootHeld) inputRef.current.shootReleased = true;
                  inputRef.current.shootHeld = false;
                },
              },
            ]}
          />
        </div>
      )}

      {/* Cinematic Anime Cut-In + Stark Impact Frame Overlay */}
      <AnimeCutInOverlay cutIn={cutIn} />

      {/* Invite Friend Modal */}
      {inviteOpen && (
        <MiniGameInviteModal
          gameId="shubua_shooting"
          gameTitle="Shubua Shooting 3D"
          status={room.status}
          onJoinRoom={room.joinRoom}
          onLeaveRoom={room.leaveRoom}
          onClose={() => setInviteOpen(false)}
        />
      )}

      {/* 16-Style + 6-Zone Gacha Roll Modal */}
      {rollOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060911]/92 p-4">
          <div className="flex max-h-[92%] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-[#0d1322] p-5 text-slate-100">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-lg font-black text-white">Sorcerer Styles (16) &amp; Zones (6)</div>
                <div className="text-xs text-slate-400">Pair your Style with a Zone aura for bigger greens, faster speed &amp; wilder dunks!</div>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-xs font-black text-amber-300 tabular-nums">
                  <Coins className="h-3.5 w-3.5" />
                  <span>{coins.toLocaleString()}</span>
                </div>
                <button type="button" onClick={() => setRollOpen(false)} className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => { setRollTab('styles'); setRollError(''); }}
                className={`rounded-lg px-4 py-2 text-xs font-black uppercase cursor-pointer ${rollTab === 'styles' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
              >
                Styles ({collection.unlockedIds.length}/{SHUBUA_STYLES.length})
              </button>
              <button
                type="button"
                onClick={() => { setRollTab('zones'); setRollError(''); }}
                className={`rounded-lg px-4 py-2 text-xs font-black uppercase cursor-pointer ${rollTab === 'zones' ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
              >
                Zones ({(collection.unlockedZoneIds ?? ['street_flow']).length}/{SHUBUA_ZONES.length})
              </button>
            </div>

            {rollTab === 'styles' ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" disabled={rolling} onClick={() => handleRoll(1)} className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-black text-slate-950 disabled:opacity-50 cursor-pointer">
                    <Dices className="h-4 w-4" />{rolling ? 'Spinning...' : `Roll ×1 (${BALL_SPIN_COST_SINGLE} Coins)`}
                  </button>
                  <button type="button" disabled={rolling} onClick={() => handleRoll(5)} className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 disabled:opacity-50 cursor-pointer">
                    <Sparkles className="h-4 w-4" />{rolling ? 'Spinning...' : `Roll ×5 (${BALL_SPIN_COST_FIVE} Coins)`}
                  </button>
                  {rollError && <span className="text-xs font-bold text-rose-400">{rollError}</span>}
                </div>

                {rollResults.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {rollResults.map((r, i) => {
                      const rmeta = BALL_RARITY_META[r.style.rarity];
                      return (
                        <div key={`${r.style.id}-${i}`} className="rounded-xl border p-3" style={{ borderColor: rmeta.color, backgroundColor: rmeta.bg }}>
                          <div className="text-[10px] font-black uppercase" style={{ color: rmeta.color }}>{rmeta.label} {r.isDup ? `· Dup +${r.refund}` : '· NEW!'}</div>
                          <div className="text-sm font-black text-white">{r.style.name}</div>
                          <div className="text-[11px] text-slate-300">{r.style.powerName}</div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {SHUBUA_STYLES.map((st) => {
                    const owned = collection.unlockedIds.includes(st.id);
                    const equipped = collection.equippedId === st.id;
                    const sm = BALL_RARITY_META[st.rarity];
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={!owned}
                        onClick={() => equipStyle(st.id)}
                        className={`flex flex-col gap-1 rounded-xl border p-3 text-left ${
                          equipped ? 'border-amber-400 bg-slate-800/90' : owned ? 'border-slate-700 bg-slate-900 hover:border-slate-500 cursor-pointer' : 'border-slate-800 bg-slate-950/70 opacity-60 cursor-default'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-black uppercase">
                          <span style={{ color: sm.color }}>{sm.label}</span>
                          <span className="text-slate-400">{equipped ? 'Equipped' : owned ? 'Equip' : 'Locked'}</span>
                        </div>
                        <div className="text-sm font-black text-white">{st.name}</div>
                        <div className="text-[11px] text-slate-300">{st.powerName} — {st.powerDesc}</div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" disabled={rolling} onClick={handleRollZone} className="flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-black text-slate-950 disabled:opacity-50 cursor-pointer">
                    <Sparkles className="h-4 w-4" />{rolling ? 'Rolling Zone...' : `Roll Zone (${ZONE_SPIN_COST} Coins)`}
                  </button>
                  {rollError && <span className="text-xs font-bold text-rose-400">{rollError}</span>}
                </div>

                {zoneRollResult && (
                  <div className="rounded-xl border p-3 text-center" style={{ borderColor: zoneRollResult.zone.color, backgroundColor: BALL_RARITY_META[zoneRollResult.zone.rarity].bg }}>
                    <div className="text-[10px] font-black uppercase" style={{ color: zoneRollResult.zone.color }}>
                      {BALL_RARITY_META[zoneRollResult.zone.rarity].label} {zoneRollResult.isDup ? `· Dup +${zoneRollResult.refund}` : '· NEW ZONE!'}
                    </div>
                    <div className="text-base font-black text-white">{zoneRollResult.zone.name}</div>
                    <div className="text-xs text-slate-200">{zoneRollResult.zone.bonusDesc}</div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SHUBUA_ZONES.map((z) => {
                    const owned = (collection.unlockedZoneIds ?? ['street_flow']).includes(z.id);
                    const equipped = equippedZone.id === z.id;
                    const zm = BALL_RARITY_META[z.rarity];
                    return (
                      <button
                        key={z.id}
                        type="button"
                        disabled={!owned}
                        onClick={() => equipZone(z.id)}
                        className={`flex flex-col gap-1 rounded-xl border p-3 text-left ${
                          equipped ? 'border-emerald-400 bg-slate-800/90' : owned ? 'border-slate-700 bg-slate-900 hover:border-slate-500 cursor-pointer' : 'border-slate-800 bg-slate-950/70 opacity-60 cursor-default'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-black uppercase">
                          <span style={{ color: zm.color }}>{zm.label}</span>
                          <span className="text-slate-400">{equipped ? 'Equipped' : owned ? 'Equip' : 'Locked'}</span>
                        </div>
                        <div className="text-sm font-black text-white">{z.name}</div>
                        <div className="text-[11px] text-slate-300">{z.bonusDesc}</div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
