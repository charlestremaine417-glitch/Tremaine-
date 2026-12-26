import { useState } from 'react';
import {
  ArrowLeft,
  Box,
  Crosshair,
  Disc3,
  Eye,
  Flame,
  Gamepad2,
  Music,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react';
import { BeyReyvlesGame } from './minigames/BeyReyvlesGame';
import { BlackFlashGame } from './minigames/BlackFlashGame';
import { BlueLockGame } from './minigames/BlueLockGame';
import { CursedRhythmGame } from './minigames/CursedRhythmGame';
import { CursedSlicerGame } from './minigames/CursedSlicerGame';
import { DomainClashGame } from './minigames/DomainClashGame';
import { DomainClash3DGame } from './minigames/DomainClash3DGame';
import { HandSignMemoryGame } from './minigames/HandSignMemoryGame';
import { HollowPurpleDodgeGame } from './minigames/HollowPurpleDodgeGame';
import { KiTargetBlitzGame } from './minigames/KiTargetBlitzGame';
import { ReactionDuelGame } from './minigames/ReactionDuelGame';
import { ShibuyaFlightGame } from './minigames/ShibuyaFlightGame';
import { ShubuaShootingGame } from './minigames/ShubuaShootingGame';
import { MiniGameId, MiniGameScores, loadMiniGameScores } from './minigames/scores';

interface MiniGamesViewProps {
  initialGame?: MiniGameId | null;
  initialRoomCode?: string | null;
  playerName?: string;
  onExit: () => void;
}

export const MINI_GAMES_META: Array<{
  id: MiniGameId;
  title: string;
  tag: string;
  desc: string;
  controls: string;
  accent: string;
  featured?: boolean;
  icon: typeof Zap;
}> = [
  {
    id: 'shubua_shooting',
    title: 'Shubua Shooting 3D',
    tag: 'Top 3D · Basketball Zero',
    desc: 'Full rework! Roll 16 sorcerer styles, break smart AI ankles, nail strict green-only 3s (over-green bricks!), dunk, and invite friends!',
    controls: 'WASD / Stick · Q Cross · Hold Space · E Power',
    accent: '#facc15',
    featured: true,
    icon: Trophy,
  },
  {
    id: 'bey_reyvles',
    title: 'Bey Reyvles 3D',
    tag: 'Top 3D · Drop Attack Stadium',
    desc: '3… 2… 1… Let it rip! Roll 16 Beys with style abilities, launch off the black Y-spring ramp for DROP ATTACKS, and invite friends!',
    controls: 'WASD / Stick · Shift Dash · Q Style · Space Special',
    accent: '#a3e635',
    featured: true,
    icon: Disc3,
  },
  {
    id: 'blue_lock',
    title: 'Blue Lock',
    tag: 'Top 3D · Egoist Soccer',
    desc: 'Break ankles with Metavision feints, roll 14 Egoist styles, curve shots inside the green zone, awaken Flow, and invite friends!',
    controls: 'WASD / Stick · Hold Space Shoot · Q Feint · E Weapon',
    accent: '#22d3ee',
    featured: true,
    icon: Flame,
  },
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
  {
    id: 'dodge',
    title: 'Hollow Purple Dodge',
    tag: 'Survival · Bullet-Hell',
    desc: 'Dodge Blue, Red, Hollow Purple orbs & Shrine slashes with timed Blink-Dash invulnerability.',
    controls: 'WASD / Drag · Space Dash',
    accent: '#a855f7',
    icon: ShieldAlert,
  },
  {
    id: 'flight',
    title: 'Shibuya Ki Flight',
    tag: 'Endless · Reflex',
    desc: 'Soar through shrinking cursed-energy gates and thread golden Ki rings at rising speed.',
    controls: 'Space / Click',
    accent: '#22d3ee',
    icon: Wind,
  },
  {
    id: 'clash',
    title: 'Domain Clash 2D',
    tag: '25 Fighters · 4 Modes',
    desc: 'Press [R] to spawn your domain, then mash Space/Tap against 25 rivals across Easy to Special Grade.',
    controls: 'R Spawn · Space / Tap · E Burst',
    accent: '#fb7185',
    icon: Flame,
  },
  {
    id: 'clash3d',
    title: 'Domain Clash 3D',
    tag: '3D Arena · 25 Fighters',
    desc: 'Real 3D colliding domains with ground cracks, shockwaves, camera drag turn, and 4 difficulty modes!',
    controls: 'R Spawn · Space / Tap · Drag Turn',
    accent: '#38bdf8',
    icon: Box,
  },
  {
    id: 'rhythm',
    title: 'Cursed Rhythm Beats',
    tag: '4-Lane Rhythm',
    desc: 'Strike falling energy beats on the bar to chain massive combos and hit high track scores.',
    controls: 'D / F / J / K or Tap',
    accent: '#06b6d4',
    icon: Music,
  },
];

function getBestLabel(id: MiniGameId, scores: MiniGameScores): string {
  switch (id) {
    case 'shubua_shooting':
      return scores.shubuaBestPoints > 0
        ? `Best: ${scores.shubuaBestPoints} pts · ${scores.shubuaBestAnkles} ankles`
        : 'No record yet';
    case 'bey_reyvles':
      return scores.beyBestWins > 0 || scores.beyBestClashes > 0
        ? `${scores.beyBestWins} Wins · ${scores.beyBestClashes} clashes`
        : 'No record yet';
    case 'blue_lock':
      return scores.blueLockBestGoals > 0 || scores.blueLockBestWins > 0
        ? `${scores.blueLockBestWins} Wins · ${scores.blueLockBestGoals} goals`
        : 'No record yet';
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
    case 'dodge':
      return scores.dodgeBestSec > 0 ? `Best: ${scores.dodgeBestSec}s` : 'No record yet';
    case 'flight':
      return scores.flightBestScore > 0 ? `Best: ${scores.flightBestScore} gates` : 'No record yet';
    case 'clash':
      return scores.clashBestRival > 0 ? `Best: ${scores.clashBestRival}/25 rivals` : 'No record yet';
    case 'clash3d':
      return scores.clash3dBestRival > 0 ? `Best: ${scores.clash3dBestRival}/25 rivals` : 'No record yet';
    case 'rhythm':
      return scores.rhythmBestScore > 0 ? `Best: ${scores.rhythmBestScore}` : 'No record yet';
  }
}

export function MiniGamesView({
  initialGame = null,
  initialRoomCode = null,
  playerName = 'Player',
  onExit,
}: MiniGamesViewProps) {
  const [selected, setSelected] = useState<MiniGameId | null>(initialGame);
  const [scores, setScores] = useState<MiniGameScores>(() => loadMiniGameScores());

  return (
    <div className="min-h-screen w-full bg-[#090b10] text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-5 px-4 py-5 sm:px-8">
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
                  : `ARCADE MINI-GAMES (${MINI_GAMES_META.length})`}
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
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-white/60 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" style={{ color: active ? m.accent : undefined }} />
                  <span>{m.title.split(' ').slice(0, 2).join(' ')}</span>
                </button>
              );
            })}
          </div>
        )}

        {!selected && (
          <div className="flex flex-1 flex-col gap-6">
            <p className="max-w-2xl text-sm text-slate-400">
              {MINI_GAMES_META.length} anime arcade games. Start with our three flagship 3D experiences at the top — roll styles with coins, invite anyone to live matches, and play smooth on mobile or PC!
            </p>

            {/* Top Flagship 3D Row */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {MINI_GAMES_META.filter((m) => m.featured).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelected(m.id)}
                    className="group flex flex-col justify-between gap-4 rounded-2xl border-2 bg-slate-900 p-6 text-left transition-colors hover:bg-slate-800/95 cursor-pointer"
                    style={{ borderColor: `${m.accent}aa` }}
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-12 w-12 items-center justify-center rounded-xl"
                            style={{ backgroundColor: `${m.accent}24`, color: m.accent }}
                          >
                            <Icon className="h-7 w-7" />
                          </div>
                          <div>
                            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: m.accent }}>
                              {m.tag}
                            </div>
                            <div className="text-xl font-black text-white">{m.title}</div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] font-bold text-slate-300">
                          {getBestLabel(m.id, scores)}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed text-slate-200">{m.desc}</p>
                      <div className="text-[11px] font-semibold text-slate-400">{m.controls}</div>
                    </div>
                    <div
                      className="inline-flex w-fit items-center rounded-xl px-5 py-2 text-xs font-black text-slate-950"
                      style={{ backgroundColor: m.accent }}
                    >
                      Play 3D Flagship
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Other Mini-Games */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {MINI_GAMES_META.filter((m) => !m.featured).map((m) => {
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

        {selected === 'shubua_shooting' && (
          <ShubuaShootingGame
            scores={scores}
            onUpdateScores={setScores}
            initialRoomCode={initialGame === 'shubua_shooting' ? initialRoomCode : null}
            playerName={playerName}
          />
        )}
        {selected === 'bey_reyvles' && (
          <BeyReyvlesGame
            scores={scores}
            onUpdateScores={setScores}
            initialRoomCode={initialGame === 'bey_reyvles' ? initialRoomCode : null}
            playerName={playerName}
          />
        )}
        {selected === 'blue_lock' && (
          <BlueLockGame
            scores={scores}
            onUpdateScores={setScores}
            initialRoomCode={initialGame === 'blue_lock' ? initialRoomCode : null}
            playerName={playerName}
          />
        )}
        {selected === 'blackflash' && <BlackFlashGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'slash' && <CursedSlicerGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'reaction' && <ReactionDuelGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'handsign' && <HandSignMemoryGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'kiblitz' && <KiTargetBlitzGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'dodge' && <HollowPurpleDodgeGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'flight' && <ShibuyaFlightGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'clash' && <DomainClashGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'clash3d' && <DomainClash3DGame scores={scores} onUpdateScores={setScores} />}
        {selected === 'rhythm' && <CursedRhythmGame scores={scores} onUpdateScores={setScores} />}
      </div>
    </div>
  );
}
