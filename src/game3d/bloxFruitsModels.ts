import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  ACCESSORY_BY_ID,
  BloxFruitDef,
  BoatDef,
  FRUIT_SHEET_COLS,
  FRUIT_SHEET_ROWS,
  FRUIT_SHEET_URL,
  IslandDef,
  RaceId,
  SWORD_BY_ID,
} from '../game/bloxFruitsData';

// ── Shared Loaded Sprite Sheet for 100% Authentic 3D Blox Fruit Artwork ──

let _sheetImg: HTMLImageElement | null = null;
let _sheetLoaded = false;
const _sheetListeners: Array<(img: HTMLImageElement) => void> = [];

function onFruitSheetReady(cb: (img: HTMLImageElement) => void): void {
  if (_sheetLoaded && _sheetImg) {
    cb(_sheetImg);
    return;
  }
  _sheetListeners.push(cb);
  if (!_sheetImg && typeof Image !== 'undefined') {
    _sheetImg = new Image();
    _sheetImg.crossOrigin = 'anonymous';
    _sheetImg.onload = () => {
      _sheetLoaded = true;
      for (const listener of _sheetListeners.splice(0)) {
        listener(_sheetImg!);
      }
    };
    _sheetImg.src = FRUIT_SHEET_URL;
  }
}

// ── Procedural Canvas Helpers ───────────────────────────────────────────────

function makeCanvas(w = 256, h = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')!];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createGroundTexture(
  baseHex: string,
  accentHex: string,
  style: 'grass' | 'sand' | 'stone' | 'snow' | 'magma' | 'cloud',
  maxAniso: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const sr = (i: number) => {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  if (style === 'grass') {
    // Rich Blox Fruits-style dappled sunlit turf with subtle leaf blades & clover clusters
    for (let i = 0; i < 420; i++) {
      const x = sr(i * 3) * 256;
      const y = sr(i * 3 + 1) * 256;
      const r = 5 + sr(i * 3 + 2) * 18;
      ctx.fillStyle = i % 3 === 0 ? '#74d652' : i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(15,60,15,0.12)';
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.32;
    for (let i = 0; i < 200; i++) {
      const x = sr(i * 5 + 11) * 256;
      const y = sr(i * 5 + 12) * 256;
      ctx.fillStyle = i % 3 === 0 ? '#bef264' : '#15803d';
      ctx.fillRect(x, y, 2, 8);
    }
  } else if (style === 'sand') {
    ctx.globalAlpha = 0.22;
    for (let y = 0; y < 256; y += 14) {
      ctx.strokeStyle = y % 28 === 0 ? '#fef3c7' : accentHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, y + Math.sin((x / 256) * Math.PI * 4) * 5);
      ctx.stroke();
    }
  } else if (style === 'stone') {
    ctx.strokeStyle = 'rgba(15,23,42,0.28)';
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 32) {
      const off = (y / 32) % 2 === 0 ? 0 : 24;
      for (let x = -32; x < 288; x += 48) {
        ctx.fillStyle = (x + y) % 64 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x + off + 2, y + 2, 44, 28);
        ctx.strokeRect(x + off, y, 48, 32);
      }
    }
  } else if (style === 'snow') {
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(125,211,252,0.28)';
      ctx.beginPath();
      ctx.arc(sr(i * 4) * 256, sr(i * 4 + 1) * 256, 5 + sr(i * 4 + 2) * 18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'magma') {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      let cx = sr(i * 9) * 256;
      let cy = sr(i * 9 + 1) * 256;
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (sr(i * 19 + s * 3) - 0.5) * 65;
        cy += (sr(i * 19 + s * 3 + 1) - 0.5) * 65;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.75)' : 'rgba(186,230,253,0.42)';
      ctx.beginPath();
      ctx.arc(sr(i * 3) * 256, sr(i * 3 + 1) * 256, 12 + sr(i * 3 + 2) * 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, maxAniso, 3.5, 3.5, true);
}

export function createPlankTexture(baseHex: string, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(0, y + 30, 256, 2);
    ctx.fillStyle = 'rgba(20,12,6,0.6)';
    ctx.fillRect(10, y + 12, 4, 4);
    ctx.fillRect(242, y + 12, 4, 4);
  }
  return finalizeTexture(canvas, maxAniso, 2, 2, true);
}

export function createSailTexture(primaryHex: string, stripeHex: string, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 96, 256, 64);
  // Stylized crossed-anchor / emblem circle
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.beginPath();
  ctx.arc(128, 128, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 128, 130);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

export function createFruitSpriteTexture(fruit: BloxFruitDef, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  // Instant vibrant procedural backdrop while image decodes
  const drawFallback = () => {
    const grad = ctx.createRadialGradient(128, 118, 12, 128, 128, 148);
    grad.addColorStop(0, fruit.accent);
    grad.addColorStop(0.65, fruit.color);
    grad.addColorStop(1, '#090d16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 220, 220);
  };
  drawFallback();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);

  if (fruit.useProceduralArt) {
    // Rich painted procedural fruit card with glow ring, emblem & title badge
    ctx.strokeStyle = fruit.glow;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 122, 78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(128, 122, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(fruit.iconSymbol || '★', 128, 122);

    ctx.fillStyle = 'rgba(9,13,22,0.82)';
    ctx.fillRect(14, 198, 228, 42);
    ctx.font = '900 24px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = fruit.accent;
    ctx.fillText(fruit.name.toUpperCase().slice(0, 14), 128, 220);
    tex.needsUpdate = true;
    return tex;
  }

  // Draw the EXACT cropped artwork straight from /assets/aistudio/IMG_0710_052ea21e.jpeg!
  onFruitSheetReady((img) => {
    const cellW = img.naturalWidth / FRUIT_SHEET_COLS;
    const cellH = img.naturalHeight / FRUIT_SHEET_ROWS;
    // Slight inset avoids the dark grid border around the tier-list cell
    const padX = cellW * 0.04;
    const padY = cellH * 0.04;
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(
      img,
      fruit.spriteCol * cellW + padX,
      fruit.spriteRow * cellH + padY,
      cellW - padX * 2,
      cellH - padY * 2,
      0,
      0,
      256,
      256
    );
    tex.needsUpdate = true;
  });

  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.2)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLabelSprite(text: string, subText: string, colorHex: string): THREE.Sprite {
  const [canvas, ctx] = makeCanvas(320, 108);
  ctx.fillStyle = 'rgba(8, 14, 28, 0.88)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 88, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(text.slice(0, 20), 160, 48);

  ctx.fillStyle = colorHex;
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(subText.slice(0, 24), 160, 78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(6.4, 2.2, 1);
  sprite.renderOrder = 20;
  return sprite;
}

// ── Vivid Gradient Tropical Sky Dome ────────────────────────────────────────

export function buildSkyDome(topHex = '#1368c4', horizonHex = '#dff4ff'): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(1150, 28, 18);
  const topCol = new THREE.Color(topHex);
  const horizonCol = new THREE.Color(horizonHex);
  const midCol = topCol.clone().lerp(horizonCol, 0.52);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: topCol },
      uMidColor: { value: midCol },
      uHorizonColor: { value: horizonCol },
      uSunDir: { value: new THREE.Vector3(0.58, 0.44, -0.68).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.3, h));
        col = mix(col, uTopColor, smoothstep(0.28, 0.88, h));
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        col += vec3(1.0, 0.94, 0.72) * pow(sunAmt, 14.0) * 0.45;
        col += vec3(1.0, 0.98, 0.9) * smoothstep(0.996, 0.9992, sunAmt) * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

// ── Authentic Multi-Part Beveled 3D Blox Fruit Model ────────────────────────

export function buildBloxFruitCube(fruit: BloxFruitDef, maxAniso: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const faceTex = createFruitSpriteTexture(fruit, maxAniso);

  // Soft glowing billboard displaying the EXACT fruit silhouette facing the camera cleanly
  // paired with a chunky beveled 3D rounded cube right inside so it has full depth from every angle!
  const sideMat = new THREE.MeshPhysicalMaterial({
    color: fruit.color,
    roughness: fruit.motif === 'crystal' || fruit.motif === 'portal' ? 0.14 : 0.36,
    metalness: fruit.motif === 'dragon' ? 0.42 : 0.12,
    clearcoat: 0.7,
    clearcoatRoughness: 0.22,
    emissive: new THREE.Color(fruit.glow),
    emissiveIntensity: fruit.tierRow === 1 ? 0.35 : 0.18,
  });

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.28,
    metalness: 0.08,
    emissive: new THREE.Color(fruit.glow),
    emissiveIntensity: 0.22,
  });

  // Chunky beveled rounded cube body (NOT a sharp box!)
  const cube = new THREE.Mesh(new RoundedBoxGeometry(1.42, 1.42, 1.42, 4, 0.24), sideMat);
  cube.position.y = 0.96;
  cube.castShadow = true;
  group.add(cube);

  // Crisp official Blox Fruits artwork decal panels on front & back faces
  const decalGeo = new THREE.PlaneGeometry(1.36, 1.36);
  const frontDecal = new THREE.Mesh(decalGeo, faceMat);
  frontDecal.position.set(0, 0.96, 0.725);
  group.add(frontDecal);
  const backDecal = new THREE.Mesh(decalGeo, faceMat);
  backDecal.position.set(0, 0.96, -0.725);
  backDecal.rotation.y = Math.PI;
  group.add(backDecal);
  const leftDecal = new THREE.Mesh(decalGeo, faceMat);
  leftDecal.position.set(-0.725, 0.96, 0);
  leftDecal.rotation.y = -Math.PI / 2;
  group.add(leftDecal);
  const rightDecal = new THREE.Mesh(decalGeo, faceMat);
  rightDecal.position.set(0.725, 0.96, 0);
  rightDecal.rotation.y = Math.PI / 2;
  group.add(rightDecal);

  // Curled sculpted stem
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.66, 0),
    new THREE.Vector3(0.08, 2.02, 0.05),
    new THREE.Vector3(0.32, 2.12, 0),
    new THREE.Vector3(0.24, 1.9, 0.03),
  ]);
  const stemMesh = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 12, 0.09, 8, false),
    new THREE.MeshStandardMaterial({ color: fruit.stemColor, roughness: 0.55, metalness: 0.1 })
  );
  group.add(stemMesh);

  // Iconic floating 3D motif ornaments matching each tier-1/2 fruit silhouette
  const accentMat = new THREE.MeshStandardMaterial({
    color: fruit.accent,
    roughness: 0.22,
    metalness: 0.72,
    emissive: fruit.glow,
    emissiveIntensity: 0.42,
  });

  if (fruit.motif === 'dragon' || fruit.motif === 'buddha') {
    for (let r = 0; r < (fruit.motif === 'dragon' ? 2 : 1); r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18 + r * 0.22, 0.065, 10, 32), accentMat);
      ring.position.y = 0.98;
      ring.rotation.x = Math.PI * (0.18 + r * 0.3);
      ring.rotation.y = r * 0.7;
      group.add(ring);
    }
  } else if (fruit.motif === 'kitsune' || fruit.motif === 'beast') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.09, 8, 28),
      new THREE.MeshBasicMaterial({ color: fruit.glow, transparent: true, opacity: 0.85 })
    );
    halo.position.set(0, 1.0, -0.35);
    group.add(halo);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 6), accentMat);
      ear.position.set(sx * 0.48, 1.88, 0.08);
      ear.rotation.z = -sx * 0.32;
      group.add(ear);
    }
  } else if (fruit.motif === 'wing') {
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.38, 0.14, 2, 0.06), accentMat);
      wing.position.set(sx * 1.05, 1.12, -0.1);
      wing.rotation.z = sx * 0.32;
      group.add(wing);
    }
  }

  // Radiant base aura ring + vertical shimmer beacon
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.48, 32),
    new THREE.MeshBasicMaterial({
      color: fruit.glow,
      transparent: true,
      opacity: fruit.tierRow <= 2 ? 0.75 : 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.05;
  group.add(aura);

  // Floating authentic cropped billboard hovering gently above pedestal for ultra-clear read at distance
  const cardMat = new THREE.SpriteMaterial({ map: faceTex, transparent: true });
  const card = new THREE.Sprite(cardMat);
  card.scale.set(1.9, 1.9, 1);
  card.position.y = 3.15;
  card.name = 'fruitCard';
  group.add(card);

  group.scale.setScalar(scale);
  return group;
}

// ── Articulated Rounded Avatar Rig with Swords, Accessories, Haki & Races ──

export interface AvatarRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  swordPivot: THREE.Group;
  leftSwordPivot: THREE.Group;
  raceGroup: THREE.Group;
  accessoryGroup: THREE.Group;
  beastGroup: THREE.Group;
  activeBeastId: string | null;
  beastTargetScale: number;
  auraRing: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  bodyParts: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  allBodyMats: THREE.MeshStandardMaterial[];
  allBaseColors: THREE.Color[];
  allBaseRoughness: number[];
  allBaseMetalness: number[];
}

export function buildAvatarRig(opts: {
  torsoColor: string;
  accentColor: string;
  skinColor?: string;
  hairColor?: string;
  scale?: number;
  withSword?: boolean;
  swordId?: string;
  accessoryId?: string | null;
  race?: RaceId;
  showHpBar?: boolean;
  isBoss?: boolean;
  label?: { title: string; sub: string; color: string };
  shadowTex: THREE.CanvasTexture;
}): AvatarRig {
  const root = new THREE.Group();
  const s = opts.scale ?? 1;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: opts.shadowTex, transparent: true, opacity: 0.5, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torsoMat = new THREE.MeshStandardMaterial({ color: opts.torsoColor, roughness: 0.55, metalness: 0.12 });
  const accentMat = new THREE.MeshStandardMaterial({ color: opts.accentColor, roughness: 0.3, metalness: 0.42 });
  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinColor ?? '#f3d1b2', roughness: 0.5, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor ?? '#111827', roughness: 0.62, metalness: 0.06 });
  const armMat = new THREE.MeshStandardMaterial({ color: opts.skinColor ?? '#f3d1b2', roughness: 0.5, metalness: 0.04 });

  // Smooth beveled RoundedBox torso + sash + coat lapels
  const torso = new THREE.Mesh(new RoundedBoxGeometry(1.24, 1.38, 0.72, 3, 0.14), torsoMat);
  torso.position.y = 1.66;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const sash = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.24, 0.78, 2, 0.06), accentMat);
  sash.position.y = 1.12;
  bodyPivot.add(sash);

  const collar = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.26, 0.8, 2, 0.07), accentMat);
  collar.position.y = 2.24;
  bodyPivot.add(collar);

  // Smooth rounded head + spiky anime hair + expressive eyes
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.9, 0.92, 4, 0.2), skinMat);
  head.position.y = 2.76;
  head.castShadow = true;
  bodyPivot.add(head);

  const hairCrown = new THREE.Mesh(new RoundedBoxGeometry(1.04, 0.4, 1.04, 3, 0.14), hairMat);
  hairCrown.position.y = 3.12;
  hairCrown.castShadow = true;
  bodyPivot.add(hairCrown);

  // Spiky anime hair tufts
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 5), hairMat);
    spike.position.set((i - 1.5) * 0.24, 3.28, -0.18 + (i % 2) * 0.12);
    spike.rotation.x = -0.6;
    bodyPivot.add(spike);
  }

  const eyeMat = new THREE.MeshBasicMaterial({ color: opts.isBoss ? '#ef4444' : '#0f172a' });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.05), eyeMat);
    eye.position.set(sx * 0.21, 2.76, 0.46);
    bodyPivot.add(eye);
    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.06), glintMat);
    glint.position.set(sx * 0.23, 2.81, 0.465);
    bodyPivot.add(glint);
  }

  if (opts.isBoss) {
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.46, 0.42, 6),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.15, emissive: '#ca8a04', emissiveIntensity: 0.35 })
    );
    crown.position.y = 3.5;
    bodyPivot.add(crown);
  }

  const makeLimb = (x: number, y: number, w: number, h: number, mat: THREE.Material) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, w, 2, 0.09), mat);
    mesh.position.y = -h * 0.45;
    mesh.castShadow = true;
    pivot.add(mesh);
    bodyPivot.add(pivot);
    return pivot;
  };

  const leftArm = makeLimb(-0.84, 2.18, 0.46, 1.15, armMat);
  const rightArm = makeLimb(0.84, 2.18, 0.46, 1.15, armMat);
  for (const arm of [leftArm, rightArm]) {
    const sleeve = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.56, 0.52, 2, 0.08), torsoMat);
    sleeve.position.y = -0.22;
    arm.add(sleeve);
  }

  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.08 });
  const leftLeg = makeLimb(-0.34, 1.0, 0.48, 1.05, pantsMat);
  const rightLeg = makeLimb(0.34, 1.0, 0.48, 1.05, pantsMat);
  const bootMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.38, metalness: 0.25 });
  for (const leg of [leftLeg, rightLeg]) {
    const boot = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.34, 0.68, 2, 0.07), bootMat);
    boot.position.set(0, -0.88, 0.08);
    leg.add(boot);
  }

  // Sword pivots (right hand + optional left hand for Dual / Triple Katana)
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0, -0.95, 0.18);
  swordPivot.rotation.x = Math.PI * 0.42;
  rightArm.add(swordPivot);

  const leftSwordPivot = new THREE.Group();
  leftSwordPivot.position.set(0, -0.95, 0.18);
  leftSwordPivot.rotation.x = Math.PI * 0.42;
  leftArm.add(leftSwordPivot);

  if (opts.withSword) {
    applySwordMesh(swordPivot, leftSwordPivot, opts.swordId ?? 'cutlass');
  }

  const raceGroup = new THREE.Group();
  bodyPivot.add(raceGroup);
  if (opts.race) applyRaceTraits(raceGroup, opts.race);

  const accessoryGroup = new THREE.Group();
  bodyPivot.add(accessoryGroup);
  if (opts.accessoryId) applyAccessoryMesh(accessoryGroup, opts.accessoryId);

  const beastGroup = new THREE.Group();
  bodyPivot.add(beastGroup);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.75, 36),
    new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.09;
  root.add(auraRing);

  let hpBarFill: THREE.Mesh | undefined;
  if (opts.showHpBar) {
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(opts.isBoss ? 3.4 : 2.2, 0.28),
      new THREE.MeshBasicMaterial({ color: '#09090b', side: THREE.DoubleSide })
    );
    bg.position.y = opts.isBoss ? 4.55 : 4.05;
    root.add(bg);
    hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(opts.isBoss ? 3.2 : 2.04, 0.18),
      new THREE.MeshBasicMaterial({ color: opts.isBoss ? '#f43f5e' : '#ef4444', side: THREE.DoubleSide })
    );
    hpBarFill.position.set(0, opts.isBoss ? 4.55 : 4.05, 0.02);
    root.add(hpBarFill);
  }

  if (opts.label) {
    const sp = createLabelSprite(opts.label.title, opts.label.sub, opts.label.color);
    sp.position.y = 4.9;
    root.add(sp);
  }

  root.scale.setScalar(s);
  const bodyParts = [torsoMat, armMat];
  const baseColors = bodyParts.map((m) => m.color.clone());
  const allBodyMats = [torsoMat, accentMat, skinMat, hairMat, armMat, pantsMat, bootMat];
  const allBaseColors = allBodyMats.map((m) => m.color.clone());
  const allBaseRoughness = allBodyMats.map((m) => m.roughness);
  const allBaseMetalness = allBodyMats.map((m) => m.metalness);
  return {
    root, bodyPivot, leftArm, rightArm, leftLeg, rightLeg,
    swordPivot, leftSwordPivot, raceGroup, accessoryGroup, beastGroup,
    activeBeastId: null, beastTargetScale: 1.0,
    auraRing, hpBarFill,
    bodyParts, baseColors,
    allBodyMats, allBaseColors, allBaseRoughness, allBaseMetalness,
  };
}

export function applySwordMesh(rightPivot: THREE.Group, leftPivot: THREE.Group, swordId: string): void {
  const clear = (g: THREE.Group) => {
    while (g.children.length > 0) g.remove(g.children.pop()!);
  };
  clear(rightPivot);
  clear(leftPivot);

  const def = SWORD_BY_ID[swordId];
  if (!def) return;

  const buildBlade = () => {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.62, 8),
      new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.78 })
    );
    g.add(handle);
    const guard = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.09, 0.26, 2, 0.03),
      new THREE.MeshStandardMaterial({ color: def.guardColor, metalness: 0.9, roughness: 0.16 })
    );
    guard.position.y = 0.32;
    g.add(guard);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, def.length, 0.24),
      new THREE.MeshStandardMaterial({
        color: def.bladeColor,
        metalness: 0.95,
        roughness: 0.14,
        emissive: def.id === 'pole' || def.id === 'saber' ? def.bladeColor : '#000000',
        emissiveIntensity: def.id === 'pole' || def.id === 'saber' ? 0.55 : 0,
      })
    );
    blade.position.y = 0.32 + def.length * 0.5;
    blade.castShadow = true;
    g.add(blade);
    return g;
  };

  rightPivot.add(buildBlade());
  if (def.dual) leftPivot.add(buildBlade());
}

export function applyAccessoryMesh(group: THREE.Group, accId: string | null): void {
  while (group.children.length > 0) group.remove(group.children.pop()!);
  if (!accId) return;
  const def = ACCESSORY_BY_ID[accId];
  if (!def) return;

  const mat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.42, metalness: 0.28 });
  const accMat = new THREE.MeshStandardMaterial({ color: def.accent, roughness: 0.3, metalness: 0.55 });

  if (def.slot === 'cape') {
    const cape = new THREE.Mesh(new RoundedBoxGeometry(1.42, 1.85, 0.12, 2, 0.04), mat);
    cape.position.set(0, 1.48, -0.48);
    cape.rotation.x = 0.16;
    group.add(cape);
  } else if (def.slot === 'glasses') {
    const shades = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.26, 0.16, 2, 0.04), mat);
    shades.position.set(0, 2.78, 0.48);
    group.add(shades);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.18), accMat);
    rim.position.set(0, 2.9, 0.48);
    group.add(rim);
  } else if (def.slot === 'hat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.12, 12), mat);
    brim.position.y = 3.24;
    group.add(brim);
    const dome = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.72, 10), mat);
    dome.position.y = 3.62;
    group.add(dome);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 8, 18), accMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 3.32;
    group.add(band);
  }
}

export function applyAuraHaki(rig: AvatarRig, active: boolean, auraLevel: number): void {
  rig.bodyParts.forEach((mat, idx) => {
    if (active) {
      mat.color.set('#090d16');
      mat.metalness = 0.88;
      mat.roughness = 0.16;
      mat.emissive.set(auraLevel >= 5 ? '#f43f5e' : auraLevel >= 3 ? '#a855f7' : '#38bdf8');
      mat.emissiveIntensity = 0.42;
    } else {
      mat.color.copy(rig.baseColors[idx]);
      mat.metalness = idx === 0 ? 0.12 : 0.04;
      mat.roughness = idx === 0 ? 0.55 : 0.5;
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0;
    }
  });
}

// ── All 24 Authentic Beast Fruit 3D Transformations ─────────────────────────

export const BEAST_FORM_INFO: Record<string, { label: string; color: string; accent: string; scale: number; powerText: string }> = {
  'east-dragon':     { label: 'Eastern Dragon',   color: '#22c55e', accent: '#facc15', scale: 1.9,  powerText: '+45% DMG · Serpent Flame Aura' },
  'west-dragon':     { label: 'Western Dragon',   color: '#10b981', accent: '#f97316', scale: 2.0,  powerText: '+45% DMG · Armored Winged Titan' },
  'kitsune':         { label: 'Azure Kitsune',    color: '#38bdf8', accent: '#e0f2fe', scale: 1.55, powerText: '+45% DMG · Nine Spirit Tails' },
  'crimson-kitsune': { label: 'Crimson Kitsune',  color: '#ef4444', accent: '#fde047', scale: 1.6,  powerText: '+45% DMG · Sacred Shrine Fox' },
  'leopard':         { label: 'Apex Tiger',       color: '#f97316', accent: '#fde047', scale: 1.7,  powerText: '+45% DMG · Predator Claw Blitz' },
  'wolf':            { label: 'Eclipse Fenrir',   color: '#9333ea', accent: '#e2e8f0', scale: 1.78, powerText: '+45% DMG · Moonlit Werewolf' },
  'buddha':          { label: 'Golden Buddha',    color: '#facc15', accent: '#fef08a', scale: 2.55, powerText: '+45% DMG · Colossal Radiant Titan' },
  'yeti':            { label: 'Frost Yeti',       color: '#7dd3fc', accent: '#f8fafc', scale: 2.08, powerText: '+45% DMG · Glacial Ape Rampage' },
  't-rex':           { label: 'Apex T-Rex',       color: '#d6d3d1', accent: '#f59e0b', scale: 2.02, powerText: '+45% DMG · Prehistoric Tyrant' },
  'mammoth':         { label: 'Ancient Mammoth',  color: '#7e22ce', accent: '#fde047', scale: 2.15, powerText: '+45% DMG · Armored Ivory Colossus' },
  'phoenix':         { label: 'Azure Phoenix',    color: '#38bdf8', accent: '#facc15', scale: 1.68, powerText: '+45% DMG · Immortal Fire Wings' },
  'eagle':           { label: 'Sky Sovereign',    color: '#f8fafc', accent: '#dc2626', scale: 1.62, powerText: '+45% DMG · Gale Raptor Wings' },
  // 12 NEW Beast Transformations
  'cerberus':        { label: 'Hellhound Cerberus', color: '#dc2626', accent: '#fb923c', scale: 1.98, powerText: '+55% DMG · Triple-Headed Inferno' },
  'griffin':         { label: 'Sovereign Griffin',  color: '#eab308', accent: '#f8fafc', scale: 1.88, powerText: '+50% DMG · Golden Gale Wings' },
  'leviathan-fruit': { label: 'Ancient Leviathan',  color: '#0284c7', accent: '#67e8f9', scale: 2.38, powerText: '+60% DMG · Glacial Sea Serpent' },
  'hydra':           { label: 'Venom Hydra',        color: '#16a34a', accent: '#a855f7', scale: 2.12, powerText: '+55% DMG · 5-Crested Acid Wyrm' },
  'sabertooth':      { label: 'Apex Sabertooth',    color: '#d97706', accent: '#fef3c7', scale: 1.85, powerText: '+48% DMG · Ivory Fang Predator' },
  'kraken':          { label: 'Dread Kraken',       color: '#6d28d9', accent: '#22d3ee', scale: 2.25, powerText: '+58% DMG · Abyssal Tentacles' },
  'solar-phoenix':   { label: 'Solar Phoenix',      color: '#f97316', accent: '#fde047', scale: 1.9,  powerText: '+55% DMG · Supernova Sun Wings' },
  'storm-garuda':    { label: 'Storm Garuda',       color: '#38bdf8', accent: '#fde047', scale: 1.84, powerText: '+50% DMG · Thunder Tempest Bird' },
  'frost-wyrm':      { label: 'Glacial Wyrm',       color: '#22d3ee', accent: '#f8fafc', scale: 2.22, powerText: '+56% DMG · Absolute Zero Dragon' },
  'obsidian-ape':    { label: 'Obsidian Titan',     color: '#3f3f46', accent: '#c084fc', scale: 2.3,  powerText: '+55% DMG · Armored King Gorilla' },
  'celestial-fox':   { label: 'Starlight Kitsune',  color: '#f472b6', accent: '#fde047', scale: 1.82, powerText: '+58% DMG · Cosmic Nine Tails' },
  'shadow-wolf':     { label: 'Fenrir Eclipse',     color: '#312e81', accent: '#38bdf8', scale: 1.92, powerText: '+52% DMG · Dark Moon Howler' },
};

function clearGroup(g: THREE.Group) {
  while (g.children.length > 0) g.remove(g.children.pop()!);
}

function makeWingPair(
  group: THREE.Group,
  primary: string,
  secondary: string,
  span: number,
  style: 'bat' | 'feather'
) {
  const mainMat = new THREE.MeshStandardMaterial({ color: primary, emissive: primary, emissiveIntensity: 0.25, roughness: 0.35, side: THREE.DoubleSide });
  const tipMat = new THREE.MeshStandardMaterial({ color: secondary, emissive: secondary, emissiveIntensity: style === 'feather' ? 0.55 : 0.32, roughness: 0.3, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.62, 2.1, -0.35);
    pivot.userData.animRole = sx < 0 ? 'wing-left' : 'wing-right';
    pivot.userData.side = sx;

    if (style === 'bat') {
      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, span, 6), tipMat);
      bone.rotation.z = sx * -1.18;
      bone.position.set(sx * span * 0.45, span * 0.2, 0);
      pivot.add(bone);

      const mem = new THREE.Mesh(new RoundedBoxGeometry(span, span * 0.55, 0.1, 2, 0.04), mainMat);
      mem.position.set(sx * span * 0.5, -0.1, -0.04);
      mem.rotation.z = sx * 0.24;
      pivot.add(mem);

      for (let f = 0; f < 3; f++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72 + f * 0.16, 5), tipMat);
        claw.position.set(sx * (span * 0.3 + f * 0.78), -span * 0.25 + f * 0.18, 0.02);
        claw.rotation.z = sx * -2.6;
        pivot.add(claw);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const len = span * (0.98 - i * 0.14);
        const feather = new THREE.Mesh(
          new RoundedBoxGeometry(len, 0.42 - i * 0.03, 0.12, 2, 0.06),
          i % 2 === 0 ? mainMat : tipMat
        );
        feather.position.set(sx * (len * 0.48), 0.52 - i * 0.34, -0.04 - i * 0.04);
        feather.rotation.z = sx * (0.38 - i * 0.2);
        pivot.add(feather);
      }
    }
    group.add(pivot);
  }
}

function makeNineTails(group: THREE.Group, baseColor: string, tipColor: string, glowColor: string, count = 9) {
  const baseMat = new THREE.MeshStandardMaterial({ color: baseColor, emissive: glowColor, emissiveIntensity: 0.38, roughness: 0.4 });
  const tipMat = new THREE.MeshStandardMaterial({ color: tipColor, emissive: glowColor, emissiveIntensity: 0.95, roughness: 0.25 });
  const fan = new THREE.Group();
  fan.position.set(0, 1.32, -0.45);
  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1 .. 1
    const tailPivot = new THREE.Group();
    tailPivot.userData.animRole = 'tail';
    tailPivot.userData.phase = i * 0.55;
    tailPivot.userData.baseRotZ = frac * 1.18;
    tailPivot.rotation.z = frac * 1.18;
    tailPivot.rotation.x = -0.38 - Math.abs(frac) * 0.2;

    const seg1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.85, 7), baseMat);
    seg1.position.y = 0.85;
    tailPivot.add(seg1);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), baseMat);
    bulb.scale.set(0.95, 1.55, 0.95);
    bulb.position.y = 1.68;
    tailPivot.add(bulb);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.27, 1.05, 7), tipMat);
    tip.position.y = 2.45;
    tip.rotation.x = 0.28;
    tailPivot.add(tip);

    fan.add(tailPivot);
  }
  group.add(fan);
}

function makeBeastEars(group: THREE.Group, outerColor: string, innerColor: string, tall = 0.72) {
  const outerMat = new THREE.MeshStandardMaterial({ color: outerColor, roughness: 0.45 });
  const innerMat = new THREE.MeshStandardMaterial({ color: innerColor, emissive: innerColor, emissiveIntensity: 0.35, roughness: 0.4 });
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.26, tall, 5), outerMat);
    ear.position.set(sx * 0.36, 3.45 + tall * 0.25, 0.04);
    ear.rotation.z = -sx * 0.24;
    group.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.14, tall * 0.68, 4), innerMat);
    inner.position.set(sx * 0.36, 3.42 + tall * 0.22, 0.14);
    inner.rotation.z = -sx * 0.24;
    group.add(inner);
  }
}

function makeClawGauntlets(group: THREE.Group, armorColor: string, clawColor: string) {
  const armorMat = new THREE.MeshStandardMaterial({ color: armorColor, roughness: 0.35, metalness: 0.45 });
  const clawMat = new THREE.MeshStandardMaterial({ color: clawColor, emissive: clawColor, emissiveIntensity: 0.55, roughness: 0.2 });
  for (const sx of [-1, 1]) {
    const fist = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.62, 0.68, 2, 0.1), armorMat);
    fist.position.set(sx * 0.84, 1.15, 0.28);
    group.add(fist);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.56, 4), clawMat);
      claw.rotation.x = Math.PI * 0.55;
      claw.position.set(sx * 0.84 + c * 0.18, 1.02, 0.72);
      group.add(claw);
    }
  }
}

function tintAvatarAll(
  rig: AvatarRig,
  bodyColor: string,
  accentColor: string,
  emissiveColor: string,
  emissiveIntensity: number,
  metalness = 0.25,
  roughness = 0.35
) {
  rig.allBodyMats.forEach((mat, idx) => {
    const isAccent = idx === 1 || idx === 3;
    mat.color.set(isAccent ? accentColor : bodyColor);
    mat.emissive.set(emissiveColor);
    mat.emissiveIntensity = isAccent ? emissiveIntensity * 1.15 : emissiveIntensity;
    mat.metalness = metalness;
    mat.roughness = roughness;
  });
}

export function applyBeastTransformation(rig: AvatarRig, fruitId: string | null, active: boolean): void {
  clearGroup(rig.beastGroup);

  if (!active || !fruitId || !BEAST_FORM_INFO[fruitId]) {
    rig.activeBeastId = null;
    rig.beastTargetScale = 1.0;
    rig.raceGroup.visible = true;
    rig.allBodyMats.forEach((mat, idx) => {
      mat.color.copy(rig.allBaseColors[idx]);
      mat.roughness = rig.allBaseRoughness[idx];
      mat.metalness = rig.allBaseMetalness[idx];
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0;
    });
    return;
  }

  const info = BEAST_FORM_INFO[fruitId];
  rig.activeBeastId = fruitId;
  rig.beastTargetScale = info.scale;
  rig.raceGroup.visible = false;

  const g = rig.beastGroup;

  if (fruitId === 'east-dragon') {
    tintAvatarAll(rig, '#15803d', '#facc15', '#16a34a', 0.42, 0.35, 0.32);
    const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.65, metalness: 0.85, roughness: 0.18 });
    const emeraldMat = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#10b981', emissiveIntensity: 0.45, roughness: 0.3 });
    // Sculpted dragon snout & mane
    const snout = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.46, 0.95, 2, 0.1), emeraldMat);
    snout.position.set(0, 2.74, 0.68);
    g.add(snout);
    // Golden branching antlers & whiskers
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 6), goldMat);
      horn.position.set(sx * 0.42, 3.68, -0.1);
      horn.rotation.z = -sx * 0.38;
      horn.rotation.x = -0.3;
      g.add(horn);
      const branch = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.65, 5), goldMat);
      branch.position.set(sx * 0.72, 3.92, -0.18);
      branch.rotation.z = -sx * 0.85;
      g.add(branch);
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.3, 5), goldMat);
      whisker.rotation.z = Math.PI / 2;
      whisker.rotation.y = sx * 0.35;
      whisker.position.set(sx * 0.72, 2.66, 0.92);
      g.add(whisker);
    }
    // Floating sacred dragon halo & segmented serpentine tail
    const orbRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 10, 32), goldMat);
    orbRing.position.set(0, 2.15, -0.78);
    orbRing.userData.animRole = 'halo';
    g.add(orbRing);
    for (let i = 0; i < 6; i++) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), goldMat);
      const a = (i / 6) * Math.PI * 2;
      orb.position.set(Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0);
      orbRing.add(orb);
    }
    const tail = new THREE.Group();
    tail.position.set(0, 1.3, -0.55);
    tail.userData.animRole = 'tail';
    tail.userData.phase = 0;
    tail.userData.baseRotZ = 0;
    for (let s = 0; s < 6; s++) {
      const seg = new THREE.Mesh(new RoundedBoxGeometry(0.55 - s * 0.05, 0.45 - s * 0.04, 0.78, 2, 0.1), s % 2 === 0 ? emeraldMat : goldMat);
      seg.position.set(0, -s * 0.06, -0.45 - s * 0.66);
      tail.add(seg);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 4), goldMat);
      fin.position.set(0, 0.35 - s * 0.04, -0.45 - s * 0.66);
      tail.add(fin);
    }
    g.add(tail);
  } else if (fruitId === 'west-dragon') {
    tintAvatarAll(rig, '#065f46', '#f97316', '#ea580c', 0.45, 0.48, 0.28);
    const hornMat = new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.7, roughness: 0.24 });
    const armorMat = new THREE.MeshStandardMaterial({ color: '#047857', metalness: 0.65, roughness: 0.25 });
    makeWingPair(g, '#059669', '#f97316', 2.9, 'bat');
    const snout = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.52, 0.92, 2, 0.12), armorMat);
    snout.position.set(0, 2.72, 0.64);
    g.add(snout);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.15, 6), hornMat);
      horn.position.set(sx * 0.48, 3.58, -0.05);
      horn.rotation.z = -sx * 0.55;
      horn.rotation.x = -0.35;
      g.add(horn);
      const pauldron = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.56, 0.96, 2, 0.12), armorMat);
      pauldron.position.set(sx * 1.05, 2.38, 0);
      g.add(pauldron);
    }
    const chestPlate = new THREE.Mesh(new RoundedBoxGeometry(1.42, 1.12, 0.34, 2, 0.08), hornMat);
    chestPlate.position.set(0, 1.82, 0.38);
    g.add(chestPlate);
    const tail = new THREE.Group();
    tail.position.set(0, 1.28, -0.5);
    tail.userData.animRole = 'tail';
    tail.userData.phase = 0.2;
    tail.userData.baseRotZ = 0;
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(new THREE.ConeGeometry(0.4 - s * 0.05, 0.95, 6), s === 4 ? hornMat : armorMat);
      seg.rotation.x = -Math.PI * 0.52;
      seg.position.set(0, 0.05 * s, -0.45 - s * 0.68);
      tail.add(seg);
    }
    g.add(tail);
  } else if (fruitId === 'kitsune') {
    tintAvatarAll(rig, '#1d4ed8', '#38bdf8', '#2563eb', 0.55, 0.22, 0.3);
    makeBeastEars(g, '#1e40af', '#7dd3fc', 0.9);
    const maskMat = new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#38bdf8', emissiveIntensity: 0.45, roughness: 0.28 });
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.82, 5), maskMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 2.7, 0.68);
    g.add(snout);
    makeNineTails(g, '#1d4ed8', '#e0f2fe', '#38bdf8', 9);
  } else if (fruitId === 'crimson-kitsune') {
    tintAvatarAll(rig, '#f8fafc', '#dc2626', '#ef4444', 0.48, 0.2, 0.32);
    makeBeastEars(g, '#f8fafc', '#ef4444', 0.92);
    const maskMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#ef4444', emissiveIntensity: 0.42, roughness: 0.28 });
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.82, 5), maskMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 2.7, 0.68);
    g.add(snout);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.16, 8, 18), new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#f97316', emissiveIntensity: 0.7 }));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 2.34;
    g.add(collar);
    makeNineTails(g, '#f8fafc', '#ef4444', '#fb923c', 9);
  } else if (fruitId === 'leopard') {
    tintAvatarAll(rig, '#ea580c', '#fde047', '#f97316', 0.32, 0.18, 0.42);
    makeBeastEars(g, '#f97316', '#fde047', 0.56);
    makeClawGauntlets(g, '#18181b', '#fde047');
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 0.8), stripeMat);
      st.position.set(0, 1.45 + i * 0.34, 0);
      g.add(st);
    }
    const snout = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.4, 0.58, 2, 0.1), new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.45 }));
    snout.position.set(0, 2.66, 0.58);
    g.add(snout);
    const tail = new THREE.Group();
    tail.position.set(0, 1.24, -0.48);
    tail.userData.animRole = 'tail';
    tail.userData.phase = 0.5;
    tail.userData.baseRotZ = 0;
    const tMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 2.6, 8), new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.25 }));
    tMesh.rotation.x = -Math.PI * 0.38;
    tMesh.position.set(0, 0.55, -1.1);
    tail.add(tMesh);
    g.add(tail);
  } else if (fruitId === 'wolf') {
    tintAvatarAll(rig, '#475569', '#a855f7', '#7c3aed', 0.42, 0.2, 0.48);
    makeBeastEars(g, '#334155', '#c084fc', 0.86);
    makeClawGauntlets(g, '#1e1b4b', '#c084fc');
    const mane = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.28, 8, 16), new THREE.MeshStandardMaterial({ color: '#334155', emissive: '#9333ea', emissiveIntensity: 0.28 }));
    mane.rotation.x = Math.PI / 2;
    mane.position.y = 2.38;
    g.add(mane);
    const snout = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.42, 0.9, 2, 0.08), new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5 }));
    snout.position.set(0, 2.7, 0.66);
    g.add(snout);
    const tail = new THREE.Group();
    tail.position.set(0, 1.28, -0.5);
    tail.userData.animRole = 'tail';
    tail.userData.phase = 0.8;
    tail.userData.baseRotZ = 0;
    const tBulb = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.15, 7), new THREE.MeshStandardMaterial({ color: '#64748b', emissive: '#9333ea', emissiveIntensity: 0.35 }));
    tBulb.rotation.x = -Math.PI * 0.4;
    tBulb.position.set(0, 0.32, -1.0);
    tail.add(tBulb);
    g.add(tail);
  } else if (fruitId === 'buddha') {
    tintAvatarAll(rig, '#facc15', '#f59e0b', '#fbbf24', 0.78, 0.92, 0.14);
    const goldMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 1.05, metalness: 0.9, roughness: 0.12 });
    const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.1, 12, 36), goldMat);
    outerHalo.position.set(0, 2.85, -0.62);
    outerHalo.userData.animRole = 'halo';
    g.add(outerHalo);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), goldMat);
      bead.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0);
      outerHalo.add(bead);
    }
    const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 10, 28), goldMat);
    innerHalo.position.set(0, 2.85, -0.58);
    g.add(innerHalo);
  } else if (fruitId === 'yeti') {
    tintAvatarAll(rig, '#e0f2fe', '#38bdf8', '#7dd3fc', 0.4, 0.12, 0.62);
    const furMat = new THREE.MeshStandardMaterial({ color: '#f0f9ff', emissive: '#bae6fd', emissiveIntensity: 0.25, roughness: 0.85 });
    const iceMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.65, roughness: 0.18, metalness: 0.4 });
    // Huge broad frost shoulders & ice fists
    for (const sx of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.76, 10, 8), furMat);
      sh.scale.set(1.15, 0.9, 1.0);
      sh.position.set(sx * 1.02, 2.28, 0);
      g.add(sh);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.95, 6), iceMat);
      horn.position.set(sx * 0.5, 3.48, 0.08);
      horn.rotation.z = -sx * 0.62;
      horn.rotation.x = 0.22;
      g.add(horn);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 5), iceMat);
      spike.position.set(sx * 1.28, 2.82, -0.1);
      spike.rotation.z = -sx * 0.45;
      g.add(spike);
    }
    makeClawGauntlets(g, '#bae6fd', '#38bdf8');
  } else if (fruitId === 't-rex') {
    tintAvatarAll(rig, '#e7e5e4', '#78350f', '#f59e0b', 0.22, 0.2, 0.55);
    const boneMat = new THREE.MeshStandardMaterial({ color: '#f5f5f4', roughness: 0.5 });
    const scaleMat = new THREE.MeshStandardMaterial({ color: '#78350f', emissive: '#b45309', emissiveIntensity: 0.25, roughness: 0.48 });
    const teethMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    // Massive sculpted T-Rex jaw & teeth
    const upperJaw = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.58, 1.35, 2, 0.12), boneMat);
    upperJaw.position.set(0, 2.94, 0.72);
    g.add(upperJaw);
    const lowerJaw = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.32, 1.15, 2, 0.08), scaleMat);
    lowerJaw.position.set(0, 2.48, 0.64);
    lowerJaw.rotation.x = 0.18;
    g.add(lowerJaw);
    for (let t = -2; t <= 2; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), teethMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(t * 0.16, 2.62, 1.18);
      g.add(tooth);
    }
    // Dorsal spine ridge + thick sweeping tail
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.58, 4), scaleMat);
      sp.position.set(0, 2.3 - i * 0.32, -0.45 - i * 0.04);
      sp.rotation.x = -0.8;
      g.add(sp);
    }
    const tail = new THREE.Group();
    tail.position.set(0, 1.28, -0.55);
    tail.userData.animRole = 'tail';
    tail.userData.phase = 0;
    tail.userData.baseRotZ = 0;
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(new RoundedBoxGeometry(0.76 - s * 0.12, 0.62 - s * 0.1, 0.85, 2, 0.12), s % 2 === 0 ? boneMat : scaleMat);
      seg.position.set(0, -s * 0.08, -0.52 - s * 0.68);
      tail.add(seg);
    }
    g.add(tail);
  } else if (fruitId === 'mammoth') {
    tintAvatarAll(rig, '#581c87', '#fbbf24', '#7e22ce', 0.36, 0.32, 0.45);
    const ivoryMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.2, roughness: 0.32 });
    const armorMat = new THREE.MeshStandardMaterial({ color: '#3b0764', metalness: 0.55, roughness: 0.3 });
    // Iconic curved tusks & curling trunk
    for (const sx of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.19, 1.95, 7), ivoryMat);
      tusk.rotation.x = Math.PI * 0.42;
      tusk.rotation.z = -sx * 0.22;
      tusk.position.set(sx * 0.46, 2.38, 1.12);
      g.add(tusk);
      const ear = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.95, 0.18, 2, 0.1), armorMat);
      ear.position.set(sx * 0.88, 2.75, -0.08);
      ear.rotation.y = sx * 0.35;
      g.add(ear);
    }
    for (let s = 0; s < 4; s++) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 - s * 0.03, 0.27 - s * 0.03, 0.48, 8), armorMat);
      trunk.rotation.x = Math.PI * 0.3 + s * 0.28;
      trunk.position.set(0, 2.58 - s * 0.32, 0.72 + s * 0.18);
      g.add(trunk);
    }
    const crown = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.45, 1.05, 2, 0.1), ivoryMat);
    crown.position.set(0, 2.36, 0.02);
    g.add(crown);
  } else if (fruitId === 'phoenix') {
    tintAvatarAll(rig, '#2563eb', '#fbbf24', '#38bdf8', 0.68, 0.25, 0.24);
    makeWingPair(g, '#38bdf8', '#fde047', 3.1, 'feather');
    const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#fbbf24', emissiveIntensity: 0.75, roughness: 0.2 });
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.68, 5), goldMat);
    beak.rotation.x = Math.PI * 0.55;
    beak.position.set(0, 2.72, 0.72);
    g.add(beak);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 5), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#facc15', emissiveIntensity: 0.85 }));
    crest.position.set(0, 3.65, -0.05);
    crest.rotation.x = -0.35;
    g.add(crest);
    makeNineTails(g, '#38bdf8', '#fde047', '#38bdf8', 3);
  } else if (fruitId === 'eagle') {
    tintAvatarAll(rig, '#f8fafc', '#b91c1c', '#fca5a5', 0.24, 0.15, 0.44);
    makeWingPair(g, '#f8fafc', '#dc2626', 2.85, 'feather');
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.64, 5), new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3 }));
    beak.rotation.x = Math.PI * 0.55;
    beak.position.set(0, 2.72, 0.68);
    g.add(beak);
    makeNineTails(g, '#f8fafc', '#b91c1c', '#ef4444', 5);
  } else if (fruitId === 'cerberus') {
    tintAvatarAll(rig, '#7f1d1d', '#991b1b', '#f97316', 0.4, 0.22, 0.4);
    const headMat = new THREE.MeshStandardMaterial({ color: '#991b1b', emissive: '#ef4444', emissiveIntensity: 0.35, roughness: 0.35 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
    for (const sx of [-1.05, 1.05]) {
      const h = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.72, 0.9, 2, 0.12), headMat);
      h.position.set(sx, 2.55, 0.48);
      g.add(h);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), eyeMat);
      eye.position.set(sx, 2.65, 0.94);
      g.add(eye);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 6), new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 0.6 }));
      horn.position.set(sx * 1.15, 3.15, 0.38);
      g.add(horn);
    }
    makeNineTails(g, '#7f1d1d', '#f97316', '#ef4444', 3);
  } else if (fruitId === 'griffin') {
    tintAvatarAll(rig, '#eab308', '#ca8a04', '#fef08a', 0.34, 0.26, 0.36);
    makeWingPair(g, '#facc15', '#f8fafc', 3.4, 'feather');
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.78, 5), new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.5 }));
    beak.rotation.x = Math.PI * 0.55;
    beak.position.set(0, 2.75, 0.74);
    g.add(beak);
    makeNineTails(g, '#eab308', '#fef08a', '#facc15', 5);
  } else if (fruitId === 'leviathan-fruit') {
    tintAvatarAll(rig, '#0369a1', '#075985', '#67e8f9', 0.52, 0.3, 0.25);
    makeWingPair(g, '#0284c7', '#a5f3fc', 3.6, 'bat');
    const crownMat = new THREE.MeshStandardMaterial({ color: '#67e8f9', emissive: '#22d3ee', emissiveIntensity: 0.95, roughness: 0.15 });
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.05 - Math.abs(i) * 0.16, 6), crownMat);
      spike.position.set(i * 0.32, 3.45 + (i === 0 ? 0.35 : 0), -0.05);
      spike.rotation.z = -i * 0.22;
      g.add(spike);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.12, 10, 32), crownMat);
    halo.position.set(0, 2.1, -0.75);
    halo.userData.animRole = 'halo';
    g.add(halo);
    makeNineTails(g, '#0284c7', '#a5f3fc', '#38bdf8', 7);
  } else if (fruitId === 'hydra') {
    tintAvatarAll(rig, '#15803d', '#166534', '#a855f7', 0.36, 0.24, 0.38);
    const neckMat = new THREE.MeshStandardMaterial({ color: '#16a34a', emissive: '#22c55e', emissiveIntensity: 0.25 });
    const crestMat = new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: '#c084fc', emissiveIntensity: 0.85 });
    for (const sx of [-1.25, -0.68, 0.68, 1.25]) {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.45, 7), neckMat);
      neck.position.set(sx, 2.65, 0.12);
      neck.rotation.z = -sx * 0.42;
      g.add(neck);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 6), crestMat);
      crest.position.set(sx * 1.25, 3.32, 0.36);
      crest.rotation.x = Math.PI * 0.42;
      g.add(crest);
    }
    makeNineTails(g, '#16a34a', '#a855f7', '#4ade80', 5);
  } else if (fruitId === 'sabertooth') {
    tintAvatarAll(rig, '#d97706', '#b45309', '#fde68a', 0.28, 0.15, 0.42);
    const tuskMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.22 });
    for (const sx of [-0.34, 0.34]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.88, 6), tuskMat);
      fang.position.set(sx, 2.38, 0.62);
      fang.rotation.x = Math.PI;
      g.add(fang);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.56, 5), new THREE.MeshStandardMaterial({ color: '#d97706' }));
      ear.position.set(sx * 1.35, 3.42, 0.08);
      g.add(ear);
    }
    makeNineTails(g, '#d97706', '#fef3c7', '#fbbf24', 3);
  } else if (fruitId === 'kraken') {
    tintAvatarAll(rig, '#4c1d95', '#3b0764', '#22d3ee', 0.42, 0.28, 0.35);
    makeNineTails(g, '#6d28d9', '#22d3ee', '#8b5cf6', 9);
    const dome = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: '#5b21b6', emissive: '#22d3ee', emissiveIntensity: 0.35 })
    );
    dome.position.set(0, 3.65, -0.05);
    g.add(dome);
  } else if (fruitId === 'solar-phoenix') {
    tintAvatarAll(rig, '#ea580c', '#c2410c', '#fde047', 0.5, 0.25, 0.3);
    makeWingPair(g, '#f97316', '#fde047', 3.65, 'feather');
    const sun = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.14, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    sun.position.set(0, 2.4, -0.65);
    sun.userData.animRole = 'halo';
    g.add(sun);
    makeNineTails(g, '#f97316', '#fef08a', '#fb923c', 7);
  } else if (fruitId === 'storm-garuda') {
    tintAvatarAll(rig, '#0284c7', '#0369a1', '#fde047', 0.42, 0.28, 0.34);
    makeWingPair(g, '#38bdf8', '#fde047', 3.45, 'feather');
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.11, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    halo.position.set(0, 2.45, -0.6);
    halo.userData.animRole = 'halo';
    g.add(halo);
    makeNineTails(g, '#38bdf8', '#fde047', '#0ea5e9', 5);
  } else if (fruitId === 'frost-wyrm') {
    tintAvatarAll(rig, '#0891b2', '#164e63', '#e0f2fe', 0.48, 0.35, 0.22);
    makeWingPair(g, '#22d3ee', '#f8fafc', 3.55, 'bat');
    for (const sx of [-0.52, 0.52]) {
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 1.35, 6),
        new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#67e8f9', emissiveIntensity: 0.75 })
      );
      horn.position.set(sx, 3.65, -0.05);
      horn.rotation.z = -sx * 0.55;
      g.add(horn);
    }
    makeNineTails(g, '#06b6d4', '#f8fafc', '#67e8f9', 7);
  } else if (fruitId === 'obsidian-ape') {
    tintAvatarAll(rig, '#27272a', '#09090b', '#c084fc', 0.36, 0.45, 0.3);
    const padMat = new THREE.MeshStandardMaterial({ color: '#18181b', emissive: '#a855f7', emissiveIntensity: 0.55, metalness: 0.65 });
    for (const sx of [-1.05, 1.05]) {
      const pauldron = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.85, 0.95, 2, 0.14), padMat);
      pauldron.position.set(sx, 2.38, 0);
      g.add(pauldron);
    }
  } else if (fruitId === 'celestial-fox') {
    tintAvatarAll(rig, '#f472b6', '#db2777', '#fde047', 0.46, 0.22, 0.3);
    makeNineTails(g, '#f472b6', '#fef08a', '#f9a8d4', 9);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.1, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    ring.position.set(0, 2.4, -0.65);
    ring.userData.animRole = 'halo';
    g.add(ring);
  } else if (fruitId === 'shadow-wolf') {
    tintAvatarAll(rig, '#1e1b4b', '#0f172a', '#38bdf8', 0.45, 0.28, 0.34);
    for (const sx of [-0.45, 0.45]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.82, 5), new THREE.MeshStandardMaterial({ color: '#312e81', emissive: '#38bdf8', emissiveIntensity: 0.5 }));
      ear.position.set(sx, 3.5, 0.08);
      ear.rotation.z = -sx * 0.25;
      g.add(ear);
    }
    makeNineTails(g, '#1e1b4b', '#7dd3fc', '#38bdf8', 5);
  }
}

export function animateBeastTransformation(rig: AvatarRig, t: number): void {
  if (!rig.activeBeastId) return;
  rig.beastGroup.traverse((obj) => {
    const role = obj.userData?.animRole;
    if (role === 'wing-left' || role === 'wing-right') {
      const side = (obj.userData.side as number) ?? 1;
      obj.rotation.y = side * (0.28 + Math.sin(t * 7.2) * 0.52);
      obj.rotation.z = side * (0.08 + Math.cos(t * 7.2) * 0.14);
    } else if (role === 'tail') {
      const phase = (obj.userData.phase as number) ?? 0;
      const baseZ = (obj.userData.baseRotZ as number) ?? 0;
      obj.rotation.z = baseZ + Math.sin(t * 4.4 + phase) * 0.16;
      obj.rotation.y = Math.cos(t * 3.1 + phase) * 0.14;
    } else if (role === 'halo') {
      obj.rotation.z = t * 1.4;
    }
  });
}

export function applyRaceTraits(raceGroup: THREE.Group, race: RaceId): void {
  while (raceGroup.children.length > 0) raceGroup.remove(raceGroup.children.pop()!);

  if (race === 'shark') {
    const finMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.3, metalness: 0.25 });
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.05, 5), finMat);
    fin.position.set(0, 1.9, -0.62);
    fin.rotation.x = -0.58;
    raceGroup.add(fin);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.36), finMat);
      side.position.set(sx * 0.68, 1.78, -0.3);
      side.rotation.y = sx * 0.42;
      raceGroup.add(side);
    }
  } else if (race === 'angel') {
    const wingMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#fef08a', emissiveIntensity: 0.3, roughness: 0.45 });
    for (const sx of [-1, 1]) {
      const w1 = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.65, 0.14, 2, 0.06), wingMat);
      w1.position.set(sx * 1.05, 2.15, -0.48);
      w1.rotation.z = sx * 0.35;
      w1.rotation.y = -sx * 0.25;
      raceGroup.add(w1);
      const w2 = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.45, 0.12, 2, 0.05), wingMat);
      w2.position.set(sx * 0.92, 1.7, -0.52);
      w2.rotation.z = sx * 0.18;
      raceGroup.add(w2);
    }
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.06, 10, 26),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#fde047', emissiveIntensity: 1.0 })
    );
    halo.position.y = 3.68;
    halo.rotation.x = Math.PI / 2;
    raceGroup.add(halo);
  } else if (race === 'rabbit') {
    const earMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
    const innerMat = new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.55 });
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new RoundedBoxGeometry(0.24, 1.02, 0.18, 2, 0.07), earMat);
      ear.position.set(sx * 0.28, 3.68, 0.02);
      ear.rotation.z = -sx * 0.2;
      raceGroup.add(ear);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.19), innerMat);
      inner.position.set(sx * 0.28, 3.68, 0.03);
      inner.rotation.z = -sx * 0.2;
      raceGroup.add(inner);
    }
  } else if (race === 'cyborg') {
    const visor = new THREE.Mesh(
      new RoundedBoxGeometry(0.98, 0.24, 0.24, 2, 0.05),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.1, metalness: 0.88, roughness: 0.12 })
    );
    visor.position.set(0, 2.78, 0.43);
    raceGroup.add(visor);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14),
      new THREE.MeshStandardMaterial({ color: '#e879f9', emissive: '#c026d3', emissiveIntensity: 1.0 })
    );
    core.position.set(0, 1.82, 0.38);
    core.rotation.x = Math.PI / 2;
    raceGroup.add(core);
  } else if (race === 'ghoul') {
    const hornMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', emissiveIntensity: 0.6, roughness: 0.26 });
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 6), hornMat);
      horn.position.set(sx * 0.44, 3.48, 0.1);
      horn.rotation.z = -sx * 0.52;
      horn.rotation.x = 0.25;
      raceGroup.add(horn);
    }
  } else if (race === 'draco') {
    const wingMat = new THREE.MeshStandardMaterial({ color: '#16a34a', emissive: '#facc15', emissiveIntensity: 0.32, side: THREE.DoubleSide });
    const hornMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.65, metalness: 0.5 });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.85, 0.12, 2, 0.05), wingMat);
      wing.position.set(sx * 1.15, 2.15, -0.5);
      wing.rotation.z = sx * 0.4;
      wing.rotation.y = -sx * 0.28;
      raceGroup.add(wing);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.92, 6), hornMat);
      horn.position.set(sx * 0.46, 3.56, 0.05);
      horn.rotation.z = -sx * 0.58;
      raceGroup.add(horn);
    }
  } else if (race === 'oni') {
    const hornMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#fde047', emissiveIntensity: 0.45, roughness: 0.2 });
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.08, 6), hornMat);
      horn.position.set(sx * 0.42, 3.65, 0.22);
      horn.rotation.z = -sx * 0.35;
      horn.rotation.x = 0.38;
      raceGroup.add(horn);
    }
  } else if (race === 'leviathan') {
    const finMat = new THREE.MeshStandardMaterial({ color: '#0284c7', emissive: '#67e8f9', emissiveIntensity: 0.65, roughness: 0.18 });
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 22), finMat);
    crown.position.y = 3.58;
    crown.rotation.x = Math.PI / 2;
    raceGroup.add(crown);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.25, 5), finMat);
    fin.position.set(0, 2.0, -0.66);
    fin.rotation.x = -0.55;
    raceGroup.add(fin);
  } else if (race === 'celestial') {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#38bdf8', emissiveIntensity: 0.8 });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.72, 0.12, 2, 0.06), goldMat);
      wing.position.set(sx * 1.18, 2.2, -0.5);
      wing.rotation.z = sx * 0.36;
      raceGroup.add(wing);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 28), goldMat);
    halo.position.y = 3.85;
    halo.rotation.x = Math.PI / 2;
    raceGroup.add(halo);
  } else if (race === 'vampire') {
    const batMat = new THREE.MeshStandardMaterial({ color: '#881337', emissive: '#f43f5e', emissiveIntensity: 0.35, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.78, 0.1, 2, 0.04), batMat);
      wing.position.set(sx * 1.08, 2.08, -0.48);
      wing.rotation.z = sx * 0.25;
      raceGroup.add(wing);
    }
  } else if (race === 'titan') {
    const armorMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#b45309', emissiveIntensity: 0.3, metalness: 0.78, roughness: 0.22 });
    for (const sx of [-1, 1]) {
      const pad = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.56, 0.68, 2, 0.1), armorMat);
      pad.position.set(sx * 0.92, 2.26, 0);
      raceGroup.add(pad);
    }
  }
}

// ── Upgraded Detailed Ship Builder ──────────────────────────────────────────

export interface BoatMeshObj {
  group: THREE.Group;
  sail: THREE.Mesh;
  wake: THREE.Mesh;
}

export function buildBoatMesh(boat: BoatDef, maxAniso: number): BoatMeshObj {
  const group = new THREE.Group();
  const s = boat.size;
  const plankTex = createPlankTexture(boat.hullColor, maxAniso);
  const sailTex = createSailTexture(boat.sailColor, boat.lanternColor, maxAniso);

  const hullMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.62, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: boat.trimColor, roughness: 0.28, metalness: 0.78 });
  const sailMat = new THREE.MeshStandardMaterial({ map: sailTex, roughness: 0.72, side: THREE.DoubleSide });

  // Sculpted beveled hull + tapered bow
  const hull = new THREE.Mesh(new RoundedBoxGeometry(3.6, 1.45, 7.6, 3, 0.32), hullMat);
  hull.position.y = 0.42;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.55, 3.8, 5), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 5;
  bow.position.set(0, 0.45, 5.4);
  bow.castShadow = true;
  group.add(bow);

  // Gunwales, gold trim rails, cannon ports
  const portMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.35 });
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.56, 7.6, 2, 0.06), trimMat);
    rail.position.set(sx * 1.72, 1.24, 0);
    group.add(rail);
    for (const cz of [-1.2, 0.6, 2.2]) {
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.55, 8), portMat);
      cannon.rotation.z = Math.PI / 2;
      cannon.position.set(sx * 1.85, 0.85, cz);
      group.add(cannon);
    }
  }

  // Raised stern captain's cabin with glowing windows
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(3.45, 1.45, 2.4, 2, 0.14), hullMat);
  cabin.position.set(0, 1.45, -2.55);
  cabin.castShadow = true;
  group.add(cabin);
  const winMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  for (const wx of [-0.9, 0, 0.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.1), winMat);
    win.position.set(wx, 1.5, -3.76);
    group.add(win);
  }

  // Bowsprit + golden figurehead sphere
  const sprit = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 3.8, 8), trimMat);
  sprit.rotation.x = Math.PI * 0.43;
  sprit.position.set(0, 1.38, 5.8);
  group.add(sprit);

  // Mast + crow's nest + curved striped sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 8.2, 10), hullMat);
  mast.position.set(0, 4.4, 0.45);
  mast.castShadow = true;
  group.add(mast);

  const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 0.55, 10), trimMat);
  nest.position.set(0, 7.1, 0.45);
  group.add(nest);

  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.8, 8), trimMat);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 6.55, 0.85);
  group.add(yard);

  const sailGeo = new THREE.PlaneGeometry(5.2, 4.4, 10, 8);
  const pos = sailGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.cos((y / 2.4) * Math.PI * 0.5) * Math.cos((x / 3.0) * Math.PI * 0.4) * 0.88);
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0, 4.35, 0.85);
  sail.castShadow = true;
  group.add(sail);

  // Mast peak pennant flag
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.72, 1.85),
    new THREE.MeshStandardMaterial({ color: boat.lanternColor, emissive: boat.lanternColor, emissiveIntensity: 0.55 })
  );
  flag.position.set(0, 8.35, -0.45);
  group.add(flag);

  // Stern lanterns
  const lMat = new THREE.MeshStandardMaterial({ color: boat.lanternColor, emissive: boat.lanternColor, emissiveIntensity: 1.35 });
  for (const sx of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), lMat);
    lamp.position.set(sx * 1.5, 2.55, -3.55);
    group.add(lamp);
  }

  // Trailing white V-wake foam
  const wake = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 5.2, 22),
    new THREE.MeshBasicMaterial({ color: '#f0f9ff', transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.08, -2.9);
  group.add(wake);

  group.scale.setScalar(s);
  return { group, sail, wake };
}

// ── Roaring 3D Sea Beast (Open Ocean World Boss!) ───────────────────────────

export function buildSeaBeastMesh(): THREE.Group {
  const g = new THREE.Group();
  const scaleMat = new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.34, metalness: 0.32, emissive: '#075985', emissiveIntensity: 0.25 });
  const spineMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.8 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fde047' });

  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(2.4 - i * 0.16, 12, 10), scaleMat);
    seg.position.set(0, 2.0 + i * 2.5, -Math.sin(i * 0.5) * 2.2);
    g.add(seg);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 4), spineMat);
    fin.position.set(0, 2.6 + i * 2.5, -Math.sin(i * 0.5) * 2.2 - 1.8);
    fin.rotation.x = -0.9;
    g.add(fin);
  }
  const head = new THREE.Mesh(new RoundedBoxGeometry(4.2, 3.2, 5.2, 3, 0.65), scaleMat);
  head.position.set(0, 16.5, 1.8);
  g.add(head);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), eyeMat);
    eye.position.set(sx * 1.4, 17.2, 4.1);
    g.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.6, 6), spineMat);
    horn.position.set(sx * 1.6, 19.2, 0.5);
    horn.rotation.z = -sx * 0.4;
    g.add(horn);
  }
  const splash = new THREE.Mesh(
    new THREE.RingGeometry(4.5, 9.5, 28),
    new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
  );
  splash.rotation.x = -Math.PI / 2;
  splash.position.y = 0.2;
  g.add(splash);
  return g;
}

// ── Treasure Chest ──────────────────────────────────────────────────────────

export function buildTreasureChest(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#6b3416', roughness: 0.6 });
  const gold = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.14, emissive: '#ca8a04', emissiveIntensity: 0.42 });

  const base = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.95, 1.2, 2, 0.08), wood);
  base.position.y = 0.48;
  base.castShadow = true;
  g.add(base);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.75, 12, 1, false, 0, Math.PI), wood);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.94;
  g.add(lid);
  for (const sx of [-0.56, 0.56]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.22, 1.28), gold);
    band.position.set(sx, 0.62, 0);
    g.add(band);
  }
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.2), gold);
  clasp.position.set(0, 0.88, 0.62);
  g.add(clasp);
  return g;
}

// ── Rich Composite Props: Market Stalls, Cottages, Windmill, Palm & Pine ────

function buildMarketStall(stripeColor: string): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#7c4a26', roughness: 0.78 });
  const awningA = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.62 });
  const awningB = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });

  const counter = new THREE.Mesh(new RoundedBoxGeometry(4.4, 1.15, 1.5, 2, 0.08), wood);
  counter.position.set(0, 0.58, 0);
  counter.castShadow = true;
  g.add(counter);
  for (const sx of [-2.0, 2.0]) {
    for (const sz of [-0.6, 0.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.6, 6), wood);
      post.position.set(sx, 1.8, sz);
      g.add(post);
    }
  }
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 2.8), i % 2 === 0 ? awningA : awningB);
    stripe.position.set(-1.84 + i * 0.92, 3.62, 0);
    stripe.rotation.x = 0.22;
    g.add(stripe);
  }
  return g;
}

function buildCottage(roofColor: string, hasWindmill = false): { group: THREE.Group; blades?: THREE.Group } {
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
  const trim = new THREE.MeshStandardMaterial({ color: '#6b3416', roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.58 });
  const winMat = new THREE.MeshBasicMaterial({ color: '#fde047' });

  const body = new THREE.Mesh(new RoundedBoxGeometry(8.2, 6.2, 7.2, 2, 0.14), wall);
  body.position.y = 3.1;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.0, 4.6, 4), roofMat);
  roof.position.y = 8.4;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  // Door + glowing windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.9, 0.2), trim);
  door.position.set(0, 1.45, 3.62);
  g.add(door);
  for (const sx of [-2.4, 2.4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.2), winMat);
    win.position.set(sx, 3.5, 3.62);
    g.add(win);
  }

  let blades: THREE.Group | undefined;
  if (hasWindmill) {
    blades = new THREE.Group();
    blades.position.set(0, 6.2, 4.1);
    const sailMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.75 });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.4, 0.22), trim);
      spar.position.y = 3.2;
      arm.add(spar);
      const canvas = new THREE.Mesh(new THREE.BoxGeometry(1.35, 4.8, 0.08), sailMat);
      canvas.position.set(0.7, 3.5, 0.05);
      arm.add(canvas);
      blades.add(arm);
    }
    g.add(blades);
  }
  return { group: g, blades };
}

function buildPalmTree(height = 9.0): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2ea043', roughness: 0.56 });
  const nutMat = new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.78 });

  let cx = 0;
  let cy = 0;
  for (let i = 0; i < 5; i++) {
    const segH = height / 5;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.28 - i * 0.03, 0.44 - i * 0.04, segH + 0.25, 8), trunkMat);
    seg.position.set(cx, cy + segH * 0.5, 0);
    seg.rotation.z = -0.15 + i * 0.04;
    seg.castShadow = true;
    g.add(seg);
    cx += 0.25;
    cy += segH * 0.94;
  }
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 7), nutMat);
    nut.position.set(cx + Math.cos(a) * 0.36, cy - 0.15, Math.sin(a) * 0.36);
    g.add(nut);
  }
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.18, 4.6, 2, 0.06), leafMat);
    frond.position.set(cx + Math.sin(angle) * 2.05, cy + 0.18, Math.cos(angle) * 2.05);
    frond.rotation.y = angle;
    frond.rotation.x = 0.3;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

function buildPineTree(snowy = false): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.52, 3.4, 7),
    new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 })
  );
  trunk.position.y = 1.7;
  g.add(trunk);
  const mat = new THREE.MeshStandardMaterial({ color: snowy ? '#e0f2fe' : '#1b6d29', roughness: 0.68 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4 - i * 0.72, 3.6, 8), mat);
    cone.position.y = 3.4 + i * 2.15;
    cone.castShadow = true;
    g.add(cone);
  }
  return g;
}

// Displace cylinder radius vertices smoothly for organic coastal cliff geometry
function makeOrganicCliff(topR: number, botR: number, height: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topR, botR, height, 28, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.1) {
      const ang = Math.atan2(z, x);
      const jitter = 1 + Math.sin(ang * 5 + seed) * 0.065 + Math.cos(ang * 8 - seed * 1.4) * 0.04;
      pos.setX(i, x * jitter);
      pos.setZ(i, z * jitter);
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

// ── Complete Upgraded First Sea Island Builder ──────────────────────────────

export function buildIslandMesh(island: IslandDef, maxAniso: number): {
  group: THREE.Group;
  dockTipWorld: THREE.Vector3;
  spinners: THREE.Object3D[];
  foamRing?: THREE.Mesh;
  npcSpots: {
    quest: THREE.Vector3;
    fruitDealer?: THREE.Vector3;
    boatDealer?: THREE.Vector3;
    raceDealer?: THREE.Vector3;
    swordDealer?: THREE.Vector3;
    styleTeacher?: THREE.Vector3;
    chest: THREE.Vector3;
  };
} {
  const group = new THREE.Group();
  group.position.set(island.x, 0, island.z);
  const spinners: THREE.Object3D[] = [];
  let foamRing: THREE.Mesh | undefined;

  const texStyle =
    island.theme === 'desert' || island.theme === 'colosseum'
      ? 'sand'
      : island.theme === 'frozen'
      ? 'snow'
      : island.theme === 'magma'
      ? 'magma'
      : island.theme === 'marine'
      ? 'stone'
      : island.theme === 'sky'
      ? 'cloud'
      : 'grass';

  const topTex = createGroundTexture(island.groundColor, island.accentColor, texStyle, maxAniso);
  const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.8, metalness: 0.04 });
  const beachMat = new THREE.MeshStandardMaterial({ color: island.beachColor, roughness: 0.9, metalness: 0.02 });
  const cliffMat = new THREE.MeshStandardMaterial({ color: island.cliffColor, roughness: 0.88, metalness: 0.06 });
  const seed = island.x * 0.13 + island.z * 0.07;

  if (island.theme === 'sky') {
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.88 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(10 + (i % 3) * 3.8, 10, 8), cloudMat);
      puff.position.set(Math.cos(a) * (island.radius * 0.65), island.y - 3.6, Math.sin(a) * (island.radius * 0.65));
      puff.scale.y = 0.56;
      group.add(puff);
    }
    const core = new THREE.Mesh(makeOrganicCliff(island.radius, island.radius * 0.72, 4.5, seed), cloudMat);
    core.position.y = island.y - 2.3;
    group.add(core);
  } else {
    // Organic submerged sandy cove skirt + rocky cliff strata
    const beach = new THREE.Mesh(makeOrganicCliff(island.radius * 1.07, island.radius * 1.32, island.y + 4.8, seed), beachMat);
    beach.position.y = (island.y - 4.8) * 0.5;
    beach.receiveShadow = true;
    group.add(beach);

    const cliff = new THREE.Mesh(makeOrganicCliff(island.radius * 0.95, island.radius * 1.02, island.y + 0.4, seed + 1.2), cliffMat);
    cliff.position.y = (island.y + 0.4) * 0.5;
    cliff.receiveShadow = true;
    group.add(cliff);

    // Animated white ocean shoreline foam lapping around every island!
    foamRing = new THREE.Mesh(
      new THREE.RingGeometry(island.radius * 1.12, island.radius * 1.26, 40),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.y = 0.14;
    group.add(foamRing);
  }

  // Playable plateau surface
  const plateau = new THREE.Mesh(makeOrganicCliff(island.radius * 0.93, island.radius * 0.94, 0.56, seed + 1.2), topMat);
  plateau.position.y = island.y - 0.16;
  plateau.receiveShadow = true;
  group.add(plateau);

  // Island Banner hovering high
  const banner = createLabelSprite(island.name, island.levelRange, island.accentColor);
  banner.position.set(0, island.y + 24, 0);
  banner.scale.set(18, 6.2, 1);
  group.add(banner);

  // Wooden Dock + Lanterns + Ramp Stairs
  const dockDir = new THREE.Vector3(Math.cos(island.dockAngle), 0, Math.sin(island.dockAngle));
  const dockStartDist = island.radius * 0.9;
  const dockLen = island.theme === 'sky' ? 12 : 17;
  const dockGroup = new THREE.Group();
  dockGroup.position.set(dockDir.x * dockStartDist, island.theme === 'sky' ? island.y - 0.1 : 1.1, dockDir.z * dockStartDist);
  dockGroup.rotation.y = Math.atan2(dockDir.x, dockDir.z);

  const plankMat = new THREE.MeshStandardMaterial({ map: createPlankTexture('#855129', maxAniso), roughness: 0.72 });
  const deck = new THREE.Mesh(new RoundedBoxGeometry(7.6, 0.58, dockLen, 2, 0.08), plankMat);
  deck.position.z = dockLen * 0.5;
  deck.receiveShadow = true;
  deck.castShadow = true;
  dockGroup.add(deck);

  for (const sx of [-3.2, 3.2]) {
    for (const sz of [2, dockLen * 0.5, dockLen - 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.6, 8), plankMat);
      post.position.set(sx, -1.2, sz);
      dockGroup.add(post);
    }
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 1.2 })
    );
    lamp.position.set(sx, 1.48, dockLen - 1.2);
    dockGroup.add(lamp);
  }
  group.add(dockGroup);

  const dockTipWorld = new THREE.Vector3(
    island.x + dockDir.x * (dockStartDist + dockLen + 7.5),
    0,
    island.z + dockDir.z * (dockStartDist + dockLen + 7.5)
  );

  const buildTrees = (count: number, type: 'palm' | 'pine' | 'snow') => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.35;
      if (Math.abs(Math.atan2(Math.sin(a - island.dockAngle), Math.cos(a - island.dockAngle))) < 0.44) continue;
      const r = island.radius * (0.62 + ((i * 37) % 10) * 0.022);
      const t = type === 'palm' ? buildPalmTree(7.8 + (i % 3) * 1.8) : buildPineTree(type === 'snow');
      t.position.set(Math.cos(a) * r, island.y, Math.sin(a) * r);
      group.add(t);
    }
  };

  if (island.theme === 'starter') {
    buildTrees(9, 'palm');
    const mill = buildCottage('#b91c1c', true);
    mill.group.position.set(-10, island.y, -11);
    group.add(mill.group);
    if (mill.blades) spinners.push(mill.blades);
    const house = buildCottage('#0284c7', false);
    house.group.position.set(12, island.y, -12);
    house.group.scale.setScalar(0.76);
    group.add(house.group);
  } else if (island.theme === 'jungle') {
    buildTrees(14, 'palm');
    const stone = new THREE.MeshStandardMaterial({ color: '#8a826f', roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const w = 14 - i * 2.8;
      const step = new THREE.Mesh(new RoundedBoxGeometry(w, 2.3, w, 2, 0.14), stone);
      step.position.set(0, island.y + 1.15 + i * 2.2, -5);
      step.castShadow = true;
      group.add(step);
    }
  } else if (island.theme === 'pirate') {
    buildTrees(7, 'palm');
    const tentBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.5, 5.2, 12), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.65 }));
    tentBase.position.set(0, island.y + 2.6, -9);
    group.add(tentBase);
    const tentRoof = new THREE.Mesh(new THREE.ConeGeometry(10.8, 8.2, 12), new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.55 }));
    tentRoof.position.set(0, island.y + 9.2, -9);
    group.add(tentRoof);
  } else if (island.theme === 'desert') {
    const sandStone = new THREE.MeshStandardMaterial({ color: '#d4a359', roughness: 0.86 });
    const pyr1 = new THREE.Mesh(new THREE.ConeGeometry(13, 17, 4), sandStone);
    pyr1.position.set(-7, island.y + 8.5, -9);
    pyr1.rotation.y = Math.PI / 4;
    pyr1.castShadow = true;
    group.add(pyr1);
    const pyr2 = new THREE.Mesh(new THREE.ConeGeometry(9, 11, 4), sandStone);
    pyr2.position.set(11, island.y + 5.5, -5);
    pyr2.rotation.y = Math.PI / 4;
    group.add(pyr2);
  } else if (island.theme === 'frozen') {
    buildTrees(10, 'snow');
    const iceMat = new THREE.MeshPhysicalMaterial({ color: '#7dd3fc', roughness: 0.12, metalness: 0.18, clearcoat: 1.0, emissive: '#0ea5e9', emissiveIntensity: 0.2 });
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(4.6 - i * 0.55, 13 + i * 2.2, 6), iceMat);
      sp.position.set(-10 + i * 5.0, island.y + 6.5, -12 + (i % 2) * 3.5);
      group.add(sp);
    }
  } else if (island.theme === 'marine') {
    const wallMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.68 });
    const blueRoof = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.48 });
    const fort = new THREE.Mesh(new RoundedBoxGeometry(17, 11.5, 10.5, 2, 0.22), wallMat);
    fort.position.set(0, island.y + 5.8, -10);
    fort.castShadow = true;
    group.add(fort);
    const roof = new THREE.Mesh(new RoundedBoxGeometry(19, 2.2, 12.5, 2, 0.15), blueRoof);
    roof.position.set(0, island.y + 12.4, -10);
    group.add(roof);
    for (const sx of [-10.5, 10.5]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 17, 10), wallMat);
      tower.position.set(sx, island.y + 8.5, -10);
      group.add(tower);
    }
  } else if (island.theme === 'sky') {
    const marble = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 });
    const gold = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.14, emissive: '#ca8a04', emissiveIntensity: 0.3 });
    for (const sx of [-6.5, 6.5]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 15, 12), marble);
      pillar.position.set(sx, island.y + 7.5, -8);
      group.add(pillar);
    }
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 3.5, 5.6, 14), gold);
    bell.position.set(0, island.y + 12, -8);
    group.add(bell);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.28, 10, 32), gold);
    ring.position.set(0, island.y + 12, -8);
    group.add(ring);
    spinners.push(ring);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(4.0, 5.8, island.y, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.set(dockDir.x * (island.radius * 0.9), island.y * 0.5, dockDir.z * (island.radius * 0.9));
    group.add(beam);
  } else if (island.theme === 'magma') {
    const rock = new THREE.MeshStandardMaterial({ color: '#292020', roughness: 0.92 });
    const volcano = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 17, 19, 14), rock);
    volcano.position.set(-4, island.y + 9.5, -10);
    volcano.castShadow = true;
    group.add(volcano);
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.0, 0.85, 14), new THREE.MeshBasicMaterial({ color: '#f97316' }));
    lava.position.set(-4, island.y + 18.8, -10);
    group.add(lava);
    // Glowing lava river trickling down volcano flank
    const river = new THREE.Mesh(new THREE.BoxGeometry(2.6, 18, 1.2), new THREE.MeshBasicMaterial({ color: '#fb923c' }));
    river.position.set(-4, island.y + 9.5, -1.8);
    river.rotation.x = -0.52;
    group.add(river);
  } else if (island.theme === 'colosseum') {
    const stone = new THREE.MeshStandardMaterial({ color: '#d6be96', roughness: 0.78 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a - island.dockAngle), Math.cos(a - island.dockAngle))) < 0.5) continue;
      const arch = new THREE.Mesh(new RoundedBoxGeometry(5.2, 9.5, 3.2, 2, 0.14), stone);
      arch.position.set(Math.cos(a) * 21, island.y + 4.75, Math.sin(a) * 21);
      arch.rotation.y = -a + Math.PI / 2;
      arch.castShadow = true;
      group.add(arch);
    }
  } else if (island.theme === 'fountain') {
    buildTrees(7, 'palm');
    const marble = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.3 });
    const water = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 9.0, 0.85, 22), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.1, emissive: '#0284c7', emissiveIntensity: 0.38 }));
    water.position.set(0, island.y + 0.5, -2);
    group.add(water);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.0, 10.2, 12), marble);
    spout.position.set(0, island.y + 5.1, -2);
    group.add(spout);
  }

  // Place striped market stalls behind Fruit/Sword/Style NPCs
  const rightVec = new THREE.Vector3(-dockDir.z, 0, dockDir.x);
  const npcBase = new THREE.Vector3(island.x + dockDir.x * (island.radius * 0.4), island.y, island.z + dockDir.z * (island.radius * 0.4));
  const localNpc = (worldPos: THREE.Vector3) => new THREE.Vector3(worldPos.x - island.x, worldPos.y, worldPos.z - island.z);

  const npcSpots = {
    quest: npcBase.clone().addScaledVector(rightVec, -6.5),
    fruitDealer: island.hasFruitDealer ? npcBase.clone().addScaledVector(rightVec, 7.2) : undefined,
    boatDealer: island.hasBoatDealer
      ? new THREE.Vector3(island.x + dockDir.x * (island.radius * 0.82) - rightVec.x * 4.5, island.y, island.z + dockDir.z * (island.radius * 0.82) - rightVec.z * 4.5)
      : undefined,
    raceDealer: island.hasRaceDealer ? npcBase.clone().addScaledVector(dockDir, -9).addScaledVector(rightVec, 11.5) : undefined,
    swordDealer: island.hasSwordDealer ? npcBase.clone().addScaledVector(dockDir, -9.5).addScaledVector(rightVec, -11.5) : undefined,
    styleTeacher: island.hasStyleTeacher ? npcBase.clone().addScaledVector(dockDir, -14).addScaledVector(rightVec, -2.5) : undefined,
    chest: new THREE.Vector3(island.x - dockDir.x * (island.radius * 0.35) + rightVec.x * 9, island.y, island.z - dockDir.z * (island.radius * 0.35) + rightVec.z * 9),
  };

  if (npcSpots.fruitDealer) {
    const stall = buildMarketStall('#9333ea');
    stall.position.copy(localNpc(npcSpots.fruitDealer)).add(new THREE.Vector3(0, 0, -2.1));
    group.add(stall);
  }
  if (npcSpots.swordDealer) {
    const stall = buildMarketStall('#ef4444');
    stall.position.copy(localNpc(npcSpots.swordDealer)).add(new THREE.Vector3(0, 0, -2.1));
    group.add(stall);
  }

  return { group, dockTipWorld, spinners, foamRing, npcSpots };
}
