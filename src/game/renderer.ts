import { CHARACTERS } from './characters';
import { ARENA_HEIGHT, ARENA_WIDTH, GameEngine, GROUND_Y, STAGE_LEFT, STAGE_RIGHT } from './engine';
import {
  drawSignatureAnimationBack,
  drawSignatureAnimationFront,
  getSignaturePoseOffsets,
  getSignatureProgress,
  isSignatureAnimating,
} from './signatureAnimations';
import { getAuraProfile, fluidComboCurve, slashSmearIntensity } from './combatChoreography';
import { CustomMapDef, CustomMapProp } from './customStore';
import { drawCustomSureHitStrokes } from '../components/CustomSureHitPainter';
import { CharacterConfig, FighterState } from './types';

let chromaBaseCanvas: HTMLCanvasElement | null = null;
let chromaRedCanvas: HTMLCanvasElement | null = null;
let chromaCyanCanvas: HTMLCanvasElement | null = null;

function getChromaBuffers() {
  if (typeof document === 'undefined') return null;
  if (!chromaBaseCanvas) {
    const w = 640;
    const h = 360;
    chromaBaseCanvas = document.createElement('canvas');
    chromaBaseCanvas.width = w;
    chromaBaseCanvas.height = h;
    chromaRedCanvas = document.createElement('canvas');
    chromaRedCanvas.width = w;
    chromaRedCanvas.height = h;
    chromaCyanCanvas = document.createElement('canvas');
    chromaCyanCanvas.width = w;
    chromaCyanCanvas.height = h;
  }
  return { base: chromaBaseCanvas, red: chromaRedCanvas!, cyan: chromaCyanCanvas! };
}

function applyChromaticAberration2D(ctx: CanvasRenderingContext2D, amount: number, time: number) {
  if (amount <= 0.16) return;
  const bufs = getChromaBuffers();
  if (!bufs) return;
  const cw = bufs.base.width;
  const ch = bufs.base.height;
  const baseCtx = bufs.base.getContext('2d');
  const redCtx = bufs.red.getContext('2d');
  const cyanCtx = bufs.cyan.getContext('2d');
  if (!baseCtx || !redCtx || !cyanCtx) return;

  baseCtx.clearRect(0, 0, cw, ch);
  baseCtx.drawImage(ctx.canvas, 0, 0, cw, ch);

  redCtx.globalCompositeOperation = 'source-over';
  redCtx.clearRect(0, 0, cw, ch);
  redCtx.drawImage(bufs.base, 0, 0);
  redCtx.globalCompositeOperation = 'multiply';
  redCtx.fillStyle = '#FF2244';
  redCtx.fillRect(0, 0, cw, ch);

  cyanCtx.globalCompositeOperation = 'source-over';
  cyanCtx.clearRect(0, 0, cw, ch);
  cyanCtx.drawImage(bufs.base, 0, 0);
  cyanCtx.globalCompositeOperation = 'multiply';
  cyanCtx.fillStyle = '#00E5FF';
  cyanCtx.fillRect(0, 0, cw, ch);

  const shiftX = Math.min(24, amount * 13.5) * (1 + Math.sin(time * 38) * 0.1);
  const shiftY = Math.min(8, amount * 3.5);
  const radialScale = 1 + Math.min(0.035, amount * 0.018);
  const sw = ARENA_WIDTH * radialScale;
  const sh = ARENA_HEIGHT * radialScale;
  const ox = (ARENA_WIDTH - sw) * 0.5;
  const oy = (ARENA_HEIGHT - sh) * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = Math.min(0.5, 0.12 + amount * 0.3);
  ctx.drawImage(bufs.red, ox - shiftX, oy - shiftY, sw, sh);
  ctx.drawImage(bufs.cyan, ox + shiftX, oy + shiftY, sw, sh);
  ctx.restore();
}

export function renderArena(ctx: CanvasRenderingContext2D, engine: GameEngine, bgImage: HTMLImageElement | null) {
  ctx.save();

  if (engine.shakeAmount > 0.2) {
    const norm = Math.min(1.8, engine.shakeAmount / 18);
    const sq = norm * norm;
    const t = engine.shakeTime * 54;
    const sx =
      (Math.sin(t) * 0.58 + (Math.random() - 0.5) * 0.84) * engine.shakeAmount * 1.15 + engine.shakeDirX * norm;
    const sy =
      (Math.cos(t * 1.17) * 0.58 + (Math.random() - 0.5) * 0.84) * engine.shakeAmount * 1.05 + engine.shakeDirY * norm;
    const rot = Math.sin(t * 0.82) * sq * 0.022;
    const zoom = 1 + sq * 0.028;
    ctx.translate(ARENA_WIDTH / 2 + sx, ARENA_HEIGHT / 2 + sy);
    ctx.rotate(rot);
    ctx.scale(zoom, zoom);
    ctx.translate(-ARENA_WIDTH / 2, -ARENA_HEIGHT / 2);
  }

  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  if (engine.customMap) {
    drawCustomMapBackground(ctx, engine, engine.customMap);
  } else if (bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
    ctx.globalAlpha = engine.domainActive?.hasBarrier ? 0.22 : 0.62;
    ctx.drawImage(bgImage, 0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    ctx.globalAlpha = 1;
  }

  if (engine.domainClash) {
    drawDomainClash(ctx, engine);
  } else if (engine.domainActive) {
    drawDomainEnvironment(ctx, engine);
  } else if (!engine.customMap) {
    const grad = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
    grad.addColorStop(0, 'rgba(9, 11, 16, 0.25)');
    grad.addColorStop(0.75, 'rgba(9, 11, 16, 0.55)');
    grad.addColorStop(1, 'rgba(9, 11, 16, 0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  }

  if (!engine.domainClash) {
    if (engine.p1.awakened && (!engine.domainActive || engine.domainActive.owner !== 'p1')) {
      drawAwakeningStageAura(ctx, engine, engine.p1);
    }
    if (engine.p2.awakened && (!engine.domainActive || engine.domainActive.owner !== 'p2')) {
      drawAwakeningStageAura(ctx, engine, engine.p2);
    }
  }

  drawStageFloor(ctx, engine);
  drawAfterimages(ctx, engine.p1);
  drawAfterimages(ctx, engine.p2);
  const p2InVoid =
    (engine.domainActive?.characterId === 'gojo' || engine.domainActive?.customVisual === 'void') &&
    engine.domainActive.owner !== 'p2' &&
    engine.p2.characterId !== 'toji' &&
    !engine.domainClash;
  const p1InVoid =
    (engine.domainActive?.characterId === 'gojo' || engine.domainActive?.customVisual === 'void') &&
    engine.domainActive.owner !== 'p1' &&
    engine.p1.characterId !== 'toji' &&
    !engine.domainClash;
  drawFighter(ctx, engine.p2, p2InVoid, engine.getFighterConfig(engine.p2));
  drawFighter(ctx, engine.p1, p1InVoid, engine.getFighterConfig(engine.p1));

  // Render Meguna's summoned Merged Beast Agito!
  for (const mf of [engine.p2, engine.p1]) {
    if (mf.characterId === 'meguna' && (mf.agitoTimer ?? 0) > 0) {
      const ax = mf.agitoX ?? mf.x - mf.facing * 72;
      const ay = mf.agitoY ?? mf.y;
      const af = mf.agitoFacing ?? mf.facing;
      const t = mf.animTime;
      const wingFlap = Math.sin(t * 7.5) * 14;
      const lunge = (mf.agitoAtkCd ?? 0) > 1.2 ? 18 : 0;
      ctx.save();
      ctx.translate(ax + af * lunge, ay);
      ctx.scale(af, 1);

      // Shadow ground pool
      ctx.fillStyle = 'rgba(15, 5, 30, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 46, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Lightning aura behind Agito
      const aura = ctx.createRadialGradient(0, -56, 8, 0, -56, 68);
      aura.addColorStop(0, 'rgba(250, 204, 21, 0.35)');
      aura.addColorStop(0.55, 'rgba(168, 85, 247, 0.25)');
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -56, 68, 0, Math.PI * 2);
      ctx.fill();

      // Great Serpent tail curling behind
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, -28);
      ctx.bezierCurveTo(-48, -18, -62, -64 + Math.sin(t * 6) * 8, -44, -84 + Math.cos(t * 5) * 6);
      ctx.stroke();
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Sweeping Nue wings
      ctx.fillStyle = '#0F0A1F';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -66);
      ctx.lineTo(-68, -112 + wingFlap);
      ctx.lineTo(-54, -68 + wingFlap * 0.5);
      ctx.lineTo(-34, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4, -70);
      ctx.lineTo(-42, -126 - wingFlap * 0.4);
      ctx.lineTo(-22, -78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Muscular chimera torso + armored legs
      ctx.fillStyle = '#140C28';
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-20, -78, 38, 46, 12);
      ctx.fill();
      ctx.stroke();
      // Legs
      ctx.fillStyle = '#0B0617';
      ctx.fillRect(-16, -34, 11, 34);
      ctx.fillRect(6, -34, 11, 34);

      // Electric claw arm lunging forward
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(14, -66);
      ctx.lineTo(38, -56 + Math.sin(t * 10) * 4);
      ctx.lineTo(50, -48);
      ctx.stroke();
      ctx.fillStyle = '#E9D5FF';
      ctx.beginPath();
      ctx.arc(46, -50, 6, 0, Math.PI * 2);
      ctx.fill();

      // Round Deer + Nue chimeric horned skull head
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#3B0764';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -108, 28, 30, 9);
      ctx.fill();
      ctx.stroke();

      // Antlers
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-4, -106);
      ctx.lineTo(-18, -134);
      ctx.moveTo(-11, -120);
      ctx.lineTo(-24, -124);
      ctx.moveTo(8, -106);
      ctx.lineTo(24, -136);
      ctx.moveTo(15, -122);
      ctx.lineTo(30, -126);
      ctx.stroke();

      // Glowing amber lightning eyes
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(6, -96, 4.2, 0, Math.PI * 2);
      ctx.arc(-2, -96, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Crackling electric bolts around body
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6;
      for (let b = 0; b < 3; b++) {
        const ang = t * 8 + b * 2.1;
        const bx = Math.cos(ang) * 30;
        const by = -62 + Math.sin(ang) * 26;
        ctx.beginPath();
        ctx.moveTo(bx - 6, by - 4);
        ctx.lineTo(bx + 2, by + 1);
        ctx.lineTo(bx + 8, by - 6);
        ctx.stroke();
      }
      ctx.restore();

      // Nameplate
      ctx.save();
      ctx.fillStyle = '#FACC15';
      ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`BEAST AGITO · ${Math.ceil(mf.agitoTimer ?? 0)}S`, ax, ay - 144);
      ctx.restore();
    }
  }

  // Render active Naruto Shadow Clones!
  if (engine.shadowClones.length > 0) {
    const narutoBaseCfg = CHARACTERS.naruto;
    for (const c of engine.shadowClones) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.92, Math.max(0.25, c.life / 2));
      const fakeFighter: FighterState = {
        ...engine.p1,
        slot: c.ownerSlot,
        characterId: 'naruto',
        x: c.x,
        y: c.y,
        vx: c.vx,
        vy: c.vy,
        facing: c.facing,
        awakened: c.kurama,
        superAwakened: false,
        activeAction: c.attackCd > 0.55 ? { type: 'm1', elapsed: 0.08, windup: 0.04, duration: 0.2, hasHit: true, multiHitCount: 0 } : null,
        afterimages: [],
        animTime: c.animTime,
      };
      drawFighter(ctx, fakeFighter, false, narutoBaseCfg);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = c.kurama ? '#FDE047' : '#CBD5E1';
      ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.kurama ? 'KURAMA CLONE' : 'CLONE', c.x, c.y - 108);
      ctx.restore();
    }
  }

  for (const p of engine.projectiles) {
    drawProjectileJJS(ctx, engine, p);
  }

  for (const d of engine.debris) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.globalAlpha = Math.min(1, d.life * 2);
    ctx.fillStyle = d.color;
    ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
    ctx.restore();
  }

  // Render player hand-drawn custom Domain Sure-Hit effects!
  for (const vis of engine.customSureHitVisuals) {
    if (!vis.frames.length) continue;
    const progress = 1 - Math.max(0, vis.life / Math.max(0.01, vis.maxLife));
    const frameIdx = Math.min(vis.frames.length - 1, Math.floor(progress * vis.frames.length));
    const sc = vis.scaleStart + (vis.scaleEnd - vis.scaleStart) * progress;
    ctx.save();
    ctx.globalAlpha = progress < 0.72 ? 1 : Math.max(0, (1 - progress) / 0.28);
    ctx.translate(vis.x, vis.y);
    ctx.rotate(vis.rot);
    ctx.scale(sc, sc);
    drawCustomSureHitStrokes(ctx, vis.frames[frameIdx], 78);
    ctx.restore();
  }

  for (const pt of engine.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (pt.shape === 'ring') {
      const progress = 1 - alpha;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3 * alpha + 1;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.35 + progress * 0.85), 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === 'slash') {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle || 0);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, pt.size * 0.28, pt.size * 0.9, -Math.PI * 0.72, -Math.PI * 0.28);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, pt.size * 0.26, pt.size * 0.85, -Math.PI * 0.68, -Math.PI * 0.32);
      ctx.stroke();
    } else if (pt.shape === 'spark') {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha + 1.2, 0, Math.PI * 2);
      ctx.fill();
      if (pt.size > 4) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pt.x - pt.size * 2.2, pt.y - pt.size * 1.1);
        ctx.lineTo(pt.x, pt.y);
        ctx.lineTo(pt.x + pt.size * 2.2, pt.y + pt.size * 1.1);
        ctx.stroke();
      }
    } else if (pt.shape === 'cut-line') {
      const ex = pt.endX ?? pt.x + 56;
      const ey = pt.endY ?? pt.y + 56;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size + 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, pt.size * 0.45);
      ctx.stroke();
    } else if (pt.shape === 'lightning') {
      const ex = pt.endX ?? pt.x;
      const ey = pt.endY ?? pt.y + 90;
      const steps = 5;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size + 1.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const jx = (Math.sin(engine.matchTimer * 70 + s * 3.1 + pt.x) * 18);
        const jy = (Math.cos(engine.matchTimer * 60 + s * 2.7 + pt.y) * 12);
        ctx.lineTo(pt.x + (ex - pt.x) * t + jx, pt.y + (ey - pt.y) * t + jy);
      }
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = pt.color === '#09090B' ? '#EF4444' : '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (pt.shape === 'glass-crack') {
      const ex = pt.endX ?? pt.x + 52;
      const ey = pt.endY ?? pt.y - 38;
      const mx = (pt.x + ex) * 0.5 + 10;
      const my = (pt.y + ey) * 0.5 - 12;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.moveTo(mx, my);
      ctx.lineTo(mx - 14, my + 18);
      ctx.stroke();
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (pt.shape === 'cross-slash') {
      const r = pt.size;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle || 0);
      for (const a of [-0.65, 0.65]) {
        ctx.save();
        ctx.rotate(a);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.78, 0);
        ctx.lineTo(r * 0.78, 0);
        ctx.stroke();
        ctx.restore();
      }
    } else if (pt.shape === 'manga-frame') {
      const w = pt.size * 1.45;
      const h = pt.size * 1.95;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle || 0);
      ctx.fillStyle = `${pt.color}18`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
    } else if (pt.shape === 'ratio-line') {
      const len = pt.size;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle || -0.25);
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      for (let t = -4; t <= 5; t++) {
        const tx = (t / 5) * len * 0.85;
        ctx.strokeStyle = t === 2 ? '#EF4444' : '#FEF08A';
        ctx.lineWidth = t === 2 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(tx, -6);
        ctx.lineTo(tx, 6);
        ctx.stroke();
      }
      const rx = (2 / 5) * len * 0.85;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(rx, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'ice-crystal') {
      const r = pt.size;
      ctx.translate(pt.x, pt.y);
      ctx.rotate((pt.angle || 0) + (1 - alpha) * 2.5);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.4;
      for (let b = 0; b < 3; b++) {
        const a = (b * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -r, Math.sin(a) * -r);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'feather') {
      ctx.translate(pt.x, pt.y);
      ctx.rotate((pt.angle || 0) + Math.sin(pt.life * 16) * 0.5);
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size * 1.15, pt.size * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (pt.shape === 'kanji-stamp' && pt.text) {
      const pop = 1 + Math.sin(Math.min(1, (1 - alpha) * 3) * Math.PI) * 0.32;
      ctx.translate(pt.x, pt.y);
      ctx.scale(pop, pop);
      ctx.font = `900 ${Math.round(pt.size)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#09090B';
      ctx.strokeText(pt.text, 0, 0);
      ctx.fillStyle = pt.color;
      ctx.fillText(pt.text, 0, 0);
    } else if (pt.shape === 'pillar') {
      const w = pt.size * (0.75 + alpha * 0.55);
      const pGrad = ctx.createLinearGradient(pt.x - w, 0, pt.x + w, 0);
      pGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
      pGrad.addColorStop(0.25, 'rgba(249, 115, 22, 0.85)');
      pGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.96)');
      pGrad.addColorStop(0.75, 'rgba(249, 115, 22, 0.85)');
      pGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pt.x - w, 0, w * 2, GROUND_Y);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3;
      for (let r = 0; r < 4; r++) {
        const ry = GROUND_Y - 55 - r * 115 - (1 - alpha) * 80;
        ctx.beginPath();
        ctx.ellipse(pt.x, ry, w * (0.65 + r * 0.08), 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (pt.shape === 'text' && pt.text) {
      ctx.font = '800 17px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(pt.text, pt.x, pt.y);
      ctx.fillStyle = pt.color;
      ctx.fillText(pt.text, pt.x, pt.y);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (engine.blackFlashInvertTimer > 0) {
    ctx.save();
    const intensity = Math.min(1, engine.blackFlashInvertTimer / 0.16);
    ctx.globalCompositeOperation = 'source-over';
    // Crisp high-contrast crimson + subtle dark vignette instead of blinding white difference invert
    ctx.fillStyle = `rgba(220, 38, 38, ${(intensity * 0.26).toFixed(3)})`;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    if (engine.blackFlashInvertTimer > 0.12) {
      const vig = ctx.createRadialGradient(
        ARENA_WIDTH / 2,
        ARENA_HEIGHT / 2,
        ARENA_HEIGHT * 0.22,
        ARENA_WIDTH / 2,
        ARENA_HEIGHT / 2,
        ARENA_WIDTH * 0.65,
      );
      vig.addColorStop(0, 'rgba(255, 255, 255, 0)');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }
    ctx.restore();
  }

  if (engine.transformCinematic) {
    drawTransformCinematic(ctx, engine);
  }

  ctx.restore();

  applyChromaticAberration2D(ctx, engine.chromaticAmount, engine.shakeTime);
}

function drawTransformCinematic(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const cin = engine.transformCinematic!;
  const p = 1 - Math.max(0, cin.timer / Math.max(0.01, cin.maxTimer));
  const fade = p < 0.15 ? p / 0.15 : p > 0.78 ? (1 - p) / 0.22 : 1;
  const cx = ARENA_WIDTH / 2;
  const cy = ARENA_HEIGHT / 2;
  const t = engine.matchTimer;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));

  if (cin.kind === 'kurama' || cin.kind === 'baryon') {
    const isBaryon = cin.kind === 'baryon';
    const primary = isBaryon ? '#EF4444' : '#F97316';
    const core = isBaryon ? '#09090B' : '#FEF08A';
    const glow = isBaryon ? '#F97316' : '#FACC15';

    // Fiery dramatic backdrop
    const bg = ctx.createRadialGradient(cx, cy + 40, 20, cx, cy, 760);
    bg.addColorStop(0, isBaryon ? 'rgba(220,38,38,0.68)' : 'rgba(249,115,22,0.64)');
    bg.addColorStop(0.55, 'rgba(30,6,6,0.78)');
    bg.addColorStop(1, 'rgba(5,3,6,0.92)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // 9 Giant Erupting Fiery Fox Tails fanning across the whole screen
    const flare = Math.min(1, p * 2.2);
    for (let i = 0; i < 9; i++) {
      const ang = -Math.PI * 0.88 + (i / 8) * Math.PI * 0.76 + Math.sin(t * 9 + i * 0.9) * 0.05;
      const len = (240 + (i % 2 === 0 ? 110 : 70)) * flare;
      const tx = cx + Math.cos(ang) * len;
      const ty = cy + 120 + Math.sin(ang) * len;
      const ctrlX = cx + Math.cos(ang - 0.14) * len * 0.58;
      const ctrlY = cy + 120 + Math.sin(ang + Math.sin(t * 7 + i) * 0.18) * len * 0.58;

      ctx.strokeStyle = primary;
      ctx.lineWidth = 44 * (1 - p * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 125);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tx, ty);
      ctx.stroke();

      ctx.strokeStyle = glow;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 125);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tx, ty);
      ctx.stroke();
    }

    // Colossal Kurama Fox Head silhouette
    ctx.save();
    ctx.translate(cx, cy - 10);
    ctx.scale(0.85 + flare * 0.25, 0.85 + flare * 0.25);
    ctx.fillStyle = core;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 8;
    ctx.beginPath();
    // Left fox ear
    ctx.moveTo(-125, -40);
    ctx.lineTo(-165, -205);
    ctx.lineTo(-55, -105);
    // Top brow
    ctx.lineTo(55, -105);
    // Right fox ear
    ctx.lineTo(165, -205);
    ctx.lineTo(125, -40);
    // Snout cheeks
    ctx.lineTo(150, 28);
    ctx.lineTo(48, 125);
    ctx.lineTo(-48, 125);
    ctx.lineTo(-150, 28);
    ctx.closePath();
    ctx.globalAlpha = 0.72 * fade;
    ctx.fill();
    ctx.stroke();

    // Glowing Crimson Kurama Slit Eyes (fast layered glow, zero shadowBlur lag)
    ctx.globalAlpha = fade;
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(239,68,68,0.4)';
      ctx.beginPath();
      ctx.moveTo(side * 22, -32);
      ctx.lineTo(side * 104, -60);
      ctx.lineTo(side * 92, -8);
      ctx.lineTo(side * 28, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(side * 28, -28);
      ctx.lineTo(side * 96, -54);
      ctx.lineTo(side * 86, -12);
      ctx.lineTo(side * 34, -4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.ellipse(side * 62, -26, 4.5, 19, side * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Expanding Seal Ring
    ctx.strokeStyle = glow;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 110 + p * 360, 0, Math.PI * 2);
    ctx.stroke();

    // Bold Anime Title Banner
    ctx.font = '900 54px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 8;
    ctx.strokeText(isBaryon ? 'BARYON MODE!' : 'NINE-TAILS UNLEASHED!', cx, ARENA_HEIGHT - 120);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(isBaryon ? 'BARYON MODE!' : 'NINE-TAILS UNLEASHED!', cx, ARENA_HEIGHT - 120);
    ctx.font = '700 22px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = glow;
    ctx.fillText(isBaryon ? 'KURAMA FINAL FORM' : 'KURAMA CHAKRA AWAKENING', cx, ARENA_HEIGHT - 84);
  } else if (cin.kind === 'bajrang-gun') {
    // 3-Phase Gear 5 Bajrang Gun Anime Cutscene
    // Phase 1 (0..0.34): Crimson-Gold Clouds + Drums of Liberation + Smiling Gear 5 Luffy silhouette
    // Phase 2 (0.34..0.72): Colossal Armored Haki Fist swells in storm clouds w/ Conqueror's lightning
    // Phase 3 (0.72..1.0): Fist SLAMS straight down w/ white impact flash + speed lines + title
    const impactFlash = p > 0.72 && p < 0.88 ? 1 - Math.abs(p - 0.79) / 0.08 : 0;

    // Dramatic Gear 5 dawn-to-crimson storm sky
    const bg = ctx.createRadialGradient(cx, cy - 80, 20, cx, cy, 860);
    if (p < 0.36) {
      bg.addColorStop(0, 'rgba(255,255,255,0.85)');
      bg.addColorStop(0.32, 'rgba(239,68,68,0.62)');
      bg.addColorStop(0.7, 'rgba(30,6,18,0.92)');
      bg.addColorStop(1, 'rgba(5,2,8,0.98)');
    } else {
      bg.addColorStop(0, 'rgba(253,224,71,0.58)');
      bg.addColorStop(0.35, 'rgba(220,38,38,0.72)');
      bg.addColorStop(0.68, 'rgba(18,4,12,0.94)');
      bg.addColorStop(1, 'rgba(4,2,6,0.99)');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Swirling giant storm clouds parting overhead
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = p * 180;
      const clX = cx + side * (160 + (i % 5) * 95 + spread * 0.4);
      const clY = 80 + (i % 3) * 145 + Math.sin(t * 4 + i) * 12;
      const clR = 115 + (i % 3) * 38;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(220,38,38,0.2)';
      ctx.beginPath();
      ctx.arc(clX, clY, clR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Vertical anime slam speed lines (intensify dramatically in Phase 2 & 3)
    const speedIntensity = p > 0.34 ? 0.65 : 0.25;
    for (let i = 0; i < 30; i++) {
      const lx = ((i * 67 + Math.floor(t * 36) * 23) % (ARENA_WIDTH + 60)) - 30;
      const lw = i % 4 === 0 ? 5 : 2;
      ctx.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${speedIntensity * fade})` : `rgba(239,68,68,${speedIntensity * 0.85 * fade})`;
      ctx.fillRect(lx, 0, lw, ARENA_HEIGHT);
    }

    // Expanding Drums of Liberation shockwave rings
    for (let r = 0; r < 3; r++) {
      const rp = (p * 2.2 + r * 0.33) % 1;
      ctx.strokeStyle = r === 0 ? '#FFFFFF' : r === 1 ? '#FDE047' : '#EF4444';
      ctx.globalAlpha = (1 - rp) * 0.72 * fade;
      ctx.lineWidth = 7 - r * 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy - 20, 60 + rp * 540, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = fade;

    if (p < 0.38) {
      // Phase 1: Smiling Gear 5 Luffy silhouette w/ floating white steam scarf
      const s = 0.92 + p * 0.45;
      ctx.save();
      ctx.translate(cx, cy + 30);
      ctx.scale(s, s);

      // Radiant white liberation halo
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(0, -60, 175, 0, Math.PI * 2);
      ctx.fill();

      // Flowing white cloud scarf (Hagoromo) looping behind shoulders
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-145, -18 + Math.sin(t * 14) * 10);
      ctx.bezierCurveTo(-90, -165, 90, -165, 145, -18 - Math.sin(t * 14) * 10);
      ctx.stroke();

      // Hair cloud tufts + head + torso silhouette
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -76, 62, 0, Math.PI * 2);
      ctx.fill();
      for (let h = 0; h < 7; h++) {
        const ha = -Math.PI * 0.95 + (h / 6) * Math.PI * 0.9;
        ctx.beginPath();
        ctx.arc(Math.cos(ha) * 58, -86 + Math.sin(ha) * 52, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      // Body & wide Gear 5 grin
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-42, -16, 84, 128, 28);
      ctx.fill();
      // Glowing crimson Gear 5 eyes
      ctx.fillStyle = '#EF4444';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 22, -74, 11, 7, side * -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(side * 22, -74, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
      }
      // Iconic laughing crescent grin
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, -48, 28, 0.08, Math.PI - 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -50, 22, 0.14, Math.PI - 0.14);
      ctx.fill();
      ctx.restore();
    } else {
      // Phase 2 & 3: COLOSSAL Armored Gear 5 Haki Fist filling the heavens & slamming down!
      const localP = (p - 0.38) / 0.62;
      const slamEase = localP < 0.55
        ? 0.55 + (localP / 0.55) * 0.45 // swelling overhead
        : 1.0 + Math.pow((localP - 0.55) / 0.45, 2) * 1.45; // slams right into screen!
      const fistY = localP < 0.55
        ? cy - 110 - (1 - localP / 0.55) * 90 + Math.sin(t * 28) * 6
        : cy - 110 + Math.pow((localP - 0.55) / 0.45, 2.2) * 320;
      const fistScale = (localP < 0.55 ? 0.95 + localP * 0.95 : 1.45 + (localP - 0.55) * 1.65) * 1.05;

      // Blazing crimson-gold Haki aura pillar around fist
      const pilW = 260 * slamEase * 0.7;
      const pilGrad = ctx.createLinearGradient(cx - pilW, 0, cx + pilW, 0);
      pilGrad.addColorStop(0, 'rgba(239,68,68,0)');
      pilGrad.addColorStop(0.3, 'rgba(239,68,68,0.45)');
      pilGrad.addColorStop(0.5, 'rgba(253,224,71,0.75)');
      pilGrad.addColorStop(0.7, 'rgba(239,68,68,0.45)');
      pilGrad.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = pilGrad;
      ctx.fillRect(cx - pilW, 0, pilW * 2, ARENA_HEIGHT);

      ctx.save();
      ctx.translate(cx, fistY);
      ctx.scale(fistScale, fistScale);

      // Massive dark obsidian Armament Haki forearm reaching into the clouds
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(-94, -340, 188, 255, 36);
      ctx.fill();
      ctx.stroke();

      // Glowing crimson-gold Ryuo streaks up forearm
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 4;
      for (const sx of [-54, -18, 18, 54]) {
        ctx.beginPath();
        ctx.moveTo(sx, -320);
        ctx.lineTo(sx * 0.85, -96);
        ctx.stroke();
      }

      // Billowing white Gear 5 steam cloud collar at wrist
      ctx.fillStyle = '#FFFFFF';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(i * 34, -92 + Math.sin(t * 20 + i) * 7, 36 - Math.abs(i) * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sculpted colossal clenched fist with 4 armored curled fingers
      const palmGrad = ctx.createRadialGradient(-20, -10, 20, 0, 10, 155);
      palmGrad.addColorStop(0, '#3F1419');
      palmGrad.addColorStop(0.45, '#18181B');
      palmGrad.addColorStop(1, '#050507');
      ctx.fillStyle = palmGrad;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.roundRect(-122, -76, 244, 182, 46);
      ctx.fill();
      ctx.stroke();

      // 4 distinct armored curled fingers + gold knuckle glints
      const fingerX = [-92, -32, 28, 86];
      const fingerH = [122, 146, 138, 114];
      for (let f = 0; f < 4; f++) {
        ctx.fillStyle = '#0B0B10';
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(fingerX[f] - 28, -28, 56, fingerH[f], 22);
        ctx.fill();
        ctx.stroke();
        // Knuckle sheen
        ctx.fillStyle = 'rgba(253,224,71,0.55)';
        ctx.beginPath();
        ctx.roundRect(fingerX[f] - 18, fingerH[f] - 58, 36, 16, 8);
        ctx.fill();
      }

      // Clamped giant thumb crossing diagonally
      ctx.fillStyle = '#111116';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(-118, 42, 112, 48, 22);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // Jagged BLACK & CRIMSON Conqueror's Haki lightning bolts tearing across the screen!
      for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2 + Math.floor(t * 22) * 0.4;
        ctx.beginPath();
        let lx = cx;
        let ly = fistY + 20;
        ctx.moveTo(lx, ly);
        for (let s = 0; s < 5; s++) {
          lx += Math.cos(ang + (Math.random() - 0.5) * 0.75) * 78;
          ly += Math.sin(ang + (Math.random() - 0.5) * 0.75) * 58;
          ctx.lineTo(lx, ly);
        }
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 10;
        ctx.globalAlpha = 0.52 * fade;
        ctx.stroke();
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 4;
        ctx.globalAlpha = fade;
        ctx.stroke();
      }
    }

    // Impact Flash on Slam!
    if (impactFlash > 0) {
      ctx.globalAlpha = impactFlash * 0.85;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      ctx.globalAlpha = fade;
    }

    // Bold One Piece Anime Impact Banner
    ctx.textAlign = 'center';
    ctx.font = '800 22px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.fillText("GEAR 5 · CONQUEROR'S HAKI", cx, ARENA_HEIGHT - 134);

    ctx.font = '900 54px ui-sans-serif, system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#09090B';
    ctx.strokeText('GOMU GOMU NO... BAJRANG GUN!', cx, ARENA_HEIGHT - 76);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 4;
    ctx.strokeText('GOMU GOMU NO... BAJRANG GUN!', cx, ARENA_HEIGHT - 76);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('GOMU GOMU NO... BAJRANG GUN!', cx, ARENA_HEIGHT - 76);
  } else {
    // Super Sonic / Hyper Sonic Chaos Emerald Transformation Cutscene (3-phase anime burst)
    const isHyper = cin.kind === 'hyper-sonic';
    const emeraldColors = ['#10B981', '#EF4444', '#38BDF8', '#FACC15', '#A855F7', '#F97316', '#F8FAFC'];
    const mainCol = isHyper ? emeraldColors[Math.floor(t * 16) % emeraldColors.length] : '#FACC15';
    const glowCol = isHyper ? '#38BDF8' : '#FEF08A';
    const flash = p > 0.36 && p < 0.54 ? 1 - Math.abs(p - 0.45) / 0.09 : 0;

    // Dramatic dark storm backdrop warming to golden radiance
    const bg = ctx.createRadialGradient(cx, cy - 30, 12, cx, cy, 820);
    bg.addColorStop(0, p > 0.38 ? `${mainCol}CC` : 'rgba(14,165,233,0.42)');
    bg.addColorStop(0.45, p > 0.38 ? 'rgba(120,53,15,0.68)' : 'rgba(15,23,42,0.88)');
    bg.addColorStop(1, 'rgba(3,5,12,0.96)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Rising vertical energy pillar after Chaos Emerald convergence
    if (p > 0.35) {
      const pillarW = (1 - Math.min(1, (p - 0.35) * 1.4)) * 220 + 180;
      const pilGrad = ctx.createLinearGradient(cx - pillarW, 0, cx + pillarW, 0);
      pilGrad.addColorStop(0, 'rgba(255,255,255,0)');
      pilGrad.addColorStop(0.32, `${mainCol}88`);
      pilGrad.addColorStop(0.5, '#FFFFFF');
      pilGrad.addColorStop(0.68, `${mainCol}88`);
      pilGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.72 * fade;
      ctx.fillStyle = pilGrad;
      ctx.fillRect(cx - pillarW, 0, pillarW * 2, ARENA_HEIGHT);
      ctx.globalAlpha = fade;
    }

    // Radiating anime speed lines
    ctx.strokeStyle = p > 0.38 ? glowCol : '#7DD3FC';
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24 + t * (p > 0.38 ? 3.8 : 1.6);
      const inner = 95 + (i % 3) * 48;
      ctx.lineWidth = i % 3 === 0 ? 4.5 : 2;
      ctx.globalAlpha = (i % 3 === 0 ? 0.55 : 0.25) * fade;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy - 25 + Math.sin(a) * inner * 0.72);
      ctx.lineTo(cx + Math.cos(a) * 760, cy - 25 + Math.sin(a) * 760);
      ctx.stroke();
    }
    ctx.globalAlpha = fade;

    // Crackling Chaos Lightning Arcs (layered stroke, zero shadowBlur lag)
    for (let b = 0; b < 6; b++) {
      const baseA = (b * Math.PI * 2) / 6 + Math.floor(t * 20) * 0.45;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 30);
      let lx = cx;
      let ly = cy - 30;
      for (let s = 1; s <= 5; s++) {
        lx += Math.cos(baseA + (Math.random() - 0.5) * 0.7) * 58;
        ly += Math.sin(baseA + (Math.random() - 0.5) * 0.7) * 44;
        ctx.lineTo(lx, ly);
      }
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 7;
      ctx.globalAlpha = 0.4 * fade;
      ctx.stroke();
      ctx.strokeStyle = isHyper ? '#FFFFFF' : '#FEF08A';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = fade;
      ctx.stroke();
    }

    // Heroic Center Silhouette with UPWARD Swept Super Sonic Quills!
    ctx.save();
    ctx.translate(cx, cy - 18 + Math.sin(t * 14) * 6);
    const transformed = p > 0.36;
    const auraScale = transformed ? 1.18 + Math.sin(t * 28) * 0.08 : 0.94;
    ctx.scale(auraScale, auraScale);

    const auraColor = transformed ? mainCol : '#38BDF8';
    ctx.fillStyle = auraColor;
    ctx.globalAlpha = (transformed ? 0.42 : 0.25) * fade;
    ctx.beginPath();
    ctx.arc(0, -10, 148, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = (transformed ? 0.82 : 0.45) * fade;
    ctx.beginPath();
    ctx.moveTo(0, -142);
    ctx.lineTo(44, -74);
    ctx.lineTo(94, -108);
    ctx.lineTo(68, -28);
    ctx.lineTo(108, -26);
    ctx.lineTo(60, 26);
    ctx.lineTo(48, 108);
    ctx.lineTo(-48, 108);
    ctx.lineTo(-60, 26);
    ctx.lineTo(-108, -26);
    ctx.lineTo(-68, -28);
    ctx.lineTo(-94, -108);
    ctx.lineTo(-44, -74);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = fade;
    ctx.fillStyle = transformed ? mainCol : '#2563EB';
    ctx.beginPath();
    ctx.arc(0, -28, 38, 0, Math.PI * 2);
    ctx.moveTo(-22, -52);
    ctx.lineTo(0, transformed ? -128 : -88);
    ctx.lineTo(22, -52);
    ctx.moveTo(-26, -34);
    ctx.lineTo(-82, transformed ? -88 : -16);
    ctx.lineTo(-22, -8);
    ctx.moveTo(26, -34);
    ctx.lineTo(82, transformed ? -88 : -16);
    ctx.lineTo(22, -8);
    ctx.fill();

    // Glowing Crimson Super Sonic Eyes!
    ctx.fillStyle = transformed ? '#EF4444' : '#34D399';
    ctx.beginPath();
    ctx.moveTo(-22, -34);
    ctx.lineTo(-5, -24);
    ctx.lineTo(-20, -18);
    ctx.closePath();
    ctx.moveTo(22, -34);
    ctx.lineTo(5, -24);
    ctx.lineTo(20, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = transformed ? mainCol : '#1D4ED8';
    ctx.beginPath();
    ctx.roundRect(-24, 14, 48, 66, 16);
    ctx.fill();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.ellipse(0, 42, 13, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 7 Orbiting Beveled Chaos Emeralds spiraling IN then bursting OUT
    const orbitR = p < 0.36
      ? 280 - (p / 0.36) * 230
      : 120 + ((p - 0.36) / 0.64) * 190;
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7 + t * 8.5;
      const ex = cx + Math.cos(a) * orbitR;
      const ey = cy - 20 + Math.sin(a) * orbitR * 0.48;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.fillStyle = emeraldColors[i];
      ctx.globalAlpha = 0.35 * fade;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(17, -5);
      ctx.lineTo(11, 18);
      ctx.lineTo(-11, 18);
      ctx.lineTo(-17, -5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(8, -5);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, -5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (p > 0.35) {
      const rp = (p - 0.35) / 0.65;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, (1 - rp) * 16);
      ctx.globalAlpha = (1 - rp) * 0.9 * fade;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 10, 80 + rp * 540, 45 + rp * 250, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = fade;
    }

    if (flash > 0) {
      ctx.fillStyle = `rgba(255,255,240,${flash * 0.78})`;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }

    ctx.font = '900 64px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 10;
    ctx.strokeText(isHyper ? 'HYPER SONIC!' : 'SUPER SONIC!', cx, ARENA_HEIGHT - 122);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(isHyper ? 'HYPER SONIC!' : 'SUPER SONIC!', cx, ARENA_HEIGHT - 122);
    ctx.font = '800 22px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = mainCol;
    ctx.fillText(isHyper ? 'SEVEN SUPER EMERALDS · PRISM OVERDRIVE' : 'SEVEN CHAOS EMERALDS UNLEASHED', cx, ARENA_HEIGHT - 84);
  }

  ctx.restore();
}

function drawDomainClash(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const clash = engine.domainClash!;
  const seamX = ARENA_WIDTH * clash.ratio;

  ctx.save();
  // Left side: P1 Domain tint + dome rim
  ctx.fillStyle = `${clash.p1Color}55`;
  ctx.fillRect(0, 0, seamX, ARENA_HEIGHT);

  // Right side: P2 Domain tint + dome rim
  ctx.fillStyle = `${clash.p2Color}55`;
  ctx.fillRect(seamX, 0, ARENA_WIDTH - seamX, ARENA_HEIGHT);

  // Jagged energy clash seam down the middle
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(seamX, 0);
  for (let y = 40; y <= GROUND_Y; y += 36) {
    const jitter = Math.sin(engine.matchTimer * 40 + y) * 14;
    ctx.lineTo(seamX + jitter, y);
  }
  ctx.stroke();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 10;
  ctx.globalAlpha = 0.45;
  ctx.stroke();

  // Outer domes on each side
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 4;
  ctx.strokeStyle = clash.p1Color;
  ctx.beginPath();
  ctx.arc(0, GROUND_Y, seamX, -Math.PI * 0.5, 0);
  ctx.stroke();

  ctx.strokeStyle = clash.p2Color;
  ctx.beginPath();
  ctx.arc(ARENA_WIDTH, GROUND_Y, ARENA_WIDTH - seamX, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
}

function drawDomainEnvironment(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const dom = engine.domainActive!;
  const p = dom.openProgress;
  const cx = ARENA_WIDTH / 2;

  if (dom.customSureHit?.world) {
    drawCustomDomainWorld(ctx, engine, dom);
    return;
  }

  ctx.save();
  // Authentic JJS Domain Interior Backdrop
  const bgColors: Record<string, string> = {
    gojo: 'rgba(4, 6, 22, 0.92)',
    sukuna: 'rgba(56, 6, 8, 0.84)',
    hakari: 'rgba(6, 38, 30, 0.82)',
    mahito: 'rgba(26, 16, 62, 0.88)',
    megumi: 'rgba(4, 8, 18, 0.88)',
    naoya: 'rgba(26, 18, 12, 0.86)',
    yuta: 'rgba(48, 10, 34, 0.84)',
    higuruma: 'rgba(34, 20, 8, 0.88)',
    hanami: 'rgba(6, 44, 24, 0.82)',
    uro: 'rgba(10, 38, 72, 0.84)',
    jogo: 'rgba(64, 14, 6, 0.88)',
    kenjaku: 'rgba(28, 8, 48, 0.88)',
    dagon: 'rgba(8, 72, 112, 0.72)',
    goku: 'rgba(56, 36, 8, 0.86)',
    naruto: 'rgba(64, 28, 6, 0.86)',
    luffy: 'rgba(34, 18, 56, 0.82)',
    ichigo: 'rgba(10, 14, 28, 0.9)',
    tanjiro: 'rgba(54, 14, 6, 0.86)',
    deku: 'rgba(6, 44, 34, 0.86)',
  };
  ctx.fillStyle = bgColors[dom.characterId] || `${dom.color}44`;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Closed-Barrier Domain Dome Shell (Sukuna, Megumi & Kenjaku are barrierless/incomplete in JJS!)
  if (dom.hasBarrier) {
    const domeRadius = 645 * p;
    ctx.strokeStyle = dom.color;
    ctx.lineWidth = 4.5;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(cx, GROUND_Y + 40, domeRadius, Math.PI, 0);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(cx, GROUND_Y + 40, domeRadius - 10, Math.PI, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Domain-Specific Authentic JJS Architectural Visuals (plus custom Domain visual selection!)
  const visualKey = dom.customVisual;
  if (
    visualKey === 'shrine' ||
    (!visualKey && (dom.characterId === 'sukuna' || dom.characterId === 'yuji' || dom.characterId === 'heian_sukuna' || dom.characterId === 'meguna'))
  ) {
    drawMalevolentShrine(ctx, cx, GROUND_Y, engine.matchTimer);
    if (dom.characterId === 'heian_sukuna') {
      // Blazing golden Kamutoke lightning pillars flanking the True Malevolent Shrine
      ctx.save();
      for (const offsetX of [-360, -210, 210, 360]) {
        const flicker = 0.55 + Math.sin(engine.matchTimer * 18 + offsetX) * 0.35;
        ctx.strokeStyle = `rgba(250, 204, 21, ${flicker})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        let lx = cx + offsetX;
        let ly = 0;
        ctx.moveTo(lx, ly);
        for (let seg = 1; seg <= 6; seg++) {
          lx += Math.sin(engine.matchTimer * 24 + seg * 2.1 + offsetX) * 26;
          ly = (GROUND_Y * seg) / 6;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (dom.characterId === 'meguna') {
      // Giant floating Ten Shadows Mahoraga Wheel behind the Chimera Shrine
      ctx.save();
      ctx.translate(cx, GROUND_Y - 260);
      ctx.rotate(engine.matchTimer * 0.45);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 128, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
        ctx.lineTo(Math.cos(a) * 156, Math.sin(a) * 156);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 156, Math.sin(a) * 156, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (visualKey === 'void' || (!visualKey && dom.characterId === 'gojo')) {
    drawInfiniteVoid(ctx, engine.matchTimer);
  } else if (visualKey === 'eclipse') {
    drawInfiniteVoid(ctx, engine.matchTimer);
    ctx.save();
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(cx, GROUND_Y - 260, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dom.color;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();
  } else if (!visualKey && dom.characterId === 'hakari') {
    const hakari = dom.owner === 'p1' ? engine.p1 : engine.p2;
    drawHakariJackpotAura(ctx, engine.matchTimer, hakari.jackpotSpinTimer);
  } else if (!visualKey && dom.characterId === 'mahito') {
    drawSelfEmbodiment(ctx, cx, GROUND_Y, engine.matchTimer);
  } else if (!visualKey && dom.characterId === 'megumi') {
    drawChimeraShadowGarden(ctx, cx, GROUND_Y, engine.matchTimer);
  } else if (visualKey === 'katanas' || (!visualKey && dom.characterId === 'yuta')) {
    drawMutualLoveKatanas(ctx, cx, GROUND_Y, engine.matchTimer);
  } else if (visualKey === 'courtroom' || (!visualKey && dom.characterId === 'higuruma')) {
    drawDeadlySentencingScales(ctx, cx, GROUND_Y);
  } else if (!visualKey && dom.characterId === 'naoya') {
    drawMoonPalaceFrames(ctx, cx, engine.matchTimer);
  } else if (visualKey === 'forest' || (!visualKey && dom.characterId === 'hanami')) {
    drawShiningSeaOfBranches(ctx, cx, GROUND_Y, engine.matchTimer);
  } else if (!visualKey && dom.characterId === 'uro') {
    drawShatteredSkyDomain(ctx, cx, GROUND_Y, engine.matchTimer);
  } else if (visualKey === 'volcano' || (!visualKey && dom.characterId === 'jogo')) {
    drawCoffinIronMountain(ctx, cx, GROUND_Y, engine.matchTimer);
  } else if (!visualKey && dom.characterId === 'kenjaku') {
    drawWombProfusion(ctx, cx, GROUND_Y, engine.matchTimer);
  } else if (visualKey === 'ocean' || (!visualKey && dom.characterId === 'dagon')) {
    drawHorizonSkandha(ctx, cx, GROUND_Y, engine.matchTimer);
  }
  ctx.restore();
}

function drawCustomMapBackground(ctx: CanvasRenderingContext2D, engine: GameEngine, map: CustomMapDef) {
  const t = engine.matchTimer;
  const dimAlpha = engine.domainActive?.hasBarrier ? 0.25 : 1;
  ctx.save();
  ctx.globalAlpha = dimAlpha;

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, map.skyTop);
  sky.addColorStop(1, map.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  // Horizon glow orb
  const glow = ctx.createRadialGradient(ARENA_WIDTH / 2, GROUND_Y - 120, 20, ARENA_WIDTH / 2, GROUND_Y - 120, 460);
  glow.addColorStop(0, `${map.horizonGlow}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  // Backdrop silhouette style
  ctx.fillStyle = map.propColor;
  if (map.propStyle === 'skyline') {
    const heights = [210, 290, 180, 340, 260, 195, 310, 230, 275, 355, 220, 260];
    heights.forEach((h, i) => {
      const bx = i * 112 - 12;
      ctx.fillRect(bx, GROUND_Y - h, 88, h);
      ctx.fillStyle = `${map.horizonGlow}33`;
      for (let wy = GROUND_Y - h + 22; wy < GROUND_Y - 26; wy += 28) {
        ctx.fillRect(bx + 14, wy, 12, 8);
        ctx.fillRect(bx + 42, wy, 12, 8);
      }
      ctx.fillStyle = map.propColor;
    });
  } else if (map.propStyle === 'torii') {
    for (const gx of [180, 640, 1100]) {
      ctx.fillRect(gx - 78, GROUND_Y - 260, 18, 260);
      ctx.fillRect(gx + 60, GROUND_Y - 260, 18, 260);
      ctx.fillRect(gx - 110, GROUND_Y - 252, 220, 18);
      ctx.fillRect(gx - 90, GROUND_Y - 216, 180, 12);
    }
  } else if (map.propStyle === 'crystals') {
    for (let i = 0; i < 8; i++) {
      const cx = i * 175 + 40;
      const ch = 160 + (i % 3) * 85;
      ctx.beginPath();
      ctx.moveTo(cx - 42, GROUND_Y);
      ctx.lineTo(cx, GROUND_Y - ch);
      ctx.lineTo(cx + 42, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `${map.trimColor}88`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (map.propStyle === 'volcano') {
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(260, GROUND_Y - 260);
    ctx.lineTo(520, GROUND_Y - 120);
    ctx.lineTo(840, GROUND_Y - 310);
    ctx.lineTo(1080, GROUND_Y - 150);
    ctx.lineTo(ARENA_WIDTH, GROUND_Y - 220);
    ctx.lineTo(ARENA_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  } else if (map.propStyle === 'ruins') {
    for (let i = 0; i < 7; i++) {
      const rx = 100 + i * 185;
      const rh = 140 + ((i * 53) % 150);
      ctx.fillRect(rx - 22, GROUND_Y - rh, 44, rh);
      ctx.fillRect(rx - 30, GROUND_Y - rh, 60, 16);
    }
  } else if (map.propStyle === 'dojo') {
    ctx.fillRect(140, GROUND_Y - 280, 1000, 18);
    for (const px of [180, 440, 840, 1100]) {
      ctx.fillRect(px - 14, GROUND_Y - 268, 28, 268);
    }
    ctx.fillStyle = `${map.horizonGlow}28`;
    ctx.fillRect(220, GROUND_Y - 210, 840, 150);
    ctx.fillStyle = map.propColor;
  } else if (map.propStyle === 'subway') {
    ctx.fillRect(0, GROUND_Y - 310, ARENA_WIDTH, 22);
    for (let px = 110; px < ARENA_WIDTH; px += 220) {
      ctx.fillRect(px, GROUND_Y - 290, 26, 290);
      ctx.fillStyle = `${map.trimColor}99`;
      ctx.fillRect(px + 90, GROUND_Y - 288, 60, 8);
      ctx.fillStyle = map.propColor;
    }
  } else if (map.propStyle === 'floating') {
    for (let i = 0; i < 5; i++) {
      const ix = 160 + i * 240;
      const iy = 180 + Math.sin(t * 1.1 + i * 1.4) * 18 + (i % 2) * 85;
      ctx.beginPath();
      ctx.moveTo(ix - 70, iy);
      ctx.lineTo(ix + 70, iy);
      ctx.lineTo(ix + 20, iy + 58);
      ctx.lineTo(ix - 20, iy + 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = map.trimColor;
      ctx.fillRect(ix - 66, iy - 4, 132, 5);
      ctx.fillStyle = map.propColor;
    }
  }

  // User-placed custom props
  for (const prop of map.props) {
    drawCustomMapProp(ctx, prop, map.propColor, map.trimColor);
  }

  // Ambient weather particles
  if (map.weather !== 'none') {
    for (let i = 0; i < 38; i++) {
      const seed = i * 97.31;
      if (map.weather === 'rain') {
        const rx = (seed * 13.7 + t * 140) % ARENA_WIDTH;
        const ry = (seed * 7.3 + t * 620) % GROUND_Y;
        ctx.strokeStyle = `${map.trimColor}66`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 7, ry + 20);
        ctx.stroke();
      } else if (map.weather === 'embers') {
        const ex = (seed * 15.1 + Math.sin(t * 1.5 + i) * 32 + ARENA_WIDTH) % ARENA_WIDTH;
        const ey = GROUND_Y - ((seed * 11.7 + t * 95) % GROUND_Y);
        ctx.fillStyle = i % 2 === 0 ? map.horizonGlow : '#FDE047';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      } else if (map.weather === 'snow') {
        const sx = (seed * 19.3 + Math.sin(t * 0.9 + i) * 28 + ARENA_WIDTH) % ARENA_WIDTH;
        const sy = (seed * 8.1 + t * 55) % GROUND_Y;
        ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
        ctx.beginPath();
        ctx.arc(sx, sy, 2 + (i % 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (map.weather === 'petals') {
        const px = (seed * 17.5 + t * 48 + Math.sin(t * 2 + i) * 26) % ARENA_WIDTH;
        const py = (seed * 9.3 + t * 42) % GROUND_Y;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 2 + i);
        ctx.fillStyle = i % 2 === 0 ? '#FDA4AF' : map.trimColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (map.weather === 'sparks') {
        const sx = (seed * 14.9 + Math.cos(t * 4 + i) * 40 + ARENA_WIDTH) % ARENA_WIDTH;
        const sy = (seed * 6.7 + t * 180) % GROUND_Y;
        ctx.strokeStyle = map.trimColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.sin(t * 20 + i) * 10, sy + 12);
        ctx.stroke();
      } else if (map.weather === 'stars') {
        const sx = (seed * 23.1) % ARENA_WIDTH;
        const sy = (seed * 5.9) % (GROUND_Y - 40);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.8 + i));
        ctx.fillStyle = `rgba(255,255,255,${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

function drawCustomMapProp(ctx: CanvasRenderingContext2D, prop: CustomMapProp, fill: string, trim: string) {
  ctx.save();
  ctx.fillStyle = fill;
  const x = prop.x;
  const w = prop.w;
  const h = prop.h;
  if (prop.shape === 'torii') {
    ctx.fillRect(x - w * 0.45, GROUND_Y - h, w * 0.16, h);
    ctx.fillRect(x + w * 0.29, GROUND_Y - h, w * 0.16, h);
    ctx.fillRect(x - w * 0.65, GROUND_Y - h, w * 1.3, 14);
    ctx.fillStyle = trim;
    ctx.fillRect(x - w * 0.55, GROUND_Y - h + 22, w * 1.1, 8);
  } else if (prop.shape === 'crystal') {
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, GROUND_Y);
    ctx.lineTo(x, GROUND_Y - h);
    ctx.lineTo(x + w * 0.5, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (prop.shape === 'rock') {
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, GROUND_Y);
    ctx.lineTo(x - w * 0.35, GROUND_Y - h * 0.7);
    ctx.lineTo(x + w * 0.05, GROUND_Y - h);
    ctx.lineTo(x + w * 0.45, GROUND_Y - h * 0.55);
    ctx.lineTo(x + w * 0.5, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  } else if (prop.shape === 'building') {
    ctx.fillRect(x - w * 0.5, GROUND_Y - h, w, h);
    ctx.fillStyle = `${trim}66`;
    for (let wy = GROUND_Y - h + 18; wy < GROUND_Y - 18; wy += 24) {
      ctx.fillRect(x - w * 0.3, wy, w * 0.2, 7);
      ctx.fillRect(x + w * 0.1, wy, w * 0.2, 7);
    }
  } else {
    ctx.fillRect(x - w * 0.5, GROUND_Y - h, w, h);
    ctx.fillStyle = trim;
    ctx.fillRect(x - w * 0.56, GROUND_Y - h, w * 1.12, 8);
  }
  ctx.restore();
}

function drawAwakeningStageAura(ctx: CanvasRenderingContext2D, engine: GameEngine, f: FighterState) {
  const cfg = engine.getFighterConfig(f);
  const t = engine.matchTimer;
  ctx.save();
  // Subtle stage edge glow matching the Awakened character
  const sideGrad = ctx.createRadialGradient(f.x, f.y - 60, 40, f.x, f.y - 60, 320);
  sideGrad.addColorStop(0, `${cfg.primaryColor}26`);
  sideGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  // Character-specific dramatic Awakening environmental flourishes
  ctx.globalAlpha = 0.52;
  if (f.characterId === 'gojo') {
    // Six Eyes cyan & violet Infinity motes
    for (let i = 0; i < 6; i++) {
      const mx = f.x + Math.cos(t * 2.5 + i * 1.05) * (95 + i * 14);
      const my = f.y - 60 - Math.abs(Math.sin(t * 3 + i)) * 90;
      ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#A855F7';
      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (
    f.characterId === 'yuji' ||
    f.characterId === 'sukuna' ||
    f.characterId === 'heian_sukuna' ||
    f.characterId === 'meguna'
  ) {
    const isHeian = f.characterId === 'heian_sukuna';
    const isMeguna = f.characterId === 'meguna';
    const slashCount = isHeian ? 7 : isMeguna ? 6 : 4;
    for (let i = 0; i < slashCount; i++) {
      ctx.strokeStyle = isHeian
        ? i % 2 === 0
          ? '#DC2626'
          : '#FACC15'
        : isMeguna
        ? i % 2 === 0
          ? '#A855F7'
          : '#EF4444'
        : '#DC2626';
      ctx.lineWidth = isHeian || isMeguna ? 3 : 2.5;
      const bx = f.x + Math.sin(t * 7.5 + i * 1.9) * (isHeian ? 165 : 145);
      const by = f.y - 60 - Math.abs(Math.cos(t * 5.2 + i)) * (isHeian ? 140 : 120);
      ctx.beginPath();
      ctx.moveTo(bx - 16, by - 16);
      ctx.lineTo(bx + 7, by);
      ctx.lineTo(bx - 7, by + 16);
      ctx.stroke();
    }
  } else if (f.characterId === 'mahito') {
    // Violet Soul / ISBODK lightning arcs
    ctx.strokeStyle = f.superAwakened ? '#C084FC' : '#818CF8';
    ctx.lineWidth = f.superAwakened ? 3 : 2;
    for (let i = 0; i < (f.superAwakened ? 6 : 3); i++) {
      const lx = f.x + Math.sin(t * 9 + i * 1.7) * 90;
      const ly = f.y - 30 - ((t * 140 + i * 50) % 120);
      ctx.beginPath();
      ctx.moveTo(lx - 10, ly);
      ctx.lineTo(lx + 6, ly - 14);
      ctx.lineTo(lx - 4, ly - 26);
      ctx.stroke();
    }
  } else if (f.characterId === 'choso') {
    // Floating crimson blood droplets
    for (let i = 0; i < 6; i++) {
      const bx = f.x + Math.cos(t * 3 + i * 1.1) * 85;
      const by = f.y - 25 - ((t * 85 + i * 35) % 125);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.characterId === 'todo') {
    // Boogie Woogie cyan & Takada pink sparks
    for (let i = 0; i < 5; i++) {
      const tx = f.x + Math.sin(t * 6 + i * 1.3) * 100;
      const ty = f.y - 45 - Math.abs(Math.cos(t * 4 + i)) * 90;
      ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#EC4899';
      ctx.fillRect(tx - 3, ty - 3, 6, 6);
    }
  } else if (f.characterId === 'nanami') {
    // Golden 7:3 Overtime rays
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const rx = f.x + (i - 1) * 65;
      ctx.beginPath();
      ctx.moveTo(rx, f.y - 10);
      ctx.lineTo(rx + 25, f.y - 125);
      ctx.stroke();
    }
  } else if (f.characterId === 'toji') {
    // Mach speed lines radiating behind Heavenly Restriction Toji
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const lx = (i * 210 + t * 520) % ARENA_WIDTH;
      const ly = 140 + (i % 4) * 110;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 72, ly);
      ctx.stroke();
    }
  } else if (f.characterId === 'hakari') {
    // Post-Domain 777 Jackpot Emerald Fever aura rings
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 50, 72 + Math.sin(t * 10) * 8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (f.characterId === 'inumaki') {
    // Floating purple Cursed Speech megaphone rings
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 68, 56 + ((t * 60) % 45), 0, Math.PI * 2);
    ctx.stroke();
  } else if (f.characterId === 'kuro' || f.characterId === 'locust') {
    // Rising lime/toxic swarm specks
    for (let i = 0; i < 8; i++) {
      const sx = f.x + Math.sin(t * 6 + i) * 95;
      const sy = f.y - ((t * 90 + i * 40) % 160);
      ctx.fillStyle = i % 2 === 0 ? cfg.primaryColor : '#09090B';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.characterId === 'meimei') {
    // Fluttering black & violet crow feathers
    for (let i = 0; i < 5; i++) {
      const fx = f.x + Math.sin(t * 4 + i * 1.4) * 95;
      const fy = f.y - 30 - ((t * 70 + i * 40) % 120);
      ctx.fillStyle = i % 2 === 0 ? '#09090B' : '#A855F7';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 7, 2.5, t + i, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.characterId === 'kashimo') {
    // Mythical Beast Amber crackling cyan-violet lightning
    for (let i = 0; i < 5; i++) {
      const lx = f.x + Math.sin(t * 10 + i * 1.5) * 90;
      const ly = f.y - 45 - Math.abs(Math.cos(t * 7 + i)) * 90;
      ctx.strokeStyle = i % 2 === 0 ? '#38BDF8' : '#E879F9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lx - 10, ly - 10);
      ctx.lineTo(lx + 6, ly);
      ctx.lineTo(lx - 6, ly + 12);
      ctx.stroke();
    }
  } else if (f.characterId === 'maki') {
    // Heavenly Restriction emerald speed lines
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const lx = (i * 210 + t * 560) % ARENA_WIDTH;
      const ly = 140 + (i % 4) * 110;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 72, ly);
      ctx.stroke();
    }
  } else if (f.characterId === 'uraume') {
    // Sub-zero drifting snow crystals
    for (let i = 0; i < 8; i++) {
      const sx = f.x + Math.sin(t * 3 + i) * 120;
      const sy = f.y - 160 + ((t * 65 + i * 35) % 160);
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(sx - 2, sy - 2, 5, 5);
    }
  } else if (f.characterId === 'takaba') {
    // Stage spotlight confetti!
    for (let i = 0; i < 6; i++) {
      const cx2 = f.x + Math.cos(t * 4 + i * 1.1) * 95;
      const cy2 = f.y - 50 - Math.abs(Math.sin(t * 5 + i)) * 95;
      ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#EC4899';
      ctx.fillRect(cx2 - 3, cy2 - 3, 6, 6);
    }
  } else {
    // Crisp pulsing awakening ring for remaining sorcerers
    ctx.strokeStyle = cfg.primaryColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 54, 58 + ((t * 45) % 40), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stage-2 Super Awakened universal radiant lightning & golden/accent halo
  if (f.superAwakened) {
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = cfg.awakeningColor || cfg.primaryColor;
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 6; i++) {
      const lx = f.x + Math.sin(t * 11 + i * 1.65) * 86;
      const ly = f.y - 26 - ((t * 165 + i * 44) % 130);
      ctx.beginPath();
      ctx.moveTo(lx - 11, ly);
      ctx.lineTo(lx + 7, ly - 15);
      ctx.lineTo(lx - 5, ly - 28);
      ctx.stroke();
    }
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 52, 66 + ((t * 70) % 34), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStageFloor(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const domChar = engine.domainActive?.characterId;
  const customWorld = engine.domainActive?.customSureHit?.world;
  const cmap = engine.customMap;
  const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
  floorGrad.addColorStop(
    0,
    customWorld
      ? customWorld.floorColor
      : cmap
      ? cmap.floorTop
      : domChar === 'megumi'
      ? '#040814'
      : domChar === 'jogo'
      ? '#2b0d06'
      : domChar === 'meguna'
      ? '#130423'
      : domChar === 'heian_sukuna'
      ? '#2d0509'
      : domChar === 'sukuna'
      ? '#22090b'
      : '#1e2430'
  );
  floorGrad.addColorStop(
    0.2,
    customWorld ? customWorld.skyBottom : cmap ? cmap.floorBottom : '#131720'
  );
  floorGrad.addColorStop(
    1,
    customWorld ? '#05070c' : cmap ? cmap.floorBottom : '#090b10'
  );
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

  // Hakari Subway Platform Yellow Tactile Strip OR Custom Map Trim OR Domain rim
  if (domChar === 'hakari') {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(STAGE_LEFT, GROUND_Y, STAGE_RIGHT - STAGE_LEFT, 6);
  } else {
    ctx.fillStyle = customWorld
      ? customWorld.horizonGlow
      : engine.domainActive
      ? engine.domainActive.color
      : cmap
      ? cmap.trimColor
      : '#334155';
    ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, cmap || customWorld ? 4 : 3);
  }

  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (let x = 100; x < ARENA_WIDTH - 100; x += 120) {
    ctx.fillRect(x, GROUND_Y + 26, 62, 4);
  }

  for (const c of engine.craterMarks) {
    const seed = c.seed ?? c.x * 0.13;
    const hw = c.width * 0.5;
    const accent = c.color ?? '#38bdf8';
    ctx.save();
    ctx.globalAlpha = c.alpha;

    // Dark impact scorch ellipse
    const grad = ctx.createRadialGradient(c.x, GROUND_Y + 8, 2, c.x, GROUND_Y + 12, hw * 0.95);
    grad.addColorStop(0, 'rgba(2,4,8,0.85)');
    grad.addColorStop(0.55, 'rgba(10,14,24,0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(c.x, GROUND_Y + 10, hw, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jagged primary horizontal crack + branching downward fissures
    const pts: Array<[number, number]> = [
      [c.x - hw, GROUND_Y + 2],
      [c.x - hw * 0.52, GROUND_Y + 8 + Math.sin(seed) * 4],
      [c.x - hw * 0.18, GROUND_Y + 16 + Math.cos(seed * 1.7) * 5],
      [c.x + hw * 0.16, GROUND_Y + 11 + Math.sin(seed * 2.3) * 4],
      [c.x + hw * 0.54, GROUND_Y + 14 + Math.cos(seed * 0.8) * 3],
      [c.x + hw, GROUND_Y + 2],
    ];
    ctx.strokeStyle = '#04060b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();

    // Branch cracks radiating down & outward
    for (let b = 1; b <= 4; b++) {
      const [bx, by] = pts[b];
      const dir = b % 2 === 0 ? 1 : -1;
      const dx1 = bx + dir * (12 + Math.abs(Math.sin(seed + b)) * 18);
      const dy1 = by + 12 + Math.abs(Math.cos(seed * b)) * 12;
      const dx2 = dx1 + dir * 10;
      const dy2 = dy1 + 10;
      ctx.strokeStyle = '#04060b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(dx1, dy1);
      ctx.lineTo(dx2, dy2);
      ctx.stroke();

      ctx.strokeStyle = accent;
      ctx.globalAlpha = c.alpha * 0.55;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(dx1, dy1);
      ctx.stroke();
      ctx.globalAlpha = c.alpha;
    }

    // Glowing cursed-energy core along primary crack
    ctx.strokeStyle = accent;
    ctx.globalAlpha = c.alpha * 0.72;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();

    ctx.restore();
  }

  ctx.fillStyle = 'rgba(51, 65, 85, 0.45)';
  ctx.fillRect(STAGE_LEFT - 16, GROUND_Y - 120, 8, 120);
  ctx.fillRect(STAGE_RIGHT + 8, GROUND_Y - 120, 8, 120);
}

function drawMalevolentShrine(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  // Blood-red Torii pillars & Demon Skull Shrine centerpiece!
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#450A0A';
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 3;

  // Main shrine pillars
  ctx.fillRect(cx - 125, gy - 250, 26, 250);
  ctx.fillRect(cx + 99, gy - 250, 26, 250);
  ctx.strokeRect(cx - 125, gy - 250, 26, 250);
  ctx.strokeRect(cx + 99, gy - 250, 26, 250);

  // Curved Japanese shrine eaves roof
  ctx.fillStyle = '#290707';
  ctx.beginPath();
  ctx.moveTo(cx - 220, gy - 245);
  ctx.quadraticCurveTo(cx, gy - 275, cx + 220, gy - 245);
  ctx.lineTo(cx + 165, gy - 320);
  ctx.quadraticCurveTo(cx, gy - 350, cx - 165, gy - 320);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Giant Demon Skull inside the Shrine mouth
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, gy - 165, 58, Math.PI, 0);
  ctx.lineTo(cx + 44, gy - 118);
  ctx.lineTo(cx - 44, gy - 118);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Demon Skull Horns + Glowing Crimson Eyes
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(cx - 48, gy - 185);
  ctx.lineTo(cx - 98, gy - 238);
  ctx.lineTo(cx - 30, gy - 208);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 48, gy - 185);
  ctx.lineTo(cx + 98, gy - 238);
  ctx.lineTo(cx + 30, gy - 208);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.ellipse(cx - 20, gy - 160, 10, 7, -0.25, 0, Math.PI * 2);
  ctx.ellipse(cx + 20, gy - 160, 10, 7, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Ambient Dismantle/Cleave slash flashes across the shrine backdrop
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#FECACA';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const sx = ((i * 250 + Math.floor(t * 8) * 130) % (ARENA_WIDTH - 160)) + 80;
    const sy = 140 + ((i * 97) % 340);
    ctx.beginPath();
    ctx.moveTo(sx - 34, sy - 22);
    ctx.lineTo(sx + 34, sy + 22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInfiniteVoid(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save();
  const cx = ARENA_WIDTH / 2;
  const cy = 245;
  // Cosmic white event-horizon black hole!
  const halo = ctx.createRadialGradient(cx, cy, 42, cx, cy, 240);
  halo.addColorStop(0, '#020617');
  halo.addColorStop(0.32, '#020617');
  halo.addColorStop(0.38, 'rgba(224, 231, 255, 0.85)');
  halo.addColorStop(0.54, 'rgba(99, 102, 241, 0.45)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(224, 231, 255, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 130 + Math.sin(t * 2.5) * 6, 0, Math.PI * 2);
  ctx.stroke();

  // Streaming cosmic light stars
  for (let i = 0; i < 48; i++) {
    const ang = (i * 0.45 + t * 0.25) % (Math.PI * 2);
    const dist = 110 + ((i * 47 + t * 55) % 480);
    const sx = cx + Math.cos(ang) * dist;
    const sy = cy + Math.sin(ang) * dist * 0.62;
    ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#818CF8' : '#38BDF8';
    ctx.globalAlpha = 0.35 + (i % 4) * 0.14;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) + 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHakariJackpotAura(ctx: CanvasRenderingContext2D, t: number, spinTimer: number) {
  ctx.save();
  const isSpinning = spinTimer > 0;
  const cx = ARENA_WIDTH / 2;
  const gy = GROUND_Y;

  // Tokyo Subway Station tiled backdrop + twin Train Shutter Doors!
  ctx.fillStyle = 'rgba(6, 78, 59, 0.35)';
  ctx.fillRect(STAGE_LEFT, gy - 260, STAGE_RIGHT - STAGE_LEFT, 260);
  for (const sideX of [STAGE_LEFT + 70, STAGE_RIGHT - 150]) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 3;
    ctx.fillRect(sideX, gy - 190, 80, 190);
    ctx.strokeRect(sideX, gy - 190, 80, 190);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.fillRect(sideX + 12, gy - 170, 24, 65);
    ctx.fillRect(sideX + 44, gy - 170, 24, 65);
  }

  // Pachinko 7-7-7 Signboard
  const y = 188 + Math.sin(t * 4) * 6;
  ctx.fillStyle = isSpinning ? 'rgba(6, 78, 59, 0.85)' : 'rgba(6, 78, 59, 0.68)';
  ctx.strokeStyle = isSpinning ? '#34D399' : '#FBBF24';
  ctx.lineWidth = 3.5;
  ctx.fillRect(cx - 165, y - 50, 330, 88);
  ctx.strokeRect(cx - 165, y - 50, 330, 88);

  const d1 = isSpinning ? ((Math.floor(t * 22) % 7) + 1) : 7;
  const d2 = isSpinning ? ((Math.floor(t * 27 + 3) % 7) + 1) : 7;
  const d3 = isSpinning ? ((Math.floor(t * 19 + 5) % 7) + 1) : 7;

  ctx.font = '800 54px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = isSpinning ? '#A7F3D0' : '#FDE047';
  ctx.fillText(`${d1}   ${d2}   ${d3}`, cx, y + 10);
  ctx.font = '800 13px "Barlow Condensed", sans-serif';
  ctx.fillStyle = isSpinning ? '#6EE7B7' : '#FFFFFF';
  ctx.fillText(isSpinning ? 'IDLE DEATH GAMBLE — REACHING 777...' : 'JACKPOT! INFINITE CURSED ENERGY', cx, y + 30);
  ctx.restore();
}

function drawSelfEmbodiment(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  // Interlocking giant pale-violet cursed hands & wrists forming Mahito's domain!
  for (let i = -3; i <= 3; i++) {
    const hx = cx + i * 140;
    const sway = Math.sin(t * 2 + i) * 12;
    ctx.fillStyle = 'rgba(129, 140, 248, 0.22)';
    ctx.strokeStyle = 'rgba(199, 210, 254, 0.36)';
    ctx.lineWidth = 2.5;
    // Giant wrist + splayed fingers rising from floor
    ctx.fillRect(hx - 14 + sway * 0.4, gy - 170, 28, 170);
    ctx.strokeRect(hx - 14 + sway * 0.4, gy - 170, 28, 170);
    for (let f = -2; f <= 2; f++) {
      ctx.beginPath();
      ctx.moveTo(hx + f * 6 + sway * 0.4, gy - 170);
      ctx.lineTo(hx + f * 12 + sway, gy - 235 - Math.abs(f) * 8);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawChimeraShadowGarden(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  // Towering dark spine ribcage + liquid ink shadow floor
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(0, gy - 10, ARENA_WIDTH, 16);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, gy - 2, 540, 18 + Math.sin(t * 4) * 3, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
  ctx.lineWidth = 2.5;
  for (let i = -4; i <= 4; i++) {
    const h = 165 + Math.abs(i) * 34 + Math.sin(t * 3 + i) * 10;
    ctx.beginPath();
    ctx.moveTo(cx + i * 125 - 26, gy);
    ctx.quadraticCurveTo(cx + i * 105, gy - h * 0.65, cx + i * 120, gy - h);
    ctx.lineTo(cx + i * 125 + 26, gy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawMutualLoveKatanas(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  // Giant intertwined knotted Shimenawa ropes overhead!
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.36)';
  ctx.lineWidth = 10;
  for (const offset of [-40, 40]) {
    ctx.beginPath();
    ctx.moveTo(80, 120 + offset);
    ctx.bezierCurveTo(cx - 220, 260 + offset, cx + 220, 60 + offset, ARENA_WIDTH - 80, 150 + offset);
    ctx.stroke();
  }
  // Field of hundreds of katanas stuck into the floor!
  for (let x = 110; x < ARENA_WIDTH - 90; x += 72) {
    const tilt = ((x % 5) - 2) * 0.11;
    ctx.save();
    ctx.translate(x, gy);
    ctx.rotate(tilt);
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -108 - Math.sin(t + x) * 5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(251, 207, 232, 0.68)';
    ctx.fillRect(-10, -86, 20, 4);
    ctx.restore();
  }
  ctx.restore();
}

function drawDeadlySentencingScales(ctx: CanvasRenderingContext2D, cx: number, gy: number) {
  ctx.save();
  // Dark wooden courtroom bench & giant Judgeman silhouette behind golden Scales
  ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
  ctx.fillRect(cx - 220, gy - 110, 440, 110);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx, gy - 210, 48, 86, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx, gy);
  ctx.lineTo(cx, gy - 330);
  ctx.moveTo(cx - 165, gy - 295);
  ctx.lineTo(cx + 165, gy - 295);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 165, gy - 225, 44, 0, Math.PI);
  ctx.arc(cx + 165, gy - 225, 44, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawMoonPalaceFrames(ctx: CanvasRenderingContext2D, cx: number, t: number) {
  ctx.save();
  // Giant Cursed Womb Eyeball + scrolling 24FPS Film Strip frames!
  ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cx, 245, 135, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.38)';
  ctx.beginPath();
  ctx.arc(cx, 245, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    const rx = ((i * 220 + t * 95) % ARENA_WIDTH);
    ctx.strokeRect(rx, 140 + (i % 3) * 85, 72, 102);
  }
  ctx.restore();
}

function drawShiningSeaOfBranches(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.4)';
  ctx.lineWidth = 6;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 135, gy);
    ctx.quadraticCurveTo(cx + i * 95 + Math.sin(t + i) * 18, gy - 200, cx + i * 155, gy - 320);
    ctx.stroke();

    ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 114, 182, 0.45)' : 'rgba(134, 239, 172, 0.42)';
    ctx.beginPath();
    ctx.arc(cx + i * 155, gy - 320, 22 + Math.sin(t * 2 + i) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShatteredSkyDomain(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  // Fractured glass-sky tessellations warping space across Uro's Domain!
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 10; i++) {
    const ang = (i * Math.PI) / 5 + Math.sin(t * 0.6) * 0.05;
    ctx.beginPath();
    ctx.moveTo(cx, 230);
    ctx.lineTo(cx + Math.cos(ang) * 560, 230 + Math.sin(ang) * 340);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  for (let p = -3; p <= 3; p++) {
    const px = cx + p * 165;
    const py = gy - 230 + Math.sin(t * 2 + p) * 16;
    ctx.beginPath();
    ctx.moveTo(px - 45, py);
    ctx.lineTo(px, py - 70);
    ctx.lineTo(px + 48, py + 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawCoffinIronMountain(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  // Jagged obsidian volcanic spires + glowing molten magma caldera floor!
  ctx.fillStyle = 'rgba(234, 88, 12, 0.35)';
  ctx.fillRect(0, gy - 22, ARENA_WIDTH, 24);
  for (let i = -4; i <= 4; i++) {
    const vx = cx + i * 145;
    const vh = 190 + Math.abs(i) * 36;
    ctx.fillStyle = 'rgba(28, 25, 23, 0.85)';
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(vx - 46, gy);
    ctx.lineTo(vx - 14, gy - vh);
    ctx.lineTo(vx + 14, gy - vh);
    ctx.lineTo(vx + 46, gy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing magma fissure inside rock
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(vx, gy - 12);
    ctx.lineTo(vx + Math.sin(i) * 10, gy - vh * 0.72);
    ctx.stroke();
  }
  // Floating volcanic embers
  for (let e = 0; e < 14; e++) {
    const ex = ((e * 173 + t * 35) % ARENA_WIDTH);
    const ey = gy - ((t * 85 + e * 64) % 440);
    ctx.fillStyle = e % 2 === 0 ? '#F97316' : '#FEF08A';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWombProfusion(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  // Colossal towering Cursed Spirit Pillar (Womb Profusion!)
  ctx.fillStyle = 'rgba(30, 10, 48, 0.85)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 88, gy);
  ctx.quadraticCurveTo(cx - 56, gy - 190, cx - 64, gy - 360);
  ctx.lineTo(cx + 64, gy - 360);
  ctx.quadraticCurveTo(cx + 56, gy - 190, cx + 88, gy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spiraling Uzumaki cursed-spirit faces / orbs circling pillar
  for (let i = 0; i < 6; i++) {
    const ang = t * 1.4 + (i * Math.PI) / 3;
    const ox = cx + Math.cos(ang) * 145;
    const oy = gy - 195 + Math.sin(ang * 2) * 55;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(147, 51, 234, 0.45)' : 'rgba(245, 158, 11, 0.35)';
    ctx.beginPath();
    ctx.arc(ox, oy, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHorizonSkandha(ctx: CanvasRenderingContext2D, cx: number, gy: number, t: number) {
  ctx.save();
  // Sunlit tropical Horizon sky glow + calm ocean horizon & darting Death Swarm fish!
  const sunGrad = ctx.createRadialGradient(cx, 125, 16, cx, 125, 220);
  sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
  sunGrad.addColorStop(0.45, 'rgba(245, 158, 11, 0.25)');
  sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(cx, 125, 220, 0, Math.PI * 2);
  ctx.fill();

  // Rolling turquoise beach waves along the floor
  ctx.fillStyle = 'rgba(6, 182, 212, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, gy);
  for (let x = 0; x <= ARENA_WIDTH; x += 64) {
    ctx.lineTo(x, gy - 26 + Math.sin(t * 4 + x * 0.025) * 9);
  }
  ctx.lineTo(ARENA_WIDTH, gy);
  ctx.closePath();
  ctx.fill();

  // Darting Death Swarm fish silhouettes in background
  for (let fIdx = 0; fIdx < 7; fIdx++) {
    const fx = ((fIdx * 195 + t * 140) % (ARENA_WIDTH + 100)) - 50;
    const fy = gy - 85 - (fIdx % 3) * 65 + Math.sin(t * 5 + fIdx) * 18;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.beginPath();
    ctx.ellipse(fx, fy, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAfterimages(ctx: CanvasRenderingContext2D, f: FighterState) {
  for (const img of f.afterimages) {
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.45;
    ctx.translate(img.x, img.y);
    ctx.scale(img.facing, 1);
    ctx.fillStyle = img.color;
    ctx.fillRect(-14, -84, 28, 72);
    if (f.characterId === 'naoya') {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.strokeRect(-22, -96, 44, 90);
    }
    ctx.restore();
  }
}

function drawFighter(ctx: CanvasRenderingContext2D, f: FighterState, inGojoVoid = false, overrideCfg?: CharacterConfig) {
  const cfg = overrideCfg || CHARACTERS[f.characterId];
  const isGiantMech = f.characterId === 'mechamaru' && f.awakened;
  const isMahoraga = f.characterId === 'megumi' && Boolean(f.mahoragaActive);
  const isAdminBeast = f.characterId === 'admin' && f.awakened;
  const isGiantScale = isGiantMech || isMahoraga || isAdminBeast;
  ctx.save();

  const shadowScale = Math.max(0.4, 1 - (GROUND_Y - f.y) / 360);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(
    f.x,
    GROUND_Y + 4,
    (isGiantScale ? 58 : 26) * shadowScale,
    (isGiantScale ? 13 : 7) * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.translate(f.x, f.y);

  // Character-Unique Always-On Cursed Energy Aura (subtle at base, surges in combos & awakening!)
  {
    const auraProf = getAuraProfile(f.characterId);
    const isAct = Boolean(f.activeAction && f.activeAction.type !== 'dash');
    const intensity = f.superAwakened
      ? 1.35
      : f.awakened || f.buffTimer > 0
      ? 1.08
      : isAct
      ? 0.82
      : Math.max(0.55, auraProf.idleIntensity * 0.65);
    const auraY = isGiantScale ? -115 : -46;
    const auraR = (isGiantScale ? 138 : 62 + intensity * 20) * (1 + Math.sin(f.animTime * 7) * 0.08);
    const auraCol = isAdminBeast
      ? Math.sin(f.animTime * 10) > 0
        ? '#FACC15'
        : '#EF4444'
      : isMahoraga
      ? '#F59E0B'
      : f.superAwakened && Math.sin(f.animTime * 11) > 0
      ? '#FDE047'
      : auraProf.primary;
    ctx.save();
    ctx.globalAlpha = Math.min(0.9, intensity * 0.56);
    const auraGrad = ctx.createRadialGradient(0, auraY, 6, 0, auraY, auraR);
    auraGrad.addColorStop(0, auraCol);
    auraGrad.addColorStop(0.55, auraProf.secondary === '#09090B' || auraProf.secondary === '#090D16' ? 'rgba(9,9,11,0.35)' : `${auraProf.secondary}44`);
    auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, auraY, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Unique Archetype Aura Silhouettes around every fighter
    const t = f.animTime;
    const s = isGiantScale ? 1.85 : 1.0;

    // Naruto Nine-Tails / Kurama Transformation: 9 Animated Swaying Fiery Fox Tails + Cloak!
    if (f.characterId === 'naruto' && f.awakened) {
      const isBaryon = Boolean(f.superAwakened);
      const tailOuter = isBaryon ? '#DC2626' : '#F97316';
      const tailCore = isBaryon ? '#09090B' : '#FEF08A';
      ctx.save();
      ctx.globalAlpha = 0.92;
      for (let i = 0; i < 9; i++) {
        const spread = (i - 4) * 0.24;
        const sway = Math.sin(t * 7.5 + i * 0.85) * 0.14;
        const side = -f.facing;
        const ang = (side === -1 ? Math.PI : 0) + spread + sway;
        const len = (isBaryon ? 96 : 82) + (i % 2 === 0 ? 16 : 0);
        const endX = Math.cos(ang) * len;
        const endY = -36 + Math.sin(ang) * len * 0.72 - Math.abs(spread) * 24;
        const cx1 = Math.cos(ang - 0.16 * side) * len * 0.55;
        const cy1 = -36 + Math.sin(ang) * len * 0.4 - 18;

        ctx.strokeStyle = tailOuter;
        ctx.lineWidth = isBaryon ? 15 : 13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.quadraticCurveTo(cx1, cy1, endX, endY);
        ctx.stroke();

        ctx.strokeStyle = tailCore;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.quadraticCurveTo(cx1, cy1, endX, endY);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sonic Orbiting Golden Rings & 7 Chaos Emeralds when Super / Hyper!
    if (f.characterId === 'sonic') {
      const emeraldColors = ['#10B981', '#EF4444', '#38BDF8', '#FACC15', '#A855F7', '#F97316', '#FFFFFF'];
      ctx.save();
      const count = f.awakened ? 7 : 3;
      for (let i = 0; i < count; i++) {
        const a = t * (f.awakened ? 5.6 : 3.4) + (i * Math.PI * 2) / count;
        const ox = Math.cos(a) * (f.awakened ? 46 : 34);
        const oy = -48 + Math.sin(a) * (f.awakened ? 24 : 14);
        if (f.awakened) {
          ctx.fillStyle = emeraldColors[i % emeraldColors.length];
          ctx.beginPath();
          ctx.moveTo(ox, oy - 7);
          ctx.lineTo(ox + 6, oy);
          ctx.lineTo(ox, oy + 7);
          ctx.lineTo(ox - 6, oy);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(ox, oy, 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (auraProf.archetype === 'infinity-void') {
      // Gojo: Tilted rotating Limitless refraction rings & crisp cyan core glints
      ctx.globalAlpha = Math.min(0.9, 0.34 + intensity * 0.42);
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, auraY, 34 * s, 14 * s, t * 1.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = auraProf.secondary;
      ctx.beginPath();
      ctx.ellipse(0, auraY, 36 * s, 12 * s, -t * 1.1 + 0.9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (auraProf.archetype === 'malevolent-shrine') {
      // Sukuna: Diagonal red-black Shrine dismantle slash marks flickering around shoulders
      ctx.globalAlpha = Math.min(0.95, 0.38 + intensity * 0.45);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + t * 2.2;
        const px = Math.cos(ang) * 34 * s;
        const py = auraY + Math.sin(ang * 1.3) * 26 * s;
        ctx.strokeStyle = i % 2 === 0 ? '#EF4444' : '#09090B';
        ctx.lineWidth = i % 2 === 0 ? 2.6 : 3.2;
        ctx.beginPath();
        ctx.moveTo(px - 12 * s, py - 9 * s);
        ctx.lineTo(px + 12 * s, py + 9 * s);
        ctx.stroke();
      }
    } else if (auraProf.archetype === 'ten-shadows') {
      // Megumi: Bubbling ink-black shadow ground pool & rising cyan-rimmed shadow wisps
      ctx.globalAlpha = Math.min(0.9, 0.42 + intensity * 0.36);
      ctx.fillStyle = '#090D16';
      ctx.strokeStyle = '#0EA5E9';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, GROUND_Y - f.y + 3, 34 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const cyc = (t * 0.8 + i * 0.25) % 1;
        const wx = Math.sin(t * 2 + i * 1.7) * 24 * s;
        const wy = -cyc * 76 * s;
        ctx.fillStyle = i % 2 === 0 ? '#090D16' : '#0EA5E9';
        ctx.beginPath();
        ctx.moveTo(wx, wy - 10 * s);
        ctx.lineTo(wx + 4 * s, wy);
        ctx.lineTo(wx - 4 * s, wy);
        ctx.closePath();
        ctx.fill();
      }
    } else if (auraProf.archetype === 'black-flash') {
      // Yuji: Snapping crimson-black Black Flash lightning arcs crackling around fists & body
      ctx.globalAlpha = Math.min(0.95, 0.38 + intensity * 0.46);
      for (let b = 0; b < 4; b++) {
        const ang = (b * Math.PI) / 2 + t * 5.2;
        ctx.strokeStyle = b % 2 === 0 ? '#F43F5E' : '#09090B';
        ctx.lineWidth = b % 2 === 0 ? 2.4 : 3.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 14 * s, auraY + Math.sin(ang) * 12 * s);
        ctx.lineTo(Math.cos(ang + 0.25) * 29 * s, auraY + Math.sin(ang + 0.25) * 24 * s);
        ctx.lineTo(Math.cos(ang - 0.12) * 40 * s, auraY + Math.sin(ang - 0.12) * 32 * s);
        ctx.stroke();
      }
    } else {
      // Tailored orbiting wisps matching every other character's particleShape
      ctx.globalAlpha = Math.min(0.88, 0.34 + intensity * 0.42);
      const count = 4;
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / count + t * auraProf.orbitSpeed * 0.75;
        const wx = Math.cos(ang) * 32 * s;
        const wy = auraY + Math.sin(ang * 1.4 + i) * 24 * s;
        ctx.fillStyle = i % 2 === 0 ? auraCol : auraProf.core;
        ctx.strokeStyle = auraCol;
        if (auraProf.particleShape === 'ring') {
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(wx, wy, 5.5 * s, 0, Math.PI * 2);
          ctx.stroke();
        } else if (auraProf.particleShape === 'slash') {
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(wx - 7 * s, wy - 7 * s);
          ctx.lineTo(wx + 7 * s, wy + 7 * s);
          ctx.stroke();
        } else if (auraProf.particleShape === 'spark') {
          ctx.beginPath();
          ctx.moveTo(wx, wy - 6 * s);
          ctx.lineTo(wx + 4 * s, wy);
          ctx.lineTo(wx, wy + 6 * s);
          ctx.lineTo(wx - 4 * s, wy);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(wx, wy, 4.2 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  if (f.ragdollTimer > 0) {
    ctx.translate(0, isGiantScale ? -95 : -35);
    ctx.rotate(f.facing * -0.95);
    ctx.translate(0, isGiantScale ? 95 : 35);
  } else if (f.hitstunTimer > 0 || inGojoVoid) {
    ctx.rotate(f.facing * (isGiantScale ? -0.09 : inGojoVoid ? -0.14 : -0.18));
  }

  ctx.scale(f.facing, 1);

  const isSigAnim = isSignatureAnimating(f);
  const sigProg = isSigAnim ? getSignatureProgress(f) : 0;
  const sigPose = isSigAnim ? getSignaturePoseOffsets(f) : null;

  if (isSigAnim) {
    drawSignatureAnimationBack(ctx, f, cfg, sigProg);
  }

  const isMoving = Math.abs(f.vx) > 35 && f.grounded && !isSigAnim;
  const walkCycle = isMoving ? Math.sin(f.animTime * (isGiantScale ? 10 : 16)) : 0;
  const idleBob = f.grounded && !isMoving && !isSigAnim ? Math.sin(f.animTime * 5) * (isGiantScale ? 3.5 : 2) : 0;
  const isKicking =
    f.activeAction?.type === 'uppercut' ||
    f.activeAction?.moveKind === 'launcher-kick' ||
    f.activeAction?.moveKind === 'dive-kick' ||
    f.activeAction?.moveKind === 'direction-kick';
  const isAttacking = Boolean(f.activeAction && f.activeAction.type !== 'dash' && !isSigAnim);

  ctx.save();
  if (sigPose) {
    ctx.translate(0, sigPose.floatY);
    if (sigPose.bodyTilt !== 0) {
      const pivotY = isGiantScale ? -110 : -45;
      ctx.translate(0, pivotY);
      ctx.rotate(sigPose.bodyTilt);
      ctx.translate(0, -pivotY);
    }
  }

  if (isGiantMech) {
    drawGiantMechamaru(ctx, f, isAttacking, idleBob, walkCycle);
  } else if (isMahoraga) {
    drawMahoraga(ctx, f, isAttacking, idleBob, walkCycle);
  } else if (isAdminBeast) {
    drawAdminBeast(ctx, f, isAttacking, idleBob, walkCycle);
  } else {
    ctx.strokeStyle = '#07090f';
    ctx.lineWidth = 2.8;
    const pantsColor =
      f.characterId === 'sukuna' || f.characterId === 'meguna'
        ? '#18181B'
        : f.characterId === 'heian_sukuna'
        ? '#F8FAFC'
        : f.characterId === 'toji' || f.characterId === 'todo'
        ? '#E2E8F0'
        : cfg.outfitColor;

    // Stylized JJS Cel-Shaded Legs with Ankle Cuffs & Dual-Tone Sneaker Boots
    const legSpread = sigPose ? sigPose.legSpread : 0;
    const drawLeg2D = (ox: number, rot: number, legLen: number, isBack: boolean) => {
      ctx.save();
      ctx.translate(ox, -30 + idleBob);
      ctx.rotate(rot);
      ctx.fillStyle = pantsColor;
      roundRect(ctx, -7, 0, 14, legLen, 3);
      // Cel-shade inner shadow & front rim highlight
      ctx.fillStyle = isBack ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.2)';
      ctx.fillRect(-6, 1, 5.5, legLen - 8);
      if (!isBack) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(3.2, 2, 2.2, legLen - 10);
      }
      // Crisp ankle cuff + dual-tone sneaker
      ctx.fillStyle = cfg.accentOutfitColor;
      ctx.fillRect(-7, legLen - 8.5, 14, 3);
      ctx.fillStyle = '#09090B';
      roundRect(ctx, -7.2, legLen - 6, 15.5, 5, 2);
      ctx.fillStyle = f.characterId === 'yuji' ? '#E11D48' : '#F8FAFC';
      ctx.fillRect(3, legLen - 5, 5.5, 3);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-7, legLen - 2, 15.5, 2.4);
      ctx.restore();
    };
    drawLeg2D(-7, -walkCycle * 0.45 - legSpread, 30, true);
    drawLeg2D(7, isKicking ? -1.15 : walkCycle * 0.45 + legSpread, isKicking ? 34 : 30, false);

    // Instant Spirit Body of Distorted Killing armored torso OR Awakened Yuji->Sukuna white haori OR cel-shaded R6 Torso!
    const isMahitoTrueForm = f.characterId === 'mahito' && Boolean(f.superAwakened);
    const isYujiSukuna = f.characterId === 'yuji' && f.awakened;
    const bareTorso = f.characterId === 'sukuna' || f.characterId === 'heian_sukuna' || f.characterId === 'todo';
    ctx.fillStyle = isMahitoTrueForm
      ? '#1E1B4B'
      : isYujiSukuna
      ? '#F8FAFC'
      : bareTorso
      ? cfg.skinColor
      : cfg.outfitColor;
    roundRect(ctx, -16.5, -68 + idleBob, 33, 40, 4);
    // Bold anime cel-shade shadow & crisp rim highlight on torso
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-15.5, -66 + idleBob, 11, 36);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(10.5, -66 + idleBob, 4.5, 34);
    if (!bareTorso) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(-14, -67 + idleBob, 28, 3);
    }
    if (isMahitoTrueForm) {
      ctx.fillStyle = '#312E81';
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2;
      roundRect(ctx, -19, -71 + idleBob, 38, 16, 3);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-11, -52 + idleBob, 22, 4);
      ctx.fillRect(-9, -44 + idleBob, 18, 4);
      ctx.beginPath();
      ctx.moveTo(-19, -71 + idleBob);
      ctx.lineTo(-27, -83 + idleBob);
      ctx.lineTo(-10, -71 + idleBob);
      ctx.fill();
    }

  if (f.characterId === 'yuji') {
    if (isYujiSukuna) {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-16, -38 + idleBob, 32, 9);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-3, -66 + idleBob, 6, 28);
    } else {
      // Iconic Yuji crimson hoodie + chest belt
      ctx.fillStyle = '#E11D48';
      roundRect(ctx, -17, -71 + idleBob, 34, 12, 3);
      ctx.fillStyle = '#09090B';
      ctx.fillRect(-16, -33 + idleBob, 32, 5);
    }
  } else if (f.characterId === 'sukuna') {
    // Sukuna chest markings + wide black/crimson sash
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-13, -61 + idleBob, 9, 4);
    ctx.fillRect(4, -61 + idleBob, 9, 4);
    ctx.fillStyle = '#18181B';
    ctx.fillRect(-16, -38 + idleBob, 32, 10);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-16, -33 + idleBob, 32, 3);
  } else if (f.characterId === 'heian_sukuna') {
    // Heian Era true-form black cursed tattoo bands + white/gold/crimson royal kimono sash
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-14, -62 + idleBob, 10, 4.5);
    ctx.fillRect(4, -62 + idleBob, 10, 4.5);
    ctx.fillRect(-11, -54 + idleBob, 22, 2.5);
    ctx.fillRect(-9, -46 + idleBob, 18, 2.5);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-17, -38 + idleBob, 34, 10);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-17, -38 + idleBob, 34, 2.5);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-17, -32 + idleBob, 34, 3);
  } else if (f.characterId === 'meguna') {
    // Sleek obsidian Ten Shadows kimono with crimson/violet scarf & gold crest
    ctx.fillStyle = '#0B1020';
    ctx.fillRect(-16.5, -68 + idleBob, 33, 40);
    ctx.fillStyle = '#7E22CE';
    ctx.beginPath();
    ctx.moveTo(-17, -68 + idleBob);
    ctx.lineTo(17, -68 + idleBob);
    ctx.lineTo(4, -50 + idleBob);
    ctx.lineTo(-17, -56 + idleBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-16.5, -36 + idleBob, 33, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-3, -64 + idleBob, 6, 16);
  } else if (f.characterId === 'todo') {
    // Todo scarred chest + crisp white obi sash (+ Vibraslap prosthetic glint if awakened)
    ctx.strokeStyle = '#BE123C';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -63 + idleBob);
    ctx.lineTo(7, -45 + idleBob);
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-16, -37 + idleBob, 32, 8);
  } else if (f.characterId === 'hakari') {
    ctx.fillStyle = '#10B981';
    roundRect(ctx, -17, -69 + idleBob, 34, 9, 3);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-4, -60 + idleBob, 8, 32);
  } else if (f.characterId === 'nanami') {
    // Cream suit + yellow spotted tie
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-3, -67 + idleBob, 11, 24);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(1, -66 + idleBob, 5, 24);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(2, -59 + idleBob, 3, 2);
    ctx.fillRect(2, -52 + idleBob, 3, 2);
  } else if (f.characterId === 'yuta') {
    // White Jujutsu coat + gold button + katana scabbard across back
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(4, -62 + idleBob, 3.5, 3.5);
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -73 + idleBob);
    ctx.lineTo(13, -32 + idleBob);
    ctx.stroke();
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (f.characterId === 'mechamaru') {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(4, -52 + idleBob, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(-17, -69 + idleBob, 34, 7);
  } else if (f.characterId === 'hanami') {
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(-11, -66 + idleBob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (f.characterId === 'ryu') {
    ctx.fillStyle = '#E2E8F0';
    roundRect(ctx, -17, -70 + idleBob, 34, 10, 3);
  } else if (f.characterId === 'meimei') {
    ctx.fillStyle = '#334155';
    roundRect(ctx, -17, -68 + idleBob, 34, 9, 3);
  } else if (f.characterId === 'haruta') {
    ctx.fillStyle = '#C084FC';
    ctx.fillRect(-16, -42 + idleBob, 32, 7);
  } else if (f.characterId === 'charles') {
    ctx.fillStyle = '#F97316';
    roundRect(ctx, -17, -69 + idleBob, 34, 8, 3);
  } else if (f.characterId === 'locust') {
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.ellipse(-16, -52 + idleBob, 6, 18, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ADE80';
    roundRect(ctx, -2, -46 + idleBob, 20, 8, 3);
  } else if (f.characterId === 'toji') {
    // Coiled purple Inventory Curse Worm around Toji's compression shirt!
    ctx.fillStyle = '#A855F7';
    ctx.strokeStyle = '#3B0764';
    ctx.lineWidth = 2;
    roundRect(ctx, -17, -68 + idleBob, 34, 12, 5);
    ctx.fillStyle = '#C084FC';
    ctx.beginPath();
    ctx.arc(-15, -62 + idleBob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'uro') {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -52 + idleBob, 29, -0.8 + Math.sin(f.animTime * 4), 1.4 + Math.sin(f.animTime * 4));
    ctx.stroke();
  } else if (f.characterId === 'kuro') {
    ctx.fillStyle = '#3F3F46';
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-17, -54 + idleBob, 7, 22, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'inumaki') {
    // High zipped Jujutsu collar covering lower face
    ctx.fillStyle = '#1E1B4B';
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2;
    roundRect(ctx, -17, -80 + idleBob, 34, 18, 3);
  } else if (f.characterId === 'jogo') {
    ctx.fillStyle = '#EA580C';
    roundRect(ctx, -17, -69 + idleBob, 34, 10, 3);
  } else if (f.characterId === 'kenjaku') {
    // Monastic golden-crimson Kesa robes!
    ctx.fillStyle = '#991B1B';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    roundRect(ctx, -17, -69 + idleBob, 34, 14, 3);
  } else if (f.characterId === 'kashimo') {
    ctx.fillStyle = '#06B6D4';
    roundRect(ctx, -17, -68 + idleBob, 34, 8, 3);
  } else if (f.characterId === 'nobara') {
    ctx.fillStyle = '#FB7185';
    ctx.fillRect(-16, -40 + idleBob, 32, 6);
  } else if (f.characterId === 'maki') {
    ctx.fillStyle = '#10B981';
    ctx.fillRect(-16, -40 + idleBob, 32, 7);
  } else if (f.characterId === 'dagon') {
    ctx.fillStyle = '#06B6D4';
    roundRect(ctx, -17, -67 + idleBob, 34, 9, 3);
  } else if (f.characterId === 'uraume') {
    ctx.fillStyle = '#BAE6FD';
    roundRect(ctx, -17, -68 + idleBob, 34, 8, 3);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-16, -40 + idleBob, 32, 6);
  } else if (f.characterId === 'takaba') {
    // Iconic Half-Yellow / Half-Black comedian suit!
    ctx.fillStyle = '#18181B';
    ctx.fillRect(0, -68 + idleBob, 16, 40);
  } else if (f.characterId === 'yuki') {
    // Sleeveless navy battle top + gold frog clasps + crimson waist wrap
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(-2, -67 + idleBob, 4, 28);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(-2, -61 + idleBob, 8, 2.5);
    ctx.fillRect(-2, -55 + idleBob, 8, 2.5);
    ctx.fillStyle = '#881337';
    roundRect(ctx, -17, -40 + idleBob, 34, 9, 2);
  } else if (f.characterId === 'geto') {
    // Flowing golden monk Kesa sash across dark Jujutsu robe
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-16, -68 + idleBob);
    ctx.lineTo(16, -34 + idleBob);
    ctx.lineTo(16, -48 + idleBob);
    ctx.lineTo(-2, -68 + idleBob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (f.characterId === 'yorozu') {
    // Sleek dark kimono harness + glowing silver-violet shoulder plate
    ctx.fillStyle = '#1E1B4B';
    roundRect(ctx, -17, -46 + idleBob, 34, 10, 2);
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 1.8;
    roundRect(ctx, -19, -70 + idleBob, 38, 9, 3);
  } else if (f.characterId === 'kusakabe') {
    // Popped-collar beige trench coat + diagonal katana scabbard
    ctx.fillStyle = '#A8A29E';
    roundRect(ctx, -18, -70 + idleBob, 36, 12, 3);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-10, -61 + idleBob, 20, 26);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(0, -56 + idleBob, 3, 3);
    ctx.fillRect(0, -47 + idleBob, 3, 3);
  } else {
    // Standard crisp Jujutsu coat collar & brass button (Gojo, Megumi, Higuruma, Naoya, etc.)
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-16.5, -70 + idleBob, 33, 7);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(5, -62 + idleBob, 3.8, 3.8);
    ctx.fillRect(5, -52 + idleBob, 3.8, 3.8);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(1.5, -63 + idleBob, 1.8, 34);
  }

  // Authentic JJS Roblox R6 Beveled Block Head!
  if (f.characterId === 'jogo') {
    ctx.fillStyle = '#64748B';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2.6;
    roundRect(ctx, -16, -98 + idleBob, 32, 30, 8);
    // Volcano crater top + glowing magma
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-11, -106 + idleBob, 22, 10);
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.ellipse(0, -106 + idleBob, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Huge single Cyclops eye!
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(6, -83 + idleBob, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(7.5, -83 + idleBob, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.characterId === 'dagon') {
    ctx.fillStyle = '#EA580C';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2.6;
    roundRect(ctx, -16, -98 + idleBob, 32, 30, 8);
    // Flowing octopus tentacles over face
    ctx.strokeStyle = '#C2410C';
    ctx.lineWidth = 4;
    for (let tIdx = -1; tIdx <= 1; tIdx++) {
      ctx.beginPath();
      ctx.moveTo(tIdx * 6 + 3, -75 + idleBob);
      ctx.quadraticCurveTo(tIdx * 8 + 9, -63 + idleBob, tIdx * 6 + 4, -55 + idleBob);
      ctx.stroke();
    }
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(6, -85 + idleBob, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = cfg.skinColor;
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2.6;
    roundRect(ctx, -16, -98 + idleBob, 32, 30, 7);

    // Expressive JJS Roblox Anime Face & Signature Eyes/Blindfold/Marks
    if (f.characterId === 'gojo') {
      if (f.awakened) {
        // Radiant Six Eyes!
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(3, -86 + idleBob, 9, 5);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(5, -85.5 + idleBob, 5, 4);
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(6.5, -84.5 + idleBob, 2, 2);
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(2, -88 + idleBob);
        ctx.lineTo(13, -87 + idleBob);
        ctx.stroke();
      } else {
        // Sleek wraparound Gojo blindfold
        ctx.fillStyle = '#090b10';
        ctx.fillRect(-15.5, -90 + idleBob, 31.5, 10);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-14, -88 + idleBob, 28, 2);
      }
      // Confident battle smirk
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(3, -75 + idleBob);
      ctx.quadraticCurveTo(8, -73 + idleBob, 11, -76 + idleBob);
      ctx.stroke();
    } else if (f.characterId === 'nanami') {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(2, -87 + idleBob, 12, 5.5);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(2, -87 + idleBob, 12, 5.5);
    } else if (f.characterId === 'choso') {
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(-14, -84 + idleBob, 28, 4.5);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(5, -87 + idleBob, 6, 3);
    } else if (f.characterId === 'hanami') {
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(4, -86 + idleBob);
      ctx.quadraticCurveTo(18, -99 + idleBob, 12, -109 + idleBob);
      ctx.stroke();
    } else if (f.characterId === 'haruta') {
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(4, -81 + idleBob, 5, 3);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(4, -87 + idleBob, 7, 4);
    } else if (f.characterId === 'locust') {
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(3, -86 + idleBob, 9, 5);
    } else if (f.characterId === 'kuro') {
      ctx.fillStyle = '#A3E635';
      ctx.fillRect(3, -86 + idleBob, 8, 4.5);
    } else if (f.characterId === 'inumaki') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(3, -86 + idleBob, 8, 4.5);
      ctx.fillStyle = '#A855F7';
      ctx.fillRect(5, -85.5 + idleBob, 5, 3.5);
      ctx.fillRect(6, -77 + idleBob, 4, 2);
    } else if (f.characterId === 'toji') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(3, -86 + idleBob, 8, 4.5);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(5, -85.5 + idleBob, 5, 3.5);
      ctx.fillStyle = '#BE123C';
      ctx.fillRect(8, -75 + idleBob, 5, 2.2);
    } else if (f.characterId === 'kenjaku') {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(4, -85 + idleBob, 7, 3.5);
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -91 + idleBob);
      ctx.lineTo(13, -91 + idleBob);
      ctx.stroke();
    } else if (f.characterId === 'kashimo') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(3, -86 + idleBob, 8, 4.5);
      ctx.fillStyle = f.awakened ? '#E879F9' : '#06B6D4';
      ctx.fillRect(5, -85.5 + idleBob, 5, 3.5);
    } else if (f.characterId === 'maki') {
      ctx.fillStyle = '#10B981';
      ctx.fillRect(2, -87 + idleBob, 12, 5.5);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(2, -87 + idleBob, 12, 5.5);
    } else if (f.characterId === 'uraume') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(3, -86 + idleBob, 8, 4.5);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(5, -85.5 + idleBob, 5, 3.5);
    } else {
      const isSukunaEyes =
        f.characterId === 'sukuna' ||
        f.characterId === 'heian_sukuna' ||
        f.characterId === 'meguna' ||
        f.characterId === 'mechamaru' ||
        (f.characterId === 'yuji' && f.awakened);
      const irisColor = f.characterId === 'meguna'
        ? '#C084FC'
        : isSukunaEyes
        ? '#EF4444'
        : f.characterId === 'yuki'
        ? '#F59E0B'
        : f.characterId === 'yorozu'
        ? '#C084FC'
        : f.characterId === 'geto'
        ? '#6366F1'
        : f.characterId === 'kusakabe'
        ? '#64748B'
        : '#0F172A';
      // Crisp almond anime eye with upper lash wing + dual catchlights!
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(2, -84 + idleBob);
      ctx.quadraticCurveTo(7.5, -89.5 + idleBob, 13.5, -84 + idleBob);
      ctx.quadraticCurveTo(7.5, -80 + idleBob, 2, -84 + idleBob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = irisColor;
      ctx.beginPath();
      ctx.arc(8.2, -84 + idleBob, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090B10';
      ctx.beginPath();
      ctx.arc(8.4, -84 + idleBob, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(7.1, -85.2 + idleBob, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(9.8, -82.8 + idleBob, 0.6, 0, Math.PI * 2);
      ctx.fill();
      // Tapered upper lash
      ctx.strokeStyle = '#07090F';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(1.5, -84.2 + idleBob);
      ctx.quadraticCurveTo(7.5, -90 + idleBob, 14.2, -85 + idleBob);
      ctx.stroke();

      if (f.characterId === 'yuki' || f.characterId === 'yorozu' || f.characterId === 'nobara') {
        ctx.fillStyle = 'rgba(244,63,94,0.24)';
        ctx.beginPath();
        ctx.ellipse(6, -79 + idleBob, 3.5, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.characterId === 'kusakabe') {
        ctx.fillStyle = 'rgba(51,65,85,0.45)';
        ctx.fillRect(4, -71 + idleBob, 8, 1.8);
      }

      if (isSukunaEyes && f.characterId !== 'mechamaru') {
        ctx.fillStyle = '#090b10';
        ctx.fillRect(-10, -92 + idleBob, 14, 2.5);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(5, -79.5 + idleBob, 5, 2);
      } else if (f.characterId === 'yuji') {
        ctx.fillStyle = '#090b10';
        ctx.fillRect(5, -79.5 + idleBob, 4, 2);
      }
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(2.5, -89.5 + idleBob);
      ctx.lineTo(13.5, -87.5 + idleBob);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3, -74.8 + idleBob);
      ctx.quadraticCurveTo(7.5, -73 + idleBob, 11, -76 + idleBob);
      ctx.stroke();
    }

    if (f.characterId === 'ryu') {
      const isRyuBeaming =
        f.activeAction?.moveId === 'granite-blast' ||
        f.activeAction?.moveId === 'max-granite-blast' ||
        (f.activeAction?.type === 'm1' && f.m1Step === 0 && f.activeAction.elapsed >= f.activeAction.windup * 0.5);
      ctx.save();
      if (isRyuBeaming) {
        ctx.translate(2, -84 + idleBob);
        ctx.rotate(0.28);
        ctx.translate(-2, 84 - idleBob);
      }
      ctx.fillStyle = cfg.hairColor;
      ctx.beginPath();
      ctx.moveTo(-16, -90 + idleBob);
      ctx.lineTo(-12, -104 + idleBob);
      ctx.lineTo(20, -110 + idleBob);
      ctx.lineTo(26, -93 + idleBob);
      ctx.lineTo(10, -89 + idleBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (
        f.passiveCharge >= 45 ||
        f.m1Step === 2 ||
        isRyuBeaming ||
        f.awakened
      ) {
        const tipColor = isRyuBeaming
          ? '#38BDF8'
          : f.passiveCharge >= 90 && !f.awakened
          ? '#EF4444'
          : '#38BDF8';
        const chargeR = isRyuBeaming
          ? 12 + Math.min(8, (f.activeAction?.holdTime || 0) * 12) + Math.sin(f.animTime * 34) * 3
          : 6 + Math.sin(f.animTime * 22) * 2;
        ctx.fillStyle = tipColor;
        ctx.beginPath();
        ctx.arc(24, -100 + idleBob, chargeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(24, -100 + idleBob, chargeR * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (f.characterId !== 'hanami' && f.characterId !== 'locust') {
      // Layered JJS Hair Cap + Glossy Anime Highlight Band + Sharp Spikes + Sideburn!
      ctx.fillStyle = cfg.hairColor;
      ctx.beginPath();
      ctx.moveTo(-18, -84 + idleBob);
      ctx.lineTo(-18, -100 + idleBob);
      ctx.lineTo(-11, -110 + idleBob);
      ctx.lineTo(-2, -103 + idleBob);
      ctx.lineTo(6, -112 + idleBob);
      ctx.lineTo(13.5, -101 + idleBob);
      ctx.lineTo(19, -102 + idleBob);
      ctx.lineTo(15.5, -88.5 + idleBob);
      ctx.lineTo(11, -90 + idleBob);
      ctx.lineTo(-6, -88 + idleBob);
      ctx.lineTo(-12, -83 + idleBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glossy anime hair sheen streak
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(-10, -99 + idleBob);
      ctx.lineTo(2, -103 + idleBob);
      ctx.lineTo(8, -99 + idleBob);
      ctx.lineTo(-4, -95 + idleBob);
      ctx.closePath();
      ctx.fill();

      if (f.characterId === 'todo') {
        ctx.fillStyle = cfg.hairColor;
        ctx.beginPath();
        ctx.arc(-4, -108 + idleBob, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (f.characterId === 'yuki') {
        // Flowing high golden ponytail + crimson hair tie!
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(-14, -98 + idleBob);
        ctx.quadraticCurveTo(-30, -96 + idleBob, -34, -76 + idleBob);
        ctx.quadraticCurveTo(-24, -78 + idleBob, -15, -88 + idleBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E11D48';
        ctx.fillRect(-17, -100 + idleBob, 5, 6);
      } else if (f.characterId === 'yorozu') {
        // Sleek long dark-violet hair drape
        ctx.fillStyle = cfg.hairColor;
        ctx.beginPath();
        ctx.moveTo(-16, -96 + idleBob);
        ctx.lineTo(-22, -62 + idleBob);
        ctx.lineTo(-10, -68 + idleBob);
        ctx.lineTo(-12, -90 + idleBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (f.characterId === 'meimei') {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(8, -94 + idleBob, 5, 22);
      } else if (f.characterId === 'kenjaku') {
        ctx.fillStyle = '#09090B';
        ctx.fillRect(-18, -96 + idleBob, 7, 30);
        ctx.beginPath();
        ctx.arc(-7, -106 + idleBob, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.characterId === 'naruto' && f.awakened) {
        // Glowing pointed Kurama Nine-Tails Fox Ears + crimson eye glint!
        const earCol = f.superAwakened ? '#EF4444' : '#F97316';
        ctx.fillStyle = earCol;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.6;
        for (const ex of [-10, 6]) {
          ctx.beginPath();
          ctx.moveTo(ex - 5, -104 + idleBob);
          ctx.lineTo(ex, -124 + idleBob);
          ctx.lineTo(ex + 6, -104 + idleBob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (f.characterId === 'sonic') {
        // Swept-back iconic hedgehog quills (blazing gold in Super Sonic, rainbow prism in Hyper Sonic!)
        const prism = ['#FACC15', '#38BDF8', '#10B981', '#EC4899', '#FFFFFF'];
        ctx.fillStyle = f.superAwakened
          ? prism[Math.floor(f.animTime * 14) % prism.length]
          : f.awakened
          ? '#FACC15'
          : '#1D4ED8';
        ctx.strokeStyle = f.awakened ? '#FEF08A' : '#09090B';
        ctx.lineWidth = 2;
        const lift = f.awakened ? -14 : 0;
        for (let q = 0; q < 3; q++) {
          ctx.beginPath();
          ctx.moveTo(-6, -98 + idleBob + q * 5);
          ctx.lineTo(-34 - q * 3, -92 + idleBob + lift + q * 11);
          ctx.lineTo(-10, -82 + idleBob + q * 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (f.characterId === 'maki') {
        ctx.fillStyle = '#064E3B';
        ctx.beginPath();
        ctx.moveTo(-14, -93 + idleBob);
        ctx.lineTo(-28, -87 + idleBob);
        ctx.lineTo(-24, -75 + idleBob);
        ctx.closePath();
        ctx.fill();
      } else if (f.characterId === 'uraume') {
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(6, -98 + idleBob, 5, 14);
      } else if (f.characterId === 'geto') {
        // Long dark hair flowing down back + signature top bun with gold band
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.moveTo(-17, -96 + idleBob);
        ctx.lineTo(-24, -64 + idleBob);
        ctx.lineTo(-11, -68 + idleBob);
        ctx.lineTo(-12, -90 + idleBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-8, -108 + idleBob, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(-13, -104 + idleBob, 10, 2.8);
      } else if (f.characterId === 'zoro') {
        // Zoro short spiky moss-green hair + gold ear studs + back sword hilts!
        ctx.fillStyle = f.awakened ? '#22C55E' : '#16A34A';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-14, -92 + idleBob);
        ctx.lineTo(-16, -108 + idleBob);
        ctx.lineTo(-8, -116 + idleBob);
        ctx.lineTo(-2, -110 + idleBob);
        ctx.lineTo(5, -118 + idleBob);
        ctx.lineTo(12, -109 + idleBob);
        ctx.lineTo(17, -102 + idleBob);
        ctx.lineTo(12, -92 + idleBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Diagonal red-wrapped scabbards behind hip
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-14, -56 + idleBob);
        ctx.lineTo(-34, -40 + idleBob);
        ctx.stroke();
      } else if (f.characterId === 'vegeta') {
        // Iconic tall flame-shaped spiky Saiyan hair (turns violet in Ultra Ego!)
        ctx.fillStyle = f.superAwakened ? '#A855F7' : f.awakened ? '#38BDF8' : '#09090B';
        ctx.strokeStyle = f.awakened ? '#E9D5FF' : '#09090B';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-14, -92 + idleBob);
        ctx.lineTo(-20, -116 + idleBob);
        ctx.lineTo(-11, -114 + idleBob);
        ctx.lineTo(-3, -134 + idleBob);
        ctx.lineTo(6, -116 + idleBob);
        ctx.lineTo(15, -124 + idleBob);
        ctx.lineTo(17, -96 + idleBob);
        ctx.lineTo(10, -90 + idleBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (f.characterId === 'sasuke') {
        // Sweeping spiky blue-black Uchiha hair + purple collar + red/violet eye glint
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#6366F1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-15, -90 + idleBob);
        ctx.lineTo(-28, -98 + idleBob);
        ctx.lineTo(-19, -108 + idleBob);
        ctx.lineTo(-25, -118 + idleBob);
        ctx.lineTo(-6, -114 + idleBob);
        ctx.lineTo(4, -118 + idleBob);
        ctx.lineTo(16, -106 + idleBob);
        ctx.lineTo(15, -88 + idleBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Sharingan crimson dot glint
        ctx.fillStyle = f.awakened ? '#A855F7' : '#EF4444';
        ctx.beginPath();
        ctx.arc(8, -90 + idleBob, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.characterId === 'saitama') {
        // Smooth shiny bald crown + billowing white cape!
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.ellipse(-4, -106 + idleBob, 5, 3, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-10, -78 + idleBob);
        ctx.quadraticCurveTo(-34 - Math.sin(f.animTime * 8) * 6, -54 + idleBob, -40, -18 + idleBob);
        ctx.lineTo(-16, -24 + idleBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (f.characterId === 'kuro') {
        ctx.strokeStyle = '#84CC16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(4, -101 + idleBob);
        ctx.quadraticCurveTo(18, -116 + idleBob, 24, -110 + idleBob);
        ctx.stroke();
      }
    }
  }

  const isWeaponUser =
    f.characterId === 'yuta' ||
    f.characterId === 'toji' ||
    f.characterId === 'kuro' ||
    f.characterId === 'haruta' ||
    f.characterId === 'nanami' ||
    f.characterId === 'higuruma' ||
    f.characterId === 'naoya' ||
    f.characterId === 'meimei' ||
    f.characterId === 'charles' ||
    f.characterId === 'megumi' ||
    f.characterId === 'kashimo' ||
    f.characterId === 'nobara' ||
    f.characterId === 'maki' ||
    f.characterId === 'geto' ||
    f.characterId === 'kusakabe' ||
    f.characterId === 'yorozu' ||
    f.characterId === 'ichigo' ||
    f.characterId === 'tanjiro' ||
    f.characterId === 'zoro' ||
    f.characterId === 'sasuke';

  const isAttacking = Boolean(f.activeAction && f.activeAction.type !== 'dash' && !isSigAnim);
  const swingProg = f.activeAction
    ? Math.min(1, f.activeAction.elapsed / Math.max(0.08, f.activeAction.duration))
    : 0;
  const auraProf2D = getAuraProfile(f.characterId);
  const comboImpulse = isAttacking ? fluidComboCurve(swingProg) : 0;
  const step2D = f.m1Step % 4;
  let punchAngle = f.blocking ? -1.1 : walkCycle * 0.35;
  if (sigPose) {
    punchAngle = sigPose.armAngle;
  } else if (f.characterId === 'ryu' && (f.activeAction?.moveId === 'granite-blast' || f.activeAction?.moveId === 'max-granite-blast')) {
    punchAngle = -1.65; // Hand bracing slick pompadour cannon!
  } else if (f.activeAction?.type === 'downslam') {
    punchAngle = -1.85 * (1 - swingProg) + 1.05 * swingProg;
  } else if (f.activeAction?.type === 'uppercut') {
    punchAngle = 0.65 * (1 - swingProg) - 1.95 * swingProg;
  } else if (isAttacking) {
    if (auraProf2D.style === 'gojo') {
      punchAngle = step2D === 0 ? -0.35 * comboImpulse : step2D === 1 ? -1.25 * comboImpulse : step2D === 2 ? -0.55 : -0.05 * comboImpulse;
    } else if (auraProf2D.style === 'sukuna') {
      punchAngle = step2D === 0 ? -1.1 * comboImpulse : step2D === 1 ? 0.95 * comboImpulse : step2D === 2 ? -0.45 * comboImpulse : -2.1 + swingProg * 2.95;
    } else if (auraProf2D.style === 'megumi') {
      punchAngle = step2D === 0 ? -0.75 * comboImpulse : step2D === 1 ? -1.15 : step2D === 2 ? -0.25 * comboImpulse : -1.85 * comboImpulse;
    } else if (auraProf2D.style === 'yuji') {
      punchAngle = step2D === 0 ? -0.18 * comboImpulse : step2D === 1 ? -0.95 + comboImpulse * 1.15 : step2D === 2 ? -0.7 : 0.25 - comboImpulse * 0.48;
    } else if (isWeaponUser) {
      punchAngle = step2D % 2 === 0 ? -1.25 + (comboImpulse + 0.35) * 1.55 : 0.85 - (comboImpulse + 0.35) * 1.55;
    } else {
      punchAngle = step2D % 2 === 0 ? -0.22 * comboImpulse : -0.82 + comboImpulse * 0.95;
    }
  } else if (auraProf2D.style === 'gojo') {
    punchAngle = -0.72 + Math.sin(f.animTime * 2.6) * 0.06;
  } else if (auraProf2D.style === 'sukuna') {
    punchAngle = 0.28 + Math.sin(f.animTime * 3.1) * 0.08;
  } else if (auraProf2D.style === 'megumi') {
    punchAngle = -0.86 + Math.sin(f.animTime * 3.2) * 0.06;
  } else if (auraProf2D.style === 'yuji') {
    punchAngle = -1.04 + Math.sin(f.animTime * 5.2) * 0.12;
  } else if (isWeaponUser) {
    punchAngle = -0.38;
  }

  // Sturdy R6 Blocky Arm + Skin Hand Block
  ctx.save();
  ctx.translate(4, -58 + idleBob);
  ctx.rotate(punchAngle);
  const armLen = isAttacking ? 29 : 21;
  ctx.fillStyle = isYujiSukuna ? '#F8FAFC' : bareTorso ? cfg.skinColor : cfg.outfitColor;
  roundRect(ctx, 0, -6, armLen - 5, 12, 3);
  ctx.fillStyle = cfg.skinColor;
  roundRect(ctx, armLen - 6, -5.5, 8, 11, 2.5);

  // Hand-held Swinging Swords, Katanas, Axes, Cleavers & Spears!
  const handX = isAttacking ? 24 : 17;
  if (f.characterId === 'yuta') {
    // Sleek curved Yuta katana + gold tsuba + glowing rose-pink cursed energy edge!
    ctx.fillStyle = '#18181B';
    ctx.fillRect(handX - 5, -3, 12, 6);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(handX + 5, -7, 3, 14);
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(handX + 8, -2.5);
    ctx.quadraticCurveTo(handX + 34, -5, handX + 54, -1);
    ctx.lineTo(handX + 49, 2.5);
    ctx.quadraticCurveTo(handX + 30, 1, handX + 8, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'toji') {
    const w = f.tojiWeapon || 'katana';
    if (w === 'katana') {
      // Split Soul Katana (fur-wrapped hilt + radiant soul blade)
      ctx.fillStyle = '#09090B';
      ctx.fillRect(handX - 5, -3, 11, 6);
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(handX + 4, -6, 3, 12);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(handX + 7, -3);
      ctx.lineTo(handX + 52, -4);
      ctx.lineTo(handX + 46, 2.5);
      ctx.lineTo(handX + 7, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (w === 'spear') {
      // Inverted Spear of Heaven (twin reversed prongs + chain)
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(handX - 4, -3, 12, 6);
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(handX + 8, -4);
      ctx.lineTo(handX + 34, -9);
      ctx.lineTo(handX + 48, 0);
      ctx.lineTo(handX + 26, 8);
      ctx.lineTo(handX + 8, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Playful Cloud red 3-section nunchaku
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(handX, 0);
      ctx.lineTo(handX + 14, -9);
      ctx.lineTo(handX + 28, 5);
      ctx.lineTo(handX + 44, -4);
      ctx.stroke();
    }
  } else if (f.characterId === 'kuro') {
    // Jagged Festering Life Blade cleaver with lime-green cursed veins
    ctx.fillStyle = '#18181B';
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(handX, -5);
    ctx.lineTo(handX + 44, -12);
    ctx.lineTo(handX + 48, 7);
    ctx.lineTo(handX + 6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#A3E635';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(handX + 8, 0);
    ctx.lineTo(handX + 38, -3);
    ctx.stroke();
  } else if (f.characterId === 'haruta') {
    // Iconic Hand-Hilt Miracle Sword (pale hand guard + violet-silver broadsword)
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(handX + 5, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#C084FC';
    ctx.beginPath();
    ctx.moveTo(handX + 9, -3.5);
    ctx.lineTo(handX + 47, 0);
    ctx.lineTo(handX + 9, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'nanami') {
    // Bandaged 7:3 Ratio Blunt Cleaver with black straps
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.fillRect(handX, -5, 34, 9);
    ctx.strokeRect(handX, -5, 34, 9);
    ctx.fillStyle = '#090b10';
    ctx.fillRect(handX + 8, -5, 4, 9);
    ctx.fillRect(handX + 19, -5, 4, 9);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(handX + 24, -5, 10, 2.5);
  } else if (f.characterId === 'higuruma') {
    if (f.awakened) {
      // Radiant golden Executioner's Sword!
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.fillRect(handX, -4, 50, 7);
      ctx.strokeRect(handX, -4, 50, 7);
      ctx.fillRect(handX + 10, -11, 5, 22);
    } else {
      // Courtroom wooden gavel
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.fillRect(handX, -2, 22, 4);
      ctx.fillRect(handX + 18, -9, 10, 18);
      ctx.strokeRect(handX + 18, -9, 10, 18);
    }
  } else if (f.characterId === 'naoya') {
    // Gleaming Projection Tanto dagger (drawn sharply on swings!)
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(handX - 2, -2, 8, 4);
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(handX + 6, -3);
    ctx.lineTo(handX + 32, 0);
    ctx.lineTo(handX + 6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'meimei') {
    // Giant double-bladed Black Bird Battle Axe!
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(handX - 10, -2.5, 48, 5);
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(handX + 24, -18);
    ctx.quadraticCurveTo(handX + 42, -10, handX + 36, 0);
    ctx.quadraticCurveTo(handX + 42, 10, handX + 24, 18);
    ctx.lineTo(handX + 20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'charles') {
    // G-Warstaff giant gold & ink fountain-pen spear
    ctx.fillStyle = '#78350F';
    ctx.fillRect(handX - 8, -2.5, 42, 5);
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(handX + 34, -5);
    ctx.lineTo(handX + 54, 0);
    ctx.lineTo(handX + 34, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'megumi' && isAttacking) {
    // Jet-Black Shadow Katana materializing during Megumi's melee slashes!
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(handX, -2.5);
    ctx.lineTo(handX + 44, -3.5);
    ctx.lineTo(handX + 39, 2.5);
    ctx.lineTo(handX, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'kashimo') {
    // Electrified Cyan Nyoi Bo Staff!
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = f.awakened ? '#E879F9' : '#38BDF8';
    ctx.lineWidth = 2.5;
    ctx.fillRect(handX - 18, -3, 62, 6);
    ctx.strokeRect(handX - 18, -3, 62, 6);
  } else if (f.characterId === 'nobara') {
    // Nobara's Cursed Iron Hammer!
    ctx.fillStyle = '#78350F';
    ctx.fillRect(handX - 2, -2, 22, 4);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 2;
    ctx.fillRect(handX + 16, -10, 12, 20);
    ctx.strokeRect(handX + 16, -10, 12, 20);
  } else if (f.characterId === 'maki') {
    // Awakened Maki's Split Soul Katana (glows crimson during Dragon-Bone Burst!)
    const isDragonBone = f.activeAction?.moveId === 'dragon-bone-release' || f.activeAction?.moveId === 'dragon-bone-overdrive';
    ctx.fillStyle = '#18181B';
    ctx.fillRect(handX - 5, -3, 12, 6);
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = isDragonBone ? '#E11D48' : '#10B981';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(handX + 7, -3);
    ctx.lineTo(handX + 52, -4);
    ctx.lineTo(handX + 46, 3);
    ctx.lineTo(handX + 7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'geto') {
    // Geto Playful Cloud 3-section crimson staff
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(handX, 0);
    ctx.lineTo(handX + 15, -9);
    ctx.lineTo(handX + 29, 5);
    ctx.lineTo(handX + 46, -4);
    ctx.stroke();
  } else if (f.characterId === 'kusakabe') {
    // Kusakabe New Shadow Style Jujutsu Katana
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(handX - 5, -3, 12, 6);
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(handX + 7, -3);
    ctx.lineTo(handX + 54, -4);
    ctx.lineTo(handX + 48, 3);
    ctx.lineTo(handX + 7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'yorozu') {
    // Yorozu Liquid Metal Lance
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(handX + 2, -4);
    ctx.lineTo(handX + 54, 0);
    ctx.lineTo(handX + 2, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'ichigo') {
    // Ichigo Zangetsu / Bankai Tensa Zangetsu
    ctx.fillStyle = '#09090B';
    ctx.fillRect(handX - 6, -3, 14, 6);
    if (f.awakened) {
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(handX + 8, -3.5);
      ctx.lineTo(handX + 66, -2.5);
      ctx.lineTo(handX + 58, 3.5);
      ctx.lineTo(handX + 8, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0EA5E9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(handX + 8, -8);
      ctx.lineTo(handX + 62, -3);
      ctx.lineTo(handX + 54, 7);
      ctx.lineTo(handX + 8, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (f.characterId === 'tanjiro') {
    // Tanjiro Black Nichirin Blade (glows Water cyan or Hinokami Sun flame!)
    ctx.fillStyle = '#09090B';
    ctx.fillRect(handX - 5, -3, 12, 6);
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = f.awakened ? '#F97316' : '#06B6D4';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(handX + 7, -2.5);
    ctx.lineTo(handX + 54, -3.5);
    ctx.lineTo(handX + 49, 2.5);
    ctx.lineTo(handX + 7, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'zoro') {
    // Zoro Enma Katana (glows green-black King of Hell Haki when awakened!)
    ctx.fillStyle = '#7C3AED';
    ctx.fillRect(handX - 6, -3, 14, 6);
    ctx.fillStyle = f.awakened ? '#09090B' : '#E2E8F0';
    ctx.strokeStyle = f.awakened ? '#22C55E' : '#10B981';
    ctx.lineWidth = f.awakened ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.moveTo(handX + 8, -2.5);
    ctx.lineTo(handX + 60, -4);
    ctx.lineTo(handX + 54, 2.5);
    ctx.lineTo(handX + 8, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'sasuke') {
    // Sasuke Kusanagi Straight Sword w/ crackling Chidori edge!
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(handX - 5, -2.5, 12, 5);
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = f.awakened ? '#A855F7' : '#38BDF8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(handX + 7, -2);
    ctx.lineTo(handX + 58, -1.5);
    ctx.lineTo(handX + 54, 2.5);
    ctx.lineTo(handX + 7, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.characterId === 'saitama') {
    // Signature red hero boxing glove!
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(handX + 6, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const hideHandOrb =
    f.characterId === 'ryu' &&
    (f.activeAction?.moveId === 'granite-blast' || f.activeAction?.moveId === 'max-granite-blast');
  if (!hideHandOrb) {
    if (f.activeAction?.isHoldCharging) {
      ctx.fillStyle = cfg.primaryColor;
      ctx.beginPath();
      ctx.arc(28, 0, 10 + Math.sin(f.animTime * 24) * 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (isAttacking || f.awakened) {
      ctx.fillStyle = cfg.primaryColor;
      ctx.beginPath();
      ctx.arc(isAttacking ? 30 : 21, 0, isAttacking ? 8 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Gojo Infinity passive barrier shimmer + Six Eyes orbiting Blue & Red spheres!
  if (f.characterId === 'gojo' && (f.passiveCharge >= 60 || f.awakened)) {
    ctx.strokeStyle = f.awakened ? 'rgba(129, 140, 248, 0.7)' : 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -50, 40 + Math.sin(f.animTime * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
    if (f.awakened) {
      const orbAng = f.animTime * 3.5;
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath();
      ctx.arc(Math.cos(orbAng) * 32, -64 + Math.sin(orbAng) * 14, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(Math.cos(orbAng + Math.PI) * 32, -64 + Math.sin(orbAng + Math.PI) * 14, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Yuji Black Flash Zone crimson-black fists
  if (f.characterId === 'yuji' && f.buffTimer > 0) {
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(16, -54, 15 + Math.sin(f.animTime * 20) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(16, -54, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Yuji Delayed Divergent Fist orb pulsing on enemy
  if (f.pendingDivergent) {
    ctx.save();
    ctx.scale(f.facing, 1);
    const pulse = 10 + Math.sin(f.animTime * 28) * 3;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.arc(f.pendingDivergent.x - f.x, f.pendingDivergent.y - f.y, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Sukuna / Heian Sukuna / Meguna (OR Awakened Yuji!) iconic black curse markings + Heian FOUR arms + floating Mahoraga Wheel!
  if (f.characterId === 'sukuna' || f.characterId === 'heian_sukuna' || f.characterId === 'meguna' || isYujiSukuna) {
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-10, -78 + idleBob, 6, 2);
    ctx.fillRect(-13, -55 + idleBob, 26, 2);
    ctx.fillRect(-11, -46 + idleBob, 22, 2);

    if (f.characterId === 'heian_sukuna') {
      // PERMANENT lower pair of muscular Heian arms with cursed wrist bands & crimson-gold slash halo!
      ctx.save();
      ctx.fillStyle = cfg.skinColor;
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 2.2;
      const lowerSwing = isAttacking ? -0.35 : Math.sin(f.animTime * 4) * 0.08;
      // Front lower arm
      ctx.save();
      ctx.translate(10, -45 + idleBob);
      ctx.rotate(lowerSwing);
      roundRect(ctx, -2, -4, 26, 9, 4);
      ctx.fillStyle = '#09090B';
      ctx.fillRect(10, -4, 4, 9);
      ctx.fillRect(17, -4, 3, 9);
      ctx.restore();
      // Back lower arm
      ctx.save();
      ctx.translate(-10, -45 + idleBob);
      ctx.rotate(-lowerSwing * 0.7 - 0.15);
      ctx.fillStyle = cfg.skinColor;
      roundRect(ctx, -24, -4, 26, 9, 4);
      ctx.fillStyle = '#09090B';
      ctx.fillRect(-14, -4, 4, 9);
      ctx.fillRect(-20, -4, 3, 9);
      ctx.restore();
      // Sovereign crimson-gold Calamity halo behind shoulders
      ctx.translate(0, -64 + idleBob);
      ctx.rotate(f.animTime * 1.6);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
        ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
        ctx.stroke();
      }
      ctx.restore();
      // Floating Heian Chant progress runes (1 → 3 → 2 → 1 → R)
      const cStep = f.heianChantStep ?? 0;
      if (cStep > 0) {
        ctx.save();
        const glyphs = ['1', '3', '2', '1'];
        for (let gi = 0; gi < 4; gi++) {
          const lit = gi < cStep;
          const gx = (gi - 1.5) * 20;
          const gy = -128 + idleBob + Math.sin(f.animTime * 6 + gi) * 3;
          ctx.fillStyle = lit ? (cStep >= 4 ? '#FACC15' : '#DC2626') : 'rgba(15,23,42,0.75)';
          ctx.strokeStyle = lit ? '#FEF08A' : 'rgba(255,255,255,0.25)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(gx, gy, lit ? 8.5 : 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = lit ? '#09090B' : '#94A3B8';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(glyphs[gi], gx, gy);
        }
        ctx.restore();
      }
    } else if (f.characterId === 'meguna') {
      // PERMANENT swirling Ten Shadows ink pool beneath Meguna
      ctx.save();
      ctx.fillStyle = 'rgba(88, 28, 135, 0.45)';
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 38 + Math.sin(f.animTime * 4) * 3, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // PERMANENT floating golden Eight-Handled Mahoraga Dharma Wheel above head!
      const wheelY = -118 + idleBob;
      ctx.translate(0, wheelY);
      ctx.rotate(f.animTime * (isAttacking || f.awakened ? 4.2 : 1.5));
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      for (let sp = 0; sp < 8; sp++) {
        const a = (sp * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
        ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
        ctx.stroke();
      }
      ctx.restore();
    } else if (f.characterId === 'sukuna' && f.awakened) {
      // Lower pair of Heian Sukuna arms!
      ctx.fillStyle = cfg.skinColor;
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 2;
      roundRect(ctx, 2, -46 + idleBob, 22, 8, 3);
    }

    if (f.awakened || f.passiveCharge >= 60 || f.characterId === 'heian_sukuna' || f.characterId === 'meguna') {
      ctx.strokeStyle =
        f.characterId === 'meguna' ? 'rgba(168, 85, 247, 0.7)' : 'rgba(220, 38, 38, 0.65)';
      ctx.lineWidth = f.characterId === 'heian_sukuna' ? 2.8 : 2;
      ctx.beginPath();
      ctx.arc(0, -50, f.characterId === 'heian_sukuna' ? 46 : 42, -0.8 + Math.sin(f.animTime * 7), 0.8 + Math.sin(f.animTime * 7));
      ctx.stroke();
    }
  }

  // Mahito Transfigured Blade Arm / Club Arm / Stage 2 ISBODK Bone Mask
  if (f.characterId === 'mahito') {
    if (isMahitoTrueForm) {
      // Distorted Killing spiked bone mask over mouth
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-2, -79 + idleBob, 14, 7);
    }
    ctx.save();
    ctx.translate(10, -56 + idleBob);
    ctx.rotate(isAttacking ? -0.1 : 0.2);
    if (f.mahitoForm === 'blade' || f.awakened) {
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = isMahitoTrueForm ? '#C084FC' : f.awakened ? '#A855F7' : '#6366F1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, -4);
      ctx.lineTo(isMahitoTrueForm ? 52 : f.awakened ? 46 : 40, -1);
      ctx.lineTo(14, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#6366F1';
      ctx.strokeStyle = '#312E81';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(24, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Megumi Shadow Pool beneath feet + Eight-Handled Mahoraga Dharma Wheel when awakened!
  if (f.characterId === 'megumi' && (f.shadowPoolTimer > 0 || f.awakened)) {
    ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (f.awakened) {
      const wheelY = -114 + idleBob;
      ctx.save();
      ctx.translate(0, wheelY);
      ctx.rotate(f.animTime * 1.4);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      for (let sp = 0; sp < 8; sp++) {
        const a = (sp * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
        ctx.lineTo(Math.cos(a) * 19, Math.sin(a) * 19);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Choso Wing King crimson blood wings when awakened
  if (f.characterId === 'choso' && f.awakened) {
    ctx.save();
    ctx.fillStyle = 'rgba(220, 38, 38, 0.78)';
    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 2;
    for (const wy of [-68, -54]) {
      ctx.beginPath();
      ctx.moveTo(-10, wy + idleBob);
      ctx.quadraticCurveTo(-48, wy - 24 + idleBob, -58, wy + 8 + idleBob);
      ctx.lineTo(-14, wy + 10 + idleBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Naoya Cursed Womb Mach 3 skull crest when awakened
  if (f.characterId === 'naoya' && f.awakened) {
    ctx.save();
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -88 + idleBob);
    ctx.lineTo(-28, -96 + idleBob);
    ctx.lineTo(8, -104 + idleBob);
    ctx.lineTo(16, -86 + idleBob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Yuki Tsukumo Floating Golden Garuda Shikigami Orb
  if (f.characterId === 'yuki') {
    const gY = -88 + Math.sin(f.animTime * 4.5) * 6;
    ctx.save();
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-26, gY, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Yorozu Construction Insect Armor Wings when awakened
  if (f.characterId === 'yorozu' && f.awakened) {
    ctx.save();
    ctx.fillStyle = 'rgba(192, 132, 252, 0.72)';
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    for (const wy of [-68, -54]) {
      ctx.beginPath();
      ctx.moveTo(-10, wy + idleBob);
      ctx.quadraticCurveTo(-50, wy - 20 + idleBob, -62, wy + 6 + idleBob);
      ctx.lineTo(-14, wy + 10 + idleBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Hanami Giant Shoulder Flower blooming when awakened (Solar Beam)
  if (f.characterId === 'hanami' && f.awakened) {
    ctx.save();
    ctx.fillStyle = '#F472B6';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-14, -70 + idleBob, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-14, -70 + idleBob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Todo Vibraslap prosthetic hand when awakened
  if (f.characterId === 'todo' && f.awakened) {
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.fillRect(-20, -64 + idleBob, 9, 14);
    ctx.strokeRect(-20, -64 + idleBob, 9, 14);
  }

  // Yuta spectral Queen of Curses Rika manifestation hovering behind Yuta
  if (f.characterId === 'yuta' && (f.awakened || f.rikaTimer > 0 || f.activeAction?.counterActive)) {
    const hoverY = (f.awakened ? -98 : -90) + Math.sin(f.animTime * 6) * 5;
    const sc = f.awakened ? 1.18 : 0.92;
    ctx.save();
    ctx.translate(-30, hoverY);
    ctx.scale(sc, sc);
    ctx.globalAlpha = 0.88;
    // Ragged cursed cloak + dark spiky mane
    ctx.fillStyle = '#1e1038';
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(-28, 34);
    ctx.lineTo(-8, 26);
    ctx.lineTo(4, 38);
    ctx.lineTo(18, 22);
    ctx.lineTo(20, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Twin curved dark horns
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.moveTo(-8, -22);
    ctx.lineTo(-18, -44);
    ctx.lineTo(-1, -26);
    ctx.moveTo(8, -22);
    ctx.lineTo(20, -42);
    ctx.lineTo(12, -20);
    ctx.fill();
    // Pale bone curse skull mask
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-14, -24, 28, 30, 8);
    ctx.fill();
    ctx.stroke();
    // Glowing crimson-gold cyclops eye
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(3, -12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(4, -12, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // Jagged fanged smile
    ctx.fillStyle = '#090D16';
    ctx.fillRect(-9, -2, 20, 7);
    ctx.fillStyle = '#FFFFFF';
    for (let tx = -7; tx <= 7; tx += 4.5) {
      ctx.beginPath();
      ctx.moveTo(tx, -2);
      ctx.lineTo(tx + 2, 3);
      ctx.lineTo(tx + 4, -2);
      ctx.fill();
    }
    // Giant reaching clawed hand
    ctx.strokeStyle = '#FBCFE8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(14, 4);
    ctx.lineTo(36, -6);
    ctx.moveTo(36, -6);
    ctx.lineTo(44, -12);
    ctx.moveTo(36, -6);
    ctx.lineTo(45, -4);
    ctx.moveTo(36, -6);
    ctx.lineTo(43, 3);
    ctx.stroke();
    ctx.restore();
  }

  // Higuruma floating Judgeman shikigami during Deadly Sentencing / Awakening
  if (f.characterId === 'higuruma' && f.awakened) {
    const jY = -104 + Math.sin(f.animTime * 4) * 5;
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-30, jY, 13, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Judgeman blindfold + scales bar
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-38, jY - 12, 16, 4);
    ctx.restore();
  }

  // Mei Mei orbiting black crow feathers
  if (f.characterId === 'meimei' && (f.awakened || f.passiveCharge >= 50)) {
    for (let c = 0; c < 3; c++) {
      const ang = f.animTime * 4 + (c * Math.PI * 2) / 3;
      ctx.fillStyle = c % 2 === 0 ? '#1E1B4B' : '#A855F7';
      ctx.beginPath();
      ctx.ellipse(Math.cos(ang) * 30, -58 + Math.sin(ang) * 16, 7, 2.5, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Haruta Miracle cheek marks & orbiting lucky stars
  if (f.characterId === 'haruta' && f.miracles > 0) {
    for (let m = 0; m < Math.min(4, f.miracles); m++) {
      const ang = f.animTime * 3.2 + (m * Math.PI * 2) / Math.min(4, f.miracles);
      ctx.fillStyle = '#C084FC';
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 28, -56 + Math.sin(ang) * 12, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Choso orbiting Convergence Blood Orbs
  if (f.characterId === 'choso' && f.bloodOrbs > 0) {
    for (let o = 0; o < f.bloodOrbs; o++) {
      const ang = f.animTime * 4.5 + (o * Math.PI * 2) / f.bloodOrbs;
      const ox = Math.cos(ang) * 30;
      const oy = -52 + Math.sin(ang) * 16;
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Hanami Bark Shell subtle emerald outline
  if (f.characterId === 'hanami' && f.shellHp > 0) {
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -50, 34, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Inumaki Awakening Megaphone
  if (f.characterId === 'inumaki' && f.awakened) {
    ctx.fillStyle = '#A855F7';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, -74 + idleBob);
    ctx.lineTo(30, -82 + idleBob);
    ctx.lineTo(30, -64 + idleBob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Dynamic fluid M1 Punch / Kick / Weapon Slash motion-smear arc!
  if (f.activeAction && (f.activeAction.type === 'm1' || f.activeAction.type === 'uppercut' || f.activeAction.type === 'downslam')) {
    const smear = Math.max(0.25, slashSmearIntensity(swingProg));
    const prof = getAuraProfile(f.characterId);
    ctx.save();
    ctx.globalAlpha = Math.min(0.95, smear * 1.15);
    ctx.lineCap = 'round';
    ctx.strokeStyle = prof.primary;
    ctx.lineWidth = (isWeaponUser ? 8.5 : 6.2) * smear;
    ctx.beginPath();
    if (f.activeAction.type === 'uppercut') {
      ctx.arc(22, -62, isWeaponUser ? 48 : 38, -Math.PI * 0.85, 0.28);
    } else if (f.activeAction.type === 'downslam') {
      ctx.arc(24, -46, isWeaponUser ? 48 : 40, -0.35, Math.PI * 0.82);
    } else {
      const yShift = (f.m1Step % 2) * 12 - 6;
      const startAng = f.m1Step % 2 === 0 ? -1.15 : -0.78;
      const endAng = f.m1Step % 2 === 0 ? 1.05 : 1.25;
      ctx.arc(20, -56 + yShift, isWeaponUser ? 46 : 35, startAng, endAng);
    }
    ctx.stroke();
    ctx.strokeStyle = prof.core;
    ctx.lineWidth = (isWeaponUser ? 3.2 : 2.1) * smear;
    ctx.stroke();
    ctx.restore();
  }

  // Locust Guy / Kuro Directed Poison aura
  if (f.poisonTimer > 0) {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, -48, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Jogo Disaster Flames Burn aura
  if (f.burnTimer && f.burnTimer > 0) {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.82)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -48, 40 + Math.sin(f.animTime * 22) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Yuki Black Hole Hold Charging Gravity Vortex
  if (f.characterId === 'yuki' && (f.blackHoleCharge || 0) > 0) {
    const prog = Math.min(1, (f.blackHoleCharge || 0) / 100);
    const coreR = 14 + prog * 34;
    ctx.save();
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 3 + prog * 3;
    ctx.beginPath();
    ctx.ellipse(0, -52, coreR * 2.1, coreR * 0.72, f.animTime * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -52, coreR * 1.65, coreR * 0.55, -f.animTime * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(0, -52, coreR * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // H-Key / Black Hole Hold Untouchable Phase Shield
  if (f.hInvulnActive) {
    ctx.save();
    ctx.strokeStyle = '#FDE047';
    ctx.fillStyle = 'rgba(236, 72, 153, 0.14)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, isGiantScale ? -115 : -52, isGiantScale ? 92 : 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Close the human-form `else` block before shared HUD overlays
  }

  ctx.restore(); // End sigPose body transform

  if (isSigAnim) {
    drawSignatureAnimationFront(ctx, f, cfg, sigProg);
  }

  // Active Close-Range JJS Move Telegraph / Visuals
  drawFighterMoveFX(ctx, f, cfg);

  if (f.blocking) {
    ctx.strokeStyle = '#38BDF8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = isGiantScale ? 4.5 : 3;
    ctx.beginPath();
    ctx.arc(
      isGiantScale ? 34 : 16,
      isGiantScale ? -115 : -50,
      isGiantScale ? 84 : 38,
      -Math.PI * 0.48,
      Math.PI * 0.48
    );
    ctx.stroke();
    ctx.fill();
  }

  if (f.activeAction?.counterActive) {
    if (f.characterId === 'hakari') {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.62)';
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-34, -92, 18, 86);
      ctx.strokeRect(-34, -92, 18, 86);
      ctx.fillRect(16, -92, 18, 86);
      ctx.strokeRect(16, -92, 18, 86);
    } else if (f.characterId === 'higuruma') {
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-28, -94);
      ctx.lineTo(28, -94);
      ctx.arc(-28, -76, 12, 0, Math.PI);
      ctx.arc(28, -76, 12, 0, Math.PI);
      ctx.stroke();
    } else if (isMahoraga) {
      // Mahoraga Adaptation Dharma Wheel Flash!
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -120, 98, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = cfg.primaryColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, isGiantScale ? -115 : -48, isGiantScale ? 95 : 46, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (f.critMarkedTimer > 0) {
    const markY = isGiantScale ? -125 : -48;
    if (f.critSource === 'nobara') {
      // Nobara Resonance crimson voodoo nail crosshairs
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, markY, 22, 0, Math.PI * 2);
      ctx.moveTo(-28, markY);
      ctx.lineTo(28, markY);
      ctx.moveTo(0, markY - 28);
      ctx.lineTo(0, markY + 28);
      ctx.stroke();
      ctx.font = '800 10px "Barlow Condensed", sans-serif';
      ctx.fillStyle = '#FB7185';
      ctx.textAlign = 'center';
      ctx.fillText('RESONANCE', 0, markY - 30);
    } else if (f.critSource === 'charles') {
      // Charles Clairvoyance ink eye reticle
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-24, markY - 20, 48, 40);
      ctx.beginPath();
      ctx.ellipse(0, markY, 12, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, markY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 10px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FORESIGHT', 0, markY - 25);
    } else {
      // Nanami 7:3 Ratio Ruler Bar!
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-30, markY - 8);
      ctx.lineTo(30, markY + 8);
      ctx.stroke();
      for (let t = -3; t <= 3; t++) {
        const rx = t * 9;
        const ry = markY + t * 2.4;
        ctx.strokeStyle = t === 1 ? '#EF4444' : '#FEF08A';
        ctx.lineWidth = t === 1 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(rx, ry - 5);
        ctx.lineTo(rx, ry + 5);
        ctx.stroke();
      }
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(9, markY + 2.4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 10px "Barlow Condensed", sans-serif';
      ctx.fillStyle = '#FBBF24';
      ctx.textAlign = 'center';
      ctx.fillText('7 : 3', 0, markY - 18);
    }
  }

  // Distinct Freeze Overlays: Uraume Ice Tomb vs Inumaki Speech Seal vs Naoya 24FPS Glass Frame!
  if (f.framedTimer > 0) {
    const fx = isGiantScale ? -58 : -26;
    const fy = isGiantScale ? -232 : -104;
    const fw = isGiantScale ? 116 : 52;
    const fh = isGiantScale ? 234 : 108;
    if (f.frozenBy === 'uraume') {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.34)';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx - 6, fy + fh);
      ctx.lineTo(fx + 4, fy + 10);
      ctx.lineTo(0, fy - 12);
      ctx.lineTo(fx + fw - 4, fy + 14);
      ctx.lineTo(fx + fw + 6, fy + fh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (f.frozenBy === 'inumaki') {
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, isGiantScale ? -115 : -48, fw * 0.72, fh * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '900 22px sans-serif';
      ctx.fillStyle = '#E879F9';
      ctx.textAlign = 'center';
      ctx.fillText('止', 0, fy + 26);
    } else {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.fillRect(fx, fy, fw, fh);
      ctx.strokeRect(fx, fy, fw, fh);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx, fy + 22);
      ctx.lineTo(fx + fw * 0.72, fy + fh * 0.56);
      ctx.moveTo(fx + fw, fy + fh - 26);
      ctx.lineTo(fx + fw * 0.28, fy + fh * 0.36);
      ctx.stroke();
    }
  }

  if (f.guardBrokenTimer > 0) {
    ctx.font = '800 13px "Barlow Condensed", sans-serif';
    ctx.fillStyle = '#EF4444';
    ctx.textAlign = 'center';
    ctx.fillText('STUNNED', 0, isGiantScale ? -238 : -112);
  }

  // Gojo Unlimited Void paralysis halo around mind-frozen target
  if (inGojoVoid) {
    const haloY = isGiantScale ? -215 : -82;
    ctx.save();
    ctx.strokeStyle = '#C7D2FE';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, haloY, isGiantScale ? 58 : 30, 8, Math.sin(f.animTime * 4) * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#818CF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, haloY, isGiantScale ? 44 : 22, 6, -Math.sin(f.animTime * 4) * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  ctx.save();
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = inGojoVoid
    ? '#A5B4FC'
    : f.framedTimer > 0
    ? f.frozenBy === 'uraume'
      ? '#7DD3FC'
      : f.frozenBy === 'inumaki'
      ? '#E879F9'
      : '#F59E0B'
    : f.blocking
    ? '#38BDF8'
    : f.slot === 'p1'
    ? '#38BDF8'
    : '#F43F5E';
  ctx.fillText(
    inGojoVoid
      ? 'VOID FROZEN'
      : f.framedTimer > 0
      ? f.frozenBy === 'uraume'
        ? 'FROZEN'
        : f.frozenBy === 'inumaki'
        ? 'STOPPED'
        : 'FRAMED'
      : f.blocking
      ? 'BLOCK'
      : isAdminBeast
      ? 'ADMIN BEAST'
      : isMahoraga
      ? 'MAHORAGA'
      : f.slot === 'p1'
      ? 'P1'
      : 'P2',
    f.x,
    f.y - (isAdminBeast ? 270 : isGiantScale ? 242 : 115)
  );
  ctx.restore();
}

function drawGiantMechamaru(
  ctx: CanvasRenderingContext2D,
  f: FighterState,
  isAttacking: boolean,
  idleBob: number,
  walkCycle: number
) {
  const b = idleBob;
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 3.5;

  // Rear jet thrusters & plasma exhaust
  ctx.fillStyle = '#334155';
  roundRect(ctx, -44, -152 + b, 18, 48, 5);
  const thrustLen = (isAttacking || Math.abs(f.vx) > 60 ? 34 : 18) + Math.sin(f.animTime * 28) * 6;
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(-42, -104 + b);
  ctx.lineTo(-42 - thrustLen, -92 + b);
  ctx.lineTo(-28, -104 + b);
  ctx.closePath();
  ctx.fill();

  // Articulated heavy armored legs + hydraulic knees + stomping mecha boots
  ctx.save();
  ctx.translate(-14, -76 + b);
  ctx.rotate(-walkCycle * 0.28);
  ctx.fillStyle = '#1E293B';
  roundRect(ctx, -14, 0, 26, 44, 6);
  ctx.fillStyle = '#334155';
  roundRect(ctx, -16, 38, 30, 34, 6);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-10, 32, 18, 6);
  ctx.restore();

  ctx.save();
  ctx.translate(16, -76 + b);
  ctx.rotate(walkCycle * 0.28);
  ctx.fillStyle = '#1E293B';
  roundRect(ctx, -12, 0, 26, 44, 6);
  ctx.fillStyle = '#334155';
  roundRect(ctx, -14, 38, 34, 34, 6);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-8, 32, 18, 6);
  ctx.restore();

  // Waist piston & armored pelvis
  ctx.fillStyle = '#0F172A';
  roundRect(ctx, -28, -94 + b, 56, 22, 6);

  // Broad armored Mecha Torso (Mode: Absolute)
  ctx.fillStyle = '#1E293B';
  roundRect(ctx, -38, -168 + b, 76, 78, 12);
  ctx.fillStyle = '#334155';
  roundRect(ctx, -32, -160 + b, 64, 34, 8);

  // Glowing crimson Cursed Energy Reactor Core on chest
  const corePulse = 14 + Math.sin(f.animTime * 12) * 2.5;
  const coreGrad = ctx.createRadialGradient(8, -138 + b, 2, 8, -138 + b, corePulse * 1.6);
  coreGrad.addColorStop(0, '#FFFFFF');
  coreGrad.addColorStop(0.45, '#EF4444');
  coreGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(8, -138 + b, corePulse * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(8, -138 + b, 6, 0, Math.PI * 2);
  ctx.fill();

  // Giant Shoulder Pauldrons + Twin Shoulder Missile / Cannon Pods
  ctx.fillStyle = '#0F172A';
  roundRect(ctx, -46, -184 + b, 30, 28, 6);
  roundRect(ctx, 14, -184 + b, 32, 28, 6);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-40, -180 + b, 18, 9);
  ctx.fillRect(20, -180 + b, 22, 9);
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(34, -178 + b, 7, 5);

  // Iconic Horned Ultimate Mechamaru Mecha Head & Crimson Visor Slit
  ctx.fillStyle = '#334155';
  roundRect(ctx, -20, -210 + b, 42, 40, 8);
  // Mecha V-horns
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(-14, -208 + b);
  ctx.lineTo(-28, -228 + b);
  ctx.lineTo(-4, -210 + b);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(14, -208 + b);
  ctx.lineTo(28, -228 + b);
  ctx.lineTo(4, -210 + b);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Glowing crimson visor eye slit
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(0, -196 + b, 20, 7);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(6, -194 + b, 11, 3);

  // Giant Piston Punching Arm & Gauntlet
  ctx.save();
  ctx.translate(18, -148 + b);
  const mechArmAngle = isAttacking ? -0.08 : f.blocking ? -1.05 : walkCycle * 0.22;
  ctx.rotate(mechArmAngle);
  ctx.fillStyle = '#334155';
  roundRect(ctx, 0, -12, isAttacking ? 56 : 42, 24, 7);
  ctx.fillStyle = '#EF4444';
  roundRect(ctx, isAttacking ? 44 : 30, -14, 24, 28, 6);
  if (isAttacking || f.activeAction?.isHoldCharging) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.beginPath();
    ctx.arc(isAttacking ? 70 : 54, 0, 18 + Math.sin(f.animTime * 22) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMahoraga(
  ctx: CanvasRenderingContext2D,
  f: FighterState,
  isAttacking: boolean,
  idleBob: number,
  walkCycle: number
) {
  const b = idleBob;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.5;

  // Flowing dark hakama & towering muscular legs
  ctx.save();
  ctx.translate(-12, -74 + b);
  ctx.rotate(-walkCycle * 0.28);
  ctx.fillStyle = '#0F172A';
  roundRect(ctx, -15, 0, 28, 50, 6);
  ctx.fillStyle = '#E2E8F0';
  roundRect(ctx, -12, 46, 24, 24, 5);
  ctx.restore();

  ctx.save();
  ctx.translate(15, -74 + b);
  ctx.rotate(walkCycle * 0.28);
  ctx.fillStyle = '#0F172A';
  roundRect(ctx, -13, 0, 28, 50, 6);
  ctx.fillStyle = '#E2E8F0';
  roundRect(ctx, -10, 46, 26, 24, 5);
  ctx.restore();

  // Cursed Purple Shimenawa Waist Rope
  ctx.fillStyle = '#6D28D9';
  roundRect(ctx, -28, -86 + b, 58, 16, 8);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-20, -84 + b, 8, 12);
  ctx.fillRect(10, -84 + b, 8, 12);

  // Towering Muscular Pale-White Torso
  ctx.fillStyle = '#F1F5F9';
  roundRect(ctx, -34, -162 + b, 68, 78, 14);
  // Sculpted pectoral & rib shadows
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, -138 + b);
  ctx.lineTo(22, -138 + b);
  ctx.moveTo(0, -160 + b);
  ctx.lineTo(0, -105 + b);
  ctx.stroke();

  // Giant Shoulder Traps
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.5;
  ctx.fillStyle = '#E2E8F0';
  roundRect(ctx, -40, -172 + b, 24, 22, 8);
  roundRect(ctx, 16, -172 + b, 26, 22, 8);

  // Winged Eyeless Head + Jagged Fangs
  ctx.fillStyle = '#F8FAFC';
  roundRect(ctx, -16, -200 + b, 34, 38, 10);
  // Protruding jagged jaw / teeth
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(-4, -170 + b, 24, 8);
  // Temple Winged Fins & Swept Tail-Crest
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(-10, -190 + b);
  ctx.lineTo(-42, -214 + b);
  ctx.lineTo(-22, -176 + b);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(14, -190 + b);
  ctx.lineTo(38, -210 + b);
  ctx.lineTo(18, -176 + b);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Floating Golden Eight-Handled Dharma Wheel above Mahoraga's Head!
  const wheelY = -226 + b;
  const wheelSpin = f.animTime * (f.activeAction?.counterActive ? 7.5 : 0.85);
  ctx.save();
  ctx.translate(-2, wheelY);
  ctx.rotate(wheelSpin);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  for (let h = 0; h < 8; h++) {
    const a = (h * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 29, Math.sin(a) * 29);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 29, Math.sin(a) * 29, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Right Forearm + Radiant Golden Sword of Extermination!
  ctx.save();
  ctx.translate(18, -148 + b);
  ctx.rotate(isAttacking ? -0.06 : f.blocking ? -1.0 : walkCycle * 0.22);
  ctx.fillStyle = '#F1F5F9';
  roundRect(ctx, 0, -11, isAttacking ? 52 : 38, 22, 8);
  // Sword of Extermination strapped along forearm
  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(22, -6);
  ctx.lineTo(isAttacking ? 98 : 78, -2);
  ctx.lineTo(isAttacking ? 106 : 84, 5);
  ctx.lineTo(22, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawAdminBeast(
  ctx: CanvasRenderingContext2D,
  f: FighterState,
  isAttacking: boolean,
  idleBob: number,
  walkCycle: number
) {
  const b = idleBob;
  const pulse = 0.85 + Math.sin(f.animTime * 8) * 0.15;

  // Blazing golden-crimson energy ground crater aura beneath the colossal ADMIN Beast
  ctx.save();
  const auraG = ctx.createRadialGradient(0, -10, 12, 0, -10, 118 * pulse);
  auraG.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
  auraG.addColorStop(0.55, 'rgba(239, 68, 68, 0.28)');
  auraG.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = auraG;
  ctx.beginPath();
  ctx.ellipse(0, -6, 118 * pulse, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Giant sweeping golden-crimson Sovereign Wings behind the titan
  ctx.save();
  const wingFlap = Math.sin(f.animTime * 4.5) * 0.14;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * 26, -152 + b);
    ctx.rotate(dir * (0.2 + wingFlap));
    ctx.fillStyle = dir === -1 ? 'rgba(239, 68, 68, 0.85)' : 'rgba(250, 204, 21, 0.85)';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 86, -86, dir * 138, -56);
    ctx.lineTo(dir * 108, -8);
    ctx.lineTo(dir * 124, 18);
    ctx.quadraticCurveTo(dir * 66, 30, 0, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Massive obsidian-gold Titan Legs
  ctx.strokeStyle = '#09090B';
  ctx.lineWidth = 4;
  ctx.save();
  ctx.translate(-18, -84 + b);
  ctx.rotate(-walkCycle * 0.26);
  ctx.fillStyle = '#09090B';
  roundRect(ctx, -18, 0, 34, 58, 8);
  ctx.fillStyle = '#FACC15';
  roundRect(ctx, -16, 46, 30, 32, 6);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-10, 22, 18, 7);
  ctx.restore();

  ctx.save();
  ctx.translate(18, -84 + b);
  ctx.rotate(walkCycle * 0.26);
  ctx.fillStyle = '#09090B';
  roundRect(ctx, -16, 0, 34, 58, 8);
  ctx.fillStyle = '#FACC15';
  roundRect(ctx, -14, 46, 30, 32, 6);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-8, 22, 18, 7);
  ctx.restore();

  // Hulking Golden-Armored Beast Torso + Rotating Admin Core Reactor
  ctx.fillStyle = '#111827';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4;
  roundRect(ctx, -46, -180 + b, 92, 102, 16);
  ctx.fillStyle = '#FACC15';
  roundRect(ctx, -56, -182 + b, 34, 30, 10);
  roundRect(ctx, 22, -182 + b, 34, 30, 10);
  ctx.fillStyle = '#EF4444';
  roundRect(ctx, -32, -168 + b, 64, 14, 5);
  // Rotating Admin Core
  ctx.save();
  ctx.translate(0, -132 + b);
  ctx.rotate(f.animTime * 2.8);
  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#09090B';
  ctx.fillRect(-9, -3, 18, 6);
  ctx.fillRect(-3, -9, 6, 18);
  ctx.restore();

  // Floating Sovereign Halo + Giant Admin Crown above Beast Head
  ctx.save();
  ctx.translate(0, -238 + b);
  ctx.rotate(f.animTime * 1.4);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
    ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.stroke();
  }
  ctx.restore();

  // Crowned Beast Head with Blazing Curved Horns & Crimson Visor
  ctx.fillStyle = '#09090B';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 3.5;
  roundRect(ctx, -26, -222 + b, 52, 46, 12);
  // Horns
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(-22, -214 + b);
  ctx.lineTo(-50, -252 + b);
  ctx.lineTo(-10, -222 + b);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(22, -214 + b);
  ctx.lineTo(50, -252 + b);
  ctx.lineTo(10, -222 + b);
  ctx.closePath();
  ctx.fill();
  // Glowing visor eyes
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(-16, -204 + b, 13, 6);
  ctx.fillRect(3, -204 + b, 13, 6);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-12, -203 + b, 6, 4);
  ctx.fillRect(6, -203 + b, 6, 4);
  // Floating Crown spikes
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(-20, -226 + b);
  ctx.lineTo(-20, -242 + b);
  ctx.lineTo(-8, -232 + b);
  ctx.lineTo(0, -248 + b);
  ctx.lineTo(8, -232 + b);
  ctx.lineTo(20, -242 + b);
  ctx.lineTo(20, -226 + b);
  ctx.closePath();
  ctx.fill();

  // Giant Back & Front Clawed Arms + Blazing Admin Sovereign Glaive!
  ctx.save();
  ctx.translate(28, -158 + b);
  ctx.rotate(isAttacking ? -0.58 : -0.06 + Math.sin(f.animTime * 4) * 0.08);
  ctx.fillStyle = '#111827';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 3.5;
  roundRect(ctx, -6, -12, 68, 24, 9);
  ctx.fillStyle = '#EF4444';
  roundRect(ctx, 44, -14, 24, 28, 7);
  // Colossal Golden-Crimson Ban Blade
  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(56, -9);
  ctx.lineTo(isAttacking ? 156 : 126, -4);
  ctx.lineTo(isAttacking ? 170 : 138, 6);
  ctx.lineTo(56, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFighterMoveFX(ctx: CanvasRenderingContext2D, f: FighterState, overrideCfg?: CharacterConfig) {
  const act = f.activeAction;
  if (!act) return;
  const moveId = act.moveId || '';
  const cfg = overrideCfg || CHARACTERS[f.characterId];
  const progress = Math.min(1, act.elapsed / Math.max(0.05, act.duration));

  // M1, Uppercut, Downslam, and R Special authentic weapon/cursed-energy trails!
  if (act.type === 'm1' || act.type === 'uppercut' || act.type === 'downslam') {
    if (act.elapsed < act.windup * 0.6) return;
    ctx.save();
    const isBladeChar =
      f.characterId === 'yuta' ||
      f.characterId === 'toji' ||
      f.characterId === 'maki' ||
      f.characterId === 'sukuna' ||
      f.characterId === 'higuruma' ||
      f.characterId === 'kuro' ||
      f.characterId === 'haruta' ||
      f.characterId === 'meimei' ||
      f.characterId === 'charles' ||
      f.characterId === 'nanami' ||
      Boolean(f.mahoragaActive) ||
      (f.characterId === 'admin' && f.awakened);
    const sweepR = f.characterId === 'admin' && f.awakened ? 104 : f.mahoragaActive ? 92 : isBladeChar ? 52 : 38;
    const arcY = f.characterId === 'admin' && f.awakened ? -142 : f.mahoragaActive ? -136 : -54;
    if (act.type === 'uppercut') {
      ctx.strokeStyle = cfg.primaryColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(14, arcY - 10, sweepR, -1.55, 0.25);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (act.type === 'downslam') {
      ctx.strokeStyle = cfg.primaryColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(18, arcY + 12, sweepR, -0.3, 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      // Alternating slash / impact arcs per M1 step
      const step = f.m1Step % 4;
      ctx.strokeStyle = cfg.primaryColor;
      ctx.lineWidth = isBladeChar ? 5 : 4;
      ctx.beginPath();
      if (step === 0) {
        // Finisher heavy burst
        ctx.arc(28, arcY, sweepR * 1.15, -1.15, 1.15);
      } else if (step === 1) {
        ctx.arc(24, arcY - 6, sweepR * 0.9, -0.95, 0.55);
      } else if (step === 2) {
        ctx.arc(24, arcY + 6, sweepR * 0.9, -0.55, 0.95);
      } else {
        ctx.arc(26, arcY, sweepR, -0.8, 0.8);
      }
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (f.characterId === 'kashimo') {
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(22, arcY - 18);
        ctx.lineTo(44, arcY - 4);
        ctx.lineTo(32, arcY + 12);
        ctx.lineTo(54, arcY + 2);
        ctx.stroke();
      } else if (f.characterId === 'uraume') {
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(42, arcY - 8, 8, 8);
        ctx.fillRect(54, arcY + 4, 6, 6);
      } else if (f.characterId === 'jogo') {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(46, arcY, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (act.type === 'special') {
    ctx.save();
    if (act.counterActive) {
      // Counter stance ring (Hakari / Higuruma / Hanami / Dagon / Uro / Mahoraga)
      ctx.strokeStyle = f.mahoragaActive ? '#F59E0B' : cfg.primaryColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, f.mahoragaActive ? -130 : -52, (f.mahoragaActive ? 88 : 44) * (0.85 + Math.sin(f.animTime * 24) * 0.12), 0, Math.PI * 2);
      ctx.stroke();
      if (f.characterId === 'dagon') {
        ctx.fillStyle = 'rgba(6, 182, 212, 0.28)';
        ctx.fill();
      } else if (f.characterId === 'uro') {
        ctx.strokeStyle = '#E0F2FE';
        ctx.strokeRect(-32, -88, 64, 72);
      }
    } else if (f.characterId === 'sukuna' || f.characterId === 'heian_sukuna' || f.characterId === 'meguna') {
      ctx.strokeStyle = f.characterId === 'meguna' ? '#A855F7' : '#DC2626';
      ctx.lineWidth = f.characterId === 'heian_sukuna' ? 5.5 : 4;
      ctx.beginPath();
      ctx.arc(34, -54, f.characterId === 'heian_sukuna' ? 48 : 42, -1.2, 1.2);
      ctx.stroke();
      if (f.characterId === 'heian_sukuna') {
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(38, -54, 54, -1.0, 1.0);
        ctx.stroke();
      }
    } else if (f.characterId === 'mahito') {
      ctx.strokeStyle = '#818CF8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(28, -54, 44, -1.2, 1.2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = cfg.primaryColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(20, -52, 34, -0.9, 0.9);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (act.type !== 'move') return;

  ctx.save();
  // Universal JJS Muzzle / Cast Flare during windup
  if (act.elapsed < act.windup) {
    const wRatio = 1 - act.elapsed / Math.max(0.05, act.windup);
    ctx.strokeStyle = cfg.primaryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(24, -54, 18 * wRatio + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(24, -54, 10 * wRatio + 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Rika Manifestation attack overlay — massive horned Queen of Curses + twin slamming claws!
  if (f.characterId === 'yuta' && (f.rikaTimer > 0 || moveId === 'pure-love-beam' || moveId === 'rika-crush' || moveId === 'yuta-copy' || moveId === 'mutual-love-domain')) {
    ctx.save();
    ctx.translate(-16, -92);
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = '#1E1B4B';
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -18);
    ctx.lineTo(-34, 42);
    ctx.lineTo(14, 34);
    ctx.lineTo(24, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -28, 32, 34, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(4, -15, 7, 0, Math.PI * 2);
    ctx.fill();
    // Giant sweeping Rika claws
    ctx.strokeStyle = '#FBCFE8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(18, 4);
    ctx.lineTo(66, -10);
    ctx.moveTo(18, 16);
    ctx.lineTo(64, 20);
    ctx.stroke();
    ctx.restore();
  }

  if (act.moveKind === 'rapid-rush' || act.moveKind === 'combo-rush') {
    for (let i = 0; i < 6; i++) {
      const rx = 20 + i * 14 + Math.sin(f.animTime * 48 + i * 1.4) * 11;
      const ry = (f.mahoragaActive ? -128 : -58) + ((i % 3) - 1) * 15;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.68)' : `${cfg.primaryColor}AA`;
      ctx.beginPath();
      ctx.ellipse(rx, ry, f.mahoragaActive ? 16 : 11, f.mahoragaActive ? 9 : 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = i % 2 === 0 ? '#FFFFFF' : cfg.primaryColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(rx - 15, ry);
      ctx.lineTo(rx + 10, ry);
      ctx.stroke();
    }
  }

  if (f.characterId === 'hakari' && (moveId === 'lucky-rushdown' || moveId === 'overwhelming-luck' || moveId === 'energy-surge' || moveId === 'fever-breaker')) {
    ctx.save();
    ctx.scale(f.facing, 1);
    ctx.fillStyle = '#065F46';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-34, -108, 68, 20);
    ctx.strokeRect(-34, -108, 68, 20);
    ctx.font = '900 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(moveId === 'energy-surge' ? 'JACKPOT!!' : '7   7   7', 0, -94);
    ctx.restore();
  }

  // Gojo: Limitless Infinity orbs, Red star flares, Hollow Purple merge, Void hand seal
  if (f.characterId === 'gojo') {
    if (moveId === 'lapse-blue' || moveId === 'max-blue') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(42, -56, 24, f.animTime * 14, f.animTime * 14 + Math.PI * 1.45);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.beginPath();
      ctx.arc(42, -56, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (moveId === 'reversal-red' || moveId === 'twin-red') {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(44, -56, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(24, -56);
      ctx.lineTo(64, -56);
      ctx.moveTo(44, -76);
      ctx.lineTo(44, -36);
      ctx.stroke();
    } else if (moveId === 'hollow-purple') {
      const merge = Math.max(0, 1 - progress * 2.2) * 20;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(40, -58 - merge, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(40, -58 + merge, 12, 0, Math.PI * 2);
      ctx.fill();
      if (merge < 8) {
        ctx.strokeStyle = '#A855F7';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(44, -58, 26, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (moveId === 'twofold-kick') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(32, -54, 42, -1.1, 1.0);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (f.characterId === 'yuji') {
    if (moveId === 'divergent-fist' || moveId === 'cursed-strikes') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(42, -54, 18, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(54, -54, 24, -0.9, 0.9);
      ctx.stroke();
    } else if (moveId === 'chain-black-flash' || moveId === 'final-black-flash' || moveId === 'soul-dismantle') {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(22, -70);
      ctx.lineTo(48, -54);
      ctx.lineTo(30, -38);
      ctx.lineTo(68, -56);
      ctx.stroke();
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (moveId === 'open-fuga') {
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(24, -56, 32, -1.3, 1.3);
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(64, -56);
      ctx.lineTo(28, -64);
      ctx.lineTo(28, -48);
      ctx.closePath();
      ctx.fill();
    } else if (moveId === 'manji-kick') {
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -52, 38, 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.awakened) {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(44, -54, 34, -1.2, 1.2);
      ctx.stroke();
    }
  } else if (f.characterId === 'hakari') {
    if (moveId === 'rough-energy' || moveId === 'fever-breaker') {
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(22, -68);
      ctx.lineTo(44, -58);
      ctx.lineTo(34, -48);
      ctx.lineTo(62, -52);
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (moveId === 'shutter-doors') {
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, -84, 18, 68);
      ctx.strokeRect(50, -84, 18, 68);
    }
  } else if (f.characterId === 'sukuna' || f.characterId === 'heian_sukuna' || f.characterId === 'meguna') {
    if (moveId === 'open-fuga' || moveId === 'divine-flame') {
      ctx.strokeStyle = f.characterId === 'meguna' ? '#C084FC' : '#FB923C';
      ctx.lineWidth = f.characterId === 'heian_sukuna' ? 5.5 : 4;
      ctx.beginPath();
      ctx.arc(24, -56, 32, -1.3, 1.3);
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(64, -56);
      ctx.lineTo(28, -64);
      ctx.lineTo(28, -48);
      ctx.closePath();
      ctx.fill();
    } else if (moveId === 'spiderweb') {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 3;
      for (let w = -2; w <= 2; w++) {
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(w * 28 + 38, -2);
        ctx.stroke();
      }
    } else if (moveId === 'kamutoke') {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(24, -76, 18, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(44, -54, 36, -1.2, 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, -78);
      ctx.lineTo(74, -26);
      ctx.stroke();
    }
  } else if (f.characterId === 'mahito') {
    if (moveId === 'spike-wrath') {
      ctx.fillStyle = '#4F46E5';
      ctx.strokeStyle = '#E0E7FF';
      ctx.lineWidth = 2.5;
      for (let s = -2; s <= 2; s++) {
        const sx = s * 22;
        const sh = 56 + (2 - Math.abs(s)) * 18;
        ctx.beginPath();
        ctx.moveTo(sx - 8, 0);
        ctx.lineTo(sx, -sh * Math.min(1, progress * 2));
        ctx.lineTo(sx + 8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (moveId === 'body-disfigure' || moveId === 'focus-strike') {
      ctx.strokeStyle = '#818CF8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(12, -58);
      ctx.quadraticCurveTo(56, -78, 88, -42);
      ctx.stroke();
      ctx.fillStyle = '#E0E7FF';
      ctx.beginPath();
      ctx.arc(90, -42, 11, 0, Math.PI * 2);
      ctx.fill();
    } else if (moveId === 'stockpile' || moveId === 'crushing-rushdown' || moveId === 'face-blitz') {
      ctx.fillStyle = '#312E81';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(54, -52, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (moveId === 'widespread-strikes' || moveId === 'head-splitter') {
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(28, -54, 62, -1.4, 1.4);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  } else if (f.characterId === 'choso') {
    if (moveId === 'wing-king') {
      ctx.fillStyle = 'rgba(225, 29, 72, 0.8)';
      ctx.strokeStyle = '#FECDD3';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-8, -62);
      ctx.lineTo(54, -92);
      ctx.lineTo(28, -54);
      ctx.lineTo(62, -32);
      ctx.lineTo(-8, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (moveId === 'supernova') {
      for (let o = 0; o < 4; o++) {
        const a = f.animTime * 10 + (o * Math.PI) / 2;
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 34, -56 + Math.sin(a) * 26, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (moveId === 'choso-piercing-blood' || moveId === 'slicing-exorcism' || moveId === 'plasma-wave') {
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(36, -54, 11 + Math.sin(f.animTime * 28) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FECACA';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(34, -54, 38, -1.0, 1.0);
      ctx.stroke();
    }
  } else if (f.characterId === 'todo') {
    ctx.strokeStyle = moveId === 'idols-debut' || moveId === 'brothers' ? '#EC4899' : '#38BDF8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(38, -52, 26 + progress * 24, 0, Math.PI * 2);
    ctx.stroke();
    if (moveId === 'brothers') {
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(-38, -78, 22, 46);
      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.arc(36, -52, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#EF4444';
      ctx.stroke();
    } else if (moveId === 'idols-debut') {
      ctx.fillStyle = '#FDE047';
      for (let s = 0; s < 4; s++) {
        ctx.fillRect(18 + s * 14, -76 + (s % 2) * 18, 6, 6);
      }
    }
  } else if (f.characterId === 'ryu') {
    const isBeamMove = moveId.includes('granite') || moveId === 'cannon-barrage' || moveId === 'final-dessert';
    if (isBeamMove) {
      const isMax = moveId === 'max-granite-blast' || moveId === 'final-dessert';
      const r = (isMax ? 24 : 17) + Math.sin(f.animTime * 32) * 3.5;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(22, -92, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(22, -92, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(26, -92, 6, r * 1.15, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Explosive back/knuckle Cursed Energy Discharge punch flare
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(44, -52, 22 + progress * 22, -1.1, 1.1);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath();
      ctx.arc(-14, -56, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.characterId === 'yuta') {
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(28, -54, 46, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (f.characterId === 'nanami') {
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16, -78);
    ctx.lineTo(88, -22);
    ctx.stroke();
    for (let t = 0; t <= 4; t++) {
      const px = 16 + (t / 4) * 72;
      const py = -78 + (t / 4) * 56;
      ctx.fillStyle = t === 3 ? '#EF4444' : '#FEF08A';
      ctx.fillRect(px - 2, py - 4, 4, 8);
    }
  } else if (f.characterId === 'higuruma') {
    if (f.awakened) {
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(34, -56, 56, -1.2, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.fillRect(30, -58, 36, 24);
      ctx.strokeRect(30, -58, 36, 24);
    }
  } else if (f.characterId === 'hanami') {
    if (moveId === 'solar-beam') {
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-12, -74, 18 + Math.sin(f.animTime * 28) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(12, -10);
      ctx.quadraticCurveTo(44, -64, 78, -32);
      ctx.stroke();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(78, -32, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.characterId === 'naoya') {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-28, -100, 62, 98);
    if (moveId === 'top-speed') {
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(72, -52);
      ctx.lineTo(6, -96);
      ctx.moveTo(72, -52);
      ctx.lineTo(6, -8);
      ctx.stroke();
    } else if (moveId === 'flash-freezing') {
      ctx.strokeStyle = '#38BDF8';
      ctx.strokeRect(24, -96, 46, 86);
      ctx.strokeStyle = '#F59E0B';
      ctx.strokeRect(42, -92, 46, 86);
    } else if (moveId === 'tendril-grab') {
      ctx.strokeStyle = '#0EA5E9';
      ctx.lineWidth = 4;
      for (let t = -1; t <= 1; t++) {
        ctx.beginPath();
        ctx.moveTo(14, -56 + t * 8);
        ctx.quadraticCurveTo(48, -66 + t * 18, 86, -52 + t * 10);
        ctx.stroke();
      }
    }
  } else if (f.characterId === 'charles') {
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 3;
    ctx.strokeRect(-32, -96, 78, 92);
    ctx.fillStyle = '#09090B';
    ctx.fillRect(36, -72, 18, 4);
    ctx.fillRect(42, -52, 24, 5);
    ctx.strokeStyle = '#F97316';
    ctx.beginPath();
    ctx.ellipse(18, -110, 12, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (f.characterId === 'meimei') {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(14, -50, 50, -1.1, 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (f.characterId === 'haruta') {
    // Floating autonomous glowing Hand-Sword arcing beside Haruta!
    ctx.save();
    ctx.translate(46, -64);
    ctx.rotate(f.animTime * 14);
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2;
    ctx.fillRect(-18, -3, 36, 6);
    ctx.strokeRect(-18, -3, 36, 6);
    ctx.restore();
  } else if (f.characterId === 'locust') {
    // Four-arm phantom blur strikes + toxic green mist
    for (let arm = -1; arm <= 2; arm++) {
      ctx.strokeStyle = arm % 2 === 0 ? '#4ADE80' : '#BEF264';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(36, -52 + arm * 9, 28, -0.8, 0.8);
      ctx.stroke();
    }
  } else if (f.characterId === 'megumi') {
    if (f.mahoragaActive) {
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(48, -125, 76, -1.2, 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (moveId === 'summon-mahoraga') {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -110, 52 * progress + 12, 0, Math.PI * 2);
      ctx.stroke();
    } else if (moveId === 'great-serpent') {
      for (let seg = 5; seg >= 0; seg--) {
        const sx = 8 + seg * 15;
        const sy = -24 - Math.sin(progress * 6 + seg * 0.7) * 18 - seg * 5;
        ctx.fillStyle = '#09090B';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sx, sy, 12 + (5 - seg) * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(76, -68);
      ctx.lineTo(116, -78);
      ctx.lineTo(94, -56);
      ctx.lineTo(114, -40);
      ctx.lineTo(74, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(92, -66, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (moveId === 'divine-dog-totality') {
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(46, -42, 26, 13, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(64, -52);
      ctx.lineTo(72, -70);
      ctx.lineTo(88, -50);
      ctx.lineTo(68, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(76, -54, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(38, -54, 34, -0.9, 0.9);
      ctx.stroke();
    }
  } else if (f.characterId === 'mechamaru') {
    if (moveId === 'ultra-spin') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(8, -54, 42, f.animTime * 18, f.animTime * 18 + Math.PI * 1.4);
      ctx.stroke();
    } else if (moveId === 'heat-emission') {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.strokeStyle = '#FED7AA';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -48, 48 * progress + 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (moveId === 'technique-charge') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -4, 96, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -4, 68, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(42, -56, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.characterId === 'toji') {
    ctx.strokeStyle = f.tojiWeapon === 'spear' ? '#38BDF8' : f.tojiWeapon === 'playful' ? '#EF4444' : '#A855F7';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(36, -54, 48, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (f.characterId === 'uro') {
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(22, -84);
    ctx.lineTo(74, -56);
    ctx.lineTo(26, -24);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.fill();
  } else if (f.characterId === 'kuro') {
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(38, -52, 44, -1.0, 1.0);
    ctx.stroke();
  } else if (f.characterId === 'inumaki') {
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 3.5;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.arc(20 + r * 14, -68, 12 + r * 8, -0.8, 0.8);
      ctx.stroke();
    }
    const kanji =
      moveId === 'dont-move' || moveId === 'speech-stop'
        ? '止'
        : moveId === 'plummet'
        ? '墜'
        : moveId === 'explode-speech'
        ? '爆'
        : moveId === 'die-speech'
        ? '死'
        : '飛';
    ctx.save();
    ctx.scale(f.facing, 1);
    ctx.font = '900 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E879F9';
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 3;
    ctx.strokeText(kanji, f.facing * 52, -96);
    ctx.fillText(kanji, f.facing * 52, -96);
    ctx.restore();
  } else if (f.characterId === 'jogo') {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
    ctx.beginPath();
    ctx.arc(46, -54, 22 + Math.sin(f.animTime * 26) * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (f.characterId === 'kenjaku') {
    if (moveId === 'antigravity-crush' || moveId === 'reverse-antigravity' || moveId === 'womb-crush') {
      ctx.strokeStyle = '#9333EA';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -14, 72 * (0.65 + progress * 0.5), 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (moveId === 'mini-uzumaki' || moveId === 'uzumaki-cannon') {
      const spin = f.animTime * 16;
      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.arc(42, -56, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(42, -56, 28, spin, spin + Math.PI * 1.4);
      ctx.stroke();
    } else {
      // Cursed Spirit Manipulation vortex portal behind Kenjaku!
      ctx.fillStyle = 'rgba(88, 28, 135, 0.45)';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-26, -58, 18, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (f.characterId === 'kashimo') {
    // Crackling high-voltage cyan-violet lightning aura & Nyoi staff surge!
    ctx.strokeStyle = f.awakened ? '#A855F7' : '#38BDF8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(14, -74);
    ctx.lineTo(38, -56);
    ctx.lineTo(24, -40);
    ctx.lineTo(64, -58);
    ctx.stroke();
    ctx.strokeStyle = '#ECFEFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (f.characterId === 'nobara') {
    if (moveId === 'nail-volley' || moveId === 'max-nail-barrage') {
      for (let n = -2; n <= 2; n++) {
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 1.8;
        ctx.fillRect(34, -56 + n * 10, 18, 3);
        ctx.strokeRect(34, -56 + n * 10, 18, 3);
      }
    } else {
      // Crimson Resonance Straw Doll & Hammer strike flare!
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(40, -54, 24, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(26, -68);
      ctx.lineTo(54, -40);
      ctx.moveTo(54, -68);
      ctx.lineTo(26, -40);
      ctx.stroke();
    }
  } else if (f.characterId === 'maki') {
    if (moveId === 'dragon-bone-release' || moveId === 'dragon-bone-overdrive') {
      // Blazing golden kinetic exhaust vents from Dragon-Bone blade!
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(18, -58);
      ctx.lineTo(-28, -76);
      ctx.lineTo(-14, -56);
      ctx.lineTo(-28, -36);
      ctx.closePath();
      ctx.fill();
    } else if (moveId === 'mach-dropkick' || moveId === 'total-liberation') {
      // Supersonic white Mach-3 shockcone!
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(68, -52);
      ctx.lineTo(4, -92);
      ctx.moveTo(68, -52);
      ctx.lineTo(4, -12);
      ctx.stroke();
    }
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(36, -54, 48, -1.15, 1.15);
    ctx.stroke();
  } else if (f.characterId === 'dagon') {
    // Surging cyan Disaster Tides surf arc & crimson shikigami portal
    ctx.strokeStyle = '#06B6D4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(28, -52, 42, -1.2, 1.2);
    ctx.stroke();
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(38, -52, 26, -0.9, 0.9);
    ctx.stroke();
  } else if (f.characterId === 'uraume') {
    // Swirling freezing mist halo + razor cyan-white ice crystal rings
    ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
    ctx.beginPath();
    ctx.arc(38, -54, 28 + progress * 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(22, -74);
    ctx.lineTo(66, -54);
    ctx.lineTo(22, -34);
    ctx.closePath();
    ctx.stroke();
  } else if (f.characterId === 'takaba') {
    // Giant white Harisen fan or comic burst pop!
    if (moveId === 'giant-paper-fan') {
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(16, -52);
      ctx.lineTo(74, -84);
      ctx.lineTo(78, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.save();
    ctx.scale(f.facing, 1);
    ctx.font = '900 18px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 3;
    const popWord = moveId === 'giant-paper-fan' ? 'SMACK!' : moveId === 'isekai-truck' ? 'BEEP BEEP!' : 'HAHAHA!';
    ctx.strokeText(popWord, f.facing * 42, -96);
    ctx.fillText(popWord, f.facing * 42, -96);
    ctx.restore();
  }
  ctx.restore();
}

function drawCustomDomainWorld(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  dom: NonNullable<GameEngine['domainActive']>
) {
  const world = dom.customSureHit!.world!;
  const p = dom.openProgress;
  const t = engine.matchTimer;
  const cx = ARENA_WIDTH / 2;

  ctx.save();
  ctx.globalAlpha = Math.min(1, p * 1.15);

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, world.skyTop);
  skyGrad.addColorStop(0.75, world.skyBottom);
  skyGrad.addColorStop(1, world.horizonGlow);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y + 4);

  // Horizon radial glow
  const glow = ctx.createRadialGradient(cx, GROUND_Y - 120, 20, cx, GROUND_Y - 120, 560);
  glow.addColorStop(0, `${world.horizonGlow}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  // 9 Geometry Patterns
  const acc = world.accentColor || dom.color;
  ctx.save();
  if (world.pattern === 'rings') {
    for (let i = 0; i < 6; i++) {
      const r = 70 + i * 72 + Math.sin(t * 2 + i) * 10;
      ctx.strokeStyle = i % 2 === 0 ? acc : world.horizonGlow;
      ctx.globalAlpha = 0.25 + (5 - i) * 0.06;
      ctx.lineWidth = i === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.arc(cx, GROUND_Y - 230, r * p, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (world.pattern === 'grid') {
    ctx.strokeStyle = acc;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.5;
    const step = 64;
    const off = (t * 26) % step;
    for (let x = -step; x <= ARENA_WIDTH + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(cx + (x - cx) * 0.35, 0);
      ctx.lineTo(x, GROUND_Y);
      ctx.stroke();
    }
    for (let y = off; y < GROUND_Y; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_WIDTH, y);
      ctx.stroke();
    }
  } else if (world.pattern === 'pillars') {
    for (let i = 0; i < 7; i++) {
      const px = 110 + i * 176;
      const ph = (240 + ((i * 53) % 180)) * p;
      ctx.fillStyle = '#09090B';
      ctx.globalAlpha = 0.52;
      ctx.fillRect(px - 26, GROUND_Y - ph, 52, ph);
      ctx.strokeStyle = acc;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.strokeRect(px - 26, GROUND_Y - ph, 52, ph);
    }
  } else if (world.pattern === 'chains') {
    ctx.strokeStyle = acc;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const x1 = 120 + i * 260;
      const y1 = 0;
      const x2 = x1 + Math.sin(t + i) * 140;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2 + Math.cos(t * 1.4 + i) * 60, GROUND_Y * 0.5, x2, GROUND_Y);
      ctx.stroke();
      for (let k = 1; k < 8; k++) {
        const fy = (GROUND_Y * k) / 8;
        const fx = x1 + ((x2 - x1) * k) / 8 + Math.cos(t * 1.4 + i) * 28 * Math.sin((Math.PI * k) / 8);
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (world.pattern === 'clockwork') {
    const gears = [
      { x: cx - 320, y: 180, r: 110, dir: 1 },
      { x: cx + 310, y: 210, r: 135, dir: -1 },
      { x: cx, y: 260, r: 175, dir: 0.7 },
    ];
    for (const g of gears) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(t * 0.35 * g.dir);
      ctx.strokeStyle = acc;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, g.r * p, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, g.r * 0.62 * p, 0, Math.PI * 2);
      ctx.stroke();
      for (let s = 0; s < 12; s++) {
        const a = (s * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * g.r * 0.62 * p, Math.sin(a) * g.r * 0.62 * p);
        ctx.lineTo(Math.cos(a) * g.r * 1.08 * p, Math.sin(a) * g.r * 1.08 * p);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (world.pattern === 'stars') {
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197.3) % ARENA_WIDTH + Math.sin(t * 0.4 + i) * 14 + ARENA_WIDTH) % ARENA_WIDTH;
      const sy = (i * 83.7) % (GROUND_Y - 40);
      const pulse = 1.5 + Math.sin(t * 3.5 + i * 1.7) * 1.4;
      ctx.fillStyle = i % 3 === 0 ? acc : '#FFFFFF';
      ctx.globalAlpha = 0.5 + 0.45 * Math.sin(t * 3 + i);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, pulse), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world.pattern === 'flames') {
    for (let i = 0; i < 12; i++) {
      const fx = i * 114 + 28;
      const fh = (120 + Math.sin(t * 5 + i * 1.3) * 55 + ((i * 37) % 90)) * p;
      const fg = ctx.createLinearGradient(fx, GROUND_Y - fh, fx, GROUND_Y);
      fg.addColorStop(0, 'rgba(0,0,0,0)');
      fg.addColorStop(0.5, `${world.horizonGlow}88`);
      fg.addColorStop(1, acc);
      ctx.fillStyle = fg;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(fx - 46, GROUND_Y);
      ctx.quadraticCurveTo(fx + Math.sin(t * 4 + i) * 24, GROUND_Y - fh * 0.7, fx, GROUND_Y - fh);
      ctx.quadraticCurveTo(fx - Math.sin(t * 4 + i) * 20, GROUND_Y - fh * 0.65, fx + 46, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
  } else if (world.pattern === 'swords') {
    for (let i = 0; i < 14; i++) {
      const sx = 64 + i * 88;
      const tilt = ((i % 2 === 0 ? 1 : -1) * 0.14) + Math.sin(i * 1.9) * 0.08;
      const sh = (150 + ((i * 41) % 120)) * p;
      ctx.save();
      ctx.translate(sx, GROUND_Y);
      ctx.rotate(tilt);
      ctx.fillStyle = i % 3 === 0 ? acc : '#94A3B8';
      ctx.globalAlpha = 0.5;
      ctx.fillRect(-3.5, -sh, 7, sh);
      ctx.fillRect(-16, -sh + 28, 32, 6);
      ctx.restore();
    }
  } else if (world.pattern === 'eye') {
    ctx.save();
    ctx.translate(cx, GROUND_Y - 290);
    ctx.fillStyle = '#09090B';
    ctx.strokeStyle = acc;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(-210 * p, 0);
    ctx.quadraticCurveTo(0, -130 * p, 210 * p, 0);
    ctx.quadraticCurveTo(0, 130 * p, -210 * p, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = world.horizonGlow;
    ctx.beginPath();
    ctx.arc(Math.sin(t * 0.8) * 16, 0, 56 * p, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.ellipse(Math.sin(t * 0.8) * 16, 0, 14 * p, 48 * p, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 4 Barrier Styles
  if (world.barrierStyle === 'closed-dome') {
    const domeRadius = 645 * p;
    ctx.strokeStyle = acc;
    ctx.lineWidth = 4.5;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(cx, GROUND_Y + 40, domeRadius, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(cx, GROUND_Y + 40, domeRadius - 10, Math.PI, 0);
    ctx.stroke();
  } else if (world.barrierStyle === 'hex-cage') {
    ctx.strokeStyle = acc;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    for (let x = 80; x < ARENA_WIDTH; x += 110) {
      for (let y = 70; y < GROUND_Y; y += 96) {
        ctx.beginPath();
        for (let s = 0; s < 6; s++) {
          const a = (s * Math.PI) / 3;
          const hx = x + Math.cos(a) * 34;
          const hy = y + Math.sin(a) * 34;
          if (s === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (world.barrierStyle === 'ring-wall') {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 1 ? '#FFFFFF' : acc;
      ctx.globalAlpha = 0.48 - i * 0.12;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(cx, GROUND_Y - 120 - i * 110, 610 * p, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 8 Ambient Particle Effects
  const amb = world.ambient;
  if (amb !== 'none') {
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const seed = i * 97.3;
      const px = ((seed * 13 + t * (amb === 'rain' ? -45 : amb === 'petals' ? 52 : 18)) % ARENA_WIDTH + ARENA_WIDTH) % ARENA_WIDTH;
      const speedY = amb === 'rain' ? 520 : amb === 'embers' ? -110 : amb === 'snow' ? 68 : 44;
      const py = (((i * 71) + t * speedY) % GROUND_Y + GROUND_Y) % GROUND_Y;
      ctx.fillStyle = amb === 'snow' ? '#F8FAFC' : amb === 'embers' ? world.horizonGlow : acc;
      ctx.strokeStyle = acc;
      ctx.globalAlpha = 0.55;
      if (amb === 'rain') {
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 6, py + 24);
        ctx.stroke();
      } else if (amb === 'embers' || amb === 'orbs') {
        ctx.beginPath();
        ctx.arc(px, py, amb === 'orbs' ? 6 + (i % 4) * 2 : 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      } else if (amb === 'petals') {
        ctx.beginPath();
        ctx.ellipse(px, py, 6, 3, t * 2 + i, 0, Math.PI * 2);
        ctx.fill();
      } else if (amb === 'snow') {
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      } else if (amb === 'runes') {
        ctx.strokeRect(px - 5, py - 5, 10, 10);
      } else if (amb === 'lightning' && i % 5 === 0 && Math.sin(t * 9 + i) > 0.72) {
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px + Math.sin(t * 20 + i) * 24, GROUND_Y * 0.45);
        ctx.lineTo(px - 14, GROUND_Y * 0.75);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawCustomProjectileShape(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  p: GameEngine['projectiles'][number]
) {
  const meta = p.customMeta!;
  const t = engine.matchTimer;
  const col = p.color || '#38BDF8';
  const acc = p.accentColor || '#FFFFFF';

  // Beam rendering
  if (meta.isBeam) {
    const ox = p.originX ?? p.x;
    const oy = p.originY ?? p.y;
    const dir = p.beamDir ?? 1;
    const len = p.beamLength ?? 720;
    const endX = ox + dir * len;
    const minX = Math.min(ox, endX);
    const width = Math.abs(endX - ox);
    const pulse = 1 + Math.sin(t * 36) * 0.14;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = col;
    ctx.fillRect(minX, oy - p.radius * pulse, width, p.radius * 2 * pulse);
    ctx.fillStyle = acc;
    ctx.fillRect(minX, oy - p.radius * 0.45 * pulse, width, p.radius * 0.9 * pulse);
    ctx.beginPath();
    ctx.arc(ox, oy, p.radius * 1.18 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = acc;
    ctx.fill();
    ctx.restore();
    return;
  }

  // Trap zone aura base
  if (meta.isZone) {
    ctx.save();
    const gr = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.radius);
    gr.addColorStop(0, `${col}88`);
    gr.addColorStop(0.65, `${acc}44`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, GROUND_Y - 4, p.radius, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  const dir = Math.sign(p.vx || 1);
  const r = p.radius;
  const shape = meta.shape;

  if (shape === 'crescent') {
    ctx.scale(dir, 1);
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(8, r * 0.34);
    ctx.beginPath();
    ctx.arc(-r * 0.25, 0, r * 0.95, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = Math.max(3, r * 0.14);
    ctx.beginPath();
    ctx.arc(-r * 0.2, 0, r * 0.98, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.stroke();
  } else if (shape === 'beam') {
    ctx.fillStyle = col;
    ctx.fillRect(-r * 1.4, -r * 0.45, r * 2.8, r * 0.9);
    ctx.fillStyle = acc;
    ctx.fillRect(-r * 1.35, -r * 0.2, r * 2.7, r * 0.4);
  } else if (shape === 'lightning') {
    ctx.strokeStyle = col;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.3);
    ctx.lineTo(-r * 0.3, r * 0.35);
    ctx.lineTo(r * 0.25, -r * 0.4);
    ctx.lineTo(r, r * 0.25);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (shape === 'pillar') {
    ctx.fillStyle = col;
    ctx.fillRect(-r * 0.48, -r * 1.9, r * 0.96, r * 3.8);
    ctx.fillStyle = acc;
    ctx.fillRect(-r * 0.2, -r * 1.9, r * 0.4, r * 3.8);
  } else if (shape === 'cross-slash') {
    ctx.rotate(t * 7);
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(6, r * 0.22);
    ctx.beginPath();
    ctx.moveTo(-r, -r);
    ctx.lineTo(r, r);
    ctx.moveTo(r, -r);
    ctx.lineTo(-r, r);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.stroke();
  } else if (shape === 'vortex') {
    const spin = t * 14;
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i % 2 === 0 ? col : acc;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.4 + i * 0.28), spin + i * 2.1, spin + i * 2.1 + Math.PI * 1.3);
      ctx.stroke();
    }
  } else if (shape === 'spike') {
    ctx.scale(dir, 1);
    ctx.fillStyle = col;
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(r * 1.35, 0);
    ctx.lineTo(-r * 0.9, -r * 0.48);
    ctx.lineTo(-r * 0.55, 0);
    ctx.lineTo(-r * 0.9, r * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'ring') {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(6, r * 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape === 'shards') {
    ctx.rotate(t * 9);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? col : acc;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(r * 0.35, -r * 0.18);
      ctx.lineTo(r * 0.35, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (shape === 'star') {
    ctx.rotate(t * 6);
    ctx.fillStyle = col;
    ctx.strokeStyle = acc;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 1.15 : r * 0.45;
      const sx = Math.cos(a) * rr;
      const sy = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // orb default
    const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.35);
    gr.addColorStop(0, acc);
    gr.addColorStop(0.5, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawProjectileJJS(ctx: CanvasRenderingContext2D, engine: GameEngine, p: GameEngine['projectiles'][number]) {
  if (p.customMeta) {
    drawCustomProjectileShape(ctx, engine, p);
    return;
  }
  ctx.save();
  const id = p.moveId || '';

  if (p.kind === 'pull-orb') {
    // Gojo Lapse Blue / Max Blue: swirling gravitational vortex rings
    const spin = engine.matchTimer * 12;
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius * 1.55);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.42, p.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.55, 0, Math.PI * 2);
    ctx.fill();

    for (let r = 0; r < 2; r++) {
      ctx.strokeStyle = r === 0 ? '#E0F2FE' : p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * (0.65 + r * 0.35), spin + r, spin + r + Math.PI * 1.35);
      ctx.stroke();
    }
  } else if (p.kind === 'repel-blast') {
    // Reversal Red / Body Repel / Pebble Throw / Toxic Deluge
    if (id === 'body-repel') {
      // Multi-segment undulating transfigured soul worm surging forward!
      const dir = Math.sign(p.vx) || 1;
      for (let seg = 4; seg >= 0; seg--) {
        const sx = p.x - dir * seg * 19;
        const sy = p.y + Math.sin(engine.matchTimer * 24 + seg * 1.1) * 10;
        const r = p.radius * (1 - seg * 0.12);
        ctx.fillStyle = seg % 2 === 0 ? '#A78BFA' : '#6366F1';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F5F3FF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (id === 'mahoraga-ground-pitch') {
      // Colossal jagged Shibuya asphalt boulder hurled by Mahoraga!
      ctx.translate(p.x, p.y);
      ctx.rotate(engine.matchTimer * 9);
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let s = 0; s < 7; s++) {
        const a = (s * Math.PI * 2) / 7;
        const rr = p.radius * (s % 2 === 0 ? 1.05 : 0.78);
        const rx = Math.cos(a) * rr;
        const ry = Math.sin(a) * rr;
        if (s === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'isekai-truck') {
      // Takaba's Roaring White Isekai Truck-Kun!!
      const dir = Math.sign(p.vx) || 1;
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      // Cargo box
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.fillRect(-54, -46, 72, 48);
      ctx.strokeRect(-54, -46, 72, 48);
      // Truck cab
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(18, -32, 28, 34);
      ctx.strokeRect(18, -32, 28, 34);
      // Windshield + bright yellow headlights!
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(28, -28, 15, 13);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(46, -6, 6, 0, Math.PI * 2);
      ctx.fill();
      // Spinning wheels
      ctx.fillStyle = '#09090B';
      for (const wx of [-32, 28]) {
        ctx.beginPath();
        ctx.arc(wx, 6, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (id === 'pebble-throw') {
      // Todo glowing cursed stone with Boogie Woogie swap aura ring
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius * 1.5);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.45, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.5, 0, Math.PI * 2);
      ctx.fill();

      if (id === 'reversal-red' || id === 'twin-red') {
        // Iconic white cross-flare spikes for Gojo's Red!
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x - p.radius * 1.35, p.y);
        ctx.lineTo(p.x + p.radius * 1.35, p.y);
        ctx.moveTo(p.x, p.y - p.radius * 1.35);
        ctx.lineTo(p.x, p.y + p.radius * 1.35);
        ctx.stroke();
      }
    }
  } else if (p.kind === 'homing-blast') {
    // Curving cobalt Granite Blast / Pigeon Viola energy darts
    const ang = Math.atan2(p.vy, p.vx);
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    const tail = ctx.createLinearGradient(0, 0, -56, 0);
    tail.addColorStop(0, p.color);
    tail.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tail;
    ctx.fillRect(-56, -p.radius * 0.45, 56, p.radius * 0.9);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (p.kind === 'bird-flock') {
    // Flapping black crow with purple/cyan Bird Control wake
    const ang = Math.atan2(p.vy, p.vx);
    const flap = Math.sin(engine.matchTimer * 28 + p.id) * 9;
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#09090B';
    ctx.strokeStyle = p.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -14 + flap);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 14 - flap);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.kind === 'nue-swoop') {
    // Broad-winged Shadow Owl Nue with skull face & yellow lightning arcs!
    const ang = Math.atan2(p.vy, p.vx);
    const flap = Math.sin(engine.matchTimer * 24) * 10;
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(-10, -48 + flap);
    ctx.lineTo(-26, -26 + flap * 0.5);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-26, 26 - flap * 0.5);
    ctx.lineTo(-10, 48 - flap);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bone Skull Face
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(16, 0, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(16, -5, 5, 3);
    ctx.fillRect(16, 2, 5, 3);
  } else if (p.kind === 'volley' || p.kind === 'supernova-orb') {
    if (id === 'ember-insects' || id === 'crimson-ember-swarm') {
      // Winged Blazing Ember Insect!
      const dir = Math.sign(p.vx) || 1;
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#EA580C';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 0.95, p.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.7)';
      ctx.beginPath();
      ctx.ellipse(-4, -10, 9, 4, -0.5, 0, Math.PI * 2);
      ctx.ellipse(-4, 10, 9, 4, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'soul-fire') {
      // Screaming Transfigured Soul Orb!
      ctx.fillStyle = '#4F46E5';
      ctx.strokeStyle = '#C7D2FE';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#09090B';
      ctx.fillRect(p.x - 5, p.y - 4, 3.5, 4);
      ctx.fillRect(p.x + 2, p.y - 4, 3.5, 4);
      ctx.fillRect(p.x - 4, p.y + 3, 8, 4);
    } else if (id === 'confiscation-cut') {
      // Higuruma Triple Sentence glowing golden Executioner's Swords!
      const dir = Math.sign(p.vx) || 1;
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-28, -4);
      ctx.lineTo(28, -4);
      ctx.lineTo(40, 0);
      ctx.lineTo(28, 4);
      ctx.lineTo(-28, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-16, -11, 5, 22);
    } else if (id === 'nail-volley' || id === 'max-nail-barrage') {
      // Nobara flying crimson cursed nails!
      const dir = Math.sign(p.vx) || 1;
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 2;
      ctx.fillRect(-14, -10, 4, 20);
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(24, 0);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'ice-lances' || id === 'glacier-spears') {
      // Uraume crystalline razor icicle spears!
      const dir = Math.sign(p.vx) || 1;
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, -6);
      ctx.lineTo(26, 0);
      ctx.lineTo(-22, 6);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'shikigami-school') {
      // Dagon snapping Death Swarm ocean piranhas!
      const dir = Math.sign(p.vx) || 1;
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#0891B2';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(8, -3, 5, 5);
    } else if (id === 'centipede-flood') {
      // Kenjaku writhing shadow curse centipedes!
      const dir = Math.sign(p.vx) || 1;
      for (let seg = 3; seg >= 0; seg--) {
        const sx = p.x - dir * seg * 12;
        const sy = p.y + Math.sin(engine.matchTimer * 26 + seg) * 5;
        ctx.fillStyle = seg === 0 ? '#581C87' : '#09090B';
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sx, sy, 8 - seg, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (id === 'special-grade-tamamo') {
      // Kenjaku Special Grade Tamamo-no-Mae floating curse spirit orb
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E879F9';
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y - 2, 3, 0, Math.PI * 2);
      ctx.arc(p.x + 4, p.y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'slapstick-banana') {
      // Takaba flying curved yellow banana gag!
      ctx.translate(p.x, p.y);
      ctx.rotate(engine.matchTimer * 18);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0.2, Math.PI - 0.2);
      ctx.quadraticCurveTo(0, 4, -13, 3);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.accentColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      if (p.kind === 'supernova-orb') {
        for (let s = 0; s < 4; s++) {
          const ang = engine.matchTimer * 10 + (s * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + Math.cos(ang) * p.radius * 1.45, p.y + Math.sin(ang) * p.radius * 1.45);
          ctx.stroke();
        }
      } else if (id === 'reserve-balls' || id === 'lucky-volley') {
        // Metallic glowing Pachinko ball + speed streak!
        const dir = Math.sign(p.vx) || 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(p.x - 3, p.y - 3, p.radius * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#A7F3D0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - dir * p.radius, p.y);
        ctx.lineTo(p.x - dir * (p.radius + 24), p.y);
        ctx.stroke();
      }
    }
  } else if (p.kind === 'crush-doors') {
    // Detailed Japanese Train Shutter Doors!
    const closeRatio = 1 - p.life / p.maxLife;
    const offset = (1 - Math.min(1, closeRatio * 2.2)) * 55;
    for (const side of [-1, 1]) {
      const dx = side < 0 ? p.x - 42 - offset : p.x + 8 + offset;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.88)';
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 3;
      ctx.fillRect(dx, p.y - 68, 34, 120);
      ctx.strokeRect(dx, p.y - 68, 34, 120);
      // Train door window pane + caution stripe
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(dx + 6, p.y - 54, 22, 34);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(dx + 3, p.y + 32, 28, 6);
    }
  } else if (p.kind === 'target-swarm') {
    const ratio = p.life / p.maxLife;
    if (id === 'jacobs-ladder') {
      // Yuta's Jacob's Ladder descending pillar of heavenly golden light
      const grad = ctx.createLinearGradient(p.x - 54, 0, p.x + 54, 0);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0)');
      grad.addColorStop(0.5, 'rgba(254, 249, 195, 0.82)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - 54, 0, 108, GROUND_Y);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(p.x - 28, 20, 56, GROUND_Y - 20);
    } else if (id === 'max-elephant') {
      // Colossal Megumi Max Elephant dropping from the sky + surging water torrent!
      const dropY = GROUND_Y - 36 - ratio * 150;
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, dropY, 54, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(p.x + 32, dropY, 14, 36);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(p.x + 22, dropY + 12, 16, 6);
      // High-pressure water flood splash across floor
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.beginPath();
      ctx.ellipse(p.x, GROUND_Y - 6, 98 * (1.35 - ratio * 0.6), 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (id === 'blood-rain') {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 3;
      for (let b = -3; b <= 3; b++) {
        const bx = p.x + b * 18;
        const by = GROUND_Y - 170 + ((1 - ratio) * 140 + Math.abs(b) * 18) % 160;
        ctx.beginPath();
        ctx.moveTo(bx, by - 22);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    } else if (id === 'root-swarm' || id === 'branch-forest') {
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = 6;
      for (let r = -2; r <= 2; r++) {
        ctx.beginPath();
        ctx.moveTo(p.x + r * 18, GROUND_Y);
        ctx.quadraticCurveTo(p.x + r * 8, GROUND_Y - 75, p.x + r * 22, GROUND_Y - 125 * (1.2 - ratio * 0.4));
        ctx.stroke();
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(p.x + r * 22, GROUND_Y - 125 * (1.2 - ratio * 0.4), 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      if (id === 'volcano-trap' || id === 'magma-geyser') {
        const pillarH = 175 * (1.15 - ratio * 0.35);
        const mGrad = ctx.createLinearGradient(p.x, GROUND_Y, p.x, GROUND_Y - pillarH);
        mGrad.addColorStop(0, '#DC2626');
        mGrad.addColorStop(0.55, '#F97316');
        mGrad.addColorStop(1, '#FEF08A');
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.moveTo(p.x - 42, GROUND_Y);
        ctx.lineTo(p.x - 18, GROUND_Y - pillarH);
        ctx.lineTo(p.x + 18, GROUND_Y - pillarH);
        ctx.lineTo(p.x + 42, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      } else if (id === 'kamutoke') {
        // Electrified golden shockwave zone under Kamutoke lightning strike!
        ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(p.x, GROUND_Y - 8, p.radius * (1.15 - ratio * 0.3), 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (id === 'icefall-smash') {
        // Uraume's descending jagged glacier icicle spears + frost shatter ring
        ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.beginPath();
        ctx.ellipse(p.x, GROUND_Y - 6, p.radius * (1.15 - ratio * 0.25), 16, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let ic = -2; ic <= 2; ic++) {
          const ix = p.x + ic * 18;
          const dropOffset = ratio * 90 + Math.abs(ic) * 14;
          const tipY = GROUND_Y - 8 - dropOffset;
          const topY = tipY - 95;
          ctx.fillStyle = ic % 2 === 0 ? '#E0F2FE' : '#7DD3FC';
          ctx.strokeStyle = '#0284C7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ix - 9, topY);
          ctx.lineTo(ix + 9, topY);
          ctx.lineTo(ix, tipY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (id === 'death-swarm-flood') {
        // Dagon's surging abyssal water + snapping crimson piranha shikigami
        ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, GROUND_Y - 8, p.radius * 1.1, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let s = 0; s < 5; s++) {
          const ang = engine.matchTimer * 10 + s * 1.25;
          const fx = p.x + Math.cos(ang) * (p.radius * 0.7);
          const fy = p.y + Math.sin(ang * 1.4) * (p.radius * 0.45);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(ang + Math.PI / 2);
          ctx.fillStyle = s % 2 === 0 ? '#FB7185' : '#0284C7';
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(-10, -8);
          ctx.lineTo(-5, 0);
          ctx.lineTo(-10, 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(6, -2, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (id === 'hairpin-detonation') {
        // Nobara's exploding cursed iron nails + crimson-blue resonance shockwave
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (1.25 - ratio * 0.45), 0, Math.PI * 2);
        ctx.stroke();
        for (let n = 0; n < 8; n++) {
          const a = (n * Math.PI) / 4 + ratio * 1.5;
          const dist = 16 + (1 - ratio) * p.radius * 0.9;
          const nx = p.x + Math.cos(a) * dist;
          const ny = p.y + Math.sin(a) * dist;
          ctx.save();
          ctx.translate(nx, ny);
          ctx.rotate(a);
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(-10, -2, 18, 4);
          ctx.fillStyle = '#FB7185';
          ctx.fillRect(-12, -4, 4, 8);
          ctx.restore();
        }
      } else if (id === 'spark-discharge') {
        // Kashimo's sure-hit cyan lightning bolt & thunder shock ring
        ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(p.x, GROUND_Y - 6, p.radius * (1.15 - ratio * 0.3), 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ECFEFF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        let lx = p.x;
        ctx.moveTo(lx, 0);
        for (let seg = 1; seg <= 6; seg++) {
          lx = p.x + Math.sin(engine.matchTimer * 40 + seg * 2.1) * 24;
          ctx.lineTo(lx, (GROUND_Y / 6) * seg);
        }
        ctx.stroke();
      } else if (id === 'comedy-spotlight') {
        // Takaba's theatrical yellow spotlight cone + falling gag 100t weight
        const coneGrad = ctx.createLinearGradient(p.x, 0, p.x, GROUND_Y);
        coneGrad.addColorStop(0, 'rgba(253, 224, 71, 0.1)');
        coneGrad.addColorStop(0.7, 'rgba(253, 224, 71, 0.38)');
        coneGrad.addColorStop(1, 'rgba(250, 204, 21, 0.62)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(p.x - 16, 0);
        ctx.lineTo(p.x + 16, 0);
        ctx.lineTo(p.x + p.radius * 1.1, GROUND_Y);
        ctx.lineTo(p.x - p.radius * 1.1, GROUND_Y);
        ctx.closePath();
        ctx.fill();
        const wy = GROUND_Y - 26 - ratio * 140;
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.fillRect(p.x - 24, wy - 22, 48, 40);
        ctx.strokeRect(p.x - 24, wy - 22, 48, 40);
        ctx.fillStyle = '#FDE047';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('100t', p.x, wy + 4);
      } else if (id === 'yuki-super-black-hole' || id === 'yuki-black-hole') {
        const lifeProg = 1 - ratio;
        const pulse = 0.88 + Math.sin(engine.matchTimer * 24) * 0.08;
        const bhR = (id === 'yuki-super-black-hole' ? 112 : 66) * Math.min(1.15, 0.45 + lifeProg * 2.4) * pulse;
        ctx.save();
        // Outer gravitational distortion halo
        const outerGrad = ctx.createRadialGradient(p.x, p.y, bhR * 0.7, p.x, p.y, bhR * 2.8);
        outerGrad.addColorStop(0, 'rgba(9, 9, 11, 0.92)');
        outerGrad.addColorStop(0.35, 'rgba(236, 72, 153, 0.48)');
        outerGrad.addColorStop(0.65, 'rgba(124, 58, 237, 0.28)');
        outerGrad.addColorStop(1, 'rgba(9, 9, 11, 0)');
        ctx.fillStyle = outerGrad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, bhR * 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Swirling accretion disk rings
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, bhR * 2.45, bhR * 0.65, -0.22 + engine.matchTimer * 0.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, bhR * 1.95, bhR * 0.48, 0.32 - engine.matchTimer * 0.6, 0, Math.PI * 2);
        ctx.stroke();

        // Pitch-black Event Horizon Sphere + White-Gold Photon Ring
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(p.x, p.y, bhR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (id === 'plummet' || id === 'explode-speech') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (1.2 - ratio * 0.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.65, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = p.color;
        ctx.fillStyle = `${p.color}28`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.75 + (1 - ratio) * 0.35), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (let k = 0; k < 6; k++) {
          const ang = engine.matchTimer * 9 + k * 1.04;
          const rx = p.x + Math.cos(ang) * (p.radius * 0.65);
          const ry = p.y + Math.sin(ang) * (p.radius * 0.45);
          ctx.fillStyle = k % 2 === 0 ? p.accentColor : p.color;
          if (id === 'rabbit-escape') {
            ctx.beginPath();
            ctx.ellipse(rx - 3, ry - 6, 2.5, 6, -0.2, 0, Math.PI * 2);
            ctx.ellipse(rx + 3, ry - 6, 2.5, 6, 0.2, 0, Math.PI * 2);
            ctx.fill();
          } else if (id === 'murder-swarm') {
            ctx.strokeStyle = p.accentColor;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(rx - 8, ry - 3);
            ctx.lineTo(rx, ry + 3);
            ctx.lineTo(rx + 8, ry - 3);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(rx, ry, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  } else if (p.kind === 'meteor-drop') {
    const isBajrang =
      p.moveId === 'bajrang-gun' || p.moveId === 'su-luffy-bajrang-max' || p.moveId === 'super-luffy';

    if (isBajrang) {
      const t = engine.matchTimer;
      const r = p.radius;
      const cx = p.x;
      const cy = p.y;
      const progress = Math.max(0, Math.min(1, (cy + 140) / (GROUND_Y + 120)));

      // Vertical Conqueror's Haki air-pressure wind tunnel
      const windGrad = ctx.createLinearGradient(cx - r * 1.15, 0, cx + r * 1.15, 0);
      windGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      windGrad.addColorStop(0.5, 'rgba(239, 68, 68, 0.24)');
      windGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = windGrad;
      ctx.fillRect(cx - r * 1.15, 0, r * 2.3, GROUND_Y);

      // Animated high-speed vertical air streaks streaming past the descending fist
      ctx.strokeStyle = 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 3;
      for (let s = 0; s < 10; s++) {
        const sx = cx + ((s - 4.5) * r * 0.26) + Math.sin(t * 28 + s) * 6;
        const sy = ((t * 950 + s * 110) % (GROUND_Y + 60)) - 60;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 68 + (s % 3) * 26);
        ctx.stroke();
      }

      // Ground impact lock-on shockwave ring
      ctx.save();
      ctx.strokeStyle = progress > 0.65 ? '#FDE047' : '#EF4444';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, GROUND_Y, r * (1.28 + Math.sin(t * 22) * 0.08), 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, GROUND_Y, r * (0.72 + progress * 0.45), 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Massive muscular forearm descending straight from the clouds
      const armW = r * 0.78;
      const armTop = Math.min(-40, cy - 520);
      const armBottom = cy - r * 0.34;
      const armGrad = ctx.createLinearGradient(cx - armW, 0, cx + armW, 0);
      armGrad.addColorStop(0, '#09090B');
      armGrad.addColorStop(0.28, '#271419');
      armGrad.addColorStop(0.55, '#18181B');
      armGrad.addColorStop(0.84, '#7F1D1D');
      armGrad.addColorStop(1, '#09090B');
      ctx.fillStyle = armGrad;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - armW * 0.66, armTop);
      ctx.lineTo(cx + armW * 0.66, armTop);
      ctx.lineTo(cx + armW * 0.96, armBottom);
      ctx.lineTo(cx - armW * 0.96, armBottom);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Billowing Gear 5 red/gold Ryuo arm streaks
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 4;
      for (let w = -1; w <= 1; w += 2) {
        ctx.beginPath();
        ctx.moveTo(cx + w * armW * 0.36, armBottom - 16);
        ctx.quadraticCurveTo(
          cx + w * armW * 0.56,
          armBottom - 90,
          cx + w * armW * 0.24,
          armBottom - 190
        );
        ctx.stroke();
      }

      // Billowing white Gear 5 steam cloud collar around the wrist
      for (let c = 0; c < 7; c++) {
        const ang = (c / 6) * Math.PI - Math.PI;
        const puffX = cx + Math.cos(ang) * (armW * 0.88) + Math.sin(t * 14 + c) * 5;
        const puffY = armBottom - 12 + Math.sin(ang) * 20 + Math.cos(t * 11 + c) * 4;
        const puffR = r * (0.28 + (c % 2) * 0.08);
        ctx.fillStyle = c % 2 === 0 ? '#FFFFFF' : '#E2E8F0';
        ctx.strokeStyle = 'rgba(148,163,184,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(puffX, puffY, puffR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // COLOSSAL CLENCHED HAKI FIST (Knuckles pointing straight DOWN toward the ground!)
      ctx.save();
      ctx.translate(cx, cy);
      const tilt = Math.sin(t * 20) * 0.035;
      ctx.rotate(tilt);

      // Fiery crimson & golden Ryuo impact aura halo behind the fist
      const halo = ctx.createRadialGradient(0, r * 0.1, r * 0.2, 0, r * 0.1, r * 1.48);
      halo.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
      halo.addColorStop(0.45, 'rgba(239, 68, 68, 0.65)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // Main armored palm/back-of-hand block
      const fW = r * 1.66;
      const fH = r * 0.92;
      const fistGrad = ctx.createLinearGradient(-fW * 0.5, -fH * 0.5, fW * 0.5, fH * 0.5);
      fistGrad.addColorStop(0, '#09090B');
      fistGrad.addColorStop(0.4, '#1F1215');
      fistGrad.addColorStop(0.75, '#7F1D1D');
      fistGrad.addColorStop(1, '#09090B');
      ctx.fillStyle = fistGrad;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(-fW * 0.5, -fH * 0.62, fW, fH, 28);
      ctx.fill();
      ctx.stroke();

      // Specular obsidian Haki shine across the back of the fist
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect(-fW * 0.36, -fH * 0.48, fW * 0.52, fH * 0.22, 12);
      ctx.fill();

      // 4 Distinct Curled Fingers + Bold Knuckle Dividers pointing straight down
      const fingerW = fW * 0.235;
      const fingerH = r * 0.52;
      const fingerY = fH * 0.14;
      for (let fIdx = 0; fIdx < 4; fIdx++) {
        const fx = -fW * 0.47 + fIdx * (fingerW * 1.03);
        const drop = fIdx === 1 || fIdx === 2 ? 10 : 0; // middle knuckles bulge lower like a real clenched fist!
        ctx.fillStyle = '#0B090C';
        ctx.strokeStyle = fIdx % 2 === 0 ? '#EF4444' : '#DC2626';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(fx, fingerY + drop - 10, fingerW, fingerH, 14);
        ctx.fill();
        ctx.stroke();

        // Bright knuckle highlight ridge
        ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
        ctx.beginPath();
        ctx.roundRect(fx + 5, fingerY + fingerH + drop - 22, fingerW - 10, 7, 4);
        ctx.fill();
      }

      // Clamped Thumb across the left-center of the fingers
      ctx.save();
      ctx.translate(-fW * 0.18, fH * 0.16);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#141016';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-fW * 0.28, -14, fW * 0.46, r * 0.27, 13);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Animated Red & Black Conqueror's Haki lightning arcs jumping off the knuckles!
      for (let bolt = 0; bolt < 6; bolt++) {
        const ang = (bolt / 6) * Math.PI * 2 + t * 9;
        const x1 = Math.cos(ang) * r * 0.72;
        const y1 = Math.sin(ang) * r * 0.42;
        const x2 = x1 + Math.cos(ang + 0.35) * r * (0.48 + (bolt % 2) * 0.25);
        const y2 = y1 + Math.sin(ang - 0.3) * r * (0.42 + (bolt % 2) * 0.2);
        const mx = (x1 + x2) * 0.5 + Math.sin(t * 42 + bolt * 3) * 14;
        const my = (y1 + y2) * 0.5 + Math.cos(t * 36 + bolt * 2) * 12;
        ctx.strokeStyle = bolt % 2 === 0 ? '#09090B' : '#EF4444';
        ctx.lineWidth = bolt % 2 === 0 ? 5.5 : 3;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      ctx.restore();
    } else {
      // Colossal sky-to-meteor magma beam pillar coming straight down from the sky onto the opposite fighter!
      const beamGrad = ctx.createLinearGradient(p.x - p.radius * 0.9, 0, p.x + p.radius * 0.9, 0);
      beamGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
      beamGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.72)');
      beamGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(p.x - p.radius * 0.9, 0, p.radius * 1.8, GROUND_Y);

      ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.fillRect(p.x - p.radius * 0.24, 0, p.radius * 0.48, Math.max(40, p.y));

      // Ground impact target ring
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(p.x, GROUND_Y, p.radius * 1.15, 18, 0, 0, Math.PI * 2);
      ctx.stroke();

      const grad = ctx.createRadialGradient(p.x, p.y, 12, p.x, p.y, p.radius * 1.65);
      grad.addColorStop(0, '#FEF08A');
      grad.addColorStop(0.42, '#F97316');
      grad.addColorStop(0.75, 'rgba(220, 38, 38, 0.65)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let s = 0; s < 10; s++) {
        const a = (s * Math.PI * 2) / 10 + engine.matchTimer * 3;
        const rr = p.radius * (s % 2 === 0 ? 0.92 : 0.72);
        const px = p.x + Math.cos(a) * rr;
        const py = p.y + Math.sin(a) * rr;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (p.kind === 'target-pull') {
    const owner = p.ownerSlot === 'p1' ? engine.p1 : engine.p2;
    ctx.strokeStyle =
      owner.characterId === 'toji' ? '#CBD5E1' : owner.characterId === 'uro' ? '#38BDF8' : '#EC4899';
    ctx.lineWidth = owner.characterId === 'toji' ? 4 : 8;
    if (owner.characterId === 'toji') ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(owner.x + owner.facing * 24, owner.y - 34);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (owner.characterId === 'megumi') {
      // Crouching Shadow Toad popping out of shadow pool with glowing golden eyes!
      const tx = owner.x + owner.facing * 28;
      const ty = owner.y - 18;
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(tx, ty, 22, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(tx + owner.facing * 8, ty - 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.kind === 'slash-wave' || p.kind === 'world-slash') {
    const dir = Math.sign(p.vx) || 1;
    ctx.translate(p.x, p.y);
    ctx.scale(dir, 1);
    if (id === 'dismantle' || id === 'vessel-dismantle' || id === 'dismantle-net') {
      // Iconic Sukuna crisscrossing straight razor Dismantle cuts!
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4.5;
      for (let g = -1; g <= 1; g++) {
        ctx.beginPath();
        ctx.moveTo(-26, g * 18 - 22);
        ctx.lineTo(26, g * 18 + 22);
        ctx.moveTo(-22, g * 18 + 22);
        ctx.lineTo(26, g * 18 - 22);
        ctx.stroke();
      }
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-24, -22);
      ctx.lineTo(24, 22);
      ctx.moveTo(-22, 22);
      ctx.lineTo(24, -22);
      ctx.stroke();
    } else if (id === 'slicing-exorcism') {
      // Spinning sawblade crimson blood disc!
      ctx.rotate(engine.matchTimer * 24);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI * 2) / 12;
        const r = k % 2 === 0 ? p.radius * 1.15 : p.radius * 0.72;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'nue') {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-28, -22);
      ctx.lineTo(14, 0);
      ctx.lineTo(-28, 22);
      ctx.stroke();
    } else if (p.kind === 'world-slash') {
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(-20, 0, p.radius, -1.15, 1.15);
      ctx.stroke();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(-18, 0, p.radius, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-14, 0, p.radius * 0.88, -0.9, 0.9);
      ctx.stroke();
    }
  } else if (p.kind === 'beam-ray') {
    // True full-length JJS Continuous Cannon Beam (Granite Blast, Max Granite Blast, Meteoric Sky Beam, True Love, Ultra Cannon, Piercing Blood)
    const ox = p.originX ?? p.x;
    const oy = p.originY ?? p.y;
    const fade = Math.max(0.18, p.life / p.maxLife);
    const pulse = 1 + Math.sin(engine.matchTimer * 54) * 0.12;
    const outerW = p.radius * (0.95 + fade * 0.45) * pulse;
    const innerW = outerW * 0.44;

    if (p.beamVertical) {
      // Colossal Sky-to-Ground Vertical Cannon Beam hitting the opponent!
      const topY = oy;
      const botY = Math.min(GROUND_Y + 6, oy + (p.beamLength ?? GROUND_Y));
      const vSpan = Math.max(60, botY - topY);
      ctx.globalAlpha = Math.min(1, fade * 1.35);

      // Wide sky bloom
      const vHalo = ctx.createLinearGradient(ox - outerW * 1.4, 0, ox + outerW * 1.4, 0);
      vHalo.addColorStop(0, 'rgba(0,0,0,0)');
      vHalo.addColorStop(0.5, p.color);
      vHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = vHalo;
      ctx.fillRect(ox - outerW * 1.4, topY, outerW * 2.8, vSpan);

      // Outer plasma pillar
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(ox - outerW * 0.5, topY, outerW, vSpan, outerW * 0.35);
      ctx.fill();

      // Blinding white core
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(ox - innerW * 0.5, topY, innerW, vSpan, innerW * 0.35);
      ctx.fill();

      // Twin helical coils corkscrewing straight down from the sky!
      for (let h = 0; h < 2; h++) {
        const phaseOffset = h * Math.PI - engine.matchTimer * 28;
        ctx.strokeStyle = h === 0 ? p.accentColor : '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const t = s / 18;
          const py = topY + vSpan * t;
          const px = ox + Math.sin(t * Math.PI * 5 + phaseOffset) * (outerW * 0.65);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Descending compression shockwave rings
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      for (let r = 1; r <= 5; r++) {
        const shift = (r / 5 + engine.matchTimer * 2.6) % 1;
        const ry = topY + vSpan * shift;
        ctx.beginPath();
        ctx.ellipse(ox, ry, outerW * 0.8, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Massive ground detonation dome at botY!
      const gGrad = ctx.createRadialGradient(ox, botY, 4, ox, botY, outerW * 2.2);
      gGrad.addColorStop(0, '#FFFFFF');
      gGrad.addColorStop(0.45, p.color);
      gGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(ox, botY, outerW * 2.2, 0, Math.PI * 2);
      ctx.fill();

      if (id === 'sketchbook-drop') {
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3.5;
        ctx.fillRect(ox - 34, botY - 56, 68, 48);
        ctx.strokeRect(ox - 34, botY - 56, 68, 48);
        ctx.fillStyle = '#FDE047';
        ctx.font = '900 18px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('100 TON!', ox, botY - 26);
      }
      ctx.restore();
      return;
    }

    const dir = p.beamDir ?? 1;
    const len = p.beamLength ?? 720;
    const endX = Math.max(STAGE_LEFT - 32, Math.min(STAGE_RIGHT + 32, ox + dir * len));
    const leftX = Math.min(ox, endX);
    const span = Math.max(24, Math.abs(endX - ox));
    const isPiercingBlood = id.includes('piercing-blood');
    const isRyuBeam = id === 'granite-blast' || id === 'max-granite-blast' || id === 'ryu-m1-ray';

    ctx.globalAlpha = Math.min(1, fade * 1.35);

    // 1. Wide atmospheric energy bloom along entire beam span
    const haloGrad = ctx.createLinearGradient(0, oy - outerW * 1.25, 0, oy + outerW * 1.25);
    haloGrad.addColorStop(0, 'rgba(0,0,0,0)');
    haloGrad.addColorStop(0.5, p.color);
    haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(leftX, oy - outerW * 1.25, span, outerW * 2.5);

    // 2. Flared JJS Cannon Nozzle Cone erupting from muzzle
    const coneLen = Math.min(span * 0.35, isPiercingBlood ? 48 : 88);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(ox, oy - outerW * 0.28);
    ctx.lineTo(ox + dir * coneLen, oy - outerW * 0.68);
    ctx.lineTo(ox + dir * coneLen, oy + outerW * 0.68);
    ctx.lineTo(ox, oy + outerW * 0.28);
    ctx.closePath();
    ctx.fill();

    // 3. Main Plasma Beam Body
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.roundRect(leftX, oy - outerW * 0.5, span, outerW, outerW * 0.4);
    ctx.fill();

    // 4. Incandescent White Beam Core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(leftX, oy - innerW * 0.5, span, innerW, innerW * 0.4);
    ctx.fill();

    // 5. Twin Spiraling Helical Energy Coils wrapping around the beam!
    const segs = isRyuBeam ? 22 : 14;
    const spiralCycles = isRyuBeam ? 6 : 4;
    for (let h = 0; h < (isPiercingBlood ? 1 : 2); h++) {
      const phaseOffset = h * Math.PI - engine.matchTimer * 28;
      ctx.strokeStyle = h === 0 ? p.accentColor : '#FFFFFF';
      ctx.lineWidth = isRyuBeam ? 3.5 : 2.2;
      ctx.beginPath();
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const px = ox + dir * (span * t);
        const py = oy + Math.sin(t * Math.PI * spiralCycles + phaseOffset) * (outerW * 0.62);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 6. Expanding Sonic Compression Rings blasting down the ray
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = isRyuBeam ? 3 : 2.2;
    const ringCount = isPiercingBlood ? 6 : 5;
    for (let r = 1; r <= ringCount; r++) {
      const shift = ((r / ringCount + engine.matchTimer * 2.2) % 1);
      const rx = ox + dir * (span * shift);
      ctx.beginPath();
      ctx.ellipse(rx, oy, 7, outerW * (0.68 + (1 - shift) * 0.22), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 7. Blinding Muzzle Flare & Far-End Impact Detonation Dome!
    for (const flareX of [ox, endX]) {
      const rFlare = flareX === ox ? outerW * 1.45 : outerW * 1.85;
      const fGrad = ctx.createRadialGradient(flareX, oy, 2, flareX, oy, rFlare);
      fGrad.addColorStop(0, '#FFFFFF');
      fGrad.addColorStop(0.45, p.color);
      fGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(flareX, oy, rFlare, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Special Character Beam Overlays (Uzumaki Vortex, Fanta Bubbles, Shark Tsunami, Frost Calm Snow)
    if (id === 'uzumaki-cannon' || id === 'mini-uzumaki') {
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ox + dir * 24, oy, outerW * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (id === 'fanta-ocean') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let b = 0; b < 8; b++) {
        const bx = leftX + ((b / 8 + engine.matchTimer * 1.8) % 1) * span;
        const by = oy + Math.sin(b * 2.4 + engine.matchTimer * 12) * outerW * 0.42;
        ctx.beginPath();
        ctx.arc(bx, by, 5 + (b % 3) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'tsunami-beam') {
      ctx.fillStyle = '#F43F5E';
      for (let s = 0; s < 4; s++) {
        const sx = leftX + ((s / 4 + engine.matchTimer * 1.4) % 1) * span;
        ctx.beginPath();
        ctx.moveTo(sx, oy - outerW * 0.55);
        ctx.lineTo(sx - dir * 18, oy - outerW * 0.15);
        ctx.lineTo(sx + dir * 8, oy - outerW * 0.15);
        ctx.closePath();
        ctx.fill();
      }
    } else if (id === 'frost-calm' || id === 'max-frost-calm') {
      ctx.fillStyle = '#E0F2FE';
      for (let c = 0; c < 10; c++) {
        const cx = leftX + ((c / 10 + engine.matchTimer * 1.6) % 1) * span;
        const cy = oy + Math.cos(c * 1.9) * outerW * 0.45;
        ctx.fillRect(cx - 3, cy - 3, 6, 6);
      }
    }
  } else if (p.kind === 'beam' || p.kind === 'fuga-arrow') {
    const dir = Math.sign(p.vx) || 1;
    const isHollowPurple = id === 'hollow-purple';
    const isPiercingBlood = id === 'choso-piercing-blood' || id === 'super-piercing-blood' || id === 'yuji-piercing-blood';
    const isBirdStrike = id === 'kamikaze-crow';
    const beamH = isPiercingBlood ? p.radius * 0.45 : p.radius * 1.15;

    const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.radius * 1.55);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.5, p.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.55, 0, Math.PI * 2);
    ctx.fill();

    const tailLen = isHollowPurple ? 320 : 260;
    const tailGrad = ctx.createLinearGradient(p.x, p.y, p.x - dir * tailLen, p.y);
    tailGrad.addColorStop(0, p.color);
    tailGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tailGrad;
    ctx.fillRect(dir > 0 ? p.x - tailLen : p.x, p.y - beamH * 0.5, tailLen, beamH);

    if (isHollowPurple) {
      // Swirling black void core + violet imaginary mass arcs + orbiting Blue & Red sparks!
      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.15, engine.matchTimer * 14, engine.matchTimer * 14 + Math.PI * 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.88, -engine.matchTimer * 18, -engine.matchTimer * 18 + Math.PI);
      ctx.stroke();
      const spA = engine.matchTimer * 16;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(spA) * p.radius * 1.25, p.y + Math.sin(spA) * p.radius * 1.25, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(
        p.x + Math.cos(spA + Math.PI) * p.radius * 1.25,
        p.y + Math.sin(spA + Math.PI) * p.radius * 1.25,
        7,
        0,
        Math.PI * 2
      );
      ctx.fill();
    } else if (isPiercingBlood) {
      // Pressurized concentric blood rings along the laser
      ctx.strokeStyle = '#FECACA';
      ctx.lineWidth = 2;
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.ellipse(p.x - dir * r * 36, p.y, 5, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (p.kind === 'fuga-arrow' && !isBirdStrike) {
      // Incandescent Divine Flame Arrowhead!
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(p.x + dir * 42, p.y);
      ctx.lineTo(p.x - dir * 18, p.y - 24);
      ctx.lineTo(p.x - dir * 18, p.y + 24);
      ctx.closePath();
      ctx.fill();
    } else if (isBirdStrike) {
      // Swooping kamikaze crow silhouette!
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x + dir * 28, p.y);
      ctx.lineTo(p.x - dir * 22, p.y - 22);
      ctx.lineTo(p.x - dir * 8, p.y);
      ctx.lineTo(p.x - dir * 22, p.y + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}
