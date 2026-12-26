import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Coins,
  Crown,
  Lock,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { CHARACTERS } from '../game/characters';
import {
  STORY_ARCS,
  STORY_CHAPTERS,
  StoryArcId,
  StoryChapter,
  StoryChoice,
  StoryProgress,
} from '../game/storyData';
import { FighterPortrait } from './FighterPortrait';

interface StoryModeModalProps {
  progress: StoryProgress;
  initialChapterId?: string | null;
  isOwnerMode?: boolean;
  onChoiceBonusCoins: (chapterId: string, choiceId: string, coins: number) => void;
  onStartChapterFight: (chapter: StoryChapter) => void;
  onClose: () => void;
}

export function StoryModeModal({
  progress,
  initialChapterId = null,
  isOwnerMode = false,
  onChoiceBonusCoins,
  onStartChapterFight,
  onClose,
}: StoryModeModalProps) {
  const firstUncleared =
    STORY_CHAPTERS.find((c) => !progress.clearedIds.includes(c.id)) ?? STORY_CHAPTERS[0];
  const initialChapter =
    (initialChapterId ? STORY_CHAPTERS.find((c) => c.id === initialChapterId) : null) ??
    firstUncleared;

  const [arcFilter, setArcFilter] = useState<StoryArcId | 'all'>('all');
  const [selectedChapter, setSelectedChapter] = useState<StoryChapter | null>(
    initialChapterId ? initialChapter : null
  );
  const [lineIndex, setLineIndex] = useState(0);
  const [chosenChoice, setChosenChoice] = useState<StoryChoice | null>(null);

  const clearedSet = new Set(progress.clearedIds);
  const pct = Math.round((clearedSet.size / STORY_CHAPTERS.length) * 100);

  const isChapterUnlocked = (ch: StoryChapter) => {
    if (isOwnerMode || ch.number === 1) return true;
    const prev = STORY_CHAPTERS.find((p) => p.number === ch.number - 1);
    return prev ? clearedSet.has(prev.id) : true;
  };

  const openChapter = (ch: StoryChapter) => {
    if (!isChapterUnlocked(ch)) return;
    setSelectedChapter(ch);
    setLineIndex(0);
    const savedChoiceId = progress.choicesMade[ch.id];
    setChosenChoice(savedChoiceId ? ch.choices.find((c) => c.id === savedChoiceId) ?? null : null);
  };

  const handlePickChoice = (ch: StoryChapter, choice: StoryChoice) => {
    setChosenChoice(choice);
    if (!progress.choicesMade[ch.id]) {
      onChoiceBonusCoins(ch.id, choice.id, choice.bonusCoins);
    }
  };

  const visibleChapters =
    arcFilter === 'all' ? STORY_CHAPTERS : STORY_CHAPTERS.filter((c) => c.arcId === arcFilter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-rose-500/40 bg-[#090b12] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/95 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 to-amber-500 text-white">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-black leading-none text-white">
                {selectedChapter
                  ? `CHAPTER ${selectedChapter.number}: ${selectedChapter.title.toUpperCase()}`
                  : 'JUJUTSU KAISEN STORY MODE'}
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                {selectedChapter
                  ? `${selectedChapter.arcTitle} · ${selectedChapter.location}`
                  : `${clearedSet.size}/${STORY_CHAPTERS.length} Chapters Cleared (${pct}%) · Interactive Choices & Canon Boss Battles`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedChapter && (
              <button
                type="button"
                onClick={() => setSelectedChapter(null)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white cursor-pointer"
              >
                All Chapters
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Close Story Mode"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        {!selectedChapter && (
          <div className="border-b border-slate-800/80 bg-slate-950/70 px-5 py-2.5">
            <div className="flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-purple-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[11px] font-black text-amber-300">
                {pct}%
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setArcFilter('all')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                  arcFilter === 'all' ? 'bg-white text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                All Arcs ({STORY_CHAPTERS.length})
              </button>
              {STORY_ARCS.map((arc) => (
                <button
                  key={arc.id}
                  type="button"
                  onClick={() => setArcFilter(arc.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                    arcFilter === arc.id
                      ? 'text-slate-950 border-transparent'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                  }`}
                  style={arcFilter === arc.id ? { backgroundColor: arc.accent } : undefined}
                >
                  {arc.title}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Content */}
        {!selectedChapter ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleChapters.map((ch) => {
                const unlocked = isChapterUnlocked(ch);
                const cleared = clearedSet.has(ch.id);
                const hero = CHARACTERS[ch.playerChar];
                const foe = CHARACTERS[ch.opponentChar];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => openChapter(ch)}
                    className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                      !unlocked
                        ? 'border-slate-800/80 bg-slate-950/70 opacity-60 cursor-not-allowed'
                        : cleared
                        ? 'border-emerald-500/50 bg-slate-900/90 hover:border-emerald-400 cursor-pointer'
                        : 'border-slate-700 bg-slate-900/95 hover:-translate-y-0.5 hover:border-amber-400 cursor-pointer'
                    }`}
                  >
                    <div className="relative flex h-24 w-full overflow-hidden bg-slate-950">
                      <div className="w-1/2 overflow-hidden">
                        <FighterPortrait character={hero} className="h-full w-full" />
                      </div>
                      <div className="w-1/2 overflow-hidden">
                        <FighterPortrait character={foe} className="h-full w-full opacity-90" />
                      </div>
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-black/20 to-black/40" />
                      <div className="absolute left-2 top-2 rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950" style={{ backgroundColor: ch.accent }}>
                        CH {ch.number}
                      </div>
                      <div className="absolute right-2 top-2 flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                        {cleared ? (
                          <><Check className="h-3 w-3 text-emerald-400" /> Cleared</>
                        ) : unlocked ? (
                          ch.difficulty
                        ) : (
                          <><Lock className="h-3 w-3 text-slate-400" /> Locked</>
                        )}
                      </div>
                      <div className="absolute inset-x-0 bottom-1 text-center font-display text-xs font-black tracking-widest text-amber-300">
                        {hero.name.toUpperCase()} VS {foe.name.toUpperCase()}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {ch.arcTitle}
                        </div>
                        <div className="font-display text-lg font-black text-white leading-tight">
                          {ch.title}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-300 line-clamp-2">
                          {ch.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-1 text-[11px]">
                        <span className="flex items-center gap-1 font-mono-tabular font-black text-amber-300">
                          <Coins className="h-3.5 w-3.5" />+{ch.rewardCoins}c
                        </span>
                        {unlocked && (
                          <span className="flex items-center gap-0.5 font-black text-sky-300 group-hover:translate-x-0.5 transition-transform">
                            {cleared ? 'Replay' : 'Play'} <ChevronRight className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Interactive Visual-Novel Scene + Choice + Battle Launch */
          <div className="flex flex-1 flex-col overflow-y-auto p-4 sm:p-6">
            {(() => {
              const ch = selectedChapter;
              const hero = CHARACTERS[ch.playerChar];
              const foe = CHARACTERS[ch.opponentChar];
              const sceneDone = lineIndex >= ch.scenes.length;
              const curLine = !sceneDone ? ch.scenes[lineIndex] : null;
              const curChar = curLine?.charId ? CHARACTERS[curLine.charId] : null;
              const respChar = chosenChoice?.responseCharId ? CHARACTERS[chosenChoice.responseCharId] : null;

              return (
                <div className="flex flex-1 flex-col justify-between gap-4">
                  {/* Cinematic Split-Stage */}
                  <div
                    className="relative overflow-hidden rounded-2xl border p-4 sm:p-6 min-h-[250px] flex flex-col justify-between"
                    style={{
                      borderColor: `${ch.accent}66`,
                      background: `radial-gradient(circle at 20% 35%, ${hero.primaryColor}28, transparent 52%), radial-gradient(circle at 80% 35%, ${foe.primaryColor}28, transparent 52%), #07090f`,
                    }}
                  >
                    <div className="grid grid-cols-2 gap-4 items-end">
                      <div
                        className={`flex flex-col items-center transition-all duration-300 ${
                          curLine?.side === 'left' || (sceneDone && chosenChoice) ? 'scale-105 opacity-100' : 'opacity-55 scale-95'
                        }`}
                      >
                        <div className="h-28 w-28 sm:h-36 sm:w-36 overflow-hidden rounded-2xl border-2 shadow-2xl" style={{ borderColor: hero.primaryColor }}>
                          <FighterPortrait character={hero} className="h-full w-full" />
                        </div>
                        <span className="mt-1.5 font-display text-sm font-black text-white uppercase">
                          {hero.name}
                        </span>
                      </div>

                      <div
                        className={`flex flex-col items-center transition-all duration-300 ${
                          curLine?.side === 'right' ? 'scale-105 opacity-100' : 'opacity-55 scale-95'
                        }`}
                      >
                        <div className="h-28 w-28 sm:h-36 sm:w-36 overflow-hidden rounded-2xl border-2 shadow-2xl" style={{ borderColor: foe.primaryColor }}>
                          <FighterPortrait character={foe} className="h-full w-full" />
                        </div>
                        <span className="mt-1.5 font-display text-sm font-black text-white uppercase">
                          {foe.name}
                        </span>
                      </div>
                    </div>

                    {/* Dialogue / Choice Panel */}
                    <div className="mt-5 rounded-xl border border-slate-700/90 bg-slate-950/92 p-4 shadow-xl">
                      {curLine ? (
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xs font-black uppercase tracking-wider"
                              style={{ color: curLine.moodColor || curChar?.primaryColor || '#facc15' }}
                            >
                              {curLine.speaker}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500">
                              Scene {lineIndex + 1} / {ch.scenes.length}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm sm:text-base font-medium leading-relaxed text-slate-100">
                            &ldquo;{curLine.text}&rdquo;
                          </p>
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setLineIndex(ch.scenes.length)}
                              className="text-[11px] font-bold text-slate-400 hover:text-white cursor-pointer"
                            >
                              Skip to Choice
                            </button>
                            <button
                              type="button"
                              onClick={() => setLineIndex((i) => i + 1)}
                              className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                            >
                              Next <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : !chosenChoice ? (
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                            <Sparkles className="h-3.5 w-3.5" />
                            Interactive Choice
                          </div>
                          <p className="mt-1 text-sm font-bold text-white">{ch.choicePrompt}</p>
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {ch.choices.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => handlePickChoice(ch, c)}
                                className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-900 p-3 text-left transition-colors hover:border-amber-400 hover:bg-slate-800 cursor-pointer"
                              >
                                <span className="text-xs sm:text-sm font-extrabold text-white">
                                  {c.label}
                                </span>
                                <span className="mt-1 text-[10px] font-black text-amber-300">
                                  {c.buffLabel}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xs font-black uppercase tracking-wider"
                              style={{ color: respChar?.primaryColor || '#facc15' }}
                            >
                              {chosenChoice.responseSpeaker}
                            </span>
                            <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-300">
                              {chosenChoice.buffLabel}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm sm:text-base font-medium leading-relaxed text-slate-100">
                            &ldquo;{chosenChoice.responseLine}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Fight Launch Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/90 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="flex items-center gap-1 font-black text-white">
                        <Crown className="h-4 w-4 text-amber-400" />
                        Reward: <span className="text-amber-300">+{ch.rewardCoins} Coins</span>
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="uppercase font-bold text-slate-400">
                        Difficulty: <span className="text-rose-300">{ch.difficulty}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartChapterFight(ch)}
                      className="flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-black text-slate-950 shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
                      style={{ background: `linear-gradient(90deg, ${ch.accent}, #facc15)` }}
                    >
                      <Swords className="h-4 w-4" />
                      FIGHT {foe.name.toUpperCase()}!
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
