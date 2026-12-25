import { Box, Coins, Crown, Sparkles, Swords, Trophy, Wrench, X } from 'lucide-react';
import {
  EconomyState,
  RANKED_BOT_LEADERBOARD,
  TOP_RANK_ELO,
  getNextRankTier,
  getRankTier,
} from '../game/economy';

interface RankedModalProps {
  economy: EconomyState;
  playerName: string;
  onPlayRanked2D: () => void;
  onPlayRanked3D: () => void;
  onClaimCustomVoucher: () => void;
  onOwnerSignIn?: () => void;
  authError?: string | null;
  onClose: () => void;
}

export function RankedModal({
  economy,
  playerName,
  onPlayRanked2D,
  onPlayRanked3D,
  onClaimCustomVoucher,
  onOwnerSignIn,
  authError,
  onClose,
}: RankedModalProps) {
  const tier2d = getRankTier(economy.rankedElo2d);
  const next2d = getNextRankTier(economy.rankedElo2d);
  const tier3d = getRankTier(economy.rankedElo3d);
  const next3d = getNextRankTier(economy.rankedElo3d);
  const bestElo = Math.max(economy.rankedElo2d, economy.rankedElo3d);

  const ladderRows = [
    ...RANKED_BOT_LEADERBOARD,
    ...(economy.ownerUnlocked
      ? []
      : [
          {
            name: 'Game Owner · ADMIN',
            elo: 9999,
            fighter: 'admin',
            title: 'GAME OWNER',
            isYou: false,
          },
        ]),
    {
      name: economy.ownerUnlocked ? `${playerName || 'Owner'} (OWNER · YOU)` : `${playerName || 'You'} (YOU)`,
      elo: bestElo,
      fighter: economy.ownerUnlocked ? 'admin' : economy.rankedChampionClaimed ? 'heian_sukuna' : 'gojo',
      title: economy.ownerUnlocked ? 'GAME OWNER · ADMIN' : getRankTier(bestElo).label,
      isYou: true,
    },
  ].sort((a, b) => b.elo - a.elo);

  const pct2d = next2d
    ? Math.min(100, ((economy.rankedElo2d - tier2d.minElo) / Math.max(1, next2d.minElo - tier2d.minElo)) * 100)
    : 100;
  const pct3d = next3d
    ? Math.min(100, ((economy.rankedElo3d - tier3d.minElo) / Math.max(1, next3d.minElo - tier3d.minElo)) * 100)
    : 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-rose-500/40 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-black leading-none text-white">
                RANKED PVP · 2D & 3D LADDER
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                Climb to <strong className="text-rose-300">{TOP_RANK_ELO} ELO (#1 King of Curses)</strong> to unlock Heian Era Sukuna + all Champion prizes!
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!economy.ownerUnlocked && onOwnerSignIn && (
              <button
                type="button"
                onClick={onOwnerSignIn}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-2 text-xs font-black text-amber-300 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap"
              >
                <Crown className="h-3.5 w-3.5" />
                Owner Sign In
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {authError && !economy.ownerUnlocked && (
          <div className="border-b border-rose-500/35 bg-rose-950/60 px-5 py-2.5 text-xs font-medium text-rose-200">
            {authError}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 2D & 3D Rank Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* 2D Ranked */}
            <div className="flex flex-col gap-3 rounded-xl border border-slate-700/80 bg-slate-950/85 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-sky-300">2D Shibuya Ranked</span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-black text-slate-950"
                  style={{ backgroundColor: tier2d.color }}
                >
                  {tier2d.short}
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-black text-white">{tier2d.label}</div>
                <div className="font-mono-tabular text-xs text-slate-300">
                  {economy.rankedElo2d} ELO · {economy.rankedWins2d}W - {economy.rankedLosses2d}L
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="h-full transition-all" style={{ width: `${pct2d}%`, backgroundColor: tier2d.color }} />
              </div>
              <div className="text-[10px] text-slate-400">
                {next2d ? `${next2d.minElo - economy.rankedElo2d} ELO to ${next2d.label}` : 'MAX RANK REACHED!'}
              </div>
              <button
                type="button"
                onClick={onPlayRanked2D}
                className="flex items-center justify-center gap-2 rounded-xl bg-rose-500 py-2.5 text-sm font-black text-white hover:bg-rose-400 cursor-pointer"
              >
                <Swords className="h-4 w-4" /> Queue Ranked 2D
              </button>
            </div>

            {/* 3D Ranked */}
            <div className="flex flex-col gap-3 rounded-xl border border-slate-700/80 bg-slate-950/85 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-purple-300">3D Shibuya Ranked</span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-black text-slate-950"
                  style={{ backgroundColor: tier3d.color }}
                >
                  {tier3d.short}
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-black text-white">{tier3d.label}</div>
                <div className="font-mono-tabular text-xs text-slate-300">
                  {economy.rankedElo3d} ELO · {economy.rankedWins3d}W - {economy.rankedLosses3d}L
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="h-full transition-all" style={{ width: `${pct3d}%`, backgroundColor: tier3d.color }} />
              </div>
              <div className="text-[10px] text-slate-400">
                {next3d ? `${next3d.minElo - economy.rankedElo3d} ELO to ${next3d.label}` : 'MAX RANK REACHED!'}
              </div>
              <button
                type="button"
                onClick={onPlayRanked3D}
                className="flex items-center justify-center gap-2 rounded-xl bg-purple-500 py-2.5 text-sm font-black text-white hover:bg-purple-400 cursor-pointer"
              >
                <Box className="h-4 w-4" /> Queue Ranked 3D
              </button>
            </div>
          </div>

          {/* #1 Top-Rank Rewards Showcase */}
          <div className="rounded-xl border border-amber-400/50 bg-gradient-to-r from-rose-950/70 via-purple-950/70 to-amber-950/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-amber-300" />
                <span className="font-display text-xl font-black text-white">
                  #1 TOP RANK REWARDS ({economy.rankedChampionClaimed ? 'UNLOCKED!' : `Reach ${TOP_RANK_ELO} ELO`})
                </span>
              </div>
              {economy.customVouchers > 0 && (
                <button
                  type="button"
                  onClick={onClaimCustomVoucher}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  <Wrench className="h-3.5 w-3.5" /> Build Free Custom Fighter ({economy.customVouchers})
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-amber-400/60 bg-slate-950 shadow-lg shadow-rose-950/60">
                <img
                  src="/src/assets/images/char_heian_sukuna_1798239026887.jpg"
                  alt="Heian Era Sukuna"
                  className="h-full w-full object-cover object-[50%_18%]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                <div className="absolute bottom-1 left-1.5 right-1.5 truncate text-[10px] font-black uppercase tracking-wider text-amber-300">
                  Heian Sukuna
                </div>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-black/50 px-2.5 py-2 font-black text-amber-200">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  Heian Era Sukuna
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-black/45 px-2.5 py-2 font-bold text-purple-200">
                  <Sparkles className="h-3.5 w-3.5 text-purple-400 shrink-0" />
                  Meguna Unlocked
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-black/45 px-2.5 py-2 font-bold text-rose-200">
                  <Crown className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                  #1 King Title
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-black/45 px-2.5 py-2 font-bold text-sky-200">
                  <Wrench className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  Custom Character
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-black/45 px-2.5 py-2 font-bold text-amber-200 col-span-2 sm:col-span-2">
                  <Coins className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  +2,500 Spin Coins
                </div>
              </div>
            </div>
          </div>

          {/* Ladder Table */}
          <div>
            <div className="mb-2 text-xs font-black uppercase tracking-wider text-slate-400">
              Top Contenders Ladder
            </div>
            <div className="space-y-1.5">
              {ladderRows.map((row, idx) => {
                const isYou = 'isYou' in row && row.isYou;
                return (
                  <div
                    key={`${row.name}-${idx}`}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                      isYou
                        ? 'border-amber-400/70 bg-amber-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/70 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tabular w-6 font-black text-amber-300">#{idx + 1}</span>
                      <span className="font-bold">{row.name}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {row.title}
                      </span>
                    </div>
                    <span className="font-mono-tabular font-black text-sky-300">{row.elo} ELO</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
