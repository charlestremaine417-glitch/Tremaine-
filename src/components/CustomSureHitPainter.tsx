import React, { useEffect, useRef, useState } from 'react';
import { Brush, Circle, Eraser, Minus, Plus, RotateCcw, Trash2, Copy } from 'lucide-react';
import {
  CustomHandDrawnSureHit,
  CustomSureHitSpawnOrigin,
  CustomSureHitStroke,
  CustomSureHitTeleportMode,
  SureHitDrawTool,
} from '../game/customStore';

// Shared high-speed stroke renderer used in BOTH the painter canvas, Live Domain Preview, and 2D combat renderer!
export function drawCustomSureHitStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: CustomSureHitStroke[],
  halfSize: number
) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (!s.points || s.points.length === 0) continue;
    const lw = Math.max(1.5, (s.width / 140) * halfSize);
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = lw;
    if (s.glowColor) {
      ctx.shadowColor = s.glowColor;
      ctx.shadowBlur = Math.max(8, lw * 1.4);
    }

    if (s.tool === 'brush') {
      ctx.beginPath();
      const p0 = s.points[0];
      ctx.moveTo(p0.x * halfSize, p0.y * halfSize);
      if (s.points.length === 1) {
        ctx.arc(p0.x * halfSize, p0.y * halfSize, lw * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x * halfSize, s.points[i].y * halfSize);
        }
        ctx.stroke();
      }
    } else if (s.tool === 'line' && s.points.length >= 2) {
      const a = s.points[0];
      const b = s.points[s.points.length - 1];
      ctx.beginPath();
      ctx.moveTo(a.x * halfSize, a.y * halfSize);
      ctx.lineTo(b.x * halfSize, b.y * halfSize);
      ctx.stroke();
    } else if ((s.tool === 'circle' || s.tool === 'filled-circle') && s.points.length >= 2) {
      const a = s.points[0];
      const b = s.points[s.points.length - 1];
      const rx = ((b.x - a.x) * halfSize) / 2;
      const ry = ((b.y - a.y) * halfSize) / 2;
      const cx = ((a.x + b.x) * halfSize) / 2;
      const cy = ((a.y + b.y) * halfSize) / 2;
      const r = Math.max(3, Math.hypot(rx, ry));
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      if (s.tool === 'filled-circle') ctx.fill();
      else ctx.stroke();
    }
    ctx.restore();
  }
}

interface CustomSureHitPainterProps {
  value: CustomHandDrawnSureHit;
  onChange: (next: CustomHandDrawnSureHit) => void;
  defaultColor: string;
  defaultAccent: string;
}

const ORIGIN_OPTIONS: Array<{ value: CustomSureHitSpawnOrigin; label: string }> = [
  { value: 'target', label: 'On Enemy' },
  { value: 'above', label: 'Drop From Sky' },
  { value: 'below', label: 'Erupt From Floor' },
  { value: 'caster', label: 'From You' },
  { value: 'around', label: 'Swarm Around Enemy' },
];

const TELEPORT_MODES: Array<{ value: CustomSureHitTeleportMode; label: string; desc: string }> = [
  { value: 'none', label: 'Off', desc: 'Stay where you stand' },
  { value: 'alternate', label: 'Behind ↔ Front', desc: 'Blink behind, hit, blink in front, repeat!' },
  { value: 'behind', label: 'Always Behind', desc: 'Keep warping behind the enemy' },
  { value: 'front', label: 'Always In Front', desc: 'Keep warping right in front' },
  { value: 'random', label: 'Random Sides', desc: 'Unpredictable blink assaults' },
];

export function CustomSureHitPainter({
  value,
  onChange,
  defaultColor,
  defaultAccent,
}: CustomSureHitPainterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<SureHitDrawTool>('brush');
  const [color, setColor] = useState(defaultColor || '#38BDF8');
  const [glowColor, setGlowColor] = useState(defaultAccent || '#FFFFFF');
  const [brushSize, setBrushSize] = useState(10);
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [liveStroke, setLiveStroke] = useState<CustomSureHitStroke | null>(null);
  const drawingRef = useRef(false);

  const frames = value.frames && value.frames.length > 0 ? value.frames : [[]];
  const safeFrameIdx = Math.min(activeFrameIdx, frames.length - 1);
  const curStrokes = frames[safeFrameIdx] ?? [];
  const totalStrokes = frames.reduce((sum, f) => sum + f.length, 0);

  const update = (patch: Partial<CustomHandDrawnSureHit>) => {
    onChange({ ...value, frames, ...patch });
  };

  const setFrameStrokes = (idx: number, nextStrokes: CustomSureHitStroke[]) => {
    const nextFrames = frames.map((f, i) => (i === idx ? nextStrokes : f));
    onChange({ ...value, frames: nextFrames });
  };

  const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    return {
      x: Math.max(-0.98, Math.min(0.98, Number(nx.toFixed(3)))),
      y: Math.max(-0.98, Math.min(0.98, Number(ny.toFixed(3)))),
    };
  };

  const eraseAt = (pt: { x: number; y: number }) => {
    const radius = Math.max(0.08, brushSize / 110);
    const filtered = curStrokes.filter((s) =>
      !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < radius)
    );
    if (filtered.length !== curStrokes.length) {
      setFrameStrokes(safeFrameIdx, filtered);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormPoint(e);
    drawingRef.current = true;
    if (tool === 'eraser') {
      eraseAt(pt);
      return;
    }
    const stroke: CustomSureHitStroke = {
      id: `st-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      tool,
      color,
      glowColor,
      width: brushSize,
      points: [pt],
    };
    setLiveStroke(stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = getNormPoint(e);
    if (tool === 'eraser') {
      eraseAt(pt);
      return;
    }
    setLiveStroke((prev) => {
      if (!prev) return null;
      if (prev.tool === 'brush') {
        const last = prev.points[prev.points.length - 1];
        if (last && Math.hypot(last.x - pt.x, last.y - pt.y) < 0.025) return prev;
        if (prev.points.length > 90) return prev;
        return { ...prev, points: [...prev.points, pt] };
      }
      return { ...prev, points: [prev.points[0], pt] };
    });
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (liveStroke && liveStroke.points.length > 0) {
      setFrameStrokes(safeFrameIdx, [...curStrokes, liveStroke]);
    }
    setLiveStroke(null);
  };

  // Repaint editor canvas with enemy guide silhouette, onion skin, saved strokes, and live stroke
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const half = w / 2;

    ctx.clearRect(0, 0, w, h);

    // Subtle dark grid
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let g = 28; g < w; g += 28) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(w, g); ctx.stroke();
    }

    // Center crosshair & ground line
    ctx.strokeStyle = 'rgba(56,189,248,0.22)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(half, 0); ctx.lineTo(half, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, half); ctx.lineTo(w, half); ctx.stroke();
    ctx.setLineDash([]);

    // Faint silhouette of enemy so player draws right around/onto the target
    ctx.save();
    ctx.fillStyle = 'rgba(148,163,184,0.18)';
    ctx.beginPath();
    ctx.arc(half, half - 32, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(half - 16, half - 14, 32, 46);
    ctx.fillRect(half - 14, half + 32, 11, 34);
    ctx.fillRect(half + 3, half + 32, 11, 34);
    ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(148,163,184,0.45)';
    ctx.fillText('ENEMY GUIDE', half, half + 82);
    ctx.restore();

    // Onion skin of previous frame
    if (safeFrameIdx > 0 && frames[safeFrameIdx - 1]?.length > 0) {
      ctx.save();
      ctx.globalAlpha = 0.26;
      ctx.translate(half, half);
      drawCustomSureHitStrokes(ctx, frames[safeFrameIdx - 1], half);
      ctx.restore();
    }

    // Current frame strokes + active drawing stroke
    ctx.save();
    ctx.translate(half, half);
    drawCustomSureHitStrokes(ctx, curStrokes, half);
    if (liveStroke) drawCustomSureHitStrokes(ctx, [liveStroke], half);
    ctx.restore();
  }, [curStrokes, frames, liveStroke, safeFrameIdx]);

  const addFrame = () => {
    if (frames.length >= 4) return;
    const nextFrames = [...frames, []];
    onChange({ ...value, frames: nextFrames });
    setActiveFrameIdx(nextFrames.length - 1);
  };

  const duplicateFrame = () => {
    if (frames.length >= 4) return;
    const clone = curStrokes.map((s) => ({
      ...s,
      id: `st-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      points: s.points.map((p) => ({ ...p })),
    }));
    const nextFrames = [...frames, clone];
    onChange({ ...value, frames: nextFrames });
    setActiveFrameIdx(nextFrames.length - 1);
  };

  const deleteFrame = (idx: number) => {
    if (frames.length <= 1) {
      setFrameStrokes(0, []);
      return;
    }
    const nextFrames = frames.filter((_, i) => i !== idx);
    onChange({ ...value, frames: nextFrames });
    setActiveFrameIdx(Math.max(0, Math.min(idx, nextFrames.length - 1)));
  };

  return (
    <div className="rounded-xl border border-emerald-400/45 bg-slate-950/90 p-3.5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-white">
            Draw Your Own Sure-Hit From Scratch
          </div>
          <div className="text-[11px] text-slate-400">
            Paint the exact shape & animation yourself — zero pre-made attacks. Whatever you draw fires directly on your enemy in-game!
          </div>
        </div>
        <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
          {value.teleportMode && value.teleportMode !== 'none'
            ? `Teleport Blitz${totalStrokes > 0 ? ` + ${totalStrokes} strokes` : ''}`
            : totalStrokes === 0
            ? 'Blank Canvas'
            : `${totalStrokes} stroke${totalStrokes === 1 ? '' : 's'} · Active`}
        </span>
      </div>

      {/* Teleportation Domain Blitz Controls */}
      <div className="rounded-xl border border-violet-400/40 bg-violet-950/25 p-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-white">
              Caster Teleport Blitz (Behind ↔ In Front)
            </div>
            <div className="text-[11px] text-slate-300">
              Make your fighter literally teleport behind and in front of the enemy every strike — works alone or with your drawing below!
            </div>
          </div>
          <label className="flex items-center gap-1.5 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/15 px-2.5 py-1 text-[11px] font-bold text-fuchsia-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={Boolean(value.untilKo)}
              onChange={(e) => update({ untilKo: e.target.checked })}
              className="accent-fuchsia-400"
            />
            Keep Going Until Enemy Dies (∞)
          </label>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {TELEPORT_MODES.map((m) => {
            const active = (value.teleportMode ?? 'none') === m.value;
            return (
              <button
                key={m.value}
                type="button"
                title={m.desc}
                onClick={() => update({ teleportMode: m.value })}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-violet-400 bg-violet-500/30 text-white shadow-[0_0_12px_rgba(167,139,250,0.35)]'
                    : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-violet-400/60 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {value.teleportMode && value.teleportMode !== 'none' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[10px] text-slate-200 pt-1 border-t border-violet-500/20">
            <label className="flex flex-col gap-0.5">
              <span>Blink Distance ({value.teleportDistance ?? 72}px)</span>
              <input
                type="range"
                min={48}
                max={170}
                step={4}
                value={value.teleportDistance ?? 72}
                onChange={(e) => update({ teleportDistance: Number(e.target.value) })}
                className="accent-violet-400"
              />
            </label>
            <label className="flex items-center gap-2 cursor-pointer pt-2 sm:pt-3">
              <input
                type="checkbox"
                checked={value.teleportStrikeVisual !== false}
                onChange={(e) => update({ teleportStrikeVisual: e.target.checked })}
                className="accent-violet-400"
              />
              <span>Show blink ring, slash streak & afterimages</span>
            </label>
          </div>
        )}
      </div>

      {/* Name + Callout */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-[11px] text-slate-400">
          Your Sure-Hit Name
          <input
            type="text"
            placeholder="Name your own sure-hit..."
            value={value.name}
            onChange={(e) => update({ name: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-slate-400">
          Hit Callout Text
          <input
            type="text"
            placeholder="e.g. MY TECHNIQUE!"
            value={value.callout}
            onChange={(e) => update({ callout: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
          />
        </label>
      </div>

      {/* Canvas + Tool Controls */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex flex-col items-center gap-2 shrink-0">
          <canvas
            ref={canvasRef}
            width={260}
            height={260}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="h-[260px] w-[260px] touch-none rounded-xl border-2 border-slate-700 cursor-crosshair shadow-inner"
          />
          {/* Frame Selector */}
          <div className="flex w-[260px] flex-wrap items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {frames.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveFrameIdx(i)}
                  className={`rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                    i === safeFrameIdx
                      ? 'bg-emerald-400 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-emerald-400'
                  }`}
                >
                  F{i + 1}
                </button>
              ))}
              {frames.length < 4 && (
                <>
                  <button
                    type="button"
                    onClick={addFrame}
                    className="rounded border border-slate-700 bg-slate-900 p-1 text-emerald-300 hover:border-emerald-400 cursor-pointer"
                    title="Add blank animation frame"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={duplicateFrame}
                    className="rounded border border-slate-700 bg-slate-900 p-1 text-sky-300 hover:border-sky-400 cursor-pointer"
                    title="Duplicate current frame"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => deleteFrame(safeFrameIdx)}
              className="rounded border border-rose-500/40 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              title="Clear or delete frame"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Drawing Toolbar + Motion Controls */}
        <div className="flex flex-1 flex-col gap-2.5 min-w-0">
          {/* Tools */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['brush', 'Brush', Brush],
                ['line', 'Line', Minus],
                ['circle', 'Ring', Circle],
                ['filled-circle', 'Blob', Circle],
                ['eraser', 'Erase', Eraser],
              ] as const
            ).map(([tId, label, Icon]) => (
              <button
                key={tId}
                type="button"
                onClick={() => setTool(tId)}
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                  tool === tId
                    ? 'border-emerald-400 bg-emerald-500/20 text-white'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                <Icon className={`h-3 w-3 ${tId === 'filled-circle' ? 'fill-current' : ''}`} />
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFrameStrokes(safeFrameIdx, curStrokes.slice(0, -1))}
              disabled={curStrokes.length === 0}
              className="ml-auto flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 disabled:opacity-35 hover:border-sky-400 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Undo
            </button>
          </div>

          {/* Color, Glow, Size */}
          <div className="grid grid-cols-3 gap-2 text-[10px] text-slate-300">
            <label className="flex flex-col gap-1">
              <span>Ink Color</span>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span>Glow Color</span>
              <input
                type="color"
                value={glowColor}
                onChange={(e) => setGlowColor(e.target.value)}
                className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span>Brush ({brushSize})</span>
              <input
                type="range"
                min={2}
                max={28}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="mt-1 accent-emerald-400"
              />
            </label>
          </div>

          {/* Motion & Spawn */}
          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-300">
            <label className="flex flex-col gap-0.5 col-span-2">
              <span>Where Your Drawing Spawns</span>
              <select
                value={value.spawnOrigin}
                onChange={(e) =>
                  update({ spawnOrigin: e.target.value as CustomSureHitSpawnOrigin })
                }
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white outline-none focus:border-emerald-400"
              >
                {ORIGIN_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-0.5">
              <span>Move X ({value.velX})</span>
              <input type="range" min={-500} max={500} step={20} value={value.velX} onChange={(e) => update({ velX: Number(e.target.value) })} className="accent-emerald-400" />
            </label>
            <label className="flex flex-col gap-0.5">
              <span>Move Y ({value.velY})</span>
              <input type="range" min={-500} max={500} step={20} value={value.velY} onChange={(e) => update({ velY: Number(e.target.value) })} className="accent-emerald-400" />
            </label>
            <label className="flex flex-col gap-0.5">
              <span>Spin ({value.spinSpeed})</span>
              <input type="range" min={-12} max={12} step={0.5} value={value.spinSpeed} onChange={(e) => update({ spinSpeed: Number(e.target.value) })} className="accent-emerald-400" />
            </label>
            <label className="flex flex-col gap-0.5">
              <span>Copies ({value.copies}x)</span>
              <input type="range" min={1} max={6} step={1} value={value.copies} onChange={(e) => update({ copies: Number(e.target.value) })} className="accent-emerald-400" />
            </label>
            <label className="flex flex-col gap-0.5">
              <span>Start Size ({value.scaleStart.toFixed(1)}x)</span>
              <input type="range" min={0.4} max={2.5} step={0.1} value={value.scaleStart} onChange={(e) => update({ scaleStart: Number(e.target.value) })} className="accent-emerald-400" />
            </label>
            <label className="flex flex-col gap-0.5">
              <span>End Size ({value.scaleEnd.toFixed(1)}x)</span>
              <input type="range" min={0.4} max={3.0} step={0.1} value={value.scaleEnd} onChange={(e) => update({ scaleEnd: Number(e.target.value) })} className="accent-emerald-400" />
            </label>
          </div>
        </div>
      </div>

      {/* Custom Rules / Physics / Damage */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-[10px] text-slate-300 border-t border-slate-800 pt-2.5">
        <label className="flex flex-col gap-0.5">
          <span>Damage ({value.damage})</span>
          <input type="range" min={0} max={35} value={value.damage} onChange={(e) => update({ damage: Number(e.target.value) })} className="accent-rose-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>
            {value.teleportMode && value.teleportMode !== 'none' ? 'Blink Speed' : 'Interval'} ({value.interval.toFixed(2)}s)
          </span>
          <input
            type="range"
            min={value.teleportMode && value.teleportMode !== 'none' ? 0.12 : 0.35}
            max={2.0}
            step={0.02}
            value={value.interval}
            onChange={(e) => update({ interval: Number(e.target.value) })}
            className="accent-sky-400"
          />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Duration ({value.duration.toFixed(2)}s)</span>
          <input type="range" min={0.2} max={1.5} step={0.05} value={value.duration} onChange={(e) => update({ duration: Number(e.target.value) })} className="accent-sky-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Hitstun ({value.hitstun.toFixed(2)}s)</span>
          <input type="range" min={0.05} max={0.9} step={0.05} value={value.hitstun} onChange={(e) => update({ hitstun: Number(e.target.value) })} className="accent-amber-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Push X ({value.knockbackX})</span>
          <input type="range" min={-480} max={480} step={20} value={value.knockbackX} onChange={(e) => update({ knockbackX: Number(e.target.value) })} className="accent-amber-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Push Y ({value.knockbackY})</span>
          <input type="range" min={-560} max={480} step={20} value={value.knockbackY} onChange={(e) => update({ knockbackY: Number(e.target.value) })} className="accent-amber-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Freeze ({value.freezeSec.toFixed(1)}s)</span>
          <input type="range" min={0} max={1.5} step={0.1} value={value.freezeSec} onChange={(e) => update({ freezeSec: Number(e.target.value) })} className="accent-cyan-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Burn ({value.burnSec.toFixed(1)}s)</span>
          <input type="range" min={0} max={5} step={0.5} value={value.burnSec} onChange={(e) => update({ burnSec: Number(e.target.value) })} className="accent-orange-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Poison ({value.poisonSec.toFixed(1)}s)</span>
          <input type="range" min={0} max={5} step={0.5} value={value.poisonSec} onChange={(e) => update({ poisonSec: Number(e.target.value) })} className="accent-emerald-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Drain HP ({value.drainPct}%)</span>
          <input type="range" min={0} max={100} step={10} value={value.drainPct} onChange={(e) => update({ drainPct: Number(e.target.value) })} className="accent-fuchsia-400" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Heal You ({value.healCaster})</span>
          <input type="range" min={0} max={30} step={2} value={value.healCaster} onChange={(e) => update({ healCaster: Number(e.target.value) })} className="accent-emerald-400" />
        </label>
        <div className="flex flex-col justify-end gap-1">
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-200">
            <input type="checkbox" checked={value.guardBreak} onChange={(e) => update({ guardBreak: e.target.checked })} className="accent-rose-400" />
            Guard Break
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-200">
            <input type="checkbox" checked={value.invertFlash} onChange={(e) => update({ invertFlash: e.target.checked })} className="accent-sky-400" />
            Flash Invert
          </label>
        </div>
      </div>
    </div>
  );
}
