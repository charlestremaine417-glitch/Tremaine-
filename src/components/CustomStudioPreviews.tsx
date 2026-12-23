import { useEffect, useRef } from 'react';
import {
  CustomDomainWorld,
  CustomMoveDef,
  CustomSureHitRecipe,
  defaultMoveRecipe,
} from '../game/customStore';
import { drawCustomSureHitStrokes } from './CustomSureHitPainter';

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: string,
  r: number,
  col: string,
  acc: string,
  t: number
) {
  ctx.save();
  if (shape === 'crescent') {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(5, r * 0.34);
    ctx.beginPath();
    ctx.arc(-r * 0.25, 0, r * 0.9, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.stroke();
  } else if (shape === 'beam') {
    ctx.fillStyle = col;
    ctx.fillRect(-r * 1.4, -r * 0.42, r * 2.8, r * 0.84);
    ctx.fillStyle = acc;
    ctx.fillRect(-r * 1.35, -r * 0.18, r * 2.7, r * 0.36);
  } else if (shape === 'lightning') {
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.3);
    ctx.lineTo(-r * 0.3, r * 0.35);
    ctx.lineTo(r * 0.25, -r * 0.4);
    ctx.lineTo(r, r * 0.25);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (shape === 'pillar') {
    ctx.fillStyle = col;
    ctx.fillRect(-r * 0.42, -r * 1.6, r * 0.84, r * 3.2);
    ctx.fillStyle = acc;
    ctx.fillRect(-r * 0.16, -r * 1.6, r * 0.32, r * 3.2);
  } else if (shape === 'cross-slash') {
    ctx.rotate(t * 6);
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(4, r * 0.24);
    ctx.beginPath();
    ctx.moveTo(-r, -r);
    ctx.lineTo(r, r);
    ctx.moveTo(r, -r);
    ctx.lineTo(-r, r);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (shape === 'vortex') {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i % 2 === 0 ? col : acc;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.4 + i * 0.26), t * 9 + i * 2.1, t * 9 + i * 2.1 + Math.PI * 1.3);
      ctx.stroke();
    }
  } else if (shape === 'spike') {
    ctx.fillStyle = col;
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 1.3, 0);
    ctx.lineTo(-r * 0.85, -r * 0.45);
    ctx.lineTo(-r * 0.5, 0);
    ctx.lineTo(-r * 0.85, r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'ring') {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(4, r * 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape === 'shards') {
    ctx.rotate(t * 7);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 5);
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
    ctx.rotate(t * 5);
    ctx.fillStyle = col;
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 1.1 : r * 0.45;
      const sx = Math.cos(a) * rr;
      const sy = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const gr = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.35);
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

export function CustomMovePreviewCanvas({ move }: { move: CustomMoveDef }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const moveRef = useRef(move);
  moveRef.current = move;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const m = moveRef.current;
      const r = m.recipe ?? defaultMoveRecipe();
      const col = m.color || '#38BDF8';
      const acc = m.accentColor || '#FFFFFF';
      const w = canvas.width;
      const h = canvas.height;
      const floorY = h - 22;

      ctx.fillStyle = '#070a12';
      ctx.fillRect(0, 0, w, h);

      // Subtle arena grid + floor
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.lineWidth = 1;
      for (let x = 28; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, floorY);
        ctx.stroke();
      }
      ctx.fillStyle = '#161d2c';
      ctx.fillRect(0, floorY, w, h - floorY);
      ctx.fillStyle = `${col}66`;
      ctx.fillRect(0, floorY, w, 2);

      // Caster & target silhouettes
      const casterX = 56;
      const targetX = w - 64;
      const drawDummy = (x: number, tint: string) => {
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.arc(x, floorY - 48, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 8, floorY - 39, 16, 26);
        ctx.fillRect(x - 7, floorY - 13, 5, 13);
        ctx.fillRect(x + 2, floorY - 13, 5, 13);
      };
      drawDummy(casterX, '#e2e8f0');
      drawDummy(targetX, '#64748b');

      const cycle = ((t * (0.65 + r.speed / 2200)) % 1.0);
      const sz = Math.max(10, Math.min(34, r.size * 0.34));

      if (r.delivery === 'projectile') {
        const count = Math.min(r.hitCount, 4);
        for (let i = 0; i < count; i++) {
          const px = casterX + 18 + cycle * (targetX - casterX - 18);
          const py =
            floorY -
            32 +
            (count === 1 ? 0 : (i - (count - 1) / 2) * sz * 0.9) +
            (r.homing ? Math.sin(cycle * Math.PI) * -10 : 0);
          ctx.save();
          ctx.translate(px, py);
          drawShape(ctx, r.shape, sz, col, acc, t);
          ctx.restore();
        }
      } else if (r.delivery === 'beam') {
        const pulse = 0.8 + Math.sin(t * 24) * 0.18;
        const beamH = sz * 1.1 * pulse;
        ctx.fillStyle = col;
        ctx.fillRect(casterX + 14, floorY - 32 - beamH / 2, targetX - casterX, beamH);
        ctx.fillStyle = acc;
        ctx.fillRect(casterX + 14, floorY - 32 - beamH * 0.22, targetX - casterX, beamH * 0.44);
      } else if (r.delivery === 'dash-strike' || r.delivery === 'teleport-ambush') {
        const dashX =
          r.delivery === 'dash-strike'
            ? casterX + Math.min(1, cycle * 1.8) * (targetX - casterX - 24)
            : targetX + 18;
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(casterX, floorY - 30);
        ctx.lineTo(dashX, floorY - 30);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(targetX, floorY - 32);
        drawShape(ctx, r.shape, sz * 1.15, col, acc, t);
        ctx.restore();
      } else if (r.delivery === 'nova' || r.delivery === 'self-aura') {
        const rad = (r.delivery === 'nova' ? 12 + cycle * sz * 3.4 : sz * (1.2 + Math.sin(t * 7) * 0.25));
        ctx.strokeStyle = col;
        ctx.globalAlpha = r.delivery === 'nova' ? 1 - cycle : 0.78;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(casterX, floorY - 30, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(casterX, floorY - 30);
        drawShape(ctx, r.shape, sz * 0.75, col, acc, t);
        ctx.restore();
      } else if (r.delivery === 'sky-drop') {
        const count = Math.min(r.hitCount, 3);
        for (let i = 0; i < count; i++) {
          const tx = targetX + (count === 1 ? 0 : (i - (count - 1) / 2) * 26);
          const py = 14 + cycle * (floorY - 26);
          ctx.save();
          ctx.translate(tx, py);
          drawShape(ctx, r.shape, sz * 0.9, col, acc, t);
          ctx.restore();
        }
      } else if (r.delivery === 'trap-zone') {
        const gr = ctx.createRadialGradient(targetX, floorY - 24, 4, targetX, floorY - 24, sz * 2.1);
        gr.addColorStop(0, `${col}88`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(targetX, floorY - 24, sz * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(targetX, floorY - 26);
        drawShape(ctx, r.shape, sz * 0.85, col, acc, t);
        ctx.restore();
      }

      if (r.callout) {
        ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = acc;
        ctx.textAlign = 'center';
        ctx.fillText(r.callout.toUpperCase(), w / 2, 16);
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      width={340}
      height={118}
      className="h-[118px] w-full rounded-lg border border-slate-800 bg-[#070a12]"
    />
  );
}

export function CustomDomainPreviewCanvas({
  name,
  world,
  sureHit,
}: {
  name: string;
  world: CustomDomainWorld;
  sureHit: CustomSureHitRecipe;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const dataRef = useRef({ name, world, sureHit });
  dataRef.current = { name, world, sureHit };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const { name: dName, world: wd, sureHit: sh } = dataRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const floorY = h - 38;
      const cx = w / 2;

      const sky = ctx.createLinearGradient(0, 0, 0, floorY);
      sky.addColorStop(0, wd.skyTop);
      sky.addColorStop(0.75, wd.skyBottom);
      sky.addColorStop(1, wd.horizonGlow);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, floorY);

      const glow = ctx.createRadialGradient(cx, floorY - 30, 8, cx, floorY - 30, 180);
      glow.addColorStop(0, `${wd.horizonGlow}77`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, floorY);

      const acc = wd.accentColor;
      ctx.save();
      if (wd.pattern === 'rings') {
        for (let i = 0; i < 5; i++) {
          ctx.strokeStyle = i % 2 === 0 ? acc : wd.horizonGlow;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = i === 0 ? 3 : 1.5;
          ctx.beginPath();
          ctx.arc(cx, floorY - 72, 22 + i * 24 + Math.sin(t * 2 + i) * 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (wd.pattern === 'grid') {
        ctx.strokeStyle = acc;
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += 28) {
          ctx.beginPath();
          ctx.moveTo(cx + (x - cx) * 0.35, 0);
          ctx.lineTo(x, floorY);
          ctx.stroke();
        }
        const off = (t * 16) % 24;
        for (let y = off; y < floorY; y += 24) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (wd.pattern === 'pillars') {
        for (let i = 0; i < 6; i++) {
          const px = 28 + i * 68;
          const ph = 70 + ((i * 29) % 70);
          ctx.fillStyle = '#09090B';
          ctx.globalAlpha = 0.6;
          ctx.fillRect(px - 10, floorY - ph, 20, ph);
          ctx.strokeStyle = acc;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px - 10, floorY - ph, 20, ph);
        }
      } else if (wd.pattern === 'chains') {
        ctx.strokeStyle = acc;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 5; i++) {
          const x1 = 36 + i * 82;
          ctx.beginPath();
          ctx.moveTo(x1, 0);
          ctx.quadraticCurveTo(x1 + Math.sin(t * 1.5 + i) * 26, floorY * 0.5, x1 + Math.cos(t + i) * 20, floorY);
          ctx.stroke();
        }
      } else if (wd.pattern === 'clockwork') {
        ctx.translate(cx, floorY - 82);
        ctx.rotate(t * 0.5);
        ctx.strokeStyle = acc;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.stroke();
        for (let s = 0; s < 12; s++) {
          const a = (s * Math.PI * 2) / 12;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38);
          ctx.lineTo(Math.cos(a) * 64, Math.sin(a) * 64);
          ctx.stroke();
        }
      } else if (wd.pattern === 'stars') {
        for (let i = 0; i < 30; i++) {
          const sx = (i * 87.3) % w;
          const sy = (i * 43.1) % (floorY - 10);
          ctx.fillStyle = i % 3 === 0 ? acc : '#FFFFFF';
          ctx.globalAlpha = 0.45 + Math.sin(t * 3 + i) * 0.4;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5 + (i % 2), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (wd.pattern === 'flames') {
        for (let i = 0; i < 10; i++) {
          const fx = i * 44 + 12;
          const fh = 40 + Math.sin(t * 5 + i) * 18 + ((i * 19) % 30);
          ctx.fillStyle = i % 2 === 0 ? wd.horizonGlow : acc;
          ctx.globalAlpha = 0.45;
          ctx.beginPath();
          ctx.moveTo(fx - 18, floorY);
          ctx.lineTo(fx, floorY - fh);
          ctx.lineTo(fx + 18, floorY);
          ctx.closePath();
          ctx.fill();
        }
      } else if (wd.pattern === 'swords') {
        for (let i = 0; i < 10; i++) {
          const sx = 24 + i * 38;
          ctx.save();
          ctx.translate(sx, floorY);
          ctx.rotate((i % 2 === 0 ? 1 : -1) * 0.14);
          ctx.fillStyle = i % 3 === 0 ? acc : '#94A3B8';
          ctx.globalAlpha = 0.6;
          ctx.fillRect(-2, -62, 4, 62);
          ctx.fillRect(-7, -48, 14, 3);
          ctx.restore();
        }
      } else if (wd.pattern === 'eye') {
        ctx.translate(cx, floorY - 94);
        ctx.fillStyle = '#09090B';
        ctx.strokeStyle = acc;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-64, 0);
        ctx.quadraticCurveTo(0, -40, 64, 0);
        ctx.quadraticCurveTo(0, 40, -64, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = wd.horizonGlow;
        ctx.beginPath();
        ctx.arc(Math.sin(t) * 5, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09090B';
        ctx.beginPath();
        ctx.ellipse(Math.sin(t) * 5, 0, 4.5, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Barrier
      if (wd.barrierStyle === 'closed-dome') {
        ctx.strokeStyle = acc;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, floorY + 12, 185, Math.PI, 0);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (wd.barrierStyle === 'hex-cage') {
        ctx.strokeStyle = acc;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1;
        for (let x = 20; x < w; x += 48) {
          for (let y = 18; y < floorY; y += 42) {
            ctx.beginPath();
            for (let s = 0; s < 6; s++) {
              const a = (s * Math.PI) / 3;
              const hx = x + Math.cos(a) * 16;
              const hy = y + Math.sin(a) * 16;
              if (s === 0) ctx.moveTo(hx, hy);
              else ctx.lineTo(hx, hy);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      } else if (wd.barrierStyle === 'ring-wall') {
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = acc;
          ctx.globalAlpha = 0.48 - i * 0.12;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, floorY - 38 - i * 36, 178, 9, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Ambient particles
      if (wd.ambient !== 'none') {
        ctx.save();
        for (let i = 0; i < 16; i++) {
          const px = ((i * 73 + t * (wd.ambient === 'rain' ? -20 : 12)) % w + w) % w;
          const sy = wd.ambient === 'rain' ? 190 : wd.ambient === 'embers' ? -45 : 22;
          const py = ((i * 41 + t * sy) % floorY + floorY) % floorY;
          ctx.fillStyle = wd.ambient === 'snow' ? '#F8FAFC' : acc;
          ctx.strokeStyle = acc;
          ctx.globalAlpha = 0.65;
          if (wd.ambient === 'rain') {
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px - 3, py + 12);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(px, py, wd.ambient === 'orbs' ? 4 : 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Floor
      ctx.fillStyle = wd.floorColor;
      ctx.fillRect(0, floorY, w, h - floorY);
      ctx.fillStyle = wd.horizonGlow;
      ctx.fillRect(0, floorY, w, 2);

      // Sure-hit pulse preview on dummy
      const tx = cx + 82;
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(tx - 6, floorY - 32, 12, 32);
      ctx.beginPath();
      ctx.arc(tx, floorY - 38, 6, 0, Math.PI * 2);
      ctx.fill();

      const hd = sh.handDrawn;
      const hdFrames = hd?.frames?.filter((f) => f && f.length > 0) ?? [];
      const customSteps = Array.isArray(sh.steps) && sh.steps.length > 0 ? sh.steps : null;
      const tpMode = hd?.teleportMode && hd.teleportMode !== 'none' ? hd.teleportMode : 'none';

      // Preview teleporting caster behind & in front of dummy!
      if (hd && tpMode !== 'none') {
        const speed = Math.max(0.14, hd.interval || 0.35);
        const stepIdx = Math.floor(t / speed);
        const localT = (t % speed) / speed;
        const dist = 24 + ((hd.teleportDistance ?? 72) / 170) * 28;
        const curBehind =
          tpMode === 'behind'
            ? true
            : tpMode === 'front'
            ? false
            : tpMode === 'random'
            ? ((stepIdx * 7) % 3) === 0
            : stepIdx % 2 === 0;
        const prevBehind = tpMode === 'behind' ? true : tpMode === 'front' ? false : !curBehind;
        const casterX = tx + (curBehind ? -dist : dist);
        const prevX = tx + (prevBehind ? -dist : dist);

        // Departure ghost afterimage
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - localT) * 0.55);
        ctx.fillStyle = sh.color;
        ctx.fillRect(prevX - 6, floorY - 32, 12, 32);
        ctx.beginPath();
        ctx.arc(prevX, floorY - 38, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Blink slash streak across dummy
        if (hd.teleportStrikeVisual !== false) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - localT * 1.4);
          ctx.strokeStyle = sh.accentColor || '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(prevX, floorY - 22);
          ctx.lineTo(casterX, floorY - 22);
          ctx.stroke();
          ctx.strokeStyle = sh.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(tx - 22, floorY - (curBehind ? 42 : 10));
          ctx.lineTo(tx + 22, floorY - (curBehind ? 10 : 42));
          ctx.stroke();
          ctx.restore();
        }

        // Solid caster silhouette at current blink spot
        ctx.save();
        ctx.fillStyle = sh.color;
        ctx.shadowColor = sh.accentColor || sh.color;
        ctx.shadowBlur = 10;
        ctx.fillRect(casterX - 6, floorY - 32, 12, 32);
        ctx.beginPath();
        ctx.arc(casterX, floorY - 38, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // If user also painted custom strokes, show them on the target!
        if (hdFrames.length > 0) {
          const fIdx = Math.min(hdFrames.length - 1, Math.floor(localT * hdFrames.length));
          const sc = (hd.scaleStart || 1) + ((hd.scaleEnd || 1.4) - (hd.scaleStart || 1)) * localT;
          ctx.save();
          ctx.globalAlpha = localT < 0.72 ? 1 : Math.max(0, (1 - localT) / 0.28);
          ctx.translate(tx, floorY - 26);
          ctx.rotate((hd.spinSpeed || 0) * localT * speed);
          ctx.scale(sc, sc);
          drawCustomSureHitStrokes(ctx, hdFrames[fIdx], 30);
          ctx.restore();
        }

        if (hd.untilKo) {
          ctx.save();
          ctx.fillStyle = '#F0ABFC';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('∞ UNTIL KO', w - 10, 16);
          ctx.restore();
        }
      } else if (hd && hdFrames.length > 0) {
        const dur = Math.max(0.3, hd.duration || 0.48);
        const loopT = t % Math.max(dur + 0.15, hd.interval || 0.75);
        if (loopT <= dur) {
          const p = loopT / dur;
          const fIdx = Math.min(hdFrames.length - 1, Math.floor(p * hdFrames.length));
          const sc = (hd.scaleStart || 1) + ((hd.scaleEnd || 1.4) - (hd.scaleStart || 1)) * p;
          const copies = Math.max(1, Math.min(6, hd.copies || 1));
          for (let c = 0; c < copies; c++) {
            let ox = tx;
            let oy = floorY - 26;
            if (hd.spawnOrigin === 'above') { oy = 24; ox = tx + (c - (copies - 1) / 2) * 18; }
            else if (hd.spawnOrigin === 'below') { oy = floorY - 6; ox = tx + (c - (copies - 1) / 2) * 18; }
            else if (hd.spawnOrigin === 'caster') { ox = cx - 82; oy = floorY - 26; }
            else if (hd.spawnOrigin === 'around') {
              const ang = (c / copies) * Math.PI * 2;
              ox = tx + Math.cos(ang) * 28;
              oy = floorY - 26 + Math.sin(ang) * 18;
            }
            ctx.save();
            ctx.globalAlpha = p < 0.72 ? 1 : Math.max(0, (1 - p) / 0.28);
            ctx.translate(ox + (hd.velX || 0) * loopT * 0.28, oy + (hd.velY || 0) * loopT * 0.28);
            ctx.rotate((hd.spinSpeed || 0) * loopT);
            ctx.scale(sc, sc);
            drawCustomSureHitStrokes(ctx, hdFrames[fIdx], 34);
            ctx.restore();
          }
        }
      } else if (customSteps) {
        const totalDur = Math.max(
          1.1,
          ...customSteps.map((s) => (s.delay || 0) + 0.55)
        );
        const loopT = t % totalDur;
        for (const step of customSteps) {
          const dtStep = loopT - (step.delay || 0);
          if (dtStep < 0 || dtStep > 0.55) continue;
          const p = dtStep / 0.55;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p);
          const col = step.color || sh.color;
          const accCol = step.accentColor || sh.accentColor;
          const r = 14 + (step.size / 120) * 26;
          if (step.action === 'sky-slash' || step.action === 'cross-slash' || step.action === 'afterimage-slash') {
            ctx.strokeStyle = col;
            ctx.lineWidth = 3.5;
            const n = step.action === 'cross-slash' ? 2 : 3;
            for (let i = 0; i < n; i++) {
              ctx.beginPath();
              if (step.action === 'cross-slash') {
                const s = i === 0 ? -1 : 1;
                ctx.moveTo(tx - r, floorY - 26 - s * r * 0.7);
                ctx.lineTo(tx + r, floorY - 26 + s * r * 0.7);
              } else {
                ctx.moveTo(tx - r, floorY - 46 + i * 14);
                ctx.lineTo(tx + r, floorY - 18 + i * 8);
              }
              ctx.stroke();
            }
          } else if (step.action === 'lightning-bolt' || step.action === 'beam-rain' || step.action === 'flame-pillar') {
            ctx.fillStyle = col;
            ctx.fillRect(tx - r * 0.35, 0, r * 0.7, floorY);
            ctx.fillStyle = accCol;
            ctx.fillRect(tx - r * 0.14, 0, r * 0.28, floorY);
          } else if (step.action === 'meteor-drop') {
            const mx = tx + (1 - p) * 56;
            const my = (1 - p) * -10 + p * (floorY - 24);
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(mx, my, 12 + p * 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = accCol;
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (step.action === 'void-eye') {
            ctx.fillStyle = '#09090B';
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(tx, floorY - 68, 22, 10, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = accCol;
            ctx.beginPath();
            ctx.arc(tx, floorY - 68, 5, 0, Math.PI * 2);
            ctx.fill();
          } else if (step.action === 'freeze-spike') {
            ctx.fillStyle = col;
            for (let i = -1; i <= 1; i++) {
              ctx.beginPath();
              ctx.moveTo(tx + i * 16 - 6, floorY);
              ctx.lineTo(tx + i * 16, floorY - 46 * (1 - p * 0.3));
              ctx.lineTo(tx + i * 16 + 6, floorY);
              ctx.closePath();
              ctx.fill();
            }
          } else if (step.action === 'soul-drain') {
            ctx.strokeStyle = col;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(cx - 82, floorY - 22);
            ctx.lineTo(tx, floorY - 22);
            ctx.stroke();
          } else if (step.action === 'healing-ring') {
            ctx.strokeStyle = col;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx - 82, floorY - 22, 12 + p * 36, 0, Math.PI * 2);
            ctx.stroke();
          } else if (step.action === 'gravity-crush' || step.action === 'shockwave-ring') {
            ctx.strokeStyle = col;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(tx, floorY - 22, 10 + p * r * 1.4, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(tx, floorY - 24, 12 + p * r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = accCol;
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          ctx.restore();
        }
      } else {
        const pulse = (t * 1.4) % 1;
        if (pulse < 0.62) {
          ctx.save();
          ctx.globalAlpha = 1 - pulse / 0.62;
          if (sh.form === 'slashes') {
            ctx.strokeStyle = sh.color;
            ctx.lineWidth = 3;
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              ctx.moveTo(tx - 24, floorY - 46 + i * 14);
              ctx.lineTo(tx + 24, floorY - 18 + i * 8);
              ctx.stroke();
            }
          } else if (sh.form === 'bolts' || sh.form === 'beams' || sh.form === 'pillars') {
            ctx.fillStyle = sh.color;
            ctx.fillRect(tx - 8, 0, 16, floorY);
            ctx.fillStyle = sh.accentColor;
            ctx.fillRect(tx - 3, 0, 6, floorY);
          } else if (sh.form === 'rings') {
            ctx.strokeStyle = sh.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(tx, floorY - 22, 10 + pulse * 44, 0, Math.PI * 2);
            ctx.stroke();
          } else if (sh.form === 'drain-tether') {
            ctx.strokeStyle = sh.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(cx - 82, floorY - 22);
            ctx.lineTo(tx, floorY - 22);
            ctx.stroke();
          } else {
            ctx.fillStyle = sh.color;
            ctx.beginPath();
            ctx.arc(tx, floorY - 24, 14 + pulse * 18, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Caster
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - 88, floorY - 32, 12, 32);
      ctx.beginPath();
      ctx.arc(cx - 82, floorY - 38, 6, 0, Math.PI * 2);
      ctx.fill();

      // Title overlay
      ctx.font = '800 16px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = acc;
      ctx.shadowBlur = 12;
      ctx.fillText((dName || 'CUSTOM DOMAIN').toUpperCase(), cx, 26);
      ctx.shadowBlur = 0;

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      width={400}
      height={224}
      className="h-[224px] w-full rounded-xl border border-slate-800 bg-[#070a12]"
    />
  );
}
