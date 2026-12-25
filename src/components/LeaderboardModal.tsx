import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Cloud, Crown, Flame, LogIn, LogOut, RefreshCw, Trophy, X, Zap } from 'lucide-react';
import { CHARACTERS } from '../game/characters';
import { fetchLeaderboard, LeaderboardRow } from '../game/cloudSync';
import { CharacterId } from '../game/types';

interface LeaderboardModalProps {
  user: User | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  authError?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onClose: () => void;
}

export function LeaderboardModal({
  user,
  syncStatus,
  authError,
  onSignIn,
  onSignOut,
  onSyncNow,
  onClose,
}: LeaderboardModalProps) {
  const [sortBy, setSortBy] = useState<'winsCount' | 'bestCombo' | 'bossRushClears'>('winsCount');
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRows = async (field: 'winsCount' | 'bestCombo' | 'bossRushClears') => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboard(field);
      setRows(data);
    } catch {
      setError('Could not load the shared leaderboard right now. Try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRows(sortBy);
  }, [sortBy]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white leading-none">
                GLOBAL LEADERBOARD & CLOUD SYNC
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                Keep your wins, combos, titles, and custom fighters synced across phone, iPad & PC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Account Sync Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-5 py-3">
          {user ? (
            <>
              <div className="flex items-center gap-2 text-xs">
                <Cloud className="h-4 w-4 text-emerald-400" />
                <span className="font-bold text-white">{user.displayName || 'Player'}</span>
                <span className="text-slate-400">
                  {syncStatus === 'syncing'
                    ? '· Syncing...'
                    : syncStatus === 'error'
                    ? '· Sync failed'
                    : '· Cloud synced'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSyncNow();
                    void loadRows(sortBy);
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-500/20 border border-sky-500/40 px-2.5 py-1 text-xs font-bold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  Sync & Refresh
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-slate-300">
                Sign in with Google to save your progress to the cloud & appear on the leaderboard.
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In with Google
              </button>
            </>
          )}
        </div>

        {authError && !user && (
          <div className="border-b border-rose-500/35 bg-rose-950/60 px-5 py-2.5 text-xs font-medium text-rose-200">
            {authError}
          </div>
        )}

        {/* Ranking Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-800 px-5 py-2.5 bg-slate-950/50">
          {([
            { id: 'winsCount', label: 'Most Wins', icon: Trophy },
            { id: 'bestCombo', label: 'Best Combo', icon: Zap },
            { id: 'bossRushClears', label: 'Boss Rush', icon: Crown },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSortBy(tab.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  sortBy === tab.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Rows */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-1.5">
          {loading && (
            <div className="py-10 text-center text-xs font-semibold text-slate-400">
              Loading rankings...
            </div>
          )}
          {!loading && error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}
          {!loading && !error && rows.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-400">
              No cloud rankings yet — sign in with Google and claim #1!
            </div>
          )}
          {!loading &&
            !error &&
            rows.map((row, idx) => {
              const isMe = user?.uid === row.id;
              const favChar = CHARACTERS[row.favoriteFighterId as CharacterId];
              const rankColor =
                idx === 0
                  ? '#facc15'
                  : idx === 1
                  ? '#e2e8f0'
                  : idx === 2
                  ? '#fb923c'
                  : '#64748b';
              return (
                <div
                  key={row.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                    isMe
                      ? 'border-sky-400/70 bg-sky-950/35'
                      : 'border-slate-800 bg-slate-950/75'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black text-slate-950"
                      style={{ backgroundColor: rankColor }}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-white">
                          {row.displayName}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950"
                          style={{ backgroundColor: row.activeTitleColor }}
                        >
                          {row.activeTitleLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400">
                        <span>Main: {favChar?.name ?? row.favoriteFighterId}</span>
                        {row.bestStreak >= 2 && (
                          <span className="inline-flex items-center gap-0.5 text-orange-300">
                            <Flame className="h-2.5 w-2.5" />
                            {row.bestStreak} best streak
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono-tabular">
                    <div className="text-base font-black text-amber-300">
                      {sortBy === 'winsCount'
                        ? `${row.winsCount} W`
                        : sortBy === 'bestCombo'
                        ? `${row.bestCombo} HIT`
                        : `${row.bossRushClears} CLR`}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      W{row.bossRushBestWave}/8 · {row.bestCombo} combo
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
