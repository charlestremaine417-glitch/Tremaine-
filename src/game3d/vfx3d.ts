import * as THREE from 'three';
import { NetDomainState, NetVfxEvent } from './netTypes';

interface ActiveVfx3D {
  group: THREE.Group;
  life: number;
  maxLife: number;
  onUpdate: (dt: number, t: number) => void;
  dispose: () => void;
}

interface DebrisChunk3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
}

const _dirVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

const SHARED_SPARK_GEO = new THREE.ConeGeometry(0.068, 0.95, 4);
SHARED_SPARK_GEO.rotateX(Math.PI / 2);
SHARED_SPARK_GEO.userData.shared = true;

const SHARED_FLASH_GEO = new THREE.SphereGeometry(0.55, 8, 6);
SHARED_FLASH_GEO.userData.shared = true;

const SHARED_DEBRIS_GEO = new THREE.DodecahedronGeometry(0.36, 0);
SHARED_DEBRIS_GEO.userData.shared = true;

const SHARED_SLAB_GEO = new THREE.BoxGeometry(1.15, 0.42, 0.92);
SHARED_SLAB_GEO.userData.shared = true;

const SHARED_REBAR_GEO = new THREE.CylinderGeometry(0.045, 0.045, 1.85, 5);
SHARED_REBAR_GEO.userData.shared = true;

const SHARED_GLASS_GEO = new THREE.OctahedronGeometry(0.38, 0);
SHARED_GLASS_GEO.userData.shared = true;

const SHARED_SHARD_GEO = new THREE.TetrahedronGeometry(0.95, 0);
SHARED_SHARD_GEO.userData.shared = true;

const SHARED_SHOCK_GEO = new THREE.RingGeometry(0.68, 1.0, 26);
SHARED_SHOCK_GEO.userData.shared = true;

function makeAdditiveMat(color: THREE.Color | number | string, opacity = 0.9, side: THREE.Side = THREE.FrontSide) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

const SHARED_DECAL_GEO = new THREE.PlaneGeometry(1, 1);
SHARED_DECAL_GEO.rotateX(-Math.PI / 2);
SHARED_DECAL_GEO.userData.shared = true;

function createGroundCrackTexture(colorHex: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Scorch crater gradient
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  grad.addColorStop(0, 'rgba(3,5,10,0.92)');
  grad.addColorStop(0.32, 'rgba(10,14,22,0.72)');
  grad.addColorStop(0.68, 'rgba(15,23,42,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Concentric shatter ring
  ctx.strokeStyle = 'rgba(5,7,12,0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = size * (0.16 + (i % 3 === 0 ? 0.04 : -0.015) + Math.sin(i * 4.1) * 0.025);
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Jagged branching fissures (dark crevice + glowing energy core)
  const rays = 11;
  for (let r = 0; r < rays; r++) {
    const baseAngle = (r / rays) * Math.PI * 2 + Math.sin(r * 7.3) * 0.25;
    let px = cx + Math.cos(baseAngle) * 8;
    let py = cy + Math.sin(baseAngle) * 8;
    const pts: Array<[number, number]> = [[px, py]];
    const segs = 5;
    const maxLen = size * (0.34 + ((r * 13) % 10) * 0.014);
    for (let s = 1; s <= segs; s++) {
      const ang = baseAngle + Math.sin(r * 3.7 + s * 2.9) * 0.28;
      const step = maxLen / segs;
      px += Math.cos(ang) * step;
      py += Math.sin(ang) * step;
      pts.push([px, py]);
    }

    // Outer dark crack
    ctx.strokeStyle = 'rgba(2,4,8,0.96)';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    // Glowing cursed-energy fissure vein
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Fork branch
    const forkPt = pts[2];
    const forkAng = baseAngle + (r % 2 === 0 ? 0.55 : -0.55);
    const fx1 = forkPt[0] + Math.cos(forkAng) * 20;
    const fy1 = forkPt[1] + Math.sin(forkAng) * 20;
    const fx2 = fx1 + Math.cos(forkAng - 0.3) * 16;
    const fy2 = fy1 + Math.sin(forkAng - 0.3) * 16;
    ctx.strokeStyle = 'rgba(2,4,8,0.9)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(forkPt[0], forkPt[1]);
    ctx.lineTo(fx1, fy1);
    ctx.lineTo(fx2, fy2);
    ctx.stroke();
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(forkPt[0], forkPt[1]);
    ctx.lineTo(fx1, fy1);
    ctx.lineTo(fx2, fy2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class VfxManager3D {
  private static readonly MAX_EFFECTS = 44;
  private static readonly MAX_DEBRIS = 68;
  private static readonly MAX_DECALS = 14;
  private scene: THREE.Scene;
  private effects: ActiveVfx3D[] = [];
  private blueSingularities = new Map<string, ActiveVfx3D>();
  private debris: DebrisChunk3D[] = [];
  private decals: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; tex: THREE.CanvasTexture; life: number; maxLife: number }> = [];
  private domainGroup: THREE.Group | null = null;
  private domainKey = '';
  private domainRings: THREE.Mesh[] = [];
  private domainCrackMesh: THREE.Mesh | null = null;
  private domainOuterMat: THREE.MeshBasicMaterial | null = null;
  private domainSpawnAge = 0;
  private lastDomainElapsed = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public spawnGroundCrackDecal(x: number, z: number, radius: number, colorHex: string, duration = 7.5) {
    while (this.decals.length >= VfxManager3D.MAX_DECALS) {
      const oldest = this.decals.shift();
      if (oldest) {
        this.scene.remove(oldest.mesh);
        oldest.tex.dispose();
        oldest.mat.dispose();
      }
    }
    const tex = createGroundCrackTexture(colorHex);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(SHARED_DECAL_GEO, mat);
    mesh.position.set(x, 0.04, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    const scale = Math.max(2.6, radius * 1.9);
    mesh.scale.set(scale, 1, scale);
    this.scene.add(mesh);
    this.decals.push({ mesh, mat, tex, life: duration, maxLife: duration });
  }

  public spawnParticleShockwave3D(
    x: number,
    y: number,
    z: number,
    maxRadius: number,
    color: THREE.Color,
    accent: THREE.Color,
    count = 20
  ) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const primaryMat = makeAdditiveMat(color, 0.96);
    const accentMat = makeAdditiveMat(accent, 0.98);
    const waveRingMat = makeAdditiveMat(color, 0.88, THREE.DoubleSide);
    const waveRing = new THREE.Mesh(SHARED_SHOCK_GEO, waveRingMat);
    waveRing.rotation.x = -Math.PI / 2;
    g.add(waveRing);

    const nodes: Array<{ m: THREE.Mesh; ang: number; speed: number; lift: number }> = [];
    const safeCount = Math.min(26, Math.max(8, count));
    for (let i = 0; i < safeCount; i++) {
      const ang = (i / safeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const m = new THREE.Mesh(SHARED_SPARK_GEO, i % 2 === 0 ? primaryMat : accentMat);
      m.position.set(Math.cos(ang) * 0.4, 0.25, Math.sin(ang) * 0.4);
      m.rotation.y = -ang + Math.PI / 2;
      m.scale.setScalar(1.25);
      g.add(m);
      nodes.push({ m, ang, speed: maxRadius * (1.25 + Math.random() * 0.65), lift: 0.9 + Math.random() * 2.8 });
    }
    this.addEffect(g, 0.62, (dt, t) => {
      const eased = 1 - Math.pow(1 - t, 3);
      waveRing.scale.setScalar(0.8 + eased * maxRadius * 1.15);
      waveRingMat.opacity = 0.88 * (1 - t);
      const fade = 0.98 * (1 - t);
      primaryMat.opacity = fade;
      accentMat.opacity = fade;
      for (const n of nodes) {
        n.m.position.x += Math.cos(n.ang) * n.speed * dt;
        n.m.position.z += Math.sin(n.ang) * n.speed * dt;
        n.m.position.y += (n.lift - t * 3.8) * dt;
      }
    });
  }

  public clearBlueSingularity(actorId: string) {
    const existing = this.blueSingularities.get(actorId);
    if (existing) {
      existing.life = 0;
      this.blueSingularities.delete(actorId);
    }
  }

  public spawnFromEvent(ev: NetVfxEvent) {
    const ox = ev.origin[0];
    const oy = ev.origin[1];
    const oz = ev.origin[2];
    const dx = ev.dir[0];
    const dy = ev.dir[1];
    const dz = ev.dir[2];
    const color = new THREE.Color(ev.color);
    const accent = new THREE.Color(ev.accentColor || '#ffffff');

    // Floating Damage / Label Popups + Anime Hit Sparks for every target struck
    for (const h of ev.hits) {
      const pos =
        ev.moveId === 'unlimited-purple-200'
          ? [ox, oy + 0.8, oz]
          : ev.targetPos ?? [ox + dx * 2.5, oy + 0.5, oz + dz * 2.5];
      this.spawnPopupText(
        pos[0] + (Math.random() - 0.5) * 1.4,
        pos[1] + 1.35,
        pos[2] + (Math.random() - 0.5) * 1.4,
        h.label ? `${h.label} -${h.damage}` : `-${h.damage}`,
        h.guardBroken ? '#EF4444' : ev.color
      );
      this.spawnImpactBurst(pos[0], pos[1], pos[2], color, accent, ev.isBlackFlash ? 14 : 8);
    }

    if (ev.moveId === 'blue-singularity-spawn') {
      this.spawnBlueSingularity3D(ev.actorId, ox, oy, oz, Math.max(10, ev.duration || 12));
      return;
    }

    if (ev.moveId === 'yuki-super-black-hole') {
      this.spawnYukiBlackHole3D(ox, oy, oz, Math.max(16, ev.radius || 22));
      return;
    }

    if (ev.moveId === 'unlimited-purple-200') {
      this.clearBlueSingularity(ev.actorId);
      const sx = ev.targetPos ? ev.targetPos[0] : ox - dx * 12;
      const sy = ev.targetPos ? ev.targetPos[1] : oy;
      const sz = ev.targetPos ? ev.targetPos[2] : oz - dz * 12;
      this.spawnUnlimitedPurple2003D(ox, oy, oz, sx, sy, sz, Math.max(18, ev.radius || 21));
      return;
    }

    // Instant Domain Expansion Cast Explosion Wave (so Domain cast hits immediately!)
    if (ev.isDomain || ev.moveKind === 'domain-cast') {
      this.spawnDomainCastWave3D(ox, oz, Math.max(12, ev.radius || 18), color, accent);
      return;
    }

    if (ev.moveId === 'boogie-woogie') {
      this.spawnBoogieClap3D(ox, oy, oz, color, accent);
      return;
    }

    if (ev.isBlackFlash) {
      const pos = ev.targetPos ?? [ox + dx * 2.4, oy, oz + dz * 2.4];
      this.spawnBlackFlash3D(pos[0], pos[1], pos[2], color);
      return;
    }

    if (
      ev.isVerticalBeam ||
      ev.moveId === 'cannon-barrage' ||
      ev.moveId === 'sky-lightning-bolt' ||
      ev.moveId === 'soul-resonance' ||
      ev.moveId === 'subzero-pillar' ||
      ev.moveId === 'sketchbook-drop'
    ) {
      const tx = ev.targetPos ? ev.targetPos[0] : ox + dx * 7;
      const tz = ev.targetPos ? ev.targetPos[2] : oz + dz * 7;
      this.spawnVerticalSkyBeam(
        tx,
        tz,
        color,
        accent,
        Math.max(ev.duration, 1.55),
        Math.max(1.6, ev.radius * 0.45),
        ev.characterId,
        ev.moveId
      );
      return;
    }

    if (ev.isBeam || ev.moveKind === 'beam' || ev.moveKind === 'hold-beam') {
      this.spawnHorizontalBeam(
        ox,
        oy,
        oz,
        dx,
        dy,
        dz,
        Math.max(ev.range, 20),
        Math.max(0.85, ev.radius * 0.32),
        color,
        accent,
        Math.max(ev.duration, ev.characterId === 'ryu' ? 2.0 : 1.35),
        ev.characterId,
        ev.moveId
      );
      return;
    }

    if (ev.moveKind === 'meteor-drop') {
      const tx = ev.targetPos ? ev.targetPos[0] : ox + dx * 7;
      const tz = ev.targetPos ? ev.targetPos[2] : oz + dz * 7;
      const isBajrang =
        ev.characterId === 'luffy' ||
        ev.moveId === 'bajrang-gun' ||
        ev.moveId === 'su-luffy-bajrang-max' ||
        ev.moveId === 'super-luffy';
      if (isBajrang) {
        this.spawnBajrangFist3D(tx, tz, ev.moveId.startsWith('super-'));
      } else {
        this.spawnMeteorDrop3D(tx, tz, color, accent, ev.moveId.startsWith('super-'));
      }
      return;
    }

    if (ev.moveKind === 'fuga-arrow') {
      this.spawnProjectile3D(ox, oy, oz, dx, dy, dz, 34, 0.95, color, accent, 'fuga', () => {
        this.spawnFlamePillar3D(ox + dx * 12, 0, oz + dz * 12, color, accent);
      });
      return;
    }

    if (ev.moveKind === 'pull-orb' || ev.moveKind === 'repel-blast' || ev.moveId === 'hollow-purple') {
      const isPurple = ev.moveId === 'hollow-purple' || ev.moveId === 'super-gojo';
      const isPebble = ev.moveId === 'pebble-throw';
      const spd = isPurple ? 28 : isPebble ? 24 : ev.moveKind === 'pull-orb' ? 14 : 27;
      const rad = isPurple ? 2.4 : isPebble ? 0.52 : ev.moveId === 'max-blue' ? 1.9 : 1.15;
      this.spawnProjectile3D(ox, oy, oz, dx, dy, dz, spd, rad, color, accent, isPurple ? 'purple' : isPebble ? 'pebble' : 'orb');
      return;
    }

    if (ev.moveKind === 'slash-wave' || ev.moveKind === 'world-slash') {
      const isWorld = ev.moveKind === 'world-slash';
      this.spawnProjectile3D(
        ox,
        oy,
        oz,
        dx,
        dy,
        dz,
        isWorld ? 36 : 30,
        isWorld ? 3.4 : 1.75,
        color,
        accent,
        isWorld ? 'world-crescent' : 'crescent'
      );
      return;
    }

    if (ev.moveKind === 'volley' || ev.moveKind === 'supernova-burst') {
      const isSpear =
        ev.characterId === 'nobara' ||
        ev.characterId === 'uraume' ||
        ev.characterId === 'choso' ||
        ev.characterId === 'meimei' ||
        ev.characterId === 'dagon';
      const count = ev.moveId === 'max-nail-barrage' || ev.moveId === 'glacier-spears' ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.14;
        const sdx = dx * Math.cos(spread) - dz * Math.sin(spread);
        const sdz = dx * Math.sin(spread) + dz * Math.cos(spread);
        this.spawnProjectile3D(
          ox,
          oy + (i % 2) * 0.25,
          oz,
          sdx,
          dy,
          sdz,
          26 + i * 2,
          isSpear ? 0.54 : 0.5,
          color,
          accent,
          isSpear ? 'spear' : 'orb'
        );
      }
      if (ev.moveKind === 'supernova-burst' || ev.moveId === 'dreams') {
        this.spawnShockRing3D(ox, 0.2, oz, 6.5, color, 0.55);
        if (ev.moveId === 'dreams') {
          this.spawnShockRing3D(ox, 1.35, oz, 4.8, accent, 0.42);
          this.spawnPopupText(ox, oy + 1.2, oz, 'CLAP x50!', '#38BDF8');
        }
      }
      return;
    }

    if (ev.moveKind === 'target-swarm' || ev.moveKind === 'crush-doors' || ev.moveKind === 'target-pull') {
      const tx = ev.targetPos ? ev.targetPos[0] : ox;
      const tz = ev.targetPos ? ev.targetPos[2] : oz;
      this.spawnTargetBurst3D(tx, tz, color, accent, ev.characterId, ev.moveKind === 'crush-doors', ev.moveId);
      return;
    }

    if (ev.moveKind === 'radial-slashes') {
      this.spawnRadialSlashStorm3D(ox, oy, oz, Math.max(4.4, ev.radius * 0.92), color, accent);
      return;
    }

    if (ev.moveKind === 'ground-slam') {
      this.spawnGroundSlam3D(ox, oz, Math.max(4.4, ev.radius * 0.95), color, accent);
      return;
    }

    if (ev.moveKind === 'rapid-rush' || ev.moveKind === 'combo-rush' || ev.moveKind === 'cleave-grab' || ev.moveKind === 'hold-slash' || ev.moveKind === 'multi-strike') {
      this.spawnRushFlurry3D(ox, oy, oz, dx, dz, color, accent, ev.moveKind === 'multi-strike' ? 5 : 4);
      return;
    }

    if (ev.moveKind === 'divergent-hit') {
      this.spawnDivergentHit3D(ox + dx * 2.0, oy, oz + dz * 2.0, color, accent);
      return;
    }

    if (ev.moveKind === 'counter') {
      this.spawnCounterDome3D(ox, oy, oz, color, accent);
      return;
    }

    if (ev.moveKind === 'launcher-kick' || ev.moveKind === 'uppercut-surge' || ev.moveKind === 'dive-kick' || ev.moveKind === 'direction-kick') {
      this.spawnSpiralKickVfx3D(ox, oy, oz, dx, dz, color, accent, ev.moveKind === 'dive-kick');
      return;
    }

    if (ev.moveKind === 'blitz-tackle') {
      this.spawnBlitzCone3D(ox, oy, oz, dx, dz, color, accent);
      return;
    }

    if (ev.moveKind === 'target-slash') {
      const tx = ev.targetPos ? ev.targetPos[0] : ox + dx * 3.5;
      const tz = ev.targetPos ? ev.targetPos[2] : oz + dz * 3.5;
      this.spawnXCrossSlash3D(tx, oy, tz, color, accent);
      return;
    }

    if (ev.moveKind === 'speech-freeze') {
      this.spawnCursedSpeechWave3D(ox, oy, oz, dx, dz, color, accent);
      return;
    }

    if (ev.moveKind === 'sky-break') {
      this.spawnSkyGlassShatter3D(ox + dx * 2.6, oy, oz + dz * 2.6, color, accent);
      return;
    }

    if (ev.moveKind === 'swarm-bite') {
      const tx = ev.targetPos ? ev.targetPos[0] : ox + dx * 5;
      const tz = ev.targetPos ? ev.targetPos[2] : oz + dz * 5;
      this.spawnSwarmVortex3D(tx, oy, tz, color, accent);
      return;
    }

    if (ev.moveKind === 'm1' || ev.moveKind === 'uppercut' || ev.moveKind === 'downslam') {
      this.spawnSlashArc3D(
        ox + dx * 1.35,
        oy,
        oz + dz * 1.35,
        dx,
        dz,
        ev.moveKind === 'm1' ? 1.75 : 2.55,
        color,
        accent,
        ev.moveKind === 'uppercut'
      );
      if (ev.moveKind === 'downslam') {
        this.spawnGroundSlam3D(ox + dx * 1.4, oz + dz * 1.4, 4.2, color, accent);
      }
      return;
    }

    // Awakening / Buff Surge / Teleport / Special Aura Eruption
    this.spawnAwakenSurge3D(ox, oz, Math.max(4.5, ev.radius * 0.9), color, accent);
  }

  public spawnPropDebris(
    x: number,
    z: number,
    colorHex: number,
    y = 1.1,
    kind: 'prop' | 'wall' | 'glass' | 'screen' | 'roof' | 'train' = 'prop'
  ) {
    const isHeavy = kind === 'wall' || kind === 'roof' || kind === 'train';
    const isGlass = kind === 'glass' || kind === 'screen';
    const count = isHeavy ? 14 : isGlass ? 10 : 6;
    const concreteMat = new THREE.MeshStandardMaterial({
      color: isHeavy ? colorHex : colorHex,
      roughness: isGlass ? 0.14 : 0.84,
      metalness: isGlass ? 0.45 : kind === 'train' ? 0.65 : 0.12,
      ...(isGlass
        ? {
            emissive: colorHex,
            emissiveIntensity: kind === 'screen' ? 1.15 : 0.45,
            transparent: true,
            opacity: 0.86,
          }
        : {}),
    });
    const rebarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.82 });

    // Expanding dust/smoke shock ring for heavy building breaches
    if (isHeavy) {
      const col = new THREE.Color(kind === 'train' ? 0xfbbf24 : 0x94a3b8);
      this.spawnShockRing3D(x, Math.max(0.25, y * 0.2), z, 6.2, col, 0.72);
      this.spawnImpactBurst(x, Math.max(1.2, y), z, col, new THREE.Color('#e2e8f0'), 10);
    } else if (isGlass) {
      this.spawnImpactBurst(x, Math.max(1.2, y), z, new THREE.Color(colorHex), new THREE.Color('#ffffff'), 8);
    }

    for (let i = 0; i < count; i++) {
      if (this.debris.length >= VfxManager3D.MAX_DEBRIS) {
        const oldest = this.debris.shift();
        if (oldest) this.scene.remove(oldest.mesh);
      }
      const isRebar = isHeavy && i % 5 === 0;
      const geoPick = isGlass
        ? SHARED_GLASS_GEO
        : isRebar
        ? SHARED_REBAR_GEO
        : isHeavy && i % 2 === 0
        ? SHARED_SLAB_GEO
        : SHARED_DEBRIS_GEO;
      const mesh = new THREE.Mesh(geoPick, isRebar ? rebarMat : concreteMat);
      const spread = isHeavy ? 4.2 : isGlass ? 3.2 : 1.5;
      const vyBase = isHeavy ? 6.5 : 5.0;
      mesh.position.set(
        x + (Math.random() - 0.5) * spread,
        Math.max(0.45, y + (Math.random() - 0.45) * (isHeavy ? 2.8 : 1.2)),
        z + (Math.random() - 0.5) * spread
      );
      if (isRebar) {
        mesh.scale.set(1, 0.7 + Math.random() * 0.7, 1);
      } else if (isHeavy) {
        const sc = 0.75 + Math.random() * 1.15;
        mesh.scale.set(sc, sc * (0.65 + Math.random() * 0.75), sc);
      } else if (isGlass) {
        mesh.scale.set(0.55 + Math.random() * 0.85, 0.8 + Math.random() * 1.15, 0.35 + Math.random() * 0.35);
      } else {
        mesh.scale.set(0.7 + Math.random() * 0.7, 0.5 + Math.random() * 0.8, 0.7 + Math.random() * 0.7);
      }
      this.scene.add(mesh);
      this.debris.push({
        mesh,
        vx: (Math.random() - 0.5) * (isHeavy ? 20 : 15),
        vy: vyBase + Math.random() * (isHeavy ? 11 : 9),
        vz: (Math.random() - 0.5) * (isHeavy ? 20 : 15),
        rx: (Math.random() - 0.5) * (isHeavy ? 9 : 13),
        ry: (Math.random() - 0.5) * (isHeavy ? 9 : 13),
        life: isHeavy ? 2.15 : 1.45,
      });
    }
  }

  public syncDomain(domain: NetDomainState | null, elapsed: number) {
    if (!domain) {
      if (this.domainGroup) {
        this.scene.remove(this.domainGroup);
        this.domainGroup.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
        this.domainGroup = null;
        this.domainKey = '';
        this.domainRings = [];
        this.domainCrackMesh = null;
        this.domainOuterMat = null;
      }
      return;
    }

    const key = `${domain.ownerId}:${domain.characterId}:${domain.title}`;
    if (key !== this.domainKey) {
      this.syncDomain(null, elapsed);
      this.domainKey = key;
      this.domainSpawnAge = 0;
      this.lastDomainElapsed = elapsed;
      const g = new THREE.Group();
      g.position.set(domain.x, 0, domain.z);
      g.scale.setScalar(0.05);

      const isOpenShrine = !domain.hasBarrier || domain.characterId === 'sukuna' || domain.characterId === 'yuji';
      const col = new THREE.Color(domain.color);
      this.domainRings = [];

      if (!isOpenShrine) {
        const outerMat = new THREE.MeshBasicMaterial({
          color: 0x050711,
          transparent: true,
          opacity: 0.8,
          side: THREE.FrontSide,
          depthWrite: false,
        });
        this.domainOuterMat = outerMat;
        const outerDome = new THREE.Mesh(
          new THREE.SphereGeometry(domain.radius, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.62),
          outerMat
        );
        outerDome.position.y = -1.2;
        outerDome.renderOrder = 4;

        const innerSky = new THREE.Mesh(
          new THREE.SphereGeometry(domain.radius - 0.14, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.36,
            side: THREE.BackSide,
            depthWrite: false,
          })
        );
        innerSky.position.y = -1.2;
        innerSky.renderOrder = 5;

        const wireDome = new THREE.Mesh(
          new THREE.SphereGeometry(domain.radius + 0.08, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
          makeAdditiveMat(col, 0.48)
        );
        wireDome.position.y = -1.2;
        (wireDome.material as THREE.MeshBasicMaterial).wireframe = true;

        const crackMesh = new THREE.Mesh(
          new THREE.IcosahedronGeometry(domain.radius + 0.18, 2),
          new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            wireframe: true,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
          })
        );
        crackMesh.position.y = -1.2;
        this.domainCrackMesh = crackMesh;

        g.add(outerDome, innerSky, wireDome, crackMesh);

        if (domain.characterId === 'yuta') {
          const bladeGeo = new THREE.BoxGeometry(0.12, 2.8, 0.24);
          const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: col, emissiveIntensity: 0.95, metalness: 0.85 });
          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2;
            const r = domain.radius * 0.55 + (i % 2) * 2.5;
            const sword = new THREE.Mesh(bladeGeo, bladeMat);
            sword.position.set(Math.cos(ang) * r, 1.2, Math.sin(ang) * r);
            sword.rotation.set(((i % 3) - 1) * 0.18, ang, (i % 2 === 0 ? 1 : -1) * 0.16);
            g.add(sword);
          }
        } else {
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2;
            const pillar = new THREE.Mesh(
              new THREE.BoxGeometry(0.65, 5.4, 0.65),
              new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: col, emissiveIntensity: 1.2 })
            );
            pillar.position.set(Math.cos(ang) * (domain.radius * 0.72), 2.6, Math.sin(ang) * (domain.radius * 0.72));
            g.add(pillar);
          }
        }
      } else {
        const shrineMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.65 });
        const crimsonMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.35 });
        const pillarGeo = new THREE.CylinderGeometry(0.55, 0.72, 7.8, 8);
        for (const [px, pz] of [
          [-2.8, -2.5],
          [2.8, -2.5],
          [-2.8, 0.8],
          [2.8, 0.8],
        ]) {
          const p = new THREE.Mesh(pillarGeo, crimsonMat);
          p.position.set(px, 3.9, pz);
          g.add(p);
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.85, 5.2), shrineMat);
        lintel.position.set(0, 7.6, -0.85);
        const roofPeak = new THREE.Mesh(new THREE.ConeGeometry(6.0, 3.4, 4), shrineMat);
        roofPeak.rotation.y = Math.PI / 4;
        roofPeak.position.set(0, 9.6, -0.85);
        const shrineDome = new THREE.Mesh(
          new THREE.SphereGeometry(domain.radius, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
          new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.3, depthWrite: false })
        );
        g.add(lintel, roofPeak, shrineDome);
        this.domainCrackMesh = shrineDome;
      }

      const floorDisk = new THREE.Mesh(
        new THREE.CircleGeometry(domain.radius - 0.3, 48),
        makeAdditiveMat(col, 0.22, THREE.DoubleSide)
      );
      floorDisk.rotation.x = -Math.PI / 2;
      floorDisk.position.y = 0.05;
      g.add(floorDisk);

      const floorRing = new THREE.Mesh(
        new THREE.RingGeometry(domain.radius - 0.9, domain.radius, 48),
        makeAdditiveMat(col, 0.95, THREE.DoubleSide)
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = 0.09;
      g.add(floorRing);

      const haloRing = new THREE.Mesh(
        new THREE.TorusGeometry(domain.radius * 0.58, 0.2, 8, 44),
        makeAdditiveMat(0xffffff, 0.72)
      );
      haloRing.position.y = 8.4;
      haloRing.rotation.x = Math.PI / 2.3;
      g.add(haloRing);

      const haloRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(domain.radius * 0.42, 0.16, 8, 36),
        makeAdditiveMat(col, 0.8)
      );
      haloRing2.position.y = 10.2;
      haloRing2.rotation.x = -Math.PI / 2.6;
      g.add(haloRing2);
      this.domainRings = [haloRing, haloRing2];

      this.scene.add(g);
      this.domainGroup = g;
    }

    const dtEl = Math.min(0.06, Math.max(0, elapsed - this.lastDomainElapsed));
    this.lastDomainElapsed = elapsed;
    this.domainSpawnAge += dtEl;
    if (this.domainGroup) {
      const spawnProg = Math.min(1, this.domainSpawnAge / 0.42);
      const eased = 1 - Math.pow(1 - spawnProg, 3);
      this.domainGroup.scale.setScalar(0.05 + 0.95 * eased);
    }

    const hpRatio = domain.maxBarrierHp > 0 ? domain.barrierHp / domain.maxBarrierHp : 1;
    const timeLow = domain.timer <= 3.5 ? 1 - domain.timer / 3.5 : 0;
    const dmgFrac = Math.max(timeLow, 1 - hpRatio);
    if (this.domainCrackMesh) {
      const mat = this.domainCrackMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.95, (domain.hasBarrier ? 0.05 : 0.3) + dmgFrac * (0.55 + Math.sin(elapsed * 20) * 0.25));
      if (dmgFrac > 0.35) {
        mat.color.set(Math.sin(elapsed * 22) > 0 ? 0xfef08a : 0xef4444);
      }
    }
    if (this.domainOuterMat) {
      this.domainOuterMat.opacity = Math.max(0.35, 0.8 - dmgFrac * 0.32);
    }

    for (let i = 0; i < this.domainRings.length; i++) {
      const r = this.domainRings[i];
      r.rotation.z = elapsed * (i % 2 === 0 ? 0.95 : -1.15);
      r.rotation.y = elapsed * 0.5;
    }
  }

  public spawnDomainShatter3D(x: number, z: number, radius: number, colorHex: string, label = 'DOMAIN SHATTERED!') {
    const col = new THREE.Color(colorHex);
    const white = new THREE.Color('#ffffff');
    this.spawnShockRing3D(x, 0.25, z, radius * 1.15, col, 0.85);
    this.spawnShockRing3D(x, 2.0, z, radius * 0.9, white, 0.7);
    this.spawnParticleShockwave3D(x, 0.35, z, radius * 0.95, col, white, 24);
    this.spawnGroundCrackDecal(x, z, radius * 0.8, colorHex, 9.5);
    this.spawnImpactBurst(x, 4.0, z, col, white, 14);
    this.spawnPopupText(x, 5.2, z, label, colorHex);

    const shardMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: col,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.6,
    });
    for (let i = 0; i < 18; i++) {
      if (this.debris.length >= VfxManager3D.MAX_DEBRIS) {
        const oldest = this.debris.shift();
        if (oldest) this.scene.remove(oldest.mesh);
      }
      const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
      const elev = 1.5 + Math.random() * 11;
      const r = radius * (0.55 + Math.random() * 0.4);
      const mesh = new THREE.Mesh(SHARED_SHARD_GEO, shardMat);
      mesh.position.set(x + Math.cos(ang) * r, elev, z + Math.sin(ang) * r);
      mesh.scale.set(0.6 + Math.random() * 1.1, 0.8 + Math.random() * 1.3, 0.5);
      this.scene.add(mesh);
      this.debris.push({
        mesh,
        vx: Math.cos(ang) * (8 + Math.random() * 10),
        vy: 3 + Math.random() * 8,
        vz: Math.sin(ang) * (8 + Math.random() * 10),
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        life: 1.55,
      });
    }
  }

  public update(dt: number) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= dt;
      const t = 1 - Math.max(0, fx.life) / fx.maxLife;
      fx.onUpdate(dt, t);
      if (fx.life <= 0) {
        this.scene.remove(fx.group);
        fx.dispose();
        this.effects.splice(i, 1);
      }
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.vy -= 28 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.rx * dt;
      d.mesh.rotation.y += d.ry * dt;
      if (d.mesh.position.y < 0.2) {
        d.mesh.position.y = 0.2;
        d.vy = Math.abs(d.vy) * 0.32;
        d.vx *= 0.65;
        d.vz *= 0.65;
      }
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
      }
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      const dec = this.decals[i];
      dec.life -= dt;
      const frac = Math.max(0, dec.life) / dec.maxLife;
      dec.mat.opacity = frac < 0.25 ? (frac / 0.25) * 0.94 : 0.94;
      if (dec.life <= 0) {
        this.scene.remove(dec.mesh);
        dec.tex.dispose();
        dec.mat.dispose();
        this.decals.splice(i, 1);
      }
    }
  }

  private addEffect(group: THREE.Group, duration: number, onUpdate: (dt: number, t: number) => void): ActiveVfx3D {
    while (this.effects.length >= VfxManager3D.MAX_EFFECTS) {
      const dropIdx = this.effects.findIndex((e) => {
        for (const s of this.blueSingularities.values()) {
          if (s === e) return false;
        }
        return true;
      });
      if (dropIdx < 0) break;
      const [oldest] = this.effects.splice(dropIdx, 1);
      this.scene.remove(oldest.group);
      oldest.dispose();
    }
    this.scene.add(group);
    const fx: ActiveVfx3D = {
      group,
      life: duration,
      maxLife: duration,
      onUpdate,
      dispose: () => {
        const disposedMats = new Set<THREE.Material>();
        group.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
            if ('geometry' in obj && obj.geometry && !obj.geometry.userData?.shared) {
              obj.geometry.dispose();
            }
            const mat = obj.material;
            if (Array.isArray(mat)) {
              for (const m of mat) {
                if (!disposedMats.has(m)) {
                  disposedMats.add(m);
                  m.dispose();
                }
              }
            } else if (mat && !disposedMats.has(mat)) {
              disposedMats.add(mat);
              if (mat instanceof THREE.SpriteMaterial && mat.map) mat.map.dispose();
              mat.dispose();
            }
          }
        });
      },
    };
    this.effects.push(fx);
    return fx;
  }

  private spawnBlueSingularity3D(actorId: string, x: number, y: number, z: number, duration: number) {
    this.clearBlueSingularity(actorId);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0x041226 })
    );
    const sheath = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 20, 14),
      makeAdditiveMat(0x0ea5e9, 0.78)
    );
    const outerHalo = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 18, 12),
      makeAdditiveMat(0x7dd3fc, 0.35)
    );
    const ring1 = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.45, 32),
      makeAdditiveMat(0x38bdf8, 0.94, THREE.DoubleSide)
    );
    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(2.3, 2.7, 32),
      makeAdditiveMat(0xe0f2fe, 0.85, THREE.DoubleSide)
    );
    ring2.rotation.x = Math.PI / 2.2;
    const groundMarker = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.4, 32),
      makeAdditiveMat(0x38bdf8, 0.55, THREE.DoubleSide)
    );
    groundMarker.rotation.x = -Math.PI / 2;
    groundMarker.position.y = -y + 0.08;

    g.add(core, sheath, outerHalo, ring1, ring2, groundMarker);
    this.spawnShockRing3D(x, 0.18, z, 5.5, new THREE.Color('#38BDF8'), 0.5);
    this.spawnPopupText(x, y + 2.5, z, 'LAPSE BLUE CORE · HIT WITH RED!', '#38BDF8');

    const fx = this.addEffect(g, duration, (dt, t) => {
      const pulse = 1 + Math.sin(t * 26) * 0.12;
      sheath.scale.setScalar(pulse);
      outerHalo.scale.setScalar(1 + Math.cos(t * 18) * 0.15);
      ring1.rotation.y += dt * 4.2;
      ring1.rotation.x += dt * 2.1;
      ring2.rotation.z -= dt * 5.0;
      const fade = t > 0.85 ? (1 - t) / 0.15 : 1;
      (sheath.material as THREE.MeshBasicMaterial).opacity = 0.78 * fade;
      (outerHalo.material as THREE.MeshBasicMaterial).opacity = 0.35 * fade;
      (ring1.material as THREE.MeshBasicMaterial).opacity = 0.94 * fade;
      (ring2.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
      (groundMarker.material as THREE.MeshBasicMaterial).opacity = 0.55 * fade;
      if (t >= 0.99) {
        this.blueSingularities.delete(actorId);
      }
    });
    this.blueSingularities.set(actorId, fx);
  }

  private spawnUnlimitedPurple2003D(
    bx: number,
    by: number,
    bz: number,
    sx: number,
    sy: number,
    sz: number,
    radius: number
  ) {
    // 1) Incoming Reversal Red orb flying from Gojo into the Blue Singularity
    const redBolt = new THREE.Group();
    redBolt.position.set(sx, sy, sz);
    const redCore = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), makeAdditiveMat(0xffffff, 0.98));
    const redGlow = new THREE.Mesh(new THREE.SphereGeometry(1.45, 14, 10), makeAdditiveMat(0xef4444, 0.88));
    redBolt.add(redCore, redGlow);
    this.addEffect(redBolt, 0.2, (_dt, t) => {
      const k = Math.min(1, t / 0.82);
      redBolt.position.set(
        THREE.MathUtils.lerp(sx, bx, k),
        THREE.MathUtils.lerp(sy, by, k),
        THREE.MathUtils.lerp(sz, bz, k)
      );
      redBolt.scale.setScalar(1 + t * 0.5);
    });

    // 2) Colossal 200% Hollow Purple Fusion Detonation!
    const g = new THREE.Group();
    g.position.set(bx, by, bz);

    const whiteFlash = new THREE.Mesh(new THREE.SphereGeometry(3.5, 20, 14), makeAdditiveMat(0xffffff, 0.98));
    const purpleDome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 20),
      makeAdditiveMat(0xa855f7, 0.55, THREE.DoubleSide)
    );
    const voidSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 24, 16),
      makeAdditiveMat(0x38bdf8, 0.42, THREE.DoubleSide)
    );
    const skyPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 7.6, 44, 20, 1, true),
      makeAdditiveMat(0xc084fc, 0.68, THREE.DoubleSide)
    );
    skyPillar.position.y = 18 - by;

    const ringA = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.55, radius * 0.72, 42),
      makeAdditiveMat(0xe879f9, 0.95, THREE.DoubleSide)
    );
    ringA.rotation.x = Math.PI / 3;
    const ringB = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.72, radius * 0.92, 42),
      makeAdditiveMat(0x38bdf8, 0.9, THREE.DoubleSide)
    );
    ringB.rotation.x = -Math.PI / 2.6;

    const spikeGeo = new THREE.ConeGeometry(0.28, radius * 1.45, 4);
    const spikes: THREE.Mesh[] = [];
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Mesh(
        spikeGeo,
        makeAdditiveMat(i % 3 === 0 ? 0xffffff : i % 2 === 0 ? 0xa855f7 : 0xef4444, 0.96)
      );
      sp.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      g.add(sp);
      spikes.push(sp);
    }

    g.add(whiteFlash, purpleDome, voidSphere, skyPillar, ringA, ringB);
    this.spawnShockRing3D(bx, 0.22, bz, radius * 1.35, new THREE.Color('#A855F7'), 1.15);
    this.spawnShockRing3D(bx, 0.42, bz, radius * 1.05, new THREE.Color('#38BDF8'), 0.95);
    this.spawnParticleShockwave3D(bx, 0.35, bz, radius * 0.95, new THREE.Color('#A855F7'), new THREE.Color('#EF4444'), 24);
    this.spawnGroundCrackDecal(bx, bz, radius * 0.65, '#A855F7', 9.0);
    this.spawnImpactBurst(bx, by, bz, new THREE.Color('#A855F7'), new THREE.Color('#EF4444'), 16);
    this.spawnPopupText(bx, by + 3.4, bz, '200% HOLLOW PURPLE!!', '#E879F9');

    this.addEffect(g, 1.85, (dt, t) => {
      const expand = Math.min(1, t * 2.8);
      const ease = 1 - Math.pow(1 - expand, 3);
      const fade = t > 0.55 ? (1 - t) / 0.45 : 1;

      purpleDome.scale.setScalar(1.8 + ease * (radius * 0.95));
      voidSphere.scale.setScalar(1.2 + ease * (radius * 0.78));
      whiteFlash.scale.setScalar(1 + t * 5.2);
      ringA.rotation.z += dt * 5.5;
      ringB.rotation.z -= dt * 4.5;
      ringA.scale.setScalar(0.3 + ease * 0.95);
      ringB.scale.setScalar(0.25 + ease * 1.0);
      skyPillar.scale.set(1 + t * 0.8, 1, 1 + t * 0.8);

      (whiteFlash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.98 * (1 - t * 3.8));
      (purpleDome.material as THREE.MeshBasicMaterial).opacity = 0.55 * fade;
      (voidSphere.material as THREE.MeshBasicMaterial).opacity = 0.42 * fade;
      (skyPillar.material as THREE.MeshBasicMaterial).opacity = 0.68 * fade;
      (ringA.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
      (ringB.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      for (const sp of spikes) {
        (sp.material as THREE.MeshBasicMaterial).opacity = 0.96 * fade;
      }
    });
  }

  private spawnYukiBlackHole3D(x: number, y: number, z: number, radius: number) {
    const g = new THREE.Group();
    const cy = Math.max(2.6, y + 1.2);
    g.position.set(x, cy, z);

    const eventHorizon = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 20),
      new THREE.MeshBasicMaterial({ color: 0x020205 })
    );
    const photonShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.06, 24, 16),
      makeAdditiveMat(0xfef08a, 0.72, THREE.BackSide)
    );
    const gravityLensing = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 22, 14),
      makeAdditiveMat(0xec4899, 0.26, THREE.DoubleSide)
    );

    const accretionInner = new THREE.Mesh(
      new THREE.RingGeometry(1.22, 1.95, 42),
      makeAdditiveMat(0xf59e0b, 0.95, THREE.DoubleSide)
    );
    accretionInner.rotation.x = Math.PI / 2.3;

    const accretionOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.75, 42),
      makeAdditiveMat(0xec4899, 0.85, THREE.DoubleSide)
    );
    accretionOuter.rotation.set(Math.PI / 2.05, 0.24, 0);

    const verticalHalo = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.45, 36),
      makeAdditiveMat(0xffffff, 0.88, THREE.DoubleSide)
    );

    g.add(eventHorizon, photonShell, gravityLensing, accretionInner, accretionOuter, verticalHalo);
    this.spawnShockRing3D(x, 0.22, z, radius * 1.15, new THREE.Color('#EC4899'), 1.25);
    this.spawnShockRing3D(x, 0.38, z, radius * 0.88, new THREE.Color('#F59E0B'), 1.0);
    this.spawnParticleShockwave3D(x, 0.32, z, radius * 0.85, new THREE.Color('#EC4899'), new THREE.Color('#F59E0B'), 22);
    this.spawnGroundCrackDecal(x, z, radius * 0.72, '#EC4899', 10.0);
    this.spawnImpactBurst(x, cy, z, new THREE.Color('#EC4899'), new THREE.Color('#F59E0B'), 16);
    this.spawnPopupText(x, cy + 4.4, z, 'MAXIMUM: BLACK HOLE!!', '#EC4899');

    const maxCoreR = Math.max(4.8, radius * 0.38);
    this.addEffect(g, 2.35, (dt, t) => {
      const grow = Math.min(1, t * 2.6);
      const ease = 1 - Math.pow(1 - grow, 3);
      const fade = t > 0.72 ? (1 - t) / 0.28 : 1;
      const coreScale = (0.4 + ease * 0.95) * maxCoreR * fade;

      eventHorizon.scale.setScalar(Math.max(0.2, coreScale));
      photonShell.scale.setScalar(Math.max(0.22, coreScale));
      gravityLensing.scale.setScalar(Math.max(0.3, coreScale * (1 + Math.sin(t * 24) * 0.05)));

      const diskScale = (0.45 + ease * 1.0) * maxCoreR * fade;
      accretionInner.scale.setScalar(Math.max(0.2, diskScale));
      accretionOuter.scale.setScalar(Math.max(0.2, diskScale));
      verticalHalo.scale.setScalar(Math.max(0.2, diskScale));

      accretionInner.rotation.z += dt * 7.5;
      accretionOuter.rotation.z -= dt * 5.2;
      verticalHalo.rotation.y += dt * 4.5;

      (photonShell.material as THREE.MeshBasicMaterial).opacity = 0.72 * fade;
      (gravityLensing.material as THREE.MeshBasicMaterial).opacity = 0.26 * fade;
      (accretionInner.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
      (accretionOuter.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
      (verticalHalo.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
    });
  }

  private spawnDomainCastWave3D(x: number, z: number, radius: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const waveSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
      makeAdditiveMat(color, 0.78, THREE.DoubleSide)
    );
    const whiteFlashCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 20, 14),
      makeAdditiveMat(0xffffff, 0.9, THREE.DoubleSide)
    );
    whiteFlashCore.position.y = 1.4;
    const skyPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.6, 32, 18, 1, true),
      makeAdditiveMat(accent, 0.72, THREE.DoubleSide)
    );
    skyPillar.position.y = 16;
    const sweepTorus = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.45, 0.22, 8, 44),
      makeAdditiveMat(0xffffff, 0.92)
    );
    sweepTorus.rotation.x = Math.PI / 2;
    sweepTorus.position.y = 0.5;
    g.add(waveSphere, whiteFlashCore, skyPillar, sweepTorus);
    this.spawnShockRing3D(x, 0.2, z, radius * 1.15, color, 0.78);
    this.spawnShockRing3D(x, 0.9, z, radius * 0.85, accent, 0.58);
    this.spawnParticleShockwave3D(x, 0.3, z, radius * 0.95, color, accent, 24);
    this.spawnGroundCrackDecal(x, z, radius * 0.62, '#' + color.getHexString(), 9.0);
    this.spawnImpactBurst(x, 1.5, z, color, accent, 26);
    this.addEffect(g, 0.92, (dt, t) => {
      const eased = 1 - Math.pow(1 - t, 3);
      const s = 1 + eased * radius;
      waveSphere.scale.setScalar(s);
      whiteFlashCore.scale.setScalar(1 + t * 5.2);
      sweepTorus.scale.setScalar(0.2 + eased * 2.1);
      sweepTorus.position.y = 0.5 + eased * 8.5;
      skyPillar.rotation.y += dt * 4;
      (waveSphere.material as THREE.MeshBasicMaterial).opacity = 0.78 * (1 - t);
      (whiteFlashCore.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - t * 2.2));
      (skyPillar.material as THREE.MeshBasicMaterial).opacity = 0.72 * (1 - t);
      (sweepTorus.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - t);
    });
  }

  private spawnHorizontalBeam(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    length: number,
    radius: number,
    color: THREE.Color,
    accent: THREE.Color,
    duration: number,
    characterId?: string,
    moveId?: string
  ) {
    const g = new THREE.Group();
    g.position.set(ox, oy, oz);
    _dirVec.set(dx, dy, dz).normalize();
    _quat.setFromUnitVectors(_upVec, _dirVec);
    g.quaternion.copy(_quat);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.45, radius * 0.58, length, 14, 1, false),
      makeAdditiveMat(0xffffff, 0.98)
    );
    core.position.y = length / 2;

    const sheath = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.25, length, 16, 1, true),
      makeAdditiveMat(color, 0.72, THREE.DoubleSide)
    );
    sheath.position.y = length / 2;

    const aura = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.55, radius * 1.75, length, 14, 1, true),
      makeAdditiveMat(accent, 0.34, THREE.DoubleSide)
    );
    aura.position.y = length / 2;

    // Helical anime beam spiral ribbon around the plasma beam!
    const helixPts: THREE.Vector3[] = [];
    const turns = 5;
    for (let i = 0; i <= 48; i++) {
      const f = i / 48;
      const ang = f * Math.PI * 2 * turns;
      helixPts.push(new THREE.Vector3(Math.cos(ang) * radius * 1.24, f * length, Math.sin(ang) * radius * 1.24));
    }
    const helixCurve = new THREE.CatmullRomCurve3(helixPts);
    const helixMesh = new THREE.Mesh(
      new THREE.TubeGeometry(helixCurve, 44, Math.max(0.055, radius * 0.085), 6, false),
      makeAdditiveMat(accent, 0.9)
    );

    const muzzleSphere = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.65, 16, 12),
      makeAdditiveMat(accent, 0.94)
    );
    g.add(core, sheath, aura, helixMesh, muzzleSphere);

    const rings: THREE.Mesh[] = [];
    const ringCount = moveId?.startsWith('super-') || characterId === 'ryu' || characterId === 'kenjaku' ? 7 : 5;
    for (let i = 0; i < ringCount; i++) {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(radius * 1.18, radius * 1.78, 24),
        makeAdditiveMat(i % 2 === 0 ? accent : color, 0.92, THREE.DoubleSide)
      );
      r.rotation.x = Math.PI / 2;
      r.position.y = (i / ringCount) * length;
      g.add(r);
      rings.push(r);
    }

    this.addEffect(g, duration, (dt, t) => {
      const pulse = 1 + Math.sin(t * 34) * 0.14;
      const fade = t > 0.76 ? (1 - t) / 0.24 : 1;
      sheath.scale.set(pulse, 1, pulse);
      core.scale.set(pulse * 0.88, 1, pulse * 0.88);
      aura.scale.set(pulse * 1.06, 1, pulse * 1.06);
      helixMesh.rotation.y += dt * 16;
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        r.position.y = (r.position.y + dt * 30) % length;
        r.rotation.z += dt * 8;
        (r.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
      }
      (core.material as THREE.MeshBasicMaterial).opacity = 0.98 * fade;
      (sheath.material as THREE.MeshBasicMaterial).opacity = 0.72 * fade;
      (aura.material as THREE.MeshBasicMaterial).opacity = 0.34 * fade;
      (helixMesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      (muzzleSphere.material as THREE.MeshBasicMaterial).opacity = 0.94 * fade;
    });
  }

  private spawnVerticalSkyBeam(
    tx: number,
    tz: number,
    color: THREE.Color,
    accent: THREE.Color,
    duration: number,
    radius: number,
    characterId?: string,
    moveId?: string
  ) {
    const g = new THREE.Group();
    g.position.set(tx, 0, tz);
    const height = 32;
    const isIce = characterId === 'uraume' || moveId === 'super-uraume';
    const isLightning = characterId === 'kashimo' || moveId === 'sky-lightning-bolt' || moveId === 'super-kashimo';

    const core = new THREE.Mesh(
      isIce
        ? new THREE.ConeGeometry(radius * 1.25, 16, 6)
        : new THREE.CylinderGeometry(radius * 0.42, radius * 0.72, height, 14),
      makeAdditiveMat(isIce ? accent : 0xffffff, 0.96)
    );
    core.position.y = isIce ? 8 : height / 2;

    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.95, radius * 1.48, height, 16, 1, true),
      makeAdditiveMat(color, 0.65, THREE.DoubleSide)
    );
    outer.position.y = height / 2;

    const skyHalo = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.45, radius * 2.15, 28),
      makeAdditiveMat(accent, 0.92, THREE.DoubleSide)
    );
    skyHalo.rotation.x = Math.PI / 2;
    skyHalo.position.y = 14;

    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.75, radius * 2.6, 28),
      makeAdditiveMat(accent, 0.92, THREE.DoubleSide)
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.12;
    g.add(core, outer, skyHalo, baseRing);

    // Extra Ice Glacier Crystals OR Sharp Tapered Lightning Needles
    const extras: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      if (isIce) {
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 5.2 + (i % 2) * 2.5, 5),
          new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: color, emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.15 })
        );
        spike.position.set(Math.cos(ang) * radius * 1.35, 2.2, Math.sin(ang) * radius * 1.35);
        spike.rotation.set(Math.sin(ang) * 0.35, ang, -Math.cos(ang) * 0.35);
        g.add(spike);
        extras.push(spike);
      } else {
        const bolt = new THREE.Mesh(
          new THREE.ConeGeometry(isLightning ? 0.16 : 0.11, 14, 4),
          makeAdditiveMat(i % 2 === 0 ? accent : color, 0.94)
        );
        bolt.position.set(Math.cos(ang) * radius * 1.2, 7.2, Math.sin(ang) * radius * 1.2);
        bolt.rotation.z = (Math.random() - 0.5) * 0.42;
        bolt.rotation.x = (Math.random() - 0.5) * 0.25;
        g.add(bolt);
        extras.push(bolt);
      }
    }

    this.spawnImpactBurst(tx, 1.0, tz, color, accent, 20);
    this.spawnShockRing3D(tx, 0.18, tz, radius * 3.5, color, 0.72);

    this.addEffect(g, duration, (dt, t) => {
      const fade = t > 0.74 ? (1 - t) / 0.26 : 1;
      const s = 1 + Math.sin(t * 36) * 0.15;
      outer.scale.set(s, 1, s);
      baseRing.scale.setScalar(1 + t * 1.05);
      skyHalo.position.y = THREE.MathUtils.lerp(24, 1.0, Math.min(1, t * 1.6));
      skyHalo.rotation.z += dt * 6;
      for (const b of extras) {
        if (!isIce) b.rotation.y += dt * 9;
        const m = b.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
        m.opacity = 0.9 * fade;
      }
      (core.material as THREE.MeshBasicMaterial).opacity = 0.96 * fade;
      (outer.material as THREE.MeshBasicMaterial).opacity = 0.65 * fade;
      (skyHalo.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
      (baseRing.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
    });
  }

  private spawnProjectile3D(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    speed: number,
    radius: number,
    color: THREE.Color,
    accent: THREE.Color,
    style: 'orb' | 'purple' | 'crescent' | 'world-crescent' | 'fuga' | 'spear' | 'pebble',
    onEnd?: () => void
  ) {
    const g = new THREE.Group();
    g.position.set(ox, oy, oz);
    if (style === 'crescent' || style === 'world-crescent') {
      const slash = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.62, radius * 1.08, 26, 1, -Math.PI * 0.58, Math.PI * 1.16),
        makeAdditiveMat(color, 0.96, THREE.DoubleSide)
      );
      slash.rotation.y = Math.atan2(dx, dz);
      slash.rotation.x = Math.PI * 0.38;
      slash.rotation.z = 0.25;
      const innerArc = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.86, radius * 1.1, 26, 1, -Math.PI * 0.5, Math.PI),
        makeAdditiveMat(0xffffff, 0.98, THREE.DoubleSide)
      );
      innerArc.rotation.copy(slash.rotation);
      g.add(slash, innerArc);
      if (style === 'world-crescent') {
        const cross = slash.clone();
        cross.rotation.z = -0.65;
        cross.rotation.x = -Math.PI * 0.38;
        const crossInner = innerArc.clone();
        crossInner.rotation.copy(cross.rotation);
        g.add(cross, crossInner);
      }
    } else if (style === 'fuga') {
      const shaft = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.58, 3.6, 8),
        makeAdditiveMat(accent, 0.98)
      );
      const flameHalo = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 1.05, 0.16, 8, 18),
        makeAdditiveMat(color, 0.92)
      );
      _dirVec.set(dx, dy, dz).normalize();
      _quat.setFromUnitVectors(_upVec, _dirVec);
      shaft.quaternion.copy(_quat);
      flameHalo.quaternion.copy(_quat);
      g.add(shaft, flameHalo);
    } else if (style === 'spear') {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.48, 2.5, 6),
        makeAdditiveMat(color, 0.95)
      );
      const coreGlow = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.25, 2.7, 6),
        makeAdditiveMat(accent, 0.98)
      );
      _dirVec.set(dx, dy, dz).normalize();
      _quat.setFromUnitVectors(_upVec, _dirVec);
      spike.quaternion.copy(_quat);
      coreGlow.quaternion.copy(_quat);
      g.add(spike, coreGlow);
    } else if (style === 'purple') {
      const voidCore = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.72, 16, 12),
        makeAdditiveMat(0xffffff, 0.98)
      );
      const purpleAura = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.35, 16, 12),
        makeAdditiveMat(0xa855f7, 0.72)
      );
      const blueOrb = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.42, 10, 8),
        makeAdditiveMat(0x38bdf8, 0.95)
      );
      blueOrb.position.set(radius * 1.15, 0, 0);
      const redOrb = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.42, 10, 8),
        makeAdditiveMat(0xef4444, 0.95)
      );
      redOrb.position.set(-radius * 1.15, 0, 0);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 1.65, radius * 0.1, 6, 28),
        makeAdditiveMat(0xe879f9, 0.92)
      );
      g.add(voidCore, purpleAura, blueOrb, redOrb, ring);
    } else if (style === 'pebble') {
      const stone = new THREE.Mesh(
        new THREE.DodecahedronGeometry(radius * 0.78, 0),
        new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x38bdf8, emissiveIntensity: 0.9, roughness: 0.8 })
      );
      const aura = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.15, 12, 10),
        makeAdditiveMat(0x38bdf8, 0.58)
      );
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 1.45, 0.08, 6, 20),
        makeAdditiveMat(0xfbbf24, 0.94)
      );
      g.add(stone, aura, halo);
    } else {
      const inner = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.65, 14, 10),
        makeAdditiveMat(accent, 0.95)
      );
      const outer = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.15, 14, 10),
        makeAdditiveMat(color, 0.65)
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 1.4, radius * 0.1, 6, 22),
        makeAdditiveMat(0xffffff, 0.9)
      );
      g.add(inner, outer, ring);
    }

    let ended = false;
    this.addEffect(g, 0.78, (dt, t) => {
      g.position.x += dx * speed * dt;
      g.position.y += dy * speed * dt;
      g.position.z += dz * speed * dt;
      if (style !== 'spear' && style !== 'fuga') {
        g.rotation.z += dt * 12;
        g.rotation.y += dt * 8;
      }
      if (t >= 0.92 && !ended && onEnd) {
        ended = true;
        onEnd();
      }
    });
  }

  private spawnMeteorDrop3D(tx: number, tz: number, color: THREE.Color, accent: THREE.Color, isSuper = false) {
    const g = new THREE.Group();
    const scale = isSuper ? 1.5 : 1.05;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(3.2 * scale, 1),
      new THREE.MeshStandardMaterial({ color: 0x431407, emissive: color, emissiveIntensity: 1.8, roughness: 0.8 })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(4.2 * scale, 16, 12),
      makeAdditiveMat(accent, 0.52)
    );
    const trail = new THREE.Mesh(
      new THREE.ConeGeometry(3.4 * scale, 12 * scale, 12, 1, true),
      makeAdditiveMat(color, 0.58, THREE.DoubleSide)
    );
    trail.position.y = 5.8 * scale;
    g.add(rock, halo, trail);
    g.position.set(tx, 28, tz);

    let impacted = false;
    this.addEffect(g, 1.3, (dt, t) => {
      if (t < 0.68) {
        g.position.y = THREE.MathUtils.lerp(28, 2.2, t / 0.68);
        rock.rotation.x += dt * 4.5;
        rock.rotation.y += dt * 3.5;
      } else if (!impacted) {
        impacted = true;
        this.spawnShockRing3D(tx, 0.2, tz, 12 * scale, color, 0.8);
        this.spawnShockRing3D(tx, 0.4, tz, 8 * scale, accent, 0.65);
        this.spawnImpactBurst(tx, 1.5, tz, color, accent, 28);
      } else {
        const fade = 1 - (t - 0.68) / 0.32;
        g.scale.setScalar(1 + (t - 0.68) * 1.65);
        (halo.material as THREE.MeshBasicMaterial).opacity = 0.52 * fade;
        (trail.material as THREE.MeshBasicMaterial).opacity = 0.58 * fade;
      }
    });
  }

  private spawnBajrangFist3D(tx: number, tz: number, isSuper = false) {
    const g = new THREE.Group();
    const s = isSuper ? 1.55 : 1.25;
    const hakiMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b12,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      metalness: 0.72,
      roughness: 0.22,
    });
    const ryuoMat = makeAdditiveMat(0xef4444, 0.9, THREE.DoubleSide);
    const goldMat = makeAdditiveMat(0xfde047, 0.92, THREE.DoubleSide);
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });

    // Colossal dark-obsidian Armament Haki forearm reaching into the clouds
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(2.3 * s, 2.75 * s, 14 * s, 14), hakiMat);
    arm.position.y = 9.5 * s;
    g.add(arm);

    // Glowing crimson & gold Ryuo bands encircling the forearm
    for (let r = 0; r < 3; r++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(2.72 * s, 0.16 * s, 8, 28), r % 2 === 0 ? ryuoMat : goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = (5.0 + r * 3.0) * s;
      g.add(band);
    }

    // Billowing white Gear 5 steam cloud collar around the wrist
    const steamGroup = new THREE.Group();
    steamGroup.position.y = 3.2 * s;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.35 * s, 10, 8), steamMat);
      puff.position.set(Math.cos(a) * 2.55 * s, Math.sin(i * 1.3) * 0.35 * s, Math.sin(a) * 2.55 * s);
      steamGroup.add(puff);
    }
    g.add(steamGroup);

    // Sculpted colossal clenched fist (palm + 4 curled fingers + clamped thumb)
    const palm = new THREE.Mesh(new THREE.BoxGeometry(5.6 * s, 3.8 * s, 4.4 * s), hakiMat);
    palm.position.y = 1.0 * s;
    g.add(palm);

    for (let f = 0; f < 4; f++) {
      const fx = (-1.95 + f * 1.3) * s;
      const finger = new THREE.Mesh(new THREE.BoxGeometry(1.12 * s, 2.6 * s, 1.8 * s), hakiMat);
      finger.position.set(fx, -0.4 * s, 1.95 * s);
      g.add(finger);
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.9 * s, 0.52 * s, 0.4 * s), goldMat);
      knuckle.position.set(fx, -1.25 * s, 2.8 * s);
      g.add(knuckle);
    }
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(2.6 * s, 1.25 * s, 1.45 * s), hakiMat);
    thumb.position.set(-1.35 * s, -1.05 * s, -1.25 * s);
    thumb.rotation.z = 0.25;
    g.add(thumb);

    // Ground lock-on target rings
    this.spawnShockRing3D(tx, 0.16, tz, 9.5 * s, new THREE.Color(0xef4444), 0.72);
    this.spawnShockRing3D(tx, 0.2, tz, 6.2 * s, new THREE.Color(0xfde047), 0.58);

    // Crackling black/red Conqueror's Haki lightning bolts orbiting fist
    const bolts: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 5.2 * s, 0.24 * s), i % 2 === 0 ? ryuoMat : new THREE.MeshBasicMaterial({ color: 0x050507 }));
      const a = (i / 6) * Math.PI * 2;
      bolt.position.set(Math.cos(a) * 4.1 * s, 1.8 * s, Math.sin(a) * 4.1 * s);
      bolt.rotation.z = Math.cos(a) * 0.45;
      bolt.rotation.x = Math.sin(a) * 0.45;
      g.add(bolt);
      bolts.push(bolt);
    }

    g.position.set(tx, 34, tz);
    let impacted = false;
    this.addEffect(g, 1.9, (dt, t) => {
      steamGroup.rotation.y += dt * 4.2;
      for (let i = 0; i < bolts.length; i++) {
        bolts[i].rotation.y += dt * 11;
      }
      if (t < 0.52) {
        const p = t / 0.52;
        g.position.y = THREE.MathUtils.lerp(34, 24, p);
        g.scale.setScalar(0.85 + p * 0.35);
      } else if (t < 0.72) {
        const p = (t - 0.52) / 0.2;
        g.position.y = THREE.MathUtils.lerp(24, 2.2 * s, p * p);
        g.scale.setScalar(1.2);
      } else if (!impacted) {
        impacted = true;
        this.spawnShockRing3D(tx, 0.2, tz, 16 * s, new THREE.Color(0xef4444), 0.95);
        this.spawnShockRing3D(tx, 0.38, tz, 11.5 * s, new THREE.Color(0xffffff), 0.85);
        this.spawnShockRing3D(tx, 0.54, tz, 8 * s, new THREE.Color(0xfde047), 0.75);
        this.spawnImpactBurst(tx, 1.8, tz, new THREE.Color(0xef4444), new THREE.Color(0xfde047), 36);
      } else {
        const fade = Math.max(0, 1 - (t - 0.72) / 0.28);
        g.position.y = 2.2 * s - (1 - fade) * 1.4;
        g.scale.setScalar(1.2 + (1 - fade) * 0.2);
        steamMat.opacity = 0.92 * fade;
      }
    });
  }

  private spawnFlamePillar3D(x: number, y: number, z: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(2.9, 4.2, 22, 14),
      makeAdditiveMat(color, 0.8)
    );
    col.position.y = 11;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 2.1, 22, 12),
      makeAdditiveMat(accent, 0.96)
    );
    core.position.y = 11;
    g.add(col, core);
    this.spawnShockRing3D(x, 0.2, z, 9.5, color, 0.75);
    this.addEffect(g, 0.9, (_dt, t) => {
      const s = 1 + t * 0.55;
      g.scale.set(s, 1, s);
      (col.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - t);
      (core.material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - t);
    });
  }

  private spawnBlackFlash3D(x: number, y: number, z: number, tintColor?: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const voidCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x020204 })
    );
    const whiteFlash = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 14, 10),
      makeAdditiveMat(0xffffff, 0.95)
    );
    const redRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.75, 32),
      makeAdditiveMat(tintColor ?? 0xef4444, 0.98, THREE.DoubleSide)
    );
    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(2.85, 3.25, 32),
      new THREE.MeshBasicMaterial({ color: 0x050507, side: THREE.DoubleSide, transparent: true, opacity: 0.96 })
    );
    ring2.rotation.x = Math.PI / 2.6;
    const spikeGeo = new THREE.ConeGeometry(0.11, 6.2, 4);
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Mesh(
        spikeGeo,
        i % 2 === 0 ? makeAdditiveMat(tintColor ?? 0xef4444, 0.98) : new THREE.MeshBasicMaterial({ color: 0x050507, transparent: true, opacity: 0.96 })
      );
      sp.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      g.add(sp);
    }
    g.add(voidCore, whiteFlash, redRing, ring2);
    const bfColor = tintColor ?? new THREE.Color('#ef4444');
    this.spawnShockRing3D(x, 0.25, z, 8.2, bfColor, 0.48);
    this.spawnParticleShockwave3D(x, 0.4, z, 7.5, bfColor, new THREE.Color('#090b10'), 18);
    this.spawnGroundCrackDecal(x, z, 4.4, '#' + bfColor.getHexString(), 6.5);
    this.addEffect(g, 0.52, (dt, t) => {
      g.scale.setScalar(0.85 + t * 1.75);
      redRing.rotation.x += dt * 18;
      redRing.rotation.y += dt * 14;
      ring2.rotation.y -= dt * 16;
      (whiteFlash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 * (1 - t * 3.5));
      (redRing.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      (ring2.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    });
  }

  private spawnTargetBurst3D(
    x: number,
    z: number,
    color: THREE.Color,
    accent: THREE.Color,
    characterId?: string,
    hasDoors = false,
    moveId?: string
  ) {
    this.spawnShockRing3D(x, 0.18, z, 5.8, color, 0.68);
    this.spawnShockRing3D(x, 1.3, z, 4.2, accent, 0.52);
    this.spawnImpactBurst(x, 1.3, z, color, accent, 12);
    if (hasDoors) {
      this.spawnTrainDoors3D(x, z, color);
      return;
    }
    if (characterId === 'yuta') {
      // Spectral Queen of Curses Rika Giant Claw Slam & Skull Apparition!
      const g = new THREE.Group();
      g.position.set(x, 0.2, z);
      const darkMat = new THREE.MeshStandardMaterial({
        color: 0x1e1038,
        emissive: 0xbe185d,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.92,
      });
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfbcfe8, emissiveIntensity: 0.35 });
      const clawGeo = new THREE.ConeGeometry(0.18, 1.3, 4);
      const hands: THREE.Group[] = [];
      for (const side of [-1, 1]) {
        const hand = new THREE.Group();
        hand.position.set(side * 3.0, 2.2, 0);
        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 1.15), darkMat);
        hand.add(palm);
        for (let c = -1; c <= 1; c++) {
          const claw = new THREE.Mesh(clawGeo, boneMat);
          claw.rotation.z = side * (Math.PI / 2);
          claw.position.set(-side * 0.95, c * 0.34, 0);
          hand.add(claw);
        }
        g.add(hand);
        hands.push(hand);
      }
      const rikaSkull = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 1.1), boneMat);
      rikaSkull.position.set(0, 4.4, -0.8);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), makeAdditiveMat(0xf43f5e, 0.96));
      eye.position.set(0, 4.55, -0.15);
      g.add(rikaSkull, eye);
      this.addEffect(g, 0.62, (_dt, t) => {
        const slam = Math.min(1, t * 2.6);
        hands[0].position.x = THREE.MathUtils.lerp(-3.1, -0.65, slam);
        hands[1].position.x = THREE.MathUtils.lerp(3.1, 0.65, slam);
        darkMat.opacity = 0.92 * (1 - t);
      });
      return;
    }
    if (characterId === 'takaba' || moveId === 'super-takaba' || moveId === 'truck-kun') {
      // Falling Shibuya Comedy Truck-Kun Box Smash!
      const g = new THREE.Group();
      g.position.set(x, 14, z);
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 2.2, 4.2),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: accent, emissiveIntensity: 0.35 })
      );
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.45, 4.3), makeAdditiveMat(color, 0.95));
      g.add(cab, stripe);
      this.addEffect(g, 0.75, (_dt, t) => {
        g.position.y = THREE.MathUtils.lerp(14, 1.1, Math.min(1, t * 2.1));
        g.rotation.z = Math.sin(t * 24) * 0.08;
        if (t > 0.7) g.scale.setScalar(1 - (t - 0.7) * 2.8);
      });
      return;
    }
    if (characterId === 'megumi') {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(3.5, 24),
        new THREE.MeshBasicMaterial({ color: 0x05070c, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.08;
      g.add(pool);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.45, 3.8, 6),
          makeAdditiveMat(i % 2 === 0 ? 0x0f172a : 0x38bdf8, 0.92)
        );
        spire.position.set(Math.cos(ang) * 1.6, 1.7, Math.sin(ang) * 1.6);
        g.add(spire);
      }
      this.addEffect(g, 0.68, (_dt, t) => {
        g.scale.setScalar(1 + t * 0.35);
        (pool.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - t);
      });
    }
  }

  private spawnRadialSlashStorm3D(x: number, y: number, z: number, radius: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const arcs: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const r = radius * (0.55 + (i % 4) * 0.18);
      const arc = new THREE.Mesh(
        new THREE.RingGeometry(r * 0.78, r, 18, 1, 0, Math.PI * 0.95),
        makeAdditiveMat(i % 3 === 0 ? 0xffffff : i % 2 === 0 ? color : accent, 0.96, THREE.DoubleSide)
      );
      arc.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      g.add(arc);
      arcs.push(arc);
    }
    this.spawnShockRing3D(x, 0.16, z, radius * 1.45, color, 0.58);
    this.spawnImpactBurst(x, y, z, color, accent, 12);
    this.addEffect(g, 0.52, (dt, t) => {
      g.scale.setScalar(1 + t * 0.62);
      for (let i = 0; i < arcs.length; i++) {
        arcs[i].rotation.z += dt * (i % 2 === 0 ? 16 : -16);
        (arcs[i].material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - t);
      }
    });
  }

  private spawnGroundSlam3D(x: number, z: number, radius: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, 0.06, z);
    const crater = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.25, radius * 0.95, 24),
      new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    crater.rotation.x = -Math.PI / 2;
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.05, radius * 0.65, 2.2, 20, 1, true),
      makeAdditiveMat(color, 0.42, THREE.DoubleSide)
    );
    crown.position.y = 1.0;
    g.add(crater, crown);
    this.addEffect(g, 0.65, (_dt, t) => {
      crown.scale.set(1 + t * 0.65, 1 + t * 0.5, 1 + t * 0.65);
      (crater.material as THREE.MeshBasicMaterial).opacity = 0.78 * (1 - t);
      (crown.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - t);
    });
    this.spawnShockRing3D(x, 0.16, z, radius * 1.55, color, 0.62);
    this.spawnShockRing3D(x, 0.28, z, radius * 1.05, accent, 0.48);
    this.spawnParticleShockwave3D(x, 0.28, z, radius * 1.15, color, accent, 16);
    this.spawnGroundCrackDecal(x, z, radius * 0.95, '#' + color.getHexString(), 6.5);
    this.spawnImpactBurst(x, 0.85, z, color, accent, 22);
    this.spawnPropDebris(x, z, color.getHex());
  }

  private spawnRushFlurry3D(x: number, y: number, z: number, dx: number, dz: number, color: THREE.Color, accent: THREE.Color, count = 4) {
    for (let i = 0; i < count; i++) {
      const step = 1.0 + i * 1.05;
      this.spawnSlashArc3D(
        x + dx * step,
        y + ((i % 3) - 1) * 0.28,
        z + dz * step,
        dx,
        dz,
        1.75 + i * 0.22,
        i % 2 === 0 ? color : accent,
        accent,
        i % 2 === 1
      );
    }
    this.spawnImpactBurst(x + dx * 2.4, y, z + dz * 2.4, color, accent, 16);
  }

  private spawnDivergentHit3D(x: number, y: number, z: number, color: THREE.Color, accent: THREE.Color) {
    this.spawnShockRing3D(x, 0.2, z, 4.0, color, 0.35);
    this.spawnImpactBurst(x, y, z, color, accent, 14);
    // Delayed secondary cursed pulse!
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const pulseSphere = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), makeAdditiveMat(0x090d16, 0.9));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 8, 22), makeAdditiveMat(color, 0.95));
    g.add(pulseSphere, ring);
    let popped = false;
    this.addEffect(g, 0.55, (dt, t) => {
      if (t < 0.45) {
        g.scale.setScalar(0.5);
      } else {
        if (!popped) {
          popped = true;
          this.spawnShockRing3D(x, 0.25, z, 5.2, accent, 0.45);
          this.spawnImpactBurst(x, y, z, accent, color, 18);
        }
        g.scale.setScalar(1 + (t - 0.45) * 3.0);
        ring.rotation.x += dt * 12;
        (ring.material as THREE.MeshBasicMaterial).opacity = 1 - (t - 0.45) / 0.55;
      }
    });
  }

  private spawnCounterDome3D(x: number, y: number, z: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), makeAdditiveMat(color, 0.65));
    (dome.material as THREE.MeshBasicMaterial).wireframe = true;
    const parryRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.1, 8, 24), makeAdditiveMat(accent, 0.95));
    g.add(dome, parryRing);
    this.addEffect(g, 0.48, (dt, t) => {
      dome.rotation.y += dt * 8;
      parryRing.rotation.x += dt * 10;
      g.scale.setScalar(1 + t * 0.4);
      (dome.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - t);
      (parryRing.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - t);
    });
  }

  private spawnSpiralKickVfx3D(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    color: THREE.Color,
    accent: THREE.Color,
    isDive: boolean
  ) {
    const g = new THREE.Group();
    g.position.set(x + dx * 1.2, y, z + dz * 1.2);
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(1.3 + i * 0.45, 0.11, 6, 22),
        makeAdditiveMat(i % 2 === 0 ? color : accent, 0.92)
      );
      r.rotation.x = Math.PI / 2 + (isDive ? 0.35 : -0.35);
      r.position.y = (i - 1) * (isDive ? -0.65 : 0.75);
      g.add(r);
    }
    this.spawnImpactBurst(x + dx * 1.4, y, z + dz * 1.4, color, accent, 15);
    this.addEffect(g, 0.45, (dt, t) => {
      g.rotation.y += dt * 14;
      g.position.y += dt * (isDive ? -6 : 5);
      g.scale.setScalar(1 + t * 0.45);
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - t);
      });
    });
  }

  private spawnBlitzCone3D(x: number, y: number, z: number, dx: number, dz: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    _dirVec.set(dx, 0, dz).normalize();
    _quat.setFromUnitVectors(_upVec, _dirVec);
    g.quaternion.copy(_quat);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.65, 5.5, 14, 1, true),
      makeAdditiveMat(color, 0.68, THREE.DoubleSide)
    );
    cone.position.y = 1.6;
    const inner = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 6.0, 12, 1, true),
      makeAdditiveMat(accent, 0.85, THREE.DoubleSide)
    );
    inner.position.y = 1.8;
    g.add(cone, inner);
    this.addEffect(g, 0.4, (dt, t) => {
      g.position.x += dx * 22 * dt;
      g.position.z += dz * 22 * dt;
      (cone.material as THREE.MeshBasicMaterial).opacity = 0.68 * (1 - t);
      (inner.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
    });
  }

  private spawnXCrossSlash3D(x: number, y: number, z: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const bladeGeo = new THREE.ConeGeometry(0.11, 6.4, 4);
    const s1 = new THREE.Mesh(bladeGeo, makeAdditiveMat(0xffffff, 0.98));
    s1.rotation.z = Math.PI / 4;
    const s2 = new THREE.Mesh(bladeGeo, makeAdditiveMat(color, 0.96));
    s2.rotation.z = -Math.PI / 4;
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.35, 28),
      makeAdditiveMat(accent, 0.85, THREE.DoubleSide)
    );
    g.add(s1, s2, halo);
    this.spawnImpactBurst(x, y, z, color, accent, 18);
    this.addEffect(g, 0.42, (_dt, t) => {
      g.scale.setScalar(1 + t * 0.72);
      (s1.material as THREE.MeshBasicMaterial).opacity = 0.98 * (1 - t);
      (s2.material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - t);
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
    });
  }

  private spawnCursedSpeechWave3D(x: number, y: number, z: number, dx: number, dz: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y + 0.3, z);
    g.rotation.y = Math.atan2(dx, dz);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.1 + i * 0.85, 0.14, 8, 28),
        makeAdditiveMat(i % 2 === 0 ? color : accent, 0.94)
      );
      ring.position.z = 1.4 + i * 1.4;
      g.add(ring);
    }
    this.spawnShockRing3D(x, 0.22, z, 8.5, color, 0.65);
    this.addEffect(g, 0.6, (_dt, t) => {
      g.scale.setScalar(1 + t * 1.5);
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.material as THREE.MeshBasicMaterial).opacity = 0.94 * (1 - t);
      });
    });
  }

  private spawnSkyGlassShatter3D(x: number, y: number, z: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const paneGeo = new THREE.OctahedronGeometry(0.75, 0);
    for (let i = 0; i < 8; i++) {
      const pane = new THREE.Mesh(paneGeo, makeAdditiveMat(i % 2 === 0 ? color : accent, 0.88));
      pane.scale.set(1.2, 1.5, 0.18);
      const ang = (i / 8) * Math.PI * 2;
      pane.position.set(Math.cos(ang) * 1.5, (i % 3) * 0.6, Math.sin(ang) * 1.5);
      pane.rotation.set(ang, ang * 0.7, 0.4);
      g.add(pane);
    }
    this.spawnShockRing3D(x, 0.25, z, 6.2, accent, 0.55);
    this.addEffect(g, 0.55, (dt, t) => {
      g.rotation.y += dt * 4;
      g.scale.setScalar(1 + t * 0.9);
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - t);
      });
    });
  }

  private spawnSwarmVortex3D(x: number, y: number, z: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const dartGeo = new THREE.ConeGeometry(0.22, 0.95, 5);
    for (let i = 0; i < 12; i++) {
      const dart = new THREE.Mesh(dartGeo, makeAdditiveMat(i % 2 === 0 ? color : accent, 0.92));
      const ang = (i / 12) * Math.PI * 2;
      dart.position.set(Math.cos(ang) * 2.1, ((i % 3) - 1) * 0.7, Math.sin(ang) * 2.1);
      dart.rotation.z = Math.PI / 2;
      dart.rotation.y = ang;
      g.add(dart);
    }
    this.spawnShockRing3D(x, 0.2, z, 5.2, color, 0.58);
    this.addEffect(g, 0.58, (dt, t) => {
      g.rotation.y += dt * 12;
      g.scale.setScalar(1 - t * 0.35);
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - t);
      });
    });
  }

  private spawnBoogieClap3D(x: number, y: number, z: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10), makeAdditiveMat(0xffffff, 0.92));
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 8, 28), makeAdditiveMat(color, 0.96));
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.1, 8, 28), makeAdditiveMat(accent, 0.92));
    ring2.rotation.x = Math.PI / 2;
    const ghostSil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.35, 1.9, 10),
      makeAdditiveMat(color, 0.42)
    );
    g.add(flash, ring1, ring2, ghostSil);
    this.spawnShockRing3D(x, 0.22, z, 6.2, color, 0.45);
    this.spawnShockRing3D(x, 1.35, z, 4.4, accent, 0.38);
    this.spawnImpactBurst(x, y, z, color, accent, 14);
    this.spawnPopupText(x, y + 1.35, z, 'CLAP!', '#38BDF8');
    this.addEffect(g, 0.46, (dt, t) => {
      g.scale.setScalar(0.85 + t * 1.35);
      ring1.rotation.y += dt * 10;
      ring2.rotation.z -= dt * 10;
      (flash.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - t);
      (ring1.material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - t);
      (ring2.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - t);
      (ghostSil.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - t);
    });
  }

  private spawnAwakenSurge3D(x: number, z: number, radius: number, color: THREE.Color, accent: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 2.1, 24, 18, 1, true),
      makeAdditiveMat(color, 0.62, THREE.DoubleSide)
    );
    pillar.position.y = 12;
    const corePillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.85, 24, 14, 1, true),
      makeAdditiveMat(0xffffff, 0.75, THREE.DoubleSide)
    );
    corePillar.position.y = 12;
    const helix1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.14, 8, 32),
      makeAdditiveMat(accent, 0.9)
    );
    helix1.rotation.set(Math.PI / 2.6, 0.2, 0);
    helix1.position.y = 1.2;
    const helix2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.12, 8, 32),
      makeAdditiveMat(color, 0.88)
    );
    helix2.rotation.set(-Math.PI / 2.6, -0.2, 0);
    helix2.position.y = 1.8;
    g.add(pillar, corePillar, helix1, helix2);
    this.spawnShockRing3D(x, 0.2, z, radius, color, 0.72);
    this.spawnShockRing3D(x, 1.4, z, radius * 0.78, accent, 0.58);
    this.spawnParticleShockwave3D(x, 0.3, z, radius * 1.1, color, accent, 20);
    this.spawnGroundCrackDecal(x, z, radius * 0.85, '#' + color.getHexString(), 7.0);
    this.spawnImpactBurst(x, 1.5, z, color, accent, 22);
    this.addEffect(g, 0.76, (dt, t) => {
      const eased = 1 - Math.pow(1 - t, 3);
      const s = 1 + eased * 0.95;
      pillar.scale.set(s, 1, s);
      corePillar.scale.set(1 + eased * 0.45, 1, 1 + eased * 0.45);
      helix1.position.y = 1.2 + eased * 6.5;
      helix1.rotation.z += dt * 7;
      helix2.position.y = 1.8 + eased * 8.2;
      helix2.rotation.z -= dt * 6;
      (pillar.material as THREE.MeshBasicMaterial).opacity = 0.62 * (1 - t);
      (corePillar.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - t);
      (helix1.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
      (helix2.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - t);
    });
  }

  private spawnTrainDoors3D(x: number, z: number, color: THREE.Color) {
    const g = new THREE.Group();
    g.position.set(x, 1.6, z);
    const doorGeo = new THREE.BoxGeometry(0.28, 3.0, 2.0);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, emissive: color, emissiveIntensity: 0.7, metalness: 0.78 });
    const dL = new THREE.Mesh(doorGeo, doorMat);
    dL.position.x = -2.4;
    const dR = new THREE.Mesh(doorGeo, doorMat);
    dR.position.x = 2.4;
    const neonBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 2.1), makeAdditiveMat(color, 0.9));
    neonBar.position.y = 1.65;
    g.add(dL, dR, neonBar);
    this.addEffect(g, 0.6, (_dt, t) => {
      const close = Math.min(1, t * 2.5);
      dL.position.x = THREE.MathUtils.lerp(-2.4, -0.35, close);
      dR.position.x = THREE.MathUtils.lerp(2.4, 0.35, close);
    });
  }

  private spawnSlashArc3D(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    size: number,
    color: THREE.Color,
    accent: THREE.Color,
    vertical: boolean
  ) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(dx, dz);
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(size * 0.68, size * 1.06, 24, 1, -Math.PI * 0.48, Math.PI * 0.96),
      makeAdditiveMat(color, 0.96, THREE.DoubleSide)
    );
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(size * 0.88, size * 1.08, 24, 1, -Math.PI * 0.42, Math.PI * 0.84),
      makeAdditiveMat(accent, 0.98, THREE.DoubleSide)
    );
    arc.rotation.x = vertical ? 0.16 : -Math.PI / 2;
    arc.rotation.z = vertical ? 0.35 : -Math.PI * 0.45;
    inner.rotation.copy(arc.rotation);
    g.add(arc, inner);
    this.addEffect(g, 0.28, (dt, t) => {
      arc.rotation.z += dt * 12;
      inner.rotation.z += dt * 12;
      g.scale.setScalar(0.95 + t * 0.58);
      (arc.material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - t);
      (inner.material as THREE.MeshBasicMaterial).opacity = 0.98 * (1 - t);
    });
  }

  private spawnShockRing3D(x: number, y: number, z: number, maxRadius: number, color: THREE.Color, duration: number) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const mat = makeAdditiveMat(color, 0.94, THREE.DoubleSide);
    const ring = new THREE.Mesh(SHARED_SHOCK_GEO, mat);
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);
    this.addEffect(g, duration, (_dt, t) => {
      const s = 0.65 + t * maxRadius;
      ring.scale.setScalar(s);
      mat.opacity = 0.94 * (1 - t);
    });
  }

  private spawnImpactBurst(x: number, y: number, z: number, color: THREE.Color, accent: THREE.Color, count: number) {
    const capped = Math.min(14, Math.max(4, Math.round(count * 0.7)));
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const flashMat = makeAdditiveMat(0xffffff, 0.92);
    const flash = new THREE.Mesh(SHARED_FLASH_GEO, flashMat);
    g.add(flash);
    const primaryMat = makeAdditiveMat(color, 0.98);
    const accentMat = makeAdditiveMat(accent, 0.98);
    const velocities: Array<{ m: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
    for (let i = 0; i < capped; i++) {
      const m = new THREE.Mesh(SHARED_SPARK_GEO, i % 3 === 0 ? accentMat : primaryMat);
      const vx = (Math.random() - 0.5) * 18;
      const vy = (Math.random() - 0.12) * 14;
      const vz = (Math.random() - 0.5) * 18;
      m.lookAt(vx, vy, vz);
      g.add(m);
      velocities.push({ m, vx, vy, vz });
    }
    this.addEffect(g, 0.34, (dt, t) => {
      flash.scale.setScalar(1 + t * 1.4);
      flashMat.opacity = Math.max(0, 0.92 * (1 - t * 2.8));
      const fade = 0.98 * (1 - t);
      primaryMat.opacity = fade;
      accentMat.opacity = fade;
      for (const p of velocities) {
        p.m.position.x += p.vx * dt;
        p.m.position.y += p.vy * dt;
        p.m.position.z += p.vz * dt;
      }
    });
  }

  private spawnPopupText(x: number, y: number, z: number, text: string, color: string) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.strokeText(text, 128, 32);
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.position.set(x, y, z);
    sp.scale.set(2.9, 0.74, 1);
    const g = new THREE.Group();
    g.add(sp);
    this.addEffect(g, 0.78, (dt, t) => {
      sp.position.y += dt * 1.9;
      (sp.material as THREE.SpriteMaterial).opacity = t > 0.65 ? (1 - t) / 0.35 : 1;
    });
  }
}
