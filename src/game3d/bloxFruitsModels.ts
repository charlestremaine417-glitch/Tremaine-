import * as THREE from 'three';
import {
  BloxFruitDef,
  BoatDef,
  IslandDef,
  RaceId,
} from '../game/bloxFruitsData';

// ── Procedural Canvas Textures (zero external 404s) ─────────────────────────

function makeCanvas(w = 256, h = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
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

  const seedRand = (i: number) => {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  if (style === 'grass') {
    for (let i = 0; i < 420; i++) {
      const x = seedRand(i * 3) * 256;
      const y = seedRand(i * 3 + 1) * 256;
      const r = 3 + seedRand(i * 3 + 2) * 14;
      ctx.fillStyle = i % 3 === 0 ? accentHex : i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.globalAlpha = i % 3 === 0 ? 0.14 : 0.22;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 160; i++) {
      const x = seedRand(i * 5 + 11) * 256;
      const y = seedRand(i * 5 + 12) * 256;
      ctx.fillStyle = i % 2 === 0 ? '#a3e635' : '#14532d';
      ctx.fillRect(x, y, 2, 7);
    }
  } else if (style === 'sand') {
    ctx.globalAlpha = 0.18;
    for (let y = 0; y < 256; y += 16) {
      ctx.strokeStyle = y % 32 === 0 ? '#ffffff' : accentHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        ctx.lineTo(x, y + Math.sin((x / 256) * Math.PI * 4) * 5);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(120,70,20,0.16)';
      ctx.fillRect(seedRand(i * 7) * 256, seedRand(i * 7 + 1) * 256, 3, 3);
    }
  } else if (style === 'stone') {
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 32) {
      const offset = (y / 32) % 2 === 0 ? 0 : 24;
      for (let x = -32; x < 288; x += 48) {
        ctx.fillStyle = (x + y) % 64 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(x + offset + 2, y + 2, 44, 28);
        ctx.strokeRect(x + offset, y, 48, 32);
      }
    }
  } else if (style === 'snow') {
    for (let i = 0; i < 260; i++) {
      const x = seedRand(i * 4) * 256;
      const y = seedRand(i * 4 + 1) * 256;
      const r = 4 + seedRand(i * 4 + 2) * 16;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(147,197,253,0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'magma') {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      let cx = seedRand(i * 9) * 256;
      let cy = seedRand(i * 9 + 1) * 256;
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (seedRand(i * 19 + s * 3) - 0.5) * 65;
        cy += (seedRand(i * 19 + s * 3 + 1) - 0.5) * 65;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.6)' : 'rgba(186,230,253,0.35)';
      ctx.beginPath();
      ctx.arc(seedRand(i * 3) * 256, seedRand(i * 3 + 1) * 256, 12 + seedRand(i * 3 + 2) * 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, maxAniso, 3, 3, true);
}

export function createPlankTexture(baseHex: string, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(0, y + 30, 256, 2);
    // nails
    ctx.fillStyle = 'rgba(30,20,10,0.5)';
    ctx.fillRect(10, y + 12, 4, 4);
    ctx.fillRect(242, y + 12, 4, 4);
  }
  return finalizeTexture(canvas, maxAniso, 2, 2, true);
}

export function createFruitFaceTexture(fruit: BloxFruitDef, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  if (fruit.motif === 'rubik') {
    const colors = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#f97316', '#f8fafc'];
    const size = 256 / 3;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = colors[(r * 3 + c) % colors.length];
        ctx.fillRect(c * size + 4, r * size + 4, size - 8, size - 8);
      }
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 248);
  } else if (fruit.motif === 'split') {
    ctx.fillStyle = fruit.color;
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = fruit.accent;
    ctx.fillRect(128, 0, 128, 256);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, fruit.color);
    grad.addColorStop(1, fruit.accent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Devil-fruit iconic swirl lines
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 7;
    for (let i = 0; i < 4; i++) {
      const cx = (i % 2 === 0 ? 52 : 204);
      const cy = i < 2 ? 64 : 196;
      ctx.beginPath();
      for (let t = 0; t < Math.PI * 3.5; t += 0.25) {
        const rr = 3 + t * 4.2;
        const px = cx + Math.cos(t) * rr;
        const py = cy + Math.sin(t) * rr;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  // Expressive glowing eyes matching the tier-list cube fruits
  const eyeColor = fruit.tierRow === 1 ? '#fef08a' : '#ffffff';
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(56, 108, 46, 38, 12);
  ctx.roundRect(154, 108, 46, 38, 12);
  ctx.fill();

  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  if (fruit.motif === 'dragon' || fruit.motif === 'kitsune' || fruit.motif === 'beast' || fruit.motif === 'flame') {
    // Fierce angled eyes
    ctx.moveTo(64, 114);
    ctx.lineTo(96, 126);
    ctx.lineTo(68, 138);
    ctx.closePath();
    ctx.moveTo(192, 114);
    ctx.lineTo(160, 126);
    ctx.lineTo(188, 138);
    ctx.closePath();
  } else {
    ctx.arc(79, 127, 13, 0, Math.PI * 2);
    ctx.arc(177, 127, 13, 0, Math.PI * 2);
  }
  ctx.fill();

  // Grin / smirk
  ctx.strokeStyle = fruit.tierRow <= 2 ? eyeColor : '#0f172a';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(128, 166, 34, 0.2, Math.PI - 0.2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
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
  const [canvas, ctx] = makeCanvas(256, 96);
  ctx.fillStyle = 'rgba(9, 14, 26, 0.86)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 76, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(text.slice(0, 18), 128, 44);

  ctx.fillStyle = colorHex;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(subText.slice(0, 22), 128, 70);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.4, 2.0, 1);
  sprite.renderOrder = 20;
  return sprite;
}

// ── Blox Fruit 3D Cube Model ────────────────────────────────────────────────

export function buildBloxFruitCube(fruit: BloxFruitDef, maxAniso: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const faceTex = createFruitFaceTexture(fruit, maxAniso);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: fruit.color,
    roughness: fruit.motif === 'crystal' || fruit.motif === 'portal' ? 0.16 : 0.42,
    metalness: fruit.motif === 'dragon' || fruit.motif === 'blade' ? 0.35 : 0.08,
    emissive: new THREE.Color(fruit.glow),
    emissiveIntensity: fruit.tierRow === 1 ? 0.32 : 0.16,
  });

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.35,
    metalness: 0.05,
    emissive: new THREE.Color(fruit.glow),
    emissiveIntensity: 0.18,
  });

  const materials = [bodyMat, bodyMat, bodyMat, bodyMat, faceMat, bodyMat];
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), materials);
  cube.position.y = 0.88;
  cube.castShadow = true;
  group.add(cube);

  // Glossy bevel frame rim
  const trimMat = new THREE.MeshStandardMaterial({
    color: fruit.accent,
    roughness: 0.28,
    metalness: 0.45,
  });
  const basePedestal = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.2, 1.44), trimMat);
  basePedestal.position.y = 0.22;
  group.add(basePedestal);

  // Iconic curled Devil Fruit stem on top
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.54, 0),
    new THREE.Vector3(0.06, 1.9, 0.04),
    new THREE.Vector3(0.28, 2.02, 0),
    new THREE.Vector3(0.22, 1.82, 0.02),
  ]);
  const stemMesh = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 12, 0.085, 8, false),
    new THREE.MeshStandardMaterial({ color: fruit.stemColor, roughness: 0.65, metalness: 0.05 })
  );
  group.add(stemMesh);

  // Motif silhouette accessories matching the tier list image
  if (fruit.motif === 'dragon') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.075, 10, 28),
      new THREE.MeshStandardMaterial({ color: fruit.accent, metalness: 0.85, roughness: 0.18, emissive: fruit.accent, emissiveIntensity: 0.3 })
    );
    ring.position.y = 0.92;
    ring.rotation.x = Math.PI * 0.18;
    group.add(ring);
    const hornGeo = new THREE.ConeGeometry(0.18, 0.68, 6);
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(hornGeo, trimMat);
      h.position.set(sx * 0.56, 1.78, 0);
      h.rotation.z = -sx * 0.38;
      group.add(h);
    }
  } else if (fruit.motif === 'kitsune' || fruit.motif === 'beast') {
    const earGeo = new THREE.ConeGeometry(0.24, 0.58, 5);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, trimMat);
      ear.position.set(sx * 0.46, 1.72, 0.08);
      ear.rotation.z = -sx * 0.28;
      group.add(ear);
    }
    const flameHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.98, 0.09, 8, 22),
      new THREE.MeshStandardMaterial({ color: fruit.glow, emissive: fruit.glow, emissiveIntensity: 0.7, roughness: 0.3 })
    );
    flameHalo.position.set(0, 0.9, -0.35);
    group.add(flameHalo);
  } else if (fruit.motif === 'buddha') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.96, 0.09, 10, 24),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.2 })
    );
    halo.position.set(0, 1.12, -0.2);
    group.add(halo);
  } else if (fruit.motif === 'wing') {
    const wingGeo = new THREE.BoxGeometry(0.68, 0.38, 0.14);
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(wingGeo, trimMat);
      w.position.set(sx * 0.94, 1.05, -0.1);
      w.rotation.z = sx * 0.35;
      group.add(w);
    }
  } else if (fruit.motif === 'crystal' || fruit.motif === 'star') {
    const spikeGeo = new THREE.OctahedronGeometry(0.28);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sp = new THREE.Mesh(spikeGeo, trimMat);
      sp.position.set(Math.cos(a) * 0.84, 0.95 + (i % 2) * 0.22, Math.sin(a) * 0.84);
      group.add(sp);
    }
  } else if (fruit.motif === 'portal' || fruit.motif === 'cloud') {
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.8, metalness: 0 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), cloudMat);
      puff.position.set(Math.cos(a) * 0.72, 0.28, Math.sin(a) * 0.72);
      group.add(puff);
    }
  }

  // Soft aura ring at base
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.88, 1.15, 28),
    new THREE.MeshBasicMaterial({
      color: fruit.glow,
      transparent: true,
      opacity: fruit.tierRow === 1 ? 0.68 : 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.04;
  group.add(aura);

  group.scale.setScalar(scale);
  return group;
}

// ── Articulated Stylized Avatar Rig (Player, Enemies, Bosses, NPCs) ─────────

export interface AvatarRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  swordPivot: THREE.Group;
  raceGroup: THREE.Group;
  auraRing: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
}

export function buildAvatarRig(opts: {
  torsoColor: string;
  accentColor: string;
  skinColor?: string;
  hairColor?: string;
  scale?: number;
  withSword?: boolean;
  race?: RaceId;
  showHpBar?: boolean;
  isBoss?: boolean;
  label?: { title: string; sub: string; color: string };
  shadowTex: THREE.CanvasTexture;
}): AvatarRig {
  const root = new THREE.Group();
  const s = opts.scale ?? 1;

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.MeshBasicMaterial({
      map: opts.shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torsoMat = new THREE.MeshStandardMaterial({ color: opts.torsoColor, roughness: 0.62, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: opts.accentColor, roughness: 0.35, metalness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinColor ?? '#f2cfb0', roughness: 0.55, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor ?? '#1e293b', roughness: 0.68, metalness: 0.05 });

  // Torso + belt sash + shoulder coat accent
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.32, 0.66), torsoMat);
  torso.position.y = 1.66;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.24, 0.72), accentMat);
  sash.position.y = 1.12;
  bodyPivot.add(sash);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.22, 0.74), accentMat);
  collar.position.y = 2.22;
  bodyPivot.add(collar);

  // Head + hair + eyes
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.84, 0.86), skinMat);
  head.position.y = 2.74;
  head.castShadow = true;
  bodyPivot.add(head);

  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.34, 0.96), hairMat);
  hairTop.position.y = 3.12;
  hairTop.castShadow = true;
  bodyPivot.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.62, 0.32), hairMat);
  hairBack.position.set(0, 2.78, -0.36);
  bodyPivot.add(hairBack);

  const eyeMat = new THREE.MeshBasicMaterial({ color: opts.isBoss ? '#ef4444' : '#0f172a' });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), eyeMat);
    eye.position.set(sx * 0.2, 2.76, 0.44);
    bodyPivot.add(eye);
  }

  if (opts.isBoss) {
    // Crown for bosses
    const crownMat = new THREE.MeshStandardMaterial({
      color: '#facc15', metalness: 0.9, roughness: 0.16, emissive: '#ca8a04', emissiveIntensity: 0.25,
    });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.48, 0.34, 6), crownMat);
    crown.position.y = 3.38;
    bodyPivot.add(crown);
  }

  // Arms
  const makeLimb = (x: number, y: number, w: number, h: number, mat: THREE.Material) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
    mesh.position.y = -h * 0.45;
    mesh.castShadow = true;
    pivot.add(mesh);
    bodyPivot.add(pivot);
    return pivot;
  };

  const leftArm = makeLimb(-0.82, 2.18, 0.44, 1.15, skinMat);
  const rightArm = makeLimb(0.82, 2.18, 0.44, 1.15, skinMat);
  const leftSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.48), torsoMat);
  leftSleeve.position.y = -0.22;
  leftArm.add(leftSleeve);
  const rightSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.48), torsoMat);
  rightSleeve.position.y = -0.22;
  rightArm.add(rightSleeve);

  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, metalness: 0.04 });
  const leftLeg = makeLimb(-0.32, 1.0, 0.46, 1.05, pantsMat);
  const rightLeg = makeLimb(0.32, 1.0, 0.46, 1.05, pantsMat);

  // Boots
  const bootMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.2 });
  for (const leg of [leftLeg, rightLeg]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.62), bootMat);
    boot.position.set(0, -0.88, 0.08);
    leg.add(boot);
  }

  // Cutlass / Katana sword on right arm
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0, -0.95, 0.16);
  swordPivot.rotation.x = Math.PI * 0.42;
  rightArm.add(swordPivot);

  if (opts.withSword) {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.8 })
    );
    swordPivot.add(handle);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.07, 0.22),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.18 })
    );
    guard.position.y = 0.28;
    swordPivot.add(guard);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 2.05, 0.22),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.94, roughness: 0.14 })
    );
    blade.position.y = 1.32;
    blade.castShadow = true;
    swordPivot.add(blade);
  }

  // Race visual traits group (rebuilt dynamically on race switch!)
  const raceGroup = new THREE.Group();
  bodyPivot.add(raceGroup);
  if (opts.race) applyRaceTraits(raceGroup, opts.race);

  // Aura ring at feet (lights up on transform / fruit burst)
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.55, 32),
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.09;
  root.add(auraRing);

  // Optional 3D Enemy HP bar
  let hpBarFill: THREE.Mesh | undefined;
  if (opts.showHpBar) {
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(opts.isBoss ? 3.2 : 2.1, 0.26),
      new THREE.MeshBasicMaterial({ color: '#09090b', side: THREE.DoubleSide })
    );
    bg.position.y = opts.isBoss ? 4.35 : 3.9;
    root.add(bg);

    hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(opts.isBoss ? 3.05 : 1.98, 0.17),
      new THREE.MeshBasicMaterial({ color: opts.isBoss ? '#f43f5e' : '#ef4444', side: THREE.DoubleSide })
    );
    hpBarFill.position.set(0, opts.isBoss ? 4.35 : 3.9, 0.02);
    root.add(hpBarFill);
  }

  if (opts.label) {
    const sp = createLabelSprite(opts.label.title, opts.label.sub, opts.label.color);
    sp.position.y = 4.65;
    root.add(sp);
  }

  root.scale.setScalar(s);
  return {
    root,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    swordPivot,
    raceGroup,
    auraRing,
    hpBarFill,
  };
}

export function applyRaceTraits(raceGroup: THREE.Group, race: RaceId): void {
  while (raceGroup.children.length > 0) {
    const child = raceGroup.children.pop()!;
    raceGroup.remove(child);
  }

  if (race === 'shark') {
    const finMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.35, metalness: 0.2 });
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 4), finMat);
    fin.position.set(0, 1.85, -0.58);
    fin.rotation.x = -0.55;
    raceGroup.add(fin);
    for (const sx of [-1, 1]) {
      const sideFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.34), finMat);
      sideFin.position.set(sx * 0.62, 1.72, -0.3);
      sideFin.rotation.y = sx * 0.4;
      raceGroup.add(sideFin);
    }
  } else if (race === 'angel') {
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc', emissive: '#fef08a', emissiveIntensity: 0.25, roughness: 0.5,
    });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.14), wingMat);
      wing.position.set(sx * 0.95, 2.05, -0.46);
      wing.rotation.z = sx * 0.32;
      wing.rotation.y = -sx * 0.28;
      raceGroup.add(wing);
    }
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.055, 8, 22),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#fde047', emissiveIntensity: 0.9 })
    );
    halo.position.y = 3.55;
    halo.rotation.x = Math.PI / 2;
    raceGroup.add(halo);
  } else if (race === 'rabbit') {
    const earMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });
    const innerMat = new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.6 });
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 0.16), earMat);
      ear.position.set(sx * 0.26, 3.58, 0.02);
      ear.rotation.z = -sx * 0.18;
      raceGroup.add(ear);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.18), innerMat);
      inner.position.set(sx * 0.26, 3.58, 0.03);
      inner.rotation.z = -sx * 0.18;
      raceGroup.add(inner);
    }
  } else if (race === 'cyborg') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.0, metalness: 0.8, roughness: 0.15 })
    );
    visor.position.set(0, 2.78, 0.41);
    raceGroup.add(visor);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: '#e879f9', emissive: '#c026d3', emissiveIntensity: 0.9 })
    );
    core.position.set(0, 1.82, 0.36);
    core.rotation.x = Math.PI / 2;
    raceGroup.add(core);
  } else if (race === 'ghoul') {
    const hornMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', emissiveIntensity: 0.5, roughness: 0.3 });
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.62, 6), hornMat);
      horn.position.set(sx * 0.42, 3.4, 0.1);
      horn.rotation.z = -sx * 0.5;
      horn.rotation.x = 0.25;
      raceGroup.add(horn);
    }
  }
}

// ── Drivable 3D Boat Builder ────────────────────────────────────────────────

export interface BoatMeshObj {
  group: THREE.Group;
  sail: THREE.Mesh;
  wake: THREE.Mesh;
}

export function buildBoatMesh(boat: BoatDef, maxAniso: number): BoatMeshObj {
  const group = new THREE.Group();
  const s = boat.size;
  const plankTex = createPlankTexture(boat.hullColor, maxAniso);

  const hullMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.68, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: boat.trimColor, roughness: 0.32, metalness: 0.62 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: boat.sailColor, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide,
  });

  // Main hull body
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.25, 7.2), hullMat);
  hull.position.y = 0.35;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Tapered bow (forward = +Z)
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.35, 3.4, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.position.set(0, 0.38, 5.2);
  bow.castShadow = true;
  group.add(bow);

  // Side gunwales & gold trim rails
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 7.4), trimMat);
    rail.position.set(sx * 1.66, 1.15, 0);
    group.add(rail);
  }

  // Raised stern deck
  const stern = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 2.2), hullMat);
  stern.position.set(0, 1.15, -2.5);
  group.add(stern);

  // Bowsprit spike
  const sprit = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 3.4, 8), trimMat);
  sprit.rotation.x = Math.PI * 0.43;
  sprit.position.set(0, 1.25, 5.5);
  group.add(sprit);

  // Mast + billowing sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 7.4, 10), hullMat);
  mast.position.set(0, 4.1, 0.35);
  mast.castShadow = true;
  group.add(mast);

  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.4, 8), trimMat);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 6.2, 0.72);
  group.add(yard);

  const sailGeo = new THREE.PlaneGeometry(4.9, 4.1, 8, 6);
  const pos = sailGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const bulge = Math.cos((y / 2.2) * Math.PI * 0.5) * Math.cos((x / 2.8) * Math.PI * 0.4) * 0.75;
    pos.setZ(i, bulge);
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0, 4.15, 0.72);
  sail.castShadow = true;
  group.add(sail);

  // Emblem flag on mast peak
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.7, 1.6),
    new THREE.MeshStandardMaterial({ color: boat.lanternColor, emissive: boat.lanternColor, emissiveIntensity: 0.4 })
  );
  flag.position.set(0, 7.75, -0.45);
  group.add(flag);

  // Glowing stern lanterns
  const lanternMat = new THREE.MeshStandardMaterial({
    color: boat.lanternColor, emissive: boat.lanternColor, emissiveIntensity: 1.2, roughness: 0.2,
  });
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), lanternMat);
    l.position.set(sx * 1.45, 2.1, -3.4);
    group.add(l);
  }

  // Wake foam plane trailing behind boat
  const wake = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 4.4, 20),
    new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.08, -2.5);
  group.add(wake);

  group.scale.setScalar(s);
  return { group, sail, wake };
}

// ── Multi-Part Treasure Chest ───────────────────────────────────────────────

export function buildTreasureChest(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#6b3416', roughness: 0.65 });
  const gold = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.16, emissive: '#ca8a04', emissiveIntensity: 0.35 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 1.15), wood);
  base.position.y = 0.45;
  base.castShadow = true;
  g.add(base);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 1.7, 12, 1, false, 0, Math.PI), wood);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.9;
  g.add(lid);

  for (const sx of [-0.55, 0.55]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.18, 1.24), gold);
    band.position.set(sx, 0.6, 0);
    g.add(band);
  }
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.18), gold);
  clasp.position.set(0, 0.85, 0.6);
  g.add(clasp);

  return g;
}

// ── Procedural Composite Palm / Pine / Cloud Trees ──────────────────────────

function buildPalmTree(height = 8.5): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.86 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2ea043', roughness: 0.62 });

  const segs = 4;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < segs; i++) {
    const segH = height / segs;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.28 - i * 0.03, 0.42 - i * 0.04, segH + 0.2, 7), trunkMat);
    seg.position.set(cx, cy + segH * 0.5, 0);
    seg.rotation.z = -0.14 + i * 0.04;
    seg.castShadow = true;
    g.add(seg);
    cx += Math.sin(0.12) * segH * 0.8;
    cy += segH * 0.94;
  }

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 4.1), leafMat);
    frond.position.set(cx + Math.sin(angle) * 1.85, cy + 0.15, Math.cos(angle) * 1.85);
    frond.rotation.y = angle;
    frond.rotation.x = 0.28;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

function buildPineTree(snowy = false): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.48, 3.2, 7),
    new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 })
  );
  trunk.position.y = 1.6;
  g.add(trunk);

  const leafColor = snowy ? '#e0f2fe' : '#1b5e20';
  const mat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.72 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2 - i * 0.7, 3.4, 7), mat);
    cone.position.y = 3.2 + i * 2.05;
    cone.castShadow = true;
    g.add(cone);
  }
  return g;
}

// ── Complete Iconic Island Builders ─────────────────────────────────────────

export function buildIslandMesh(island: IslandDef, maxAniso: number): {
  group: THREE.Group;
  dockTipWorld: THREE.Vector3;
  npcSpots: {
    quest: THREE.Vector3;
    fruitDealer?: THREE.Vector3;
    boatDealer?: THREE.Vector3;
    raceDealer?: THREE.Vector3;
    chest: THREE.Vector3;
  };
} {
  const group = new THREE.Group();
  group.position.set(island.x, 0, island.z);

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
  const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.85, metalness: 0.04 });
  const beachMat = new THREE.MeshStandardMaterial({ color: island.beachColor, roughness: 0.9, metalness: 0.02 });
  const cliffMat = new THREE.MeshStandardMaterial({ color: island.cliffColor, roughness: 0.88, metalness: 0.06 });

  if (island.theme === 'sky') {
    // Floating cloud underside puffs
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(9 + (i % 3) * 3.5, 10, 8), cloudMat);
      puff.position.set(Math.cos(a) * (island.radius * 0.62), island.y - 3.5, Math.sin(a) * (island.radius * 0.62));
      puff.scale.y = 0.55;
      group.add(puff);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(island.radius, island.radius * 0.72, 4.5, 16), cloudMat);
    core.position.y = island.y - 2.3;
    group.add(core);
  } else {
    // Submerged sandy beach skirt extending below sea level
    const beach = new THREE.Mesh(
      new THREE.CylinderGeometry(island.radius * 1.04, island.radius * 1.28, island.y + 4.5, 18),
      beachMat
    );
    beach.position.y = (island.y - 4.5) * 0.5;
    beach.receiveShadow = true;
    group.add(beach);

    // Sculpted cliff rim
    const cliff = new THREE.Mesh(
      new THREE.CylinderGeometry(island.radius * 0.93, island.radius * 1.0, island.y + 0.3, 14),
      cliffMat
    );
    cliff.position.y = (island.y + 0.3) * 0.5;
    cliff.receiveShadow = true;
    group.add(cliff);
  }

  // Playable flat plateau top
  const plateau = new THREE.Mesh(
    new THREE.CylinderGeometry(island.radius * 0.91, island.radius * 0.92, 0.5, 16),
    topMat
  );
  plateau.position.y = island.y - 0.15;
  plateau.receiveShadow = true;
  group.add(plateau);

  // Island Name Banner hovering high above the landmark
  const banner = createLabelSprite(island.name, island.levelRange, island.accentColor);
  banner.position.set(0, island.y + 22, 0);
  banner.scale.set(16, 5.8, 1);
  group.add(banner);

  // ── Wooden Dock Extending into Sea ──
  const dockDir = new THREE.Vector3(Math.cos(island.dockAngle), 0, Math.sin(island.dockAngle));
  const dockGroup = new THREE.Group();
  const dockStartDist = island.radius * 0.88;
  const dockLen = island.theme === 'sky' ? 12 : 16;
  dockGroup.position.set(dockDir.x * dockStartDist, island.theme === 'sky' ? island.y - 0.1 : 1.05, dockDir.z * dockStartDist);
  dockGroup.rotation.y = Math.atan2(dockDir.x, dockDir.z);

  const plankMat = new THREE.MeshStandardMaterial({ map: createPlankTexture('#855129', maxAniso), roughness: 0.78 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, dockLen), plankMat);
  deck.position.z = dockLen * 0.5;
  deck.receiveShadow = true;
  deck.castShadow = true;
  dockGroup.add(deck);

  for (const sx of [-3.1, 3.1]) {
    for (const sz of [2, dockLen * 0.5, dockLen - 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.4, 8), plankMat);
      post.position.set(sx, -1.2, sz);
      dockGroup.add(post);
    }
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 1.0 })
    );
    lamp.position.set(sx, 1.35, dockLen - 1.2);
    dockGroup.add(lamp);
  }
  group.add(dockGroup);

  // Stair ramp down from plateau to sea-level dock
  const dockTipWorld = new THREE.Vector3(
    island.x + dockDir.x * (dockStartDist + dockLen + 7),
    0,
    island.z + dockDir.z * (dockStartDist + dockLen + 7)
  );

  // ── Unique Island Landmarks ──
  const buildTrees = (count: number, type: 'palm' | 'pine' | 'snow') => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.4;
      // Leave clear gap around dock
      if (Math.abs(Math.atan2(Math.sin(a - island.dockAngle), Math.cos(a - island.dockAngle))) < 0.45) continue;
      const r = island.radius * (0.58 + ((i * 37) % 10) * 0.025);
      const t = type === 'palm' ? buildPalmTree(7.5 + (i % 3) * 1.6) : buildPineTree(type === 'snow');
      t.position.set(Math.cos(a) * r, island.y, Math.sin(a) * r);
      group.add(t);
    }
  };

  if (island.theme === 'starter') {
    buildTrees(8, 'palm');
    // Windmill starter house
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(8, 6, 7),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 })
    );
    wall.position.set(-10, island.y + 3, -10);
    wall.castShadow = true;
    group.add(wall);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(6.8, 4.2, 4),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.65 })
    );
    roof.position.set(-10, island.y + 8.1, -10);
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
  } else if (island.theme === 'jungle') {
    buildTrees(12, 'palm');
    // Tiered ancient temple pyramid
    const stone = new THREE.MeshStandardMaterial({ color: '#8a826f', roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const w = 13 - i * 2.6;
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, w), stone);
      step.position.set(0, island.y + 1.1 + i * 2.1, -4);
      step.castShadow = true;
      group.add(step);
    }
  } else if (island.theme === 'pirate') {
    buildTrees(6, 'palm');
    // Circus / Buggy red-blue tent landmark
    const tentBase = new THREE.Mesh(
      new THREE.CylinderGeometry(8, 9, 5, 10),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 })
    );
    tentBase.position.set(0, island.y + 2.5, -8);
    group.add(tentBase);
    const tentRoof = new THREE.Mesh(
      new THREE.ConeGeometry(10, 7.5, 10),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.6 })
    );
    tentRoof.position.set(0, island.y + 8.5, -8);
    group.add(tentRoof);
  } else if (island.theme === 'desert') {
    const sandStone = new THREE.MeshStandardMaterial({ color: '#d4a359', roughness: 0.88 });
    const pyr1 = new THREE.Mesh(new THREE.ConeGeometry(12, 16, 4), sandStone);
    pyr1.position.set(-6, island.y + 8, -9);
    pyr1.rotation.y = Math.PI / 4;
    pyr1.castShadow = true;
    group.add(pyr1);
    const pyr2 = new THREE.Mesh(new THREE.ConeGeometry(8, 10, 4), sandStone);
    pyr2.position.set(11, island.y + 5, -5);
    pyr2.rotation.y = Math.PI / 4;
    group.add(pyr2);
  } else if (island.theme === 'frozen') {
    buildTrees(9, 'snow');
    const iceMat = new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.14, metalness: 0.25, emissive: '#0ea5e9', emissiveIntensity: 0.15 });
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(4.5 - i * 0.6, 12 + i * 2, 6), iceMat);
      sp.position.set(-8 + i * 5.2, island.y + 6, -12 + (i % 2) * 3);
      group.add(sp);
    }
  } else if (island.theme === 'marine') {
    const wallMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 });
    const blueRoof = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.5 });
    const fort = new THREE.Mesh(new THREE.BoxGeometry(16, 11, 10), wallMat);
    fort.position.set(0, island.y + 5.5, -10);
    fort.castShadow = true;
    group.add(fort);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(18, 2, 12), blueRoof);
    roof.position.set(0, island.y + 11.8, -10);
    group.add(roof);
    for (const sx of [-10, 10]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 16, 8), wallMat);
      tower.position.set(sx, island.y + 8, -10);
      group.add(tower);
    }
  } else if (island.theme === 'sky') {
    // Golden Sky Bell Tower
    const marble = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 });
    const gold = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.15, emissive: '#ca8a04', emissiveIntensity: 0.25 });
    for (const sx of [-6, 6]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 14, 10), marble);
      pillar.position.set(sx, island.y + 7, -8);
      group.add(pillar);
    }
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.2, 5.2, 12), gold);
    bell.position.set(0, island.y + 11.5, -8);
    group.add(bell);
    // Ascending glowing wind beam from sea so players can spot Skylands & jump up easily!
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 5.4, island.y, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.set(dockDir.x * (island.radius * 0.9), island.y * 0.5, dockDir.z * (island.radius * 0.9));
    group.add(beam);
  } else if (island.theme === 'magma') {
    // Towering glowing volcano cone
    const rock = new THREE.MeshStandardMaterial({ color: '#292020', roughness: 0.92 });
    const volcano = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 16.5, 18, 12), rock);
    volcano.position.set(-4, island.y + 9, -10);
    volcano.castShadow = true;
    group.add(volcano);
    const lava = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 4.8, 0.8, 12),
      new THREE.MeshBasicMaterial({ color: '#f97316' })
    );
    lava.position.set(-4, island.y + 17.8, -10);
    group.add(lava);
  } else if (island.theme === 'colosseum') {
    const stone = new THREE.MeshStandardMaterial({ color: '#d6be96', roughness: 0.78 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a - island.dockAngle), Math.cos(a - island.dockAngle))) < 0.5) continue;
      const arch = new THREE.Mesh(new THREE.BoxGeometry(5.4, 9, 3.2), stone);
      arch.position.set(Math.cos(a) * 20, island.y + 4.5, Math.sin(a) * 20);
      arch.rotation.y = -a + Math.PI / 2;
      arch.castShadow = true;
      group.add(arch);
    }
  } else if (island.theme === 'fountain') {
    buildTrees(6, 'palm');
    const marble = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 });
    const water = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.8, 18), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.12, emissive: '#0284c7', emissiveIntensity: 0.3 }));
    water.position.set(0, island.y + 0.5, -2);
    group.add(water);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.8, 9.5, 10), marble);
    spout.position.set(0, island.y + 4.8, -2);
    group.add(spout);
  }

  // NPC & chest anchor positions (relative to world)
  const rightVec = new THREE.Vector3(-dockDir.z, 0, dockDir.x);
  const npcBase = new THREE.Vector3(
    island.x + dockDir.x * (island.radius * 0.42),
    island.y,
    island.z + dockDir.z * (island.radius * 0.42)
  );

  return {
    group,
    dockTipWorld,
    npcSpots: {
      quest: npcBase.clone().addScaledVector(rightVec, -6),
      fruitDealer: island.hasFruitDealer ? npcBase.clone().addScaledVector(rightVec, 6.5) : undefined,
      boatDealer: island.hasBoatDealer
        ? new THREE.Vector3(
            island.x + dockDir.x * (island.radius * 0.82) - rightVec.x * 4.5,
            island.y,
            island.z + dockDir.z * (island.radius * 0.82) - rightVec.z * 4.5
          )
        : undefined,
      raceDealer: island.hasRaceDealer ? npcBase.clone().addScaledVector(dockDir, -8).addScaledVector(rightVec, 11) : undefined,
      chest: new THREE.Vector3(
        island.x - dockDir.x * (island.radius * 0.35) + rightVec.x * 8,
        island.y,
        island.z - dockDir.z * (island.radius * 0.35) + rightVec.z * 8
      ),
    },
  };
}
