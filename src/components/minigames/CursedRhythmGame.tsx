import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Music, RotateCcw, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { HYPE_TRACKS, HypeTrackId, hypeMusic } from '../../game/hypeMusic';
import { arcadeSfx } from '../../game/synthSfx';
import { MiniGameScores, saveMiniGameScores } from './scores';

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type RhythmDiff = 'easy' | 'normal' | 'hard' | 'special';

const DIFF_META: Record<RhythmDiff, { label: string; color: string; speed: number; doubleChance: number; spawnRate: number }> = {
  easy: { label: 'Easy', color: '#22c55e', speed: 0.5, doubleChance: 0.05, spawnRate: 0.62 },
  normal: { label: 'Normal', color: '#38bdf8', speed: 0.64, doubleChance: 0.22, spawnRate: 0.48 },
  hard: { label: 'Hard', color: '#f97316', speed: 0.8, doubleChance: 0.38, spawnRate: 0.36 },
  special: { label: 'Special Grade', color: '#ef4444', speed: 0.96, doubleChance: 0.52, spawnRate: 0.28 },
};

const LANES = [
  { key: 'D', code: 'KeyD', color: '#38bdf8', pitch: 0 },
  { key: 'F', code: 'KeyF', color: '#a855f7', pitch: 2 },
  { key: 'J', code: 'KeyJ', color: '#facc15', pitch: 4 },
  { key: 'K', code: 'KeyK', color: '#ef4444', pitch: 6 },
];

interface Note {
  id: number;
  lane: number;
  y: number;
  hit: boolean;
}

interface HitSpark {
  id: number;
  lane: number;
  color: string;
  life: number;
}

interface Props {
  scores: MiniGameScores;
  onUpdateScores: (next: MiniGameScores) => void;
}

export function CursedRhythmGame({ scores, onUpdateScores }: Props) {
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [trackId, setTrackId] = useState<HypeTrackId>('shibuya');
  const [diff, setDiff] = useState<RhythmDiff>('normal');
  const [useCustom, setUseCustom] = useState(false);
  const [customLabel, setCustomLabel] = useState(() => hypeMusic.getCustomAudioName());
  const [muted, setMuted] = useState(() => hypeMusic.isMuted());
  const [beatPulse, setBeatPulse] = useState(0);
  const [liveBpm, setLiveBpm] = useState(138);
  const [eqBars, setEqBars] = useState<number[]>(() => Array(16).fill(0.2));
  const [hud, setHud] = useState({
    score: 0,
    combo: 0,
    bestCombo: 0,
    timeLeft: 45,
    call: '',
    callColor: '#38bdf8',
    hits: 0,
    totalNotes: 0,
    fever: false,
  });
  const [notes, setNotes] = useState<Note[]>([]);
  const [sparks, setSparks] = useState<HitSpark[]>([]);
  const [flashLane, setFlashLane] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stateRef = useRef({
    phase: 'TITLE_MENU' as Phase,
    notes: [] as Note[],
    sparks: [] as HitSpark[],
    nextId: 1,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    totalNotes: 0,
    timeLeft: 45,
    spawnTimer: 0.35,
    call: '',
    callColor: '#38bdf8',
    diff: 'normal' as RhythmDiff,
    useCustomActive: false,
    lastLane: 0,
    lastBeatSpawnAt: 0,
  });

  useEffect(() => {
    stateRef.current.diff = diff;
  }, [diff]);

  useEffect(() => {
    const unsub = hypeMusic.subscribeBeat((snap) => {
      if (snap.isPlaying) {
        setLiveBpm(snap.bpm);
        setEqBars(snap.bins.length === 16 ? snap.bins : Array(16).fill(snap.energy));
        if (snap.isKick) setBeatPulse(snap.isDrop ? 1.15 : 0.9);
      }
      const s = stateRef.current;
      // When a custom uploaded song is playing, spawn notes directly on the REAL detected beat/drop!
      if (s.phase === 'PLAYING' && s.useCustomActive && snap.isCustom && snap.isKick) {
        const now = performance.now();
        const cfg = DIFF_META[s.diff];
        const minGap = Math.max(220, cfg.spawnRate * 680);
        if (now - s.lastBeatSpawnAt >= minGap) {
          s.lastBeatSpawnAt = now;
          const nextLane = (s.lastLane + 1 + Math.floor(Math.random() * 3)) % 4;
          s.lastLane = nextLane;
          s.notes.push({ id: s.nextId++, lane: nextLane, y: 0, hit: false });
          s.totalNotes += 1;
          if (snap.isDrop || Math.random() < cfg.doubleChance * (0.65 + snap.bass * 0.6)) {
            const second = (nextLane + 2) % 4;
            s.notes.push({ id: s.nextId++, lane: second, y: 0, hit: false });
            s.totalNotes += 1;
          }
          // Reset fallback timer so notes stay strictly locked to the real song
          s.spawnTimer = 1.05;
        }
      }
    });
    return () => {
      unsub();
      hypeMusic.stop();
    };
  }, []);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      score: s.score,
      combo: s.combo,
      bestCombo: s.bestCombo,
      timeLeft: Math.ceil(s.timeLeft),
      call: s.call,
      callColor: s.callColor,
      hits: s.hits,
      totalNotes: s.totalNotes,
      fever: s.combo >= 12,
    });
  }, []);

  const handleUploadSong = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    hypeMusic.unlock();
    const name = hypeMusic.loadCustomFile(file);
    setCustomLabel(name);
    setUseCustom(true);
    e.target.value = '';
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    hypeMusic.setMuted(next);
    if (!next) hypeMusic.unlock();
  };

  const hitLane = useCallback(
    (laneIdx: number) => {
      const s = stateRef.current;
      if (s.phase !== 'PLAYING') return;
      setFlashLane(laneIdx);
      window.setTimeout(() => setFlashLane((p) => (p === laneIdx ? null : p)), 130);

      // Generous Magic Tiles style tap window: catches any tile near the bottom half
      let bestIdx = -1;
      let bestDist = 0.34;
      for (let i = 0; i < s.notes.length; i++) {
        const n = s.notes[i];
        if (!n.hit && n.lane === laneIdx) {
          const d = Math.abs(n.y - 0.84);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }

      if (bestIdx >= 0) {
        s.notes[bestIdx].hit = true;
        s.combo += 1;
        s.hits += 1;
        if (s.combo > s.bestCombo) s.bestCombo = s.combo;
        const perfect = bestDist < 0.08;
        const great = !perfect && bestDist < 0.16;
        const feverBonus = s.combo >= 12 ? 2 : 1;
        const mult = Math.min(4, 1 + Math.floor(s.combo / 8)) * feverBonus;
        const basePts = perfect ? 250 : great ? 150 : 90;
        s.score += basePts * mult;
        s.call = s.combo >= 12 && perfect ? 'BLACK FLASH!' : perfect ? 'PERFECT!' : great ? 'GREAT!' : 'GOOD';
        s.callColor = s.combo >= 12 && perfect ? '#facc15' : perfect ? '#34d399' : great ? '#38bdf8' : '#cbd5e1';
        s.sparks.push({ id: s.nextId++, lane: laneIdx, color: s.combo >= 12 ? '#facc15' : LANES[laneIdx].color, life: 0.28 });
        arcadeSfx.seal(LANES[laneIdx].pitch);
      } else {
        s.combo = 0;
        s.call = 'MISS';
        s.callColor = '#f43f5e';
        arcadeSfx.click();
      }
      syncHud();
    },
    [syncHud]
  );

  // Authentic Magic Tiles direct-tap: tapping straight on any falling tile pops it immediately!
  const hitTile = useCallback(
    (noteId: number, laneIdx: number) => {
      const s = stateRef.current;
      if (s.phase !== 'PLAYING') return;
      const idx = s.notes.findIndex((n) => n.id === noteId && !n.hit);
      if (idx < 0) {
        hitLane(laneIdx);
        return;
      }
      const n = s.notes[idx];
      setFlashLane(laneIdx);
      window.setTimeout(() => setFlashLane((p) => (p === laneIdx ? null : p)), 130);
      n.hit = true;
      s.combo += 1;
      s.hits += 1;
      if (s.combo > s.bestCombo) s.bestCombo = s.combo;
      const dist = Math.abs(n.y - 0.84);
      const perfect = dist < 0.14;
      const great = !perfect && dist < 0.28;
      const feverBonus = s.combo >= 12 ? 2 : 1;
      const mult = Math.min(4, 1 + Math.floor(s.combo / 8)) * feverBonus;
      const basePts = perfect ? 250 : great ? 150 : 110;
      s.score += basePts * mult;
      s.call = s.combo >= 12 && perfect ? 'BLACK FLASH!' : perfect ? 'PERFECT!' : great ? 'GREAT!' : 'TAP!';
      s.callColor = s.combo >= 12 && perfect ? '#facc15' : perfect ? '#34d399' : '#38bdf8';
      s.sparks.push({ id: s.nextId++, lane: laneIdx, color: s.combo >= 12 ? '#facc15' : LANES[laneIdx].color, life: 0.28 });
      arcadeSfx.seal(LANES[laneIdx].pitch);
      syncHud();
    },
    [hitLane, syncHud]
  );

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.notes = [];
    s.sparks = [];
    s.score = 0;
    s.combo = 0;
    s.bestCombo = 0;
    s.hits = 0;
    s.totalNotes = 0;
    s.timeLeft = 45;
    s.spawnTimer = 0.28;
    s.call = '';
    s.diff = diff;
    const isCustomMode = useCustom && hypeMusic.hasCustomAudio();
    s.useCustomActive = isCustomMode;
    s.lastBeatSpawnAt = 0;
    setNotes([]);
    setSparks([]);
    setPhase('PLAYING');

    if (isCustomMode) {
      hypeMusic.startCustom();
    } else {
      hypeMusic.startSynth(trackId);
    }
    syncHud();
  }, [diff, syncHud, trackId, useCustom]);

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

      setBeatPulse((p) => Math.max(0, p - dt * 5.2));

      if (s.phase === 'PLAYING') {
        s.timeLeft -= dt;
        if (s.timeLeft <= 0) {
          s.timeLeft = 0;
          s.phase = 'GAME_OVER';
          hypeMusic.stop();
          setPhase('GAME_OVER');
          arcadeSfx.levelUp();
          if (s.score > scores.rhythmBestScore) {
            onUpdateScores(saveMiniGameScores({ rhythmBestScore: s.score }));
          }
          syncHud();
        } else {
          const cfg = DIFF_META[s.diff];
          s.spawnTimer -= dt;
          const ramp = (45 - s.timeLeft) * 0.003;
          if (s.spawnTimer <= 0) {
            const lane = Math.floor(Math.random() * 4);
            s.notes.push({ id: s.nextId++, lane, y: 0, hit: false });
            s.totalNotes += 1;
            if (Math.random() < cfg.doubleChance) {
              const second = (lane + 1 + Math.floor(Math.random() * 2)) % 4;
              s.notes.push({ id: s.nextId++, lane: second, y: 0, hit: false });
              s.totalNotes += 1;
            }
            s.spawnTimer = Math.max(0.22, cfg.spawnRate - ramp);
          }

          const fallSpeed = cfg.speed + (45 - s.timeLeft) * 0.004;
          for (let i = s.notes.length - 1; i >= 0; i--) {
            const n = s.notes[i];
            n.y += fallSpeed * dt;
            if (n.hit || n.y > 1.04) {
              if (!n.hit && n.y > 1.04) {
                s.combo = 0;
                s.call = 'MISS';
                s.callColor = '#f43f5e';
              }
              s.notes.splice(i, 1);
            }
          }

          for (let i = s.sparks.length - 1; i >= 0; i--) {
            s.sparks[i].life -= dt;
            if (s.sparks[i].life <= 0) s.sparks.splice(i, 1);
          }

          setNotes([...s.notes]);
          setSparks([...s.sparks]);
          uiTick += dt;
          if (uiTick >= 0.12) {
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

  const activeTrack = HYPE_TRACKS.find((t) => t.id === trackId) ?? HYPE_TRACKS[0];
  const accuracy = hud.totalNotes > 0 ? Math.min(100, Math.round((hud.hits / hud.totalNotes) * 100)) : 100;
  const grade = accuracy >= 96 ? 'S+' : accuracy >= 90 ? 'S' : accuracy >= 80 ? 'A' : accuracy >= 68 ? 'B' : 'C';

  return (
    <div className="flex h-full min-h-[560px] flex-col gap-3">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
          <span className="text-slate-400">TIME <strong className="ml-1 text-base text-white">{hud.timeLeft}s</strong></span>
          <span className="text-slate-400">SCORE <strong className="ml-1 text-base text-cyan-300">{hud.score}</strong></span>
          <span className="text-slate-400">COMBO <strong className="ml-1 text-amber-300">{hud.combo}x</strong></span>
          <span className="rounded border border-sky-500/35 bg-sky-950/60 px-1.5 py-0.5 text-[10px] font-black text-sky-300">
            {useCustom && customLabel ? `BEAT SYNC · ${liveBpm} BPM` : `${liveBpm} BPM`}
          </span>
          {hud.fever && (
            <span className="flex items-center gap-1 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 animate-pulse">
              <Flame className="h-3 w-3" /> FEVER 2x
            </span>
          )}
          {hud.call && (
            <span className="font-black" style={{ color: hud.callColor }}>
              {hud.call}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 font-mono-tabular text-slate-400">
          <button
            type="button"
            onClick={toggleMute}
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
            {muted ? 'Muted' : 'Music On'}
          </button>
          <span>BEST <strong className="text-cyan-300">{scores.rhythmBestScore}</strong></span>
        </div>
      </div>

      {/* Main Magic Tiles Arena (Expanded Full-Width & Tall) */}
      <div
        className="relative flex flex-1 min-h-[600px] h-[75vh] max-h-[860px] flex-col items-center overflow-hidden rounded-2xl border-2 bg-slate-950 p-2 sm:p-3 transition-colors"
        style={{
          borderColor: hud.fever ? '#facc15' : activeTrack.color + '88',
          boxShadow: hud.fever
            ? 'inset 0 0 80px rgba(250,204,21,0.22)'
            : `inset 0 0 60px ${activeTrack.color}18`,
        }}
      >
        {/* Live Background EQ Bars */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-56 items-end justify-center gap-2 px-4 opacity-25">
          {eqBars.map((val, idx) => (
            <div
              key={idx}
              className="w-full max-w-[48px] rounded-t transition-all duration-100"
              style={{
                height: `${Math.max(10, val * 100)}%`,
                background: `linear-gradient(to top, ${hud.fever ? '#facc15' : activeTrack.color}, ${activeTrack.accent})`,
              }}
            />
          ))}
        </div>

        {/* Big 4-Lane Magic Tiles Highway */}
        <div
          className="relative z-10 grid h-full w-full max-w-5xl grid-cols-4 overflow-hidden rounded-2xl border-2 bg-[#050812]/92 shadow-2xl transition-transform duration-75"
          style={{
            borderColor: beatPulse > 0.45 ? '#ffffff' : activeTrack.color + 'aa',
            transform: `scale(${1 + beatPulse * 0.012})`,
          }}
        >
          {/* Glowing Beat-Reactive Strike Bar */}
          <div
            className="pointer-events-none absolute inset-x-0 top-[84%] h-4 -translate-y-1/2 transition-all duration-75"
            style={{
              backgroundColor: hud.fever ? '#facc1599' : activeTrack.color + '66',
              boxShadow: `0 0 ${20 + beatPulse * 30}px ${hud.fever ? '#facc15' : activeTrack.color}`,
            }}
          />

          {/* 4 Full-Height Tappable Piano Lanes */}
          {LANES.map((lane, idx) => (
            <button
              key={lane.key}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                hitLane(idx);
              }}
              className="relative h-full border-x border-slate-700/60 transition-colors cursor-pointer touch-none select-none active:bg-white/10"
              style={{
                background:
                  flashLane === idx
                    ? `linear-gradient(to top, ${lane.color}66, ${lane.color}22 65%, transparent)`
                    : idx % 2 === 0
                      ? 'rgba(15, 23, 42, 0.32)'
                      : 'rgba(2, 6, 23, 0.55)',
              }}
            >
              {/* Big Magic-Tiles Receptor Key Pad */}
              <div
                className="pointer-events-none absolute inset-x-2 top-[84%] h-16 sm:h-20 -translate-y-1/2 rounded-xl border-2 transition-all duration-75 flex items-center justify-center"
                style={{
                  borderColor: flashLane === idx ? '#ffffff' : `${lane.color}bb`,
                  backgroundColor: flashLane === idx ? `${lane.color}88` : 'rgba(15,23,42,0.75)',
                  boxShadow: flashLane === idx ? `0 0 28px ${lane.color}` : `inset 0 0 18px ${lane.color}22`,
                }}
              >
                <span
                  className="font-display text-2xl sm:text-3xl font-black tracking-wider"
                  style={{ color: flashLane === idx ? '#05070e' : lane.color }}
                >
                  {lane.key}
                </span>
              </div>
            </button>
          ))}

          {/* HUGE Glossy Magic-Tiles Falling Piano Blocks */}
          {notes.map((n) => {
            const lane = LANES[n.lane];
            const tileColor = hud.fever ? '#facc15' : lane.color;
            return (
              <div
                key={n.id}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  hitTile(n.id, n.lane);
                }}
                className="absolute h-[21%] min-h-[116px] max-h-[172px] cursor-pointer touch-none select-none rounded-2xl border-2 border-white/95 shadow-2xl overflow-hidden flex flex-col items-center justify-between py-3 active:scale-95 transition-transform"
                style={{
                  left: `calc(${n.lane * 25}% + 5px)`,
                  width: 'calc(25% - 10px)',
                  top: `${n.y * 100}%`,
                  transform: 'translateY(-50%)',
                  background: `linear-gradient(180deg, #0b1020 0%, ${tileColor}ee 22%, ${tileColor} 65%, #ffffff 100%)`,
                  boxShadow: `0 0 28px ${tileColor}cc, inset 0 6px 14px rgba(255,255,255,0.45)`,
                }}
              >
                <div className="h-1.5 w-12 rounded-full bg-white/85" />
                <span className="font-display text-2xl sm:text-3xl font-black text-slate-950 drop-shadow">
                  {lane.key}
                </span>
                <div className="h-2 w-3/4 rounded-full bg-slate-950/35" />
              </div>
            );
          })}

          {/* Big Hit Flash Ripple Bursts */}
          {sparks.map((sp) => (
            <div
              key={sp.id}
              className="pointer-events-none absolute top-[84%] h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 animate-ping"
              style={{
                left: `${sp.lane * 25 + 12.5}%`,
                borderColor: sp.color,
              }}
            />
          ))}
        </div>

        {/* TITLE MENU: Track Selector + Custom Song Upload + Difficulty */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 overflow-y-auto bg-slate-950/92 p-5 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-400">
              <Music className="h-7 w-7" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-black text-white">CURSED RHYTHM BEATS</h2>
              <p className="mt-1 max-w-md text-xs text-slate-300">
                Built-in hype anime battle tracks—or upload your own MP3/WAV! Hit beats with <strong className="text-white">D / F / J / K</strong> or tap the lanes.
              </p>
            </div>

            {/* 3 Built-In Hype Tracks */}
            <div className="grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-3">
              {HYPE_TRACKS.map((tr) => {
                const active = !useCustom && trackId === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => {
                      setTrackId(tr.id);
                      setUseCustom(false);
                    }}
                    className={`flex flex-col rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      active ? 'border-white bg-slate-800 ring-1 ring-white/60' : 'border-slate-800 bg-slate-900 hover:border-slate-600'
                    }`}
                  >
                    <span className="text-xs font-black" style={{ color: tr.color }}>
                      {tr.name}
                    </span>
                    <span className="mt-0.5 text-[10px] font-bold text-slate-400">
                      {tr.bpm} BPM · {tr.tag}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Upload Custom Song */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleUploadSong}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-black transition-all cursor-pointer ${
                  useCustom
                    ? 'border-emerald-300 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                {customLabel ? `Custom: ${customLabel}` : 'Upload Your Song (MP3/WAV)'}
              </button>
              {customLabel && (
                <button
                  type="button"
                  onClick={() => {
                    hypeMusic.clearCustomAudio();
                    setCustomLabel('');
                    setUseCustom(false);
                  }}
                  aria-label="Clear custom song"
                  className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Difficulty Picker */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {(Object.keys(DIFF_META) as RhythmDiff[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiff(d)}
                  className={`rounded-lg border px-3 py-1.5 text-[11px] font-black transition-all cursor-pointer ${
                    diff === d ? 'border-white text-slate-950' : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                  style={diff === d ? { backgroundColor: DIFF_META[d].color } : undefined}
                >
                  {DIFF_META[d].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={startGame}
              className="rounded-xl bg-cyan-400 px-8 py-3 text-sm font-black text-slate-950 shadow-lg hover:bg-cyan-300 cursor-pointer"
            >
              Start Track
            </button>
          </div>
        )}

        {/* GAME OVER */}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-6 text-center">
            <div className="text-xs font-black tracking-widest text-cyan-400 uppercase">Track Complete</div>
            <div className="font-display text-6xl font-black text-amber-300">{grade}</div>
            <div className="font-display text-3xl font-black text-white font-mono-tabular">{hud.score} PTS</div>
            <div className="text-xs text-slate-300 font-mono-tabular">
              Accuracy: <strong className="text-emerald-300">{accuracy}%</strong> · Max Combo: <strong className="text-amber-300">{hud.bestCombo}x</strong> · Best: <strong className="text-cyan-300">{Math.max(scores.rhythmBestScore, hud.score)}</strong>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <button type="button" onClick={startGame} className="flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-cyan-300 cursor-pointer">
                <RotateCcw className="h-4 w-4" /> Play Again
              </button>
              <button
                type="button"
                onClick={() => {
                  hypeMusic.stop();
                  stateRef.current.phase = 'TITLE_MENU';
                  setPhase('TITLE_MENU');
                }}
                className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-black text-white hover:bg-slate-700 cursor-pointer"
              >
                Change Song
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
