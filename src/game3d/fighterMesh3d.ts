import * as THREE from 'three';
import { CHARACTERS } from '../game/characters';
import { CharacterId } from '../game/types';
import { getAuraProfile, fluidComboCurve, slashSmearIntensity } from '../game/combatChoreography';

export interface FighterRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  auraMesh: THREE.Mesh;
  auraFlameRing: THREE.Mesh;
  auraVertRing: THREE.Mesh;
  auraParticles: THREE.Group;
  slashArc: THREE.Mesh;
  cursedOrbs: THREE.Group | null;
  extraArms: THREE.Group | null;
  gojoBlindfoldFace: THREE.Mesh | null;
  gojoSixEyesFace: THREE.Mesh | null;
  blockShield: THREE.Mesh;
  iceTomb: THREE.Mesh;
  mahoragaWheel: THREE.Group | null;
  rikaSpirit: THREE.Group | null;
  rikaLeftArm: THREE.Group | null;
  rikaRightArm: THREE.Group | null;
  todoVibraslap: THREE.Group | null;
  tojiWeapons: { katana: THREE.Group; spear: THREE.Group; playful: THREE.Group } | null;
  higurumaGavel: THREE.Group | null;
  higurumaExecSword: THREE.Group | null;
  garudaOrb: THREE.Group | null;
  yorozuWings: THREE.Group | null;
  nameSprite: THREE.Sprite;
  nameCanvas: HTMLCanvasElement;
  nameTex: THREE.CanvasTexture;
  lastHudKey: string;
  characterId: CharacterId;
  dispose: () => void;
}

function makeMat(
  color: string | number,
  roughness = 0.44,
  metalness = 0.16,
  emissive?: string | number,
  emissiveIntensity = 0
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.min(0.75, roughness * 0.88),
    metalness: Math.min(0.95, metalness),
    ...(emissive !== undefined
      ? { emissive, emissiveIntensity }
      : { emissive: color, emissiveIntensity: 0.08 }),
  });
}

function createRobloxFaceDecal(
  characterId: CharacterId,
  primaryHex: string,
  forceSixEyes = false
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Subtle top-bangs cel shadow + soft lower chin shading for 3D depth
  const bangShade = ctx.createLinearGradient(0, 22, 0, 92);
  bangShade.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
  bangShade.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = bangShade;
  ctx.fillRect(20, 22, 216, 70);

  // Subtle nose bridge cel dot/shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.moveTo(127, 128);
  ctx.lineTo(132, 144);
  ctx.lineTo(124, 144);
  ctx.closePath();
  ctx.fill();

  if (characterId === 'gojo' && !forceSixEyes) {
    // Iconic Gojo textured wraparound black blindfold with cloth highlight folds
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 68, 256, 68);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 68, 256, 6);
    ctx.fillRect(0, 130, 256, 6);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.beginPath();
    ctx.moveTo(30, 84);
    ctx.lineTo(226, 78);
    ctx.lineTo(226, 90);
    ctx.lineTo(30, 96);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 108);
    ctx.quadraticCurveTo(128, 114, 236, 106);
    ctx.stroke();
  } else if (characterId === 'jogo') {
    // Fierce cyclops magma eye with ember rim & vertical slit pupil
    const g = ctx.createRadialGradient(128, 110, 6, 128, 110, 54);
    g.addColorStop(0, 'rgba(249, 115, 22, 0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 110, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(128, 110, 48, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(128, 110, 38, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(128, 110, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(128, 110, 5.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(118, 102, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const eyeColor =
      forceSixEyes
        ? '#38bdf8'
        : characterId === 'sukuna'
        ? '#ef4444'
        : characterId === 'kashimo'
        ? '#22d3ee'
        : characterId === 'mahito'
        ? '#a855f7'
        : characterId === 'yuki'
        ? '#f59e0b'
        : characterId === 'yorozu'
        ? '#c084fc'
        : characterId === 'geto' || characterId === 'kenjaku'
        ? '#6366f1'
        : characterId === 'kusakabe'
        ? '#64748b'
        : characterId === 'uraume'
        ? '#ef4444'
        : characterId === 'yuta' || characterId === 'megumi'
        ? '#38bdf8'
        : characterId === 'yuji'
        ? '#b45309'
        : characterId === 'zoro'
        ? '#22c55e'
        : characterId === 'vegeta'
        ? '#a855f7'
        : characterId === 'sasuke'
        ? '#ef4444'
        : primaryHex;

    for (const side of [-1, 1]) {
      const ex = 128 + side * 44;
      const ey = 112;

      // Soft eye-socket glow for Six Eyes / Sukuna / Kashimo
      if (forceSixEyes || characterId === 'sukuna' || characterId === 'kashimo') {
        const sg = ctx.createRadialGradient(ex, ey, 4, ex, ey, 28);
        sg.addColorStop(0, forceSixEyes ? 'rgba(56,189,248,0.55)' : characterId === 'sukuna' ? 'rgba(239,68,68,0.42)' : 'rgba(34,211,238,0.42)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(ex, ey, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp anime almond sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ex - 25, ey - 1);
      ctx.quadraticCurveTo(ex, ey - 18, ex + 25, ey - 1);
      ctx.quadraticCurveTo(ex, ey + 14, ex - 25, ey - 1);
      ctx.closePath();
      ctx.fill();

      // Upper eyelid inner shadow across top of sclera
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.moveTo(ex - 24, ey - 1);
      ctx.quadraticCurveTo(ex, ey - 17, ex + 24, ey - 1);
      ctx.quadraticCurveTo(ex, ey - 7, ex - 24, ey - 1);
      ctx.closePath();
      ctx.fill();

      // Gradient multi-ring anime iris
      const irisGrad = ctx.createLinearGradient(ex, ey - 12, ex, ey + 12);
      irisGrad.addColorStop(0, '#090d16');
      irisGrad.addColorStop(0.35, eyeColor);
      irisGrad.addColorStop(1, forceSixEyes ? '#e0f2fe' : '#ffffff');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(ex - side * 2, ey + 0.5, 11.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Sharp pupil + upper-left & lower-right dual catchlights
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(ex - side * 2, ey + 0.5, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - side * 5, ey - 4, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + side * 3, ey + 4.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Bold tapered upper anime eyelash wing
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.moveTo(ex - side * 24, ey - 2);
      ctx.quadraticCurveTo(ex, ey - 22, ex + side * 28, ey - 5);
      ctx.lineTo(ex + side * 25, ey + 1);
      ctx.quadraticCurveTo(ex, ey - 14, ex - side * 22, ey + 1);
      ctx.closePath();
      ctx.fill();

      // Thin lower lash line
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ex - 16, ey + 9);
      ctx.quadraticCurveTo(ex, ey + 13, ex + 16, ey + 8.5);
      ctx.stroke();

      // Fierce angled eyebrow
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 25, ey - 21 - side * 4);
      ctx.quadraticCurveTo(ex, ey - 24, ex + 24, ey - 20 + side * 4);
      ctx.stroke();
    }

    // Subtle anime cheek blush/shadow hatching for Yuki, Yorozu, Nobara, Uraume
    if (characterId === 'yuki' || characterId === 'yorozu' || characterId === 'nobara' || characterId === 'uraume') {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.2)';
      ctx.beginPath();
      ctx.ellipse(76, 134, 15, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(180, 134, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Character-specific Roblox/JJS face marks & accessories
  if (characterId === 'sukuna') {
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(68, 56);
    ctx.lineTo(188, 56);
    ctx.moveTo(128, 36);
    ctx.lineTo(128, 66);
    ctx.moveTo(50, 146);
    ctx.lineTo(94, 156);
    ctx.moveTo(206, 146);
    ctx.lineTo(162, 156);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(72, 132, 24, 9);
    ctx.fillRect(160, 132, 24, 9);
  } else if (characterId === 'yuji') {
    // Under-eye slits where Sukuna manifests
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(74, 132);
    ctx.lineTo(94, 135);
    ctx.moveTo(182, 132);
    ctx.lineTo(162, 135);
    ctx.stroke();
  } else if (characterId === 'mahito') {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(156, 62);
    ctx.lineTo(198, 178);
    ctx.moveTo(58, 146);
    ctx.lineTo(108, 190);
    ctx.stroke();
    // Stitches
    for (let t = 0; t < 4; t++) {
      ctx.beginPath();
      ctx.moveTo(158 + t * 10 - 5, 84 + t * 24 + 2);
      ctx.lineTo(158 + t * 10 + 7, 84 + t * 24 - 2);
      ctx.stroke();
    }
  } else if (characterId === 'inumaki') {
    ctx.strokeStyle = '#312e81';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(82, 166, 10, 0, Math.PI);
    ctx.arc(174, 166, 10, 0, Math.PI);
    ctx.stroke();
  } else if (characterId === 'choso') {
    ctx.fillStyle = '#4c1d95';
    ctx.fillRect(50, 120, 156, 11);
  } else if (characterId === 'kenjaku') {
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(24, 54);
    ctx.lineTo(232, 54);
    ctx.stroke();
    for (let sx = 42; sx <= 214; sx += 22) {
      ctx.beginPath();
      ctx.moveTo(sx, 42);
      ctx.lineTo(sx, 66);
      ctx.stroke();
    }
  } else if (characterId === 'kashimo') {
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(60, 134);
    ctx.lineTo(96, 144);
    ctx.moveTo(196, 134);
    ctx.lineTo(160, 144);
    ctx.stroke();
  } else if (characterId === 'todo') {
    ctx.strokeStyle = '#9f3a38';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(58, 70);
    ctx.lineTo(106, 168);
    ctx.stroke();
  } else if (characterId === 'toji') {
    // Classic sharp Toji lip corner scar
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(154, 164);
    ctx.lineTo(168, 180);
    ctx.stroke();
  } else if (characterId === 'nanami' || characterId === 'maki') {
    // Crisp tinted glasses with bright diagonal glass reflection streaks!
    for (const [gx, gw] of [[56, 56], [144, 56]]) {
      ctx.fillStyle = characterId === 'nanami' ? 'rgba(16, 185, 129, 0.78)' : 'rgba(16, 185, 129, 0.68)';
      ctx.fillRect(gx, 94, gw, 30);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.moveTo(gx + 8, 94);
      ctx.lineTo(gx + 22, 94);
      ctx.lineTo(gx + 10, 124);
      ctx.lineTo(gx + 2, 124);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = characterId === 'nanami' ? '#e2e8f0' : '#0f172a';
      ctx.lineWidth = 4.5;
      ctx.strokeRect(gx, 94, gw, 30);
    }
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(112, 106);
    ctx.lineTo(144, 106);
    ctx.stroke();
  } else if (characterId === 'kusakabe') {
    // Subtle chin stubble
    ctx.fillStyle = 'rgba(51, 65, 85, 0.45)';
    for (let sx = 96; sx <= 160; sx += 8) {
      ctx.fillRect(sx, 188 + (sx % 16 === 0 ? 3 : 0), 2, 3);
    }
  }

  // Confident anime expression mouth
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (characterId === 'sukuna' || characterId === 'mahito' || characterId === 'gojo' || characterId === 'yuki' || characterId === 'yorozu') {
    ctx.moveTo(100, 174);
    ctx.quadraticCurveTo(130, 189, 158, 168);
  } else if (characterId === 'geto') {
    ctx.moveTo(102, 176);
    ctx.quadraticCurveTo(128, 182, 154, 172);
  } else {
    ctx.moveTo(104, 174);
    ctx.quadraticCurveTo(128, 180, 152, 173);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFighterRig3D(characterId: CharacterId, playerName: string, isLocal: boolean): FighterRig3D {
  const cfg = CHARACTERS[characterId];
  const disposables: Array<{ dispose: () => void }> = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const tex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft Ground Contact Shadow
  const shadowGeo = geo(new THREE.CircleGeometry(0.84, 22));
  const shadowMat = mat(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  root.add(shadowMesh);

  // Shared anime inverted-hull ink outline material (bold JJS cel-silhouette readability!)
  const inkOutlineMat = mat(
    new THREE.MeshBasicMaterial({
      color: 0x07090f,
      side: THREE.BackSide,
    })
  );
  const addInk = (mesh: THREE.Mesh, thickness = 1.075, parent?: THREE.Object3D) => {
    const out = new THREE.Mesh(mesh.geometry, inkOutlineMat);
    out.position.copy(mesh.position);
    out.rotation.copy(mesh.rotation);
    out.scale.set(
      mesh.scale.x * thickness,
      mesh.scale.y * (1 + (thickness - 1) * 0.72),
      mesh.scale.z * thickness
    );
    (parent ?? mesh.parent)?.add(out);
    return out;
  };

  // Crisp Roblox / JJS Palette Materials
  const skinMat = mat(makeMat(characterId === 'jogo' ? '#52525b' : cfg.skinColor, 0.72, 0.02));
  const outfitMat = mat(makeMat(cfg.outfitColor, 0.62, 0.1));
  const pantsColor =
    characterId === 'sukuna'
      ? '#0f172a'
      : characterId === 'toji'
      ? '#cbd5e1'
      : characterId === 'todo'
      ? '#f8fafc'
      : cfg.outfitColor;
  const pantsMat = mat(makeMat(pantsColor, 0.68, 0.08));
  const accentMat = mat(makeMat(cfg.accentOutfitColor, 0.45, 0.22));
  const hairMat = mat(makeMat(cfg.hairColor, 0.48, 0.16));
  const primaryGlowMat = mat(makeMat(cfg.primaryColor, 0.22, 0.42, cfg.primaryColor, 1.15));
  const steelMat = mat(makeMat('#e2e8f0', 0.2, 0.9));
  const darkShoeMat = mat(makeMat('#090d16', 0.48, 0.25));
  const soleMat = mat(makeMat('#f8fafc', 0.65, 0.08));
  const goldMatShared = mat(makeMat('#fbbf24', 0.24, 0.88, '#f59e0b', 0.25));

  // --- Stylized JJS / Roblox R6 Legs with Ankle Cuffs & Dual-Tone Sneaker Boots ---
  const thighGeo = geo(new THREE.BoxGeometry(0.41, 0.48, 0.42));
  const shinGeo = geo(new THREE.BoxGeometry(0.39, 0.36, 0.41));
  const cuffGeo = geo(new THREE.BoxGeometry(0.42, 0.07, 0.44));
  const shoeGeo = geo(new THREE.BoxGeometry(0.41, 0.1, 0.49));
  const toeGeo = geo(new THREE.BoxGeometry(0.39, 0.075, 0.14));
  const soleGeo = geo(new THREE.BoxGeometry(0.42, 0.036, 0.5));

  const buildLeg = (xOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 0.96, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    hip.add(thigh);
    addInk(thigh, 1.07, hip);
    const knee = new THREE.Group();
    knee.position.set(0, -0.48, 0);
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.18;
    shin.castShadow = true;
    const ankleCuff = new THREE.Mesh(cuffGeo, accentMat);
    ankleCuff.position.set(0, -0.35, 0);
    const shoe = new THREE.Mesh(shoeGeo, darkShoeMat);
    shoe.position.set(0, -0.415, 0.035);
    const toeCap = new THREE.Mesh(toeGeo, characterId === 'yuji' ? mat(makeMat('#dc2626', 0.45)) : soleMat);
    toeCap.position.set(0, -0.43, 0.24);
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.465, 0.035);
    knee.add(shin, ankleCuff, shoe, toeCap, sole);
    addInk(shin, 1.07, knee);
    hip.add(knee);
    return { hip, knee };
  };

  const lLegBuilt = buildLeg(-0.225);
  const rLegBuilt = buildLeg(0.225);
  const leftLeg = lLegBuilt.hip;
  const rightLeg = rLegBuilt.hip;
  const leftShin = lLegBuilt.knee;
  const rightShin = rLegBuilt.knee;
  bodyGroup.add(leftLeg, rightLeg);

  // --- Contoured JJS / Roblox R6 Torso with Anime Outline, Belt, Zipper & High Collar ---
  const torso = new THREE.Group();
  torso.position.set(0, 1.44, 0);

  const chestMat = characterId === 'todo' || characterId === 'sukuna' ? skinMat : outfitMat;
  const chestMesh = new THREE.Mesh(geo(new THREE.BoxGeometry(0.95, 0.96, 0.47)), chestMat);
  chestMesh.castShadow = true;
  torso.add(chestMesh);
  addInk(chestMesh, 1.06, torso);

  // Crisp subtle shoulder seam trim
  const shoulderCapGeo = geo(new THREE.BoxGeometry(1.0, 0.14, 0.5));
  const shoulderCap = new THREE.Mesh(shoulderCapGeo, characterId === 'sukuna' || characterId === 'todo' ? skinMat : accentMat);
  shoulderCap.position.set(0, 0.42, 0);
  if (characterId !== 'sukuna' && characterId !== 'todo' && characterId !== 'yuki') {
    torso.add(shoulderCap);
  }

  // Jujutsu Uniform High Collar + Front Zipper/Buttons + Clean Belt
  const belt = new THREE.Mesh(geo(new THREE.BoxGeometry(0.98, 0.11, 0.51)), darkShoeMat);
  belt.position.y = -0.42;
  const buckle = new THREE.Mesh(geo(new THREE.BoxGeometry(0.18, 0.13, 0.06)), goldMatShared);
  buckle.position.set(0, -0.42, 0.255);
  const collar = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.24, 0.29, 0.18, 16)), accentMat);
  collar.position.y = 0.53;
  const zipLine = new THREE.Mesh(geo(new THREE.BoxGeometry(0.04, 0.86, 0.025)), steelMat);
  zipLine.position.set(0.03, 0.02, 0.24);
  const emblem = new THREE.Group();
  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(geo(new THREE.SphereGeometry(0.034, 8, 6)), goldMatShared);
    btn.position.set(0.08, 0.28 - b * 0.18, 0.25);
    emblem.add(btn);
  }
  torso.add(belt, buckle, collar, emblem);
  if (characterId !== 'sukuna' && characterId !== 'todo' && characterId !== 'geto') {
    torso.add(zipLine);
  }

  // Character-Specific Layered JJS Outfits around R6 Torso
  if (characterId === 'yuji') {
    const hoodie = new THREE.Mesh(geo(new THREE.TorusGeometry(0.26, 0.082, 8, 18)), mat(makeMat('#dc2626', 0.65)));
    hoodie.rotation.x = Math.PI / 2;
    hoodie.position.set(0, 0.51, -0.04);
    const hoodBack = new THREE.Mesh(geo(new THREE.BoxGeometry(0.46, 0.22, 0.18)), mat(makeMat('#dc2626', 0.65)));
    hoodBack.position.set(0, 0.38, -0.27);
    torso.add(hoodie, hoodBack);
  } else if (characterId === 'yuki') {
    // Sleeveless navy battle top + gold frogs + crimson waist sash + hip pouch
    const chestTrim = new THREE.Mesh(geo(new THREE.BoxGeometry(0.06, 0.78, 0.49)), mat(makeMat('#e11d48', 0.45)));
    chestTrim.position.set(-0.08, 0.04, 0.01);
    const waistWrap = new THREE.Mesh(geo(new THREE.BoxGeometry(1.0, 0.24, 0.52)), mat(makeMat('#881337', 0.6)));
    waistWrap.position.y = -0.32;
    const pouch = new THREE.Mesh(geo(new THREE.BoxGeometry(0.22, 0.26, 0.22)), mat(makeMat('#475569', 0.7)));
    pouch.position.set(0.54, -0.42, 0.06);
    const frog1 = new THREE.Mesh(geo(new THREE.BoxGeometry(0.18, 0.04, 0.04)), goldMatShared);
    frog1.position.set(0.04, 0.26, 0.25);
    const frog2 = frog1.clone();
    frog2.position.y = 0.14;
    torso.add(chestTrim, waistWrap, pouch, frog1, frog2);
  } else if (characterId === 'yorozu') {
    // Sleek armored chest harness + metallic pauldrons
    const harness = new THREE.Mesh(geo(new THREE.BoxGeometry(0.98, 0.14, 0.52)), mat(makeMat('#1e1b4b', 0.38, 0.48)));
    harness.position.y = 0.24;
    const corset = new THREE.Mesh(geo(new THREE.BoxGeometry(0.98, 0.28, 0.52)), mat(makeMat('#0f172a', 0.32, 0.62)));
    corset.position.y = -0.22;
    const paulGeo = geo(new THREE.BoxGeometry(0.32, 0.14, 0.52));
    for (const sx of [-0.52, 0.52]) {
      const p = new THREE.Mesh(paulGeo, mat(makeMat('#cbd5e1', 0.2, 0.85, '#c084fc', 0.35)));
      p.position.set(sx, 0.42, 0);
      p.rotation.z = sx < 0 ? 0.28 : -0.28;
      torso.add(p);
    }
    torso.add(harness, corset);
  } else if (
    characterId === 'hakari' ||
    characterId === 'ryu' ||
    characterId === 'uraume' ||
    characterId === 'kenjaku' ||
    characterId === 'yuta' ||
    characterId === 'geto' ||
    characterId === 'kusakabe'
  ) {
    const coatBack = new THREE.Mesh(geo(new THREE.BoxGeometry(0.98, 0.86, 0.13)), accentMat);
    coatBack.position.set(0, -0.22, -0.23);
    addInk(coatBack, 1.05, torso);
    const coatL = new THREE.Mesh(geo(new THREE.BoxGeometry(0.15, 0.86, 0.5)), accentMat);
    coatL.position.set(-0.45, -0.22, 0);
    const coatR = coatL.clone();
    coatR.position.x = 0.45;
    torso.add(coatBack, coatL, coatR);
    if (characterId === 'geto') {
      const kesa = new THREE.Mesh(geo(new THREE.BoxGeometry(0.98, 0.28, 0.52)), mat(makeMat('#f59e0b', 0.34, 0.32)));
      kesa.position.set(0, 0.22, 0);
      kesa.rotation.z = -0.36;
      const kesaHem = new THREE.Mesh(geo(new THREE.BoxGeometry(0.96, 0.38, 0.14)), mat(makeMat('#f59e0b', 0.38, 0.25)));
      kesaHem.position.set(0, -0.18, 0.22);
      torso.add(kesa, kesaHem);
    } else if (characterId === 'kusakabe') {
      // Trench coat popped collar + diagonal sword sheath across hip/back!
      const coatCollar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.98, 0.2, 0.52)), mat(makeMat('#a8a29e', 0.72)));
      coatCollar.position.set(0, 0.48, -0.02);
      const sheath = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.05, 0.05, 1.85, 8)), darkShoeMat);
      sheath.position.set(-0.34, -0.24, -0.26);
      sheath.rotation.set(0.32, 0, -0.55);
      torso.add(coatCollar, sheath);
    } else if (characterId === 'yuta') {
      const sheath = new THREE.Mesh(geo(new THREE.BoxGeometry(0.08, 0.12, 1.8)), darkShoeMat);
      sheath.position.set(-0.18, 0.14, -0.31);
      sheath.rotation.set(0.45, 0.2, -0.68);
      const ribbon = new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, 0.14, 0.26)), mat(makeMat('#ec4899', 0.4, 0.2, '#ec4899', 0.55)));
      ribbon.position.set(-0.32, 0.4, -0.32);
      torso.add(sheath, ribbon);
    }
  } else if (characterId === 'toji') {
    // Purple Inventory Curse Worm coiled around shoulders with head & tiny glowing eyes
    const wormMat = mat(makeMat('#9333ea', 0.5, 0.15));
    const worm = new THREE.Mesh(geo(new THREE.TorusGeometry(0.43, 0.09, 10, 22)), wormMat);
    worm.scale.set(1.12, 0.68, 1.04);
    worm.rotation.set(Math.PI / 2.2, 0.36, 0);
    worm.position.set(0, 0.26, 0);
    const wormHead = new THREE.Mesh(geo(new THREE.SphereGeometry(0.14, 10, 8)), wormMat);
    wormHead.position.set(-0.46, 0.44, 0.16);
    const wEye = new THREE.Mesh(geo(new THREE.SphereGeometry(0.032, 6, 6)), mat(makeMat('#fef08a', 0.2, 0, '#facc15', 1.8)));
    wEye.position.set(-0.5, 0.48, 0.26);
    torso.add(worm, wormHead, wEye);
  } else if (characterId === 'sukuna') {
    const sash = new THREE.Mesh(geo(new THREE.BoxGeometry(0.99, 0.2, 0.52)), mat(makeMat('#991b1b', 0.52)));
    sash.position.y = -0.38;
    const markMat = mat(makeMat('#090d16', 0.58));
    const band1 = new THREE.Mesh(geo(new THREE.BoxGeometry(0.97, 0.065, 0.49)), markMat);
    band1.position.y = 0.24;
    const band2 = new THREE.Mesh(geo(new THREE.BoxGeometry(0.97, 0.055, 0.49)), markMat);
    band2.position.y = 0.04;
    const abs = new THREE.Mesh(geo(new THREE.BoxGeometry(0.32, 0.045, 0.49)), markMat);
    abs.position.y = -0.16;
    collar.visible = false;
    emblem.visible = false;
    torso.add(sash, band1, band2, abs);
  } else if (characterId === 'dagon') {
    const cape = new THREE.Mesh(geo(new THREE.BoxGeometry(1.02, 1.12, 0.13)), mat(makeMat('#dc2626', 0.55)));
    cape.position.set(0, -0.12, -0.27);
    torso.add(cape);
  } else if (characterId === 'takaba') {
    const halfSuit = new THREE.Mesh(geo(new THREE.BoxGeometry(0.49, 0.98, 0.49)), mat(makeMat('#f8fafc', 0.6)));
    halfSuit.position.set(0.24, 0, 0);
    torso.add(halfSuit);
  } else if (characterId === 'mechamaru') {
    const reactor = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 14)), primaryGlowMat);
    reactor.rotation.x = Math.PI / 2;
    reactor.position.set(0, 0.16, 0.245);
    const pauldronGeo = geo(new THREE.BoxGeometry(0.48, 0.24, 0.52));
    const pL = new THREE.Mesh(pauldronGeo, steelMat);
    pL.position.set(-0.68, 0.42, 0);
    const pR = pL.clone();
    pR.position.x = 0.68;
    torso.add(reactor, pL, pR);
  } else if (characterId === 'hanami') {
    const branch = new THREE.Mesh(geo(new THREE.ConeGeometry(0.15, 0.56, 6)), mat(makeMat('#f8fafc', 0.72)));
    branch.position.set(-0.5, 0.5, 0);
    branch.rotation.z = 0.42;
    torso.add(branch);
  } else if (characterId === 'inumaki') {
    const highCollar = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16)), outfitMat);
    highCollar.position.y = 0.59;
    torso.add(highCollar);
  } else if (characterId === 'todo') {
    const obi = new THREE.Mesh(geo(new THREE.BoxGeometry(0.99, 0.18, 0.52)), mat(makeMat('#f8fafc', 0.62)));
    obi.position.y = -0.39;
    const chestScar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.48, 0.045, 0.03)), mat(makeMat('#9f3a38', 0.7)));
    chestScar.position.set(0.02, 0.16, 0.24);
    chestScar.rotation.z = 0.44;
    collar.visible = false;
    emblem.visible = false;
    torso.add(obi, chestScar);
  }
  bodyGroup.add(torso);

  // --- Stylized JJS / Roblox R6 Articulated Arms with Wrist Cuffs & Outlines ---
  const upperArmGeo = geo(new THREE.BoxGeometry(0.4, 0.48, 0.41));
  const forearmGeo = geo(new THREE.BoxGeometry(0.39, 0.34, 0.4));
  const wristCuffGeo = geo(new THREE.BoxGeometry(0.41, 0.065, 0.42));
  const fistGeo = geo(new THREE.BoxGeometry(0.37, 0.16, 0.38));

  const buildArm = (xOff: number) => {
    const bareArms = characterId === 'sukuna' || characterId === 'toji' || characterId === 'todo' || characterId === 'yuki';
    const shoulder = new THREE.Group();
    shoulder.position.set(xOff, 1.76, 0);
    const upper = new THREE.Mesh(upperArmGeo, bareArms ? skinMat : outfitMat);
    upper.position.y = -0.1;
    upper.castShadow = true;
    shoulder.add(upper);
    addInk(upper, 1.075, shoulder);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.34, 0);
    const forearm = new THREE.Mesh(forearmGeo, bareArms ? skinMat : outfitMat);
    forearm.position.y = -0.17;
    forearm.castShadow = true;
    const wrist = new THREE.Mesh(wristCuffGeo, characterId === 'yuki' ? mat(makeMat('#881337', 0.55)) : characterId === 'saitama' ? mat(makeMat('#dc2626', 0.4)) : accentMat);
    wrist.position.y = -0.34;
    const fist = new THREE.Mesh(fistGeo, characterId === 'yuki' ? mat(makeMat('#4c1d95', 0.55)) : characterId === 'saitama' ? mat(makeMat('#dc2626', 0.42)) : skinMat);
    fist.position.y = -0.44;
    elbow.add(forearm, wrist, fist);
    addInk(forearm, 1.075, elbow);
    shoulder.add(elbow);
    return { shoulder, elbow };
  };

  const lArmBuilt = buildArm(-0.68);
  const rArmBuilt = buildArm(0.68);
  const leftArm = lArmBuilt.shoulder;
  const rightArm = rArmBuilt.shoulder;
  const leftForearm = lArmBuilt.elbow;
  const rightForearm = rArmBuilt.elbow;

  // Signature Weapons gripped squarely inside the R6 Right Hand (-0.44)!
  let tojiWeapons: { katana: THREE.Group; spear: THREE.Group; playful: THREE.Group } | null = null;
  let higurumaGavel: THREE.Group | null = null;
  let higurumaExecSword: THREE.Group | null = null;

  const buildPlayfulCloud = () => {
    const g = new THREE.Group();
    const rodMat = mat(makeMat('#b91c1c', 0.36, 0.22, '#7f1d1d', 0.2));
    const goldCapMat = mat(makeMat('#fbbf24', 0.25, 0.85));
    const midRod = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.055, 0.055, 0.72, 10)), rodMat);
    midRod.rotation.x = Math.PI / 2;
    midRod.position.set(0, -0.44, 0.38);
    const frontRod = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.058, 0.058, 0.68, 10)), rodMat);
    frontRod.rotation.set(Math.PI / 2 - 0.36, 0, 0);
    frontRod.position.set(0, -0.32, 1.02);
    const tipCap = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.068, 0.068, 0.1, 10)), goldCapMat);
    tipCap.rotation.set(Math.PI / 2 - 0.36, 0, 0);
    tipCap.position.set(0, -0.2, 1.34);
    const backRod = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.052, 0.052, 0.56, 10)), rodMat);
    backRod.rotation.set(Math.PI / 2 + 0.38, 0, 0);
    backRod.position.set(0, -0.56, -0.22);
    const chainRing = new THREE.Mesh(geo(new THREE.TorusGeometry(0.065, 0.018, 6, 12)), steelMat);
    chainRing.position.set(0, -0.44, 0.73);
    g.add(midRod, frontRod, tipCap, backRod, chainRing);
    return g;
  };

  if (characterId === 'toji') {
    // 1. Split Soul Katana
    const katana = new THREE.Group();
    const sskBlade = new THREE.Mesh(geo(new THREE.BoxGeometry(0.065, 0.11, 1.68)), steelMat);
    sskBlade.position.set(0, -0.44, 0.92);
    const sskEdge = new THREE.Mesh(
      geo(new THREE.BoxGeometry(0.032, 0.04, 1.62)),
      mat(makeMat('#a855f7', 0.2, 0.5, '#c084fc', 1.3))
    );
    sskEdge.position.set(0, -0.38, 0.92);
    const sskGuard = new THREE.Mesh(geo(new THREE.BoxGeometry(0.24, 0.24, 0.06)), mat(makeMat('#312e81', 0.4, 0.4)));
    sskGuard.position.set(0, -0.44, 0.16);
    katana.add(sskBlade, sskEdge, sskGuard);

    // 2. Inverted Spear of Heaven
    const spear = new THREE.Group();
    const spearHilt = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.045, 0.045, 0.65, 8)), darkShoeMat);
    spearHilt.rotation.x = Math.PI / 2;
    spearHilt.position.set(0, -0.44, 0.2);
    const spearMain = new THREE.Mesh(geo(new THREE.ConeGeometry(0.11, 1.25, 4)), steelMat);
    spearMain.rotation.x = Math.PI / 2;
    spearMain.position.set(0, -0.44, 1.04);
    const spearProng = new THREE.Mesh(
      geo(new THREE.ConeGeometry(0.085, 0.72, 4)),
      mat(makeMat('#e2e8f0', 0.2, 0.85, '#38bdf8', 0.8))
    );
    spearProng.rotation.set(Math.PI / 2 - 0.52, 0, 0);
    spearProng.position.set(0, -0.26, 0.78);
    const spearRing = new THREE.Mesh(geo(new THREE.TorusGeometry(0.09, 0.022, 6, 14)), primaryGlowMat);
    spearRing.position.set(0, -0.44, -0.14);
    spear.add(spearHilt, spearMain, spearProng, spearRing);
    spear.visible = false;

    // 3. Playful Cloud
    const playful = buildPlayfulCloud();
    playful.visible = false;

    rightForearm.add(katana, spear, playful);
    tojiWeapons = { katana, spear, playful };
  } else if (characterId === 'geto') {
    rightForearm.add(buildPlayfulCloud());
  } else if (
    characterId === 'yuta' ||
    characterId === 'maki' ||
    characterId === 'nanami' ||
    characterId === 'kuro' ||
    characterId === 'haruta' ||
    characterId === 'kusakabe'
  ) {
    const bladeLen = characterId === 'nanami' ? 1.08 : characterId === 'kusakabe' ? 1.68 : 1.58;
    const blade = new THREE.Mesh(geo(new THREE.BoxGeometry(0.06, 0.1, bladeLen)), steelMat);
    blade.position.set(0, -0.44, bladeLen * 0.5 + 0.08);
    const edgeGlow = new THREE.Mesh(geo(new THREE.BoxGeometry(0.03, 0.036, bladeLen * 0.96)), primaryGlowMat);
    edgeGlow.position.set(0, -0.39, bladeLen * 0.5 + 0.08);
    const guard = new THREE.Mesh(geo(new THREE.BoxGeometry(0.24, 0.24, 0.06)), primaryGlowMat);
    guard.position.set(0, -0.44, 0.16);
    rightForearm.add(blade, edgeGlow, guard);
  } else if (characterId === 'yorozu') {
    const lance = new THREE.Mesh(
      geo(new THREE.ConeGeometry(0.095, 1.95, 8)),
      mat(makeMat('#cbd5e1', 0.18, 0.9, '#c084fc', 0.65))
    );
    lance.rotation.x = Math.PI / 2;
    lance.position.set(0, -0.44, 0.95);
    rightForearm.add(lance);
  } else if (characterId === 'kashimo' || characterId === 'charles') {
    const staff = new THREE.Mesh(
      geo(new THREE.CylinderGeometry(0.045, 0.045, 2.25, 8)),
      characterId === 'kashimo' ? primaryGlowMat : steelMat
    );
    staff.rotation.x = Math.PI / 2;
    staff.position.set(0, -0.44, 0.42);
    rightForearm.add(staff);
  } else if (characterId === 'nobara') {
    const handle = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 8)), accentMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, -0.44, 0.28);
    const hammerHead = new THREE.Mesh(geo(new THREE.BoxGeometry(0.28, 0.2, 0.2)), steelMat);
    hammerHead.position.set(0, -0.44, 0.58);
    rightForearm.add(handle, hammerHead);
  } else if (characterId === 'higuruma') {
    higurumaGavel = new THREE.Group();
    const gavelShaft = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.042, 0.042, 0.78, 8)), accentMat);
    gavelShaft.rotation.x = Math.PI / 2;
    gavelShaft.position.set(0, -0.44, 0.34);
    const gavelHead = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 12)), primaryGlowMat);
    gavelHead.rotation.z = Math.PI / 2;
    gavelHead.position.set(0, -0.44, 0.66);
    higurumaGavel.add(gavelShaft, gavelHead);

    // Radiant Golden Executioner's Sword (visible in Awakening / Super Ult!)
    higurumaExecSword = new THREE.Group();
    const execGoldMat = mat(makeMat('#fef08a', 0.15, 0.65, '#f59e0b', 2.2));
    const execCore = new THREE.Mesh(geo(new THREE.BoxGeometry(0.09, 0.14, 1.95)), execGoldMat);
    execCore.position.set(0, -0.44, 1.08);
    const execTip = new THREE.Mesh(geo(new THREE.ConeGeometry(0.11, 0.38, 4)), execGoldMat);
    execTip.rotation.x = Math.PI / 2;
    execTip.position.set(0, -0.44, 2.22);
    const execCross = new THREE.Mesh(geo(new THREE.BoxGeometry(0.48, 0.1, 0.1)), execGoldMat);
    execCross.position.set(0, -0.44, 0.2);
    higurumaExecSword.add(execCore, execTip, execCross);
    higurumaExecSword.visible = false;

    rightForearm.add(higurumaGavel, higurumaExecSword);
  } else if (characterId === 'meimei') {
    const axeHandle = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.045, 0.045, 1.65, 8)), steelMat);
    axeHandle.rotation.x = Math.PI / 2;
    axeHandle.position.set(0, -0.44, 0.46);
    const axeBlade = new THREE.Mesh(geo(new THREE.BoxGeometry(0.38, 0.48, 0.09)), steelMat);
    axeBlade.position.set(0, -0.44, 1.1);
    rightForearm.add(axeHandle, axeBlade);
  }

  bodyGroup.add(leftArm, rightArm);

  // Aoi Todo Awakened Left-Hand Vibraslap Prosthetic
  let todoVibraslap: THREE.Group | null = null;
  if (characterId === 'todo') {
    todoVibraslap = new THREE.Group();
    todoVibraslap.position.set(0, -0.44, 0.06);
    const woodMat = mat(makeMat('#92400e', 0.55, 0.12));
    const goldMat = mat(makeMat('#f59e0b', 0.24, 0.85, '#fbbf24', 0.45));
    const cuff = new THREE.Mesh(geo(new THREE.BoxGeometry(0.4, 0.18, 0.4)), mat(makeMat('#f8fafc', 0.7)));
    const arcFrame = new THREE.Mesh(geo(new THREE.TorusGeometry(0.2, 0.026, 6, 16, Math.PI * 1.15)), steelMat);
    arcFrame.position.set(0, -0.18, 0.1);
    arcFrame.rotation.y = Math.PI / 2;
    const bellBox = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.09, 0.12, 0.22, 8)), goldMat);
    bellBox.position.set(0, -0.26, 0.22);
    bellBox.rotation.x = Math.PI / 3;
    const strikerBall = new THREE.Mesh(geo(new THREE.SphereGeometry(0.1, 10, 8)), woodMat);
    strikerBall.position.set(0, -0.14, -0.06);
    const energyRing = new THREE.Mesh(geo(new THREE.TorusGeometry(0.24, 0.024, 6, 16)), primaryGlowMat);
    energyRing.position.set(0, -0.2, 0.08);
    todoVibraslap.add(cuff, arcFrame, bellBox, strikerBall, energyRing);
    todoVibraslap.visible = false;
    leftForearm.add(todoVibraslap);
  }

  // Sukuna / Locust Extra Spectral Pair of R6 Arms
  let extraArms: THREE.Group | null = null;
  if (characterId === 'sukuna' || characterId === 'locust') {
    extraArms = new THREE.Group();
    extraArms.position.set(0, 1.32, -0.06);
    for (const side of [-1, 1]) {
      const seg = new THREE.Mesh(
        geo(new THREE.BoxGeometry(0.32, 0.72, 0.32)),
        characterId === 'sukuna' ? skinMat : outfitMat
      );
      seg.position.set(side * 0.74, -0.08, 0.18);
      seg.rotation.set(-0.7, 0, side * 0.42);
      extraArms.add(seg);
    }
    extraArms.visible = characterId === 'locust';
    bodyGroup.add(extraArms);
  }

  // --- Iconic JJS / Roblox R6 Beveled-Cylinder Head + Transparent Anime Face Decal ---
  const head = new THREE.Group();
  head.position.set(0, 2.24, 0);
  const neck = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.15, 0.17, 0.14, 14)), skinMat);
  neck.position.y = -0.3;

  const headCyl = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.33, 0.33, 0.46, 24)), skinMat);
  headCyl.castShadow = true;
  const topBevel = new THREE.Mesh(
    geo(new THREE.SphereGeometry(0.33, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.48)),
    skinMat
  );
  topBevel.scale.set(1, 0.24, 1);
  topBevel.position.y = 0.23;
  const botBevel = new THREE.Mesh(
    geo(new THREE.SphereGeometry(0.33, 24, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48)),
    skinMat
  );
  botBevel.scale.set(1, 0.22, 1);
  botBevel.position.y = -0.23;

  const faceTex = tex(createRobloxFaceDecal(characterId, cfg.primaryColor, false));
  const faceMat = mat(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.55,
      metalness: 0.04,
    })
  );
  const facePatch = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.334, 0.334, 0.46, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72)),
    faceMat
  );
  head.add(neck, headCyl, topBevel, botBevel, facePatch);
  addInk(headCyl, 1.07, head);

  // Gojo Six Eyes Face Swap for Awakening!
  let gojoBlindfoldFace: THREE.Mesh | null = null;
  let gojoSixEyesFace: THREE.Mesh | null = null;
  if (characterId === 'gojo') {
    gojoBlindfoldFace = facePatch;
    const sixTex = tex(createRobloxFaceDecal('gojo', '#38bdf8', true));
    const sixMat = mat(
      new THREE.MeshStandardMaterial({
        map: sixTex,
        transparent: true,
        alphaTest: 0.05,
        emissive: '#38bdf8',
        emissiveIntensity: 0.45,
        roughness: 0.35,
      })
    );
    gojoSixEyesFace = new THREE.Mesh(
      geo(new THREE.CylinderGeometry(0.335, 0.335, 0.46, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72)),
      sixMat
    );
    gojoSixEyesFace.visible = false;
    head.add(gojoSixEyesFace);
  }

  // --- Sculpted Multi-Tier JJS Anime Hair + Sideburns + Outlines ---
  if (characterId === 'ryu') {
    const hairBack = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.36, 0.35, 0.34, 18)), hairMat);
    hairBack.position.set(0, 0.16, -0.04);
    const pomp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.3, 0.3, 0.78)), hairMat);
    pomp.rotation.x = -0.35;
    pomp.position.set(0, 0.43, 0.22);
    head.add(hairBack, pomp);
    addInk(pomp, 1.09, head);
  } else if (characterId === 'jogo') {
    const crater = new THREE.Mesh(geo(new THREE.ConeGeometry(0.36, 0.46, 12)), mat(makeMat('#1c1917', 0.9)));
    crater.position.y = 0.44;
    const lava = new THREE.Mesh(geo(new THREE.SphereGeometry(0.16, 12, 10)), primaryGlowMat);
    lava.position.y = 0.64;
    head.add(crater, lava);
  } else if (characterId === 'todo') {
    const hairCrown = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.36, 0.355, 0.26, 18)), hairMat);
    hairCrown.position.set(0, 0.2, -0.01);
    const hairTop = new THREE.Mesh(geo(new THREE.SphereGeometry(0.35, 16, 10)), hairMat);
    hairTop.scale.set(1, 0.38, 1);
    hairTop.position.set(0, 0.31, -0.01);
    const topKnotBand = new THREE.Mesh(geo(new THREE.TorusGeometry(0.11, 0.028, 6, 14)), soleMat);
    topKnotBand.rotation.x = Math.PI / 2;
    topKnotBand.position.set(0, 0.41, -0.08);
    const topKnot = new THREE.Mesh(geo(new THREE.BoxGeometry(0.22, 0.3, 0.22)), hairMat);
    topKnot.position.set(0, 0.52, -0.1);
    head.add(hairCrown, hairTop, topKnotBand, topKnot);
    addInk(topKnot, 1.09, head);
  } else if (characterId === 'saitama') {
    // Saitama is authentically bald! Add billowing white hero cape behind torso.
    const capeGeo = geo(new THREE.BoxGeometry(0.96, 1.48, 0.08));
    const cape = new THREE.Mesh(capeGeo, mat(makeMat('#f8fafc', 0.55)));
    cape.position.set(0, -0.1, -0.32);
    cape.rotation.x = 0.22;
    torso.add(cape);
    addInk(cape, 1.05, torso);
  } else if (characterId !== 'hanami') {
    const isLongHair =
      characterId === 'kenjaku' ||
      characterId === 'meimei' ||
      characterId === 'yuta' ||
      characterId === 'yuki' ||
      characterId === 'yorozu' ||
      characterId === 'geto';
    const hairCrown = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.365, 0.36, 0.26, 18)), hairMat);
    hairCrown.position.set(0, 0.23, -0.015);
    const hairCap = new THREE.Mesh(geo(new THREE.SphereGeometry(0.368, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)), hairMat);
    hairCap.scale.set(1.02, 0.52, 1.02);
    hairCap.position.set(0, 0.3, -0.015);
    const backHair = new THREE.Mesh(
      geo(new THREE.BoxGeometry(0.7, isLongHair ? 0.78 : 0.46, 0.24)),
      hairMat
    );
    backHair.position.set(0, isLongHair ? -0.04 : 0.04, -0.27);
    head.add(hairCrown, hairCap, backHair);
    addInk(hairCrown, 1.07, head);
    addInk(backHair, 1.07, head);

    // Sideburn cheek-framing strands on every character!
    const sideBurnGeo = geo(new THREE.ConeGeometry(0.085, isLongHair ? 0.46 : 0.3, 4));
    for (const sx of [-1, 1]) {
      const sb = new THREE.Mesh(sideBurnGeo, hairMat);
      sb.position.set(sx * 0.31, isLongHair ? 0.0 : 0.08, 0.17);
      sb.rotation.set(Math.PI - 0.12, 0, sx * 0.1);
      head.add(sb);
    }

    const sweptUp =
      characterId === 'gojo' ||
      characterId === 'sukuna' ||
      characterId === 'hakari' ||
      characterId === 'megumi' ||
      characterId === 'kusakabe' ||
      characterId === 'zoro' ||
      characterId === 'vegeta' ||
      characterId === 'sasuke';
    const tuftGeo = geo(new THREE.ConeGeometry(0.115, sweptUp ? 0.4 : 0.28, 4));
    for (let b = -3; b <= 3; b++) {
      const tuft = new THREE.Mesh(tuftGeo, hairMat);
      if (sweptUp) {
        tuft.position.set(b * 0.092, 0.43 + (Math.abs(b) % 2 === 0 ? 0.08 : 0.02), 0.13 - Math.abs(b) * 0.045);
        tuft.rotation.set(0.28 + Math.abs(b) * 0.04, 0, b * -0.24);
      } else {
        tuft.position.set(b * 0.086, 0.22, 0.32 - Math.abs(b) * 0.032);
        tuft.rotation.set(Math.PI - 0.28, 0, b * 0.14);
      }
      head.add(tuft);
    }

    // Secondary crown flare spikes in back for richer 3D silhouette from behind!
    const backSpikeGeo = geo(new THREE.ConeGeometry(0.12, 0.38, 4));
    for (let s = -2; s <= 2; s++) {
      const sp = new THREE.Mesh(backSpikeGeo, hairMat);
      sp.position.set(s * 0.13, 0.32, -0.22);
      sp.rotation.set(-0.78, 0, s * -0.22);
      head.add(sp);
    }

    if (characterId === 'geto' || characterId === 'kenjaku') {
      const bun = new THREE.Mesh(geo(new THREE.SphereGeometry(0.17, 12, 10)), hairMat);
      bun.position.set(0, 0.38, -0.34);
      const band = new THREE.Mesh(geo(new THREE.TorusGeometry(0.12, 0.026, 6, 14)), goldMatShared);
      band.position.set(0, 0.38, -0.31);
      head.add(bun, band);
    } else if (characterId === 'yuki' || characterId === 'maki') {
      // High flowing anime ponytail!
      const tie = new THREE.Mesh(geo(new THREE.TorusGeometry(0.1, 0.028, 6, 14)), mat(makeMat(characterId === 'yuki' ? '#e11d48' : '#10b981', 0.45)));
      tie.position.set(0, 0.34, -0.31);
      const tail1 = new THREE.Mesh(geo(new THREE.ConeGeometry(0.15, 0.68, 6)), hairMat);
      tail1.position.set(0, 0.1, -0.49);
      tail1.rotation.set(Math.PI - 0.48, 0, 0);
      head.add(tie, tail1);
      addInk(tail1, 1.09, head);
    } else if (characterId === 'uraume') {
      // Signature crimson front hair streak
      const streak = new THREE.Mesh(geo(new THREE.ConeGeometry(0.08, 0.32, 4)), mat(makeMat('#dc2626', 0.45)));
      streak.position.set(0.12, 0.22, 0.34);
      streak.rotation.set(Math.PI - 0.25, 0, 0.1);
      head.add(streak);
    }

    if (characterId === 'kashimo') {
      const hornGeo = geo(new THREE.ConeGeometry(0.09, 0.42, 5));
      for (const sx of [-0.24, 0.24]) {
        const horn = new THREE.Mesh(hornGeo, primaryGlowMat);
        horn.position.set(sx, 0.46, 0.02);
        horn.rotation.z = sx < 0 ? 0.38 : -0.38;
        head.add(horn);
      }
    }
  }
  if (characterId === 'dagon') {
    const tentGeo = geo(new THREE.BoxGeometry(0.1, 0.4, 0.1));
    for (let t = -2; t <= 2; t++) {
      const tent = new THREE.Mesh(tentGeo, skinMat);
      tent.position.set(t * 0.11, -0.22, 0.33);
      tent.rotation.x = 0.28;
      head.add(tent);
    }
  }
  bodyGroup.add(head);

  // Orbiting Cursed Orbs (Choso / Gojo / Kenjaku / Hakari)
  let cursedOrbs: THREE.Group | null = null;
  if (characterId === 'choso' || characterId === 'gojo' || characterId === 'kenjaku' || characterId === 'hakari') {
    cursedOrbs = new THREE.Group();
    cursedOrbs.position.set(0, 1.55, 0);
    const orbColor = characterId === 'choso' ? '#dc2626' : characterId === 'gojo' ? '#38bdf8' : characterId === 'hakari' ? '#10b981' : '#a855f7';
    const orbMat = mat(makeMat(orbColor, 0.2, 0.2, orbColor, 1.6));
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const orb = new THREE.Mesh(geo(new THREE.SphereGeometry(0.12, 10, 8)), orbMat);
      orb.position.set(Math.cos(ang) * 1.02, Math.sin(i * 1.3) * 0.22, Math.sin(ang) * 1.02);
      cursedOrbs.add(orb);
    }
    cursedOrbs.visible = false;
    bodyGroup.add(cursedOrbs);
  }

  // Megumi Mahoraga Dharma Wheel
  let mahoragaWheel: THREE.Group | null = null;
  if (characterId === 'megumi') {
    mahoragaWheel = new THREE.Group();
    mahoragaWheel.position.set(0, 3.05, -0.18);
    const wheelRim = new THREE.Mesh(
      geo(new THREE.TorusGeometry(0.65, 0.068, 8, 22)),
      mat(makeMat('#f59e0b', 0.22, 0.85, '#fbbf24', 0.95))
    );
    wheelRim.rotation.x = Math.PI / 2;
    mahoragaWheel.add(wheelRim);
    const spokeGeo = geo(new THREE.CylinderGeometry(0.04, 0.04, 1.52, 6));
    for (let sp = 0; sp < 4; sp++) {
      const spoke = new THREE.Mesh(spokeGeo, mat(makeMat('#fbbf24', 0.22, 0.85, '#f59e0b', 0.6)));
      spoke.rotation.z = (sp * Math.PI) / 4;
      spoke.rotation.x = Math.PI / 2;
      mahoragaWheel.add(spoke);
    }
    mahoragaWheel.visible = false;
    bodyGroup.add(mahoragaWheel);
  }

  // Yuta True Queen of Curses Rika Manifestation (Horned Skull Mask + Fanged Jaw + Cursed Cloak + Reaching Clawed Arms!)
  let rikaSpirit: THREE.Group | null = null;
  let rikaLeftArm: THREE.Group | null = null;
  let rikaRightArm: THREE.Group | null = null;
  if (characterId === 'yuta') {
    rikaSpirit = new THREE.Group();
    rikaSpirit.position.set(-1.12, 2.28, -0.78);

    const rikaDarkMat = mat(
      new THREE.MeshStandardMaterial({
        color: 0x1e1038,
        emissive: 0xbe185d,
        emissiveIntensity: 0.55,
        roughness: 0.45,
        transparent: true,
        opacity: 0.92,
      })
    );
    const rikaMaskMat = mat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xfbcfe8,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      })
    );
    const rikaHornMat = mat(makeMat('#090d16', 0.4, 0.25, '#ec4899', 0.35));
    const rikaEyeMat = mat(makeMat('#fef08a', 0.1, 0, '#f43f5e', 2.4));

    // Tapered Cursed Cloak Torso + Ragged Aura Ring
    const rikaTorso = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.46, 0.2, 1.55, 10)), rikaDarkMat);
    rikaTorso.position.y = -0.32;
    const rikaCollar = new THREE.Mesh(geo(new THREE.TorusGeometry(0.46, 0.11, 8, 16)), rikaDarkMat);
    rikaCollar.rotation.x = Math.PI / 2;
    rikaCollar.position.y = 0.22;
    const rikaHalo = new THREE.Mesh(
      geo(new THREE.TorusGeometry(0.84, 0.045, 6, 22)),
      mat(makeMat('#ec4899', 0.2, 0.2, '#ec4899', 1.8))
    );
    rikaHalo.position.set(0, 0.42, -0.2);

    // Sculpted Horned Curse Skull Head
    const rikaHead = new THREE.Group();
    rikaHead.position.set(0, 0.68, 0.08);
    const skullMask = new THREE.Mesh(geo(new THREE.BoxGeometry(0.58, 0.64, 0.48)), rikaMaskMat);
    const darkCowl = new THREE.Mesh(geo(new THREE.BoxGeometry(0.66, 0.54, 0.4)), rikaDarkMat);
    darkCowl.position.set(0, 0.08, -0.14);

    // Twin Curved Dark Curse Horns
    const hornGeo = geo(new THREE.ConeGeometry(0.095, 0.58, 6));
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, rikaHornMat);
      horn.position.set(side * 0.25, 0.46, -0.02);
      horn.rotation.set(-0.35, 0, side * -0.45);
      rikaHead.add(horn);
    }

    // Glowing Cyclops Mask Eye + Crimson Ring
    const eyeRing = new THREE.Mesh(geo(new THREE.TorusGeometry(0.14, 0.032, 6, 16)), rikaHornMat);
    eyeRing.position.set(0, 0.1, 0.25);
    const eyeCore = new THREE.Mesh(geo(new THREE.SphereGeometry(0.115, 10, 8)), rikaEyeMat);
    eyeCore.position.set(0, 0.1, 0.24);

    // Jagged Grinning Maw & Sharp White Fangs
    const maw = new THREE.Mesh(geo(new THREE.BoxGeometry(0.46, 0.18, 0.08)), rikaHornMat);
    maw.position.set(0, -0.16, 0.23);
    const fangGeo = geo(new THREE.ConeGeometry(0.036, 0.12, 4));
    for (let t = -2; t <= 2; t++) {
      const fang = new THREE.Mesh(fangGeo, rikaMaskMat);
      fang.position.set(t * 0.09, -0.12, 0.26);
      fang.rotation.x = Math.PI;
      rikaHead.add(fang);
    }
    rikaHead.add(skullMask, darkCowl, eyeRing, eyeCore, maw);

    // Twin Articulated Clawed Cursed Arms
    const buildRikaArm = (xPos: number) => {
      const armGrp = new THREE.Group();
      armGrp.position.set(xPos, 0.28, 0.12);
      const upper = new THREE.Mesh(geo(new THREE.BoxGeometry(0.24, 0.56, 0.24)), rikaDarkMat);
      upper.rotation.x = -0.65;
      upper.position.set(0, -0.05, 0.22);
      const clawHand = new THREE.Mesh(geo(new THREE.BoxGeometry(0.28, 0.26, 0.34)), rikaMaskMat);
      clawHand.position.set(0, -0.16, 0.52);
      armGrp.add(upper, clawHand);
      const clawGeo = geo(new THREE.ConeGeometry(0.042, 0.32, 4));
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(clawGeo, rikaHornMat);
        claw.rotation.x = Math.PI / 2;
        claw.position.set(c * 0.08, -0.16, 0.78);
        armGrp.add(claw);
      }
      return armGrp;
    };

    rikaLeftArm = buildRikaArm(-0.48);
    rikaRightArm = buildRikaArm(0.48);

    rikaSpirit.add(rikaTorso, rikaCollar, rikaHalo, rikaHead, rikaLeftArm, rikaRightArm);
    rikaSpirit.visible = false;
    bodyGroup.add(rikaSpirit);
  }

  // Yuki Tsukumo Floating Golden Garuda Shikigami Serpent
  let garudaOrb: THREE.Group | null = null;
  if (characterId === 'yuki') {
    garudaOrb = new THREE.Group();
    garudaOrb.position.set(1.02, 2.08, -0.32);
    const goldBodyMat = mat(makeMat('#fbbf24', 0.22, 0.58, '#f59e0b', 1.45));
    const core = new THREE.Mesh(geo(new THREE.SphereGeometry(0.32, 14, 12)), goldBodyMat);
    const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.46, 0.055, 8, 22)), primaryGlowMat);
    const eyeL = new THREE.Mesh(geo(new THREE.SphereGeometry(0.055, 6, 6)), mat(makeMat('#fef08a', 0.1, 0, '#ef4444', 2.4)));
    eyeL.position.set(-0.12, 0.08, 0.28);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    garudaOrb.add(core, rim, eyeL, eyeR);
    // Multi-segment curving serpent tail
    for (let s = 1; s <= 4; s++) {
      const seg = new THREE.Mesh(
        geo(new THREE.SphereGeometry(0.24 - s * 0.036, 10, 8)),
        s % 2 === 0 ? goldBodyMat : mat(makeMat('#ec4899', 0.28, 0.32, '#ec4899', 1.0))
      );
      seg.position.set(Math.sin(s * 0.9) * 0.18, -s * 0.12, -s * 0.28);
      garudaOrb.add(seg);
    }
    bodyGroup.add(garudaOrb);
  }

  // Yorozu Construction Liquid-Metal Insect Armor Wings (sleek multi-blade silhouette!)
  let yorozuWings: THREE.Group | null = null;
  if (characterId === 'yorozu') {
    yorozuWings = new THREE.Group();
    yorozuWings.position.set(0, 1.65, -0.28);
    const wingMat = mat(makeMat('#e2e8f0', 0.18, 0.88, '#c084fc', 1.05));
    const wingTipMat = mat(makeMat('#9333ea', 0.22, 0.65, '#a855f7', 1.35));
    for (const side of [-1, 1]) {
      const upper = new THREE.Mesh(geo(new THREE.BoxGeometry(1.18, 0.28, 0.06)), wingMat);
      upper.position.set(side * 0.68, 0.3, -0.1);
      upper.rotation.set(0.18, side * -0.28, side * 0.44);
      const blade = new THREE.Mesh(geo(new THREE.ConeGeometry(0.14, 0.92, 4)), wingTipMat);
      blade.position.set(side * 1.18, 0.56, -0.18);
      blade.rotation.z = side * -1.1;
      const lower = new THREE.Mesh(geo(new THREE.BoxGeometry(0.88, 0.22, 0.06)), wingMat);
      lower.position.set(side * 0.52, -0.16, -0.06);
      lower.rotation.set(0.12, side * -0.22, side * -0.24);
      yorozuWings.add(upper, blade, lower);
    }
    yorozuWings.visible = false;
    bodyGroup.add(yorozuWings);
  }

  // Character-Specific Multi-Layer Cursed Energy Aura System (always active at base, surges in combos & awakening)
  const auraProf = getAuraProfile(characterId);
  const auraMesh = new THREE.Mesh(
    geo(new THREE.RingGeometry(0.82, 1.28, 32)),
    mat(
      new THREE.MeshBasicMaterial({
        color: auraProf.primary,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  auraMesh.rotation.x = -Math.PI / 2;
  auraMesh.position.y = 0.05;
  root.add(auraMesh);

  const auraFlameRing = new THREE.Mesh(
    geo(new THREE.TorusGeometry(1.06, 0.048, 8, 28)),
    mat(
      new THREE.MeshBasicMaterial({
        color: auraProf.secondary === '#09090B' || auraProf.secondary === '#090D16' ? auraProf.primary : auraProf.secondary,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  auraFlameRing.rotation.x = Math.PI / 2;
  auraFlameRing.position.y = 0.24;
  root.add(auraFlameRing);

  const auraVertRing = new THREE.Mesh(
    geo(new THREE.TorusGeometry(1.18, 0.028, 6, 30)),
    mat(
      new THREE.MeshBasicMaterial({
        color: auraProf.core,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  auraVertRing.position.y = 1.45;
  auraVertRing.rotation.set(0.65, 0.3, 0.45);
  root.add(auraVertRing);

  // Unique Orbiting/Rising Aura Wisps per Character Archetype
  const auraParticles = new THREE.Group();
  const wispPrimaryMat = mat(
    new THREE.MeshBasicMaterial({
      color: auraProf.primary,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const wispSecondaryMat = mat(
    new THREE.MeshBasicMaterial({
      color: auraProf.secondary === '#09090B' || auraProf.secondary === '#090D16' ? '#18181b' : auraProf.secondary,
      transparent: true,
      opacity: auraProf.secondary === '#09090B' || auraProf.secondary === '#090D16' ? 0.85 : 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const wispGeo = (() => {
    switch (auraProf.particleShape) {
      case 'ring':
        return geo(new THREE.TorusGeometry(0.14, 0.025, 6, 12));
      case 'slash':
        return geo(new THREE.BoxGeometry(0.05, 0.56, 0.11));
      case 'spark':
        return geo(new THREE.OctahedronGeometry(0.11, 0));
      case 'shard':
        return geo(new THREE.ConeGeometry(0.09, 0.38, 4));
      case 'petal':
        return geo(new THREE.CircleGeometry(0.13, 6));
      default:
        return geo(new THREE.SphereGeometry(0.1, 8, 8));
    }
  })();
  for (let i = 0; i < 6; i++) {
    const wisp = new THREE.Mesh(wispGeo, i % 2 === 0 ? wispPrimaryMat : wispSecondaryMat);
    const ang = (i / 6) * Math.PI * 2;
    wisp.position.set(Math.cos(ang) * 0.96, 0.55 + (i % 3) * 0.62, Math.sin(ang) * 0.96);
    wisp.userData = { baseAngle: ang, phase: i * 1.07, radius: 0.85 + (i % 2) * 0.28 };
    auraParticles.add(wisp);
  }
  root.add(auraParticles);

  // Fluid Motion-Smear Slash Arc Ribbon for M1 Combos, Uppercuts, Downslams & Special Moves
  const slashArc = new THREE.Mesh(
    geo(new THREE.RingGeometry(1.05, 1.88, 22, 1, -1.15, 2.3)),
    mat(
      new THREE.MeshBasicMaterial({
        color: auraProf.primary,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  slashArc.position.set(0, 1.48, 0.55);
  slashArc.visible = false;
  root.add(slashArc);

  // Guard / Block Shield
  const blockShield = new THREE.Mesh(
    geo(new THREE.IcosahedronGeometry(1.32, 1)),
    mat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        wireframe: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  blockShield.position.y = 1.35;
  blockShield.visible = false;
  root.add(blockShield);

  // Frozen Ice / Manga Frame Tomb
  const iceTomb = new THREE.Mesh(
    geo(new THREE.DodecahedronGeometry(1.26, 0)),
    mat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.56,
        roughness: 0.12,
        metalness: 0.28,
      })
    )
  );
  iceTomb.position.y = 1.32;
  iceTomb.scale.set(1, 1.38, 1);
  iceTomb.visible = false;
  root.add(iceTomb);

  // Overhead Name + HP Bar Sprite
  const nameCanvas = document.createElement('canvas');
  nameCanvas.width = 256;
  nameCanvas.height = 68;
  const nameTex = new THREE.CanvasTexture(nameCanvas);
  nameTex.colorSpace = THREE.SRGBColorSpace;
  const nameMat = mat(new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false }));
  const nameSprite = new THREE.Sprite(nameMat);
  nameSprite.position.set(0, 3.1, 0);
  nameSprite.scale.set(2.5, 0.66, 1);
  nameSprite.visible = !isLocal;
  root.add(nameSprite);

  return {
    root,
    bodyGroup,
    head,
    torso,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    auraMesh,
    auraFlameRing,
    auraVertRing,
    auraParticles,
    slashArc,
    cursedOrbs,
    extraArms,
    gojoBlindfoldFace,
    gojoSixEyesFace,
    blockShield,
    iceTomb,
    mahoragaWheel,
    rikaSpirit,
    rikaLeftArm,
    rikaRightArm,
    todoVibraslap,
    tojiWeapons,
    higurumaGavel,
    higurumaExecSword,
    garudaOrb,
    yorozuWings,
    nameSprite,
    nameCanvas,
    nameTex,
    lastHudKey: '',
    characterId,
    dispose: () => {
      nameTex.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}

function dampRot(cur: number, target: number, alpha = 0.36): number {
  return cur + (target - cur) * alpha;
}

export function updateFighterRigAnimation(
  rig: FighterRig3D,
  opts: {
    name: string;
    hp: number;
    maxHp: number;
    vx: number;
    vy: number;
    vz: number;
    grounded: boolean;
    blocking: boolean;
    awakened: boolean;
    mahoragaActive: boolean;
    superAwakened?: boolean;
    framed: boolean;
    hitstun: boolean;
    actionType: string | null;
    actionMoveId?: string | null;
    m1Step?: number;
    actionElapsed: number;
    animTime: number;
    isBot?: boolean;
    invulnerable?: boolean;
    tojiWeapon?: 'katana' | 'spear' | 'playful';
  }
) {
  const cfg = CHARACTERS[rig.characterId];
  const speed = Math.hypot(opts.vx, opts.vz);

  const giantScale =
    opts.mahoragaActive || (rig.characterId === 'mechamaru' && opts.awakened)
      ? 1.56
      : opts.superAwakened
      ? 1.1
      : 1.0;
  rig.bodyGroup.scale.setScalar(giantScale);
  rig.nameSprite.position.y = giantScale > 1.2 ? 4.45 : 3.1;

  if (rig.gojoBlindfoldFace && rig.gojoSixEyesFace) {
    const showSix = Boolean(opts.awakened || opts.superAwakened);
    rig.gojoBlindfoldFace.visible = !showSix;
    rig.gojoSixEyesFace.visible = showSix;
  }

  if (rig.mahoragaWheel) {
    rig.mahoragaWheel.visible = opts.mahoragaActive;
    if (opts.mahoragaActive) {
      rig.mahoragaWheel.rotation.y += 0.045;
    }
  }
  if (rig.rikaSpirit) {
    const mid = (opts.actionMoveId || '').toLowerCase();
    const showRika =
      opts.awakened ||
      Boolean(opts.superAwakened) ||
      mid.includes('rika') ||
      mid.includes('pure-love') ||
      mid.includes('copy') ||
      mid.includes('mutual') ||
      mid.includes('super-yuta') ||
      opts.actionType === 'special';
    rig.rikaSpirit.visible = showRika;
    if (showRika) {
      rig.rikaSpirit.position.y = 2.28 + Math.sin(opts.animTime * 4) * 0.16;
      rig.rikaSpirit.rotation.y = Math.sin(opts.animTime * 2) * 0.12;
      if (rig.rikaLeftArm && rig.rikaRightArm) {
        const thrust =
          opts.actionType === 'm1' || opts.actionType === 'move' || opts.actionType === 'special'
            ? Math.sin(Math.min(1, opts.actionElapsed / 0.25) * Math.PI) * 0.72
            : Math.sin(opts.animTime * 4.5) * 0.08;
        rig.rikaLeftArm.rotation.x = -thrust;
        rig.rikaRightArm.rotation.x = -thrust;
      }
    }
  }
  if (rig.tojiWeapons) {
    const w = opts.tojiWeapon ?? 'katana';
    rig.tojiWeapons.katana.visible = w === 'katana';
    rig.tojiWeapons.spear.visible = w === 'spear';
    rig.tojiWeapons.playful.visible = w === 'playful';
  }
  if (rig.higurumaGavel && rig.higurumaExecSword) {
    const mid = (opts.actionMoveId || '').toLowerCase();
    const showExec =
      opts.awakened || Boolean(opts.superAwakened) || mid.includes('execution') || mid.includes('super-higuruma');
    rig.higurumaGavel.visible = !showExec;
    rig.higurumaExecSword.visible = showExec;
  }
  if (rig.garudaOrb) {
    rig.garudaOrb.position.y = 2.0 + Math.sin(opts.animTime * 4.2) * 0.2;
    rig.garudaOrb.rotation.y = opts.animTime * 3.8;
    rig.garudaOrb.rotation.z = Math.sin(opts.animTime * 2.5) * 0.25;
  }
  if (rig.yorozuWings) {
    const mid = (opts.actionMoveId || '').toLowerCase();
    const showWings = opts.awakened || Boolean(opts.superAwakened) || mid.includes('wing') || mid.includes('armor');
    rig.yorozuWings.visible = showWings;
    if (showWings) {
      rig.yorozuWings.rotation.x = Math.sin(opts.animTime * 9) * 0.1;
    }
  }
  if (rig.extraArms) {
    rig.extraArms.visible = opts.awakened || rig.characterId === 'locust';
    if (rig.extraArms.visible) {
      rig.extraArms.rotation.x = Math.sin(opts.animTime * 5) * 0.12;
    }
  }
  if (rig.cursedOrbs) {
    rig.cursedOrbs.visible = opts.awakened || Boolean(opts.superAwakened);
    if (rig.cursedOrbs.visible) {
      rig.cursedOrbs.rotation.y = opts.animTime * 3.4;
    }
  }
  if (rig.todoVibraslap) {
    const mid = (opts.actionMoveId || '').toLowerCase();
    const showVibra = Boolean(opts.awakened || opts.superAwakened || mid.includes('dreams') || mid.includes('super-todo'));
    rig.todoVibraslap.visible = showVibra;
    if (showVibra) {
      rig.todoVibraslap.rotation.z = Math.sin(opts.animTime * 48) * 0.16;
    }
  }

  const auraProf = getAuraProfile(rig.characterId);
  const isComboActive =
    opts.actionType === 'm1' ||
    opts.actionType === 'uppercut' ||
    opts.actionType === 'downslam' ||
    opts.actionType === 'move' ||
    opts.actionType === 'special' ||
    opts.actionType === 'awakening';
  const auraMat = rig.auraMesh.material as THREE.MeshBasicMaterial;
  const flameMat = rig.auraFlameRing.material as THREE.MeshBasicMaterial;
  const vertMat = rig.auraVertRing.material as THREE.MeshBasicMaterial;

  // Dynamic always-on unique aura scaled by base -> combo -> awakening -> super-awakening
  const auraBoost = opts.superAwakened ? 1.55 : opts.awakened ? 1.2 : isComboActive ? 0.92 : auraProf.idleIntensity * 0.56;
  const activeColor = opts.superAwakened
    ? Math.sin(opts.animTime * 11) > 0
      ? '#FDE047'
      : cfg.awakeningColor || auraProf.primary
    : auraProf.primary;
  auraMat.color.set(activeColor);
  auraMat.opacity = Math.min(0.88, auraBoost * 0.54 + Math.sin(opts.animTime * (opts.awakened ? 7 : 3.5)) * 0.1);
  rig.auraMesh.scale.setScalar((opts.superAwakened ? 1.38 : opts.awakened ? 1.12 : 0.94) + Math.sin(opts.animTime * 5) * 0.05);
  rig.auraMesh.rotation.z = opts.animTime * auraProf.orbitSpeed * 0.8;

  flameMat.color.set(
    opts.superAwakened ? '#FDE047' : auraProf.secondary === '#09090B' || auraProf.secondary === '#090D16' ? auraProf.primary : auraProf.secondary
  );
  flameMat.opacity = Math.min(0.75, auraBoost * 0.42);
  rig.auraFlameRing.position.y = 0.24 + (auraProf.archetype === 'infinity-void' ? 0.85 : Math.sin(opts.animTime * 4.5) * 0.14);
  rig.auraFlameRing.scale.setScalar(opts.superAwakened ? 1.22 : opts.awakened ? 1.04 : 0.9);
  rig.auraFlameRing.rotation.x = Math.PI / 2 + (auraProf.archetype === 'uzumaki-spiral' || auraProf.archetype === 'infinity-void' ? Math.sin(opts.animTime * 2.2) * 0.4 : 0);

  vertMat.color.set(opts.superAwakened ? '#FFFFFF' : auraProf.core);
  vertMat.opacity = opts.superAwakened ? 0.58 : opts.awakened ? 0.42 : isComboActive ? 0.32 : auraProf.archetype === 'infinity-void' || auraProf.archetype === 'star-mass' || auraProf.archetype === 'simple-domain' ? 0.22 : 0.09;
  rig.auraVertRing.rotation.y = opts.animTime * auraProf.orbitSpeed * 1.1;
  rig.auraVertRing.rotation.z = 0.45 + Math.sin(opts.animTime * 1.6) * 0.28;
  rig.auraVertRing.scale.setScalar(opts.superAwakened ? 1.32 : opts.awakened ? 1.1 : 0.94);

  // Animate 6 character-unique orbiting/rising aura particles
  const particleScale = opts.superAwakened ? 1.48 : opts.awakened ? 1.18 : isComboActive ? 1.0 : 0.72;
  const particleSpeed = auraProf.orbitSpeed * (opts.superAwakened ? 1.55 : opts.awakened ? 1.25 : 0.82);
  for (let i = 0; i < rig.auraParticles.children.length; i++) {
    const child = rig.auraParticles.children[i] as THREE.Mesh;
    const ud = child.userData as { baseAngle: number; phase: number; radius: number };
    const ang = ud.baseAngle + opts.animTime * particleSpeed * (i % 2 === 0 ? 1 : -0.82);
    const rad = ud.radius * (opts.awakened ? 1.12 : 0.96) + Math.sin(opts.animTime * 3 + ud.phase) * 0.14;
    const cycleY = ((opts.animTime * auraProf.riseSpeed + ud.phase * 0.37) % 1.0);
    child.position.set(
      Math.cos(ang) * rad,
      auraProf.archetype === 'ten-shadows'
        ? 0.25 + cycleY * 1.55
        : auraProf.archetype === 'infinity-void'
        ? 1.4 + Math.sin(ang * 2 + ud.phase) * 0.72
        : 0.3 + cycleY * 2.1,
      Math.sin(ang) * rad
    );
    child.rotation.set(opts.animTime * 2.4 + ud.phase, -ang, opts.animTime * 1.8);
    const pulseS = particleScale * (0.65 + Math.sin(cycleY * Math.PI) * 0.6);
    child.scale.setScalar(Math.max(0.18, pulseS));
  }

  // Fluid Combo Motion-Smear Slash Arc Ribbon
  const arcMat = rig.slashArc.material as THREE.MeshBasicMaterial;
  if (opts.actionType === 'm1' || opts.actionType === 'uppercut' || opts.actionType === 'downslam' || opts.actionType === 'move') {
    const dur = opts.actionType === 'm1' ? 0.24 : opts.actionType === 'move' ? 0.34 : 0.26;
    const p = Math.min(1, opts.actionElapsed / dur);
    const smear = slashSmearIntensity(p);
    rig.slashArc.visible = smear > 0.04;
    if (rig.slashArc.visible) {
      arcMat.color.set(opts.superAwakened ? '#FDE047' : auraProf.primary);
      arcMat.opacity = smear * (opts.actionType === 'move' ? 0.85 : 0.72);
      const step = (opts.m1Step ?? 1) % 4;
      if (opts.actionType === 'uppercut') {
        rig.slashArc.position.set(0.25, 1.55 + p * 0.6, 0.75);
        rig.slashArc.rotation.set(0.2, Math.PI * 0.5, 0.8 + p * 1.2);
        rig.slashArc.scale.setScalar(1.0 + p * 0.35);
      } else if (opts.actionType === 'downslam') {
        rig.slashArc.position.set(0, 1.4 - p * 0.45, 0.9);
        rig.slashArc.rotation.set(-0.85, 0, Math.PI * 0.5);
        rig.slashArc.scale.setScalar(1.15 + p * 0.3);
      } else if (step === 1) {
        rig.slashArc.position.set(0, 1.55, 0.72);
        rig.slashArc.rotation.set(1.28, -0.35, -0.5 + p * 1.5);
        rig.slashArc.scale.setScalar(0.92 + p * 0.34);
      } else if (step === 2) {
        rig.slashArc.position.set(0, 1.62, 0.75);
        rig.slashArc.rotation.set(1.32, 0.38, 0.6 - p * 1.6);
        rig.slashArc.scale.setScalar(0.98 + p * 0.36);
      } else if (step === 3) {
        rig.slashArc.position.set(0, 1.52, 0.82);
        rig.slashArc.rotation.set(1.5, 0.0, 1.2 - p * 2.2);
        rig.slashArc.scale.setScalar(1.08 + p * 0.42);
      } else {
        rig.slashArc.position.set(0, 1.45, 0.92);
        rig.slashArc.rotation.set(0.55, 0, p * 2.6);
        rig.slashArc.scale.setScalar(1.25 + p * 0.46);
      }
    }
  } else {
    rig.slashArc.visible = false;
  }

  const showInvuln = Boolean(opts.invulnerable && !opts.blocking);
  rig.blockShield.visible = opts.blocking || showInvuln;
  if (opts.blocking || showInvuln) {
    const shieldMat = rig.blockShield.material as THREE.MeshBasicMaterial;
    if (showInvuln) {
      shieldMat.color.set(Math.sin(opts.animTime * 16) > 0 ? 0xfde047 : 0xec4899);
      shieldMat.opacity = 0.46;
      rig.blockShield.scale.setScalar(1.16 + Math.sin(opts.animTime * 14) * 0.06);
      rig.blockShield.rotation.y = opts.animTime * 4.4;
    } else {
      shieldMat.color.set(0x38bdf8);
      shieldMat.opacity = 0.36;
      rig.blockShield.scale.setScalar(1.0);
      rig.blockShield.rotation.y = opts.animTime * 2.2;
    }
  }
  rig.iceTomb.visible = opts.framed;

  // Target Joint Angles (Clean JJS R6 Battle Kinematics — zero torso clipping at ±0.665!)
  let lArmX = -0.35;
  let rArmX = -0.22;
  let lArmZ = -0.06;
  let rArmZ = 0.06;
  let lForearmX = -0.82;
  let rForearmX = -0.95;
  let lLegX = -0.1;
  let rLegX = 0.12;
  let lShinX = 0.14;
  let rShinX = 0.12;
  let torsoX = 0.05;
  let torsoY = -0.16;
  let headX = 0.02;
  let bodyYOffset = 0;

  if (opts.framed) {
    return;
  } else if (opts.hitstun) {
    torsoX = -0.32;
    torsoY = 0.18;
    headX = -0.28;
    lArmX = -0.5;
    rArmX = -0.6;
    lArmZ = -0.34;
    rArmZ = 0.34;
    lForearmX = -0.55;
    rForearmX = -0.65;
    lLegX = -0.16;
    rLegX = 0.28;
  } else if (opts.blocking) {
    lArmX = -1.25;
    rArmX = -1.25;
    lArmZ = 0.42;
    rArmZ = -0.42;
    lForearmX = -1.15;
    rForearmX = -1.15;
    torsoX = 0.14;
    torsoY = -0.1;
    lLegX = -0.22;
    rLegX = 0.22;
    lShinX = 0.34;
    rShinX = 0.24;
  } else if (opts.actionType === 'uppercut') {
    const swing = Math.sin(Math.min(1, opts.actionElapsed / 0.24) * Math.PI);
    rArmX = -2.85 * swing;
    rForearmX = -0.22;
    lArmX = 0.42 * swing - 0.25;
    lForearmX = -0.85;
    torsoX = -0.26 * swing;
    torsoY = 0.54 * swing;
    lLegX = -0.48 * swing;
    lShinX = 0.72 * swing;
  } else if (opts.actionType === 'downslam') {
    const swing = Math.sin(Math.min(1, opts.actionElapsed / 0.26) * Math.PI);
    lArmX = -2.2 * swing + 0.35 * (1 - swing);
    rArmX = -2.2 * swing + 0.35 * (1 - swing);
    lForearmX = -0.18;
    rForearmX = -0.18;
    lArmZ = 0.2;
    rArmZ = -0.2;
    torsoX = 0.62 * swing;
    torsoY = 0;
    lLegX = -0.42 * swing;
    rLegX = 0.34 * swing;
    lShinX = 0.8 * swing;
  } else if (opts.actionType === 'm1') {
    const dur = 0.24;
    const p = Math.min(1, opts.actionElapsed / dur);
    const swing = fluidComboCurve(p);
    const step = (opts.m1Step ?? 1) % 4;
    const st = auraProf.style;
    const isWeaponUser = st === 'blade-swift' || st === 'blade-heavy' || st === 'spear-staff';
    bodyYOffset = -0.06 * Math.abs(swing);
    headX = 0.08 * swing;

    if (st === 'gojo') {
      // Gojo: Effortless Limitless snap -> cool backhand sweep -> spinning Blue kick -> Infinity palm push!
      if (step === 1) {
        rArmX = -1.72 * swing;
        rForearmX = -0.18;
        lArmX = 0.16;
        lForearmX = -0.45;
        torsoY = -0.58 * swing;
        torsoX = 0.12 * swing;
        rLegX = -0.18;
        lLegX = 0.24;
      } else if (step === 2) {
        lArmX = -1.65 * swing;
        lArmZ = 0.42 * swing;
        lForearmX = -0.15;
        rArmX = -0.25;
        rForearmX = -0.65;
        torsoY = 0.72 * swing;
        torsoX = 0.08 * swing;
        lLegX = -0.22 * swing;
        rLegX = 0.28 * swing;
      } else if (step === 3) {
        bodyYOffset = 0.18 * Math.max(0, swing);
        rLegX = -1.85 * swing;
        rShinX = 0.1;
        lLegX = 0.36 * swing;
        lShinX = 0.56 * swing;
        torsoX = -0.34 * swing;
        torsoY = -0.65 * swing;
        rArmX = 0.45 * swing;
        lArmX = -0.95 * swing;
      } else {
        bodyYOffset = 0.12 * Math.max(0, swing);
        lArmX = -1.68 * swing;
        rArmX = -1.68 * swing;
        lForearmX = -0.05;
        rForearmX = -0.05;
        lArmZ = 0.18;
        rArmZ = -0.18;
        torsoX = 0.28 * swing;
        torsoY = 0;
        rLegX = -0.42 * swing;
        lLegX = 0.48 * swing;
      }
    } else if (st === 'sukuna') {
      // Sukuna: Clawed royal dismantle swipe -> cross rip -> X-slash cleave -> guillotine downward cleave!
      if (step === 1) {
        rArmX = -1.9 * swing;
        rArmZ = -0.65 + 1.38 * swing;
        rForearmX = -0.18;
        lArmX = -0.35;
        lArmZ = -0.28;
        torsoY = -0.78 * swing;
        torsoX = 0.32 * swing;
        rLegX = -0.28 * swing;
        lLegX = 0.36 * swing;
      } else if (step === 2) {
        lArmX = -2.0 * swing;
        lArmZ = 0.68 - 1.38 * swing;
        lForearmX = -0.15;
        rArmX = 0.32 * swing - 0.3;
        torsoY = 0.84 * swing;
        torsoX = 0.34 * swing;
        lLegX = -0.28 * swing;
        rLegX = 0.36 * swing;
      } else if (step === 3) {
        lArmX = -1.78 * swing;
        rArmX = -1.78 * swing;
        lArmZ = 0.58 - 0.9 * swing;
        rArmZ = -0.58 + 0.9 * swing;
        lForearmX = -0.12;
        rForearmX = -0.12;
        torsoX = 0.38 * swing;
        torsoY = 0;
      } else {
        bodyYOffset = 0.2 * Math.max(0, swing);
        lArmX = -2.35 * (1 - p) + 0.42 * p;
        rArmX = -2.35 * (1 - p) + 0.42 * p;
        lForearmX = -0.1;
        rForearmX = -0.1;
        torsoX = -0.26 * (1 - p) + 0.58 * p;
        lLegX = -0.35 * swing;
        rLegX = 0.4 * swing;
      }
    } else if (st === 'megumi') {
      // Megumi: Shadow palm thrust -> low wolf sweep kick -> twin claw slash -> rising shadow uppercut!
      if (step === 1) {
        lArmX = -1.58 * swing;
        lForearmX = -0.12;
        rArmX = -0.95;
        rForearmX = -0.85;
        torsoY = -0.42 * swing;
        torsoX = 0.26 * swing;
        lLegX = -0.3 * swing;
        rLegX = 0.28 * swing;
      } else if (step === 2) {
        bodyYOffset = -0.16 * Math.abs(swing);
        rLegX = -1.38 * swing;
        rShinX = 0.16;
        lLegX = 0.48 * swing;
        lShinX = 0.65 * swing;
        torsoX = 0.38 * swing;
        torsoY = 0.68 * swing;
        lArmX = -1.1;
        rArmX = 0.3;
      } else if (step === 3) {
        lArmX = -1.85 * swing;
        rArmX = -1.85 * swing;
        lArmZ = 0.28;
        rArmZ = -0.28;
        lForearmX = -0.22;
        rForearmX = -0.22;
        torsoX = 0.22 * swing;
        torsoY = -0.48 * swing;
      } else {
        bodyYOffset = 0.22 * Math.max(0, swing);
        rArmX = -2.75 * swing;
        rForearmX = -0.2;
        lArmX = 0.38 * swing - 0.3;
        torsoX = -0.28 * swing;
        torsoY = 0.56 * swing;
        rLegX = -0.46 * swing;
        rShinX = 0.72 * swing;
      }
    } else if (st === 'yuji') {
      // Yuji: Tight jab -> corkscrew body hook -> flying Manji kick -> Black Flash haymaker lunge!
      if (step === 1) {
        lArmX = -1.88 * swing;
        lForearmX = -0.06;
        rArmX = -0.82;
        rForearmX = -1.25;
        torsoY = -0.62 * swing;
        torsoX = 0.26 * swing;
        bodyYOffset = -0.08 * Math.abs(swing);
        lLegX = -0.26 * swing;
        rLegX = 0.38 * swing;
      } else if (step === 2) {
        rArmX = -1.55 * swing;
        rArmZ = -0.72 + 1.42 * swing;
        rForearmX = -0.45;
        lArmX = -0.7;
        lForearmX = -1.2;
        torsoY = 0.76 * swing;
        torsoX = 0.28 * swing;
        rLegX = -0.28 * swing;
        lLegX = 0.36 * swing;
      } else if (step === 3) {
        bodyYOffset = 0.24 * Math.max(0, swing);
        rLegX = -1.82 * swing;
        rShinX = 0.08;
        lLegX = 0.5 * swing;
        lShinX = 0.6 * swing;
        torsoX = -0.42 * swing;
        torsoY = -0.78 * swing;
        lArmX = -0.85 * swing;
        rArmX = 0.52 * swing;
      } else {
        // Black Flash haymaker!
        rArmX = -1.96 * swing;
        rForearmX = -0.04;
        lArmX = 0.55 * swing;
        lForearmX = -0.65;
        torsoX = 0.44 * swing;
        torsoY = 0.92 * swing;
        bodyYOffset = -0.1 * Math.abs(swing);
        lLegX = -0.42 * swing;
        rLegX = 0.52 * swing;
      }
    } else if (step === 1 && isWeaponUser) {
      rArmX = (st === 'blade-heavy' ? -2.1 : -1.65) * swing;
      rArmZ = -0.85 + 1.65 * swing;
      rForearmX = -0.12;
      lArmX = -0.58;
      lForearmX = -1.05;
      torsoY = -0.56 + 1.24 * swing;
      torsoX = 0.26 * swing;
      lLegX = -0.26 * swing;
      rLegX = 0.36 * swing;
    } else if (step === 1) {
      lArmX = (st === 'brawler-heavy' ? -1.95 : st === 'caster-float' ? -1.55 : -1.78) * swing;
      lForearmX = st === 'brawler-heavy' ? -0.18 : -0.08;
      lArmZ = st === 'swarm-feral' ? 0.35 : 0.1;
      rArmX = -0.58;
      rForearmX = -1.15;
      torsoY = -0.62 * swing;
      torsoX = (st === 'caster-float' ? 0.1 : 0.24) * swing;
      lLegX = -0.24 * swing;
      rLegX = 0.34 * swing;
    } else if (step === 2) {
      rArmX = (isWeaponUser ? -2.25 : st === 'brawler-heavy' ? -2.0 : -1.86) * swing;
      rForearmX = -0.08;
      rArmZ = isWeaponUser ? 0.62 - 1.32 * swing : -0.1;
      lArmX = 0.4 * swing - 0.28;
      lForearmX = -0.95;
      torsoY = 0.68 * swing;
      torsoX = 0.26 * swing;
      rLegX = -0.22 * swing;
      lLegX = 0.36 * swing;
    } else if (step === 3) {
      if (st === 'martial-kick') {
        bodyYOffset = 0.16 * Math.max(0, swing);
        lLegX = -1.75 * swing;
        rLegX = 0.32 * swing;
        torsoX = -0.28 * swing;
        torsoY = 0.68 * swing;
      } else {
        rArmX = (isWeaponUser ? -1.95 : -1.54) * swing;
        rArmZ = (isWeaponUser ? 0.92 : 0.78) * swing;
        rForearmX = -0.2;
        lArmX = -0.5;
        lForearmX = -1.05;
        torsoY = 1.12 * swing;
        torsoX = 0.24 * swing;
      }
    } else {
      bodyYOffset = (st === 'caster-float' ? 0.26 : 0.16) * Math.max(0, swing);
      if (isWeaponUser) {
        rArmX = -2.3 * (1 - p) + 0.55 * p;
        rArmZ = 0.4 * (1 - p) - 0.5 * p;
        rForearmX = -0.12;
        lArmX = -0.8;
        torsoX = 0.44 * swing;
        torsoY = 0.95 * swing;
      } else {
        rLegX = -1.78 * swing;
        rShinX = 0.12;
        lLegX = 0.38 * swing;
        lShinX = 0.54 * swing;
        rArmX = 0.48 * swing;
        lArmX = -0.98 * swing;
        lForearmX = -0.85;
        torsoX = -0.34 * swing;
        torsoY = -0.58 * swing;
      }
    }
  } else if (opts.actionType === 'move' || opts.actionType === 'awakening' || opts.actionType === 'special') {
    const moveId = (opts.actionMoveId || '').toLowerCase();
    const isDomainSign =
      opts.actionType === 'awakening' ||
      moveId.includes('domain') ||
      moveId.includes('void') ||
      moveId.includes('shrine') ||
      moveId.includes('embodiment') ||
      moveId.includes('gamble') ||
      moveId.includes('chimera');
    const isBowDraw = moveId.includes('fuga');
    const isBeamPose =
      moveId.includes('beam') ||
      moveId.includes('granite') ||
      moveId.includes('pure-love') ||
      moveId.includes('uzumaki') ||
      moveId.includes('piercing') ||
      moveId.includes('purple') ||
      moveId.includes('hollow') ||
      moveId.includes('red') ||
      moveId.includes('blue') ||
      moveId.includes('super-ryu') ||
      moveId.includes('super-gojo') ||
      moveId.includes('super-yuta') ||
      moveId.includes('super-choso');
    const isSlashPose =
      moveId.includes('dismantle') ||
      moveId.includes('cleave') ||
      moveId.includes('slash') ||
      moveId.includes('sword') ||
      moveId.includes('katana') ||
      moveId.includes('execution') ||
      moveId.includes('split-soul') ||
      moveId.includes('dragon') ||
      moveId.includes('super-sukuna') ||
      moveId.includes('super-miwa') ||
      moveId.includes('super-maki') ||
      moveId.includes('super-toji') ||
      moveId.includes('super-kusakabe');
    const isRushFlurry =
      moveId.includes('rush') ||
      moveId.includes('flurry') ||
      moveId.includes('barrage') ||
      moveId.includes('rapid') ||
      moveId.includes('combo') ||
      moveId.includes('multi');
    const isKickOrFlash =
      moveId.includes('kick') ||
      moveId.includes('black-flash') ||
      moveId.includes('divergent') ||
      moveId.includes('brothers') ||
      moveId.includes('drop') ||
      moveId.includes('tackle') ||
      moveId.includes('blitz');
    const isBoogieClap = moveId.includes('boogie') || (opts.actionType === 'special' && rig.characterId === 'todo');
    const isVibraRapid = rig.characterId === 'todo' && (moveId.includes('dreams') || moveId.includes('super-todo'));
    const isSpeech = moveId.includes('speech') || moveId.includes('die');

    if (isBoogieClap) {
      const clapT = Math.sin(Math.min(1, opts.actionElapsed / 0.22) * Math.PI);
      lArmX = -1.35;
      rArmX = -1.35;
      lArmZ = 0.16 + 0.62 * clapT;
      rArmZ = -0.16 - 0.62 * clapT;
      lForearmX = -0.55;
      rForearmX = -0.55;
      torsoX = 0.1;
      torsoY = 0;
      headX = -0.06;
    } else if (isVibraRapid) {
      const fl = Math.sin(opts.actionElapsed * 56);
      lArmX = -1.35;
      lForearmX = -0.45;
      lArmZ = 0.26;
      rArmX = -1.42 + fl * 0.26;
      rForearmX = -0.72 + fl * 0.24;
      rArmZ = -0.32 - fl * 0.2;
      torsoY = fl * 0.12;
    } else if (isBowDraw) {
      lArmX = -1.55;
      lForearmX = -0.05;
      rArmX = -1.55;
      rForearmX = -1.42;
      torsoY = -0.62;
      lLegX = -0.3;
      rLegX = 0.32;
    } else if (isDomainSign) {
      const pulse = Math.sin(opts.actionElapsed * 10) * 0.04;
      lArmX = -1.18 + pulse;
      rArmX = -1.18 - pulse;
      lForearmX = -0.98;
      rForearmX = -0.98;
      lArmZ = 0.38;
      rArmZ = -0.38;
      torsoX = 0.08;
      torsoY = 0;
      headX = -0.08;
      bodyYOffset = 0.16;
    } else if (isBeamPose) {
      const p = Math.min(1, opts.actionElapsed / 0.16);
      const vib = Math.sin(opts.actionElapsed * 28) * 0.04;
      lArmX = -1.56 * p + vib;
      rArmX = -1.56 * p - vib;
      lForearmX = -0.08;
      rForearmX = -0.08;
      lArmZ = 0.16;
      rArmZ = -0.16;
      torsoX = -0.08 * p;
      torsoY = 0;
      lLegX = -0.28 * p;
      rLegX = 0.28 * p;
      rShinX = 0.32;
    } else if (isSlashPose) {
      const arc = Math.sin(Math.min(1, opts.actionElapsed / 0.28) * Math.PI);
      rArmX = -2.0 + arc * 2.3;
      rArmZ = 0.52 - arc * 0.85;
      rForearmX = -0.15;
      lArmX = -0.52;
      lForearmX = -0.95;
      torsoY = -0.62 + arc * 1.32;
      torsoX = 0.24;
      lLegX = 0.26 * arc;
    } else if (isRushFlurry) {
      const fl = Math.sin(opts.actionElapsed * 32);
      lArmX = -1.56 + fl * 0.9;
      rArmX = -1.56 - fl * 0.9;
      lForearmX = -0.28 - fl * 0.28;
      rForearmX = -0.28 + fl * 0.28;
      torsoY = fl * 0.4;
      torsoX = 0.3;
      lLegX = -fl * 0.34;
      rLegX = fl * 0.34;
    } else if (isKickOrFlash) {
      const k = Math.sin(Math.min(1, opts.actionElapsed / 0.28) * Math.PI);
      rLegX = -1.72 * k;
      rShinX = 0.14;
      lLegX = 0.36 * k;
      lShinX = 0.5 * k;
      torsoX = -0.26 * k;
      torsoY = -0.45 * k;
      lArmX = -0.88 * k;
      rArmX = 0.6 * k;
    } else if (isSpeech) {
      rArmX = -1.65;
      rForearmX = -1.25;
      rArmZ = -0.14;
      lArmX = -0.35;
      torsoY = 0;
      headX = -0.12;
    } else {
      const swing = Math.sin(Math.min(1, opts.actionElapsed / 0.28) * Math.PI);
      rArmX = -1.82 * swing;
      rForearmX = -0.16;
      lArmX = -0.5;
      lForearmX = -1.0;
      torsoY = 0.48 * swing;
      torsoX = 0.22 * swing;
    }
  } else if (opts.actionType === 'emote') {
    lArmX = -1.05;
    rArmX = -1.05;
    lArmZ = 0.52;
    rArmZ = -0.52;
    lForearmX = -1.15;
    rForearmX = -1.15;
    torsoY = -0.16;
    headX = -0.06;
  } else if (!opts.grounded) {
    lArmX = -0.62;
    rArmX = -0.5;
    lForearmX = -0.88;
    rForearmX = -0.95;
    lLegX = -0.74;
    lShinX = 1.15;
    rLegX = 0.22;
    rShinX = 0.35;
    torsoY = -0.08;
  } else if (speed > 0.8) {
    const isDash = speed > 17;
    const st = auraProf.style;
    const t = opts.animTime * (isDash ? 15.5 : 11.8);
    const runSwing = Math.sin(t) * (isDash ? 1.08 : 0.92);
    lLegX = runSwing;
    rLegX = -runSwing;
    lShinX = Math.max(0.08, -Math.cos(t) * 0.92);
    rShinX = Math.max(0.08, Math.cos(t) * 0.92);
    if (st === 'gojo') {
      // Relaxed effortless glide stride
      lArmX = -0.18 - runSwing * 0.32;
      rArmX = -0.22 + runSwing * 0.32;
      lForearmX = -0.45;
      rForearmX = -0.5;
      torsoX = isDash ? 0.24 : 0.12;
      bodyYOffset = 0.08 + Math.abs(Math.sin(t)) * 0.05;
    } else if (st === 'sukuna') {
      // Predatory low forward rush with clawed arms swept back
      lArmX = 0.52 + runSwing * 0.35;
      rArmX = 0.52 - runSwing * 0.35;
      lArmZ = -0.28;
      rArmZ = 0.28;
      lForearmX = -0.42;
      rForearmX = -0.42;
      torsoX = isDash ? 0.56 : 0.38;
      bodyYOffset = Math.abs(Math.sin(t)) * 0.08;
    } else if (st === 'blade-swift' || st === 'megumi') {
      // Agile shinobi sprint with blade/arms trailed back
      lArmX = -runSwing * 0.5;
      rArmX = 0.65;
      rForearmX = -0.3;
      lForearmX = -0.9;
      torsoX = isDash ? 0.5 : 0.34;
      bodyYOffset = Math.abs(Math.sin(t)) * 0.06;
    } else if (st === 'caster-float') {
      // Weightless hover-dash forward
      lLegX = -0.28;
      rLegX = 0.18;
      lShinX = 0.45;
      rShinX = 0.28;
      lArmX = 0.26;
      rArmX = 0.26;
      lArmZ = -0.24;
      rArmZ = 0.24;
      torsoX = isDash ? 0.46 : 0.24;
      bodyYOffset = 0.26 + Math.sin(opts.animTime * 4.5) * 0.08;
    } else {
      lArmX = -runSwing * 0.92;
      rArmX = runSwing * 0.92;
      lArmZ = -0.05;
      rArmZ = 0.05;
      lForearmX = st === 'yuji' ? -1.15 : -0.82;
      rForearmX = st === 'yuji' ? -1.15 : -0.82;
      torsoX = isDash ? 0.42 : st === 'yuji' ? 0.3 : 0.24;
      torsoY = -runSwing * 0.14;
      bodyYOffset = Math.abs(Math.sin(t)) * 0.07;
    }
  } else {
    // Character-Specific Unique Martial Guard Idle Stances!
    const breath = Math.sin(opts.animTime * 2.8) * 0.04;
    const st = auraProf.style;
    if (st === 'gojo') {
      // Gojo: Relaxed towering swagger — right hand near chin/collar, left relaxed low
      lArmX = 0.08;
      lArmZ = -0.14;
      lForearmX = -0.35;
      rArmX = -0.92 + breath;
      rArmZ = 0.16;
      rForearmX = -1.25;
      lLegX = -0.08;
      rLegX = 0.1;
      torsoX = -0.04;
      torsoY = 0.18;
      headX = -0.06 + breath * 0.5;
      bodyYOffset = 0.04 + breath * 0.6;
    } else if (st === 'sukuna') {
      // Sukuna: Menacing wide royal posture — clawed arms slightly open, forward glare
      lArmX = -0.28 + breath;
      rArmX = -0.28 - breath;
      lArmZ = -0.28;
      rArmZ = 0.28;
      lForearmX = -0.68;
      rForearmX = -0.68;
      lLegX = -0.16;
      rLegX = 0.18;
      lShinX = 0.22;
      rShinX = 0.2;
      torsoX = 0.12;
      torsoY = -0.08;
      headX = 0.06;
    } else if (st === 'megumi') {
      // Megumi: Low Ten Shadows guard with twin hands drawn into wolf sign position
      lArmX = -1.08 + breath;
      rArmX = -1.02 - breath;
      lArmZ = 0.34;
      rArmZ = -0.34;
      lForearmX = -1.08;
      rForearmX = -1.08;
      lLegX = -0.26;
      rLegX = 0.24;
      lShinX = 0.36;
      rShinX = 0.26;
      torsoX = 0.16;
      torsoY = -0.12;
      headX = -0.04;
      bodyYOffset = -0.08;
    } else if (st === 'yuji') {
      // Yuji: Bouncing high-guard boxing / Muay Thai fighting rhythm
      const bob = Math.sin(opts.animTime * 5.2);
      lArmX = -0.82 + bob * 0.06;
      rArmX = -0.96 - bob * 0.06;
      lArmZ = 0.16;
      rArmZ = -0.14;
      lForearmX = -1.35;
      rForearmX = -1.42;
      lLegX = -0.22;
      rLegX = 0.24;
      lShinX = 0.32;
      rShinX = 0.24;
      torsoX = 0.16;
      torsoY = -0.26 + bob * 0.05;
      headX = 0.06;
      bodyYOffset = Math.abs(bob) * 0.05;
    } else if (st === 'caster-float') {
      // Hovering mystic caster idle
      lArmX = -0.36 + breath;
      rArmX = -0.52 - breath;
      lArmZ = -0.22;
      rArmZ = 0.22;
      lForearmX = -0.78;
      rForearmX = -0.96;
      lLegX = -0.2;
      rLegX = 0.14;
      lShinX = 0.32;
      rShinX = 0.2;
      torsoX = -0.04;
      torsoY = -0.1;
      bodyYOffset = 0.22 + Math.sin(opts.animTime * 3.1) * 0.1;
    } else if (st === 'blade-swift' || st === 'blade-heavy' || st === 'spear-staff') {
      // Armed duelist stance framing right-hand blade/staff
      lArmX = -0.62 + breath;
      rArmX = st === 'blade-heavy' ? -0.45 - breath : -0.24 - breath;
      lArmZ = 0.12;
      rArmZ = st === 'blade-heavy' ? -0.24 : 0.22;
      lForearmX = -1.02;
      rForearmX = st === 'blade-heavy' ? -0.75 : -0.92;
      lLegX = -0.18;
      rLegX = 0.22;
      lShinX = 0.24;
      rShinX = 0.18;
      torsoX = 0.08;
      torsoY = -0.34;
      headX = 0.02;
    } else {
      lArmX = -0.58 + breath;
      rArmX = -0.34 - breath;
      lArmZ = -0.08;
      rArmZ = 0.08;
      lForearmX = -0.96;
      rForearmX = -1.12;
      lLegX = -0.14;
      rLegX = 0.16;
      lShinX = 0.2;
      rShinX = 0.16;
      torsoX = 0.06;
      torsoY = -0.2;
      headX = 0.03;
    }
  }

  rig.bodyGroup.position.y = dampRot(rig.bodyGroup.position.y, bodyYOffset, 0.38);
  rig.leftArm.rotation.x = dampRot(rig.leftArm.rotation.x, lArmX, 0.42);
  rig.leftArm.rotation.z = dampRot(rig.leftArm.rotation.z, lArmZ, 0.42);
  rig.rightArm.rotation.x = dampRot(rig.rightArm.rotation.x, rArmX, 0.42);
  rig.rightArm.rotation.z = dampRot(rig.rightArm.rotation.z, rArmZ, 0.42);
  rig.leftForearm.rotation.x = dampRot(rig.leftForearm.rotation.x, lForearmX, 0.42);
  rig.rightForearm.rotation.x = dampRot(rig.rightForearm.rotation.x, rForearmX, 0.42);
  rig.leftLeg.rotation.x = dampRot(rig.leftLeg.rotation.x, lLegX, 0.4);
  rig.rightLeg.rotation.x = dampRot(rig.rightLeg.rotation.x, rLegX, 0.4);
  rig.leftShin.rotation.x = dampRot(rig.leftShin.rotation.x, lShinX, 0.4);
  rig.rightShin.rotation.x = dampRot(rig.rightShin.rotation.x, rShinX, 0.4);
  rig.torso.rotation.x = dampRot(rig.torso.rotation.x, torsoX, 0.4);
  rig.torso.rotation.y = dampRot(rig.torso.rotation.y, torsoY, 0.4);
  rig.head.rotation.x = dampRot(rig.head.rotation.x, headX, 0.4);

  if (rig.nameSprite.visible) {
    const key = `${opts.name}|${Math.ceil(opts.hp)}|${opts.maxHp}|${opts.framed}|${opts.blocking}|${opts.awakened}`;
    if (key !== rig.lastHudKey) {
      rig.lastHudKey = key;
      const ctx = rig.nameCanvas.getContext('2d')!;
      ctx.clearRect(0, 0, 256, 68);
      ctx.fillStyle = 'rgba(9, 11, 16, 0.84)';
      ctx.fillRect(14, 6, 228, 56);
      ctx.strokeStyle = opts.awakened ? cfg.primaryColor : 'rgba(255,255,255,0.24)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 6, 228, 56);

      ctx.fillStyle = opts.isBot ? '#FBBF24' : '#F8FAFC';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${opts.name} (${cfg.name})`.slice(0, 21), 128, 28);

      const ratio = Math.max(0, Math.min(1, opts.hp / Math.max(1, opts.maxHp)));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(26, 40, 204, 12);
      ctx.fillStyle = ratio < 0.25 ? '#EF4444' : cfg.primaryColor;
      ctx.fillRect(26, 40, Math.round(204 * ratio), 12);
      rig.nameTex.needsUpdate = true;
    }
  }
}
