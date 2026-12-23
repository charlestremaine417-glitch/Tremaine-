import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'WAIT' | 'FEINT' | 'DRAW' | 'RESULT' | 'FALSE_START' | 'VICTORY';

const RIVALS = [
  { name: 'Yuji Itadori', targetMs: 380, color: '#f97316', tag: 'Grade 1 Brawler' },
  { name: 'Toji Fushiguro', targetMs: 310, color: '#a855f7', tag: 'Sorcerer Killer' },
  { name: 'Satoru Gojo', targetMs: 255, color: '#38bdf8', tag: 'The Honored One' },
  { name: 'Ryomen Sukuna', targetMs: 215, color: '#ef4444', tag: 'King of Curses' },
  { name: 'Saitama', targetMs: 185, color: '#facc15', tag: 'Limitless Reflex' },
];

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

function getRank(ms: number) {
  if (ms < 190) return { label: 'GODLIKE', color: '#facc15' };
  if (ms < 235) return { label: 'SPECIAL GRADE', color: '#f87171' };
  if (ms < 295) return { label: 'GRADE 1', color: '#38bdf8' };
  if (ms < 380) return { label: 'SORCERER', color: '#34d399' };
  return { label: 'LATE STRIKE', color: '#cbd5e1' };
}

export function ReactionDuelGame({ scores, onUpdateScores }: Props) {
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [rivalIdx, setRivalIdx] = useState(0);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [wonRound, setWonRound] = useState(false);
  const [runAvg, setRunAvg] = useState<number[]>([]);
  const [flash, setFlash] = useState(false);

  const timerRef = useRef<number | null>(null);
  const feintRef = useRef<number | null>(null);
  const drawTimeRef = useRef(0);
  const phaseRef = useRef<Phase>('TITLE_MENU');

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (feintRef.current) {
      window.clearTimeout(feintRef.current);
      feintRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const beginRound = useCallback(
    (idx: number) => {
      clearTimers();
      setRivalIdx(idx);
      setLastMs(null);
      phaseRef.current = 'WAIT';
      setPhase('WAIT');
      arcadeSfx.click();

      const totalDelay = 1550 + Math.random() * 2400;
      const shouldFeint = idx >= 1 && Math.random() < 0.65;

      if (shouldFeint) {
        const feintAt = 650 + Math.random() * Math.max(450, totalDelay - 1150);
        feintRef.current = window.setTimeout(() => {
          if (phaseRef.current !== 'WAIT') return;
          phaseRef.current = 'FEINT';
          setPhase('FEINT');
          arcadeSfx.seal(1);
          window.setTimeout(() => {
            if (phaseRef.current === 'FEINT') {
              phaseRef.current = 'WAIT';
              setPhase('WAIT');
            }
          }, 260);
        }, feintAt);
      }

      timerRef.current = window.setTimeout(() => {
        phaseRef.current = 'DRAW';
        setPhase('DRAW');
        drawTimeRef.current = performance.now();
        arcadeSfx.thunder();
        setFlash(true);
        window.setTimeout(() => setFlash(false), 120);
      }, totalDelay);
    },
    [clearTimers]
  );

  const handleStrike = useCallback(() => {
    const p = phaseRef.current;
    if (p === 'WAIT' || p === 'FEINT') {
      clearTimers();
      phaseRef.current = 'FALSE_START';
      setPhase('FALSE_START');
      arcadeSfx.fail();
      return;
    }
    if (p === 'DRAW') {
      const ms = Math.max(1, Math.round(performance.now() - drawTimeRef.current));
      setLastMs(ms);
      const rival = RIVALS[rivalIdx];
      const won = ms <= rival.targetMs;
      setWonRound(won);
      setFlash(true);
      window.setTimeout(() => setFlash(false), 140);

      const patch: Partial<MiniGameScores> = {};
      if (scores.reactionBestMs === 0 || ms < scores.reactionBestMs) {
        patch.reactionBestMs = ms;
      }
      if (won) {
        arcadeSfx.parry();
        setRunAvg((prev) => [...prev, ms]);
        if (rivalIdx + 1 > scores.reactionBestRival) {
          patch.reactionBestRival = rivalIdx + 1;
        }
      } else {
        arcadeSfx.hit(true);
      }
      if (Object.keys(patch).length > 0) {
        onUpdateScores(saveMiniGameScores(patch));
      }

      if (won && rivalIdx === RIVALS.length - 1) {
        phaseRef.current = 'VICTORY';
        setPhase('VICTORY');
        arcadeSfx.levelUp();
      } else {
        phaseRef.current = 'RESULT';
        setPhase('RESULT');
      }
    }
  }, [clearTimers, onUpdateScores, rivalIdx, scores.reactionBestMs, scores.reactionBestRival]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (phaseRef.current === 'WAIT' || phaseRef.current === 'FEINT' || phaseRef.current === 'DRAW') {
          e.preventDefault();
          handleStrike();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleStrike]);

  const rival = RIVALS[rivalIdx];
  const avgMs = runAvg.length ? Math.round(runAvg.reduce((a, b) => a + b, 0) / runAvg.length) : 0;

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-4 font-mono-tabular">
          <span className="text-slate-400">
            RIVAL <strong className="ml-1 text-white">{rivalIdx + 1}/{RIVALS.length}</strong>
          </span>
          <span className="text-slate-400">
            TARGET <strong className="ml-1 text-sky-300">&le; {rival.targetMs}ms</strong>
          </span>
          {lastMs !== null && (
            <span className="text-slate-400">
              LAST <strong className="ml-1 text-amber-300">{lastMs}ms</strong>
            </span>
          )}
        </div>
        <div className="font-mono-tabular text-slate-400">
          BEST MS <strong className="text-emerald-400">{scores.reactionBestMs > 0 ? `${scores.reactionBestMs}ms` : '—'}</strong> ·
          CLEARED <strong className="text-sky-300">{scores.reactionBestRival}/{RIVALS.length}</strong>
        </div>
      </div>

      <div
        role="button"
        tabIndex={0}
        onPointerDown={() => {
          if (phase === 'WAIT' || phase === 'FEINT' || phase === 'DRAW') {
            handleStrike();
          }
        }}
        className={`relative flex flex-1 min-h-[420px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border p-6 text-center transition-colors select-none cursor-pointer ${
          phase === 'DRAW'
            ? 'border-amber-300 bg-amber-500 text-slate-950'
            : phase === 'FEINT'
            ? 'border-rose-500/70 bg-rose-950/60 text-white'
            : phase === 'FALSE_START'
            ? 'border-red-500 bg-red-950/80 text-white'
            : 'border-slate-800 bg-slate-950 text-white'
        }`}
      >
        {flash && <div className="pointer-events-none absolute inset-0 bg-white/60" />}

        {phase === 'TITLE_MENU' && (
          <div className="flex flex-col items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-400">
              <Eye className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black tracking-tight text-white">DOMAIN REACTION DUEL</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                Wait through the tense standoff (ignore fake-out flashes!) and tap <strong className="text-white">Space / Click</strong>{' '}
                the instant <strong className="text-amber-300">CLASH!</strong> lights up the screen.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 text-xs text-slate-400">
              {RIVALS.map((r) => (
                <span key={r.name} className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1">
                  {r.name} · <span className="font-mono-tabular text-slate-200">{r.targetMs}ms</span>
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setRunAvg([]);
                beginRound(0);
              }}
              className="mt-1 rounded-xl bg-sky-500 px-7 py-3 text-sm font-black text-slate-950 shadow-lg hover:bg-sky-400 cursor-pointer"
            >
              Enter Standoff
            </button>
          </div>
        )}

        {(phase === 'WAIT' || phase === 'FEINT') && (
          <div className="flex flex-col items-center gap-3">
            <div className="text-xs font-bold tracking-widest uppercase" style={{ color: rival.color }}>
              {rival.name} · {rival.tag}
            </div>
            <div className="font-display text-5xl sm:text-6xl font-black tracking-wider text-slate-100">
              {phase === 'FEINT' ? 'HOLD...' : 'STEADY...'}
            </div>
            <p className="text-xs font-semibold text-slate-400">
              Do NOT strike yet — wait for the golden flash
            </p>
          </div>
        )}

        {phase === 'DRAW' && (
          <div className="flex flex-col items-center gap-2">
            <div className="text-sm font-black tracking-widest text-slate-950 uppercase">Strike Now!</div>
            <div className="font-display text-7xl sm:text-8xl font-black tracking-tight text-slate-950">
              CLASH!
            </div>
          </div>
        )}

        {phase === 'FALSE_START' && (
          <div className="flex flex-col items-center gap-4">
            <div className="font-display text-5xl font-black text-red-400">TOO EARLY!</div>
            <p className="text-sm text-slate-300">{rival.name} countered your false start.</p>
            <button
              type="button"
              onClick={() => beginRound(rivalIdx)}
              className="rounded-xl bg-red-500 px-6 py-2.5 text-sm font-black text-white hover:bg-red-400 cursor-pointer"
            >
              Retry Duel
            </button>
          </div>
        )}

        {phase === 'RESULT' && lastMs !== null && (
          <div className="flex flex-col items-center gap-3">
            <div
              className="text-xs font-black tracking-widest uppercase"
              style={{ color: wonRound ? '#34d399' : '#f87171' }}
            >
              {wonRound ? `Defeated ${rival.name}!` : `${rival.name} was faster!`}
            </div>
            <div className="font-display text-6xl font-black font-mono-tabular text-white">{lastMs}ms</div>
            <div className="text-sm font-black tracking-wider" style={{ color: getRank(lastMs).color }}>
              {getRank(lastMs).label}
            </div>
            <div className="text-xs text-slate-400 font-mono-tabular">
              Target: {rival.targetMs}ms
            </div>
            <div className="mt-2 flex items-center gap-3">
              {wonRound ? (
                <button
                  type="button"
                  onClick={() => beginRound(rivalIdx + 1)}
                  className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  Next Rival ({RIVALS[rivalIdx + 1].name})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => beginRound(rivalIdx)}
                  className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Rematch
                </button>
              )}
            </div>
          </div>
        )}

        {phase === 'VICTORY' && (
          <div className="flex flex-col items-center gap-4">
            <div className="text-xs font-black tracking-widest text-amber-300 uppercase">All 5 Rivals Defeated</div>
            <div className="font-display text-5xl font-black text-white">GRANDMASTER</div>
            <div className="flex items-center gap-6 text-sm text-slate-300 font-mono-tabular">
              <span>Run Average: <strong className="text-amber-300">{avgMs}ms</strong></span>
              <span>Best Ever: <strong className="text-emerald-400">{scores.reactionBestMs}ms</strong></span>
            </div>
            <button
              type="button"
              onClick={() => {
                setRunAvg([]);
                beginRound(0);
              }}
              className="flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
