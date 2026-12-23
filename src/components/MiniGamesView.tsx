import { useState } from 'react';
import { ArrowLeft, Crosshair, Eye, Gamepad2, Sparkles, Swords, Zap } from 'lucide-react';
import { BlackFlashGame } from './minigames/BlackFlashGame';
import { CursedSlicerGame } from './minigames/CursedSlicerGame';
import { HandSignMemoryGame } from './minigames/HandSignMemoryGame';
import { KiTargetBlitzGame } from './minigames/KiTargetBlitzGame';
import { ReactionDuelGame } from './minigames/ReactionDuelGame';
import { MiniGameId, MiniGameScores, loadMiniGameScores } from './minigames/scores';

interface MiniGamesViewProps {
  initialGame?: MiniGameId | null;
  onExit: () => void;
}

export const MINI_GAMES_META: Array<{
  id: MiniGameId;
  title: string;
  tag: string;
  desc: string;
  controls: string;
  accent: string;
  icon: typeof Zap;
}> = [
  {
    id: 'blackflash',
    title: 'Black Flash Timing',
    tag: 'Rhythm · Precision',
    desc: 'Hit the contracting cursed-energy ring inside the sweet spot to chain Black Flashes.',
    controls: 'Space / Click',
    accent: '#ef4444',
    icon: Zap,
  },
  {
    id: 'slash',
    title: 'Cursed Slash Slicer',
    tag: 'Swipe · Arcade',
    desc: 'Bisect flying Cursed Spirits and slow-mo Sukuna Fingers while dodging spiked red bombs.',
    controls: 'Swipe / Click',
    accent: '#d946ef',
    icon: Swords,
  },
  {
    id: 'reaction',
    title: 'Domain Reaction Duel',
    tag: 'Reflex · 5 Rivals',
    desc: 'Beat Yuji, Toji, Gojo, Sukuna, and Saitama on the quick-draw without falling for feints.',
    controls: 'Space / Click',
    accent: '#38bdf8',
    icon: Eye,
  },
  {
    id: 'handsign',
    title: 'Hand-Sign Memory',
    tag: 'Sequence · Speed',
    desc: 'Memorize escalating Fire, Water, Thunder & Wind seal patterns before chakra drains.',
    controls: 'Z / X / C / V or Click',
    accent: '#f97316',
    icon: Sparkles,
  },
  {
    id: 'kiblitz',
    title: 'Ki Target Blitz',
    tag: '30s Aim Rush',
    desc: 'Blast gold, moving blue, and shrinking red ki cores for a 5x combo. Dodge Hakai decoys.',
    controls: 'Click / Tap',
    accent: '#facc15',
    icon: Crosshair,
  },
];

function getBestLabel(id: MiniGameId, scores: MiniGameScores): string {
  switch (id) {
    case 'blackflash':
      return scores.blackflashBestScore > 0
        ? `Best: ${scores.blackflashBestScore} · ${scores.blackflashBestStreak}x`
        : 'No record yet';
    case 'slash':
      return scores.slashBestScore > 0
        ? `Best: ${scores.slashBestScore} · ${scores.slashBestCombo}x`
        : 'No record yet';
    case 'reaction':
      return scores.reactionBestMs > 0
        ? `Best: ${scores.reactionBestMs}ms · ${scores.reactionBestRival}/5`
        : 'No record yet';
    case 'handsign':
      return scores.handsignBestRound > 0
        ? `Best: Round ${scores.handsignBestRound}`
        : 'No record yet';
    case 'kiblitz':
      return scores.kiblitzBestScore > 0
        ? `Best: ${scores.kiblitzBestScore} · ${scores.kiblitzBestAccuracy}%`
        : 'No record yet';
  }
}

export function MiniGamesView({ initialGame = null, onExit }: MiniGamesViewProps) {
  const [selected, setSelected] = useState<MiniGameId | null>(initialGame);
  const [scores, setScores] = useState<MiniGameScores>(() => loadMiniGameScores());

  return (
    <div className="min-h-screen w-full bg-[#090b10] text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-5 px-4 py-5 sm:px-8">
        {/* Top Arcade Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (selected ? setSelected(null) : onExit())}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-slate-500 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {selected ? 'All Mini-Games' : 'Back to Arena'}
            </button>
            <div className="flex items-center gap-2">
              <Gamepad2 className="h-5 w-5 text-emerald-400" />
              <h1 className="font-display text-xl sm:text-2xl font-black tracking-tight text-white">
                {selected
                  ? MINI_GAMES_META.find((m) => m.id === selected)?.title
                  : 'ARCADE MINI-GAMES'}
              </h1>
            </div>
          </div>

          {selected && (
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
            >
              Exit to Lobby
            </button>
          )}
        </header>

        {/* Quick Game Switcher Strip when playing */}
        {selected && (
          <div className="flex flex-wrap items-center gap-2">
            {MINI_GAMES_META.map((m) => {
              const Icon = m.icon;
              const active = m.id === selected;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelected(m.id)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-white/60 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" style={{ color: active ? m.accent : undefined }} />
                  <span>{m.title.split(' ')[0]} {m.title.split(' ')[1]}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Hub Grid */}
        {!selected && (
          <div className="flex flex-1 flex-col gap-5">
            <p className="max-w-2xl text-sm text-slate-400">
              Fast, replayable anime skill challenges between arena matches. Every personal best saves automatically in your browser.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {MINI_GAMES_META.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelected(m.id)}
                    className="group flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 text-left transition-all hover:border-slate-600 hover:bg-slate-900 cursor-pointer"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="flex h-11 w-11 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${m.accent}22`, color: m.accent }}
                        >
                          <Icon className="h-6 w-6" />
                        </div>
                        <span className="font-mono-tabular text-[11px] font-bold text-slate-400">
                          {getBestLabel(m.id, scores)}
                        </span>
                      </div>
                      <div>
                        <div className="text-base font-black text-white group-hover:text-sky-300 transition-colors">
                          {m.title}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-slate-400">
                          {m.tag} · {m.controls}
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">{m.desc}</p>
                    </div>
                    <div
                      className="inline-flex w-fit items-center rounded-lg px-3.5 py-1.5 text-xs font-black text-slate-950"
                      style={{ backgroundColor: m.accent }}
                    >
                      Play Now
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Mini-Game */}
        {selected === 'blackflash' && (
          <BlackFlashGame scores={scores} onUpdateScores={setScores} />
        )}
        {selected === 'slash' && (
          <CursedSlicerGame scores={scores} onUpdateScores={setScores} />
        )}
        {selected === 'reaction' && (
          <ReactionDuelGame scores={scores} onUpdateScores={setScores} />
        )}
        {selected === 'handsign' && (
          <HandSignMemoryGame scores={scores} onUpdateScores={setScores} />
        )}
        {selected === 'kiblitz' && (
          <KiTargetBlitzGame scores={scores} onUpdateScores={setScores} />
        )}
      </div>
    </div>
  );
}
