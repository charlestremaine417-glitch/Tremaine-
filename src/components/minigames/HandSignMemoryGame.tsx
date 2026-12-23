import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw, Sparkles, Waves, Wind, Zap } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'SHOWING' | 'INPUT' | 'ROUND_CLEAR' | 'GAME_OVER';

const SEALS = [
  { id: 0, label: 'FIRE', key: 'Z', color: '#f97316', activeBg: '#f97316', icon: Flame, pitch: 0 },
  { id: 1, label: 'WATER', key: 'X', color: '#38bdf8', activeBg: '#38bdf8', icon: Waves, pitch: 2 },
  { id: 2, label: 'THUNDER', key: 'C', color: '#facc15', activeBg: '#facc15', icon: Zap, pitch: 4 },
  { id: 3, label: 'WIND', key: 'V', color: '#34d399', activeBg: '#34d399', icon: Wind, pitch: 6 },
] as const;

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

export function HandSignMemoryGame({ scores, onUpdateScores }: Props) {
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [joninSpeed, setJoninSpeed] = useState(false);
  const [sequence, setSequence] = useState<number[]>([]);
  const [inputIdx, setInputIdx] = useState(0);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(1);
  const [wrongPad, setWrongPad] = useState<number | null>(null);

  const timeoutsRef = useRef<number[]>([]);
  const phaseRef = useRef<Phase>('TITLE_MENU');
  const seqRef = useRef<number[]>([]);
  const inputIdxRef = useRef(0);
  const roundRef = useRef(0);
  const scoreRef = useRef(0);

  const clearScheduled = useCallback(() => {
    for (const id of timeoutsRef.current) window.clearTimeout(id);
    timeoutsRef.current = [];
  }, []);

  useEffect(() => () => clearScheduled(), [clearScheduled]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutsRef.current.push(id);
  }, []);

  const endGame = useCallback(() => {
    clearScheduled();
    phaseRef.current = 'GAME_OVER';
    setPhase('GAME_OVER');
    arcadeSfx.fail();
    const cleared = Math.max(0, roundRef.current - 1);
    if (cleared > scores.handsignBestRound) {
      onUpdateScores(saveMiniGameScores({ handsignBestRound: cleared }));
    }
  }, [clearScheduled, onUpdateScores, scores.handsignBestRound]);

  const playSequence = useCallback(
    (seq: number[], speedFast: boolean) => {
      clearScheduled();
      phaseRef.current = 'SHOWING';
      setPhase('SHOWING');
      setInputIdx(0);
      inputIdxRef.current = 0;
      setWrongPad(null);
      setTimeLeft(1);

      const stepMs = speedFast ? 380 : 560;
      const litMs = speedFast ? 240 : 370;

      seq.forEach((padId, idx) => {
        schedule(() => {
          setActivePad(padId);
          arcadeSfx.seal(SEALS[padId].pitch);
        }, 380 + idx * stepMs);

        schedule(() => {
          setActivePad(null);
        }, 380 + idx * stepMs + litMs);
      });

      schedule(() => {
        phaseRef.current = 'INPUT';
        setPhase('INPUT');
      }, 380 + seq.length * stepMs + 80);
    },
    [clearScheduled, schedule]
  );

  const startGame = useCallback(() => {
    clearScheduled();
    const first = Math.floor(Math.random() * 4);
    const seq = [first];
    seqRef.current = seq;
    setSequence(seq);
    roundRef.current = 1;
    setRound(1);
    scoreRef.current = 0;
    setScore(0);
    playSequence(seq, joninSpeed);
  }, [clearScheduled, joninSpeed, playSequence]);

  const handlePadInput = useCallback(
    (padId: number) => {
      if (phaseRef.current !== 'INPUT') return;
      const expected = seqRef.current[inputIdxRef.current];
      setActivePad(padId);
      schedule(() => setActivePad((prev) => (prev === padId ? null : prev)), 160);

      if (padId !== expected) {
        setWrongPad(padId);
        arcadeSfx.hit(true);
        schedule(() => endGame(), 320);
        return;
      }

      arcadeSfx.seal(SEALS[padId].pitch);
      const nextIdx = inputIdxRef.current + 1;
      inputIdxRef.current = nextIdx;
      setInputIdx(nextIdx);

      if (nextIdx >= seqRef.current.length) {
        const bonus = Math.round((joninSpeed ? 160 : 100) * roundRef.current);
        scoreRef.current += bonus;
        setScore(scoreRef.current);
        const cleared = roundRef.current;
        if (cleared > scores.handsignBestRound) {
          onUpdateScores(saveMiniGameScores({ handsignBestRound: cleared }));
        }
        phaseRef.current = 'ROUND_CLEAR';
        setPhase('ROUND_CLEAR');
        arcadeSfx.levelUp();

        const nextSeq = [...seqRef.current, Math.floor(Math.random() * 4)];
        seqRef.current = nextSeq;
        setSequence(nextSeq);
        roundRef.current = cleared + 1;

        schedule(() => {
          setRound(roundRef.current);
          playSequence(nextSeq, joninSpeed);
        }, 680);
      }
    },
    [endGame, joninSpeed, onUpdateScores, playSequence, schedule, scores.handsignBestRound]
  );

  // Round countdown bar while accepting input
  useEffect(() => {
    if (phase !== 'INPUT') return;
    const durationMs = (joninSpeed ? 2800 : 4000) + sequence.length * (joninSpeed ? 650 : 950);
    const start = performance.now();
    const id = window.setInterval(() => {
      const rem = Math.max(0, 1 - (performance.now() - start) / durationMs);
      setTimeLeft(rem);
      if (rem <= 0) {
        window.clearInterval(id);
        endGame();
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [endGame, joninSpeed, phase, sequence.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'INPUT') return;
      const k = e.key.toUpperCase();
      const pad = SEALS.find((s) => s.key === k);
      if (pad) {
        e.preventDefault();
        handlePadInput(pad.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handlePadInput]);

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
          <span className="text-slate-400">
            ROUND <strong className="ml-1 text-base text-white">{round}</strong>
          </span>
          <span className="text-slate-400">
            SCORE <strong className="ml-1 text-base text-emerald-400">{score}</strong>
          </span>
          <span className="text-slate-400">
            STEP <strong className="ml-1 text-amber-300">{phase === 'INPUT' ? `${inputIdx}/${sequence.length}` : `${sequence.length}`}</strong>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (phase === 'TITLE_MENU' || phase === 'GAME_OVER') setJoninSpeed((v) => !v);
            }}
            className={`rounded-lg border px-2.5 py-1 font-bold transition-colors cursor-pointer ${
              joninSpeed
                ? 'border-orange-400/70 bg-orange-500/20 text-orange-300'
                : 'border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            {joninSpeed ? 'Jonin Speed' : 'Normal Speed'}
          </button>
          <span className="font-mono-tabular text-slate-400">
            BEST <strong className="text-orange-300">R{scores.handsignBestRound}</strong>
          </span>
        </div>
      </div>

      <div className="relative flex flex-1 min-h-[420px] flex-col items-center justify-center gap-6 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-6">
        {phase !== 'TITLE_MENU' && (
          <div className="flex w-full max-w-md flex-col items-center gap-2">
            <div className="text-xs font-black tracking-widest uppercase text-slate-300">
              {phase === 'SHOWING'
                ? 'WATCH THE SEALS...'
                : phase === 'INPUT'
                ? 'REPEAT THE HAND SIGNS'
                : phase === 'ROUND_CLEAR'
                ? 'JUTSU SEALED!'
                : 'SEAL BROKEN'}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${phase === 'INPUT' ? Math.round(timeLeft * 100) : 100}%`,
                  backgroundColor:
                    phase === 'SHOWING'
                      ? '#f59e0b'
                      : phase === 'ROUND_CLEAR'
                      ? '#34d399'
                      : timeLeft < 0.3
                      ? '#ef4444'
                      : '#38bdf8',
                }}
              />
            </div>
          </div>
        )}

        <div className="grid w-full max-w-md grid-cols-2 gap-4">
          {SEALS.map((seal) => {
            const Icon = seal.icon;
            const isLit = activePad === seal.id;
            const isWrong = wrongPad === seal.id;
            return (
              <button
                key={seal.id}
                type="button"
                disabled={phase !== 'INPUT'}
                onPointerDown={() => handlePadInput(seal.id)}
                className={`flex h-36 sm:h-40 flex-col items-center justify-center gap-2 rounded-2xl border-2 transition-transform active:scale-95 select-none ${
                  phase === 'INPUT' ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
                }`}
                style={{
                  backgroundColor: isWrong
                    ? '#7f1d1d'
                    : isLit
                    ? seal.activeBg
                    : `${seal.color}18`,
                  borderColor: isWrong ? '#ef4444' : isLit ? '#ffffff' : `${seal.color}66`,
                  color: isLit ? '#090b10' : seal.color,
                  transform: isLit ? 'scale(1.04)' : 'scale(1)',
                  boxShadow: isLit ? `0 0 36px ${seal.color}88` : 'none',
                }}
              >
                <Icon className="h-10 w-10" />
                <span className="font-display text-lg font-black tracking-wide">{seal.label}</span>
                <span
                  className="rounded px-2 py-0.5 text-[11px] font-mono-tabular font-bold"
                  style={{
                    backgroundColor: isLit ? 'rgba(9,11,16,0.22)' : 'rgba(15,23,42,0.75)',
                    color: isLit ? '#090b10' : '#cbd5e1',
                  }}
                >
                  [{seal.key}]
                </span>
              </button>
            );
          })}
        </div>

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/82 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-500/20 text-orange-400">
              <Sparkles className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black tracking-tight text-white">HAND-SIGN MEMORY</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                Memorize the glowing elemental seal sequence, then repeat it with clicks or{' '}
                <strong className="text-white">Z / X / C / V</strong> before the chakra timer runs out.
              </p>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="rounded-xl bg-orange-500 px-7 py-3 text-sm font-black text-slate-950 shadow-lg hover:bg-orange-400 cursor-pointer"
            >
              Start Seal Recall
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-orange-400 uppercase">Wrong Seal</div>
            <div className="font-display text-4xl font-black text-white font-mono-tabular">
              {Math.max(0, round - 1)} ROUNDS
            </div>
            <div className="flex items-center gap-6 text-sm text-slate-300 font-mono-tabular">
              <span>Score: <strong className="text-emerald-400">{score}</strong></span>
              <span>Record: <strong className="text-orange-300">R{scores.handsignBestRound}</strong></span>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-orange-400 cursor-pointer"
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
