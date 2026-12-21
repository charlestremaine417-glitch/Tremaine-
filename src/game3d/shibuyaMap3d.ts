import * as THREE from 'three';

export interface PlatformBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  solidSide?: boolean;
  bottomY?: number;
}

export interface SolidBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  propId?: string;
}

export type DestructibleKind = 'prop' | 'wall' | 'glass' | 'screen' | 'roof' | 'train';

export interface DestructibleProp3D {
  id: string;
  group: THREE.Group;
  ruinsGroup?: THREE.Group;
  x: number;
  y?: number;
  z: number;
  color: number;
  kind?: DestructibleKind;
  destroyed: boolean;
}

export interface ShibuyaMapResult {
  root: THREE.Group;
  platforms: PlatformBox[];
  solids: SolidBox[];
  destructibles: Map<string, DestructibleProp3D>;
  billboardMat: THREE.MeshStandardMaterial;
  skylineUniformTime: { value: number };
  dispose: () => void;
}

function createSkyDomeTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Rich Shibuya Twilight Zenith -> Violet Dusk -> Coral/Amber/Cyan Horizon Glow
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#070b18');
  grad.addColorStop(0.32, '#111a33');
  grad.addColorStop(0.56, '#1f254b');
  grad.addColorStop(0.72, '#3d2a56');
  grad.addColorStop(0.84, '#6d3b5e');
  grad.addColorStop(0.92, '#b95a58');
  grad.addColorStop(0.97, '#223152');
  grad.addColorStop(1.0, '#10182b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle city neon horizon haze pockets
  const cyanHaze = ctx.createRadialGradient(260, 448, 12, 260, 448, 220);
  cyanHaze.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
  cyanHaze.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = cyanHaze;
  ctx.fillRect(0, 260, 1024, 252);

  const pinkHaze = ctx.createRadialGradient(740, 446, 12, 740, 446, 230);
  pinkHaze.addColorStop(0, 'rgba(244, 63, 94, 0.26)');
  pinkHaze.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = pinkHaze;
  ctx.fillRect(0, 260, 1024, 252);

  // Crisp stars in upper dome
  for (let i = 0; i < 240; i++) {
    const sx = (i * 197.3) % 1024;
    const sy = 16 + ((i * 89.7) % 240);
    const r = (i % 7 === 0 ? 1.8 : 1.0);
    ctx.fillStyle = i % 5 === 0 ? 'rgba(186, 230, 253, 0.85)' : 'rgba(248, 250, 252, 0.72)';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous Twilight Moon
  const mx = 770;
  const my = 152;
  const moonGlow = ctx.createRadialGradient(mx, my, 12, mx, my, 76);
  moonGlow.addColorStop(0, 'rgba(254, 243, 199, 0.85)');
  moonGlow.addColorStop(0.35, 'rgba(253, 224, 71, 0.24)');
  moonGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(mx, my, 76, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(mx, my, 19, 0, Math.PI * 2);
  ctx.fill();

  // Soft dusk cloud wisps
  for (let cIdx = 0; cIdx < 16; cIdx++) {
    const cx = (cIdx * 131) % 1024;
    const cy = 270 + (cIdx % 4) * 32;
    const cw = 90 + (cIdx % 3) * 55;
    const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw);
    cGrad.addColorStop(0, 'rgba(244, 162, 148, 0.16)');
    cGrad.addColorStop(1, 'rgba(244, 162, 148, 0)');
    ctx.fillStyle = cGrad;
    ctx.fillRect(cx - cw, cy - 28, cw * 2, 56);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#262f40';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt mineral grain
  for (let i = 0; i < 8500; i++) {
    const x = (i * 73.1) % 512;
    const y = (i * 139.7) % 512;
    const v = 30 + (i % 26);
    ctx.fillStyle = `rgb(${v},${v + 7},${v + 16})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle wet road sheen streaks
  ctx.fillStyle = 'rgba(56, 189, 248, 0.035)';
  ctx.fillRect(40, 0, 18, 512);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.025)';
  ctx.fillRect(320, 0, 22, 512);

  // Subtle paving seam grid
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 2;
  for (let g = 0; g <= 512; g += 64) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(512, g);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSidewalkTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);

  // Alternating brick-tile pattern (Shibuya Plaza pavers)
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const shade = ((x / 32 + y / 32) % 2 === 0) ? '#4b596e' : '#3f4c60';
      ctx.fillStyle = shade;
      ctx.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 2;
  for (let g = 0; g <= 256; g += 32) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(256, g);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createNeonSignTexture(
  title: string,
  sub: string,
  bg: string,
  accent: string,
  maxAniso: number,
  tag?: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, bg);
  g.addColorStop(1, '#090d16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 256; y += 8) {
    ctx.fillRect(0, y, 512, 2);
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 216);

  if (tag) {
    ctx.fillStyle = accent;
    ctx.fillRect(32, 30, 128, 30);
    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, 96, 46);
  }

  ctx.fillStyle = accent;
  ctx.font = 'bold 62px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 114);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(sub, 256, 186);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBuildingWindowTexture(accentHex: string, darkWallHex: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = darkWallHex;
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal concrete slab spandrel bands
  for (let row = 8; row < 504; row += 32) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(0, row - 4, 256, 6);
    for (let col = 10; col < 246; col += 28) {
      const seed = ((row * 37 + col * 19) % 100) / 100;
      if (seed > 0.34) {
        ctx.fillStyle = seed > 0.85 ? accentHex : seed > 0.58 ? '#fde68a' : '#93c5fd';
        ctx.globalAlpha = 0.42 + seed * 0.48;
        ctx.fillRect(col, row + 2, 20, 20);
        // Subtle window mullion highlight
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(col, row + 2, 20, 3);
      } else {
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(col, row + 2, 20, 20);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildShibuyaMap3D(renderer: THREE.WebGLRenderer): ShibuyaMapResult {
  const root = new THREE.Group();
  const platforms: PlatformBox[] = [];
  const solids: SolidBox[] = [];
  const destructibles = new Map<string, DestructibleProp3D>();
  const disposables: Array<{ dispose: () => void }> = [];

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // 0. Procedural Shibuya Dusk Sky Dome (zero fog fade, crisp twilight gradient & moon)
  const skyDomeTex = trackTex(createSkyDomeTexture(maxAniso));
  const skyDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(188, 32, 20)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: skyDomeTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      })
    )
  );
  root.add(skyDome);

  // 1. Extended Shibuya City Asphalt Street Grid & Crisp Markings
  const asphaltTex = trackTex(createAsphaltTexture(maxAniso));
  const sidewalkTex = trackTex(createSidewalkTexture(maxAniso));
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.56,
      metalness: 0.14,
    })
  );
  const groundMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(360, 360)), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.78, metalness: 0.08 })
  );
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.74, metalness: 0.12 })
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 })
  );
  const brightSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 })
  );
  const roadLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.52,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const yellowLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.46,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Raised JJS Corner City Blocks (NW, NE, SW, SE) with granite curbstones + tactile paving
  const cornerCoords: Array<[number, number, number, number]> = [
    [-28, -28, 30, 30],
    [28, -28, 30, 30],
    [-28, 28, 30, 30],
    [28, 28, 30, 30],
  ];
  for (const [cx, cz, w, d] of cornerCoords) {
    const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.28, d)), sidewalkMat);
    sw.position.set(cx, 0.14, cz);
    sw.receiveShadow = true;
    root.add(sw);

    // Beveled stone curb trims on inner edges
    const curbH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.12, 0.3, 0.42)), curbMat);
    curbH.position.set(cx, 0.15, cz + (cz < 0 ? d / 2 : -d / 2));
    const curbV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.3, d + 0.12)), curbMat);
    curbV.position.set(cx + (cx < 0 ? w / 2 : -w / 2), 0.15, cz);
    root.add(curbH, curbV);

    // Yellow tactile strip facing center intersection
    const tac1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.6, 0.03, 0.52)), yellowLineMat);
    tac1.position.set(cx, 0.295, cz + (cz < 0 ? d / 2 - 0.68 : -d / 2 + 0.68));
    const tac2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.03, d - 0.6)), yellowLineMat);
    tac2.position.set(cx + (cx < 0 ? w / 2 - 0.68 : -w / 2 + 0.68), 0.295, cz);
    root.add(tac1, tac2);

    platforms.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      topY: 0.28,
    });
  }

  // Shibuya Scramble Zebra Crosswalks (N, S, E, W + Diagonal Scramble X!)
  const stripeGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.03, 4.6));
  for (let i = -5; i <= 5; i++) {
    for (const zPos of [-11.5, 11.5]) {
      const stripe = new THREE.Mesh(stripeGeo, roadLineMat);
      stripe.position.set(i * 2.1, 0.02, zPos);
      stripe.receiveShadow = true;
      root.add(stripe);
    }
    for (const xPos of [-11.5, 11.5]) {
      const stripe = new THREE.Mesh(stripeGeo, roadLineMat);
      stripe.rotation.y = Math.PI / 2;
      stripe.position.set(xPos, 0.02, i * 2.1);
      stripe.receiveShadow = true;
      root.add(stripe);
    }
  }
  for (let s = -4; s <= 4; s++) {
    const d1 = new THREE.Mesh(stripeGeo, roadLineMat);
    d1.rotation.y = Math.PI / 4;
    d1.position.set(s * 2.0, 0.02, s * 2.0);
    root.add(d1);

    const d2 = new THREE.Mesh(stripeGeo, roadLineMat);
    d2.rotation.y = -Math.PI / 4;
    d2.position.set(s * 2.0, 0.02, -s * 2.0);
    root.add(d2);
  }
  // Yellow double road divider lines + stop bars
  const dividerGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.03, 20));
  for (const zOff of [-25, 25]) {
    const l1 = new THREE.Mesh(dividerGeo, yellowLineMat);
    l1.position.set(-0.35, 0.02, zOff);
    const l2 = new THREE.Mesh(dividerGeo, yellowLineMat);
    l2.position.set(0.35, 0.02, zOff);
    const stopBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 0.03, 0.42)), roadLineMat);
    stopBar.position.set(0, 0.02, zOff < 0 ? -15.2 : 15.2);
    root.add(l1, l2, stopBar);
  }
  const dividerHGeo = trackGeo(new THREE.BoxGeometry(20, 0.03, 0.28));
  for (const xOff of [-25, 25]) {
    const l1 = new THREE.Mesh(dividerHGeo, yellowLineMat);
    l1.position.set(xOff, 0.02, -0.35);
    const l2 = new THREE.Mesh(dividerHGeo, yellowLineMat);
    l2.position.set(xOff, 0.02, 0.35);
    const stopBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.03, 10.5)), roadLineMat);
    stopBar.position.set(xOff < 0 ? -15.2 : 15.2, 0.02, 0);
    root.add(l1, l2, stopBar);
  }

  // Center Shibuya Scramble Medallion + Street Manhole Covers
  const centerSeal = new THREE.Mesh(trackGeo(new THREE.RingGeometry(4.2, 4.55, 36)), yellowLineMat);
  centerSeal.rotation.x = -Math.PI / 2;
  centerSeal.position.y = 0.025;
  root.add(centerSeal);

  const manholeGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 0.04, 16));
  for (const [mx, mz] of [[-7.2, -16.5], [7.2, 16.5], [-16.5, 7.2], [16.5, -7.2]]) {
    const mh = new THREE.Mesh(manholeGeo, darkSteelMat);
    mh.position.set(mx, 0.02, mz);
    root.add(mh);
  }

  // 2. Corner Multi-Story Shibuya Buildings (Composite Architecture + Walkable Awnings & Roofs!)
  const winTexCyan = trackTex(createBuildingWindowTexture('#38bdf8', '#1a2436', maxAniso));
  const winTexPink = trackTex(createBuildingWindowTexture('#f43f5e', '#231b30', maxAniso));
  const winTexWarm = trackTex(createBuildingWindowTexture('#fbbf24', '#1f2636', maxAniso));

  const bldgDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x222c3d, roughness: 0.68, metalness: 0.25 }));
  const bldgTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b495e, roughness: 0.58, metalness: 0.32 }));
  const bldgWinCyanMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: winTexCyan,
      emissiveMap: winTexCyan,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.32,
      metalness: 0.45,
    })
  );
  const bldgWinPinkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: winTexPink,
      emissiveMap: winTexPink,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.32,
      metalness: 0.45,
    })
  );
  const bldgWinWarmMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: winTexWarm,
      emissiveMap: winTexWarm,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.38,
    })
  );

  const roofPadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.14 }));
  const hvacMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.45 }));
  const awningCyanMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 }));
  const awningPinkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35, metalness: 0.4 }));
  const neonCyanTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.8 }));
  const neonPinkTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.8 }));
  const neonAmberTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.6 }));
  const shopWindowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.9, roughness: 0.18, metalness: 0.35 }));
  const shopWarmWindowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.85, roughness: 0.22, metalness: 0.25 }));
  const bridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.28 }));

  const billboardTex = trackTex(
    createNeonSignTexture('SHIBUYA 109', 'JUJUTSU SHENANIGANS', '#081226', '#38BDF8', maxAniso, 'LIVE CAM')
  );
  const billboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: billboardTex,
      emissiveMap: billboardTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.25,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const arcadeTex = trackTex(createNeonSignTexture('呪術 ARCADE', 'CURSED CLASH 3D', '#1a0714', '#F43F5E', maxAniso, '24H OPEN'));
  const arcadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: arcadeTex,
      emissiveMap: arcadeTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const subwayTex = trackTex(createNeonSignTexture('渋谷駅 B5F', 'SHIBUYA STATION', '#071318', '#FBBF24', maxAniso, 'EXIT A8'));
  const subwaySignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: subwayTex,
      emissiveMap: subwayTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.15,
      roughness: 0.22,
    })
  );
  const ramenTex = trackTex(createNeonSignTexture('竹下 RAMEN', 'SPECIAL CURSE BOWL', '#1c0f06', '#FB923C', maxAniso, '営業中'));
  const ramenMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: ramenTex,
      emissiveMap: ramenTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.15,
      roughness: 0.22,
    })
  );
  const konbiniTex = trackTex(createNeonSignTexture('SHIBUYA MART', 'OPEN ALL NIGHT', '#061a14', '#34D399', maxAniso, 'ATM / 24H'));
  const konbiniMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: konbiniTex,
      emissiveMap: konbiniTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.1,
      roughness: 0.25,
    })
  );

  // Helper to register any destructible chunk (building wall, glass front, screen, roof, train segment, or street prop)
  const addDestructibleChunk = (
    id: string,
    x: number,
    z: number,
    color: number,
    builder: (g: THREE.Group) => void,
    opts?: { y?: number; kind?: DestructibleKind; ruinsBuilder?: (r: THREE.Group) => void }
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    builder(g);
    root.add(g);

    let ruinsGroup: THREE.Group | undefined;
    if (opts?.ruinsBuilder) {
      ruinsGroup = new THREE.Group();
      ruinsGroup.position.set(x, 0, z);
      ruinsGroup.visible = false;
      opts.ruinsBuilder(ruinsGroup);
      root.add(ruinsGroup);
    }

    destructibles.set(id, {
      id,
      group: g,
      ruinsGroup,
      x,
      y: opts?.y ?? 1.1,
      z,
      color,
      kind: opts?.kind ?? 'prop',
      destroyed: false,
    });
  };

  const rebarSteelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.85 }));
  const ruinedConcreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.92, metalness: 0.08 }));
  const scorchedFloorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.95, metalness: 0.04 }));
  const rubbleSlabGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.36, 1.0));
  const rubbleChunkGeo = trackGeo(new THREE.DodecahedronGeometry(0.45, 0));
  const rebarStubGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 5));

  // Generates a grounded shattered-wall concrete rubble pile + jagged rebar sticks revealed after breaking a wall!
  const makeWallRubble = (r: THREE.Group, spanX: number, spanZ: number, height: number) => {
    const horizontal = spanX >= spanZ;
    const span = horizontal ? spanX : spanZ;
    const nChunks = Math.max(4, Math.floor(span / 2.2));
    for (let i = 0; i < nChunks; i++) {
      const t = nChunks > 1 ? i / (nChunks - 1) - 0.5 : 0;
      const off = t * (span - 1.4);
      const slab = new THREE.Mesh(rubbleSlabGeo, ruinedConcreteMat);
      slab.position.set(
        horizontal ? off : (i % 2 === 0 ? 0.35 : -0.35),
        0.22 + (i % 3) * 0.14,
        horizontal ? (i % 2 === 0 ? 0.4 : -0.4) : off
      );
      slab.rotation.set((i % 3 - 1) * 0.25, i * 0.9, (i % 2 === 0 ? 1 : -1) * 0.18);
      slab.scale.set(0.85 + (i % 3) * 0.22, 0.7 + (i % 2) * 0.4, 0.8 + (i % 3) * 0.15);
      r.add(slab);

      if (i % 2 === 0) {
        const rock = new THREE.Mesh(rubbleChunkGeo, bldgDarkMat);
        rock.position.set(
          horizontal ? off + 0.5 : (i % 3 === 0 ? -0.55 : 0.55),
          0.34,
          horizontal ? (i % 3 === 0 ? -0.55 : 0.55) : off + 0.5
        );
        r.add(rock);
      }
      if (height > 2.5 && i % 2 === 1) {
        const rebar = new THREE.Mesh(rebarStubGeo, rebarSteelMat);
        rebar.position.set(horizontal ? off : 0, 0.72, horizontal ? 0 : off);
        rebar.rotation.z = (i % 3 - 1) * 0.28;
        rebar.rotation.x = (i % 2 === 0 ? 1 : -1) * 0.22;
        r.add(rebar);
      }
    }
  };

  // Builds a permanent inner structural skeleton (steel columns, floor slab, exposed rebar ceiling beams)
  // so smashing a building's outer walls reveals an authentic JJS hollow ruined tower!
  const addTowerSkeleton = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    trimMat: THREE.Material,
    neonMat: THREE.Material,
    withRooftopGear: boolean
  ) => {
    const skel = new THREE.Group();
    skel.position.set(cx, 0, cz);

    // Cracked dark concrete interior floor slab (flush with sidewalk)
    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.5, 0.3, d - 0.5)), scorchedFloorMat);
    floor.position.y = 0.15;
    floor.receiveShadow = true;
    skel.add(floor);

    // 4 Corner Structural Steel Columns (stay standing + small solid boxes so corners hold the roof up)
    const colGeo = trackGeo(new THREE.BoxGeometry(0.9, h + 0.25, 0.9));
    for (const [sx, sz] of [
      [-w / 2 + 0.42, -d / 2 + 0.42],
      [w / 2 - 0.42, -d / 2 + 0.42],
      [-w / 2 + 0.42, d / 2 - 0.42],
      [w / 2 - 0.42, d / 2 - 0.42],
    ]) {
      const col = new THREE.Mesh(colGeo, trimMat);
      col.position.set(sx, h / 2, sz);
      col.castShadow = true;
      skel.add(col);
      solids.push({
        minX: cx + sx - 0.48,
        maxX: cx + sx + 0.48,
        minY: 0,
        maxY: h,
        minZ: cz + sz - 0.48,
        maxZ: cz + sz + 0.48,
      });
    }

    // Hollow floor-ceiling slab / cornice rim + cross steel girders + neon belly band
    const topBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.35, 0.48, d + 0.35)), roofPadMat);
    topBand.position.y = h;
    topBand.castShadow = true;
    topBand.receiveShadow = true;
    skel.add(topBand);

    const glowStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.44, 0.14, d + 0.44)), neonMat);
    glowStrip.position.y = h - 0.3;
    skel.add(glowStrip);

    // Exposed interior X-bracing steel H-beams & central elevator core column
    const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, h, 2.6)), ruinedConcreteMat);
    core.position.y = h / 2;
    skel.add(core);
    solids.push({
      minX: cx - 1.35,
      maxX: cx + 1.35,
      minY: 0,
      maxY: h,
      minZ: cz - 1.35,
      maxZ: cz + 1.35,
    });

    // Horizontal middle floor beam framing
    const midBeamX = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.8, 0.32, 0.38)), rebarSteelMat);
    midBeamX.position.set(0, h * 0.55, 0);
    const midBeamZ = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.32, d - 0.8)), rebarSteelMat);
    midBeamZ.position.set(0, h * 0.55, 0);
    skel.add(midBeamX, midBeamZ);

    // Exposed concrete rebar stubs along interior floor
    for (const [rx, rz] of [[-w * 0.3, -d * 0.3], [w * 0.3, -d * 0.3], [-w * 0.3, d * 0.3], [w * 0.3, d * 0.3]]) {
      const desk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.85, 1.1)), bldgDarkMat);
      desk.position.set(rx, 0.72, rz);
      skel.add(desk);
    }

    if (withRooftopGear) {
      const topY = h + 0.24;
      const hvac1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 1.15, 1.8)), hvacMat);
      hvac1.position.set(-w * 0.22, topY + 0.58, -d * 0.18);
      const hvac2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.9, 1.6)), hvacMat);
      hvac2.position.set(w * 0.18, topY + 0.45, d * 0.15);
      const pent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.6, 2.8)), trimMat);
      pent.position.set(-w * 0.18, topY + 0.8, d * 0.18);
      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.11, 4.4, 8)), brightSteelMat);
      mast.position.set(-w * 0.18, topY + 3.6, d * 0.18);
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), neonPinkTrimMat);
      beacon.position.set(-w * 0.18, topY + 5.85, d * 0.18);
      skel.add(hvac1, hvac2, pent, mast, beacon);
    }

    root.add(skel);
  };

  // Helper to attach a destructible lower exterior wall slab with linked collision box
  const addBreakableWall = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    matWall: THREE.Material,
    colorHex: number,
    yCenter = h / 2,
    addSolid = true
  ) => {
    addDestructibleChunk(
      id,
      cx,
      cz,
      colorHex,
      (g) => {
        const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), matWall);
        panel.position.y = yCenter;
        panel.castShadow = true;
        panel.receiveShadow = true;
        // Crisp concrete edge lintel along top of wall chunk
        const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.08, 0.24, d + 0.08)), bldgTrimMat);
        lintel.position.y = yCenter + h / 2 - 0.12;
        g.add(panel, lintel);
      },
      {
        y: yCenter,
        kind: 'wall',
        ruinsBuilder: (r) => {
          if (yCenter <= h * 0.65) makeWallRubble(r, w, d, h);
        },
      }
    );
    if (addSolid) {
      solids.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minY: yCenter - h / 2,
        maxY: yCenter + h / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        propId: id,
      });
    }
  };

  // Helper to build a modular destructible corner Shibuya tower (all 4 outer walls + glass fronts + awning + upper facades!)
  const addUpperTowerFrame = (
    cx: number,
    baseH: number,
    cz: number,
    uw: number,
    uh: number,
    ud: number,
    neonMat: THREE.Material
  ) => {
    const uSkel = new THREE.Group();
    uSkel.position.set(cx, baseH, cz);
    const colGeo = trackGeo(new THREE.BoxGeometry(0.75, uh, 0.75));
    for (const [sx, sz] of [
      [-uw / 2 + 0.35, -ud / 2 + 0.35],
      [uw / 2 - 0.35, -ud / 2 + 0.35],
      [-uw / 2 + 0.35, ud / 2 - 0.35],
      [uw / 2 - 0.35, ud / 2 - 0.35],
    ]) {
      const col = new THREE.Mesh(colGeo, bldgTrimMat);
      col.position.set(sx, uh / 2, sz);
      uSkel.add(col);
    }
    const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(uw * 0.35, uh, ud * 0.35)), ruinedConcreteMat);
    core.position.y = uh / 2;
    const roofCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(uw + 0.3, 0.44, ud + 0.3)), bldgTrimMat);
    roofCap.position.y = uh;
    const glow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(uw + 0.4, 0.14, ud + 0.4)), neonMat);
    glow.position.y = uh - 0.28;
    const topY = uh + 0.22;
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.11, 4.4, 8)), brightSteelMat);
    mast.position.set(-uw * 0.18, topY + 2.2, ud * 0.18);
    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), neonPinkTrimMat);
    beacon.position.set(-uw * 0.18, topY + 4.45, ud * 0.18);
    const hvac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 1.15, 1.8)), hvacMat);
    hvac.position.set(uw * 0.18, topY + 0.58, -ud * 0.16);
    uSkel.add(core, roofCap, glow, mast, beacon, hvac);
    root.add(uSkel);
  };

  // --- NW QFRONT Hero Tower (-28, -28) ---
  addTowerSkeleton(-28, -28, 15, 7.5, 15, darkSteelMat, neonCyanTrimMat, false);
  addBreakableWall('bldg-nw-front', -28, -20.85, 13.6, 7.2, 0.72, bldgWinCyanMat, 0x334155);
  addBreakableWall('bldg-nw-east', -20.85, -28, 0.72, 7.2, 13.6, bldgWinCyanMat, 0x334155);
  addBreakableWall('bldg-nw-west', -35.15, -28, 0.72, 7.2, 13.6, bldgWinCyanMat, 0x334155);
  addBreakableWall('bldg-nw-north', -28, -35.15, 13.6, 7.2, 0.72, bldgWinCyanMat, 0x334155);
  addDestructibleChunk('bldg-nw-glass-s', -28, -20.42, 0x7dd3fc, (g) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.5, 2.4, 0.2)), shopWindowMat);
    win.position.y = 1.45;
    g.add(win);
  }, { y: 1.45, kind: 'glass' });
  addDestructibleChunk('bldg-nw-glass-e', -20.42, -28, 0x7dd3fc, (g) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 2.4, 11.5)), shopWindowMat);
    win.position.y = 1.45;
    g.add(win);
  }, { y: 1.45, kind: 'glass' });
  addDestructibleChunk('bldg-nw-awning', -20.5, -22.5, 0x0284c7, (g) => {
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6, 0.5, 5)), awningCyanMat);
    step.position.y = 3.6;
    step.castShadow = true;
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.1, 0.14, 5.1)), neonCyanTrimMat);
    trim.position.y = 3.35;
    g.add(step, trim);
  }, { y: 3.6, kind: 'roof' });
  addUpperTowerFrame(-29.5, 7.5, -29.5, 11, 14, 11, neonCyanTrimMat);
  addBreakableWall('bldg-nw-upper-s', -29.5, -24.2, 9.6, 13.4, 0.65, bldgWinCyanMat, 0x1e293b, 14.3, false);
  addBreakableWall('bldg-nw-upper-e', -24.2, -29.5, 0.65, 13.4, 9.6, bldgWinCyanMat, 0x1e293b, 14.3, false);
  addDestructibleChunk('bldg-nw-screen', -24.0, -24.0, 0x38bdf8, (g) => {
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.2, 5.4, 0.45)), darkSteelMat);
    frame.position.y = 12.2;
    frame.rotation.y = Math.PI / 4;
    const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, 4.8)), billboardMat);
    screen.position.set(0.2, 12.2, 0.2);
    screen.rotation.y = Math.PI / 4;
    g.add(frame, screen);
  }, { y: 12.2, kind: 'screen' });
  platforms.push(
    { minX: -23.5, maxX: -17.5, minZ: -25.0, maxZ: -20.0, topY: 3.85 },
    { minX: -35.8, maxX: -20.2, minZ: -35.8, maxZ: -20.2, topY: 7.8, solidSide: true, bottomY: 0 }
  );

  // --- NE Arcade Building (28, -28) ---
  addTowerSkeleton(28, -28, 14, 6.2, 14, darkSteelMat, neonPinkTrimMat, false);
  addBreakableWall('bldg-ne-front', 28, -21.35, 12.6, 5.9, 0.72, bldgWinPinkMat, 0x334155);
  addBreakableWall('bldg-ne-west', 21.35, -28, 0.72, 5.9, 12.6, bldgWinPinkMat, 0x334155);
  addBreakableWall('bldg-ne-east', 34.65, -28, 0.72, 5.9, 12.6, bldgWinPinkMat, 0x334155);
  addBreakableWall('bldg-ne-north', 28, -34.65, 12.6, 5.9, 0.72, bldgWinPinkMat, 0x334155);
  addDestructibleChunk('bldg-ne-glass-s', 28, -20.92, 0xfbbf24, (g) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 2.2, 0.2)), shopWarmWindowMat);
    win.position.y = 1.35;
    g.add(win);
  }, { y: 1.35, kind: 'glass' });
  addDestructibleChunk('bldg-ne-glass-w', 20.92, -28, 0x7dd3fc, (g) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 2.2, 10.5)), shopWindowMat);
    win.position.y = 1.35;
    g.add(win);
  }, { y: 1.35, kind: 'glass' });
  addDestructibleChunk('bldg-ne-awning', 21.5, -22.5, 0xe11d48, (g) => {
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.45, 5.5)), awningPinkMat);
    step.position.y = 3.2;
    step.castShadow = true;
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.14, 5.6)), neonPinkTrimMat);
    trim.position.y = 2.95;
    g.add(step, trim);
  }, { y: 3.2, kind: 'roof' });
  addUpperTowerFrame(29.5, 6.2, -29.5, 10, 12, 10, neonPinkTrimMat);
  addBreakableWall('bldg-ne-upper-s', 29.5, -24.7, 8.6, 11.4, 0.65, bldgDarkMat, 0x222c3d, 12.1, false);
  addBreakableWall('bldg-ne-upper-w', 24.7, -29.5, 0.65, 11.4, 8.6, bldgDarkMat, 0x222c3d, 12.1, false);
  addDestructibleChunk('bldg-ne-screen', 24.5, -24.5, 0xf43f5e, (g) => {
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.1, 4.7, 0.42)), darkSteelMat);
    frame.position.y = 10.0;
    frame.rotation.y = -Math.PI / 4;
    const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.5, 4.2)), arcadeMat);
    screen.position.set(-0.2, 10.0, 0.2);
    screen.rotation.y = -Math.PI / 4;
    g.add(frame, screen);
  }, { y: 10.0, kind: 'screen' });
  platforms.push(
    { minX: 18.7, maxX: 24.3, minZ: -25.3, maxZ: -19.7, topY: 3.45 },
    { minX: 21, maxX: 35, minZ: -35, maxZ: -21, topY: 6.2, solidSide: true, bottomY: 0 }
  );

  // --- SW Konbini / Ramen Station Building (-28, 28) ---
  addTowerSkeleton(-28, 28, 14, 5.2, 14, darkSteelMat, neonAmberTrimMat, true);
  addBreakableWall('bldg-sw-front', -28, 21.35, 12.6, 4.9, 0.72, bldgWinWarmMat, 0x475569);
  addBreakableWall('bldg-sw-east', -21.35, 28, 0.72, 4.9, 12.6, bldgWinWarmMat, 0x475569);
  addBreakableWall('bldg-sw-west', -34.65, 28, 0.72, 4.9, 12.6, bldgWinWarmMat, 0x475569);
  addBreakableWall('bldg-sw-south', -28, 34.65, 12.6, 4.9, 0.72, bldgWinWarmMat, 0x475569);
  addDestructibleChunk('bldg-sw-glass-n', -28, 20.92, 0xfbbf24, (g) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 2.1, 0.2)), shopWarmWindowMat);
    win.position.y = 1.3;
    g.add(win);
  }, { y: 1.3, kind: 'glass' });
  addDestructibleChunk('bldg-sw-glass-e', -20.92, 28, 0x7dd3fc, (g) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 2.1, 10.5)), shopWindowMat);
    win.position.y = 1.3;
    g.add(win);
  }, { y: 1.3, kind: 'glass' });
  addDestructibleChunk('bldg-sw-sign', -25.5, 20.82, 0xfb923c, (g) => {
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 3.0)), ramenMat);
    sign.position.y = 3.7;
    sign.rotation.y = Math.PI;
    g.add(sign);
  }, { y: 3.7, kind: 'screen' });
  addDestructibleChunk('bldg-sw-awning', -21.5, 22.5, 0x0284c7, (g) => {
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6, 0.45, 5)), awningCyanMat);
    step.position.y = 2.7;
    step.castShadow = true;
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.1, 0.14, 5.1)), neonAmberTrimMat);
    trim.position.y = 2.45;
    g.add(step, trim);
  }, { y: 2.7, kind: 'roof' });
  platforms.push(
    { minX: -24.5, maxX: -18.5, minZ: 20, maxZ: 25, topY: 2.95 },
    { minX: -35, maxX: -21, minZ: 21, maxZ: 35, topY: 5.2, solidSide: true, bottomY: 0 }
  );

  // --- SE Shibuya Mart Tower (28, 28) ---
  addTowerSkeleton(28, 28, 14, 6.0, 14, darkSteelMat, neonCyanTrimMat, true);
  addBreakableWall('bldg-se-front', 28, 21.35, 12.6, 5.7, 0.72, bldgWinPinkMat, 0x475569);
  addBreakableWall('bldg-se-west', 21.35, 28, 0.72, 5.7, 12.6, bldgWinPinkMat, 0x475569);
  addBreakableWall('bldg-se-east', 34.65, 28, 0.72, 5.7, 12.6, bldgWinPinkMat, 0x475569);
  addBreakableWall('bldg-se-south', 28, 34.65, 12.6, 5.7, 0.72, bldgWinPinkMat, 0x475569);
  addDestructibleChunk('bldg-se-glass-n', 28, 20.92, 0x7dd3fc, (g) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 2.2, 0.2)), shopWindowMat);
    win.position.y = 1.35;
    g.add(win);
  }, { y: 1.35, kind: 'glass' });
  addDestructibleChunk('bldg-se-glass-w', 20.92, 28, 0xfbbf24, (g) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 2.2, 10.5)), shopWarmWindowMat);
    win.position.y = 1.35;
    g.add(win);
  }, { y: 1.35, kind: 'glass' });
  addDestructibleChunk('bldg-se-sign', 25.5, 20.82, 0x34d399, (g) => {
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 3.0)), konbiniMat);
    sign.position.y = 4.1;
    sign.rotation.y = Math.PI;
    g.add(sign);
  }, { y: 4.1, kind: 'screen' });
  addDestructibleChunk('bldg-se-awning', 21.5, 22.5, 0x0284c7, (g) => {
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.45, 5.5)), awningCyanMat);
    step.position.y = 2.9;
    step.castShadow = true;
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.14, 5.6)), neonCyanTrimMat);
    trim.position.y = 2.65;
    g.add(step, trim);
  }, { y: 2.9, kind: 'roof' });
  platforms.push(
    { minX: 18.7, maxX: 24.3, minZ: 19.7, maxZ: 25.3, topY: 3.15 },
    { minX: 21, maxX: 35, minZ: 21, maxZ: 35, topY: 6.0, solidSide: true, bottomY: 0 }
  );

  // 3. Shibuya Station Subway Entrance Canopy (Breakable Walls + Skylight + Exposed Steel Posts!)
  const subwayGroup = new THREE.Group();
  subwayGroup.position.set(0, 0, -29);
  // Permanent corner steel pillars holding roof slab up even after walls shatter
  const subPillarGeo = trackGeo(new THREE.BoxGeometry(0.42, 3.6, 0.42));
  for (const [px, pz] of [[-4.5, -4.4], [4.5, -4.4], [-4.5, 4.4], [4.5, 4.4]]) {
    const p = new THREE.Mesh(subPillarGeo, darkSteelMat);
    p.position.set(px, 1.8, pz);
    subwayGroup.add(p);
  }
  const subRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.55, 10.2)), roofPadMat);
  subRoof.position.set(0, 3.65, 0);
  subRoof.castShadow = true;
  subRoof.receiveShadow = true;
  const subFascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.0, 0.18, 10.4)), neonAmberTrimMat);
  subFascia.position.set(0, 3.42, 0);
  const subStairGlow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.2, 0.12, 7.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.55 }))
  );
  subStairGlow.position.set(0, 0.06, -0.5);
  subwayGroup.add(subRoof, subFascia, subStairGlow);

  // Walkable side steps up onto Subway Roof + exterior safety railing
  for (let st = 0; st < 4; st++) {
    const stepY = 0.9 + st * 0.9;
    const stepX = -7.6 + st * 0.9;
    const stepM = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, stepY, 3.2)), curbMat);
    stepM.position.set(stepX, stepY / 2, 0);
    stepM.receiveShadow = true;
    const stepRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.65, 0.12)), brightSteelMat);
    stepRail.position.set(stepX, stepY + 0.32, 1.54);
    subwayGroup.add(stepM, stepRail);
    platforms.push({
      minX: stepX - 0.85,
      maxX: stepX + 0.85,
      minZ: -30.6,
      maxZ: -27.4,
      topY: stepY,
    });
  }
  root.add(subwayGroup);
  platforms.push({ minX: -5.4, maxX: 5.4, minZ: -34.1, maxZ: -23.9, topY: 3.95 });

  addBreakableWall('bldg-sub-l', -4.5, -29, 0.62, 3.4, 8.8, bldgTrimMat, 0x475569);
  addBreakableWall('bldg-sub-r', 4.5, -29, 0.62, 3.4, 8.8, bldgTrimMat, 0x475569);
  addDestructibleChunk(
    'bldg-sub-back',
    0,
    -33.4,
    0x475569,
    (g) => {
      const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.2, 3.4, 0.65)), bldgTrimMat);
      wall.position.y = 1.7;
      const shutter = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8.2, 2.8, 0.22)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.7 }))
      );
      shutter.position.set(0, 1.4, 0.35);
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.24, 0.26, 0.25)), yellowLineMat);
      stripe.position.set(0, 1.15, 0.37);
      g.add(wall, shutter, stripe);
    },
    { y: 1.7, kind: 'wall', ruinsBuilder: (r) => makeWallRubble(r, 9.0, 0.8, 3.4) }
  );
  solids.push({ minX: -4.85, maxX: 4.85, minY: 0, maxY: 3.85, minZ: -33.8, maxZ: -33.0, propId: 'bldg-sub-back' });

  addDestructibleChunk('bldg-sub-skylight', 0, -29, 0x7dd3fc, (g) => {
    const sk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.16, 6.2)), shopWindowMat);
    sk.position.y = 3.98;
    g.add(sk);
  }, { y: 3.98, kind: 'glass' });
  addDestructibleChunk('bldg-sub-sign', 0, -24.15, 0xfbbf24, (g) => {
    const sg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 1.6, 0.35)), subwaySignMat);
    sg.position.y = 4.75;
    g.add(sg);
  }, { y: 4.75, kind: 'screen' });

  // 4. Elevated Shibuya Pedestrian Overpass Bridge (Breakable Glass Balustrades!)
  const bridgeGroup = new THREE.Group();
  const bridgeDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.5, 28)), bridgeMat);
  bridgeDeck.position.set(-22.5, 3.85, 0);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  const bridgeUnderNeon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.14, 28)), neonCyanTrimMat);
  bridgeUnderNeon.position.set(-20.38, 3.72, 0);
  const glassRailMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.42, roughness: 0.15, metalness: 0.3 })
  );
  const railGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.12, 28));
  const glassRailGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.62, 27.6));
  const railL = new THREE.Mesh(railGeo, brightSteelMat);
  railL.position.set(-24.55, 4.78, 0);
  const railR = new THREE.Mesh(railGeo, brightSteelMat);
  railR.position.set(-20.45, 4.78, 0);

  const postGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.72, 0.14));
  for (let pz = -13.5; pz <= 13.5; pz += 4.5) {
    const p1 = new THREE.Mesh(postGeo, brightSteelMat);
    p1.position.set(-24.55, 4.44, pz);
    const p2 = new THREE.Mesh(postGeo, brightSteelMat);
    p2.position.set(-20.45, 4.44, pz);
    bridgeGroup.add(p1, p2);
  }

  const supportColGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 3.85, 12));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.68, 0.35, 12));
  for (const bz of [-9, 9]) {
    const col = new THREE.Mesh(supportColGeo, curbMat);
    col.position.set(-22.5, 1.92, bz);
    col.castShadow = true;
    const collar = new THREE.Mesh(collarGeo, darkSteelMat);
    collar.position.set(-22.5, 0.18, bz);
    bridgeGroup.add(col, collar);
    solids.push({ minX: -23.0, maxX: -22.0, minY: 0, maxY: 3.85, minZ: bz - 0.5, maxZ: bz + 0.5 });
  }

  for (let st = 0; st < 4; st++) {
    const sy = 0.95 + st * 0.95;
    const sx = -16.5 - st * 1.1;
    const stair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, sy, 3.8)), curbMat);
    stair.position.set(sx, sy / 2, 0);
    stair.receiveShadow = true;
    const stRail1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.58, 0.1)), brightSteelMat);
    stRail1.position.set(sx, sy + 0.29, -1.85);
    const stRail2 = stRail1.clone();
    stRail2.position.z = 1.85;
    bridgeGroup.add(stair, stRail1, stRail2);
    platforms.push({
      minX: sx - 0.8,
      maxX: sx + 0.8,
      minZ: -1.9,
      maxZ: 1.9,
      topY: sy,
    });
  }
  bridgeGroup.add(bridgeDeck, bridgeUnderNeon, railL, railR);
  root.add(bridgeGroup);
  platforms.push({ minX: -24.7, maxX: -20.3, minZ: -14, maxZ: 14, topY: 4.1 });

  addDestructibleChunk('bldg-bridge-glass-l', -24.55, 0, 0x7dd3fc, (g) => {
    const gl = new THREE.Mesh(glassRailGeo, glassRailMat);
    gl.position.y = 4.42;
    g.add(gl);
  }, { y: 4.42, kind: 'glass' });
  addDestructibleChunk('bldg-bridge-glass-r', -20.45, 0, 0x7dd3fc, (g) => {
    const gl = new THREE.Mesh(glassRailGeo, glassRailMat);
    gl.position.y = 4.42;
    g.add(gl);
  }, { y: 4.42, kind: 'glass' });

  // 5. Parked Yamanote Line Train Car (3 Individually Destructible Car Segments over Permanent Rails!)
  const trainGroup = new THREE.Group();
  trainGroup.position.set(0, 0, 29);
  const trainHullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.26, metalness: 0.72 }));
  const trainStripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.34, metalness: 0.22 }));
  const trainGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 }));
  const trainBogieMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.6 }));
  const railBallastMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92, metalness: 0.05 }));

  const ballast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26, 0.14, 4.6)), railBallastMat);
  ballast.position.y = 0.07;
  const railSteelGeo = trackGeo(new THREE.BoxGeometry(26, 0.12, 0.14));
  const railSteel1 = new THREE.Mesh(railSteelGeo, brightSteelMat);
  railSteel1.position.set(0, 0.17, -1.05);
  const railSteel2 = new THREE.Mesh(railSteelGeo, brightSteelMat);
  railSteel2.position.set(0, 0.17, 1.05);
  trainGroup.add(ballast, railSteel1, railSteel2);

  const sleeperGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.1, 2.7));
  for (let sx = -12; sx <= 12; sx += 1.2) {
    const sl = new THREE.Mesh(sleeperGeo, darkSteelMat);
    sl.position.set(sx, 0.13, 0);
    trainGroup.add(sl);
  }
  root.add(trainGroup);

  const buildTrainSeg = (id: string, cx: number, segW: number, endSide: 'w' | 'mid' | 'e') => {
    addDestructibleChunk(
      id,
      cx,
      29,
      0x10b981,
      (g) => {
        const bogie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW - 0.1, 0.65, 3.5)), trainBogieMat);
        bogie.position.y = 0.48;
        const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW, 2.55, 3.8)), trainHullMat);
        body.position.y = 2.02;
        body.castShadow = true;
        body.receiveShadow = true;
        const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW - 0.15, 0.22, 3.4)), hvacMat);
        roof.position.y = 3.36;
        const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW + 0.04, 0.45, 3.88)), trainStripeMat);
        belt.position.y = 1.65;
        const winBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW - 0.6, 0.88, 3.86)), trainGlassMat);
        winBand.position.y = 2.38;
        const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 2.1, 3.84)), brightSteelMat);
        door.position.set(0, 1.82, 0);
        g.add(bogie, body, roof, belt, winBand, door);
        if (endSide === 'mid') {
          const pantoBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.14, 1.6)), darkSteelMat);
          pantoBase.position.set(0, 3.48, 0);
          const pantoTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.1, 2.2)), brightSteelMat);
          pantoTop.position.set(0, 4.18, 0);
          const pantoStrutL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.08)), brightSteelMat);
          pantoStrutL.position.set(0, 3.82, -0.55);
          const pantoStrutR = pantoStrutL.clone();
          pantoStrutR.position.z = 0.55;
          g.add(pantoBase, pantoTop, pantoStrutL, pantoStrutR);
        } else if (endSide === 'w') {
          const ac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.36, 1.9)), hvacMat);
          ac.position.set(0.5, 3.58, 0);
          const headL = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(0.24, 12, 10)),
            trackMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 2.2 }))
          );
          headL.position.set(-segW / 2 - 0.02, 1.35, -0.95);
          const headR = headL.clone();
          headR.position.z = 0.95;
          g.add(ac, headL, headR);
        } else {
          const ac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.36, 1.9)), hvacMat);
          ac.position.set(-0.5, 3.58, 0);
          const tailL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.2, 0.42)), neonPinkTrimMat);
          tailL.position.set(segW / 2 + 0.02, 1.4, -1.05);
          const tailR = tailL.clone();
          tailR.position.z = 1.05;
          g.add(ac, tailL, tailR);
        }
      },
      {
        y: 2.0,
        kind: 'train',
        ruinsBuilder: (r) => {
          const wreck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW - 0.4, 0.42, 2.8)), trainBogieMat);
          wreck.position.y = 0.34;
          wreck.rotation.z = endSide === 'w' ? 0.08 : endSide === 'e' ? -0.07 : 0.02;
          r.add(wreck);
          makeWallRubble(r, segW - 0.5, 2.2, 2.5);
        },
      }
    );
    solids.push({
      minX: cx - segW / 2,
      maxX: cx + segW / 2,
      minY: 0,
      maxY: 3.3,
      minZ: 27.1,
      maxZ: 30.9,
      propId: id,
    });
  };
  buildTrainSeg('bldg-train-w', -5.2, 5.1, 'w');
  buildTrainSeg('bldg-train-mid', 0, 5.1, 'mid');
  buildTrainSeg('bldg-train-e', 5.2, 5.1, 'e');
  platforms.push({ minX: -7.8, maxX: 7.8, minZ: 27.1, maxZ: 30.9, topY: 3.3, solidSide: true, bottomY: 0 });

  // Closed Shibuya Perimeter Jersey Barriers & Striped Guardrails
  const fenceBarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.35 }));
  const fencePostMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.5 }));
  const jerseyGeoH = trackGeo(new THREE.BoxGeometry(25.2, 0.68, 0.56));
  const fenceRailGeo = trackGeo(new THREE.BoxGeometry(25.2, 0.2, 0.22));
  const fencePostGeo = trackGeo(new THREE.BoxGeometry(0.32, 1.65, 0.32));
  for (const zEdge of [-41.8, 41.8]) {
    const jersey = new THREE.Mesh(jerseyGeoH, curbMat);
    jersey.position.set(0, 0.34, zEdge);
    const topBar = new THREE.Mesh(fenceRailGeo, fenceBarMat);
    topBar.position.set(0, 1.42, zEdge);
    root.add(jersey, topBar);
    for (let px = -12; px <= 12; px += 4) {
      const post = new THREE.Mesh(fencePostGeo, fencePostMat);
      post.position.set(px, 0.84, zEdge);
      root.add(post);
    }
  }
  const jerseyGeoV = trackGeo(new THREE.BoxGeometry(0.56, 0.68, 25.2));
  const fenceSideGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.2, 25.2));
  for (const xEdge of [-41.8, 41.8]) {
    const jersey = new THREE.Mesh(jerseyGeoV, curbMat);
    jersey.position.set(xEdge, 0.34, 0);
    const topBar = new THREE.Mesh(fenceSideGeo, fenceBarMat);
    topBar.position.set(xEdge, 1.42, 0);
    root.add(jersey, topBar);
    for (let pz = -12; pz <= 12; pz += 4) {
      const post = new THREE.Mesh(fencePostGeo, fencePostMat);
      post.position.set(xEdge, 0.84, pz);
      root.add(post);
    }
  }

  // 6. Destructible Shibuya JJS Props (exact IDs & coordinates synced with server.ts!)
  const addDestructible = (id: string, x: number, z: number, color: number, builder: (g: THREE.Group) => void) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    builder(g);
    root.add(g);
    destructibles.set(id, { id, group: g, x, z, color, destroyed: false });
  };

  const vendingMatBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.45 }));
  const vendingMatRed = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.45 }));
  const vendingGlowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 1.4 }));
  const metalPoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.8 }));
  const lampBulbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 2.5 }));
  const lampPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    })
  );
  const taxiYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.55 }));
  const concreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8, metalness: 0.08 }));
  const benchWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72, metalness: 0.05 }));
  const coneOrangeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.05 }));

  // Bus Stops
  for (const [id, x, z] of [
    ['prop-busstop-n', -12, -15],
    ['prop-busstop-s', 12, 15],
  ] as const) {
    addDestructible(id, x, z, 0x38bdf8, (g) => {
      const postL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 2.8, 8)), metalPoleMat);
      postL.position.set(-1.3, 1.4, 0);
      const postR = postL.clone();
      postR.position.set(1.3, 1.4, 0);
      const backGlass = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.6, 2.2, 0.1)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.48, roughness: 0.12 }))
      );
      backGlass.position.set(0, 1.35, -0.35);
      const adBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 2.1, 1.15)), neonCyanTrimMat);
      adBox.position.set(-1.45, 1.35, 0);
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 0.2, 1.55)), darkSteelMat);
      roof.position.set(0, 2.85, 0.1);
      roof.castShadow = true;
      const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.42, 0.55)), benchWoodMat);
      bench.position.set(0, 0.24, 0.1);
      g.add(postL, postR, backGlass, adBox, roof, bench);
    });
  }

  // Vending Machines
  for (const [id, x, z, idx] of [
    ['prop-vending-1', -16, -6, 0],
    ['prop-vending-2', -16, 6, 1],
    ['prop-vending-3', 16, -6, 2],
    ['prop-vending-4', 16, 6, 3],
  ] as const) {
    addDestructible(id, x, z, idx % 2 === 0 ? 0x38bdf8 : 0xef4444, (g) => {
      const body = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.18, 2.15, 0.88)),
        idx % 2 === 0 ? vendingMatBlue : vendingMatRed
      );
      body.position.y = 1.08;
      body.castShadow = true;
      const face = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 1.15, 0.08)), vendingGlowMat);
      face.position.set(0, 1.3, x < 0 ? 0.44 : -0.44);
      const slot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.28, 0.1)), trainBogieMat);
      slot.position.set(0, 0.42, x < 0 ? 0.44 : -0.44);
      g.add(body, face, slot);
    });
  }

  // Shibuya Taxis (with headlights, taillights, roof sign & trim)
  for (const [id, x, z, rot] of [
    ['prop-taxi-1', -6, -20, 0.18],
    ['prop-taxi-2', 8, 21, Math.PI - 0.14],
  ] as const) {
    addDestructible(id, x, z, 0xfacc15, (g) => {
      g.rotation.y = rot;
      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.8, 4.4)), taxiYellowMat);
      chassis.position.y = 0.58;
      chassis.castShadow = true;
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.82, 0.68, 2.2)), trainGlassMat);
      cabin.position.set(0, 1.28, -0.15);
      const roofTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.1, 1.85)), taxiYellowMat);
      roofTop.position.set(0, 1.62, -0.15);
      const roofSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.22, 0.35)), lampBulbMat);
      roofSign.position.set(0, 1.76, -0.1);
      const hlGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.18, 0.08));
      const hlL = new THREE.Mesh(hlGeo, lampBulbMat);
      hlL.position.set(-0.68, 0.62, 2.22);
      const hlR = hlL.clone();
      hlR.position.x = 0.68;
      const tlL = new THREE.Mesh(hlGeo, neonPinkTrimMat);
      tlL.position.set(-0.68, 0.62, -2.22);
      const tlR = tlL.clone();
      tlR.position.x = 0.68;
      const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12));
      for (const [wx, wz] of [
        [-1.05, 1.35],
        [1.05, 1.35],
        [-1.05, -1.35],
        [1.05, -1.35],
      ]) {
        const w = new THREE.Mesh(wheelGeo, trainBogieMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.36, wz);
        g.add(w);
      }
      g.add(chassis, cabin, roofTop, roofSign, hlL, hlR, tlL, tlR);
    });
  }

  // Concrete Plaza Pillars
  for (const [id, x, z] of [
    ['prop-pillar-nw', -18, -18],
    ['prop-pillar-ne', 18, -18],
    ['prop-pillar-sw', -18, 18],
    ['prop-pillar-se', 18, 18],
  ] as const) {
    addDestructible(id, x, z, 0x94a3b8, (g) => {
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.55, 1.75)), bldgDarkMat);
      base.position.y = 0.28;
      const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.68, 3.8, 12)), concreteMat);
      shaft.position.y = 2.3;
      shaft.castShadow = true;
      const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.35, 1.65)), darkSteelMat);
      cap.position.y = 4.25;
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.7, 0.08, 8, 18)), neonCyanTrimMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 3.55;
      g.add(base, shaft, cap, ring);
    });
  }

  // Sidewalk Kiosks
  for (const [id, x, z] of [
    ['prop-kiosk-w', -24, 0],
    ['prop-kiosk-e', 24, 0],
  ] as const) {
    addDestructible(id, x, z, 0x0ea5e9, (g) => {
      const stall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.4, 3.4)), bldgDarkMat);
      stall.position.y = 1.2;
      stall.castShadow = true;
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 0.28, 3.95)), awningCyanMat);
      canopy.position.y = 2.52;
      const banner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.78, 2.85)), billboardMat);
      banner.position.set(x < 0 ? 1.35 : -1.35, 2.0, 0);
      g.add(stall, canopy, banner);
    });
  }

  // Street Lamps (with soft floor light pool!)
  for (const [id, x, z] of [
    ['prop-lamp-1', -9, -9],
    ['prop-lamp-2', 9, -9],
    ['prop-lamp-3', -9, 9],
    ['prop-lamp-4', 9, 9],
  ] as const) {
    addDestructible(id, x, z, 0xfbbf24, (g) => {
      const baseCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.65, 10)), darkSteelMat);
      baseCollar.position.y = 0.32;
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 4.8, 10)), metalPoleMat);
      pole.position.y = 2.4;
      pole.castShadow = true;
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.12, 0.12)), metalPoleMat);
      arm.position.set(x < 0 ? 0.5 : -0.5, 4.75, 0);
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), lampBulbMat);
      head.position.set(x < 0 ? 0.98 : -0.98, 4.62, 0);
      const pool = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(3.4, 20)), lampPoolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x < 0 ? 0.9 : -0.9, 0.03, 0);
      g.add(baseCollar, pole, arm, head, pool);
    });
  }

  // Wooden Park Benches & Traffic Cones
  for (const [id, x, z, rot] of [
    ['prop-bench-1', 14.5, -10.5, Math.PI / 2],
    ['prop-bench-2', -14.5, 10.5, -Math.PI / 2],
    ['prop-bench-3', 5.5, -14.5, 0],
    ['prop-bench-4', -5.5, 14.5, Math.PI],
  ] as const) {
    addDestructible(id, x, z, 0xb45309, (g) => {
      g.rotation.y = rot;
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.18, 0.72)), benchWoodMat);
      seat.position.y = 0.5;
      seat.castShadow = true;
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.55, 0.14)), benchWoodMat);
      back.position.set(0, 0.85, -0.3);
      const legL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.5, 0.65)), metalPoleMat);
      legL.position.set(-1.0, 0.25, 0);
      const legR = legL.clone();
      legR.position.x = 1.0;
      g.add(seat, back, legL, legR);
    });
  }

  for (const [id, x, z] of [
    ['prop-cone-1', -4.5, -11.5],
    ['prop-cone-2', 4.5, 11.5],
  ] as const) {
    addDestructible(id, x, z, 0xf97316, (g) => {
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.14, 0.85)), coneOrangeMat);
      base.position.y = 0.07;
      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.95, 10)), coneOrangeMat);
      cone.position.y = 0.58;
      cone.castShadow = true;
      const stripe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.25, 0.22, 10)), roadLineMat);
      stripe.position.y = 0.55;
      g.add(base, cone, stripe);
    });
  }

  // 7. Instanced Street Trees with Planter Boxes & Multi-Tone Foliage + Elevated Highway + Tokyo Skyline
  const treeCount = 24;
  const planterInst = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(1.7, 0.48, 1.7)),
    curbMat,
    treeCount
  );
  const trunkInst = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 2.5, 8)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x452b1a, roughness: 0.9 })),
    treeCount
  );
  const crownInst = new THREE.InstancedMesh(
    trackGeo(new THREE.DodecahedronGeometry(1.42, 1)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 })),
    treeCount
  );
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const rad = 43.2 + (i % 2) * 3.5;
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    const sc = 0.88 + (i % 4) * 0.08;

    dummy.position.set(tx, 0.24, tz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.y = angle;
    dummy.updateMatrix();
    planterInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 1.3 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.05 * sc, tz);
    dummy.scale.set(sc * 1.18, sc * 0.96, sc * 1.18);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);

    // Every 4th tree is an iconic Shibuya Sakura blossom tree!
    if (i % 4 === 0) {
      colorTmp.setHex(0xf472b6);
    } else {
      colorTmp.setHSL(0.39 + (i % 3) * 0.015, 0.48, 0.26 + (i % 3) * 0.04);
    }
    crownInst.setColorAt(i, colorTmp);
  }
  planterInst.computeBoundingSphere();
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  root.add(planterInst, trunkInst, crownInst);

  // Outer Elevated Shuto Expressway / Monorail Viaduct Ring (frames Shibuya in 360°)
  const viaductDeck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(58, 58, 1.1, 48, 1, true)),
    bldgTrimMat
  );
  viaductDeck.position.y = 7.4;
  // Flat road ribbon on top of viaduct
  const viaductRoad = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(55.6, 60.4, 48)),
    darkSteelMat
  );
  viaductRoad.rotation.x = -Math.PI / 2;
  viaductRoad.position.y = 7.96;
  const viaductNeon = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(55.6, 0.14, 6, 48)),
    neonAmberTrimMat
  );
  viaductNeon.rotation.x = Math.PI / 2;
  viaductNeon.position.y = 7.45;
  root.add(viaductDeck, viaductRoad, viaductNeon);

  const pierCount = 16;
  const pierInst = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 7.6, 10)),
    curbMat,
    pierCount
  );
  for (let i = 0; i < pierCount; i++) {
    const ang = (i / pierCount) * Math.PI * 2;
    dummy.position.set(Math.cos(ang) * 58, 3.8, Math.sin(ang) * 58);
    dummy.rotation.set(0, ang, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pierInst.setMatrixAt(i, dummy.matrix);
  }
  pierInst.computeBoundingSphere();
  root.add(pierInst);

  // Distant Tokyo Tower Landmark Spire (East-Northeast Horizon Silhouette)
  const tokyoTower = new THREE.Group();
  tokyoTower.position.set(78, 0, -56);
  const ttMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.35,
      roughness: 0.45,
      metalness: 0.35,
    })
  );
  const ttLower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 8.2, 26, 4)), ttMat);
  ttLower.position.y = 13;
  ttLower.rotation.y = Math.PI / 4;
  const ttDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 2.2, 7.2)), neonAmberTrimMat);
  ttDeck.position.y = 26.5;
  const ttUpper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 2.8, 22, 4)), ttMat);
  ttUpper.position.y = 38.5;
  ttUpper.rotation.y = Math.PI / 4;
  const ttTip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.42, 8, 6)), neonPinkTrimMat);
  ttTip.position.y = 53;
  tokyoTower.add(ttLower, ttDeck, ttUpper, ttTip);
  root.add(tokyoTower);

  // Outer Shibuya High-Rise Skyline Ring
  const skyCount = 48;
  const skyGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const skyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: winTexCyan,
      emissiveMap: winTexCyan,
      emissive: new THREE.Color(0xcbd5e1),
      emissiveIntensity: 0.56,
      roughness: 0.52,
      metalness: 0.35,
    })
  );
  const skyInst = new THREE.InstancedMesh(skyGeo, skyMat, skyCount);
  for (let i = 0; i < skyCount; i++) {
    const ang = (i / skyCount) * Math.PI * 2;
    const rad = 70 + (i % 4) * 14;
    const w = 10 + (i % 3) * 4.5;
    const h = 24 + ((i * 7) % 38);
    dummy.position.set(Math.cos(ang) * rad, h / 2, Math.sin(ang) * rad);
    dummy.rotation.set(0, ang + Math.PI / 2, 0);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    skyInst.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL(0.58 + (i % 3) * 0.08, 0.28, 0.85);
    skyInst.setColorAt(i, colorTmp);
  }
  skyInst.computeBoundingSphere();
  root.add(skyInst);

  return {
    root,
    platforms,
    solids,
    destructibles,
    billboardMat,
    skylineUniformTime: { value: 0 },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
