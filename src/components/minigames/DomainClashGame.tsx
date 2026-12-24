import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'PLAYING' | 'WIN' | 'LOSE';

const RIVALS = [
  { name: 'Mahito', power: 0.22, color: '#a855f7' },
  { name: 'Jogo', power: 0.29, color: '#f97316' },
  { name: 'Gojo', power: 0.36, color: '#38bdf8' },
  { name: 'Sukuna', power: 0.43, color: '#ef4444' },
  { name: 'UI Goku', power: 0.51, color: '#facc15' },
];

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

export function DomainClashGame({ scores, onUpdateScores }: Props) {
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [rivalIdx, setRivalIdx] = useState(0);
  const [balance, setBalance] = useState(50);
  const [burstReady, setBurstReady] = useState(0);
  const [clicks, setClicks] = useState(0);
  const phaseRef = useRef<Phase>('TITLE_MENU');
  const balRef = useRef(50);
  const burstRef = useRef(0);
  const rivalRef = useRef(0);

  const pushBeam = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    balRef.current = Math.min(100, balRef.current + 5.2);
    burstRef.current = Math.min(100, burstRef.current + 12);
    setClicks((c) => c + 1);
    setBalance(balRef.current);
    setBurstReady(burstRef.current);
    arcadeSfx.hit(false);
    if (balRef.current >= 100) {
      phaseRef.current = 'WIN';
      setPhase('WIN');
      arcadeSfx.levelUp();
      const cleared = rivalRef.current + 1;
      if (cleared > scores.clashBestRival) {
        onUpdateScores(saveMiniGameScores({ clashBestRival: cleared }));
      }
    }
  }, [onUpdateScores, scores.clashBestRival]);

  const fireBurst = useCallback(() => {
    if (phaseRef.current !== 'PLAYING' || burstRef.current < 100) return;
    burstRef.current = 0;
    balRef.current = Math.min(100, balRef.current + 22);
    setBurstReady(0);
    setBalance(balRef.current);
    arcadeSfx.beamFire();
    if (balRef.current >= 100) {
      phaseRef.current = 'WIN';
      setPhase('WIN');
      arcadeSfx.levelUp();
      const cleared = rivalRef.current + 1;
      if (cleared > scores.clashBestRival) {
        onUpdateScores(saveMiniGameScores({ clashBestRival: cleared }));
      }
    }
  }, [onUpdateScores, scores.clashBestRival]);

  const startDuel = useCallback((idx: number) => {
    rivalRef.current = idx;
    setRivalIdx(idx);
    balRef.current = 50;
    burstRef.current = 0;
    setBalance(50);
    setBurstReady(0);
    setClicks(0);
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    arcadeSfx.transform();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (phaseRef.current !== 'PLAYING') return;
      const enemyPush = RIVALS[rivalRef.current].power;
      balRef.current = Math.max(0, balRef.current - enemyPush);
      setBalance(balRef.current);
      if (balRef.current <= 0) {
        phaseRef.current = 'LOSE';
        setPhase('LOSE');
        arcadeSfx.fail();
      }
    }, 33);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (e.code === 'Space') {
        e.preventDefault();
        pushBeam();
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        fireBurst();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fireBurst, pushBeam]);

  const rival = RIVALS[rivalIdx];

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-4 font-mono-tabular">
          <span className="text-slate-400">RIVAL <strong className="ml-1 text-white">{rivalIdx + 1}/{RIVALS.length} ({rival.name})</strong></span>
          <span className="text-slate-400">SURGES <strong className="ml-1 text-sky-300">{clicks}</strong></span>
        </div>
        <div className="font-mono-tabular text-slate-400">
          BEST <strong className="text-amber-300">{scores.clashBestRival}/{RIVALS.length}</strong>
        </div>
      </div>

      <div className="relative flex flex-1 min-h-[420px] flex-col items-center justify-center gap-6 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-6">
        <div className="flex w-full max-w-2xl flex-col gap-3">
          <div className="flex justify-between text-xs font-black tracking-wider uppercase">
            <span className="text-sky-400">YOUR DOMAIN ({Math.round(balance)}%)</span>
            <span style={{ color: rival.color }}>{rival.name.toUpperCase()} ({Math.round(100 - balance)}%)</span>
          </div>
          <div className="relative h-14 w-full overflow-hidden rounded-2xl border-2 border-slate-700 bg-slate-900 shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-sky-500 via-cyan-300 to-white transition-[width] duration-75"
              style={{ width: `${balance}%` }}
            />
            <div
              className="absolute inset-y-0 right-0 transition-[width] duration-75"
              style={{
                width: `${100 - balance}%`,
                background: `linear-gradient(to left, ${rival.color}, ${rival.color}88)`,
              }}
            />
            <div
              className="absolute top-1/2 h-16 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_24px_#ffffff]"
              style={{ left: `${balance}%` }}
            />
          </div>
        </div>

        {phase === 'PLAYING' && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onPointerDown={() => pushBeam()}
              className="rounded-2xl bg-sky-500 px-10 py-5 text-lg font-black text-slate-950 shadow-xl active:scale-95 hover:bg-sky-400 cursor-pointer"
            >
              MASH [SPACE]
            </button>
            <button
              type="button"
              disabled={burstReady < 100}
              onClick={fireBurst}
              className={`rounded-2xl border-2 px-6 py-5 text-sm font-black transition-all cursor-pointer ${
                burstReady >= 100
                  ? 'border-amber-300 bg-amber-400 text-slate-950 animate-pulse'
                  : 'border-slate-700 bg-slate-900 text-slate-400 cursor-not-allowed'
              }`}
            >
              [E] BURST {Math.round(burstReady)}%
            </button>
          </div>
        )}

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400">
              <Flame className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black text-white">DOMAIN CLASH MASHER</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                Rapidly mash <strong className="text-white">Space / Click</strong> to overpower 5 rivals, and unleash <strong className="text-amber-300">[E] BURST</strong> whenever it hits 100%!
              </p>
            </div>
            <button type="button" onClick={() => startDuel(0)} className="rounded-xl bg-rose-500 px-7 py-3 text-sm font-black text-white hover:bg-rose-400 cursor-pointer">
              Start Clash Rush
            </button>
          </div>
        )}

        {phase === 'WIN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-emerald-400 uppercase">Barrier Shattered!</div>
            <div className="font-display text-4xl font-black text-white">YOU BEAT {rival.name.toUpperCase()}</div>
            {rivalIdx < RIVALS.length - 1 ? (
              <button type="button" onClick={() => startDuel(rivalIdx + 1)} className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 cursor-pointer">
                Next Rival: {RIVALS[rivalIdx + 1].name}
              </button>
            ) : (
              <button type="button" onClick={() => startDuel(0)} className="flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer">
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
            )}
          </div>
        )}

        {phase === 'LOSE' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-rose-400 uppercase">Overwhelmed</div>
            <div className="font-display text-4xl font-black text-white">{rival.name} Won</div>
            <button type="button" onClick={() => startDuel(rivalIdx)} className="flex items-center gap-2 rounded-xl bg-rose-500 px-6 py-2.5 text-sm font-black text-white hover:bg-rose-400 cursor-pointer">
              <RotateCcw className="h-4 w-4" />
              Rematch
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
