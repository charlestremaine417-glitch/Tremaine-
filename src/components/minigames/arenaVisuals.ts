import * as THREE from 'three';

/**
 * Clean, artifact-free procedural 3D visual kit for the 3 flagship mini-games.
 * - Zero flat square sticker faces (transparent decals mapped onto curved head patches)
 * - Real volumetric glowing particle-streak trails (never 1px WebGL THREE.Line)
 * - Clean architectural bleachers (no floating capsule clutter)
 */

export function createGradientSkyDome(
  topHex: string,
  midHex: string,
  horizonHex: string,
  radius = 85
): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uHor: { value: new THREE.Color(horizonHex) },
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
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y * 1.15, 0.0, 1.0);
        vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.34, h));
        col = mix(col, uTop, smoothstep(0.30, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), mat);
}

export function createSkyscraperFacadeTexture(accentA = '#38bdf8', accentB = '#facc15'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#0b1326');
  bg.addColorStop(1, '#060a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 14; y < 498; y += 20) {
    // Skip mechanical bands
    if (y > 150 && y < 175) continue;
    if (y > 330 && y < 355) continue;
    for (let x = 12; x < 244; x += 22) {
      const r = Math.random();
      if (r < 0.38) continue;
      ctx.fillStyle =
        r > 0.94
          ? accentA
          : r > 0.88
          ? accentB
          : r > 0.62
          ? 'rgba(255, 232, 185, 0.72)'
          : 'rgba(147, 197, 253, 0.32)';
      ctx.fillRect(x, y, 13, 9);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createBillboardTexture(title: string, sub: string, bgA: string, bgB: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 512, 160);
  g.addColorStop(0, bgA);
  g.addColorStop(1, bgB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 6);
  ctx.fillRect(0, 154, 512, 6);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 52px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 86);

  ctx.fillStyle = accent;
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(sub, 256, 124);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Transparent anime eyes/brows/mouth decal (NO opaque rectangle background!)
 * Designed to map cleanly onto a curved sphere patch hugging the head.
 */
export function createAnimeFaceTexture(eyeColor = '#0ea5e9'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 160);

  const drawEye = (cx: number, dir: number) => {
    // Upper lash
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 26, 62 + dir * 3);
    ctx.quadraticCurveTo(cx, 48, cx + 26, 62 - dir * 3);
    ctx.stroke();

    // Sclera
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(cx, 72, 19, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(cx, 72, 10, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(cx, 72, 5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 3.5, 68, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Brow
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 24, 42 + dir * 4);
    ctx.lineTo(cx + 24, 42 - dir * 5);
    ctx.stroke();
  };
  drawEye(84, -1);
  drawEye(172, 1);

  // Subtle confident smirk
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(116, 114);
  ctx.quadraticCurveTo(129, 120, 142, 112);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a curved face decal hugging a sphere head cleanly (zero flat square sticker edges!).
 */
export function createCurvedFaceMesh(headRadius: number, eyeColor: string, facingNegZ = false): THREE.Mesh {
  const geo = new THREE.SphereGeometry(headRadius + 0.006, 16, 12, Math.PI * 0.28, Math.PI * 0.44, Math.PI * 0.34, Math.PI * 0.32);
  const mat = new THREE.MeshBasicMaterial({
    map: createAnimeFaceTexture(eyeColor),
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  // SphereGeometry phi=PI/2 points toward +Z
  mesh.rotation.y = facingNegZ ? Math.PI : 0;
  return mesh;
}

/**
 * Clean architectural terraced arena bleachers with subtle LED fascia bands
 * (no cartoonish floating capsules!).
 */
export function createStadiumCrowdRing(
  innerR: number,
  tiers: number,
  tierRise: number,
  _unused: number,
  glowColor: string,
  baseY = 0
): THREE.Group {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#0e1628',
    roughness: 0.78,
    metalness: 0.14,
  });
  const riserMat = new THREE.MeshStandardMaterial({
    color: '#17223a',
    roughness: 0.65,
    metalness: 0.22,
  });
  const fasciaMat = new THREE.MeshBasicMaterial({
    color: glowColor,
    transparent: true,
    opacity: 0.72,
  });

  // Grounded circular apron foundation
  const outerR = innerR + tiers * 2.5 + 1.5;
  const skirt = new THREE.Mesh(
    new THREE.RingGeometry(innerR - 0.5, outerR, 64),
    concreteMat
  );
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.y = baseY + 0.02;
  group.add(skirt);

  for (let t = 0; t < tiers; t++) {
    const rIn = innerR + t * 2.4;
    const rOut = rIn + 2.45;
    const yTop = baseY + (t + 1) * tierRise;

    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(rIn, rIn, tierRise, 64, 1, true),
      riserMat
    );
    riser.material.side = THREE.DoubleSide;
    riser.position.y = yTop - tierRise / 2;
    group.add(riser);

    const bench = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 64), concreteMat);
    bench.rotation.x = -Math.PI / 2;
    bench.position.y = yTop;
    group.add(bench);

    if (t === 0 || t === tiers - 1) {
      const led = new THREE.Mesh(new THREE.TorusGeometry(rIn, 0.045, 6, 72), fasciaMat);
      led.rotation.x = Math.PI / 2;
      led.position.y = yTop + 0.03;
      group.add(led);
    }
  }

  return group;
}

export function createOverheadLightRig(radius: number, y: number, colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const trussMat = new THREE.MeshStandardMaterial({
    color: '#172032',
    metalness: 0.85,
    roughness: 0.28,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.82 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });

  const mainRing = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.22, 10, 64), trussMat);
  mainRing.rotation.x = Math.PI / 2;
  mainRing.position.y = y;
  g.add(mainRing);

  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.18, 0.06, 8, 64), glowMat);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = y - 0.14;
  g.add(ledRing);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 0.2), bulbMat);
    panel.position.set(Math.cos(a) * radius, y - 0.24, Math.sin(a) * radius);
    panel.lookAt(0, 0, 0);
    g.add(panel);
  }
  return g;
}

/**
 * Volumetric glowing orb-streak trail (works lush & thick on ALL WebGL GPUs, unlike 1px THREE.Line!).
 */
export class TrailRibbon {
  public mesh: THREE.Group;
  private nodes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; pos: THREE.Vector3 }> = [];
  private maxLen: number;
  private geo: THREE.SphereGeometry;

  constructor(maxLen = 14, color = '#38bdf8', radius = 0.22) {
    this.maxLen = maxLen;
    this.mesh = new THREE.Group();
    this.geo = new THREE.SphereGeometry(radius, 8, 6);
    for (let i = 0; i < maxLen; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const m = new THREE.Mesh(this.geo, mat);
      m.visible = false;
      this.mesh.add(m);
      this.nodes.push({ mesh: m, mat, pos: new THREE.Vector3() });
    }
  }

  push(x: number, y: number, z: number, colorHex?: string, opacity = 0.72) {
    for (let i = this.maxLen - 1; i > 0; i--) {
      this.nodes[i].pos.copy(this.nodes[i - 1].pos);
      this.nodes[i].mesh.visible = this.nodes[i - 1].mesh.visible;
    }
    this.nodes[0].pos.set(x, y, z);
    this.nodes[0].mesh.visible = true;

    for (let i = 0; i < this.maxLen; i++) {
      const n = this.nodes[i];
      if (!n.mesh.visible) continue;
      const t = 1 - i / this.maxLen;
      n.mesh.position.copy(n.pos);
      n.mesh.scale.setScalar(Math.max(0.08, t));
      n.mat.opacity = t * t * opacity;
      if (colorHex) n.mat.color.set(colorHex);
    }
  }

  clear() {
    for (const n of this.nodes) {
      n.mesh.visible = false;
      n.mat.opacity = 0;
    }
  }

  dispose() {
    this.geo.dispose();
    for (const n of this.nodes) n.mat.dispose();
  }
}

export function createShotClockTexture(clockText = '24', label = 'SHUBUA'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 150);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 38);

  ctx.fillStyle = '#ef4444';
  ctx.font = '900 84px monospace';
  ctx.fillText(clockText, 128, 126);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFloorLogoMatTexture(
  title: string,
  sub: string,
  primaryHex: string,
  ringHex: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090e18';
  ctx.fillRect(0, 0, 512, 512);

  const rg = ctx.createRadialGradient(256, 256, 40, 256, 256, 250);
  rg.addColorStop(0, `${primaryHex}28`);
  rg.addColorStop(1, '#04070d');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(256, 256, 250, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ringHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 206, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 44);
  ctx.fillStyle = ringHex;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(sub, 256, 480);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
