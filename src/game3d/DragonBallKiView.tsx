import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowLeft, ChevronDown, ChevronUp, Flame, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { arcadeSfx } from '../game/synthSfx';

type DbFormId = 'base' | 'ssj' | 'ssj2' | 'ssj3' | 'ssj4' | 'ui';
type DbBossId = 'emperor' | 'bio' | 'majin' | 'berserker' | 'hit' | 'rose' | 'pride' | 'destroyer' | 'beast' | 'angel';
type DbArenaId = 'wasteland' | 'namek' | 'top';

interface DbArenaSpec {
  id: DbArenaId;
  name: string;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  fog: number;
  groundA: string;
  groundB: string;
  mesaColor: number;
  ringColor: number;
  hemiSky: number;
  hemiGnd: number;
  sunColor: number;
}

const DB_ARENAS: DbArenaSpec[] = [
  {
    id: 'wasteland',
    name: 'Wasteland',
    skyTop: '#0f2857',
    skyMid: '#2563eb',
    skyBot: '#f5b064',
    fog: 0x9bd2f5,
    groundA: '#c28d54',
    groundB: '#7c5129',
    mesaColor: 0xa16207,
    ringColor: 0xfde68a,
    hemiSky: 0x93c5fd,
    hemiGnd: 0x854d0e,
    sunColor: 0xfff1d6,
  },
  {
    id: 'namek',
    name: 'Planet Namek',
    skyTop: '#064e3b',
    skyMid: '#10b981',
    skyBot: '#a7f3d0',
    fog: 0x6ee7b7,
    groundA: '#14b8a6',
    groundB: '#0f766e',
    mesaColor: 0x15803d,
    ringColor: 0x5eead4,
    hemiSky: 0x6ee7b7,
    hemiGnd: 0x065f46,
    sunColor: 0xecfdf5,
  },
  {
    id: 'top',
    name: 'Void Arena',
    skyTop: '#090314',
    skyMid: '#312e81',
    skyBot: '#7e22ce',
    fog: 0x1e1b4b,
    groundA: '#334155',
    groundB: '#0f172a',
    mesaColor: 0x475569,
    ringColor: 0xc084fc,
    hemiSky: 0xa78bfa,
    hemiGnd: 0x0f172a,
    sunColor: 0xe9d5ff,
  },
];

interface DbFormSpec {
  id: DbFormId;
  name: string;
  short: string;
  mult: number;
  speed: number;
  kiDrain: number;
  hairColor: number;
  auraColor: number;
  eyeColor: number;
  hairScaleY: number;
  auraIntensity: number;
  hasLightning: boolean;
}

const DB_FORMS: DbFormSpec[] = [
  { id: 'base', name: 'Base Form', short: 'Base', mult: 1.0, speed: 1.0, kiDrain: 0, hairColor: 0x161922, auraColor: 0xe2e8f0, eyeColor: 0x111827, hairScaleY: 1.0, auraIntensity: 0.08, hasLightning: false },
  { id: 'ssj', name: 'Super Saiyan', short: 'SSJ', mult: 1.45, speed: 1.25, kiDrain: 1.1, hairColor: 0xfacc15, auraColor: 0xfde047, eyeColor: 0x2dd4bf, hairScaleY: 1.25, auraIntensity: 0.58, hasLightning: false },
  { id: 'ssj2', name: 'Super Saiyan 2', short: 'SSJ2', mult: 1.85, speed: 1.45, kiDrain: 1.9, hairColor: 0xfef08a, auraColor: 0x38bdf8, eyeColor: 0x22d3ee, hairScaleY: 1.4, auraIntensity: 0.74, hasLightning: true },
  { id: 'ssj3', name: 'Super Saiyan 3', short: 'SSJ3', mult: 2.3, speed: 1.6, kiDrain: 2.8, hairColor: 0xfde047, auraColor: 0xf59e0b, eyeColor: 0x14b8a6, hairScaleY: 1.88, auraIntensity: 0.88, hasLightning: true },
  { id: 'ssj4', name: 'Super Saiyan 4', short: 'SSJ4', mult: 2.75, speed: 1.72, kiDrain: 3.1, hairColor: 0x11131a, auraColor: 0xef4444, eyeColor: 0xfacc15, hairScaleY: 1.52, auraIntensity: 0.92, hasLightning: true },
  { id: 'ui', name: 'Ultra Instinct', short: 'UI', mult: 3.5, speed: 2.0, kiDrain: 3.5, hairColor: 0xf8fafc, auraColor: 0xcbd5e1, eyeColor: 0xe2e8f0, hairScaleY: 1.34, auraIntensity: 1.0, hasLightning: true },
];

interface DbBossSpec {
  id: DbBossId;
  name: string;
  maxHp: number;
  bodyColor: number;
  accentColor: number;
  auraColor: number;
  beamColor: number;
  skinColor: number;
  speed: number;
  hairScaleY?: number;
  longHair?: boolean;
  fur?: boolean;
  regen?: number;
  vanishBonus?: number;
}

const DB_BOSSES: DbBossSpec[] = [
  { id: 'emperor', name: 'Galactic Emperor', maxHp: 1500, bodyColor: 0xf8fafc, accentColor: 0x9333ea, auraColor: 0xc084fc, beamColor: 0xe879f9, skinColor: 0xf1f5f9, speed: 20, hairScaleY: 0.7 },
  { id: 'bio', name: 'Perfect Bio-Warrior', maxHp: 2100, bodyColor: 0x15803d, accentColor: 0x0f172a, auraColor: 0xfacc15, beamColor: 0x38bdf8, skinColor: 0xd9f99d, speed: 23, hairScaleY: 1.15 },
  { id: 'majin', name: 'Chaos Majin', maxHp: 2550, bodyColor: 0xf472b6, accentColor: 0x1e293b, auraColor: 0xfb7185, beamColor: 0xec4899, skinColor: 0xf9a8d4, speed: 24, hairScaleY: 1.35, longHair: true, regen: 14 },
  { id: 'berserker', name: 'Legendary Berserker', maxHp: 3000, bodyColor: 0x14532d, accentColor: 0xd97706, auraColor: 0x4ade80, beamColor: 0x84cc16, skinColor: 0xf1c29b, speed: 26, hairScaleY: 1.65 },
  { id: 'hit', name: 'Time-Skip Assassin', maxHp: 3350, bodyColor: 0x312e81, accentColor: 0x7e22ce, auraColor: 0xa855f7, beamColor: 0xc084fc, skinColor: 0xa78bfa, speed: 30, hairScaleY: 0.65, vanishBonus: 0.14 },
  { id: 'rose', name: 'Crimson God Rosé', maxHp: 3800, bodyColor: 0x111827, accentColor: 0xbe123c, auraColor: 0xf43f5e, beamColor: 0xe11d48, skinColor: 0xf3c6a0, speed: 29, hairScaleY: 1.4 },
  { id: 'pride', name: 'Jiren-Class Titan', maxHp: 4300, bodyColor: 0xb91c1c, accentColor: 0x18181b, auraColor: 0xf97316, beamColor: 0xef4444, skinColor: 0xcbd5e1, speed: 30, hairScaleY: 0.6, vanishBonus: 0.06 },
  { id: 'destroyer', name: 'Hakai Destroyer', maxHp: 4900, bodyColor: 0x4c1d95, accentColor: 0xf59e0b, auraColor: 0x9333ea, beamColor: 0x7e22ce, skinColor: 0x7c3aed, speed: 31, hairScaleY: 0.9, fur: true, vanishBonus: 0.08 },
  { id: 'beast', name: 'Final Beast Rival', maxHp: 5500, bodyColor: 0x334155, accentColor: 0xe2e8f0, auraColor: 0xe11d48, beamColor: 0xf43f5e, skinColor: 0xf1c29b, speed: 33, hairScaleY: 2.0, longHair: true, regen: 8, vanishBonus: 0.1 },
  { id: 'angel', name: 'Grand Priest UI', maxHp: 6400, bodyColor: 0x0ea5e9, accentColor: 0xf8fafc, auraColor: 0xe0f2fe, beamColor: 0xfef08a, skinColor: 0xc4b5fd, speed: 36, hairScaleY: 1.25, regen: 10, vanishBonus: 0.18 },
];

type DbDifficultyId = 'normal' | 'hard' | 'zhard' | 'god';

const DB_DIFFICULTY: Record<DbDifficultyId, { label: string; hpMult: number; dmgMult: number; rateMult: number; clashDrain: number; vanishChance: number; dmgReduce: number }> = {
  normal: { label: 'Normal', hpMult: 0.9, dmgMult: 1.0, rateMult: 1.0, clashDrain: 0.28, vanishChance: 0.2, dmgReduce: 1.0 },
  hard: { label: 'Hard', hpMult: 1.25, dmgMult: 1.42, rateMult: 0.72, clashDrain: 0.36, vanishChance: 0.34, dmgReduce: 0.9 },
  zhard: { label: 'Z-Hard', hpMult: 1.65, dmgMult: 1.85, rateMult: 0.56, clashDrain: 0.45, vanishChance: 0.46, dmgReduce: 0.8 },
  god: { label: 'GOD', hpMult: 2.2, dmgMult: 2.35, rateMult: 0.44, clashDrain: 0.56, vanishChance: 0.58, dmgReduce: 0.7 },
};

interface FighterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  hairGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  auraShell: THREE.Mesh;
  auraRing: THREE.Mesh;
  torsoMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  auraMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  longHairMesh: THREE.Mesh;
  furMesh: THREE.Mesh;
  groundShadow: THREE.Mesh;
  boltsGroup: THREE.Group;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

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

function createArenaGroundTex(a: DbArenaSpec): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
  grad.addColorStop(0, a.groundA);
  grad.addColorStop(1, a.groundB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  if (a.id === 'top') {
    ctx.strokeStyle = 'rgba(192,132,252,0.18)';
    ctx.lineWidth = 3;
    for (let x = 0; x < 512; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke(); }
    for (let y = 0; y < 512; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArenaSkyTex(a: DbArenaSpec): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, a.skyTop);
  g.addColorStop(0.45, a.skyMid);
  g.addColorStop(1, a.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  if (a.id === 'top') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 120; i++) {
      ctx.fillRect(Math.random() * 512, Math.random() * 340, 1.5, 1.5);
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.ellipse(Math.random() * 512, 150 + Math.random() * 140, 40 + Math.random() * 65, 10 + Math.random() * 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFighterRig(
  giColor: number,
  beltColor: number,
  skinColor: number,
  hairColor: number,
  auraColor: number
): FighterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 1.6;
  root.add(bodyGroup);

  const torsoMat = new THREE.MeshStandardMaterial({ color: giColor, roughness: 0.65, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: beltColor, roughness: 0.45, metalness: 0.22 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.55, metalness: 0.05 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5, metalness: 0.15 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.35, metalness: 0.18 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.02, 0.56), torsoMat);
  chest.position.y = 0.2;
  chest.castShadow = true;
  bodyGroup.add(chest);

  const furMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.01, 0.94, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.82 })
  );
  furMesh.position.y = 0.22;
  furMesh.visible = false;
  bodyGroup.add(furMesh);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.24, 0.62), accentMat);
  belt.position.y = -0.34;
  bodyGroup.add(belt);
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.16), accentMat);
  sash.position.set(0.16, -0.58, 0.34);
  sash.rotation.z = -0.25;
  bodyGroup.add(sash);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 16), accentMat);
  collar.position.y = 0.72;
  collar.rotation.x = Math.PI / 2;
  bodyGroup.add(collar);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.08;
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.05), eyeMat);
  leftEye.position.set(-0.13, 0.03, 0.35);
  headGroup.add(leftEye);
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.05), eyeMat);
  rightEye.position.set(0.13, 0.03, 0.35);
  headGroup.add(rightEye);

  const hairGroup = new THREE.Group();
  hairGroup.position.y = 0.18;
  headGroup.add(hairGroup);
  const spikeGeo = new THREE.ConeGeometry(0.17, 0.58, 5);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const sp = new THREE.Mesh(spikeGeo, hairMat);
    sp.position.set(Math.sin(ang) * 0.22, 0.18 + (i % 2) * 0.12, Math.cos(ang) * 0.18 - 0.06);
    sp.rotation.z = -Math.sin(ang) * 0.65;
    sp.rotation.x = Math.cos(ang) * 0.45 - 0.25;
    hairGroup.add(sp);
  }
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 6), hairMat);
  crown.position.set(0, 0.35, -0.05);
  crown.rotation.x = -0.25;
  hairGroup.add(crown);

  const longHairMesh = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.85, 6), hairMat);
  longHairMesh.position.set(0, -0.58, -0.45);
  longHairMesh.rotation.x = -0.45;
  longHairMesh.visible = false;
  hairGroup.add(longHairMesh);

  const makeArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.66, 0.54, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.72, 8), skinMat);
    upper.position.y = -0.32;
    g.add(upper);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), accentMat);
    band.position.y = -0.58;
    g.add(band);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skinMat);
    fist.position.y = -0.76;
    g.add(fist);
    bodyGroup.add(g);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.27, -0.42, 0);
    const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.78, 8), torsoMat);
    pants.position.y = -0.36;
    g.add(pants);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.44), bootMat);
    boot.position.set(0, -0.86, 0.08);
    g.add(boot);
    bodyGroup.add(g);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const auraMat = new THREE.MeshBasicMaterial({
    color: auraColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const auraShell = new THREE.Mesh(new THREE.ConeGeometry(1.38, 3.7, 12, 1, true), auraMat);
  auraShell.position.y = 0.25;
  bodyGroup.add(auraShell);

  const ringMat = new THREE.MeshBasicMaterial({
    color: auraColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.65, 28), ringMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = -1.2;
  bodyGroup.add(auraRing);

  // Crackling orbiting aura lightning arcs for SSJ2/3/4/UI
  const boltsGroup = new THREE.Group();
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.06), boltMat);
    b.position.set(Math.cos(a) * 1.45, (i % 3) * 0.55 - 0.3, Math.sin(a) * 1.45);
    b.rotation.z = (Math.random() - 0.5) * 0.9;
    b.rotation.x = (Math.random() - 0.5) * 0.6;
    boltsGroup.add(b);
  }
  boltsGroup.visible = false;
  bodyGroup.add(boltsGroup);

  const groundShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 20),
    new THREE.MeshBasicMaterial({ color: 0x0f0f0f, transparent: true, opacity: 0.34, depthWrite: false })
  );
  groundShadow.rotation.x = -Math.PI / 2;
  groundShadow.position.y = 0.06;

  return {
    root,
    bodyGroup,
    headGroup,
    hairGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    auraShell,
    auraRing,
    torsoMat,
    hairMat,
    eyeMat,
    auraMat,
    ringMat,
    longHairMesh,
    furMesh,
    groundShadow,
    boltsGroup,
  };
}

interface KiProjectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  damage: number;
  life: number;
}

interface DragonBallKiViewProps {
  onExit: () => void;
}

export function DragonBallKiView({ onExit }: DragonBallKiViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeForm, setActiveForm] = useState<DbFormId>('base');
  const [bossId, setBossId] = useState<DbBossId>('emperor');
  const [arenaId, setArenaId] = useState<DbArenaId>('wasteland');
  const [difficulty, setDifficulty] = useState<DbDifficultyId>('hard');
  const [hud, setHud] = useState({
    hp: 360,
    maxHp: 360,
    ki: 100,
    maxKi: 100,
    bossHp: 1875,
    bossMaxHp: 1875,
    bossEnraged: false,
    bossPhase: 1 as 1 | 2 | 3,
    powerLevel: '3,000,000',
    charging: false,
    clashActive: false,
    clashRatio: 0.5,
    clashTimer: 0,
    wins: 0,
    outcome: null as 'win' | 'lose' | null,
    showOutcomeCard: false,
    koActive: false,
    koFlash: 0,
    koText: '',
    banner: '',
    altitude: 8,
    spiritReady: true,
    spiritCd: 0,
    blinkCharges: 3,
  });
  const [dockOpen, setDockOpen] = useState(true);

  const formRef = useRef<DbFormId>('base');
  const bossIdRef = useRef<DbBossId>('emperor');
  const diffRef = useRef<DbDifficultyId>('hard');
  diffRef.current = difficulty;
  const actionRef = useRef({
    wantTransform: null as DbFormId | null,
    wantKiBlast: false,
    wantMelee: false,
    wantBeam: false,
    wantSpirit: false,
    wantTeleport: false,
    wantRestart: false,
    mashClash: 0,
    chargingBtn: false,
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const isSoftwareGl = detectSoftwareGl();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    mount.appendChild(renderer.domElement);

    const initArena = DB_ARENAS[0];
    const scene = new THREE.Scene();
    scene.background = createArenaSkyTex(initArena);
    scene.fog = new THREE.FogExp2(initArena.fog, 0.0042);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      (mount.clientWidth || window.innerWidth) / (mount.clientHeight || window.innerHeight),
      0.5,
      600
    );

    const hemi = new THREE.HemisphereLight(initArena.hemiSky, initArena.hemiGnd, 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(initArena.sunColor, 2.2);
    sun.position.set(48, 85, 36);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -80;
    sun.shadow.camera.right = 80;
    sun.shadow.camera.top = 80;
    sun.shadow.camera.bottom = -80;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(-45, 30, -55);
    scene.add(rim);

    const groundMat = new THREE.MeshStandardMaterial({ map: createArenaGroundTex(initArena), roughness: 0.92, metalness: 0.02 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(280, 48), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const arenaRingMat = new THREE.MeshBasicMaterial({
      color: initArena.ringColor,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const arenaRing = new THREE.Mesh(new THREE.RingGeometry(42, 43.6, 64), arenaRingMat);
    arenaRing.rotation.x = -Math.PI / 2;
    arenaRing.position.y = 0.05;
    scene.add(arenaRing);

    // Tournament of Power giant central pillar (toggled for TOP arena)
    const topPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 4.2, 24, 12),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.55, emissive: 0x4c1d95, emissiveIntensity: 0.35 })
    );
    topPillar.position.set(0, 12, 0);
    topPillar.visible = false;
    scene.add(topPillar);

    const mesaMat = new THREE.MeshStandardMaterial({ color: initArena.mesaColor, roughness: 0.88, metalness: 0.04 });
    const mesaGeo = new THREE.CylinderGeometry(3.2, 6.2, 18, 7);
    const mesaCount = 34;
    const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < mesaCount; i++) {
      const ang = (i / mesaCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const dist = 56 + (i % 4) * 28 + Math.random() * 14;
      const scY = 0.7 + Math.random() * 2.1;
      const scXZ = 0.8 + Math.random() * 1.4;
      dummy.position.set(Math.cos(ang) * dist, (18 * scY) / 2 - 0.5, Math.sin(ang) * dist);
      dummy.scale.set(scXZ, scY, scXZ);
      dummy.rotation.y = Math.random() * Math.PI;
      dummy.updateMatrix();
      mesas.setMatrixAt(i, dummy.matrix);
    }
    mesas.computeBoundingSphere();
    scene.add(mesas);

    // Rising charge boulders
    const chargeRocks: Array<{ mesh: THREE.Mesh; ang: number; rad: number; speed: number; y: number }> = [];
    const rockGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(rockGeo, rockMat);
      m.visible = false;
      scene.add(m);
      chargeRocks.push({ mesh: m, ang: (i / 10) * Math.PI * 2, rad: 2.2 + Math.random() * 2.5, speed: 3 + Math.random() * 3.5, y: 0 });
    }

    // Spirit Bomb giant energy sphere
    const spiritBomb = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 22, 18),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending })
    );
    const spiritCore = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    spiritBomb.add(spiritCore);
    spiritBomb.visible = false;
    scene.add(spiritBomb);

    // Boss Death Ball / Hakai Nova projectile
    const novaMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    const bossNova = new THREE.Mesh(new THREE.SphereGeometry(3.6, 18, 16), novaMat);
    const bossNovaCore = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0x111827, transparent: true, opacity: 0.92 })
    );
    bossNova.add(bossNovaCore);
    bossNova.visible = false;
    scene.add(bossNova);

    const player = buildFighterRig(0xea580c, 0x1d4ed8, 0xf3c6a0, 0x161922, 0xfde047);
    player.root.position.set(0, 7, 18);
    scene.add(player.root, player.groundShadow);

    const bossInit = DB_BOSSES[0];
    const boss = buildFighterRig(bossInit.bodyColor, bossInit.accentColor, bossInit.skinColor, bossInit.accentColor, bossInit.auraColor);
    boss.root.position.set(0, 8, -18);
    scene.add(boss.root, boss.groundShadow);

    const pBeamMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    const bBeamMat = new THREE.MeshBasicMaterial({ color: bossInit.beamColor, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    const pBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1, 16, 1, true), pBeamMat);
    const bBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1, 16, 1, true), bBeamMat);
    const clashOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    const clashHalo = new THREE.Mesh(
      new THREE.SphereGeometry(4.1, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    pBeam.visible = false;
    bBeam.visible = false;
    clashOrb.visible = false;
    clashHalo.visible = false;
    scene.add(pBeam, bBeam, clashOrb, clashHalo);

    const auraLight = new THREE.PointLight(0xfde047, 0, 28);
    scene.add(auraLight);

    const rings: Array<{ mesh: THREE.Mesh; life: number; maxLife: number }> = [];
    const spawnShockwave = (pos: THREE.Vector3, color: number, maxScale = 9) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 1.0, 28),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      m.position.copy(pos);
      m.lookAt(camera.position);
      m.userData.maxScale = maxScale;
      scene.add(m);
      rings.push({ mesh: m, life: 0.42, maxLife: 0.42 });
    };

    const projectiles: KiProjectile[] = [];
    const projGeo = new THREE.SphereGeometry(0.55, 10, 8);
    const spawnProjectile = (from: THREE.Vector3, target: THREE.Vector3, color: number, fromPlayer: boolean, damage: number, speed = 48) => {
      const mesh = new THREE.Mesh(projGeo, new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending }));
      mesh.position.copy(from);
      const vel = target.clone().sub(from).normalize().multiplyScalar(speed);
      scene.add(mesh);
      projectiles.push({ mesh, vel, fromPlayer, damage, life: 2.6 });
    };

    let hp = 360;
    const maxHp = 360;
    let ki = 100;
    const maxKi = 100;
    let bossHp = Math.round(bossInit.maxHp * DB_DIFFICULTY[diffRef.current].hpMult);
    let bossMaxHp = bossHp;
    let bossEnraged = false;
    let bossPhase: 1 | 2 | 3 = 1;
    let bossTimer = 0.72;
    let bossSpecialCd = 3.2;
    let bossRushWindup = 0;
    let bossDoubleVanish = false;
    let bossNovaActive = false;
    let bossNovaTimer = 0;
    const bossNovaVel = new THREE.Vector3();
    let bossHitStreak = 0;
    let playerShotCd = 0;
    let meleeCd = 0;
    let teleportCd = 0;
    let blinkCharges = 3;
    const maxBlinkCharges = 3;
    let beamCd = 0;
    let spiritCd = 0;
    let spiritPhase: 'none' | 'charge' | 'drop' = 'none';
    let spiritTimer = 0;
    let clashActive = false;
    let clashRatio = 0.5;
    let clashTimer = 0;
    let singleBeamTimer = 0;
    let shake = 0;
    let wins = 0;
    let outcome: 'win' | 'lose' | null = null;
    let showOutcomeCard = false;
    // Cinematic slow-motion & impact zoom state for the final hit
    let koActive = false;
    let koElapsed = 0;
    let koHitstop = 0;
    let koFlash = 0;
    let koWinner: 'win' | 'lose' = 'win';
    let koText = '';
    const koFocusPos = new THREE.Vector3();
    const koKnockDir = new THREE.Vector3(0, 0, -1);
    let banner = '';
    let bannerTimer = 0;
    let yawOffset = 0;
    let dragging = false;
    let lastX = 0;
    let hudTimer = 0;
    let t = 0;
    const keys = new Set<string>();

    const showBanner = (text: string, sec = 2.0) => { banner = text; bannerTimer = sec; };

    const triggerFinalHit = (winner: 'win' | 'lose', label?: string) => {
      if (koActive || outcome) return;
      outcome = winner;
      koWinner = winner;
      koActive = true;
      koElapsed = 0;
      koHitstop = 0.18;
      koFlash = 1.0;
      showOutcomeCard = false;
      clashActive = false;
      pBeam.visible = false;
      bBeam.visible = false;
      clashOrb.visible = false;
      clashHalo.visible = false;
      spiritPhase = 'none';
      spiritBomb.visible = false;
      bossNovaActive = false;
      bossNova.visible = false;

      const loserRig = winner === 'win' ? boss : player;
      const victorRig = winner === 'win' ? player : boss;
      koFocusPos.copy(loserRig.root.position).add(_v1.set(0, 1.8, 0));
      koKnockDir.copy(loserRig.root.position).sub(victorRig.root.position).normalize();
      if (koKnockDir.lengthSq() < 0.01) koKnockDir.set(0, 0, -1);

      shake = 2.6;
      const fxColor = winner === 'win' ? 0xfde047 : 0xef4444;
      spawnShockwave(koFocusPos, fxColor, 34);
      spawnShockwave(koFocusPos, 0xffffff, 24);
      spawnShockwave(koFocusPos, winner === 'win' ? 0x38bdf8 : 0x991b1b, 42);

      if (winner === 'win') {
        wins += 1;
        koText = label || 'K.O.!';
        arcadeSfx.thunder();
        arcadeSfx.levelUp();
        const curBossSpec = DB_BOSSES.find((b) => b.id === bossIdRef.current) || DB_BOSSES[0];
        showBanner(`FINAL BLOW — ${curBossSpec.name.toUpperCase()} DEFEATED!`, 4.0);
      } else {
        koText = 'DEFEATED';
        arcadeSfx.fail();
        showBanner('DEFEATED — TRAIN HARDER & RETRY!', 4.0);
      }
    };

    const applyArena = (id: DbArenaId) => {
      const spec = DB_ARENAS.find((a) => a.id === id) || DB_ARENAS[0];
      if (scene.background instanceof THREE.Texture) scene.background.dispose();
      scene.background = createArenaSkyTex(spec);
      scene.fog = new THREE.FogExp2(spec.fog, 0.0042);
      if (groundMat.map) groundMat.map.dispose();
      groundMat.map = createArenaGroundTex(spec);
      groundMat.needsUpdate = true;
      mesaMat.color.setHex(spec.mesaColor);
      arenaRingMat.color.setHex(spec.ringColor);
      hemi.color.setHex(spec.hemiSky);
      hemi.groundColor.setHex(spec.hemiGnd);
      sun.color.setHex(spec.sunColor);
      topPillar.visible = spec.id === 'top';
      showBanner(`ARENA: ${spec.name.toUpperCase()}`, 1.6);
    };

    const applyForm = (id: DbFormId) => {
      const spec = DB_FORMS.find((f) => f.id === id) || DB_FORMS[0];
      formRef.current = spec.id;
      setActiveForm(spec.id);
      player.hairMat.color.setHex(spec.hairColor);
      player.eyeMat.color.setHex(spec.eyeColor);
      player.auraMat.color.setHex(spec.auraColor);
      player.ringMat.color.setHex(spec.auraColor);
      player.hairGroup.scale.set(1, spec.hairScaleY, 1);
      player.longHairMesh.visible = spec.id === 'ssj3';
      player.furMesh.visible = spec.id === 'ssj4';
      player.boltsGroup.visible = spec.hasLightning;
      auraLight.color.setHex(spec.auraColor);
      spawnShockwave(player.root.position.clone().add(_v1.set(0, 1.6, 0)), spec.auraColor, 15);
      arcadeSfx.transform();
      shake = 0.9;
      showBanner(`${spec.name.toUpperCase()}!`);
    };

    const resetMatch = (nextBossId?: DbBossId) => {
      const targetId = nextBossId ?? bossIdRef.current;
      bossIdRef.current = targetId;
      const spec = DB_BOSSES.find((b) => b.id === targetId) || DB_BOSSES[0];
      const diff = DB_DIFFICULTY[diffRef.current];
      hp = maxHp;
      ki = maxKi;
      bossHp = Math.round(spec.maxHp * diff.hpMult);
      bossMaxHp = bossHp;
      bossEnraged = false;
      bossPhase = 1;
      bossTimer = Math.max(0.45, 0.75 * diff.rateMult);
      bossSpecialCd = Math.max(1.8, 3.2 * diff.rateMult);
      bossRushWindup = 0;
      bossDoubleVanish = false;
      bossNovaActive = false;
      bossNova.visible = false;
      bossNovaTimer = 0;
      bossHitStreak = 0;
      boss.torsoMat.color.setHex(spec.bodyColor);
      boss.hairMat.color.setHex(spec.accentColor);
      boss.auraMat.color.setHex(spec.auraColor);
      boss.ringMat.color.setHex(spec.auraColor);
      boss.hairGroup.scale.set(1, spec.hairScaleY ?? 1.0, 1);
      boss.longHairMesh.visible = Boolean(spec.longHair);
      boss.furMesh.visible = Boolean(spec.fur);
      boss.boltsGroup.visible = false;
      boss.bodyGroup.rotation.set(0, 0, 0);
      player.bodyGroup.rotation.set(0, 0, 0);
      bBeamMat.color.setHex(spec.beamColor);
      novaMat.color.setHex(spec.beamColor);
      player.root.position.set(0, 7, 18);
      boss.root.position.set(0, 8, -18);
      clashActive = false;
      clashTimer = 0;
      singleBeamTimer = 0;
      spiritPhase = 'none';
      spiritBomb.visible = false;
      pBeam.visible = false;
      bBeam.visible = false;
      clashOrb.visible = false;
      clashHalo.visible = false;
      outcome = null;
      showOutcomeCard = false;
      koActive = false;
      koElapsed = 0;
      koHitstop = 0;
      koFlash = 0;
      koText = '';
      camera.fov = 62;
      camera.updateProjectionMatrix();
      for (const p of projectiles) scene.remove(p.mesh);
      projectiles.length = 0;
      showBanner(`FIGHT ${spec.name.toUpperCase()} (${diff.label.toUpperCase()})!`);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (k === '1') actionRef.current.wantTransform = 'base';
      if (k === '2') actionRef.current.wantTransform = 'ssj';
      if (k === '3') actionRef.current.wantTransform = 'ssj2';
      if (k === '4') actionRef.current.wantTransform = 'ssj3';
      if (k === '5') actionRef.current.wantTransform = 'ssj4';
      if (k === '6') actionRef.current.wantTransform = 'ui';
      if (k === 'f') actionRef.current.wantKiBlast = true;
      if (k === 'g') actionRef.current.wantMelee = true;
      if (k === 'q') actionRef.current.wantTeleport = true;
      if (k === 'r' || k === 'k') actionRef.current.wantBeam = true;
      if (k === 'v') actionRef.current.wantSpirit = true;
      if (k === ' ' && clashActive) actionRef.current.mashClash += 1;
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onPointerDown = (e: PointerEvent) => {
      if (clashActive) { actionRef.current.mashClash += 1; return; }
      dragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      yawOffset -= (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
    };
    const onPointerUp = () => { dragging = false; };
    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    const handleBossSwitch = (e: Event) => resetMatch((e as CustomEvent<DbBossId>).detail);
    const handleArenaSwitch = (e: Event) => applyArena((e as CustomEvent<DbArenaId>).detail);
    const handleDiffSwitch = (e: Event) => {
      diffRef.current = (e as CustomEvent<DbDifficultyId>).detail;
      resetMatch();
    };
    window.addEventListener('db-switch-boss', handleBossSwitch);
    window.addEventListener('db-switch-arena', handleArenaSwitch);
    window.addEventListener('db-switch-diff', handleDiffSwitch);

    const placeBeamBetween = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, thickness: number) => {
      const diff = _v2.copy(to).sub(from);
      const len = Math.max(0.2, diff.length());
      mesh.position.copy(from).addScaledVector(diff, 0.5);
      mesh.scale.set(thickness, len, thickness);
      mesh.quaternion.setFromUnitVectors(_up, diff.normalize());
    };

    let lastTime = performance.now();
    let frameId = 0;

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
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Update K.O. hitstop / slow-motion time scaling
      let timeScale = 1.0;
      if (koActive) {
        koElapsed += rawDt;
        koFlash = Math.max(0, koFlash - rawDt * 2.4);
        if (koHitstop > 0) {
          koHitstop -= rawDt;
          timeScale = 0.02;
        } else if (koElapsed < 2.2) {
          timeScale = 0.14;
        } else {
          timeScale = THREE.MathUtils.lerp(0.14, 0.45, Math.min(1, (koElapsed - 2.2) / 1.4));
        }
        if (koElapsed >= 2.25 && !showOutcomeCard) {
          showOutcomeCard = true;
        }
      }
      const dt = rawDt * timeScale;
      t += dt;

      if (actionRef.current.wantRestart) { actionRef.current.wantRestart = false; resetMatch(); }
      if (actionRef.current.wantTransform) {
        const next = actionRef.current.wantTransform;
        actionRef.current.wantTransform = null;
        if (next !== formRef.current) applyForm(next);
      }

      const form = DB_FORMS.find((f) => f.id === formRef.current) || DB_FORMS[0];
      const bossSpec = DB_BOSSES.find((b) => b.id === bossIdRef.current) || DB_BOSSES[0];
      const diff = DB_DIFFICULTY[diffRef.current];

      playerShotCd = Math.max(0, playerShotCd - dt);
      meleeCd = Math.max(0, meleeCd - dt);
      if (blinkCharges < maxBlinkCharges) {
        teleportCd = Math.max(0, teleportCd - dt);
        if (teleportCd <= 0) {
          blinkCharges = Math.min(maxBlinkCharges, blinkCharges + 1);
          teleportCd = blinkCharges < maxBlinkCharges ? 1.4 : 0;
        }
      } else {
        teleportCd = 0;
      }
      beamCd = Math.max(0, beamCd - dt);
      spiritCd = Math.max(0, spiritCd - dt);
      bannerTimer = Math.max(0, bannerTimer - rawDt);
      if (bannerTimer <= 0) banner = '';
      shake = Math.max(0, shake - rawDt * 3.1);

      const charging = !clashActive && !outcome && (keys.has('e') || actionRef.current.chargingBtn);
      if (charging) {
        ki = Math.min(maxKi, ki + dt * 36);
        shake = Math.max(shake, 0.25);
        if (Math.random() < 0.25) {
          spawnShockwave(player.root.position.clone().add(_v1.set(0, 0.4, 0)), form.auraColor, 5.5);
        }
      } else if (!outcome) {
        ki = Math.max(0, Math.min(maxKi, ki + dt * (5.4 - form.kiDrain * 1.18)));
        if (ki <= 0 && form.id !== 'base') { applyForm('base'); showBanner('KI DEPLETED!'); }
      }

      // Rising floating pebbles while charging Ki
      for (const rk of chargeRocks) {
        rk.mesh.visible = charging;
        if (charging) {
          rk.ang += dt * 1.4;
          rk.y = (rk.y + dt * rk.speed) % 6.5;
          rk.mesh.position.set(
            player.root.position.x + Math.cos(rk.ang) * rk.rad,
            Math.max(0.4, player.root.position.y - 2 + rk.y),
            player.root.position.z + Math.sin(rk.ang) * rk.rad
          );
          rk.mesh.rotation.x += dt * 2;
          rk.mesh.rotation.y += dt * 3;
        }
      }

      const toBoss = _v1.copy(boss.root.position).sub(player.root.position);
      const flatToBoss = _v3.set(toBoss.x, 0, toBoss.z).normalize();
      if (flatToBoss.lengthSq() < 0.001) flatToBoss.set(0, 0, -1);
      const rightDir = _v2.set(-flatToBoss.z, 0, flatToBoss.x).normalize();

      if (!clashActive && !outcome) {
        let moveX = 0, moveY = 0, moveZ = 0;
        if (keys.has('w')) { moveX += flatToBoss.x; moveZ += flatToBoss.z; }
        if (keys.has('s')) { moveX -= flatToBoss.x; moveZ -= flatToBoss.z; }
        if (keys.has('d')) { moveX += rightDir.x; moveZ += rightDir.z; }
        if (keys.has('a')) { moveX -= rightDir.x; moveZ -= rightDir.z; }
        if (keys.has(' ')) moveY += 1;
        if (keys.has('shift') || keys.has('c')) moveY -= 1;
        if (keys.has('arrowleft')) yawOffset += dt * 1.9;
        if (keys.has('arrowright')) yawOffset -= dt * 1.9;

        const flightSpeed = (charging ? 6 : 27) * form.speed;
        player.root.position.x = THREE.MathUtils.clamp(player.root.position.x + moveX * flightSpeed * dt, -68, 68);
        player.root.position.z = THREE.MathUtils.clamp(player.root.position.z + moveZ * flightSpeed * dt, -68, 68);
        player.root.position.y = THREE.MathUtils.clamp(player.root.position.y + moveY * 22 * dt, 1.5, 42);
      }

      const bossDmgScale = diff.dmgReduce * (bossPhase === 3 ? 0.78 : bossPhase === 2 ? 0.88 : 1.0);
      const effVanishChance = Math.min(0.76, diff.vanishChance + (bossSpec.vanishBonus ?? 0) + (bossPhase === 3 ? 0.1 : 0));

      // Close-range Melee Vanish Rush (balanced ki cost + boss vanish counter-play!)
      if (actionRef.current.wantMelee && !clashActive && !outcome && meleeCd <= 0 && ki >= 16) {
        actionRef.current.wantMelee = false;
        ki -= 16;
        meleeCd = 1.65;
        const behind = boss.root.position.clone().addScaledVector(flatToBoss, -3.8);
        player.root.position.set(THREE.MathUtils.clamp(behind.x, -64, 64), THREE.MathUtils.clamp(boss.root.position.y, 2, 40), THREE.MathUtils.clamp(behind.z, -64, 64));
        if (bossHitStreak >= 1 && Math.random() < effVanishChance) {
          bossHitStreak = 0;
          const escapeOff = player.root.position.clone().addScaledVector(flatToBoss, -15);
          boss.root.position.set(THREE.MathUtils.clamp(escapeOff.x, -62, 62), THREE.MathUtils.clamp(player.root.position.y + 3, 4, 38), THREE.MathUtils.clamp(escapeOff.z, -62, 62));
          spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), bossSpec.auraColor, 9);
          arcadeSfx.teleport();
          // Punishing counter-shot on vanish!
          spawnProjectile(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), player.root.position.clone().add(_v2.set(0, 1.5, 0)), bossSpec.beamColor, false, Math.round(22 * diff.dmgMult), 58);
          showBanner('BOSS VANISHED & COUNTERED!', 0.95);
        } else {
          bossHitStreak += 1;
          const dmg = Math.round(44 * form.mult * bossDmgScale);
          bossHp = Math.max(0, bossHp - dmg);
          spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), form.auraColor, 10);
          arcadeSfx.hit(true);
          shake = 0.7;
          showBanner(`METEOR RUSH! -${dmg}`, 1.1);
          if (bossHp <= 0) triggerFinalHit('win', 'METEOR FINISH!');
        }
      } else {
        actionRef.current.wantMelee = false;
      }

      // Instant Transmission (3 rechargeable Blink charges for combo/barrage escapes!)
      if (actionRef.current.wantTeleport && !clashActive && !outcome && blinkCharges > 0 && ki >= 10) {
        actionRef.current.wantTeleport = false;
        ki -= 10;
        blinkCharges = Math.max(0, blinkCharges - 1);
        if (teleportCd <= 0) teleportCd = 1.4;
        spawnShockwave(player.root.position.clone().add(_v1.set(0, 1.5, 0)), form.auraColor, 7);
        const behindOffset = boss.root.position.clone().sub(flatToBoss.clone().multiplyScalar(-5.8));
        player.root.position.set(
          THREE.MathUtils.clamp(behindOffset.x, -65, 65),
          THREE.MathUtils.clamp(boss.root.position.y + 0.4, 2, 40),
          THREE.MathUtils.clamp(behindOffset.z, -65, 65)
        );
        spawnShockwave(player.root.position.clone().add(_v1.set(0, 1.5, 0)), 0xffffff, 8);
        arcadeSfx.teleport();
        const dmg = Math.round(28 * form.mult * bossDmgScale);
        bossHp = Math.max(0, bossHp - dmg);
        shake = 0.55;
        showBanner(`INSTANT TRANSMISSION! (${blinkCharges}/${maxBlinkCharges})`, 1.1);
        if (bossHp <= 0) triggerFinalHit('win', 'BLINK FINISH!');
      } else {
        actionRef.current.wantTeleport = false;
      }

      // Ki Blast
      if (actionRef.current.wantKiBlast && !clashActive && !outcome && playerShotCd <= 0 && ki >= 6) {
        actionRef.current.wantKiBlast = false;
        ki -= 6;
        playerShotCd = 0.15;
        const start = player.root.position.clone().add(_v1.set(0, 2.0, 0));
        const aim = boss.root.position.clone().add(_v2.set(0, 1.6, 0));
        spawnProjectile(start, aim, form.auraColor, true, 16 * form.mult * bossDmgScale, 60);
        arcadeSfx.kiBlast();
        player.rightArm.rotation.x = -1.4;
      } else {
        actionRef.current.wantKiBlast = false;
      }

      // Spirit Bomb Ultimate!
      if (actionRef.current.wantSpirit && !clashActive && !outcome && spiritPhase === 'none' && spiritCd <= 0 && ki >= 50) {
        actionRef.current.wantSpirit = false;
        ki -= 50;
        spiritCd = 14;
        spiritPhase = 'charge';
        spiritTimer = 1.45;
        spiritBomb.visible = true;
        arcadeSfx.transform();
        showBanner('LEND ME YOUR ENERGY — SPIRIT BOMB!', 1.8);
      } else {
        actionRef.current.wantSpirit = false;
      }

      if (spiritPhase === 'charge') {
        spiritTimer -= dt;
        const prog = 1 - spiritTimer / 1.45;
        spiritBomb.position.set(player.root.position.x, player.root.position.y + 11, player.root.position.z);
        spiritBomb.scale.setScalar(0.25 + prog * 1.15);
        if (spiritTimer <= 0) {
          spiritPhase = 'drop';
          arcadeSfx.beamFire();
        }
      } else if (spiritPhase === 'drop') {
        spiritBomb.position.lerp(boss.root.position, Math.min(1, dt * 4.5));
        if (spiritBomb.position.distanceTo(boss.root.position) < 4.5) {
          spiritPhase = 'none';
          spiritBomb.visible = false;
          const blocked = Math.random() < effVanishChance * 0.45;
          const dmg = Math.round((blocked ? 95 : 180) * form.mult * bossDmgScale);
          bossHp = Math.max(0, bossHp - dmg);
          spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.5, 0)), blocked ? bossSpec.auraColor : 0x38bdf8, 28);
          spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.5, 0)), 0xffffff, 20);
          arcadeSfx.thunder();
          shake = 1.8;
          showBanner(blocked ? `BOSS RESISTED SPIRIT BOMB! -${dmg}` : `SPIRIT BOMB IMPACT! -${dmg}`, 2.0);
          if (bossHp <= 0) triggerFinalHit('win', 'SPIRIT FINISH!');
        }
      }

      // Kamehameha / Beam Clash
      if (actionRef.current.wantBeam && !clashActive && !outcome && beamCd <= 0 && ki >= 26) {
        actionRef.current.wantBeam = false;
        ki -= 26;
        beamCd = 4.2;
        arcadeSfx.beamFire();
        shake = 1.1;
        if (bossHp > bossMaxHp * 0.12) {
          clashActive = true;
          clashRatio = 0.48;
          clashTimer = 5.5;
          showBanner('BEAM CLASH! MASH SPACE / CLICK!', 2.6);
        } else {
          singleBeamTimer = 1.1;
          bossHp = Math.max(0, bossHp - 125 * form.mult);
          showBanner('KAMEHAMEHA!', 1.6);
        }
      } else {
        actionRef.current.wantBeam = false;
      }

      if (clashActive) {
        const mashes = actionRef.current.mashClash;
        actionRef.current.mashClash = 0;
        const bossPush = diff.clashDrain * (bossPhase === 3 ? 1.45 : bossEnraged ? 1.28 : 1.0);
        clashRatio = THREE.MathUtils.clamp(clashRatio + mashes * 0.058 + (form.mult - 1.0) * 0.018 * dt - bossPush * dt, 0.05, 0.95);
        clashTimer -= dt;
        shake = Math.max(shake, 0.65);

        const pStart = player.root.position.clone().add(_v1.set(0, 2.0, 0));
        const bStart = boss.root.position.clone().add(_v2.set(0, 2.0, 0));
        const meet = pStart.clone().lerp(bStart, clashRatio);
        pBeam.visible = true;
        bBeam.visible = true;
        clashOrb.visible = true;
        clashHalo.visible = true;
        pBeamMat.color.setHex(form.auraColor);
        placeBeamBetween(pBeam, pStart, meet, 1.05 + Math.sin(t * 28) * 0.18);
        placeBeamBetween(bBeam, bStart, meet, 1.05 + Math.cos(t * 28) * 0.18);
        clashOrb.position.copy(meet);
        clashHalo.position.copy(meet);
        const os = 1 + Math.sin(t * 32) * 0.22;
        clashOrb.scale.setScalar(os);
        clashHalo.scale.setScalar(os * 1.2);

        if (clashTimer <= 0 || clashRatio >= 0.92 || clashRatio <= 0.08) {
          clashActive = false;
          pBeam.visible = false;
          bBeam.visible = false;
          clashOrb.visible = false;
          clashHalo.visible = false;
          if (clashRatio >= 0.5) {
            const dmg = Math.round((135 + (clashRatio - 0.5) * 240) * form.mult);
            bossHp = Math.max(0, bossHp - dmg);
            spawnShockwave(boss.root.position.clone().add(_v1.set(0, 2, 0)), form.auraColor, 20);
            showBanner(`CLASH WON! -${dmg}`, 2.0);
            arcadeSfx.hit(true);
            shake = 1.6;
            if (bossHp <= 0) triggerFinalHit('win', 'KAMEHAMEHA K.O.!');
          } else {
            const dmg = Math.round(115 * diff.dmgMult);
            hp = Math.max(0, hp - dmg);
            spawnShockwave(player.root.position.clone().add(_v1.set(0, 2, 0)), bossSpec.beamColor, 16);
            showBanner(`OVERPOWERED! -${dmg}`, 2.0);
            arcadeSfx.fail();
            shake = 1.4;
            if (hp <= 0) triggerFinalHit('lose');
          }
        }
      } else if (singleBeamTimer > 0) {
        singleBeamTimer -= dt;
        const pStart = player.root.position.clone().add(_v1.set(0, 2.0, 0));
        const bStart = boss.root.position.clone().add(_v2.set(0, 2.0, 0));
        pBeam.visible = true;
        bBeam.visible = false;
        clashOrb.visible = true;
        clashHalo.visible = false;
        pBeamMat.color.setHex(form.auraColor);
        placeBeamBetween(pBeam, pStart, bStart, 1.3);
        clashOrb.position.copy(bStart);
        if (singleBeamTimer <= 0) { pBeam.visible = false; clashOrb.visible = false; }
      }

      // Trigger Boss Phase 2 Rage Mode (50% HP) & Phase 3 Overdrive (25% HP)
      if (!bossEnraged && !outcome && bossHp > 0 && bossHp <= bossMaxHp * 0.5) {
        bossEnraged = true;
        bossPhase = 2;
        boss.boltsGroup.visible = true;
        spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), bossSpec.auraColor, 22);
        arcadeSfx.transform();
        shake = 1.4;
        showBanner(`${bossSpec.name.toUpperCase()} FULL POWER — ENRAGED!`, 2.4);
      } else if (bossPhase === 2 && !outcome && bossHp > 0 && bossHp <= bossMaxHp * 0.25) {
        bossPhase = 3;
        boss.auraMat.color.setHex(0xffffff);
        boss.boltsGroup.visible = true;
        spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), 0xffffff, 28);
        spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), bossSpec.beamColor, 22);
        arcadeSfx.thunder();
        arcadeSfx.transform();
        shake = 1.9;
        showBanner(`${bossSpec.name.toUpperCase()} — LIMIT BREAKER OVERDRIVE!`, 2.6);
      }

      if (!clashActive && !outcome) {
        // Boss passive regeneration (Majin / Beast / Grand Priest UI)
        if (bossSpec.regen && bossHp > 0 && bossHp < bossMaxHp) {
          const regenAmt = bossSpec.regen * (bossPhase === 3 ? 1.4 : 1.0) * dt;
          bossHp = Math.min(bossMaxHp, bossHp + regenAmt);
        }

        const rageMult = bossPhase === 3 ? 1.62 : bossEnraged ? 1.35 : 1.0;
        const orbitAngle = t * (0.78 * rageMult);
        const distDesired = bossPhase === 3 ? 18 : bossEnraged ? 20 : 23;
        const targetPos = _v1.set(
          player.root.position.x + Math.sin(orbitAngle) * distDesired,
          THREE.MathUtils.clamp(player.root.position.y + Math.sin(t * 1.65) * 8.0, 4, 34),
          player.root.position.z - Math.cos(orbitAngle) * distDesired
        );
        boss.root.position.lerp(targetPos, Math.min(1, dt * ((bossSpec.speed * rageMult) / 9.8)));
        boss.root.position.x = THREE.MathUtils.clamp(boss.root.position.x, -64, 64);
        boss.root.position.z = THREE.MathUtils.clamp(boss.root.position.z, -64, 64);

        // Telegraphed Boss Instant Transmission Ambush (double-vanish in Phase 3!)
        if (bossRushWindup > 0) {
          bossRushWindup -= dt;
          if (bossRushWindup <= 0) {
            const ambush = player.root.position.clone().addScaledVector(flatToBoss, -4.3);
            boss.root.position.set(THREE.MathUtils.clamp(ambush.x, -62, 62), THREE.MathUtils.clamp(player.root.position.y + 0.5, 2, 40), THREE.MathUtils.clamp(ambush.z, -62, 62));
            spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), bossSpec.auraColor, 10);
            arcadeSfx.teleport();
            if (boss.root.position.distanceTo(player.root.position) < 10.2) {
              if (form.id === 'ui' && Math.random() < 0.2) {
                showBanner('UI AUTO-DODGE!', 0.8);
              } else {
                const dmg = Math.round((34 * rageMult) * diff.dmgMult);
                hp = Math.max(0, hp - dmg);
                shake = 1.15;
                arcadeSfx.hit(true);
                showBanner(`BOSS VANISH STRIKE! -${dmg}`, 1.1);
                if (hp <= 0) triggerFinalHit('lose');
              }
            }
            if (bossDoubleVanish && !outcome) {
              bossDoubleVanish = false;
              bossRushWindup = 0.42;
              showBanner('DOUBLE VANISH INCOMING!', 0.5);
            }
          }
        }

        // Boss Death Ball / Hakai Nova projectile
        if (bossNovaActive) {
          bossNovaTimer -= dt;
          const steer = player.root.position.clone().add(_v1.set(0, 1.5, 0)).sub(bossNova.position).normalize();
          bossNovaVel.lerp(steer.multiplyScalar(28 * (bossPhase === 3 ? 1.25 : 1.0)), Math.min(1, dt * 1.9));
          bossNova.position.addScaledVector(bossNovaVel, dt);
          bossNova.rotation.y += dt * 4;
          const pulse = 1 + Math.sin(t * 16) * 0.12;
          bossNova.scale.setScalar(pulse);
          if (bossNova.position.distanceTo(player.root.position.clone().add(_v1.set(0, 1.5, 0))) < 5.2) {
            bossNovaActive = false;
            bossNova.visible = false;
            if (form.id === 'ui' && Math.random() < 0.18) {
              showBanner('UI EVADED NOVA!', 0.9);
            } else {
              const dmg = Math.round(62 * diff.dmgMult * (bossPhase === 3 ? 1.22 : 1.0));
              hp = Math.max(0, hp - dmg);
              spawnShockwave(player.root.position.clone().add(_v1.set(0, 1.5, 0)), bossSpec.beamColor, 20);
              arcadeSfx.thunder();
              shake = 1.6;
              showBanner(`DEATH BALL HIT! -${dmg}`, 1.4);
              if (hp <= 0) triggerFinalHit('lose');
            }
          } else if (bossNovaTimer <= 0) {
            bossNovaActive = false;
            bossNova.visible = false;
            spawnShockwave(bossNova.position, bossSpec.beamColor, 14);
          }
        }

        // Boss Special Attack Cycle (Ambush Vanish OR Death Ball Nova OR Surprise Beam Clash)
        bossSpecialCd -= dt;
        if (bossSpecialCd <= 0 && !outcome) {
          bossSpecialCd = Math.max(1.9, (bossPhase === 3 ? 3.2 : bossEnraged ? 3.9 : 5.0) * diff.rateMult);
          const roll = Math.random();
          if (roll < 0.38) {
            bossRushWindup = 0.46;
            bossDoubleVanish = bossPhase === 3 || diffRef.current === 'god';
            spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), 0xef4444, 9);
            showBanner(bossDoubleVanish ? 'DANGER! DOUBLE VANISH!' : 'DANGER! BOSS TELEPORTING!', 0.65);
          } else if (roll < 0.68 && !bossNovaActive) {
            bossNovaActive = true;
            bossNovaTimer = 3.8;
            bossNova.visible = true;
            bossNova.position.copy(boss.root.position).add(_v1.set(0, 5.2, 0));
            bossNovaVel.copy(player.root.position).sub(bossNova.position).normalize().multiplyScalar(26);
            arcadeSfx.transform();
            showBanner('DODGE! DEATH BALL INCOMING!', 1.2);
          } else {
            clashActive = true;
            clashRatio = bossPhase === 3 ? 0.36 : 0.4;
            clashTimer = 5.2;
            arcadeSfx.beamFire();
            shake = 1.1;
            showBanner('BOSS BEAM! MASH SPACE / CLICK!', 2.0);
          }
        }

        // Multi-shot Ki Barrage volleys (3 → 5 → 7 shots in Phase 3!)
        bossTimer -= dt;
        if (bossTimer <= 0 && !clashActive) {
          bossTimer = Math.max(0.32, (1.18 - bossSpec.speed * 0.019) * diff.rateMult / (bossPhase === 3 ? 1.35 : bossEnraged ? 1.2 : 1.0));
          const from = boss.root.position.clone().add(_v1.set(0, 2.0, 0));
          const baseAim = player.root.position.clone().add(_v2.set(0, 1.5, 0));
          const volley = bossPhase === 3 ? 7 : bossEnraged ? 5 : 3;
          const speed = (bossPhase === 3 ? 60 : bossEnraged ? 54 : 48) * (diffRef.current === 'god' ? 1.2 : diffRef.current === 'zhard' ? 1.14 : 1.0);
          const dmg = Math.round(21 * diff.dmgMult * (bossPhase === 3 ? 1.32 : bossEnraged ? 1.18 : 1.0));
          for (let s = 0; s < volley; s++) {
            const spread = (s - (volley - 1) / 2) * 3.4;
            const aim = baseAim.clone().addScaledVector(rightDir, spread);
            spawnProjectile(from, aim, bossSpec.beamColor, false, dmg, speed);
          }
          arcadeSfx.kiBlast();
        }
      }

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.mesh.position.addScaledVector(p.vel, dt);
        p.life -= dt;
        const targetPos = (p.fromPlayer ? boss.root.position : player.root.position).clone().add(_v1.set(0, 1.6, 0));
        if (p.mesh.position.distanceTo(targetPos) < 2.6) {
          if (p.fromPlayer) {
            bossHp = Math.max(0, bossHp - p.damage);
            spawnShockwave(p.mesh.position, form.auraColor, 5.2);
            arcadeSfx.hit(false);
            if (bossHp <= 0) triggerFinalHit('win', 'KI FINISH!');
          } else {
            if (form.id === 'ui' && Math.random() < 0.2) {
              spawnShockwave(player.root.position.clone().add(_v1.set(0, 1.6, 0)), 0xe2e8f0, 4.5);
              showBanner('UI AUTO-DODGE!', 0.7);
            } else {
              hp = Math.max(0, hp - p.damage);
              spawnShockwave(p.mesh.position, bossSpec.beamColor, 5.0);
              arcadeSfx.hit(false);
              shake = Math.max(shake, 0.38);
              if (hp <= 0) triggerFinalHit('lose');
            }
          }
          scene.remove(p.mesh);
          projectiles.splice(i, 1);
          continue;
        }
        if (p.life <= 0) { scene.remove(p.mesh); projectiles.splice(i, 1); }
      }

      if (!outcome) {
        if (bossHp <= 0) triggerFinalHit('win');
        else if (hp <= 0) triggerFinalHit('lose');
      }

      // Dramatic knockback & slow-mo tumble for defeated fighter
      if (koActive) {
        const loserRig = koWinner === 'win' ? boss : player;
        loserRig.root.position.addScaledVector(koKnockDir, dt * 22);
        loserRig.root.position.y = Math.max(2.0, loserRig.root.position.y - dt * 1.4);
        loserRig.bodyGroup.rotation.x = Math.min(1.2, loserRig.bodyGroup.rotation.x + dt * 2.2);
        loserRig.bodyGroup.rotation.z += dt * 1.8;
        koFocusPos.copy(loserRig.root.position).add(_v1.set(0, 1.6, 0));
      }

      player.root.lookAt(boss.root.position.x, player.root.position.y, boss.root.position.z);
      boss.root.lookAt(player.root.position.x, player.root.position.y, player.root.position.z);
      player.bodyGroup.position.y = 1.6 + Math.sin(t * 4.5) * 0.2;
      boss.bodyGroup.position.y = 1.6 + Math.sin(t * 4.0 + 1.2) * 0.22;
      player.rightArm.rotation.x = THREE.MathUtils.damp(player.rightArm.rotation.x, clashActive ? -1.45 : spiritPhase === 'charge' ? -2.9 : -0.2, 10, Math.max(dt, 0.008));
      player.leftArm.rotation.x = THREE.MathUtils.damp(player.leftArm.rotation.x, clashActive ? -1.45 : spiritPhase === 'charge' ? -2.9 : 0.1, 10, Math.max(dt, 0.008));
      const auraVis = charging ? Math.max(0.6, form.auraIntensity) : form.auraIntensity;
      player.auraMat.opacity = auraVis * (0.28 + Math.sin(t * 18) * 0.12);
      player.ringMat.opacity = auraVis * (charging ? 0.6 : 0.22);
      player.auraShell.rotation.y += dt * 4.8;
      player.boltsGroup.rotation.y += dt * 9;
      player.boltsGroup.visible = form.hasLightning || charging;
      player.auraRing.scale.setScalar(1 + Math.sin(t * 14) * 0.15);
      auraLight.position.copy(player.root.position).add(_v1.set(0, 2.2, 0));
      auraLight.intensity = auraVis * (charging ? 3.8 : 1.8);
      boss.auraMat.opacity = (bossEnraged ? 0.45 : 0.22) + Math.sin(t * (bossEnraged ? 20 : 12)) * 0.1;
      boss.auraShell.rotation.y -= dt * (bossEnraged ? 7.5 : 3.2);
      boss.boltsGroup.rotation.y -= dt * 11;
      boss.boltsGroup.visible = bossEnraged;
      player.groundShadow.position.set(player.root.position.x, 0.08, player.root.position.z);
      boss.groundShadow.position.set(boss.root.position.x, 0.08, boss.root.position.z);

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        const p = 1 - r.life / r.maxLife;
        r.mesh.scale.setScalar(1 + p * (r.mesh.userData.maxScale || 8));
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.85);
        r.mesh.lookAt(camera.position);
        if (r.life <= 0) { scene.remove(r.mesh); rings.splice(i, 1); }
      }

      // Camera: Cinematic K.O. Impact Zoom OR Beam Clash OR Dynamic Flight Follow
      const targetFov = koActive ? 34 : clashActive ? 54 : charging ? 58 : 62;
      if (Math.abs(camera.fov - targetFov) > 0.08) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, rawDt * (koActive ? 9.5 : 5)));
        camera.updateProjectionMatrix();
      }

      if (koActive) {
        const orbit = koElapsed * 0.72;
        const zoomDist = THREE.MathUtils.lerp(13.5, 6.2, Math.min(1, koElapsed * 1.4));
        const desiredCam = _v2.set(
          koFocusPos.x + Math.sin(orbit) * zoomDist + (Math.random() - 0.5) * shake * 0.8,
          Math.max(2.2, koFocusPos.y - 0.9 + (Math.random() - 0.5) * shake * 0.5),
          koFocusPos.z + Math.cos(orbit) * zoomDist
        );
        camera.position.lerp(desiredCam, Math.min(1, rawDt * 8.5));
        camera.lookAt(koFocusPos);
      } else if (clashActive) {
        const mid = player.root.position.clone().lerp(boss.root.position, 0.5);
        const sideVec = new THREE.Vector3(flatToBoss.z, 0.35, -flatToBoss.x).normalize().multiplyScalar(28);
        camera.position.lerp(mid.clone().add(sideVec), Math.min(1, rawDt * 6));
        camera.lookAt(mid.x, mid.y + 1.8, mid.z);
      } else {
        const behind = flatToBoss.clone().multiplyScalar(-15.5).applyAxisAngle(_up, yawOffset);
        const desiredCam = new THREE.Vector3(
          player.root.position.x + behind.x + (Math.random() - 0.5) * shake,
          Math.max(3, player.root.position.y + 5.2 + (Math.random() - 0.5) * shake),
          player.root.position.z + behind.z
        );
        camera.position.lerp(desiredCam, Math.min(1, rawDt * 7.5));
        camera.lookAt(
          THREE.MathUtils.lerp(player.root.position.x, boss.root.position.x, 0.55),
          THREE.MathUtils.lerp(player.root.position.y + 1.8, boss.root.position.y + 1.6, 0.55),
          THREE.MathUtils.lerp(player.root.position.z, boss.root.position.z, 0.55)
        );
      }

      renderer.render(scene, camera);

      hudTimer += rawDt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        const plNum = Math.round(3_000_000 * form.mult * (charging ? 1.4 : 1.0));
        setHud({
          hp: Math.round(hp),
          maxHp,
          ki: Math.round(ki),
          maxKi,
          bossHp: Math.round(bossHp),
          bossMaxHp,
          bossEnraged,
          bossPhase,
          powerLevel: plNum.toLocaleString(),
          charging,
          clashActive,
          clashRatio,
          clashTimer,
          wins,
          outcome,
          showOutcomeCard,
          koActive,
          koFlash,
          koText,
          banner,
          altitude: Math.round(player.root.position.y),
          spiritReady: spiritCd <= 0 && ki >= 50,
          spiritCd: Math.ceil(spiritCd),
          blinkCharges,
        });
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('db-switch-boss', handleBossSwitch);
      window.removeEventListener('db-switch-arena', handleArenaSwitch);
      window.removeEventListener('db-switch-diff', handleDiffSwitch);
      renderer.dispose();
      mount.innerHTML = '';
    };
  }, []);

  const curBoss = DB_BOSSES.find((b) => b.id === bossId) || DB_BOSSES[0];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 select-none">
      <div ref={mountRef} className="h-full w-full" />

      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-4 p-4">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onExit} className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400 cursor-pointer">
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <div className="flex gap-1 rounded-lg border border-slate-700 bg-slate-950/90 p-1">
              {DB_ARENAS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => { setArenaId(a.id); window.dispatchEvent(new CustomEvent('db-switch-arena', { detail: a.id })); }}
                  className={`rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${arenaId === a.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
                >
                  {a.name}
                </button>
              ))}
            </div>
          </div>

          <div className="w-64 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">{DB_FORMS.find((f) => f.id === activeForm)?.name}</span>
              <span className="font-mono-tabular text-amber-300">PL {hud.powerLevel}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded bg-slate-800"><div className="h-full bg-emerald-400 transition-all duration-100" style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }} /></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded bg-slate-800"><div className="h-full bg-sky-400 transition-all duration-100" style={{ width: `${(hud.ki / hud.maxKi) * 100}%` }} /></div>
            <div className="mt-1 flex justify-between text-[10px] font-mono-tabular text-slate-400">
              <span>HP {hud.hp}/{hud.maxHp}</span>
              <span>KI {hud.ki} · ALT {hud.altitude}m</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 pt-1">
          {hud.banner && (
            <div className="rounded-lg border border-amber-400/70 bg-slate-950/92 px-4 py-1 text-sm font-black tracking-wider text-amber-200 shadow-lg">
              {hud.banner}
            </div>
          )}
          {hud.clashActive && (
            <div className="pointer-events-auto flex w-80 flex-col gap-1.5 rounded-xl border border-sky-400 bg-slate-950/92 p-3">
              <div className="flex justify-between text-[11px] font-extrabold text-white">
                <span className="text-sky-300">YOU</span>
                <span className="font-mono-tabular text-amber-300">{hud.clashTimer.toFixed(1)}s</span>
                <span className="text-rose-400">{curBoss.name}</span>
              </div>
              <div className="relative h-4 overflow-hidden rounded-full bg-rose-600">
                <div className="h-full bg-sky-400 transition-all duration-75" style={{ width: `${hud.clashRatio * 100}%` }} />
                <div className="absolute inset-y-0 w-1 bg-white" style={{ left: `${hud.clashRatio * 100}%` }} />
              </div>
              <button type="button" onClick={() => { actionRef.current.mashClash += 1; }} className="rounded-lg bg-amber-400 py-1.5 text-xs font-black text-slate-950 cursor-pointer">
                MASH SPACE / CLICK TO OVERPOWER!
              </button>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex w-72 flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-rose-300 truncate pr-2">
              {curBoss.name} {hud.bossPhase === 3 ? '· OVERDRIVE' : hud.bossEnraged ? '· RAGE' : ''}
            </span>
            <span className="font-mono-tabular text-slate-400 shrink-0">Wins: {hud.wins}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded bg-slate-800">
            <div
              className={`h-full transition-all duration-100 ${
                hud.bossPhase === 3 ? 'bg-amber-300' : hud.bossEnraged ? 'bg-orange-500' : 'bg-rose-500'
              }`}
              style={{ width: `${(hud.bossHp / hud.bossMaxHp) * 100}%` }}
            />
          </div>
          <div className="flex gap-1">
            {(['normal', 'hard', 'zhard', 'god'] as DbDifficultyId[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => { setDifficulty(d); window.dispatchEvent(new CustomEvent('db-switch-diff', { detail: d })); }}
                className={`flex-1 rounded py-0.5 text-[10px] font-extrabold cursor-pointer ${
                  difficulty === d
                    ? d === 'god'
                      ? 'bg-fuchsia-500 text-white'
                      : d === 'zhard'
                      ? 'bg-rose-600 text-white'
                      : d === 'hard'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {DB_DIFFICULTY[d].label}
              </button>
            ))}
          </div>
          <div className="grid max-h-36 grid-cols-2 gap-1 overflow-y-auto pr-0.5">
            {DB_BOSSES.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => { setBossId(b.id); window.dispatchEvent(new CustomEvent('db-switch-boss', { detail: b.id })); }}
                className={`rounded px-1.5 py-1 text-[10px] font-semibold truncate cursor-pointer ${bossId === b.id ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                title={`${b.name} (${Math.round(b.maxHp * DB_DIFFICULTY[difficulty].hpMult)} HP)`}
              >
                {b.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cinematic Slow-Motion Letterbox Bars + Impact Flash + K.O. Stamp */}
      {hud.koActive && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-[15] h-14 bg-black transition-all duration-300" />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[15] h-14 bg-black transition-all duration-300" />
          {hud.koFlash > 0.05 && (
            <div
              className="pointer-events-none fixed inset-0 z-[16]"
              style={{
                backgroundColor: hud.outcome === 'win' ? '#fef08a' : '#ef4444',
                opacity: hud.koFlash * 0.65,
              }}
            />
          )}
          {!hud.showOutcomeCard && (
            <div className="pointer-events-none fixed inset-0 z-[17] flex items-center justify-center">
              <div
                className={`font-display text-6xl sm:text-8xl font-black italic tracking-widest drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)] ${
                  hud.outcome === 'win' ? 'text-amber-300' : 'text-rose-500'
                }`}
              >
                {hud.koText}
              </div>
            </div>
          )}
        </>
      )}

      {hud.showOutcomeCard && hud.outcome && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/60">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-400/50 bg-slate-900 px-8 py-6 text-center shadow-2xl">
            <h2 className="text-2xl font-black text-white">{hud.outcome === 'win' ? `${curBoss.name} Defeated!` : 'You Were Overwhelmed'}</h2>
            <p className="text-xs text-slate-300">Peak Power Level: {hud.powerLevel} · Difficulty: {DB_DIFFICULTY[difficulty].label}</p>
            <button type="button" onClick={() => { actionRef.current.wantRestart = true; }} className="rounded-lg bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 cursor-pointer">Fight Again</button>
          </div>
        </div>
      )}

      <div className="fixed bottom-4 left-1/2 z-10 flex w-[min(980px,96vw)] -translate-x-1/2 flex-col items-center">
        <button type="button" onClick={() => setDockOpen((o) => !o)} className="mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700 bg-slate-950/90 px-3 py-1 text-[10px] font-bold text-slate-300 cursor-pointer">
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>
        {dockOpen && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950/92 px-3 py-2.5 shadow-2xl">
            <div className="flex flex-wrap items-center gap-1">
              {DB_FORMS.map((f, idx) => (
                <button key={f.id} type="button" onClick={() => { actionRef.current.wantTransform = f.id; }} className={`rounded-lg px-2 py-1.5 text-[11px] font-bold cursor-pointer ${activeForm === f.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}>
                  [{idx + 1}] {f.short}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onMouseDown={() => { actionRef.current.chargingBtn = true; }} onMouseUp={() => { actionRef.current.chargingBtn = false; }} onMouseLeave={() => { actionRef.current.chargingBtn = false; }} className="flex items-center gap-1 rounded-lg bg-amber-500/20 px-2 py-1.5 text-[11px] font-bold text-amber-300 border border-amber-500/40 cursor-pointer">
                <Zap className="h-3.5 w-3.5" /> [E] Charge
              </button>
              <button type="button" onClick={() => { actionRef.current.wantMelee = true; }} className="flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1.5 text-[11px] font-bold text-emerald-200 border border-emerald-500/40 cursor-pointer">
                <Swords className="h-3.5 w-3.5" /> [G] Rush
              </button>
              <button type="button" onClick={() => { actionRef.current.wantTeleport = true; }} className="flex items-center gap-1 rounded-lg bg-violet-500/20 px-2 py-1.5 text-[11px] font-bold text-violet-200 border border-violet-500/40 cursor-pointer">
                <Sparkles className="h-3.5 w-3.5" /> [Q] Blink ({hud.blinkCharges}/3)
              </button>
              <button type="button" onClick={() => { actionRef.current.wantKiBlast = true; }} className="flex items-center gap-1 rounded-lg bg-sky-500/20 px-2 py-1.5 text-[11px] font-bold text-sky-200 border border-sky-500/40 cursor-pointer">
                <Shield className="h-3.5 w-3.5" /> [F] Blast
              </button>
              <button type="button" onClick={() => { actionRef.current.wantBeam = true; }} className="flex items-center gap-1 rounded-lg bg-sky-400 px-2.5 py-1.5 text-[11px] font-black text-slate-950 cursor-pointer">
                <Flame className="h-3.5 w-3.5" /> [R] Beam
              </button>
              <button type="button" onClick={() => { actionRef.current.wantSpirit = true; }} disabled={!hud.spiritReady} className="rounded-lg bg-blue-500 px-2.5 py-1.5 text-[11px] font-black text-white disabled:opacity-40 cursor-pointer">
                [V] Spirit Bomb {hud.spiritCd > 0 ? `(${hud.spiritCd}s)` : ''}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
