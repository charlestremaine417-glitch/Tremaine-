import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowLeft, ChevronDown, ChevronUp, Flame, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { arcadeSfx } from '../game/synthSfx';

type DbFormId = 'base' | 'ssj' | 'ssj2' | 'ssj3' | 'ssj4' | 'ui';
type DbBossId = 'emperor' | 'bio' | 'berserker' | 'pride';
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
}

const DB_BOSSES: DbBossSpec[] = [
  { id: 'emperor', name: 'Galactic Emperor', maxHp: 680, bodyColor: 0xf8fafc, accentColor: 0x9333ea, auraColor: 0xc084fc, beamColor: 0xe879f9, skinColor: 0xf1f5f9, speed: 15 },
  { id: 'bio', name: 'Perfect Bio-Warrior', maxHp: 950, bodyColor: 0x15803d, accentColor: 0x0f172a, auraColor: 0xfacc15, beamColor: 0x38bdf8, skinColor: 0xd9f99d, speed: 17 },
  { id: 'berserker', name: 'Legendary Berserker', maxHp: 1300, bodyColor: 0x14532d, accentColor: 0xd97706, auraColor: 0x4ade80, beamColor: 0x84cc16, skinColor: 0xf1c29b, speed: 19 },
  { id: 'pride', name: 'Jiren-Class Titan', maxHp: 1700, bodyColor: 0xb91c1c, accentColor: 0x18181b, auraColor: 0xf97316, beamColor: 0xef4444, skinColor: 0xcbd5e1, speed: 22 },
];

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
  const [hud, setHud] = useState({
    hp: 400,
    maxHp: 400,
    ki: 100,
    maxKi: 100,
    bossHp: 680,
    bossMaxHp: 680,
    powerLevel: '3,000,000',
    charging: false,
    clashActive: false,
    clashRatio: 0.5,
    clashTimer: 0,
    wins: 0,
    outcome: null as 'win' | 'lose' | null,
    banner: '',
    altitude: 8,
    spiritReady: true,
    spiritCd: 0,
  });
  const [dockOpen, setDockOpen] = useState(true);

  const formRef = useRef<DbFormId>('base');
  const bossIdRef = useRef<DbBossId>('emperor');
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

    let hp = 400;
    const maxHp = 400;
    let ki = 100;
    const maxKi = 100;
    let bossHp = bossInit.maxHp;
    let bossMaxHp = bossInit.maxHp;
    let bossTimer = 1.2;
    let playerShotCd = 0;
    let meleeCd = 0;
    let teleportCd = 0;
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
    let banner = '';
    let bannerTimer = 0;
    let yawOffset = 0;
    let dragging = false;
    let lastX = 0;
    let hudTimer = 0;
    let t = 0;
    const keys = new Set<string>();

    const showBanner = (text: string, sec = 2.0) => { banner = text; bannerTimer = sec; };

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
      hp = maxHp;
      ki = maxKi;
      bossHp = spec.maxHp;
      bossMaxHp = spec.maxHp;
      boss.torsoMat.color.setHex(spec.bodyColor);
      boss.hairMat.color.setHex(spec.accentColor);
      boss.auraMat.color.setHex(spec.auraColor);
      bBeamMat.color.setHex(spec.beamColor);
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
      for (const p of projectiles) scene.remove(p.mesh);
      projectiles.length = 0;
      showBanner(`FIGHT ${spec.name.toUpperCase()}!`);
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
    window.addEventListener('db-switch-boss', handleBossSwitch);
    window.addEventListener('db-switch-arena', handleArenaSwitch);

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
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      t += dt;

      if (actionRef.current.wantRestart) { actionRef.current.wantRestart = false; resetMatch(); }
      if (actionRef.current.wantTransform) {
        const next = actionRef.current.wantTransform;
        actionRef.current.wantTransform = null;
        if (next !== formRef.current) applyForm(next);
      }

      const form = DB_FORMS.find((f) => f.id === formRef.current) || DB_FORMS[0];
      const bossSpec = DB_BOSSES.find((b) => b.id === bossIdRef.current) || DB_BOSSES[0];

      playerShotCd = Math.max(0, playerShotCd - dt);
      meleeCd = Math.max(0, meleeCd - dt);
      teleportCd = Math.max(0, teleportCd - dt);
      beamCd = Math.max(0, beamCd - dt);
      spiritCd = Math.max(0, spiritCd - dt);
      bannerTimer = Math.max(0, bannerTimer - dt);
      if (bannerTimer <= 0) banner = '';
      shake = Math.max(0, shake - dt * 2.8);

      const charging = !clashActive && !outcome && (keys.has('e') || actionRef.current.chargingBtn);
      if (charging) {
        ki = Math.min(maxKi, ki + dt * 38);
        shake = Math.max(shake, 0.25);
        if (Math.random() < 0.25) {
          spawnShockwave(player.root.position.clone().add(_v1.set(0, 0.4, 0)), form.auraColor, 5.5);
        }
      } else if (!outcome) {
        ki = Math.max(0, Math.min(maxKi, ki + dt * (6.2 - form.kiDrain)));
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

      // Close-range Melee Vanish Rush!
      if (actionRef.current.wantMelee && !clashActive && !outcome && meleeCd <= 0) {
        actionRef.current.wantMelee = false;
        meleeCd = 0.85;
        const behind = boss.root.position.clone().addScaledVector(flatToBoss, -3.8);
        player.root.position.set(THREE.MathUtils.clamp(behind.x, -64, 64), THREE.MathUtils.clamp(boss.root.position.y, 2, 40), THREE.MathUtils.clamp(behind.z, -64, 64));
        const dmg = Math.round(42 * form.mult);
        bossHp = Math.max(0, bossHp - dmg);
        spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.8, 0)), form.auraColor, 10);
        arcadeSfx.hit(true);
        shake = 0.7;
        showBanner(`METEOR RUSH! -${dmg}`, 1.1);
      } else {
        actionRef.current.wantMelee = false;
      }

      // Instant Transmission
      if (actionRef.current.wantTeleport && !clashActive && !outcome && teleportCd <= 0 && ki >= 12) {
        actionRef.current.wantTeleport = false;
        ki -= 12;
        teleportCd = 0.65;
        spawnShockwave(player.root.position.clone().add(_v1.set(0, 1.5, 0)), form.auraColor, 7);
        const behindOffset = boss.root.position.clone().sub(flatToBoss.clone().multiplyScalar(-5.8));
        player.root.position.set(
          THREE.MathUtils.clamp(behindOffset.x, -65, 65),
          THREE.MathUtils.clamp(boss.root.position.y + 0.4, 2, 40),
          THREE.MathUtils.clamp(behindOffset.z, -65, 65)
        );
        spawnShockwave(player.root.position.clone().add(_v1.set(0, 1.5, 0)), 0xffffff, 8);
        arcadeSfx.teleport();
        bossHp = Math.max(0, bossHp - 32 * form.mult);
        shake = 0.55;
        showBanner('INSTANT TRANSMISSION!', 1.2);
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
        spawnProjectile(start, aim, form.auraColor, true, 18 * form.mult, 60);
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
          const dmg = Math.round(210 * form.mult);
          bossHp = Math.max(0, bossHp - dmg);
          spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.5, 0)), 0x38bdf8, 28);
          spawnShockwave(boss.root.position.clone().add(_v1.set(0, 1.5, 0)), 0xffffff, 20);
          arcadeSfx.thunder();
          shake = 1.8;
          showBanner(`SPIRIT BOMB IMPACT! -${dmg}`, 2.0);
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
        clashRatio = THREE.MathUtils.clamp(clashRatio + mashes * 0.072 + (form.mult - 1.0) * 0.025 * dt - 0.19 * dt, 0.05, 0.95);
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
          } else {
            hp = Math.max(0, hp - 90);
            spawnShockwave(player.root.position.clone().add(_v1.set(0, 2, 0)), bossSpec.beamColor, 16);
            showBanner('OVERPOWERED! -90', 2.0);
            arcadeSfx.fail();
            shake = 1.4;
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

      if (!clashActive && !outcome) {
        const orbitAngle = t * 0.55;
        const targetPos = _v1.set(
          player.root.position.x + Math.sin(orbitAngle) * 24,
          THREE.MathUtils.clamp(player.root.position.y + Math.sin(t * 1.1) * 6, 4, 34),
          player.root.position.z - Math.cos(orbitAngle) * 24
        );
        boss.root.position.lerp(targetPos, Math.min(1, dt * (bossSpec.speed / 12)));
        boss.root.position.x = THREE.MathUtils.clamp(boss.root.position.x, -64, 64);
        boss.root.position.z = THREE.MathUtils.clamp(boss.root.position.z, -64, 64);

        bossTimer -= dt;
        if (bossTimer <= 0) {
          bossTimer = Math.max(0.55, 1.45 - bossSpec.speed * 0.03);
          const from = boss.root.position.clone().add(_v1.set(0, 2.0, 0));
          const to = player.root.position.clone().add(_v2.set(0, 1.5, 0));
          spawnProjectile(from, to, bossSpec.beamColor, false, 18, 42);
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
          } else {
            if (form.id === 'ui' && Math.random() < 0.45) {
              spawnShockwave(player.root.position.clone().add(_v1.set(0, 1.6, 0)), 0xe2e8f0, 4.5);
              showBanner('UI AUTO-DODGE!', 0.7);
            } else {
              hp = Math.max(0, hp - p.damage);
              spawnShockwave(p.mesh.position, bossSpec.beamColor, 5.0);
              arcadeSfx.hit(false);
              shake = Math.max(shake, 0.35);
            }
          }
          scene.remove(p.mesh);
          projectiles.splice(i, 1);
          continue;
        }
        if (p.life <= 0) { scene.remove(p.mesh); projectiles.splice(i, 1); }
      }

      if (!outcome) {
        if (bossHp <= 0) {
          outcome = 'win';
          wins += 1;
          arcadeSfx.levelUp();
          spawnShockwave(boss.root.position.clone().add(_v1.set(0, 2, 0)), 0xfde047, 26);
          showBanner(`VICTORY! ${bossSpec.name.toUpperCase()} DEFEATED!`, 4);
        } else if (hp <= 0) {
          outcome = 'lose';
          arcadeSfx.fail();
          showBanner('DEFEATED — TRY AGAIN!', 4);
        }
      }

      player.root.lookAt(boss.root.position.x, player.root.position.y, boss.root.position.z);
      boss.root.lookAt(player.root.position.x, player.root.position.y, player.root.position.z);
      player.bodyGroup.position.y = 1.6 + Math.sin(t * 4.5) * 0.2;
      boss.bodyGroup.position.y = 1.6 + Math.sin(t * 4.0 + 1.2) * 0.22;
      player.rightArm.rotation.x = THREE.MathUtils.damp(player.rightArm.rotation.x, clashActive ? -1.45 : spiritPhase === 'charge' ? -2.9 : -0.2, 10, dt);
      player.leftArm.rotation.x = THREE.MathUtils.damp(player.leftArm.rotation.x, clashActive ? -1.45 : spiritPhase === 'charge' ? -2.9 : 0.1, 10, dt);
      const auraVis = charging ? Math.max(0.6, form.auraIntensity) : form.auraIntensity;
      player.auraMat.opacity = auraVis * (0.28 + Math.sin(t * 18) * 0.12);
      player.ringMat.opacity = auraVis * (charging ? 0.6 : 0.22);
      player.auraShell.rotation.y += dt * 4.8;
      player.boltsGroup.rotation.y += dt * 9;
      player.boltsGroup.visible = form.hasLightning || charging;
      player.auraRing.scale.setScalar(1 + Math.sin(t * 14) * 0.15);
      auraLight.position.copy(player.root.position).add(_v1.set(0, 2.2, 0));
      auraLight.intensity = auraVis * (charging ? 3.8 : 1.8);
      boss.auraMat.opacity = 0.22 + Math.sin(t * 12) * 0.08;
      player.groundShadow.position.set(player.root.position.x, 0.08, player.root.position.z);
      boss.groundShadow.position.set(boss.root.position.x, 0.08, boss.root.position.z);

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        const p = 1 - r.life / r.maxLife;
        r.mesh.scale.setScalar(1 + p * (r.mesh.userData.maxScale || 8));
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.8);
        r.mesh.lookAt(camera.position);
        if (r.life <= 0) { scene.remove(r.mesh); rings.splice(i, 1); }
      }

      if (clashActive) {
        const mid = player.root.position.clone().lerp(boss.root.position, 0.5);
        const sideVec = new THREE.Vector3(flatToBoss.z, 0.35, -flatToBoss.x).normalize().multiplyScalar(28);
        camera.position.lerp(mid.clone().add(sideVec), Math.min(1, dt * 6));
        camera.lookAt(mid.x, mid.y + 1.8, mid.z);
      } else {
        const behind = flatToBoss.clone().multiplyScalar(-15.5).applyAxisAngle(_up, yawOffset);
        const desiredCam = new THREE.Vector3(
          player.root.position.x + behind.x + (Math.random() - 0.5) * shake,
          Math.max(3, player.root.position.y + 5.2 + (Math.random() - 0.5) * shake),
          player.root.position.z + behind.z
        );
        camera.position.lerp(desiredCam, Math.min(1, dt * 7.5));
        camera.lookAt(
          THREE.MathUtils.lerp(player.root.position.x, boss.root.position.x, 0.55),
          THREE.MathUtils.lerp(player.root.position.y + 1.8, boss.root.position.y + 1.6, 0.55),
          THREE.MathUtils.lerp(player.root.position.z, boss.root.position.z, 0.55)
        );
      }

      renderer.render(scene, camera);

      hudTimer += dt;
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
          powerLevel: plNum.toLocaleString(),
          charging,
          clashActive,
          clashRatio,
          clashTimer,
          wins,
          outcome,
          banner,
          altitude: Math.round(player.root.position.y),
          spiritReady: spiritCd <= 0 && ki >= 50,
          spiritCd: Math.ceil(spiritCd),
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

        <div className="pointer-events-auto flex w-64 flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-rose-300">{curBoss.name}</span>
            <span className="font-mono-tabular text-slate-400">Wins: {hud.wins}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded bg-slate-800"><div className="h-full bg-rose-500 transition-all duration-100" style={{ width: `${(hud.bossHp / hud.bossMaxHp) * 100}%` }} /></div>
          <div className="grid grid-cols-2 gap-1">
            {DB_BOSSES.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => { setBossId(b.id); window.dispatchEvent(new CustomEvent('db-switch-boss', { detail: b.id })); }}
                className={`rounded px-1.5 py-1 text-[10px] font-semibold truncate cursor-pointer ${bossId === b.id ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
              >
                {b.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {hud.outcome && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/65">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-400/50 bg-slate-900 px-8 py-6 text-center">
            <h2 className="text-2xl font-black text-white">{hud.outcome === 'win' ? `${curBoss.name} Defeated!` : 'You Were Overwhelmed'}</h2>
            <p className="text-xs text-slate-300">Peak Power Level: {hud.powerLevel}</p>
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
                <Sparkles className="h-3.5 w-3.5" /> [Q] Blink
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
