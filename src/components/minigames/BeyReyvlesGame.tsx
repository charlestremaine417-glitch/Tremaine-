import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Camera,
  Coins,
  Dices,
  Flame,
  RotateCcw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { loadEconomyState, saveEconomyState } from '../../game/economy';
import { MiniGameInviteModal, TouchJoystickPad } from './MiniGameControls';
import { useMiniGameRoom } from './miniGameNet';
import {
  TrailRibbon,
  createFloorLogoMatTexture,
  createGradientSkyDome,
  createOverheadLightRig,
  createStadiumCrowdRing,
} from './arenaVisuals';
import {
  BEY_CATALOG,
  BEY_RARITY_META,
  BEY_SPIN_COST_FIVE,
  BEY_SPIN_COST_SINGLE,
  BEY_TYPE_ABILITY,
  BeyBladeSpec,
  BeyCollectionState,
  getBeyById,
  loadBeyCollection,
  rollBeyBlade,
  saveBeyCollection,
} from './beyReyvlesData';
import { MiniGameScores, saveMiniGameScores } from './scores';
import { AnimeCutInData, AnimeCutInOverlay, JjsCooldownDock } from './AnimeJuiceOverlay';

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
  initialRoomCode?: string | null;
  playerName?: string;
}

type MatchPhase = 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'ROUND_END' | 'RESULT';
type Difficulty = 'rookie' | 'pro' | 'apex';
type CameraMode = 'chase' | 'stadium';

interface BeyBody {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rpm: number;
  maxRpm: number;
  armor: number;
  maxArmor: number;
  spinAngle: number;
  spec: BeyBladeSpec;
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
  trailMesh: THREE.Mesh;
  // Drop attack aerial arc state
  airState: 'ground' | 'launching' | 'slamming';
  airTimer: number;
  airStartX: number;
  airStartZ: number;
  airTargetX: number;
  airTargetZ: number;
  rampCooldown: number;
  // Cooldowns & buffs
  dashCd: number;
  blockCd: number;
  blockTimer: number;
  perfectBlockTimer: number;
  styleCd: number;
  specialCd: number;
  shieldTimer: number;
  surgeTimer: number;
  isShiny: boolean;
  clashes: number;
  dropsHit: number;
}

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
  size: number;
}

interface Shockwave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface HudState {
  playerRpm: number;
  playerMaxRpm: number;
  playerArmor: number;
  playerMaxArmor: number;
  aiRpm: number;
  aiMaxRpm: number;
  aiArmor: number;
  aiMaxArmor: number;
  playerScore: number;
  aiScore: number;
  round: number;
  countdownText: string;
  dashCd: number;
  blockCd: number;
  blockActive: boolean;
  styleCd: number;
  specialCd: number;
  roundElapsed: number;
  overtime: boolean;
  powerLaunchReady: boolean;
  clashes: number;
  dropsHit: number;
  banner: string;
  bannerColor: string;
  lastFinish: string;
  onRampGlow: boolean;
  aiName: string;
  aiType: string;
  coinsEarned: number;
}

const BOWL_R = 6.2;
const INNER_RING_R = 2.62;
const GEAR_RAIL_R = 5.65;
const RAMP_CENTER_Z = -4.95;
const RAMP_TRIGGER_R = 1.65;
const MAX_PARTICLES = 180;

function bowlHeightAt(r: number): number {
  const clamped = Math.max(0, Math.min(BOWL_R + 0.6, r));
  if (clamped <= INNER_RING_R) {
    const ridge = Math.exp(-Math.pow((clamped - INNER_RING_R) / 0.14, 2)) * 0.085;
    return 0.02 * (clamped / INNER_RING_R) ** 2 + ridge;
  }
  const t = (clamped - INNER_RING_R) / (BOWL_R - INNER_RING_R);
  const ridge = Math.exp(-Math.pow((clamped - INNER_RING_R) / 0.14, 2)) * 0.085;
  return 0.02 + ridge + Math.pow(Math.min(1.12, t), 1.92) * 1.62;
}

function bowlSlopeVec(x: number, z: number): { nx: number; nz: number } {
  const r = Math.hypot(x, z);
  if (r < 0.05) return { nx: 0, nz: 0 };
  const eps = 0.08;
  const dh = (bowlHeightAt(r + eps) - bowlHeightAt(r - eps)) / (2 * eps);
  return { nx: -(x / r) * dh, nz: -(z / r) * dh };
}

function damp(curr: number, target: number, lambda: number, dt: number): number {
  return curr + (target - curr) * (1 - Math.exp(-lambda * dt));
}

function makeDeckTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(256, 256, 18, 256, 256, 256);
  g.addColorStop(0, '#62d928');
  g.addColorStop(0.41, '#58cc22');
  g.addColorStop(0.43, '#7ae83e');
  g.addColorStop(0.45, '#4bb81a');
  g.addColorStop(0.86, '#57c923');
  g.addColorStop(1, '#3ea114');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // Subtle circular molding sheen lines
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 5; i++) {
    ctx.beginPath();
    ctx.arc(256, 256, i * 44, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBeyMesh(spec: BeyBladeSpec): { group: THREE.Group; ring: THREE.Mesh; trail: THREE.Mesh } {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: spec.metalColor,
    roughness: 0.22,
    metalness: 0.88,
  });
  const primaryMat = new THREE.MeshStandardMaterial({
    color: spec.primaryColor,
    roughness: 0.26,
    metalness: 0.42,
    emissive: spec.primaryColor,
    emissiveIntensity: 0.16,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.22,
    metalness: 0.55,
    emissive: spec.accentColor,
    emissiveIntensity: 0.35,
  });

  // Lower driver tip
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 14), metalMat);
  tip.rotation.x = Math.PI;
  tip.position.y = 0.14;
  group.add(tip);

  // Ratchet ring
  const ratchet = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.16, 16), accentMat);
  ratchet.position.y = 0.3;
  group.add(ratchet);

  // Main forged blade disc
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.54, 0.14, 24), metalMat);
  core.position.y = 0.42;
  core.castShadow = true;
  group.add(core);

  // Sculpted swept anime metal blades lying perfectly flat in the XZ plane!
  const wings = Math.max(3, spec.wingCount);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.18, -0.06);
  bladeShape.quadraticCurveTo(0.45, -0.14, 0.72, 0.02);
  bladeShape.lineTo(0.62, 0.24);
  bladeShape.quadraticCurveTo(0.36, 0.18, 0.18, 0.08);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  bladeGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < wings; i++) {
    const a = (i / wings) * Math.PI * 2;
    const w = new THREE.Mesh(bladeGeo, i % 2 === 0 ? primaryMat : metalMat);
    w.position.y = 0.51;
    w.rotation.y = a;
    w.castShadow = true;
    group.add(w);
  }

  // Spinning translucent motion-blur ring disc for authentic high-RPM anime look
  const blurDisc = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.94, 32),
    new THREE.MeshBasicMaterial({
      color: spec.accentColor,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  blurDisc.rotation.x = -Math.PI / 2;
  blurDisc.position.y = 0.48;
  group.add(blurDisc);

  // Colored Energy Layer cap
  const layer = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 0.14, wings * 2), primaryMat);
  layer.position.y = 0.54;
  group.add(layer);

  // Center Gear Chip emblem + star bolt
  const chip = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.1, 16), accentMat);
  chip.position.y = 0.63;
  group.add(chip);
  const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), metalMat);
  bolt.position.y = 0.7;
  group.add(bolt);

  // Ground aura ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 1.06, 32),
    new THREE.MeshBasicMaterial({
      color: spec.accentColor,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);

  // Speed/drop energy halo trail
  const trail = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.085, 8, 32),
    new THREE.MeshBasicMaterial({
      color: spec.primaryColor,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  trail.rotation.x = Math.PI / 2;
  trail.position.y = 0.46;
  group.add(trail);
  group.scale.setScalar(1.18);

  return { group, ring, trail };
}

function buildDropAttackStadium(): {
  group: THREE.Group;
  springGroup: THREE.Group;
  springCoil: THREE.Mesh;
  rampGlowMat: THREE.MeshStandardMaterial;
  rampArrowMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const bowlTex = makeDeckTexture();

  // 1. Glossy Lime-Green Curved Bowl (LatheGeometry matching photo)
  const pts: THREE.Vector2[] = [];
  const segs = 34;
  for (let i = 0; i <= segs; i++) {
    const r = (i / segs) * (BOWL_R + 0.55);
    pts.push(new THREE.Vector2(Math.max(0.02, r), bowlHeightAt(r)));
  }
  const bowlGeo = new THREE.LatheGeometry(pts, 72);
  // Top-down planar UV mapping for radial lime-green gradient & sheen
  const posAttr = bowlGeo.attributes.position as THREE.BufferAttribute;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const pz = posAttr.getZ(i);
    uvArr[i * 2] = 0.5 + px / ((BOWL_R + 0.55) * 2.05);
    uvArr[i * 2 + 1] = 0.5 + pz / ((BOWL_R + 0.55) * 2.05);
  }
  bowlGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  bowlGeo.computeVertexNormals();

  const greenBowlMat = new THREE.MeshPhysicalMaterial({
    map: bowlTex,
    color: '#ffffff',
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
  });
  const bowlMesh = new THREE.Mesh(bowlGeo, greenBowlMat);
  bowlMesh.receiveShadow = true;
  group.add(bowlMesh);

  // Outer raised concentric lime ring highlight
  const innerRidgeRing = new THREE.Mesh(
    new THREE.TorusGeometry(INNER_RING_R, 0.065, 10, 64),
    new THREE.MeshPhysicalMaterial({
      color: '#73ec35',
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.9,
    })
  );
  innerRidgeRing.rotation.x = Math.PI / 2;
  innerRidgeRing.position.y = 0.095;
  group.add(innerRidgeRing);

  // 2. Molded Lime-Green Square-ish Outer Base Frame (matching photo deck & pockets)
  const deckShape = new THREE.Shape();
  const dw = 7.45;
  const cr = 1.65;
  deckShape.moveTo(-dw + cr, -dw);
  deckShape.lineTo(dw - cr, -dw);
  deckShape.quadraticCurveTo(dw, -dw, dw, -dw + cr);
  deckShape.lineTo(dw, dw - cr);
  deckShape.quadraticCurveTo(dw, dw, dw - cr, dw);
  deckShape.lineTo(-dw + cr, dw);
  deckShape.quadraticCurveTo(-dw, dw, -dw, dw - cr);
  deckShape.lineTo(-dw, -dw + cr);
  deckShape.quadraticCurveTo(-dw, -dw, -dw + cr, -dw);
  // Inner circular hole under bowl lip
  const hole = new THREE.Path();
  hole.absarc(0, 0, BOWL_R + 0.12, 0, Math.PI * 2, true);
  deckShape.holes.push(hole);

  const deckExtrude = new THREE.ExtrudeGeometry(deckShape, {
    depth: 1.55,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.18,
    bevelSegments: 3,
  });
  deckExtrude.rotateX(Math.PI / 2);
  const deckGreenMat = new THREE.MeshPhysicalMaterial({
    color: '#4ebc1d',
    roughness: 0.3,
    metalness: 0.04,
    clearcoat: 0.65,
  });
  const deckMesh = new THREE.Mesh(deckExtrude, deckGreenMat);
  deckMesh.position.y = 1.62;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Dark solid skirt base so stadium looks weighty
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(8.1, 8.6, 0.9, 48),
    new THREE.MeshStandardMaterial({ color: '#1b2b18', roughness: 0.72, metalness: 0.1 })
  );
  skirt.position.y = -0.35;
  group.add(skirt);

  // Two subtle recessed Over-Finish KO pocket indicators on lower corners
  const pocketMat = new THREE.MeshBasicMaterial({
    color: '#f43f5e',
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
  });
  [-1, 1].forEach((side) => {
    const pRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.0, 24), pocketMat);
    pRing.rotation.x = -Math.PI / 2;
    pRing.position.set(side * 5.15, 1.15, 3.15);
    group.add(pRing);
  });

  // 3. Saw-Tooth X-Treme Gear Rail (InstancedMesh around inner wall, leaving notch for black Y-ramp)
  const toothGeo = new THREE.BoxGeometry(0.16, 0.24, 0.22);
  const toothMat = new THREE.MeshStandardMaterial({
    color: '#348c12',
    roughness: 0.36,
    metalness: 0.12,
  });
  const maxTeeth = 128;
  const railTeeth = new THREE.InstancedMesh(toothGeo, toothMat, maxTeeth);
  const dummy = new THREE.Object3D();
  let tCount = 0;
  for (let i = 0; i < maxTeeth; i++) {
    const a = (i / maxTeeth) * Math.PI * 2;
    // Leave exact notch at the back-center (angle near -PI/2 or 3PI/2) for the black Y-ramp!
    const distToBack = Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2)));
    if (distToBack < 0.44) continue;
    const rx = Math.cos(a) * GEAR_RAIL_R;
    const rz = Math.sin(a) * GEAR_RAIL_R;
    const ry = bowlHeightAt(GEAR_RAIL_R) + 0.08;
    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(0, -a, 0.32);
    dummy.updateMatrix();
    railTeeth.setMatrixAt(tCount++, dummy.matrix);
  }
  railTeeth.count = tCount;
  railTeeth.instanceMatrix.needsUpdate = true;
  group.add(railTeeth);

  // Inner solid green backing lip under the gear rail
  const railLip = new THREE.Mesh(
    new THREE.TorusGeometry(GEAR_RAIL_R + 0.14, 0.09, 8, 64, Math.PI * 2 - 0.88),
    new THREE.MeshStandardMaterial({ color: '#45b218', roughness: 0.28 })
  );
  railLip.rotation.x = Math.PI / 2;
  railLip.rotation.z = -Math.PI / 2 + 0.44;
  railLip.position.y = bowlHeightAt(GEAR_RAIL_R) + 0.02;
  group.add(railLip);

  // 4. Iconic BLACK Y-SHAPED SPRING DROP-ATTACK RAMP (matching attached photo!)
  const springGroup = new THREE.Group();
  springGroup.position.set(0, 0, 0);
  group.add(springGroup);

  const rampShape = new THREE.Shape();
  // Wide curved top along the back wall (z ≈ -5.8), sweeping in via two concave sides to a rounded tongue near center ring (z ≈ -2.65)
  rampShape.moveTo(-2.5, -5.65);
  rampShape.quadraticCurveTo(0, -6.38, 2.5, -5.65);
  rampShape.quadraticCurveTo(1.72, -5.1, 1.32, -4.45);
  rampShape.quadraticCurveTo(0.82, -3.72, 0.62, -3.1);
  rampShape.quadraticCurveTo(0, -2.35, -0.62, -3.1);
  rampShape.quadraticCurveTo(-0.82, -3.72, -1.32, -4.45);
  rampShape.quadraticCurveTo(-1.72, -5.1, -2.5, -5.65);

  const rampGeo = new THREE.ExtrudeGeometry(rampShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 4,
  });
  rampGeo.rotateX(Math.PI / 2);

  const blackRampMat = new THREE.MeshPhysicalMaterial({
    color: '#141820',
    roughness: 0.28,
    metalness: 0.25,
    clearcoat: 0.55,
  });
  const rampMesh = new THREE.Mesh(rampGeo, blackRampMat);
  // Tilt slightly downward toward the center ring like a real drop ramp!
  rampMesh.position.set(0, 1.15, 0);
  rampMesh.rotation.x = 0.14;
  rampMesh.castShadow = true;
  rampMesh.receiveShadow = true;
  springGroup.add(rampMesh);

  // Inner molded concave groove ribs on the black Y-ramp (exact twin arcs from the photo!)
  const ribShape = new THREE.Shape();
  ribShape.moveTo(-1.95, -5.35);
  ribShape.quadraticCurveTo(0, -5.92, 1.95, -5.35);
  ribShape.quadraticCurveTo(0.85, -4.72, 0.22, -3.45);
  ribShape.lineTo(-0.22, -3.45);
  ribShape.quadraticCurveTo(-0.85, -4.72, -1.95, -5.35);
  const ribGeo = new THREE.ExtrudeGeometry(ribShape, { depth: 0.14, bevelEnabled: false });
  ribGeo.rotateX(Math.PI / 2);
  const rampGlowMat = new THREE.MeshStandardMaterial({
    color: '#252b36',
    roughness: 0.24,
    metalness: 0.4,
    emissive: '#84cc16',
    emissiveIntensity: 0.18,
  });
  const ribMesh = new THREE.Mesh(ribGeo, rampGlowMat);
  ribMesh.position.set(0, 1.24, 0);
  ribMesh.rotation.x = 0.14;
  springGroup.add(ribMesh);

  // Curved glowing launch strip lip along front tongue
  const lipStrip = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.055, 8, 22, Math.PI),
    rampGlowMat
  );
  lipStrip.rotation.x = Math.PI / 2;
  lipStrip.position.set(0, 0.68, -2.92);
  springGroup.add(lipStrip);

  // Visible metallic coiled spring underneath the Y-ramp
  const springCoil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.72, 18, 6, true),
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.9,
      roughness: 0.2,
      wireframe: true,
    })
  );
  springCoil.position.set(0, 0.45, -4.25);
  group.add(springCoil);

  // Subtle floor arrow signifier guiding player to ride into the Drop Attack ramp
  const rampArrowMat = new THREE.MeshBasicMaterial({
    color: '#a3e635',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.65);
  arrowShape.lineTo(0.5, 0);
  arrowShape.lineTo(0.22, 0);
  arrowShape.lineTo(0.22, -0.55);
  arrowShape.lineTo(-0.22, -0.55);
  arrowShape.lineTo(-0.22, 0);
  arrowShape.lineTo(-0.5, 0);
  arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape);
  const arrowMesh = new THREE.Mesh(arrowGeo, rampArrowMat);
  arrowMesh.rotation.x = Math.PI / 2;
  arrowMesh.position.set(0, 0.14, -1.9);
  group.add(arrowMesh);

  // 5. Clear Translucent Polycarbonate Outer Shroud / Cover with Molded Corner Wings
  const shroudMat = new THREE.MeshPhysicalMaterial({
    color: '#f0f7f2',
    transparent: true,
    opacity: 0.26,
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shroudEdgeMat = new THREE.MeshBasicMaterial({
    color: '#e2f5e8',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  // Back curved clear overhang hood
  const shroudWall = new THREE.Mesh(
    new THREE.CylinderGeometry(BOWL_R + 0.38, BOWL_R + 0.72, 1.85, 56, 1, true, Math.PI * 0.28, Math.PI * 1.44),
    shroudMat
  );
  shroudWall.position.y = 2.38;
  group.add(shroudWall);

  // Molded flared rim arc on top of the clear shroud
  const shroudRim = new THREE.Mesh(
    new THREE.TorusGeometry(BOWL_R + 0.42, 0.08, 8, 64, Math.PI * 1.44),
    shroudEdgeMat
  );
  shroudRim.rotation.x = Math.PI / 2;
  shroudRim.rotation.z = Math.PI * 0.28 + Math.PI / 2;
  shroudRim.position.y = 3.28;
  group.add(shroudRim);

  // Angular clear corner wing baffles (left & right back shoulders matching photo)
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.55, 2.5), shroudMat);
    wing.position.set(side * 5.9, 2.35, -5.2);
    wing.rotation.y = side * 0.58;
    wing.rotation.z = -side * 0.22;
    group.add(wing);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 2.8), deckGreenMat);
    handle.position.set(side * 6.95, 1.65, -3.35);
    group.add(handle);
  });

  // Front low clear safety lip
  const frontLip = new THREE.Mesh(
    new THREE.CylinderGeometry(BOWL_R + 0.46, BOWL_R + 0.65, 0.9, 36, 1, true, -Math.PI * 0.22, Math.PI * 0.44),
    shroudMat
  );
  frontLip.position.y = 1.9;
  group.add(frontLip);

  return { group, springGroup, springCoil, rampGlowMat, rampArrowMat };
}

function playBeySfx(kind: 'tick' | 'rip' | 'clash' | 'spring' | 'drop' | 'burst' | 'win' | 'special', muted: boolean) {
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

    if (kind === 'tick') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t);
      osc.stop(t + 0.11);
    } else if (kind === 'rip') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(840, t + 0.22);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.start(t);
      osc.stop(t + 0.29);
    } else if (kind === 'clash') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920 + Math.random() * 260, t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.08);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.start(t);
      osc.stop(t + 0.1);
    } else if (kind === 'spring') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.2);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.start(t);
      osc.stop(t + 0.25);
    } else if (kind === 'drop') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.28);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.start(t);
      osc.stop(t + 0.32);
    } else if (kind === 'burst') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.42);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.start(t);
      osc.stop(t + 0.46);
    } else if (kind === 'special') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(1020, t + 0.18);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.start(t);
      osc.stop(t + 0.24);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, t);
      osc.frequency.setValueAtTime(659.25, t + 0.12);
      osc.frequency.setValueAtTime(783.99, t + 0.24);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.start(t);
      osc.stop(t + 0.52);
    }
    window.setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // ignore WebAudio restrictions
  }
}

export function BeyReyvlesGame({ scores, onUpdateScores, initialRoomCode = null, playerName = 'Blader' }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<MatchPhase>('LOBBY');
  const [difficulty, setDifficulty] = useState<Difficulty>('pro');
  const [cameraMode, setCameraMode] = useState<CameraMode>('stadium');
  const [muted, setMuted] = useState(false);
  const [showRollModal, setShowRollModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [collection, setCollection] = useState<BeyCollectionState>(() => loadBeyCollection());
  const [coins, setCoins] = useState<number>(() => loadEconomyState().coins);
  const [rolledBeys, setRolledBeys] = useState<Array<{ spec: BeyBladeSpec; shiny: boolean }> | null>(null);
  const [rollToast, setRollToast] = useState('');
  const [cutIn, setCutIn] = useState<AnimeCutInData | null>(null);
  const cutInSeqRef = useRef(0);
  const fireCutIn = useCallback((title: string, subtitle: string, color: string, impact = true) => {
    cutInSeqRef.current += 1;
    setCutIn({ id: cutInSeqRef.current, title, subtitle, color, impact });
  }, []);

  const [hud, setHud] = useState<HudState>({
    playerRpm: 100,
    playerMaxRpm: 100,
    playerArmor: 100,
    playerMaxArmor: 100,
    aiRpm: 100,
    aiMaxRpm: 100,
    aiArmor: 100,
    aiMaxArmor: 100,
    playerScore: 0,
    aiScore: 0,
    round: 1,
    countdownText: '',
    dashCd: 0,
    blockCd: 0,
    blockActive: false,
    styleCd: 0,
    specialCd: 0,
    roundElapsed: 0,
    overtime: false,
    powerLaunchReady: false,
    clashes: 0,
    dropsHit: 0,
    banner: '',
    bannerColor: '#a3e635',
    lastFinish: '',
    onRampGlow: false,
    aiName: 'Dran Sword',
    aiType: 'Attack',
    coinsEarned: 0,
  });

  // Live state refs shared with Three.js loop
  const phaseRef = useRef<MatchPhase>('LOBBY');
  const diffRef = useRef<Difficulty>('pro');
  const camModeRef = useRef<CameraMode>('stadium');
  const mutedRef = useRef(false);
  const equippedRef = useRef<BeyBladeSpec>(getBeyById(collection.equippedId));
  const scoresRef = useRef(scores);
  const onUpdateScoresRef = useRef(onUpdateScores);
  const keysRef = useRef<Set<string>>(new Set());
  const joyRef = useRef({ dx: 0, dz: 0 });
  const peerRef = useRef<{ x: number; y: number; z: number; styleId?: string; active: boolean; lastTs: number }>({
    x: 0,
    y: 0,
    z: -3,
    active: false,
    lastTs: 0,
  });

  // Action triggers callable from React buttons / keyboard
  const triggerDashRef = useRef<() => void>(() => {});
  const triggerBlockRef = useRef<() => void>(() => {});
  const triggerPowerLaunchRef = useRef<() => void>(() => {});
  const triggerStyleRef = useRef<() => void>(() => {});
  const triggerSpecialRef = useRef<() => void>(() => {});
  const startMatchRef = useRef<() => void>(() => {});
  const nextRoundRef = useRef<() => void>(() => {});
  const equippedShinyRef = useRef<boolean>((collection.shinyIds ?? []).includes(collection.equippedId));
  const fireCutInRef = useRef(fireCutIn);
  fireCutInRef.current = fireCutIn;

  phaseRef.current = phase;
  diffRef.current = difficulty;
  camModeRef.current = cameraMode;
  mutedRef.current = muted;
  equippedRef.current = getBeyById(collection.equippedId);
  equippedShinyRef.current = (collection.shinyIds ?? []).includes(collection.equippedId);
  scoresRef.current = scores;
  onUpdateScoresRef.current = onUpdateScores;

  const { status: roomStatus, joinRoom, leaveRoom, sendState, sendEvent } = useMiniGameRoom(
    'bey_reyvles',
    playerName,
    initialRoomCode,
    (peer) => {
      peerRef.current = {
        x: peer.x,
        y: peer.y ?? 0,
        z: peer.z,
        styleId: peer.styleId,
        active: true,
        lastTs: performance.now(),
      };
    },
    (ev) => {
      if (ev.event === 'start_match') {
        startMatchRef.current();
      }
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
    const cost = count === 5 ? BEY_SPIN_COST_FIVE : BEY_SPIN_COST_SINGLE;
    const eco = loadEconomyState();
    if (eco.coins < cost) {
      setRollToast(`Need ${cost} coins (you have ${eco.coins}). Win matches for fast coins!`);
      return;
    }
    let nextCoins = eco.coins - cost;
    const pulled: Array<{ spec: BeyBladeSpec; shiny: boolean }> = [];
    const unlocked = new Set(collection.unlockedIds);
    const shinySet = new Set(collection.shinyIds ?? []);
    let refundTotal = 0;
    let newShinies = 0;

    for (let i = 0; i < count; i++) {
      const b = rollBeyBlade();
      const isShiny = Math.random() < 1 / 12;
      pulled.push({ spec: b, shiny: isShiny });
      if (unlocked.has(b.id)) {
        refundTotal += BEY_RARITY_META[b.rarity].refund;
      } else {
        unlocked.add(b.id);
      }
      if (isShiny && !shinySet.has(b.id)) {
        shinySet.add(b.id);
        newShinies += 1;
      }
    }
    nextCoins += refundTotal;
    saveEconomyState({ ...eco, coins: nextCoins });
    setCoins(nextCoins);

    const bestPull = [...pulled].sort((a, b) => {
      const order = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
      return order[b.spec.rarity] - order[a.spec.rarity] || Number(b.shiny) - Number(a.shiny);
    })[0];

    const nextCol: BeyCollectionState = {
      unlockedIds: Array.from(unlocked),
      equippedId: bestPull ? bestPull.spec.id : collection.equippedId,
      totalRolls: collection.totalRolls + count,
      shinyIds: Array.from(shinySet),
    };
    saveBeyCollection(nextCol);
    setCollection(nextCol);
    setRolledBeys(pulled);
    if (newShinies > 0) {
      setRollToast(`SHINY UNLOCKED (+12% POWER)! ${refundTotal > 0 ? `+${refundTotal} refund` : ''}`);
      fireCutIn('SHINY VARIANT!', bestPull.spec.name.toUpperCase(), '#facc15', true);
    } else {
      setRollToast(refundTotal > 0 ? `Duplicate refund: +${refundTotal} coins!` : `Equipped ${bestPull.spec.name}!`);
    }
    playBeySfx('win', muted);
  };

  const handleEquip = (id: string) => {
    if (!collection.unlockedIds.includes(id)) return;
    const nextCol = { ...collection, equippedId: id };
    saveBeyCollection(nextCol);
    setCollection(nextCol);
    playBeySfx('tick', muted);
  };

  // Keyboard bindings
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'COUNTDOWN') e.preventDefault();
      }
      keysRef.current.add(k);
      if (phaseRef.current === 'COUNTDOWN' && k === ' ') {
        triggerPowerLaunchRef.current();
      } else if (phaseRef.current === 'PLAYING') {
        if (k === 'shift') triggerDashRef.current();
        if (k === 'f') triggerBlockRef.current();
        if (k === 'q' || k === 'e') triggerStyleRef.current();
        if (k === ' ') triggerSpecialRef.current();
      } else if (phaseRef.current === 'ROUND_END' && k === ' ') {
        nextRoundRef.current();
      }
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Main Three.js Scene & Simulation
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09131c');
    scene.fog = new THREE.Fog('#09131c', 26, 62);
    scene.add(createGradientSkyDome('#050a14', '#0b2220', '#2b5e18', 68));

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
    camera.position.set(0, 9.8, 12.2);
    camera.lookAt(0, 0.8, -0.4);

    // Lighting — crisp glossy showcase for the green Drop Attack stadium
    scene.add(new THREE.HemisphereLight('#d9f99d', '#1e293b', 1.1));
    const keyLight = new THREE.DirectionalLight('#fffef2', 2.1);
    keyLight.position.set(6, 16, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    const d = 10;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    scene.add(keyLight);

    const rimLime = new THREE.DirectionalLight('#a3e635', 1.05);
    rimLime.position.set(-10, 8, -11);
    scene.add(rimLime);

    const rimCyan = new THREE.PointLight('#38bdf8', 14, 28);
    rimCyan.position.set(8, 7, -6);
    scene.add(rimCyan);

    // Branded X-Treme Arena Tabletop Floor Mat
    const matTex = createFloorLogoMatTexture('BEY REYVLES', 'DROP ATTACK X ARENA', '#84cc16', '#a3e635');
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(13.5, 64),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.58, metalness: 0.16 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.82;
    floor.receiveShadow = true;
    scene.add(floor);

    const outerFloor = new THREE.Mesh(
      new THREE.CircleGeometry(42, 64),
      new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 0.85, metalness: 0.08 })
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.86;
    scene.add(outerFloor);

    // 3-Tier Clean Architectural Grandstands + Overhead LED Softbox Ring
    scene.add(createStadiumCrowdRing(15.2, 3, 1.4, 0, '#84cc16', -0.82));
    scene.add(createOverheadLightRig(13.5, 11.8, '#a3e635'));

    // Sleek metallic under-stadium tournament pedestal glow ring
    const underGlow = new THREE.Mesh(
      new THREE.TorusGeometry(8.55, 0.14, 10, 64),
      new THREE.MeshBasicMaterial({ color: '#a3e635', transparent: true, opacity: 0.78 })
    );
    underGlow.rotation.x = Math.PI / 2;
    underGlow.position.y = -0.78;
    scene.add(underGlow);

    // Dual Glowing Volumetric Speed Ribbon Trails for both Beyblades!
    const pTrail = new TrailRibbon(14, equippedRef.current.accentColor, 0.34);
    const aTrail = new TrailRibbon(14, '#fb7185', 0.34);
    scene.add(pTrail.mesh);
    scene.add(aTrail.mesh);

    // Build exact Drop Attack Green Stadium
    const stadium = buildDropAttackStadium();
    scene.add(stadium.group);

    // Particle burst system (points)
    const pPositions = new Float32Array(MAX_PARTICLES * 3);
    const pColors = new Float32Array(MAX_PARTICLES * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.36,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pPoints = new THREE.Points(pGeo, pMat);
    scene.add(pPoints);
    const particles: Particle[] = [];

    const shockwaves: Shockwave[] = [];
    const spawnShockwave = (x: number, y: number, z: number, color: string, maxScale: number) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.72, 32),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      scene.add(m);
      shockwaves.push({ mesh: m, life: 0.42, maxLife: 0.42, maxScale });
    };

    const spawnBurst = (x: number, y: number, z: number, colors: string[], count: number, speed = 8) => {
      for (let i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        const ang = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.15) * 1.4;
        const spd = speed * (0.45 + Math.random() * 0.9);
        particles.push({
          x,
          y,
          z,
          vx: Math.cos(ang) * spd,
          vy: Math.abs(Math.sin(elev)) * spd + 1.8,
          vz: Math.sin(ang) * spd,
          life: 0.4 + Math.random() * 0.45,
          maxLife: 0.85,
          color: new THREE.Color(colors[i % colors.length]),
          size: 0.35,
        });
      }
    };

    // Match runtime state
    let pBody!: BeyBody;
    let aiBody!: BeyBody;
    let pScore = 0;
    let aScore = 0;
    let roundNum = 1;
    let countdownTimer = 0;
    let lastCountInt = 4;
    let roundEndTimer = 0;
    let roundElapsed = 0;
    let overtime = false;
    let powerLaunched = false;
    let shake = 0;
    let hitstop = 0;
    let banner = '';
    let bannerColor = '#a3e635';
    let bannerTimer = 0;
    let lastFinish = '';
    let springAnim = 0; // 0 idle -> 1 compressed/launching
    let springGlow = 0;
    let coinsEarned = 0;
    let hudTick = 0;

    const showBanner = (text: string, color: string, dur = 1.6) => {
      banner = text;
      bannerColor = color;
      bannerTimer = dur;
    };

    const pickAiSpec = (): BeyBladeSpec => {
      const diff = diffRef.current;
      const pool =
        diff === 'rookie'
          ? BEY_CATALOG.filter((b) => b.rarity === 'common' || b.rarity === 'rare')
          : diff === 'pro'
            ? BEY_CATALOG.filter((b) => b.rarity === 'rare' || b.rarity === 'epic')
            : BEY_CATALOG.filter((b) => b.rarity === 'epic' || b.rarity === 'legendary' || b.rarity === 'mythic');
      return pool[Math.floor(Math.random() * pool.length)] ?? BEY_CATALOG[2];
    };

    const createBody = (spec: BeyBladeSpec, x: number, z: number, isShiny = false): BeyBody => {
      const { group, ring, trail } = buildBeyMesh(spec);
      const maxRpm = (88 + spec.stamina * 0.62) * (isShiny ? 1.08 : 1);
      const maxArmor = (84 + spec.defense * 0.68) * (isShiny ? 1.08 : 1);
      group.position.set(x, bowlHeightAt(Math.hypot(x, z)), z);
      scene.add(group);
      return {
        x,
        y: bowlHeightAt(Math.hypot(x, z)),
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        rpm: maxRpm,
        maxRpm,
        armor: maxArmor,
        maxArmor,
        spinAngle: 0,
        spec,
        mesh: group,
        ringMesh: ring,
        trailMesh: trail,
        airState: 'ground',
        airTimer: 0,
        airStartX: 0,
        airStartZ: 0,
        airTargetX: 0,
        airTargetZ: 0,
        rampCooldown: 0,
        dashCd: 0,
        blockCd: 0,
        blockTimer: 0,
        perfectBlockTimer: 0,
        styleCd: 0,
        specialCd: 0,
        shieldTimer: 0,
        surgeTimer: 0,
        isShiny,
        clashes: 0,
        dropsHit: 0,
      };
    };

    const rebuildBodies = (pSpec: BeyBladeSpec, aSpec: BeyBladeSpec) => {
      if (pBody) scene.remove(pBody.mesh);
      if (aiBody) scene.remove(aiBody.mesh);
      pBody = createBody(pSpec, -2.15, 2.35, equippedShinyRef.current);
      aiBody = createBody(aSpec, 2.15, -1.65, false);
    };

    rebuildBodies(equippedRef.current, pickAiSpec());

    const startRound = () => {
      const pSpec = equippedRef.current;
      const aSpec = pickAiSpec();
      rebuildBodies(pSpec, aSpec);
      pBody.vx = 1.6;
      pBody.vz = -1.2;
      aiBody.vx = -1.6;
      aiBody.vz = 1.2;
      countdownTimer = 2.6;
      lastCountInt = 4;
      roundElapsed = 0;
      overtime = false;
      powerLaunched = false;
      rimLime.color.set('#a3e635');
      (underGlow.material as THREE.MeshBasicMaterial).color.set('#a3e635');
      banner = '';
      bannerTimer = 0;
      phaseRef.current = 'COUNTDOWN';
      setPhase('COUNTDOWN');
    };

    const startNewMatch = () => {
      pScore = 0;
      aScore = 0;
      roundNum = 1;
      coinsEarned = 0;
      lastFinish = '';
      startRound();
    };

    startMatchRef.current = startNewMatch;
    nextRoundRef.current = () => {
      if (pScore >= 4 || aScore >= 4) {
        phaseRef.current = 'RESULT';
        setPhase('RESULT');
      } else {
        roundNum += 1;
        startRound();
      }
    };

    const finishRound = (winner: 'player' | 'ai', reason: string, pts: number) => {
      if (phaseRef.current !== 'PLAYING') return;
      const loser = winner === 'player' ? aiBody : pBody;
      spawnBurst(loser.x, loser.y + 0.5, loser.z, ['#facc15', '#fb7185', '#a3e635', '#38bdf8', '#ffffff'], 88, 12);
      spawnShockwave(loser.x, loser.y + 0.25, loser.z, winner === 'player' ? '#a3e635' : '#fb7185', 6.5);
      shake = Math.max(shake, 0.72);
      hitstop = 0.1;
      playBeySfx(reason.includes('BURST') || reason.includes('DROP') ? 'burst' : 'win', mutedRef.current);

      if (winner === 'player') pScore += pts;
      else aScore += pts;

      lastFinish = `${winner === 'player' ? 'YOU' : aiBody.spec.name} · ${reason} (+${pts})`;
      showBanner(lastFinish, winner === 'player' ? '#a3e635' : '#fb7185', 2.2);
      if (reason.includes('BURST') || reason.includes('DROP') || reason.includes('OVER')) {
        fireCutInRef.current(
          reason.replace(/!+$/, ''),
          winner === 'player' ? 'PLAYER FINISH' : `${aiBody.spec.name.toUpperCase()} FINISH`,
          winner === 'player' ? '#a3e635' : '#fb7185',
          true
        );
      }

      // Update best records
      const curScores = scoresRef.current;
      const totalClashes = pBody.clashes;
      if (pScore >= 4 || aScore >= 4) {
        const playerWon = pScore > aScore;
        const reward =
          (playerWon ? (diffRef.current === 'apex' ? 140 : diffRef.current === 'pro' ? 95 : 65) : 30) +
          Math.min(45, pBody.dropsHit * 15 + Math.floor(totalClashes / 2) * 3);
        coinsEarned = reward;
        awardCoins(reward);
        const nextScores = saveMiniGameScores({
          beyBestWins: playerWon ? curScores.beyBestWins + 1 : curScores.beyBestWins,
          beyBestClashes: Math.max(curScores.beyBestClashes, totalClashes),
        });
        onUpdateScoresRef.current(nextScores);
        phaseRef.current = 'RESULT';
        setPhase('RESULT');
      } else {
        roundEndTimer = 1.9;
        phaseRef.current = 'ROUND_END';
        setPhase('ROUND_END');
      }
    };

    const launchDropAttack = (attacker: BeyBody, target: BeyBody) => {
      if (attacker.airState !== 'ground' || attacker.rampCooldown > 0) return;
      attacker.airState = 'launching';
      attacker.airTimer = 0;
      attacker.airStartX = attacker.x;
      attacker.airStartZ = attacker.z;
      attacker.airTargetX = target.x;
      attacker.airTargetZ = target.z;
      attacker.rampCooldown = 3.2;
      attacker.rpm = Math.min(attacker.maxRpm, attacker.rpm + 10);
      springAnim = 1.0;
      springGlow = 1.0;
      shake = Math.max(shake, 0.34);
      spawnBurst(attacker.x, attacker.y + 0.5, attacker.z, ['#a3e635', '#fef08a', '#ffffff'], 42, 8);
      spawnShockwave(0, 1.0, -4.4, '#a3e635', 3.4);
      playBeySfx('spring', mutedRef.current);
      showBanner('SPRING LAUNCH!', '#a3e635', 0.9);
    };

    const activateStyleMove = (body: BeyBody, rival: BeyBody) => {
      if (body.styleCd > 0 || body.airState !== 'ground') return;
      const typeInfo = BEY_TYPE_ABILITY[body.spec.beyType];
      body.styleCd = 4.6;
      const dx = rival.x - body.x;
      const dz = rival.z - body.z;
      const dist = Math.max(0.1, Math.hypot(dx, dz));

      if (body.spec.beyType === 'Attack') {
        body.vx += (dx / dist) * 14.5 * typeInfo.dashBonus;
        body.vz += (dz / dist) * 14.5 * typeInfo.dashBonus;
        body.surgeTimer = 1.6;
        spawnBurst(body.x, body.y + 0.4, body.z, ['#ef4444', '#facc15'], 32, 8);
      } else if (body.spec.beyType === 'Defense') {
        body.shieldTimer = 2.6;
        body.armor = Math.min(body.maxArmor, body.armor + 14);
        if (dist < 4.5) {
          rival.vx += (dx / dist) * 12;
          rival.vz += (dz / dist) * 12;
        }
        spawnShockwave(body.x, body.y + 0.3, body.z, '#10b981', 4.5);
        spawnBurst(body.x, body.y + 0.4, body.z, ['#10b981', '#e2e8f0'], 30, 7);
      } else if (body.spec.beyType === 'Stamina') {
        body.rpm = Math.min(body.maxRpm, body.rpm + 18);
        if (dist < 5.6) {
          rival.vx -= (dx / dist) * 9.5;
          rival.vz -= (dz / dist) * 9.5;
          rival.rpm = Math.max(0, rival.rpm - 11);
        }
        spawnShockwave(body.x, body.y + 0.3, body.z, '#38bdf8', 5.2);
        spawnBurst(body.x, body.y + 0.4, body.z, ['#38bdf8', '#fde047'], 30, 7);
      } else {
        body.rpm = Math.min(body.maxRpm, body.rpm + 10);
        body.surgeTimer = 1.8;
        body.vx += (dx / dist) * 11;
        body.vz += (dz / dist) * 11;
        spawnShockwave(body.x, body.y + 0.3, body.z, '#facc15', 4.4);
        spawnBurst(body.x, body.y + 0.4, body.z, ['#facc15', '#a3e635'], 32, 8);
      }
      playBeySfx('special', mutedRef.current);
      if (body === pBody) showBanner(typeInfo.styleMoveName.toUpperCase(), typeInfo.color, 1.0);
    };

    const activateSpecial = (body: BeyBody, rival: BeyBody) => {
      if (body.specialCd > 0 || body.airState !== 'ground') return;
      body.specialCd = 7.2;
      const dx = rival.x - body.x;
      const dz = rival.z - body.z;
      const dist = Math.max(0.1, Math.hypot(dx, dz));
      const kind = body.spec.specialKind;

      if (kind === 'drop_slam') {
        body.rampCooldown = 0;
        launchDropAttack(body, rival);
      } else if (kind === 'supernova') {
        body.surgeTimer = 2.4;
        spawnShockwave(body.x, body.y + 0.35, body.z, '#facc15', 6.8);
        spawnBurst(body.x, body.y + 0.5, body.z, ['#facc15', '#ef4444', '#ffffff'], 70, 12);
        if (dist < 6.2) {
          rival.vx += (dx / dist) * 13;
          rival.vz += (dz / dist) * 13;
          rival.rpm = Math.max(0, rival.rpm - 18);
          rival.armor = Math.max(0, rival.armor - 22);
        }
        shake = Math.max(shake, 0.52);
      } else if (kind === 'vortex') {
        body.rpm = Math.min(body.maxRpm, body.rpm + 20);
        if (dist < 6.4) {
          rival.vx -= (dx / dist) * 12;
          rival.vz -= (dz / dist) * 12;
          rival.rpm = Math.max(0, rival.rpm - 15);
        }
        spawnShockwave(body.x, body.y + 0.3, body.z, '#38bdf8', 5.8);
        spawnBurst(body.x, body.y + 0.4, body.z, ['#38bdf8', '#fde047'], 48, 9);
      } else if (kind === 'repulse' || kind === 'aegis') {
        body.shieldTimer = 3.0;
        spawnShockwave(body.x, body.y + 0.3, body.z, body.spec.primaryColor, 6.0);
        spawnBurst(body.x, body.y + 0.4, body.z, [body.spec.primaryColor, '#ffffff'], 46, 9);
        if (dist < 5.6) {
          rival.vx += (dx / dist) * 15;
          rival.vz += (dz / dist) * 15;
          rival.armor = Math.max(0, rival.armor - 12);
        }
      } else {
        body.vx += (dx / dist) * 16.5;
        body.vz += (dz / dist) * 16.5;
        body.surgeTimer = 2.0;
        spawnBurst(body.x, body.y + 0.4, body.z, [body.spec.primaryColor, body.spec.accentColor], 48, 10);
      }
      playBeySfx('special', mutedRef.current);
      if (body === pBody) {
        showBanner(`${body.spec.specialName.toUpperCase()}!!`, body.spec.accentColor, 1.3);
        fireCutInRef.current(body.spec.specialName.toUpperCase(), `${body.spec.name.toUpperCase()} SPECIAL`, body.spec.accentColor, true);
      }
    };

    triggerDashRef.current = () => {
      if (phaseRef.current !== 'PLAYING' || pBody.dashCd > 0 || pBody.airState !== 'ground') return;
      pBody.dashCd = 1.9;
      let mx = joyRef.current.dx;
      let mz = joyRef.current.dz;
      if (keysRef.current.has('w') || keysRef.current.has('arrowup')) mz -= 1;
      if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) mz += 1;
      if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) mx -= 1;
      if (keysRef.current.has('d') || keysRef.current.has('arrowright')) mx += 1;
      const len = Math.hypot(mx, mz);
      if (len < 0.1) {
        const dx = aiBody.x - pBody.x;
        const dz = aiBody.z - pBody.z;
        const dl = Math.max(0.1, Math.hypot(dx, dz));
        mx = dx / dl;
        mz = dz / dl;
      } else {
        mx /= len;
        mz /= len;
      }
      const speedMult = BEY_TYPE_ABILITY[pBody.spec.beyType].dashBonus;
      pBody.vx += mx * 11.5 * speedMult;
      pBody.vz += mz * 11.5 * speedMult;
      pBody.surgeTimer = 0.85;
      spawnBurst(pBody.x, pBody.y + 0.35, pBody.z, [pBody.spec.accentColor, '#ffffff'], 20, 6);
      playBeySfx('clash', mutedRef.current);
    };
    triggerBlockRef.current = () => {
      if (phaseRef.current !== 'PLAYING' || pBody.blockCd > 0 || pBody.airState !== 'ground') return;
      pBody.blockCd = 3.8;
      pBody.blockTimer = 1.4;
      pBody.perfectBlockTimer = 0.45;
      spawnShockwave(pBody.x, pBody.y + 0.3, pBody.z, '#38bdf8', 3.1);
      playBeySfx('tick', mutedRef.current);
      showBanner('GUARD UP!', '#38bdf8', 0.65);
    };
    triggerPowerLaunchRef.current = () => {
      if (phaseRef.current !== 'COUNTDOWN' || powerLaunched) return;
      powerLaunched = true;
      if (countdownTimer <= 0.85) {
        pBody.maxRpm *= 1.15;
        pBody.rpm = pBody.maxRpm;
        pBody.vx = 4.8;
        pBody.vz = -3.8;
        pBody.surgeTimer = 1.8;
        spawnBurst(pBody.x, pBody.y + 0.5, pBody.z, ['#facc15', '#a3e635', '#ffffff'], 42, 9);
        spawnShockwave(pBody.x, pBody.y + 0.25, pBody.z, '#facc15', 4.5);
        playBeySfx('rip', mutedRef.current);
        fireCutInRef.current('POWER LAUNCH!', '+20% RPM & SPEED BOOST', '#facc15', true);
      } else {
        showBanner('TOO EARLY!', '#fb7185', 0.65);
      }
    };
    triggerStyleRef.current = () => {
      if (phaseRef.current === 'PLAYING') activateStyleMove(pBody, aiBody);
    };
    triggerSpecialRef.current = () => {
      if (phaseRef.current === 'PLAYING') activateSpecial(pBody, aiBody);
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

        // Animate lobby preview
        if (phaseRef.current === 'LOBBY') {
          if (pBody.spec.id !== equippedRef.current.id || pBody.isShiny !== equippedShinyRef.current) {
            rebuildBodies(equippedRef.current, aiBody.spec);
          }
          const a1 = elapsed * 0.9;
          const a2 = a1 + Math.PI;
          pBody.x = Math.cos(a1) * 2.25;
          pBody.z = Math.sin(a1) * 2.25;
          aiBody.x = Math.cos(a2) * 2.25;
          aiBody.z = Math.sin(a2) * 2.25;
          pBody.y = bowlHeightAt(2.25);
          aiBody.y = bowlHeightAt(2.25);
          pBody.spinAngle += dt * 18;
          aiBody.spinAngle -= dt * 18;
          pBody.mesh.position.set(pBody.x, pBody.y, pBody.z);
          pBody.mesh.rotation.y = pBody.spinAngle;
          aiBody.mesh.position.set(aiBody.x, aiBody.y, aiBody.z);
          aiBody.mesh.rotation.y = aiBody.spinAngle;
          // Showcase slow orbit around the glossy green Drop Attack stadium
          const camA = Math.sin(elapsed * 0.25) * 0.36;
          camera.position.set(Math.sin(camA) * 11.4, 9.6, Math.cos(camA) * 11.4);
          camera.lookAt(0, 0.9, -0.8);
        }

        if (phaseRef.current === 'COUNTDOWN') {
          countdownTimer -= dt;
          const cInt = Math.ceil(countdownTimer);
          if (cInt < lastCountInt && cInt > 0 && cInt <= 3) {
            lastCountInt = cInt;
            playBeySfx('tick', mutedRef.current);
          }
          if (countdownTimer <= 0) {
            phaseRef.current = 'PLAYING';
            setPhase('PLAYING');
            showBanner('LET IT RIP!!', '#a3e635', 1.15);
            spawnShockwave(0, 0.2, 0, '#a3e635', 6.2);
            playBeySfx('rip', mutedRef.current);
          }
          pBody.spinAngle += dt * 24;
          aiBody.spinAngle -= dt * 24;
          pBody.mesh.rotation.y = pBody.spinAngle;
          aiBody.mesh.rotation.y = aiBody.spinAngle;
        }

        if (phaseRef.current === 'ROUND_END') {
          roundEndTimer -= dt;
          if (roundEndTimer <= 0) {
            roundNum += 1;
            startRound();
          }
        }

        if (phaseRef.current === 'PLAYING') {
          roundElapsed += dt;
          if (!overtime && roundElapsed >= 45) {
            overtime = true;
            rimLime.color.set('#fb7185');
            (underGlow.material as THREE.MeshBasicMaterial).color.set('#fb7185');
            spawnShockwave(0, 0.3, 0, '#fb7185', 7.2);
            fireCutInRef.current('OVERTIME!', 'CRIMSON INTENSITY · 1.6x RPM DRAIN', '#fb7185', true);
            showBanner('OVERTIME!!', '#fb7185', 1.6);
            playBeySfx('burst', mutedRef.current);
          }
          // Player input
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
          const pAccel = 18 + pBody.spec.speed * 0.14;
          if (pBody.airState === 'ground') {
            pBody.vx += mx * pAccel * dt;
            pBody.vz += mz * pAccel * dt;
          }

          // Smart AI steering (or live peer rival override)
          const usingPeer = peerConnectedRef.current && peerRef.current.active && performance.now() - peerRef.current.lastTs < 1500;
          if (usingPeer) {
            aiBody.x = damp(aiBody.x, peerRef.current.x, 12, dt);
            aiBody.z = damp(aiBody.z, peerRef.current.z, 12, dt);
            aiBody.y = Math.max(bowlHeightAt(Math.hypot(aiBody.x, aiBody.z)), peerRef.current.y);
          } else if (aiBody.airState === 'ground') {
            const diff = diffRef.current;
            const smart = diff === 'apex' ? 1.16 : diff === 'pro' ? 0.92 : 0.64;
            const aiDx = pBody.x - aiBody.x;
            const aiDz = pBody.z - aiBody.z;
            const aiDist = Math.max(0.1, Math.hypot(aiDx, aiDz));
            // Occasionally hunt the black Y-shaped spring drop ramp!
            const huntRamp = aiBody.rampCooldown <= 0 && Math.sin(elapsed * 0.8) > (diff === 'apex' ? 0.55 : 0.86);
            const tx = huntRamp ? 0 : aiDx / aiDist;
            const tz = huntRamp ? -4.8 - aiBody.z : aiDz / aiDist;
            const tLen = Math.max(0.1, Math.hypot(tx, tz));
            const aiAccel = (14 + aiBody.spec.speed * 0.12) * smart;
            aiBody.vx += (tx / tLen) * aiAccel * dt;
            aiBody.vz += (tz / tLen) * aiAccel * dt;
            // Subtle orbiting weave so AI looks alive
            aiBody.vx += (-tz / tLen) * 3.5 * dt;
            aiBody.vz += (tx / tLen) * 3.5 * dt;
            if (aiBody.styleCd <= 0 && aiDist < 3.4 && Math.random() < (diff === 'apex' ? 0.028 : 0.01)) {
              activateStyleMove(aiBody, pBody);
            }
            if (aiBody.specialCd <= 0 && aiDist < 4.5 && Math.random() < (diff === 'apex' ? 0.018 : 0.005)) {
              activateSpecial(aiBody, pBody);
            }
          }

          // Physics update for each Bey
          const bodies: Array<[BeyBody, BeyBody]> = [
            [pBody, aiBody],
            [aiBody, pBody],
          ];
          for (const [b, rival] of bodies) {
            b.dashCd = Math.max(0, b.dashCd - dt);
            b.blockCd = Math.max(0, b.blockCd - dt);
            b.blockTimer = Math.max(0, b.blockTimer - dt);
            b.perfectBlockTimer = Math.max(0, b.perfectBlockTimer - dt);
            b.styleCd = Math.max(0, b.styleCd - dt);
            b.specialCd = Math.max(0, b.specialCd - dt);
            b.shieldTimer = Math.max(0, b.shieldTimer - dt);
            b.surgeTimer = Math.max(0, b.surgeTimer - dt);
            b.rampCooldown = Math.max(0, b.rampCooldown - dt);

            const skipRemoteMove = b === aiBody && usingPeer;
            if (b.airState === 'launching') {
              b.airTimer += dt;
              const u = Math.min(1, b.airTimer / 0.42);
              // Aim slightly ahead of rival during rise
              b.airTargetX = damp(b.airTargetX, rival.x, 7, dt);
              b.airTargetZ = damp(b.airTargetZ, rival.z, 7, dt);
              b.x = b.airStartX + (b.airTargetX - b.airStartX) * u * 0.85;
              b.z = b.airStartZ + (b.airTargetZ - b.airStartZ) * u * 0.85;
              b.y = 0.85 + Math.sin(u * Math.PI * 0.5) * 4.35;
              if (u >= 1) {
                b.airState = 'slamming';
                b.airTimer = 0;
              }
            } else if (b.airState === 'slamming') {
              b.airTimer += dt;
              const u = Math.min(1, b.airTimer / 0.24);
              b.x = damp(b.x, b.airTargetX, 14, dt);
              b.z = damp(b.z, b.airTargetZ, 14, dt);
              b.y = 5.2 - u * u * (5.2 - bowlHeightAt(Math.hypot(b.x, b.z)));
              if (u >= 1) {
                b.airState = 'ground';
                b.y = bowlHeightAt(Math.hypot(b.x, b.z));
                const dRival = Math.hypot(rival.x - b.x, rival.z - b.z);
                spawnShockwave(b.x, b.y + 0.18, b.z, '#a3e635', 5.8);
                spawnBurst(b.x, b.y + 0.4, b.z, ['#a3e635', '#facc15', '#ffffff', '#ef4444'], 68, 12);
                shake = Math.max(shake, 0.72);
                hitstop = 0.085;
                playBeySfx('drop', mutedRef.current);
                if (dRival < 3.4) {
                  const nx = (rival.x - b.x) / Math.max(0.15, dRival);
                  const nz = (rival.z - b.z) / Math.max(0.15, dRival);
                  const dropMult = BEY_TYPE_ABILITY[b.spec.beyType].dropBonus;
                  const dmg = 26 * dropMult;
                  rival.armor = Math.max(0, rival.armor - dmg);
                  rival.rpm = Math.max(0, rival.rpm - 20 * dropMult);
                  rival.vx += nx * 16.5 * dropMult;
                  rival.vz += nz * 16.5 * dropMult;
                  b.dropsHit += 1;
                  b.clashes += 1;
                  showBanner('DROP ATTACK SLAM!!', '#facc15', 1.45);
                  fireCutInRef.current('DROP ATTACK SLAM!', `${b.spec.name.toUpperCase()} METEOR HIT`, '#facc15', true);
                  if (rival.armor <= 0) {
                    finishRound(b === pBody ? 'player' : 'ai', 'DROP BURST KO!', 3);
                  }
                } else {
                  showBanner('STADIUM SLAM!', '#a3e635', 0.9);
                }
              }
            } else if (!skipRemoteMove) {
              // Ground bowl physics
              const slope = bowlSlopeVec(b.x, b.z);
              b.vx += slope.nx * 19 * dt;
              b.vz += slope.nz * 19 * dt;

              // Friction & speed clamp
              const drag = Math.exp(-1.18 * dt);
              b.vx *= drag;
              b.vz *= drag;
              const spd = Math.hypot(b.vx, b.vz);
              const maxSpd = 18.5;
              if (spd > maxSpd) {
                b.vx = (b.vx / spd) * maxSpd;
                b.vz = (b.vz / spd) * maxSpd;
              }
              b.x += b.vx * dt;
              b.z += b.vz * dt;

              const r = Math.hypot(b.x, b.z);
              // X-Treme Gear Rail acceleration boost when grinding outer wall!
              if (r > GEAR_RAIL_R - 0.35 && r < BOWL_R + 0.2 && b.z > -3.5) {
                const tx = -b.z / r;
                const tz = b.x / r;
                b.vx += tx * 8.5 * dt;
                b.vz += tz * 8.5 * dt;
                if (Math.random() < 0.25) {
                  spawnBurst(b.x, b.y + 0.35, b.z, ['#a3e635', '#fef08a'], 2, 4);
                }
              }

              // Check Black Y-Shaped SPRING DROP RAMP trigger!
              const distRamp = Math.hypot(b.x, b.z - RAMP_CENTER_Z);
              if (distRamp < RAMP_TRIGGER_R && b.rampCooldown <= 0 && b.vz < -0.5) {
                launchDropAttack(b, rival);
              }

              // Containment + Over-Finish KO pockets on lower left/right flanks
              if (r > BOWL_R - 0.45) {
                const inPocket = b.z > 1.75 && b.z < 4.55 && Math.abs(b.x) > 3.9 && Math.hypot(b.vx, b.vz) > 10.5;
                if (inPocket) {
                  finishRound(b === pBody ? 'ai' : 'player', 'OVER FINISH (KO)!', 2);
                } else {
                  const nx = -b.x / r;
                  const nz = -b.z / r;
                  b.x = -nx * (BOWL_R - 0.45);
                  b.z = -nz * (BOWL_R - 0.45);
                  const dot = b.vx * nx + b.vz * nz;
                  if (dot < 0) {
                    b.vx -= 1.65 * dot * nx;
                    b.vz -= 1.65 * dot * nz;
                  }
                }
              }
              b.y = bowlHeightAt(Math.hypot(b.x, b.z));
            }

            // Passive RPM spin drain scaled by Bey Type + Overtime intensity
            const rpmMult = BEY_TYPE_ABILITY[b.spec.beyType].rpmDrainMult * (overtime ? 1.6 : 1);
            b.rpm = Math.max(0, b.rpm - (1.45 * rpmMult) * dt);
            if (b.rpm <= 0) {
              finishRound(b === pBody ? 'ai' : 'player', 'SPIN FINISH!', 1);
            }
          }

          // Bey-to-Bey Collision Clash
          if (pBody.airState === 'ground' && aiBody.airState === 'ground') {
            const dx = aiBody.x - pBody.x;
            const dz = aiBody.z - pBody.z;
            const dist = Math.hypot(dx, dz);
            const minDist = 1.24;
            if (dist < minDist && dist > 0.001) {
              const nx = dx / dist;
              const nz = dz / dist;
              const overlap = (minDist - dist) * 0.55;
              pBody.x -= nx * overlap;
              pBody.z -= nz * overlap;
              aiBody.x += nx * overlap;
              aiBody.z += nz * overlap;

              const rvx = aiBody.vx - pBody.vx;
              const rvz = aiBody.vz - pBody.vz;
              const relSpd = Math.max(3.2, Math.hypot(rvx, rvz));

              const pKb = 1 / BEY_TYPE_ABILITY[pBody.spec.beyType].knockbackResist;
              const aKb = 1 / BEY_TYPE_ABILITY[aiBody.spec.beyType].knockbackResist;
              const impulse = Math.min(14, relSpd * 1.15);

              pBody.vx -= nx * impulse * pKb;
              pBody.vz -= nz * impulse * pKb;
              aiBody.vx += nx * impulse * aKb;
              aiBody.vz += nz * impulse * aKb;

              // Calculate burst armor & RPM damage (with Shiny +12%, Block/Force Field & Perfect Counterattack!)
              const otMult = overtime ? 1.35 : 1;
              const pShiny = pBody.isShiny ? 1.12 : 1;
              const aShiny = aiBody.isShiny ? 1.12 : 1;
              const pGuard = pBody.blockTimer > 0 ? 0.25 : pBody.shieldTimer > 0 ? 0.55 : 1;
              const aGuard = aiBody.blockTimer > 0 ? 0.25 : aiBody.shieldTimer > 0 ? 0.55 : 1;

              const pPow = pBody.spec.attack * pShiny * otMult * (pBody.surgeTimer > 0 ? 1.45 : 1) * aGuard;
              const aPow = aiBody.spec.attack * aShiny * otMult * (aiBody.surgeTimer > 0 ? 1.45 : 1) * pGuard;
              aiBody.armor = Math.max(0, aiBody.armor - (pPow * relSpd) / 145);
              pBody.armor = Math.max(0, pBody.armor - (aPow * relSpd) / 145);
              aiBody.rpm = Math.max(0, aiBody.rpm - (pPow * 0.045));
              pBody.rpm = Math.max(0, pBody.rpm - (aPow * 0.045));

              // Perfect Counterattack window on Force Field Block!
              if (pBody.perfectBlockTimer > 0) {
                pBody.perfectBlockTimer = 0;
                pBody.blockTimer = 0;
                pBody.rpm = Math.min(pBody.maxRpm, pBody.rpm + 16);
                aiBody.rpm = Math.max(0, aiBody.rpm - 18);
                aiBody.armor = Math.max(0, aiBody.armor - 24);
                aiBody.vx += nx * 16.5;
                aiBody.vz += nz * 16.5;
                hitstop = 0.095;
                shake = Math.max(shake, 0.72);
                spawnShockwave(pBody.x, pBody.y + 0.35, pBody.z, '#38bdf8', 5.2);
                spawnBurst((pBody.x + aiBody.x) * 0.5, pBody.y + 0.5, (pBody.z + aiBody.z) * 0.5, ['#38bdf8', '#facc15', '#ffffff'], 46, 11);
                fireCutInRef.current('PERFECT COUNTER!', 'ARMOR SHRED · +16 RPM SIPHON', '#38bdf8', true);
                playBeySfx('drop', mutedRef.current);
              }

              // Stamina passive siphon
              if (pBody.spec.beyType === 'Stamina') pBody.rpm = Math.min(pBody.maxRpm, pBody.rpm + 2.2);
              if (aiBody.spec.beyType === 'Stamina') aiBody.rpm = Math.min(aiBody.maxRpm, aiBody.rpm + 2.2);

              pBody.clashes += 1;
              aiBody.clashes += 1;

              const midX = (pBody.x + aiBody.x) * 0.5;
              const midZ = (pBody.z + aiBody.z) * 0.5;
              const midY = bowlHeightAt(Math.hypot(midX, midZ)) + 0.45;
              spawnBurst(midX, midY, midZ, ['#fef08a', '#fb7185', '#38bdf8', '#ffffff'], 24, 9);
              spawnShockwave(midX, midY - 0.15, midZ, '#facc15', 2.4);
              shake = Math.max(shake, Math.min(0.42, relSpd * 0.025));
              playBeySfx('clash', mutedRef.current);

              if (aiBody.armor <= 0) finishRound('player', 'BURST FINISH!!', 2);
              else if (pBody.armor <= 0) finishRound('ai', 'BURST FINISH!!', 2);
            }
          }

          // Stream live player Bey state to Invite room friend
          if (peerConnectedRef.current) {
            sendStateRef.current({
              x: pBody.x,
              y: pBody.y,
              z: pBody.z,
              rpm: pBody.rpm,
              burst: pBody.armor,
              styleId: pBody.spec.id,
              score: pScore,
            });
          }

          // Sync meshes + dynamic spin/tilt
          for (const b of [pBody, aiBody]) {
            b.spinAngle += dt * (8 + b.rpm * 0.25);
            b.mesh.position.set(b.x, b.y, b.z);
            b.mesh.rotation.set(
              Math.max(-0.28, Math.min(0.28, b.vz * 0.022)),
              b.spinAngle,
              Math.max(-0.28, Math.min(0.28, -b.vx * 0.022))
            );
            const tMat = b.trailMesh.material as THREE.MeshBasicMaterial;
            tMat.opacity = b.airState !== 'ground' || b.surgeTimer > 0 ? 0.85 : Math.min(0.35, Math.hypot(b.vx, b.vz) * 0.02);
            const rMat = b.ringMesh.material as THREE.MeshBasicMaterial;
            rMat.color.set(
              b.blockTimer > 0
                ? '#38bdf8'
                : b.shieldTimer > 0
                ? '#10b981'
                : b.surgeTimer > 0 || b.isShiny
                ? '#facc15'
                : b.spec.accentColor
            );
            rMat.opacity = b.blockTimer > 0 || b.shieldTimer > 0 || b.surgeTimer > 0 || b.isShiny ? 0.92 : 0.4;
          }

          // Smooth camera modes
          if (camModeRef.current === 'chase') {
            const tx = pBody.x * 0.72;
            const tz = pBody.z + 7.2;
            const ty = 5.6 + pBody.y * 0.45;
            camera.position.x = damp(camera.position.x, tx, 4.5, dt);
            camera.position.y = damp(camera.position.y, ty, 4.5, dt);
            camera.position.z = damp(camera.position.z, tz, 4.5, dt);
            camera.lookAt(aiBody.x * 0.35 + pBody.x * 0.35, 0.8 + pBody.y * 0.25, aiBody.z * 0.35 + pBody.z * 0.35);
          } else {
            camera.position.x = damp(camera.position.x, pBody.x * 0.14, 3.5, dt);
            camera.position.y = damp(camera.position.y, 10.6, 3.5, dt);
            camera.position.z = damp(camera.position.z, 10.8, 3.5, dt);
            camera.lookAt(0, 0.8, -0.75);
          }
        }

        // Spring Drop-Attack Ramp animation
        springAnim = Math.max(0, springAnim - dt * 2.2);
        springGlow = Math.max(0, springGlow - dt * 1.4);
        const bounceOffset = springAnim > 0 ? Math.sin(springAnim * Math.PI * 3) * 0.22 * springAnim : 0;
        stadium.springGroup.position.y = bounceOffset;
        stadium.springCoil.scale.y = 1 + bounceOffset * 1.4;
        stadium.rampGlowMat.emissiveIntensity = 0.2 + springGlow * 2.2 + (pBody.rampCooldown <= 0 ? Math.sin(elapsed * 4) * 0.12 + 0.15 : 0);
        stadium.rampArrowMat.opacity = pBody.rampCooldown <= 0 ? 0.45 + Math.sin(elapsed * 5) * 0.2 : 0.15;

        // Shake decay
        if (shake > 0.005) {
          camera.position.x += (Math.random() - 0.5) * shake;
          camera.position.y += (Math.random() - 0.5) * shake * 0.65;
          shake *= Math.exp(-9 * dt);
        } else {
          shake = 0;
        }

        // Banner timer
        if (bannerTimer > 0) {
          bannerTimer -= dt;
          if (bannerTimer <= 0) banner = '';
        }

        // Particles update
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life -= dt;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          p.vy -= 14 * dt;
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

        // Shockwaves update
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
          const sc = 0.5 + u * sw.maxScale;
          sw.mesh.scale.set(sc, sc, 1);
          (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9;
        }
      }

      // Push blazing speed ribbon trails behind both Beys!
      if (phaseRef.current === 'PLAYING' || phaseRef.current === 'LOBBY') {
        pTrail.push(pBody.x, pBody.y + 0.45, pBody.z, pBody.airState !== 'ground' ? '#a3e635' : pBody.spec.accentColor, 0.88);
        aTrail.push(aiBody.x, aiBody.y + 0.45, aiBody.z, aiBody.airState !== 'ground' ? '#facc15' : aiBody.spec.accentColor, 0.82);
      } else {
        pTrail.clear();
        aTrail.clear();
      }

      renderer.render(scene, camera);

      // Throttled HUD updates (~15Hz)
      hudTick += rawDt;
      if (hudTick >= 0.065) {
        hudTick = 0;
        const cInt = Math.ceil(countdownTimer);
        setHud({
          playerRpm: pBody.rpm,
          playerMaxRpm: pBody.maxRpm,
          playerArmor: pBody.armor,
          playerMaxArmor: pBody.maxArmor,
          aiRpm: aiBody.rpm,
          aiMaxRpm: aiBody.maxRpm,
          aiArmor: aiBody.armor,
          aiMaxArmor: aiBody.maxArmor,
          playerScore: pScore,
          aiScore: aScore,
          round: roundNum,
          countdownText: phaseRef.current === 'COUNTDOWN' ? (cInt >= 1 ? String(cInt) : 'RIP!') : '',
          dashCd: pBody.dashCd,
          blockCd: pBody.blockCd,
          blockActive: pBody.blockTimer > 0,
          styleCd: pBody.styleCd,
          specialCd: pBody.specialCd,
          roundElapsed,
          overtime,
          powerLaunchReady: phaseRef.current === 'COUNTDOWN' && countdownTimer <= 0.85 && !powerLaunched,
          clashes: pBody.clashes,
          dropsHit: pBody.dropsHit,
          banner,
          bannerColor,
          lastFinish,
          onRampGlow: pBody.rampCooldown <= 0,
          aiName: peerConnectedRef.current ? roomStatus.peerName || 'Friend' : aiBody.spec.name,
          aiType: aiBody.spec.beyType,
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
      matTex.dispose();
      pTrail.dispose();
      aTrail.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [awardCoins, roomStatus.peerName]);

  const equipped = getBeyById(collection.equippedId);
  const equippedIsShiny = (collection.shinyIds ?? []).includes(equipped.id);
  const typeInfo = BEY_TYPE_ABILITY[equipped.beyType];

  return (
    <div className="relative h-[calc(100vh-145px)] min-h-[520px] w-full overflow-hidden rounded-2xl border-2 border-lime-500/50 bg-[#0b101b] select-none">
      {/* Isolated WebGL Canvas Host */}
      <div ref={mountRef} className="h-full w-full" />
      <AnimeCutInOverlay cutIn={cutIn} />

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3">
        {phase !== 'LOBBY' ? (
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-700/80 bg-[#080d17]/90 px-3.5 py-2">
            <div className="text-left">
              <div className="text-[10px] font-bold uppercase tracking-wider text-lime-400">{equipped.name}</div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-lime-400 transition-all"
                    style={{ width: `${Math.max(0, Math.min(100, (hud.playerRpm / hud.playerMaxRpm) * 100))}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-[10px] font-bold text-slate-300">RPM</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${Math.max(0, Math.min(100, (hud.playerArmor / hud.playerMaxArmor) * 100))}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-[9px] font-bold text-amber-300">HP</span>
              </div>
            </div>

            <div className="flex flex-col items-center border-x border-slate-700 px-3">
              <div className="font-mono-tabular text-xl font-black text-white">
                {hud.playerScore} <span className="text-slate-500">-</span> {hud.aiScore}
              </div>
              <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                {hud.overtime ? (
                  <span className="text-rose-400">OVERTIME · {Math.floor(hud.roundElapsed)}s</span>
                ) : (
                  <>First to 4 · R{hud.round} · {Math.floor(hud.roundElapsed)}s</>
                )}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400">{hud.aiName}</div>
              <div className="mt-1 flex items-center justify-end gap-2">
                <span className="font-mono-tabular text-[10px] font-bold text-slate-300">RPM</span>
                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-rose-400 transition-all"
                    style={{ width: `${Math.max(0, Math.min(100, (hud.aiRpm / hud.aiMaxRpm) * 100))}%` }}
                  />
                </div>
              </div>
              <div className="mt-1 flex items-center justify-end gap-2">
                <span className="font-mono-tabular text-[9px] font-bold text-amber-300">HP</span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-orange-400 transition-all"
                    style={{ width: `${Math.max(0, Math.min(100, (hud.aiArmor / hud.aiMaxArmor) * 100))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-lime-500/40 bg-[#080d17]/90 px-3 py-2">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="font-mono-tabular text-sm font-black text-amber-300">{coins.toLocaleString()}</span>
            <span className="text-[10px] font-bold text-slate-400">COINS</span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/50 bg-[#080d17]/90 px-3 py-2 text-xs font-bold text-sky-300 hover:border-sky-300 cursor-pointer"
          >
            <Users className="h-4 w-4" />
            <span>{roomStatus.roomCode ? roomStatus.roomCode : 'Invite'}</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraMode((c) => (c === 'stadium' ? 'chase' : 'stadium'))}
            aria-label="Toggle Camera"
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-[#080d17]/90 px-2.5 py-2 text-xs font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            <Camera className="h-4 w-4" />
            <span className="hidden sm:inline">{cameraMode === 'chase' ? 'Chase' : 'Stadium'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label="Toggle Sound"
            className="rounded-xl border border-slate-700 bg-[#080d17]/90 p-2 text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Center Action Banner / Countdown with Power Launch timing */}
      {phase === 'COUNTDOWN' && hud.countdownText && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3">
          <div
            className={`font-display text-7xl sm:text-8xl font-black tracking-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.9)] ${
              hud.powerLaunchReady ? 'scale-110 text-amber-300' : 'text-lime-300'
            }`}
          >
            {hud.countdownText}
          </div>
          <button
            type="button"
            onClick={() => triggerPowerLaunchRef.current()}
            className={`pointer-events-auto rounded-lg border px-4 py-1.5 text-xs font-black uppercase tracking-wider cursor-pointer ${
              hud.powerLaunchReady
                ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_24px_rgba(250,204,21,0.75)]'
                : 'border-slate-600 bg-[#080d17]/90 text-slate-300'
            }`}
          >
            {hud.powerLaunchReady ? 'PRESS [SPACE] — POWER LAUNCH!' : 'Time [SPACE] on RIP! for +20% Power'}
          </button>
        </div>
      )}

      {hud.banner && phase !== 'LOBBY' && phase !== 'COUNTDOWN' && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center">
          <div
            className="rounded-xl border border-white/25 bg-[#070c16]/90 px-5 py-1.5 font-display text-lg sm:text-2xl font-black uppercase tracking-wide"
            style={{ color: hud.bannerColor }}
          >
            {hud.banner}
          </div>
        </div>
      )}

      {/* Main 3D Lobby Overlay */}
      {phase === 'LOBBY' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 bg-gradient-to-t from-[#060912] via-[#060912]/90 to-transparent p-4 sm:p-6">
          <div className="pointer-events-auto flex w-full max-w-3xl flex-col gap-3 rounded-2xl border border-lime-500/40 bg-[#0a111f]/95 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-lime-400">
                  Drop Attack X-Treme Green Stadium · 16 Beyblades
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-black text-white">Bey Reyvles 3D</h2>
                <div className="mt-1 text-xs text-slate-300">
                  Hit the <span className="font-bold text-lime-300">black Y-shaped spring ramp</span> to launch high &amp; slam down for a <span className="font-bold text-amber-300">DROP ATTACK!!</span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-right">
                <div className="flex items-center gap-2">
                  {equippedIsShiny && (
                    <span className="flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
                      <Sparkles className="h-2.5 w-2.5" /> SHINY
                    </span>
                  )}
                  <span
                    className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950"
                    style={{ backgroundColor: typeInfo.color }}
                  >
                    {equipped.beyType}
                  </span>
                  <span className="text-sm font-black text-white">{equipped.name}</span>
                </div>
                <div className="text-[10px] font-semibold text-slate-400">
                  Passive: <span className="text-lime-300">{typeInfo.passiveName}</span> · Style: <span className="text-sky-300">{typeInfo.styleMoveName}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-1.5">
                {(['rookie', 'pro', 'apex'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-black uppercase cursor-pointer ${
                      difficulty === d
                        ? 'border-lime-400 bg-lime-400 text-slate-950'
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
                  Roll Beys ({collection.unlockedIds.length}/{BEY_CATALOG.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (roomStatus.roomCode && roomStatus.peerCount > 0) sendEvent('start_match');
                    startMatchRef.current();
                  }}
                  className="flex items-center gap-2 rounded-xl bg-lime-400 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-lime-300 cursor-pointer"
                >
                  <Flame className="h-4 w-4" />
                  LET IT RIP!
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Playing Controls: Touch Joystick + Minimalist JJS-Style Bottom-Center Dock */}
      {phase === 'PLAYING' && (
        <>
          <div className="absolute bottom-4 left-4 z-20">
            <TouchJoystickPad
              accentColor="#a3e635"
              onChange={(dx, dz) => {
                joyRef.current = { dx, dz };
              }}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1.5">
            {hud.onRampGlow && (
              <div className="rounded border border-lime-500/40 bg-[#080d17]/88 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-lime-300">
                Y-Ramp Spring Ready
              </div>
            )}
            <JjsCooldownDock
              slots={[
                {
                  keyLabel: 'SHIFT',
                  name: 'Dash',
                  cooldown: hud.dashCd,
                  maxCooldown: 1.9,
                  accent: '#facc15',
                  onPress: () => triggerDashRef.current(),
                },
                {
                  keyLabel: 'F',
                  name: hud.blockActive ? 'GUARDING' : 'Block',
                  cooldown: hud.blockCd,
                  maxCooldown: 3.8,
                  accent: '#38bdf8',
                  active: hud.blockActive,
                  onPress: () => triggerBlockRef.current(),
                },
                {
                  keyLabel: 'Q',
                  name: typeInfo.styleMoveName.split(' ')[0],
                  cooldown: hud.styleCd,
                  maxCooldown: 4.6,
                  accent: typeInfo.color,
                  onPress: () => triggerStyleRef.current(),
                },
                {
                  keyLabel: 'SPACE',
                  name: equipped.specialName.split(' ')[0],
                  cooldown: hud.specialCd,
                  maxCooldown: 7.2,
                  accent: '#a3e635',
                  onPress: () => triggerSpecialRef.current(),
                },
              ]}
            />
          </div>
        </>
      )}

      {/* Match Result Overlay */}
      {phase === 'RESULT' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060912]/88 p-4">
          <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border-2 border-lime-400/70 bg-[#0b1220] p-6 text-center">
            <div className="text-xs font-black uppercase tracking-widest text-lime-400">
              {hud.playerScore > hud.aiScore ? 'VICTORY!' : 'DEFEAT'}
            </div>
            <h3 className="font-display text-3xl font-black text-white">
              {hud.playerScore} - {hud.aiScore}
            </h3>
            <div className="text-xs text-slate-300">{hud.lastFinish}</div>
            <div className="grid w-full grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
              <div>
                <div className="text-slate-400">Clashes</div>
                <div className="font-mono-tabular text-lg font-black text-white">{hud.clashes}</div>
              </div>
              <div>
                <div className="text-slate-400">Drops Hit</div>
                <div className="font-mono-tabular text-lg font-black text-lime-300">{hud.dropsHit}</div>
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
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-lime-400 px-4 py-2.5 text-xs font-black text-slate-950 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Rematch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Roll Beyblades Modal (16 Beys) */}
      {showRollModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060912]/92 p-4">
          <div className="flex max-h-[90%] w-full max-w-2xl flex-col gap-3 overflow-hidden rounded-2xl border border-slate-700 bg-[#0d1424] p-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="text-base font-black text-white">Roll Beyblades ({BEY_CATALOG.length})</div>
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

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleRoll(1)}
                className="flex-1 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                Roll x1 ({BEY_SPIN_COST_SINGLE} coins)
              </button>
              <button
                type="button"
                onClick={() => handleRoll(5)}
                className="flex-1 rounded-xl bg-lime-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-lime-300 cursor-pointer"
              >
                Roll x5 ({BEY_SPIN_COST_FIVE} coins)
              </button>
            </div>

            {rollToast && <div className="text-center text-xs font-bold text-lime-300">{rollToast}</div>}

            {rolledBeys && (
              <div className="flex flex-wrap justify-center gap-2 rounded-xl border border-amber-500/40 bg-slate-950 p-2.5">
                {rolledBeys.map((item, i) => (
                  <div
                    key={`${item.spec.id}-${i}`}
                    className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black"
                    style={{
                      borderColor: item.shiny ? '#facc15' : BEY_RARITY_META[item.spec.rarity].color,
                      color: item.shiny ? '#facc15' : BEY_RARITY_META[item.spec.rarity].color,
                      backgroundColor: BEY_RARITY_META[item.spec.rarity].bg,
                    }}
                  >
                    {item.shiny && <Sparkles className="h-3 w-3" />}
                    <span>{item.spec.name}</span>
                    {item.shiny && <span className="text-[9px]">SHINY</span>}
                  </div>
                ))}
              </div>
            )}

            <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {BEY_CATALOG.map((b) => {
                const owned = collection.unlockedIds.includes(b.id);
                const shinyOwned = (collection.shinyIds ?? []).includes(b.id);
                const active = collection.equippedId === b.id;
                const rar = BEY_RARITY_META[b.rarity];
                const t = BEY_TYPE_ABILITY[b.beyType];
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!owned}
                    onClick={() => handleEquip(b.id)}
                    className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-lime-400 bg-lime-950/35'
                        : owned
                          ? 'border-slate-700 bg-slate-900/90 hover:border-slate-500 cursor-pointer'
                          : 'border-slate-800 bg-slate-950/60 opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-black text-white">
                        {b.name}
                        {shinyOwned && (
                          <span className="rounded bg-amber-400 px-1 py-0.5 text-[8px] font-black uppercase text-slate-950">
                            SHINY
                          </span>
                        )}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase"
                        style={{ backgroundColor: rar.bg, color: rar.color }}
                      >
                        {rar.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-bold">
                      <span style={{ color: t.color }}>{b.beyType}</span>
                      <span className="text-slate-400">· {b.specialName}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      ATK {b.attack} · DEF {b.defense} · STM {b.stamina} · SPD {b.speed}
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

      {/* Live Invite Anyone Modal */}
      {showInviteModal && (
        <MiniGameInviteModal
          gameId="bey_reyvles"
          gameTitle="Bey Reyvles 3D"
          status={roomStatus}
          onJoinRoom={joinRoom}
          onLeaveRoom={leaveRoom}
          onClose={() => setShowInviteModal(false)}
        />
      )}
    </div>
  );
}
