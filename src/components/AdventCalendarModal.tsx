import { useState } from 'react';
import { Check, Coins, Crown, Gift, Lock, Snowflake, Sparkles, X } from 'lucide-react';
import { EconomyState } from '../game/economy';
import {
  ADVENT_DAYS,
  AdventDayReward,
  getChristmasCountdownLabel,
  isAdventDayUnlocked,
  isChristmasWeekActive,
} from '../game/seasonalTheme';
import { CharacterId } from '../game/types';

interface AdventCalendarModalProps {
  economy: EconomyState;
  claimedDays: number[];
  onClaimDay: (reward: AdventDayReward, nextEconomy: EconomyState, summary: string) => void;
  onClose: () => void;
}

export function AdventCalendarModal({
  economy,
  claimedDays,
  onClaimDay,
  onClose,
}: AdventCalendarModalProps) {
  const [recentNotice, setRecentNotice] = useState<{ title: string; detail: string; accent: string } | null>(null);
  const claimedSet = new Set(claimedDays);
  const now = new Date();
  const eventActive = isChristmasWeekActive(now);
  const openedCount = claimedDays.filter((d) => d >= 1 && d <= ADVENT_DAYS.length).length;

  if (!eventActive) return null;

  const handleOpen = (reward: AdventDayReward) => {
    if (!isChristmasWeekActive(new Date())) {
      onClose();
      return;
    }
    if (claimedSet.has(reward.day)) return;
    const unlockedByDate = isAdventDayUnlocked(reward, now);
    if (!unlockedByDate && !economy.ownerUnlocked) return;

    let bonusCoins = reward.coins;
    const nextFighters = new Set<CharacterId>(economy.unlockedFighters);
    const nextCosmetics = new Set<string>(economy.unlockedCosmetics);
    const parts: string[] = [];

    if (reward.fighterId) {
      const fId = reward.fighterId as CharacterId;
      if (nextFighters.has(fId)) {
        const dup = reward.duplicateFighterCoins ?? 300;
        bonusCoins += dup;
        parts.push(`${reward.fighterName} already owned (+${dup} bonus Coins)`);
      } else {
        nextFighters.add(fId);
        parts.push(`${reward.fighterName} unlocked`);
      }
    }

    if (reward.cosmeticId) {
      if (nextCosmetics.has(reward.cosmeticId)) {
        bonusCoins += 100;
        parts.push(`${reward.cosmeticName} already owned (+100 bonus Coins)`);
      } else {
        nextCosmetics.add(reward.cosmeticId);
        parts.push(`${reward.cosmeticName} added to Locker`);
      }
    }

    if (reward.customVouchers) {
      parts.push(`+${reward.customVouchers} Free Custom Fighter Voucher`);
    }

    parts.unshift(`+${bonusCoins.toLocaleString()} Coins`);

    const nextEconomy: EconomyState = {
      ...economy,
      coins: economy.coins + bonusCoins,
      unlockedFighters: Array.from(nextFighters),
      unlockedCosmetics: Array.from(nextCosmetics),
      customVouchers: economy.customVouchers + (reward.customVouchers ?? 0),
    };

    const detail = parts.join(' · ');
    setRecentNotice({ title: `Day ${reward.day} Opened: ${reward.title}`, detail, accent: reward.accent });
    onClaimDay(reward, nextEconomy, detail);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-emerald-500/35 bg-[#081512] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-emerald-800/60 bg-[#06100e] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-amber-500 text-white">
              <Gift className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-extrabold leading-none text-white truncate">
                7-Day Holiday Advent Calendar
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-300">
                <span>Dec 25 – Dec 31</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="tabular-nums text-emerald-300 font-semibold">{openedCount} / {ADVENT_DAYS.length} opened</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="tabular-nums">{getChristmasCountdownLabel(now)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Advent Calendar"
            className="rounded-lg border border-slate-700/80 p-2 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Track */}
        <div className="px-5 pt-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.min(100, (openedCount / ADVENT_DAYS.length) * 100)}%` }}
            />
          </div>
        </div>

        {/* Recent Claim Feedback */}
        {recentNotice && (
          <div
            className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs"
            style={{
              borderColor: `${recentNotice.accent}66`,
              backgroundColor: `${recentNotice.accent}18`,
            }}
          >
            <div className="min-w-0">
              <div className="font-bold text-white">{recentNotice.title}</div>
              <div className="text-slate-200">{recentNotice.detail}</div>
            </div>
            <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
          </div>
        )}

        {/* 8-Day Door Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ADVENT_DAYS.map((reward) => {
              const claimed = claimedSet.has(reward.day);
              const dateUnlocked = isAdventDayUnlocked(reward, now);
              const canOpen = !claimed && (dateUnlocked || Boolean(economy.ownerUnlocked));

              return (
                <div
                  key={reward.day}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-all ${
                    claimed
                      ? 'border-emerald-700/45 bg-emerald-950/35'
                      : canOpen
                      ? reward.isGrandFinale
                        ? 'border-amber-400/70 bg-gradient-to-b from-red-950/50 to-amber-950/35 shadow-[0_8px_24px_-12px_rgba(250,204,21,0.55)]'
                        : 'border-red-500/55 bg-gradient-to-b from-[#231015] to-[#0f1f1b]'
                      : 'border-slate-800 bg-slate-950/75 opacity-80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300 tabular-nums">
                        Day {reward.day} · {reward.dateLabel}
                      </span>
                      {claimed ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : canOpen ? (
                        reward.isGrandFinale ? (
                          <Crown className="h-4 w-4 text-amber-300" />
                        ) : (
                          <Gift className="h-4 w-4 text-red-400" />
                        )
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-slate-500" />
                      )}
                    </div>

                    <div className="mt-2 font-display text-lg font-extrabold leading-tight text-white">
                      {reward.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {reward.subtitle}
                    </p>
                  </div>

                  <div className="pt-1">
                    {claimed ? (
                      <div className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-950/50 py-2 text-xs font-semibold text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        Claimed
                      </div>
                    ) : canOpen ? (
                      <button
                        type="button"
                        onClick={() => handleOpen(reward)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                        style={{
                          background: reward.isGrandFinale
                            ? 'linear-gradient(90deg, #f59e0b 0%, #ef4444 100%)'
                            : 'linear-gradient(90deg, #dc2626 0%, #b91c1c 100%)',
                        }}
                      >
                        <Gift className="h-3.5 w-3.5" />
                        Open Gift
                      </button>
                    ) : (
                      <div className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900/90 py-2 text-xs font-medium text-slate-400">
                        <Snowflake className="h-3.5 w-3.5" />
                        Opens {reward.dateLabel}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/60 pt-3 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              Duplicate fighters or cosmetics automatically convert into extra Coins.
            </span>
            {economy.ownerUnlocked && (
              <span className="font-semibold text-amber-300">Owner Preview: All {ADVENT_DAYS.length} doors unlocked</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
