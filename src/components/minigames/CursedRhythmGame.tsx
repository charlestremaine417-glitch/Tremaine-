import { useCallback, useEffect, useRef, useState } from 'react';
import { Music, RotateCcw } from 'lucide-react';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

const LANES = [
  { key: 'D', code: 'KeyD', color: '#38bdf8', pitch: 0 },
  { key: 'F', code: 'KeyF', color: '#a855f7', pitch: 2 },
  { key: 'J', code: 'KeyJ', color: '#facc15', pitch: 4 },
  { key: 'K', code: 'KeyK', color: '#ef4444', pitch: 6 },
];

interface Note {
  id: number;
  lane: number;
  y: number; // 0..1 (hit bar at 0.86)
  hit: boolean;
}

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

export function CursedRhythmGame({ scores, onUpdateScores }: Props) {
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [hud, setHud] = useState({ score: 0, combo: 0, bestCombo: 0, timeLeft: 40, call: '' });
  const [notes, setNotes] = useState<Note[]>([]);
  const [flashLane, setFlashLane] = useState<number | null>(null);

  const stateRef = useRef({
    phase: 'TITLE_MENU' as Phase,
    notes: [] as Note[],
    nextId: 1,
    score: 0,
    combo: 0,
    bestCombo: 0,
    timeLeft: 40,
    spawnTimer: 0.4,
    call: '',
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      score: s.score,
      combo: s.combo,
      bestCombo: s.bestCombo,
      timeLeft: Math.ceil(s.timeLeft),
      call: s.call,
    });
  }, []);

  const hitLane = useCallback(
    (laneIdx: number) => {
      const s = stateRef.current;
      if (s.phase !== 'PLAYING') return;
      setFlashLane(laneIdx);
      window.setTimeout(() => setFlashLane((p) => (p === laneIdx ? null : p)), 110);

      let bestIdx = -1;
      let bestDist = 0.14;
      for (let i = 0; i < s.notes.length; i++) {
        const n = s.notes[i];
        if (!n.hit && n.lane === laneIdx) {
          const d = Math.abs(n.y - 0.86);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }

      if (bestIdx >= 0) {
        s.notes[bestIdx].hit = true;
        s.combo += 1;
        if (s.combo > s.bestCombo) s.bestCombo = s.combo;
        const perfect = bestDist < 0.06;
        const pts = (perfect ? 200 : 100) * Math.min(4, 1 + Math.floor(s.combo / 8));
        s.score += pts;
        s.call = perfect ? 'PERFECT!' : 'GOOD';
        arcadeSfx.seal(LANES[laneIdx].pitch);
      } else {
        s.combo = 0;
        s.call = 'MISS';
        arcadeSfx.click();
      }
      syncHud();
    },
    [syncHud]
  );

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.notes = [];
    s.score = 0;
    s.combo = 0;
    s.bestCombo = 0;
    s.timeLeft = 40;
    s.spawnTimer = 0.3;
    s.call = '';
    setNotes([]);
    setPhase('PLAYING');
    arcadeSfx.click();
    syncHud();
  }, [syncHud]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const idx = LANES.findIndex((l) => l.code === e.code);
      if (idx >= 0 && stateRef.current.phase === 'PLAYING') {
        e.preventDefault();
        hitLane(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hitLane]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let uiTick = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (s.phase === 'PLAYING') {
        s.timeLeft -= dt;
        if (s.timeLeft <= 0) {
          s.timeLeft = 0;
          s.phase = 'GAME_OVER';
          setPhase('GAME_OVER');
          arcadeSfx.levelUp();
          if (s.score > scores.rhythmBestScore) {
            onUpdateScores(saveMiniGameScores({ rhythmBestScore: s.score }));
          }
          syncHud();
        } else {
          s.spawnTimer -= dt;
          const interval = Math.max(0.28, 0.56 - (40 - s.timeLeft) * 0.006);
          if (s.spawnTimer <= 0) {
            const lane = Math.floor(Math.random() * 4);
            s.notes.push({ id: s.nextId++, lane, y: 0, hit: false });
            if (s.timeLeft < 20 && Math.random() < 0.25) {
              s.notes.push({ id: s.nextId++, lane: (lane + 2) % 4, y: 0, hit: false });
            }
            s.spawnTimer = interval;
          }

          const fallSpeed = 0.58 + (40 - s.timeLeft) * 0.006;
          for (let i = s.notes.length - 1; i >= 0; i--) {
            const n = s.notes[i];
            n.y += fallSpeed * dt;
            if (n.hit || n.y > 1.04) {
              if (!n.hit && n.y > 1.04) {
                s.combo = 0;
                s.call = 'MISS';
              }
              s.notes.splice(i, 1);
            }
          }

          setNotes([...s.notes]);
          uiTick += dt;
          if (uiTick >= 0.15) {
            uiTick = 0;
            syncHud();
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [onUpdateScores, scores.rhythmBestScore, syncHud]);

  return (
    <div className="flex h-full min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-4 font-mono-tabular">
          <span className="text-slate-400">TIME <strong className="ml-1 text-base text-white">{hud.timeLeft}s</strong></span>
          <span className="text-slate-400">SCORE <strong className="ml-1 text-base text-cyan-300">{hud.score}</strong></span>
          <span className="text-slate-400">COMBO <strong className="ml-1 text-amber-300">{hud.combo}x</strong></span>
          {hud.call && <span className="font-black text-emerald-300">{hud.call}</span>}
        </div>
        <div className="font-mono-tabular text-slate-400">
          BEST <strong className="text-cyan-300">{scores.rhythmBestScore}</strong>
        </div>
      </div>

      <div className="relative flex flex-1 min-h-[420px] flex-col items-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-4">
        <div className="relative grid h-full min-h-[380px] w-full max-w-md grid-cols-4 gap-2 overflow-hidden rounded-xl border border-slate-800 bg-[#060913] px-2">
          {/* Hit Bar */}
          <div className="pointer-events-none absolute inset-x-0 top-[86%] h-2 -translate-y-1/2 bg-white/30" />

          {LANES.map((lane, idx) => (
            <button
              key={lane.key}
              type="button"
              onPointerDown={() => hitLane(idx)}
              className="relative h-full border-x border-slate-800/70 transition-colors cursor-pointer"
              style={{ backgroundColor: flashLane === idx ? `${lane.color}28` : 'transparent' }}
            >
              <span
                className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-md border px-2.5 py-1 text-xs font-black"
                style={{
                  borderColor: lane.color,
                  color: flashLane === idx ? '#090b10' : lane.color,
                  backgroundColor: flashLane === idx ? lane.color : 'rgba(15,23,42,0.85)',
                }}
              >
                {lane.key}
              </span>
            </button>
          ))}

          {/* Falling Notes */}
          {notes.map((n) => {
            const lane = LANES[n.lane];
            return (
              <div
                key={n.id}
                className="pointer-events-none absolute h-5 rounded-lg border-2 border-white shadow-lg"
                style={{
                  left: `calc(${n.lane * 25}% + 8px)`,
                  width: 'calc(25% - 16px)',
                  top: `${n.y * 100}%`,
                  transform: 'translateY(-50%)',
                  backgroundColor: lane.color,
                  boxShadow: `0 0 16px ${lane.color}`,
                }}
              />
            );
          })}
        </div>

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-400">
              <Music className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black text-white">CURSED RHYTHM BEATS</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-300">
                Hit falling energy beats with <strong className="text-white">D / F / J / K</strong> (or tap the lanes) when they cross the strike bar!
              </p>
            </div>
            <button type="button" onClick={startGame} className="rounded-xl bg-cyan-400 px-7 py-3 text-sm font-black text-slate-950 hover:bg-cyan-300 cursor-pointer">
              Start Track
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/85 p-6 text-center">
            <div className="text-xs font-bold tracking-widest text-cyan-400 uppercase">Track Complete</div>
            <div className="font-display text-4xl font-black text-white font-mono-tabular">{hud.score} PTS</div>
            <div className="text-sm text-slate-300 font-mono-tabular">
              Max Combo: <strong className="text-amber-300">{hud.bestCombo}x</strong> · Best: <strong className="text-cyan-300">{Math.max(scores.rhythmBestScore, hud.score)}</strong>
            </div>
            <button type="button" onClick={startGame} className="flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-cyan-300 cursor-pointer">
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
