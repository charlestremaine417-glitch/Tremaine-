import { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Flame, Heart, Lock, RotateCcw, Sparkles, X, Zap } from 'lucide-react';
import {
  AWAKENING_NODE_BY_ID,
  AWAKENING_SKILL_TREE,
  AwakeningNodeDef,
  AwakeningNodeId,
  BloxFruitDef,
  FRUIT_BY_ID,
  FRUIT_SHEET_COLS,
  FRUIT_SHEET_ROWS,
  FRUIT_SHEET_URL,
  RARITY_COLORS,
  canUnlockAwakeningNode,
  computeAwakeningBoosts,
  getFruitAwakeningSpentFragments,
} from '../game/bloxFruitsData';

interface FruitAwakeningModalProps {
  equippedFruitId: string | null;
  storedFruitIds: string[];
  fragments: number;
  awakenedNodes: Record<string, string[]>;
  onUnlockNode: (fruitId: string, node: AwakeningNodeDef) => void;
  onResetFruit: (fruitId: string, refund: number) => void;
  onClose: () => void;
}

interface GlowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  ambient: boolean;
}

function FruitChipArt({ fruit, size = 34 }: { fruit: BloxFruitDef; size?: number }) {
  const rarity = RARITY_COLORS[fruit.rarity];
  const posX = (fruit.spriteCol / (FRUIT_SHEET_COLS - 1)) * 100;
  const posY = (fruit.spriteRow / (FRUIT_SHEET_ROWS - 1)) * 100;
  return (
    <div
      className="shrink-0 rounded-lg border bg-[#0f1522]"
      style={{
        width: size,
        height: size,
        borderColor: rarity.border,
        backgroundImage: `url(${FRUIT_SHEET_URL})`,
        backgroundSize: `${FRUIT_SHEET_COLS * 100}% ${FRUIT_SHEET_ROWS * 100}%`,
        backgroundPosition: `${posX}% ${posY}%`,
        backgroundRepeat: 'no-repeat',
      }}
    />
  );
}

function branchAccent(branch: AwakeningNodeDef['branch'], fruit: BloxFruitDef): string {
  if (branch === 'destruction') return '#fb7185';
  if (branch === 'mastery') return '#38bdf8';
  if (branch === 'vitality') return '#4ade80';
  if (branch === 'apex') return '#facc15';
  return fruit.glow || fruit.color;
}

function branchLabel(branch: AwakeningNodeDef['branch']): string {
  if (branch === 'destruction') return 'Destruction Path';
  if (branch === 'mastery') return 'Mastery & Flow Path';
  if (branch === 'vitality') return 'Vitality & Mobility Path';
  if (branch === 'apex') return 'V2 Ascension Capstone';
  return 'Core Resonance';
}

export function FruitAwakeningModal({
  equippedFruitId,
  storedFruitIds,
  fragments,
  awakenedNodes,
  onUnlockNode,
  onResetFruit,
  onClose,
}: FruitAwakeningModalProps) {
  const availableFruitIds = useMemo(() => {
    const set = new Set<string>();
    if (equippedFruitId && FRUIT_BY_ID[equippedFruitId]) set.add(equippedFruitId);
    for (const id of storedFruitIds) {
      if (FRUIT_BY_ID[id]) set.add(id);
    }
    return Array.from(set);
  }, [equippedFruitId, storedFruitIds]);

  const [activeFruitId, setActiveFruitId] = useState<string | null>(
    equippedFruitId && FRUIT_BY_ID[equippedFruitId]
      ? equippedFruitId
      : availableFruitIds[0] ?? null
  );
  const [selectedId, setSelectedId] = useState<AwakeningNodeId>('core');
  const [burstSignal, setBurstSignal] = useState<{ x: number; y: number; color: string; seq: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const treeBoxRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<GlowParticle[]>([]);

  const fruit = activeFruitId ? FRUIT_BY_ID[activeFruitId] : null;
  const unlocked = activeFruitId ? awakenedNodes[activeFruitId] ?? [] : [];
  const boosts = useMemo(() => computeAwakeningBoosts(unlocked), [unlocked]);
  const spentFragments = useMemo(() => getFruitAwakeningSpentFragments(unlocked), [unlocked]);
  const selectedNode = AWAKENING_NODE_BY_ID[selectedId] ?? AWAKENING_SKILL_TREE[0];

  const isUnlocked = unlocked.includes(selectedNode.id);
  const isAvailable = canUnlockAwakeningNode(unlocked, selectedNode);
  const canAfford = fragments >= selectedNode.costFragments;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Ambient + Unlock-Burst Glowing Particle Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = treeBoxRef.current;
    if (!canvas || !host || !fruit) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const w = host.clientWidth || 640;
      const h = host.clientHeight || 460;
      canvas.width = w;
      canvas.height = h;
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = [fruit.color, fruit.accent, fruit.glow, '#ffffff'];
    if (particlesRef.current.length === 0) {
      for (let i = 0; i < (prefersReduced ? 10 : 34); i++) {
        particlesRef.current.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 14,
          vy: -10 - Math.random() * 22,
          size: 1.8 + Math.random() * 3.8,
          alpha: 0.25 + Math.random() * 0.5,
          life: Math.random() * 6,
          maxLife: 5 + Math.random() * 5,
          color: palette[i % palette.length],
          ambient: true,
        });
      }
    }

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.008, (now - last) / 1000));
      last = now;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Soft central aura glow synced to fruit color
      const auraGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.55);
      auraGrad.addColorStop(0, `${fruit.glow}26`);
      auraGrad.addColorStop(0.55, `${fruit.color}12`);
      auraGrad.addColorStop(1, 'rgba(8, 12, 22, 0)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(0, 0, w, h);

      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life += dt;

        if (p.ambient) {
          if (p.y < -12 || p.x < -12 || p.x > w + 12 || p.life > p.maxLife) {
            p.x = Math.random() * w;
            p.y = h + 10;
            p.life = 0;
            p.color = palette[Math.floor(Math.random() * palette.length)];
          }
          const fade = Math.sin((p.life / p.maxLife) * Math.PI);
          const a = Math.max(0, p.alpha * fade);
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 3.4);
          grad.addColorStop(0, `rgba(255,255,255,${(a * 0.9).toFixed(2)})`);
          grad.addColorStop(0.35, p.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = a;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else {
          p.vx *= Math.pow(0.18, dt);
          p.vy *= Math.pow(0.18, dt);
          const ratio = 1 - p.life / p.maxLife;
          if (ratio <= 0) {
            list.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = Math.max(0, ratio);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.6 + ratio * 0.9), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [fruit]);

  // Trigger radial particle burst when a node is unlocked
  useEffect(() => {
    if (!burstSignal || !canvasRef.current) return;
    const w = canvasRef.current.width;
    const h = canvasRef.current.height;
    const cx = (burstSignal.x / 100) * w;
    const cy = (burstSignal.y / 100) * h;
    for (let i = 0; i < 28; i++) {
      const ang = (Math.PI * 2 * i) / 28 + Math.random() * 0.2;
      const spd = 70 + Math.random() * 190;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 4.5,
        alpha: 1,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        color: i % 3 === 0 ? '#ffffff' : burstSignal.color,
        ambient: false,
      });
    }
  }, [burstSignal]);

  const handleUnlock = () => {
    if (!fruit || !activeFruitId || !isAvailable || !canAfford) return;
    onUnlockNode(activeFruitId, selectedNode);
    setBurstSignal({
      x: selectedNode.x,
      y: selectedNode.y,
      color: branchAccent(selectedNode.branch, fruit),
      seq: Date.now(),
    });
  };

  const links = useMemo(() => {
    const out: Array<{ from: AwakeningNodeDef; to: AwakeningNodeDef }> = [];
    for (const node of AWAKENING_SKILL_TREE) {
      for (const reqId of node.requires) {
        const parent = AWAKENING_NODE_BY_ID[reqId];
        if (parent) out.push({ from: parent, to: node });
      }
    }
    return out;
  }, []);

  if (!fruit || !activeFruitId) {
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
        <div className="relative w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b1220] p-6 text-center shadow-2xl">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Close Awakening modal"
          >
            <X className="h-5 w-5" />
          </button>
          <Sparkles className="mx-auto h-10 w-10 text-purple-300" />
          <h2 className="mt-3 font-display text-2xl font-extrabold text-white">No Blox Fruit Owned</h2>
          <p className="mt-2 text-sm text-slate-300">
            Visit the Blox Fruit Dealer to roll or buy a fruit, then return here to awaken its skill tree.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 rounded-lg bg-sky-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${fruit.name} Awakening Skill Tree`}
    >
      <div className="flex max-h-[92vh] w-full max-w-[1120px] flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#090f1d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3.5">
            <FruitChipArt fruit={fruit} size={46} />
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {fruit.name} Awakening Tree
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span style={{ color: RARITY_COLORS[fruit.rarity].text }}>{fruit.rarity}</span>
                <span aria-hidden="true">·</span>
                <span>{fruit.type}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-slate-200">
                  {unlocked.length} / {AWAKENING_SKILL_TREE.length} Nodes Unlocked
                </span>
                {boosts.isFullyAwakened && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-300">V2 Fully Awakened</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[11px] text-slate-400">Fragments</div>
              <div className="font-mono tabular-nums text-lg font-extrabold text-purple-300">
                ƒ {fragments.toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Close Awakening modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Fruit Selector Bar (if player owns multiple fruits) */}
        {availableFruitIds.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-800/80 bg-[#070b15] px-5 py-2">
            {availableFruitIds.map((fid) => {
              const f = FRUIT_BY_ID[fid];
              if (!f) return null;
              const isSelected = fid === activeFruitId;
              const count = (awakenedNodes[fid] ?? []).length;
              return (
                <button
                  key={fid}
                  type="button"
                  onClick={() => {
                    setActiveFruitId(fid);
                    setSelectedId('core');
                  }}
                  className={`flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'border-white/70 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-950/80 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  <FruitChipArt fruit={f} size={24} />
                  <span className="text-xs font-semibold">{f.name}</span>
                  <span className="font-mono tabular-nums text-[10px] text-slate-400">
                    {count}/{AWAKENING_SKILL_TREE.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Main Split: Glowing Skill Tree Canvas + Inspector & Custom Stat Boosts */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[1fr_340px]">
          {/* Left: Interactive Glowing Skill Tree */}
          <div
            ref={treeBoxRef}
            className="relative min-h-[460px] overflow-hidden bg-[#060a14] select-none"
          >
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* Column Branch Headers */}
            <div className="pointer-events-none absolute top-2.5 inset-x-0 z-10 hidden sm:grid grid-cols-3 px-6 text-center text-[11px] font-semibold text-slate-400">
              <span className="text-rose-300/80">Destruction</span>
              <span className="text-sky-300/80">Mastery &amp; Flow</span>
              <span className="text-emerald-300/80">Vitality &amp; Mobility</span>
            </div>

            {/* SVG Conduits */}
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <defs>
                <filter id="awakenLineGlow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="0.9" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {links.map(({ from, to }) => {
                const parentDone = unlocked.includes(from.id);
                const bothDone = parentDone && unlocked.includes(to.id);
                const accent = branchAccent(to.branch, fruit);
                return (
                  <g key={`${from.id}-${to.id}`}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={bothDone ? accent : parentDone ? `${accent}88` : '#1e293b'}
                      strokeWidth={bothDone ? 0.9 : parentDone ? 0.55 : 0.35}
                      strokeDasharray={parentDone && !bothDone ? '1.6 1.2' : undefined}
                      filter={bothDone ? 'url(#awakenLineGlow)' : undefined}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Interactive Skill Tree Nodes */}
            {AWAKENING_SKILL_TREE.map((node) => {
              const done = unlocked.includes(node.id);
              const avail = canUnlockAwakeningNode(unlocked, node);
              const isSel = selectedId === node.id;
              const accent = branchAccent(node.branch, fruit);
              const Icon =
                node.branch === 'destruction'
                  ? Flame
                  : node.branch === 'mastery'
                  ? Zap
                  : node.branch === 'vitality'
                  ? Heart
                  : node.branch === 'apex'
                  ? Crown
                  : Sparkles;

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedId(node.id)}
                  className="group absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 focus-visible:outline-none cursor-pointer"
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  aria-label={`${node.name} — ${done ? 'Unlocked' : avail ? 'Available' : 'Locked'}`}
                >
                  <div
                    className={`relative flex items-center justify-center rounded-2xl border-2 transition-transform duration-150 ${
                      node.branch === 'apex' ? 'h-16 w-16' : node.branch === 'core' ? 'h-14 w-14' : 'h-12 w-12'
                    } ${isSel ? 'scale-110' : 'group-hover:scale-105'}`}
                    style={{
                      backgroundColor: done ? `${accent}26` : '#0d1526',
                      borderColor: done ? accent : isSel ? '#ffffff' : avail ? `${accent}bb` : '#334155',
                      boxShadow: done
                        ? `0 0 22px ${accent}99, inset 0 0 12px ${accent}44`
                        : avail
                        ? `0 0 14px ${accent}55`
                        : 'none',
                    }}
                  >
                    {done ? (
                      <Icon className={node.branch === 'apex' ? 'h-7 w-7' : 'h-5 w-5'} style={{ color: accent }} />
                    ) : avail ? (
                      <Icon className={node.branch === 'apex' ? 'h-7 w-7' : 'h-5 w-5'} style={{ color: '#e2e8f0' }} />
                    ) : (
                      <Lock className="h-4 w-4 text-slate-500" />
                    )}
                  </div>
                  <div className="whitespace-nowrap rounded bg-[#070b15]/90 px-1.5 py-0.5 text-[11px] font-semibold tracking-tight text-slate-100">
                    {node.shortLabel}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Node Inspector & Live Stat Boost Summary */}
          <aside className="flex flex-col justify-between gap-5 border-t border-slate-800 bg-[#0b1220] p-5 lg:border-t-0 lg:border-l">
            <div className="flex flex-col gap-4">
              <div>
                <div className="text-xs font-medium text-slate-400">
                  {branchLabel(selectedNode.branch)} · Tier {selectedNode.tier}
                </div>
                <h3 className="mt-1 font-display text-2xl font-extrabold text-white">
                  {selectedNode.name}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {selectedNode.summary}
                </p>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <div className="text-xs font-semibold text-slate-400">Node Stat Boosts</div>
                <ul className="mt-2 flex flex-col gap-1.5 text-sm text-white">
                  {selectedNode.boostLines.map((line) => (
                    <li key={line} className="font-semibold" style={{ color: branchAccent(selectedNode.branch, fruit) }}>
                      {line}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-sm">
                <span className="text-slate-400">Status</span>
                <span className="font-semibold text-white">
                  {isUnlocked ? 'Unlocked' : isAvailable ? 'Ready to Unlock' : 'Prerequisite Locked'}
                </span>
              </div>

              {selectedNode.requires.length > 0 && !isUnlocked && (
                <div className="text-xs text-slate-400">
                  Requires{' '}
                  {selectedNode.minAnyRequires
                    ? `any ${selectedNode.minAnyRequires} of: `
                    : ''}
                  {selectedNode.requires.map((r) => AWAKENING_NODE_BY_ID[r].name).join(', ')}
                </div>
              )}

              {isUnlocked ? (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-4 py-2.5 text-center text-sm font-bold text-emerald-300">
                  Active on {fruit.name}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!isAvailable || !canAfford}
                  onClick={handleUnlock}
                  className="w-full rounded-lg px-4 py-2.5 text-sm font-extrabold text-slate-950 transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  style={{
                    backgroundColor: branchAccent(selectedNode.branch, fruit),
                  }}
                >
                  {!isAvailable
                    ? 'Unlock Previous Node First'
                    : !canAfford
                    ? `Need ƒ ${selectedNode.costFragments} Fragments`
                    : `Unlock Node — ƒ ${selectedNode.costFragments}`}
                </button>
              )}
            </div>

            {/* Live Combined Awakening Boosts */}
            <div className="flex flex-col gap-2.5 border-t border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  Total Active Boosts
                </span>
                {spentFragments > 0 && (
                  <button
                    type="button"
                    onClick={() => onResetFruit(activeFruitId, spentFragments)}
                    className="flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-amber-300 cursor-pointer"
                    title="Reset all nodes for this fruit and refund Fragments"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset (+ƒ {spentFragments})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-400">Fruit DMG</span>
                  <span className="font-mono font-bold text-rose-300">
                    +{Math.round((boosts.fruitDmgMult - 1) * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Cooldown</span>
                  <span className="font-mono font-bold text-sky-300">
                    -{Math.round((1 - boosts.cooldownMult) * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Max HP</span>
                  <span className="font-mono font-bold text-emerald-300">
                    +{boosts.hpBonus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Max Energy</span>
                  <span className="font-mono font-bold text-sky-300">
                    +{boosts.energyBonus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Move Speed</span>
                  <span className="font-mono font-bold text-emerald-300">
                    +{Math.round((boosts.speedMult - 1) * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Blast Radius</span>
                  <span className="font-mono font-bold text-amber-300">
                    +{Math.round((boosts.radiusMult - 1) * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Energy Cost</span>
                  <span className="font-mono font-bold text-sky-300">
                    -{Math.round((1 - boosts.energyCostMult) * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Lifesteal</span>
                  <span className="font-mono font-bold text-rose-300">
                    {Math.round(boosts.lifesteal * 100)}%
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
