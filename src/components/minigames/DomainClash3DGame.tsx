import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Box, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import {
  CLASH_DIFFICULTIES,
  CLASH_FIGHTERS,
  ClashDifficultyId,
  ClashFighter,
} from './domainClashData';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'READY_TO_OPEN' | 'CLASHING' | 'WIN' | 'LOSE';

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

const TOTAL_FIGHTERS = CLASH_FIGHTERS.length;

function createCrackCanvasTex(colorHex: string): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;
  ctx.clearRect(0, 0, s, s);
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, s * 0.48);
  g.addColorStop(0, 'rgba(3,5,10,0.9)');
  g.addColorStop(0.45, 'rgba(10,14,24,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.48, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.sin(i * 4.7) * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    let px = cx;
    let py = cy;
    for (let k = 1; k <= 5; k++) {
      const ang = a + Math.sin(i * 3 + k * 2.1) * 0.26;
      px += Math.cos(ang) * 20;
      py += Math.sin(ang) * 20;
      ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.95)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function DomainClash3DGame({ scores, onUpdateScores }: Props) {
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [difficultyId, setDifficultyId] = useState<ClashDifficultyId>('normal');
  const [playerFighterId, setPlayerFighterId] = useState<string>('gojo');
  const [rivalIdx, setRivalIdx] = useState<number>(14);
  const [rushMode, setRushMode] = useState<boolean>(false);
  const [balance, setBalance] = useState(50);
  const [burstReady, setBurstReady] = useState(0);
  const [clicks, setClicks] = useState(0);
  const [winsRun, setWinsRun] = useState(0);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<Phase>('TITLE_MENU');
  const balRef = useRef(50);
  const burstRef = useRef(0);
  const diffRef = useRef<ClashDifficultyId>('normal');
  const rivalIdxRef = useRef(14);
  const playerIdRef = useRef('gojo');
  const rushRef = useRef(false);
  const shakeRef = useRef(0);
  const pulseEventRef = useRef<Array<{ color: string; x: number; scale: number; crack?: boolean }>>([]);
  const camYawRef = useRef(0);

  const getDiff = () => CLASH_DIFFICULTIES.find((d) => d.id === diffRef.current) ?? CLASH_DIFFICULTIES[1];
  const getPlayer = (): ClashFighter =>
    CLASH_FIGHTERS.find((f) => f.id === playerIdRef.current) ?? CLASH_FIGHTERS[13];
  const getRival = (): ClashFighter =>
    CLASH_FIGHTERS[rivalIdxRef.current] ?? CLASH_FIGHTERS[14];

  const recordWin = useCallback(() => {
    const cleared = rushRef.current ? rivalIdxRef.current + 1 : Math.max(1, scores.clash3dBestRival);
    const patch: Partial<MiniGameScores> = {};
    if (cleared > scores.clash3dBestRival) patch.clash3dBestRival = cleared;
    if (diffRef.current === 'special-grade' && scores.clash3dBestDiff !== 'special-grade') {
      patch.clash3dBestDiff = 'special-grade';
    } else if (!scores.clash3dBestDiff) {
      patch.clash3dBestDiff = diffRef.current;
    }
    if (Object.keys(patch).length > 0) {
      onUpdateScores(saveMiniGameScores(patch));
    }
  }, [onUpdateScores, scores.clash3dBestDiff, scores.clash3dBestRival]);

  const openDomain = useCallback(() => {
    if (phaseRef.current !== 'READY_TO_OPEN') return;
    phaseRef.current = 'CLASHING';
    setPhase('CLASHING');
    balRef.current = 50;
    burstRef.current = 0;
    setBalance(50);
    setBurstReady(0);
    setClicks(0);
    shakeRef.current = 1.2;
    const p = getPlayer();
    const r = getRival();
    pulseEventRef.current.push({ color: p.color, x: -3.5, scale: 12, crack: true });
    pulseEventRef.current.push({ color: r.color, x: 3.5, scale: 12, crack: true });
    arcadeSfx.transform();
  }, []);

  const pushBeam = useCallback(() => {
    if (phaseRef.current !== 'CLASHING') return;
    const diff = getDiff();
    const p = getPlayer();
    balRef.current = Math.min(100, balRef.current + diff.playerPush);
    burstRef.current = Math.min(100, burstRef.current + diff.burstGain);
    setClicks((c) => c + 1);
    setBalance(balRef.current);
    setBurstReady(burstRef.current);
    const seamX = THREE.MathUtils.lerp(-6, 6, balRef.current / 100);
    pulseEventRef.current.push({ color: p.color, x: seamX, scale: 5.5, crack: Math.random() < 0.3 });
    shakeRef.current = Math.max(shakeRef.current, 0.55);
    arcadeSfx.hit(false);

    if (balRef.current >= 100) {
      phaseRef.current = 'WIN';
      setPhase('WIN');
      setWinsRun((w) => w + 1);
      shakeRef.current = 1.45;
      pulseEventRef.current.push({ color: p.color, x: 0, scale: 18, crack: true });
      arcadeSfx.levelUp();
      recordWin();
    }
  }, [recordWin]);

  const fireBurst = useCallback(() => {
    if (phaseRef.current !== 'CLASHING' || burstRef.current < 100) return;
    const p = getPlayer();
    burstRef.current = 0;
    balRef.current = Math.min(100, balRef.current + 22);
    setBurstReady(0);
    setBalance(balRef.current);
    const seamX = THREE.MathUtils.lerp(-6, 6, balRef.current / 100);
    pulseEventRef.current.push({ color: p.accent, x: seamX, scale: 14, crack: true });
    shakeRef.current = 1.3;
    arcadeSfx.beamFire();
    if (balRef.current >= 100) {
      phaseRef.current = 'WIN';
      setPhase('WIN');
      setWinsRun((w) => w + 1);
      recordWin();
      arcadeSfx.levelUp();
    }
  }, [recordWin]);

  const startStage = useCallback((idx: number, isRush: boolean) => {
    rushRef.current = isRush;
    setRushMode(isRush);
    rivalIdxRef.current = idx;
    setRivalIdx(idx);
    diffRef.current = difficultyId;
    playerIdRef.current = playerFighterId;
    balRef.current = 50;
    burstRef.current = 0;
    shakeRef.current = 0;
    pulseEventRef.current = [];
    setBalance(50);
    setBurstReady(0);
    setClicks(0);
    phaseRef.current = 'READY_TO_OPEN';
    setPhase('READY_TO_OPEN');
  }, [difficultyId, playerFighterId]);

  useEffect(() => {
    diffRef.current = difficultyId;
  }, [difficultyId]);
  useEffect(() => {
    playerIdRef.current = playerFighterId;
  }, [playerFighterId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyR' && phaseRef.current === 'READY_TO_OPEN') {
        e.preventDefault();
        openDomain();
      } else if (e.code === 'Space') {
        if (phaseRef.current === 'CLASHING') {
          e.preventDefault();
          pushBeam();
        } else if (phaseRef.current === 'READY_TO_OPEN') {
          e.preventDefault();
          openDomain();
        }
      } else if (e.code === 'KeyE' && phaseRef.current === 'CLASHING') {
        e.preventDefault();
        fireBurst();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fireBurst, openDomain, pushBeam]);

  // Three.js 3D Arena
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 420);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060912);
    scene.fog = new THREE.FogExp2(0x060912, 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(56, (container.clientWidth || 800) / Math.max(1, container.clientHeight || 420), 0.1, 160);
    camera.position.set(0, 6.2, 16.5);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.75);
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(10, 18, 12);
    scene.add(hemi, key);

    // Arena floor with grid texture
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 512;
    floorCanvas.height = 512;
    const fctx = floorCanvas.getContext('2d')!;
    fctx.fillStyle = '#0c1220';
    fctx.fillRect(0, 0, 512, 512);
    fctx.strokeStyle = '#1e293b';
    fctx.lineWidth = 4;
    for (let i = 0; i <= 512; i += 64) {
      fctx.beginPath(); fctx.moveTo(i, 0); fctx.lineTo(i, 512); fctx.stroke();
      fctx.beginPath(); fctx.moveTo(0, i); fctx.lineTo(512, i); fctx.stroke();
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.colorSpace = THREE.SRGBColorSpace;
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(6, 6);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(34, 48),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.18 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Procedural ground crack decal mesh pool
    const crackDecalGeo = new THREE.PlaneGeometry(1, 1);
    crackDecalGeo.rotateX(-Math.PI / 2);
    const decals: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; tex: THREE.CanvasTexture; life: number }> = [];

    // Left & Right 3D Domain Domes
    const leftDomeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rightDomeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const domeGeo = new THREE.SphereGeometry(1, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const leftDome = new THREE.Mesh(domeGeo, leftDomeMat);
    const rightDome = new THREE.Mesh(domeGeo, rightDomeMat);
    leftDome.position.set(-6.5, 0, 0);
    rightDome.position.set(6.5, 0, 0);
    scene.add(leftDome, rightDome);

    // Clash core sphere + spinning rings at seam
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    const clashCore = new THREE.Mesh(new THREE.SphereGeometry(1.05, 18, 14), coreMat);
    clashCore.position.set(0, 2.2, 0);
    const ringMatA = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const ringMatB = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.14, 10, 32), ringMatA);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 10, 32), ringMatB);
    clashCore.add(ringA, ringB);
    scene.add(clashCore);

    // Stylized 3D Fighters on both sides
    const buildStandee = (x: number, facing: number) => {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.2 });
      const glowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.4 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.5, 0.55), bodyMat);
      torso.position.y = 1.85;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshStandardMaterial({ color: 0xf1f5f9 }));
      head.position.y = 3.0;
      const aura = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 24), glowMat);
      aura.rotation.x = Math.PI / 2;
      aura.position.y = 0.08;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 0.28), glowMat);
      arm.position.set(facing * 0.9, 2.0, 0);
      g.add(torso, head, aura, arm);
      g.position.set(x, 0, 0);
      scene.add(g);
      return { g, glowMat };
    };
    const leftFighter = buildStandee(-8.5, 1);
    const rightFighter = buildStandee(8.5, -1);

    // Dynamic shockwave ring pool
    const waves: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; maxScale: number }> = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.22, 0);
    const sparks: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; vx: number; vy: number; vz: number; life: number }> = [];

    const spawnPulse3D = (colorHex: string, x: number, maxScale: number, withCrack?: boolean) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.0, 28), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.14, 0);
      scene.add(ring);
      waves.push({ mesh: ring, mat, life: 0.65, maxScale });

      for (let i = 0; i < 8; i++) {
        const sm = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? colorHex : '#ffffff', transparent: true, opacity: 1 });
        const m = new THREE.Mesh(sparkGeo, sm);
        m.position.set(x, 2.0, 0);
        scene.add(m);
        const ang = Math.random() * Math.PI * 2;
        const spd = 6 + Math.random() * 10;
        sparks.push({ mesh: m, mat: sm, vx: Math.cos(ang) * spd, vy: 2 + Math.random() * 7, vz: Math.sin(ang) * spd, life: 0.55 });
      }

      if (withCrack) {
        if (decals.length >= 8) {
          const old = decals.shift()!;
          scene.remove(old.mesh);
          old.tex.dispose();
          old.mat.dispose();
        }
        const tex = createCrackCanvasTex(colorHex);
        const dmat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const dm = new THREE.Mesh(crackDecalGeo, dmat);
        dm.position.set(x, 0.05, 0);
        dm.scale.setScalar(Math.max(4.5, maxScale * 0.85));
        dm.rotation.y = Math.random() * Math.PI * 2;
        scene.add(dm);
        decals.push({ mesh: dm, mat: dmat, tex, life: 8 });
      }
    };

    // Drag-to-orbit camera on both desktop mouse and mobile touch
    const domEl = renderer.domElement;
    domEl.style.touchAction = 'none';
    let dragging = false;
    let lastX = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      camYawRef.current = THREE.MathUtils.clamp(camYawRef.current - dx * 0.008, -1.1, 1.1);
    };
    const onUp = () => { dragging = false; };
    domEl.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = Math.max(1, container.clientHeight || 420);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const ctx2 = renderer.getContext() as WebGL2RenderingContext;
      const sync = ctx2.fenceSync(ctx2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) { frameId = window.setTimeout(cb, 16) as unknown as number; return; }
      ctx2.flush();
      const poll = () => {
        if (disposed) { ctx2.deleteSync(sync); return; }
        const status = ctx2.clientWaitSync(sync, 0, 0);
        if (status === ctx2.TIMEOUT_EXPIRED) {
          frameId = window.setTimeout(poll, 4) as unknown as number;
        } else {
          ctx2.deleteSync(sync);
          cb();
        }
      };
      frameId = window.setTimeout(poll, 0) as unknown as number;
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;

      const p = getPlayer();
      const r = getRival();
      const diff = getDiff();

      if (phaseRef.current === 'CLASHING') {
        const enemyPush = r.power * diff.enemyMult * (dt * 30);
        balRef.current = Math.max(0, balRef.current - enemyPush);
        setBalance(balRef.current);
        if (balRef.current <= 0) {
          phaseRef.current = 'LOSE';
          setPhase('LOSE');
          shakeRef.current = 1.4;
          pulseEventRef.current.push({ color: r.color, x: 0, scale: 18, crack: true });
          arcadeSfx.fail();
        }
      }

      // Consume queued shockwave/crack events
      while (pulseEventRef.current.length > 0) {
        const ev = pulseEventRef.current.shift()!;
        spawnPulse3D(ev.color, ev.x, ev.scale, ev.crack);
      }

      // Sync colors & scales
      const ratio = balRef.current / 100;
      const seamX = THREE.MathUtils.lerp(-6, 6, ratio);
      leftDomeMat.color.set(p.color);
      leftDomeMat.emissive.set(p.color);
      rightDomeMat.color.set(r.color);
      rightDomeMat.emissive.set(r.color);
      leftFighter.glowMat.color.set(p.color);
      leftFighter.glowMat.emissive.set(p.color);
      rightFighter.glowMat.color.set(r.color);
      rightFighter.glowMat.emissive.set(r.color);
      ringMatA.color.set(p.color);
      ringMatB.color.set(r.color);

      const showDomes = phaseRef.current !== 'READY_TO_OPEN' && phaseRef.current !== 'TITLE_MENU';
      leftDome.visible = showDomes;
      rightDome.visible = showDomes;
      clashCore.visible = phaseRef.current === 'CLASHING';

      const targetL = THREE.MathUtils.lerp(2.5, 11.5, ratio);
      const targetR = THREE.MathUtils.lerp(11.5, 2.5, ratio);
      leftDome.scale.setScalar(THREE.MathUtils.damp(leftDome.scale.x, targetL, 8, dt));
      rightDome.scale.setScalar(THREE.MathUtils.damp(rightDome.scale.x, targetR, 8, dt));

      clashCore.position.x = THREE.MathUtils.damp(clashCore.position.x, seamX, 14, dt);
      const pulse = 1 + Math.sin(t * 20) * 0.14;
      clashCore.scale.setScalar(pulse);
      ringA.rotation.x += dt * 4;
      ringA.rotation.y += dt * 2.5;
      ringB.rotation.z -= dt * 5;

      // Update waves, sparks, decals
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i];
        w.life -= dt;
        const frac = 1 - Math.max(0, w.life) / 0.65;
        w.mesh.scale.setScalar(0.8 + frac * w.maxScale);
        w.mat.opacity = 0.95 * (1 - frac);
        if (w.life <= 0) {
          scene.remove(w.mesh);
          w.mesh.geometry.dispose();
          w.mat.dispose();
          waves.splice(i, 1);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        sp.vy -= 18 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.mat.opacity = Math.max(0, sp.life / 0.55);
        if (sp.life <= 0) {
          scene.remove(sp.mesh);
          sp.mat.dispose();
          sparks.splice(i, 1);
        }
      }
      for (let i = decals.length - 1; i >= 0; i--) {
        const d = decals[i];
        d.life -= dt;
        d.mat.opacity = d.life < 2 ? (d.life / 2) * 0.95 : 0.95;
        if (d.life <= 0) {
          scene.remove(d.mesh);
          d.tex.dispose();
          d.mat.dispose();
          decals.splice(i, 1);
        }
      }

      // Orbit + squared-trauma shake
      const yaw = camYawRef.current + Math.sin(t * 0.35) * 0.08;
      let cx = Math.sin(yaw) * 16.5;
      let cy = 6.2;
      let cz = Math.cos(yaw) * 16.5;
      if (shakeRef.current > 0.005) {
        const sq = shakeRef.current * shakeRef.current;
        cx += (Math.random() - 0.5) * sq * 1.4;
        cy += (Math.random() - 0.5) * sq * 1.1;
        cz += (Math.random() - 0.5) * sq * 0.6;
        shakeRef.current = Math.max(0, shakeRef.current - dt * 2.2);
      }
      camera.position.set(cx, cy, cz);
      camera.lookAt(0, 2.2, 0);

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      domEl.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      for (const d of decals) { d.tex.dispose(); d.mat.dispose(); }
      envTex.dispose();
      floorTex.dispose();
      renderer.dispose();
      if (domEl.parentNode === container) container.removeChild(domEl);
    };
  }, []);

  const player = getPlayer();
  const rival = getRival();
  const diff = CLASH_DIFFICULTIES.find((d) => d.id === difficultyId) ?? CLASH_DIFFICULTIES[1];

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
          <span style={{ color: player.color }} className="font-black">YOU: {player.name}</span>
          <span className="text-slate-500">VS</span>
          <span style={{ color: rival.color }} className="font-black">
            {rushMode ? `${rivalIdx + 1}/${TOTAL_FIGHTERS} ` : ''}
            {rival.name}
          </span>
          <span className="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950" style={{ backgroundColor: diff.color }}>
            {diff.short}
          </span>
          <span className="text-slate-400">SURGES <strong className="text-sky-300">{clicks}</strong></span>
        </div>
        <div className="flex items-center gap-3 font-mono-tabular text-slate-400">
          {phase !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={() => { phaseRef.current = 'TITLE_MENU'; setPhase('TITLE_MENU'); }}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              Change Fighter / Mode
            </button>
          )}
          <span>BEST <strong className="text-amber-300">{scores.clash3dBestRival}/{TOTAL_FIGHTERS}</strong></span>
        </div>
      </div>

      <div
        onPointerDown={() => {
          if (phaseRef.current === 'CLASHING') pushBeam();
        }}
        className="relative flex flex-1 min-h-[430px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 select-none"
      >
        <div ref={mountRef} className="h-full min-h-[430px] w-full flex-1" />

        {(phase === 'READY_TO_OPEN' || phase === 'CLASHING') && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-col items-center gap-1.5 px-4">
            <div className="flex w-full max-w-2xl justify-between text-[11px] font-black uppercase tracking-wider">
              <span style={{ color: player.color }}>{player.domainName} ({Math.round(balance)}%)</span>
              <span style={{ color: rival.color }}>{rival.domainName} ({Math.round(100 - balance)}%)</span>
            </div>
            <div className="relative h-5 w-full max-w-2xl overflow-hidden rounded-full border border-white/30 bg-slate-950/90">
              <div className="h-full transition-[width] duration-75" style={{ width: `${balance}%`, backgroundColor: player.color }} />
              <div className="absolute inset-y-0 right-0 transition-[width] duration-75" style={{ width: `${100 - balance}%`, backgroundColor: rival.color }} />
              <div className="absolute inset-y-0 w-2 -translate-x-1/2 bg-white shadow-[0_0_16px_#ffffff]" style={{ left: `${balance}%` }} />
            </div>
          </div>
        )}

        {phase === 'READY_TO_OPEN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/50 p-5 text-center">
            <div className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: rival.color }}>
              {rival.name} is expanding {rival.domainName}!
            </div>
            <button
              type="button"
              onPointerDown={(e) => { e.stopPropagation(); openDomain(); }}
              className="flex items-center gap-2 rounded-2xl border-2 border-white px-8 py-4 font-display text-2xl font-black text-slate-950 shadow-2xl active:scale-95 cursor-pointer"
              style={{ backgroundColor: player.color }}
            >
              <Sparkles className="h-6 w-6" />
              PRESS [R] TO SPAWN 3D DOMAIN
            </button>
            <p className="text-xs font-bold text-slate-200">
              Drag to turn camera · Mash <strong className="text-white">SPACE</strong> or <strong className="text-white">TAP SCREEN</strong> to clash!
            </p>
          </div>
        )}

        {phase === 'CLASHING' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-wrap items-center justify-center gap-2.5 px-3">
            <div className="rounded-xl border border-white/25 bg-slate-950/85 px-4 py-2 text-xs font-black text-white">
              TAP SCREEN / MASH [SPACE] · DRAG TO TURN
            </div>
            <button
              type="button"
              disabled={burstReady < 100}
              onPointerDown={(e) => { e.stopPropagation(); fireBurst(); }}
              className={`pointer-events-auto flex items-center gap-1.5 rounded-xl border-2 px-5 py-2 text-xs font-black transition-all cursor-pointer ${
                burstReady >= 100
                  ? 'border-amber-200 bg-amber-400 text-slate-950 animate-pulse'
                  : 'border-slate-700 bg-slate-900/90 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Zap className="h-4 w-4" />
              [E] BURST {Math.round(burstReady)}%
            </button>
          </div>
        )}

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col gap-3 overflow-y-auto bg-slate-950/92 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
                  <Box className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-black text-white leading-none">
                    DOMAIN CLASH 3D ({TOTAL_FIGHTERS} FIGHTERS)
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Press <strong className="text-white">[R]</strong> to spawn your 3D Domain, drag to orbit, and mash <strong className="text-white">Space / Tap</strong> to shatter your rival!
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {CLASH_DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficultyId(d.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-black transition-all cursor-pointer ${
                      difficultyId === d.id
                        ? 'border-white text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                    style={difficultyId === d.id ? { backgroundColor: d.color } : undefined}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-sky-300">
                1. Pick Your Fighter
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
                {CLASH_FIGHTERS.map((f) => {
                  const active = playerFighterId === f.id;
                  return (
                    <button
                      key={`p3-${f.id}`}
                      type="button"
                      onClick={() => setPlayerFighterId(f.id)}
                      className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-black transition-all cursor-pointer ${
                        active ? 'border-white text-slate-950 shadow-md' : 'border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-600'
                      }`}
                      style={active ? { backgroundColor: f.color } : undefined}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-rose-300">
                2. Pick Rival To Clash ({TOTAL_FIGHTERS} Opponents)
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
                {CLASH_FIGHTERS.map((f, idx) => {
                  const active = rivalIdx === idx;
                  return (
                    <button
                      key={`r3-${f.id}`}
                      type="button"
                      onClick={() => setRivalIdx(idx)}
                      className={`flex flex-col rounded-lg border px-2.5 py-1.5 text-left transition-all cursor-pointer ${
                        active ? 'border-white bg-slate-800 ring-1 ring-white/60' : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                      }`}
                    >
                      <span className="text-[11px] font-black" style={{ color: f.color }}>{f.name}</span>
                      <span className="truncate text-[9px] text-slate-400">{f.domainName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => startStage(rivalIdx, false)}
                className="rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                3D Clash vs {CLASH_FIGHTERS[rivalIdx].name}
              </button>
              <button
                type="button"
                onClick={() => { setWinsRun(0); startStage(0, true); }}
                className="flex items-center gap-1.5 rounded-xl bg-rose-500 px-6 py-2.5 text-sm font-black text-white hover:bg-rose-400 cursor-pointer"
              >
                <Trophy className="h-4 w-4" />
                {TOTAL_FIGHTERS}-Rival 3D Rush
              </button>
            </div>
          </div>
        )}

        {phase === 'WIN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-6 text-center">
            <div className="text-xs font-black tracking-widest text-emerald-400 uppercase">3D Barrier Shattered! ({diff.label})</div>
            <div className="font-display text-4xl font-black text-white">YOU BEAT {rival.name.toUpperCase()}</div>
            <div className="text-xs text-slate-300">{player.domainName} crushed {rival.domainName} · Run Wins: {winsRun}</div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startStage((rivalIdx + 1) % TOTAL_FIGHTERS, rushMode && rivalIdx < TOTAL_FIGHTERS - 1)}
                className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                Next Rival: {CLASH_FIGHTERS[(rivalIdx + 1) % TOTAL_FIGHTERS].name}
              </button>
              <button
                type="button"
                onClick={() => startStage(rivalIdx, rushMode)}
                className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-black text-white hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> Rematch
              </button>
            </div>
          </div>
        )}

        {phase === 'LOSE' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-6 text-center">
            <div className="text-xs font-black tracking-widest text-rose-400 uppercase">Domain Overwhelmed</div>
            <div className="font-display text-4xl font-black text-white">{rival.name} Won</div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startStage(rivalIdx, rushMode)}
                className="flex items-center gap-2 rounded-xl bg-rose-500 px-6 py-2.5 text-sm font-black text-white hover:bg-rose-400 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> Rematch
              </button>
              <button
                type="button"
                onClick={() => { phaseRef.current = 'TITLE_MENU'; setPhase('TITLE_MENU'); }}
                className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-black text-white hover:bg-slate-700 cursor-pointer"
              >
                Change Mode / Rival
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
