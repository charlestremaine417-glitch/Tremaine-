import { useEffect, useState } from 'react';
import { Anchor, BookOpen, Swords, Flame, Sparkles, Trophy, Box, Globe, Lock, Plus, ArrowRight, Zap, Wrench, Pencil, MapPin, Shield, Skull, Gamepad2, Bot, Search, Crown, X, Cloud, Coins, Users, Gift, Snowflake, Check, LogIn, Tv } from 'lucide-react';
import { ARENA_BG_PATH, CHARACTER_LIST, CHARACTERS } from '../game/characters';
import {
  CustomCharacterDef,
  CustomMapDef,
  buildCustomCharacterConfig,
  buildCustomSuperUltConfig,
} from '../game/customStore';
import {
  DEFAULT_ECONOMY,
  EconomyState,
  getFighterPrice,
  getNextRankTier,
  getRankTier,
  isFighterUnlocked,
} from '../game/economy';
import {
  ADVENT_DAYS,
  HOLIDAY_DAILY_GIFT_COINS,
  getChristmasCountdownLabel,
  getUnclaimedAdventCount,
  isChristmasWeekActive,
  isHolidayGiftClaimedToday,
  loadClaimedAdventDays,
  loadHolidayThemeEnabled,
  markAdventDayClaimed,
  markHolidayGiftClaimedToday,
  saveHolidayThemeEnabled,
} from '../game/seasonalTheme';
import { BOSS_RUSH_LADDER, FighterTitleDef } from '../game/progression';
import { SUPER_ULTIMATES, getSuperAwakenedMoves } from '../game/superUltimates';
import { AIDifficulty, CharacterId, GameMode, GameScreenState } from '../game/types';
import { ServerListing } from '../game3d/netTypes';
import { AdventCalendarModal } from './AdventCalendarModal';
import { ChristmasThemeOverlay } from './ChristmasThemeOverlay';
import { FighterPortrait } from './FighterPortrait';

interface CharacterSelectProps {
  selectedP1: CharacterId;
  selectedP2: CharacterId;
  customFighters: CustomCharacterDef[];
  customMaps: CustomMapDef[];
  selectedCustomP1Id: string | null;
  selectedCustomP2Id: string | null;
  selectedMapId: string | null;
  mode: GameMode;
  difficulty: AIDifficulty;
  bestCombo: number;
  winsCount: number;
  winStreak?: number;
  bossRushBestWave?: number;
  bossRushClears?: number;
  activeTitle?: FighterTitleDef;
  onCycleTitle?: () => void;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  onSelectP1: (id: CharacterId) => void;
  onSelectP2: (id: CharacterId) => void;
  onSelectCustomP1: (id: string) => void;
  onSelectCustomP2: (id: string) => void;
  onSelectMap: (id: string | null) => void;
  onOpenCreator: (tab?: 'character' | 'moves' | 'ult' | 'domain' | 'maps', fighterId?: string | null) => void;
  onChangeMode: (mode: GameMode) => void;
  onChangeDifficulty: (diff: AIDifficulty) => void;
  onStartMatch: () => void;
  onEnter3DPublic: (roomCode?: string) => void;
  onCreate3DPrivate: () => void;
  onJoin3DPrivate: (code: string) => void;
  onEnterBloxFruits: () => void;
  onOpenWorlds: () => void;
  onEnterWorld: (screen: GameScreenState) => void;
  onOpenMiniGames: () => void;
  onOpenAI: (mode?: 'build' | 'coach') => void;
  onOpenStoryMode?: () => void;
  onOpenWatchJjk?: () => void;
  onOpenLeaderboard?: () => void;
  onOpenSignIn?: () => void;
  onOpenGiftRedeem?: () => void;
  onOpenAdminGifts?: () => void;
  onSecretOwnerUnlock?: () => void;
  isOwnerMode?: boolean;
  isCloudSignedIn?: boolean;
  economy?: EconomyState;
  partnerChar?: CharacterId;
  onSelectPartner?: (id: CharacterId) => void;
  onOpenGacha?: (tab?: 'spin' | 'shop' | 'locker') => void;
  onOpenRanked?: () => void;
  onClaimHolidayGift?: (coins: number) => void;
  onUpdateEconomy?: (next: EconomyState) => void;
}

const HEADER_GAME_MODES: Array<{
  screen: GameScreenState;
  label: string;
  icon: typeof Anchor;
  className: string;
}> = [
  {
    screen: 'PLAYING_BLOX_FRUITS',
    label: 'Blox Fruits 3D',
    icon: Anchor,
    className: 'from-amber-400 to-orange-500 text-slate-950 shadow-amber-500/20',
  },
  {
    screen: 'PLAYING_DRAGON_BALL',
    label: 'Dragon Ball Ki 3D',
    icon: Zap,
    className: 'from-yellow-300 to-amber-500 text-slate-950 shadow-yellow-500/20',
  },
  {
    screen: 'PLAYING_SOLO_LEVELING',
    label: 'Solo Leveling',
    icon: Skull,
    className: 'from-violet-500 to-fuchsia-600 text-white shadow-violet-500/25',
  },
  {
    screen: 'PLAYING_DEMON_SLAYER',
    label: 'Demon Slayer',
    icon: Flame,
    className: 'from-sky-400 to-blue-600 text-white shadow-sky-500/25',
  },
  {
    screen: 'PLAYING_TOWER_DEFENSE',
    label: 'Tower Defense',
    icon: Shield,
    className: 'from-emerald-400 to-teal-600 text-slate-950 shadow-emerald-500/25',
  },
  {
    screen: 'PLAYING_SHINOBI',
    label: 'Shinobi War',
    icon: Sparkles,
    className: 'from-orange-500 to-rose-600 text-white shadow-orange-500/25',
  },
  {
    screen: 'PLAYING_BLEACH',
    label: 'Bleach Duel',
    icon: Swords,
    className: 'from-cyan-400 to-indigo-600 text-slate-950 shadow-cyan-500/25',
  },
  {
    screen: 'PLAYING_GRAND_LINE',
    label: 'Grand Line',
    icon: Anchor,
    className: 'from-yellow-400 to-red-500 text-slate-950 shadow-yellow-500/25',
  },
  {
    screen: 'PLAYING_MY_HERO',
    label: 'Hero Gauntlet',
    icon: Zap,
    className: 'from-lime-400 to-emerald-600 text-slate-950 shadow-emerald-500/25',
  },
];

export function CharacterSelect({
  selectedP1,
  selectedP2,
  customFighters,
  customMaps,
  selectedCustomP1Id,
  selectedCustomP2Id,
  selectedMapId,
  mode,
  difficulty,
  bestCombo,
  winsCount,
  winStreak = 0,
  bossRushBestWave = 0,
  bossRushClears = 0,
  activeTitle,
  onCycleTitle,
  playerName,
  onChangePlayerName,
  onSelectP1,
  onSelectP2,
  onSelectCustomP1,
  onSelectCustomP2,
  onSelectMap,
  onOpenCreator,
  onChangeMode,
  onChangeDifficulty,
  onStartMatch,
  onEnter3DPublic,
  onCreate3DPrivate,
  onJoin3DPrivate,
  onEnterBloxFruits,
  onOpenWorlds,
  onEnterWorld,
  onOpenMiniGames,
  onOpenAI,
  onOpenStoryMode,
  onOpenWatchJjk,
  onOpenLeaderboard,
  onOpenSignIn,
  onOpenGiftRedeem,
  onOpenAdminGifts,
  onSecretOwnerUnlock,
  isOwnerMode = false,
  isCloudSignedIn = false,
  economy = DEFAULT_ECONOMY,
  partnerChar = 'yuji',
  onSelectPartner,
  onOpenGacha,
  onOpenRanked,
  onClaimHolidayGift,
  onUpdateEconomy,
}: CharacterSelectProps) {
  const rank2d = getRankTier(economy.rankedElo2d);
  const nextRank2d = getNextRankTier(economy.rankedElo2d);
  const isChristmasWeek = isChristmasWeekActive();
  const [holidayEnabled, setHolidayEnabled] = useState<boolean>(() => loadHolidayThemeEnabled());
  const [giftClaimed, setGiftClaimed] = useState<boolean>(() => isHolidayGiftClaimedToday());
  const [giftJustClaimed, setGiftJustClaimed] = useState(false);
  const [showAdvent, setShowAdvent] = useState(false);
  const [claimedAdventDays, setClaimedAdventDays] = useState<number[]>(() => loadClaimedAdventDays());
  const readyAdventCount = getUnclaimedAdventCount(claimedAdventDays);
  const christmasOn = isChristmasWeek && holidayEnabled;
  const christmasCountdown = getChristmasCountdownLabel();
  const [titleTaps, setTitleTaps] = useState<number[]>([]);
  const canSeeAdminFighter = isFighterUnlocked(economy, 'admin') || isOwnerMode;
  const visibleRosterCount = canSeeAdminFighter
    ? CHARACTER_LIST.length
    : CHARACTER_LIST.filter((c) => c.id !== 'admin').length;

  const handleTitleTap = () => {
    if (!onSecretOwnerUnlock) return;
    const now = Date.now();
    const recent = [...titleTaps.filter((t) => now - t < 2500), now];
    if (recent.length >= 5) {
      setTitleTaps([]);
      onSecretOwnerUnlock();
    } else {
      setTitleTaps(recent);
    }
  };

  const toggleHolidayTheme = () => {
    const next = !holidayEnabled;
    setHolidayEnabled(next);
    saveHolidayThemeEnabled(next);
  };

  const handleClaimHolidayGift = () => {
    if (!isChristmasWeekActive() || giftClaimed) return;
    markHolidayGiftClaimedToday();
    setGiftClaimed(true);
    setGiftJustClaimed(true);
    onClaimHolidayGift?.(HOLIDAY_DAILY_GIFT_COINS);
    window.setTimeout(() => setGiftJustClaimed(false), 3200);
  };
  const [inspectTab, setInspectTab] = useState<'base' | 'awakening' | 'super'>('base');
  const [rosterFilter, setRosterFilter] = useState<
    'all' | 'jjk' | 'Dragon Ball' | 'Naruto' | 'One Piece' | 'Bleach' | 'Demon Slayer' | 'My Hero Academia' | 'more' | 'custom'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [privateCodeInput, setPrivateCodeInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [servers, setServers] = useState<ServerListing[]>([]);

  useEffect(() => {
    let active = true;
    const loadServers = async () => {
      try {
        const res = await fetch('/api/servers');
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.servers)) {
          setServers(data.servers);
        }
      } catch {
        // ignore fetch errors when offline
      }
    };
    loadServers();
    const timer = window.setInterval(loadServers, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = privateCodeInput.trim();
    if (!raw || joiningRoom) return;
    setJoinError(null);
    setJoiningRoom(true);
    try {
      let extracted = raw;
      if (/^https?:\/\//i.test(raw) || raw.includes('?room=')) {
        const match = raw.match(/[?&]room=([^&#]+)/i);
        if (match?.[1]) {
          extracted = decodeURIComponent(match[1]);
        }
      }
      const cleaned = extracted.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (!cleaned) {
        setJoinError('Paste a valid room code (e.g. JJS-AB12 or SHIBUYA-1).');
        return;
      }
      const res = await fetch(`/api/rooms/${encodeURIComponent(cleaned)}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.found) {
        setJoinError(data?.message || `Room "${cleaned}" not found or expired.`);
        return;
      }
      if (data.full) {
        setJoinError(`Room "${data.code}" is currently full (${data.playerCount}/${data.maxPlayers}).`);
        return;
      }
      if (data.kind === 'public') {
        onEnter3DPublic(data.code);
      } else {
        onJoin3DPrivate(data.code);
      }
    } catch {
      // Fall back to WebSocket join if HTTP pre-check fails transiently
      onJoin3DPrivate(raw.toUpperCase());
    } finally {
      setJoiningRoom(false);
    }
  };
  const customP1 = selectedCustomP1Id ? customFighters.find((c) => c.id === selectedCustomP1Id) ?? null : null;
  const activeChar = customP1 ? buildCustomCharacterConfig(customP1) : CHARACTERS[selectedP1];
  const superUlt = customP1 ? buildCustomSuperUltConfig(customP1) : SUPER_ULTIMATES[selectedP1];
  const inspectedMoves =
    inspectTab === 'base'
      ? activeChar.baseMoves
      : inspectTab === 'awakening'
      ? activeChar.awakenedMoves
      : getSuperAwakenedMoves(activeChar);

  return (
    <div
      className={`relative min-h-screen w-full overflow-x-hidden text-slate-100 transition-colors duration-300 ${
        christmasOn ? 'bg-[#07110e]' : 'bg-[#090b10]'
      }`}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={ARENA_BG_PATH}
          alt="Shibuya night stage backdrop"
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover ${christmasOn ? 'opacity-20 saturate-75' : 'opacity-25'}`}
        />
        <div
          className={`absolute inset-0 bg-gradient-to-b ${
            christmasOn
              ? 'from-[#071611]/88 via-[#081210]/78 to-[#160a0d]/92'
              : 'from-[#090b10]/85 via-[#090b10]/75 to-[#090b10]'
          }`}
        />
      </div>

      <ChristmasThemeOverlay active={christmasOn} />

      <div className="relative z-10 mx-auto flex max-w-[1320px] flex-col gap-5 px-4 pb-6 pt-9 sm:px-8 sm:pb-8 sm:pt-10">
        {isChristmasWeek && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs transition-colors ${
              christmasOn
                ? 'border-emerald-500/35 bg-[#0b1f19]/85 text-slate-100 shadow-[0_8px_28px_-12px_rgba(16,185,129,0.45)]'
                : 'border-slate-800 bg-slate-900/75 text-slate-300'
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Snowflake className={`h-4 w-4 shrink-0 ${christmasOn ? 'text-sky-200' : 'text-slate-400'}`} />
              <span className="font-display text-sm font-extrabold tracking-wide text-white">
                {christmasOn ? 'Shibuya Winter Event' : 'Holiday Theme Paused'}
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-300 tabular-nums">{christmasCountdown}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-amber-300 font-semibold">
                {giftJustClaimed
                  ? `+${HOLIDAY_DAILY_GIFT_COINS} Coins added`
                  : `Daily Gift: +${HOLIDAY_DAILY_GIFT_COINS} Coins`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAdvent(true)}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-red-600 to-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:brightness-110 whitespace-nowrap cursor-pointer"
              >
                <Gift className="h-3.5 w-3.5" />
                Advent ({claimedAdventDays.filter((d) => d >= 1 && d <= ADVENT_DAYS.length).length}/{ADVENT_DAYS.length})
                {readyAdventCount > 0 ? ` · ${readyAdventCount} ready` : ''}
              </button>
              <button
                type="button"
                onClick={handleClaimHolidayGift}
                disabled={giftClaimed}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  giftClaimed
                    ? 'border border-emerald-500/35 bg-emerald-950/60 text-emerald-300 cursor-default'
                    : 'border border-amber-400/50 bg-amber-950/50 text-amber-200 hover:bg-amber-900/50 cursor-pointer'
                }`}
              >
                {giftClaimed ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Daily Claimed
                  </>
                ) : (
                  <>
                    <Coins className="h-3.5 w-3.5" />
                    +{HOLIDAY_DAILY_GIFT_COINS} Daily
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={toggleHolidayTheme}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 whitespace-nowrap cursor-pointer"
              >
                <Snowflake className="h-3.5 w-3.5" />
                {holidayEnabled ? 'Snow Off' : 'Snow On'}
              </button>
            </div>
          </div>
        )}

        {/* Clean Header */}
        <header
          className={`flex flex-col gap-3 border-b pb-3.5 ${
            christmasOn ? 'border-emerald-800/60' : 'border-slate-800/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-baseline gap-4">
              <h1
                onClick={handleTitleTap}
                className={`font-display text-3xl sm:text-4xl font-extrabold tracking-tight whitespace-nowrap select-none ${
                  christmasOn
                    ? 'bg-gradient-to-r from-white via-amber-100 to-emerald-200 bg-clip-text text-transparent'
                    : 'text-white'
                }`}
              >
                SHIBUYA SHENANIGANS
              </h1>
              <span className="hidden sm:inline text-xs font-medium text-slate-400">
                {christmasOn
                  ? `Holiday Edition · ${visibleRosterCount} Fighters · Domains & Air Combos`
                  : `${visibleRosterCount} Fighters (JJK + Crossovers) · Domains & Clashes · Air Combos`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-400">
              {activeTitle && (
                <button
                  type="button"
                  onClick={onCycleTitle}
                  title="Click to cycle unlocked fighter titles"
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-950 transition-transform hover:scale-105 cursor-pointer"
                  style={{ backgroundColor: activeTitle.color }}
                >
                  <Crown className="h-3 w-3" />
                  {activeTitle.label}
                </button>
              )}
              <span className="flex items-center gap-1.5 font-mono-tabular">
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                Wins: <strong className="text-slate-100">{winsCount}</strong>
              </span>
              {winStreak >= 2 && (
                <span className="flex items-center gap-1 font-mono-tabular text-orange-300">
                  <Flame className="h-3.5 w-3.5" />
                  <strong>{winStreak} Streak</strong>
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Best Combo: <strong className="text-slate-100">{bestCombo} Hits</strong>
              </span>
              <button
                type="button"
                onClick={() => onOpenGacha?.('spin')}
                title="Coins — spend on Mystery Spins & Fighter Shop"
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-amber-400/50 bg-amber-950/60 px-3 py-2 text-xs font-black text-amber-300 transition-colors hover:bg-amber-900/60 cursor-pointer font-mono-tabular"
              >
                <Coins className="h-3.5 w-3.5 text-amber-400" />
                {economy.coins.toLocaleString()}
              </button>
              <button
                type="button"
                onClick={() => onOpenGacha?.('spin')}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-gradient-to-r from-fuchsia-500 to-amber-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow-md shadow-fuchsia-500/25 transition-all hover:brightness-110 cursor-pointer"
              >
                <Gift className="h-3.5 w-3.5" />
                Spin & Shop
              </button>
              <button
                type="button"
                onClick={onOpenRanked}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-black transition-all hover:brightness-110 cursor-pointer"
                style={{
                  borderColor: `${rank2d.color}88`,
                  backgroundColor: `${rank2d.bg}`,
                  color: rank2d.color,
                }}
              >
                <Crown className="h-3.5 w-3.5" />
                Ranked · {rank2d.short}
              </button>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  isCloudSignedIn
                    ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/50'
                    : 'border-amber-500/45 bg-amber-950/40 text-amber-200 hover:bg-amber-900/45'
                }`}
              >
                {isCloudSignedIn ? <Cloud className="h-3.5 w-3.5" /> : <Trophy className="h-3.5 w-3.5" />}
                {isCloudSignedIn ? 'Ranks · Synced' : 'Ranks'}
              </button>
              {isOwnerMode && onOpenAdminGifts && (
                <button
                  type="button"
                  onClick={onOpenAdminGifts}
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-amber-400/60 bg-amber-500/20 px-3 py-2 text-xs font-black text-amber-200 transition-colors hover:bg-amber-500/30 cursor-pointer"
                >
                  <Gift className="h-3.5 w-3.5" />
                  Gift Admin
                </button>
              )}
              {!isCloudSignedIn && onOpenSignIn && (
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-sky-400/55 bg-sky-950/60 px-3 py-2 text-xs font-black text-sky-200 transition-colors hover:bg-sky-900/60 cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
              )}
              <button
                type="button"
                onClick={onOpenMiniGames}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 cursor-pointer"
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                Mini-Games
              </button>
              <button
                type="button"
                onClick={onOpenWorlds}
                className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
              >
                All Worlds Info
              </button>
              <button
                type="button"
                onClick={() => onOpenAI('build')}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-violet-500/25 transition-all hover:brightness-110 cursor-pointer"
              >
                <Bot className="h-3.5 w-3.5" />
                AI
              </button>
              {onOpenStoryMode && (
                <button
                  type="button"
                  onClick={onOpenStoryMode}
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow-md shadow-amber-500/25 transition-all hover:brightness-110 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Story Mode
                </button>
              )}
              {onOpenWatchJjk && (
                <button
                  type="button"
                  onClick={onOpenWatchJjk}
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-rose-600/25 transition-colors hover:bg-rose-500 cursor-pointer"
                >
                  <Tv className="h-3.5 w-3.5" />
                  Watch JJK
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenCreator('character', null)}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5" />
                Create
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-9">
            {HEADER_GAME_MODES.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.screen}
                  type="button"
                  onClick={() =>
                    m.screen === 'PLAYING_BLOX_FRUITS'
                      ? onEnterBloxFruits()
                      : onEnterWorld(m.screen)
                  }
                  className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r px-3 py-2 text-xs font-extrabold shadow-md transition-all hover:scale-[1.02] hover:brightness-110 active:scale-[0.99] cursor-pointer ${m.className}`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Column: Roster + Custom Fighters + Mode Controls */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div>
              <div className="mb-2.5 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold tracking-wide text-slate-100">
                    SELECT YOUR FIGHTER ({visibleRosterCount + customFighters.length})
                  </h2>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search fighter or anime..."
                        className="w-44 sm:w-52 rounded-lg border border-slate-800 bg-slate-950 pl-8 pr-7 py-1.5 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                          aria-label="Clear search"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenCreator('maps', null)}
                      className="flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-sky-200 cursor-pointer whitespace-nowrap"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Create Map
                    </button>
                  </div>
                </div>

                {/* Universe Filter Tabs (scrollable on mobile) */}
                <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-950 p-1 text-[11px]">
                  {([
                    { id: 'all', label: 'All' },
                    { id: 'jjk', label: 'JJK' },
                    { id: 'Dragon Ball', label: 'Dragon Ball' },
                    { id: 'Naruto', label: 'Naruto' },
                    { id: 'One Piece', label: 'One Piece' },
                    { id: 'Bleach', label: 'Bleach' },
                    { id: 'Demon Slayer', label: 'Demon Slayer' },
                    { id: 'My Hero Academia', label: 'MHA' },
                    { id: 'more', label: 'More Anime' },
                    { id: 'custom', label: `Custom (${customFighters.length})` },
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setRosterFilter(f.id)}
                      className={`shrink-0 rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        rosterFilter === f.id
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                {customFighters
                  .filter((cf) => {
                    if (rosterFilter !== 'all' && rosterFilter !== 'custom') return false;
                    const q = searchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return `${cf.name} ${cf.title} custom`.toLowerCase().includes(q);
                  })
                  .map((cf) => {
                    const cfg = buildCustomCharacterConfig(cf);
                    const isSelected = selectedCustomP1Id === cf.id;
                    return (
                      <div
                        key={cf.id}
                        className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'border-sky-400 bg-slate-900 shadow-lg'
                            : 'border-slate-700 bg-slate-900/70 hover:border-sky-500/60'
                        }`}
                        style={{
                          boxShadow: isSelected ? `0 0 24px -6px ${cfg.glowColor}` : undefined,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectCustomP1(cf.id)}
                          className="flex w-full flex-col text-left cursor-pointer"
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-950">
                            <FighterPortrait
                              character={cfg}
                              className="transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                            <div
                              className="absolute inset-x-0 bottom-0 h-1"
                              style={{ backgroundColor: cfg.primaryColor }}
                            />
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="font-display text-base font-extrabold leading-none text-white truncate">
                              {cfg.name}
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-sky-300">Custom</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCreator('character', cf.id)}
                          className="absolute right-1.5 top-1.5 rounded-md bg-slate-950/85 p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                          title={`Edit ${cf.name}`}
                          aria-label={`Edit ${cf.name}`}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                {CHARACTER_LIST.filter((char) => {
                  if (char.id === 'admin' && !canSeeAdminFighter) return false;
                  if (rosterFilter === 'custom') return false;
                  const mainUniverses = new Set([
                    'Dragon Ball',
                    'Naruto',
                    'One Piece',
                    'Bleach',
                    'Demon Slayer',
                    'My Hero Academia',
                  ]);
                  if (rosterFilter === 'jjk' && char.universe) return false;
                  if (rosterFilter === 'more' && (!char.universe || mainUniverses.has(char.universe))) return false;
                  if (
                    rosterFilter !== 'all' &&
                    rosterFilter !== 'jjk' &&
                    rosterFilter !== 'more' &&
                    char.universe !== rosterFilter
                  ) {
                    return false;
                  }
                  const q = searchQuery.trim().toLowerCase();
                  if (!q) return true;
                  return `${char.name} ${char.title} ${char.universe ?? 'jjk jujutsu kaisen'} ${char.barLabel} ${char.specialName}`
                    .toLowerCase()
                    .includes(q);
                }).map((char) => {
                  const isSelected = !selectedCustomP1Id && char.id === selectedP1;
                  const unlocked = isFighterUnlocked(economy, char.id);
                  const price = getFighterPrice(char.id);
                  const isHeianCard = char.id === 'heian_sukuna';
                  const isMegunaCard = char.id === 'meguna';
                  const isAdminCard = char.id === 'admin';
                  const isMythicCard = isHeianCard || isMegunaCard || isAdminCard;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => {
                        if (!unlocked) {
                          if (price === 'owner-exclusive') {
                            onOpenGiftRedeem?.();
                          } else {
                            onOpenGacha?.('spin');
                          }
                          return;
                        }
                        onSelectP1(char.id);
                      }}
                      className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                        !unlocked
                          ? isHeianCard
                            ? 'border-amber-400/75 bg-gradient-to-b from-rose-950/90 to-slate-950 hover:border-amber-300'
                            : 'border-slate-800 bg-slate-950/85 hover:border-amber-500/60'
                          : isSelected
                          ? isHeianCard
                            ? 'border-amber-300 bg-gradient-to-b from-rose-950 to-slate-950 shadow-2xl ring-2 ring-amber-400/70'
                            : isMegunaCard
                            ? 'border-fuchsia-300 bg-gradient-to-b from-purple-950 to-slate-950 shadow-2xl ring-2 ring-fuchsia-400/70'
                            : 'border-white bg-slate-900 shadow-xl ring-1 ring-white/40'
                          : isHeianCard
                          ? 'border-amber-400/70 bg-gradient-to-b from-rose-950/75 to-slate-950 hover:border-amber-300'
                          : isMegunaCard
                          ? 'border-fuchsia-400/65 bg-gradient-to-b from-purple-950/70 to-slate-950 hover:border-fuchsia-300'
                          : isAdminCard
                          ? 'border-yellow-400/75 bg-gradient-to-b from-amber-950/70 to-slate-950 hover:border-yellow-300'
                          : 'border-slate-700/80 bg-slate-900/75 hover:border-slate-400'
                      }`}
                      style={{
                        boxShadow:
                          unlocked && isSelected
                            ? `0 0 34px -2px ${char.glowColor}, 0 10px 26px -8px #000000`
                            : unlocked && isMythicCard
                            ? `0 0 20px -6px ${char.glowColor}`
                            : undefined,
                      }}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-950">
                        <FighterPortrait
                          character={char}
                          className={`transition-transform duration-300 group-hover:scale-110 ${
                            unlocked ? 'brightness-105 contrast-110 saturate-115' : 'brightness-50 grayscale-[55%]'
                          }`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/15 to-transparent" />
                        {isMythicCard && unlocked && (
                          <span
                            className={`pointer-events-none absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider shadow-md ${
                              isHeianCard
                                ? 'bg-gradient-to-r from-red-600 to-amber-400 text-slate-950'
                                : isMegunaCard
                                ? 'bg-gradient-to-r from-purple-600 to-rose-500 text-white'
                                : 'bg-gradient-to-r from-amber-400 to-yellow-200 text-slate-950'
                            }`}
                          >
                            {isHeianCard ? 'TRUE FORM' : isMegunaCard ? 'SHADOW KING' : 'OWNER'}
                          </span>
                        )}
                        {!unlocked && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/45 p-1 text-center">
                            {price === 'owner-exclusive' ? (
                              <Crown className="h-4 w-4 text-amber-300" />
                            ) : (
                              <Lock className={`h-4 w-4 ${price === 'ranked-exclusive' ? 'text-rose-400' : 'text-amber-300'}`} />
                            )}
                            <span
                              className={`mt-1 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${
                                price === 'owner-exclusive'
                                  ? 'bg-amber-400 text-slate-950'
                                  : price === 'ranked-exclusive'
                                  ? 'bg-gradient-to-r from-rose-600 to-amber-400 text-slate-950'
                                  : 'bg-amber-400/95 text-slate-950 font-mono-tabular'
                              }`}
                            >
                              {price === 'owner-exclusive'
                                ? 'Owner Only'
                                : price === 'ranked-exclusive'
                                ? 'Roll · #1'
                                : `Roll · ${price}c`}
                            </span>
                          </div>
                        )}
                        <div
                          className="absolute inset-x-0 bottom-0 h-1"
                          style={{
                            background: `linear-gradient(90deg, ${char.primaryColor}, ${char.secondaryColor})`,
                          }}
                        />
                        {unlocked && (
                          <span
                            className="pointer-events-none absolute right-1.5 top-1.5 h-2 w-2 rounded-full opacity-80"
                            style={{ backgroundColor: char.primaryColor, boxShadow: `0 0 8px ${char.primaryColor}` }}
                          />
                        )}
                      </div>

                      <div className="px-2.5 py-2">
                        <div className="font-display text-base font-extrabold leading-none text-white drop-shadow-sm truncate">
                          {char.name}
                        </div>
                        <div
                          className={`mt-1 truncate text-[10px] font-semibold ${
                            !unlocked
                              ? price === 'owner-exclusive'
                                ? 'text-amber-300'
                                : price === 'ranked-exclusive'
                                ? 'text-rose-400'
                                : 'text-amber-300'
                              : char.universe
                              ? 'text-amber-300'
                              : 'text-sky-300/90'
                          }`}
                        >
                          {!unlocked
                            ? price === 'owner-exclusive'
                              ? 'Owner / Gift Code'
                              : price === 'ranked-exclusive'
                              ? 'Top Rank Unlock'
                              : 'Buy in Shop'
                            : char.universe ?? char.barLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opponent + Mode Controls */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800/90 bg-slate-900/75 p-4 sm:grid-cols-12">
              <div className="flex flex-col gap-2 sm:col-span-5">
                <label className="text-xs font-semibold text-slate-400">Game Mode</label>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-950 p-1">
                  {([
                    { id: 'vs-ai', label: 'VS AI' },
                    { id: 'tag-2v2', label: 'Tag 2v2' },
                    { id: 'ranked', label: 'Ranked' },
                    { id: 'boss-rush', label: 'Boss Rush' },
                    { id: 'training', label: 'Training' },
                    { id: 'local-2p', label: '2P Local' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeMode(m.id)}
                      className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        mode === m.id
                          ? m.id === 'boss-rush'
                            ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-slate-950 font-black'
                            : m.id === 'ranked'
                            ? 'bg-gradient-to-r from-rose-500 to-fuchsia-500 text-white font-black'
                            : m.id === 'tag-2v2'
                            ? 'bg-gradient-to-r from-sky-400 to-emerald-400 text-slate-950 font-black'
                            : 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {mode === 'vs-ai' && (
                  <div className="mt-1 flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-slate-400">
                      AI Difficulty
                      {difficulty === 'casual'
                        ? ' · Paced for Human Fights'
                        : difficulty === 'extreme'
                        ? ' · Relentless Boss AI'
                        : ''}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
                      {([
                        { id: 'casual', label: 'Easy' },
                        { id: 'sorcerer', label: 'Normal' },
                        { id: 'special-grade', label: 'Hard' },
                        { id: 'extreme', label: 'Extreme' },
                      ] as const).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onChangeDifficulty(d.id)}
                          className={`flex-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            difficulty === d.id
                              ? d.id === 'extreme'
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-800 text-amber-300'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:col-span-7">
                {mode === 'boss-rush' ? (
                  <>
                    <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
                      <span className="flex items-center gap-1.5">
                        <Crown className="h-3.5 w-3.5" />
                        8-Wave Boss Rush Ladder
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        Best: W{bossRushBestWave}/8 · Clears: {bossRushClears}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {BOSS_RUSH_LADDER.map((st) => {
                        const opp = CHARACTERS[st.opponent];
                        return (
                          <div
                            key={st.wave}
                            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/85 px-2 py-1.5 text-[11px]"
                          >
                            <span
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono-tabular text-[10px] font-black text-slate-950"
                              style={{ backgroundColor: st.accent }}
                            >
                              {st.wave}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-bold text-white leading-tight">{opp.name}</div>
                              <div className="truncate text-[9px] uppercase text-slate-400">{st.difficulty}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : mode === 'ranked' ? (
                  <div className="flex flex-col gap-2 rounded-lg border border-rose-500/40 bg-rose-950/25 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-black" style={{ color: rank2d.color }}>
                        <Crown className="h-4 w-4" />
                        2D RANKED · {rank2d.label}
                      </span>
                      <span className="font-mono-tabular text-xs font-black text-white">
                        {economy.rankedElo2d} ELO
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${nextRank2d ? Math.min(100, Math.max(4, ((economy.rankedElo2d - rank2d.minElo) / Math.max(1, nextRank2d.minElo - rank2d.minElo)) * 100)) : 100}%`,
                          backgroundColor: rank2d.color,
                        }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                      <span>W {economy.rankedWins2d} / L {economy.rankedLosses2d} · AI scales with Rank</span>
                      <button
                        type="button"
                        onClick={onOpenRanked}
                        className="font-bold text-rose-300 hover:text-rose-200 underline cursor-pointer"
                      >
                        View Ladder & Meguna Rewards
                      </button>
                    </div>
                    <div className="text-[11px] text-amber-200/95">
                      Reach <strong>#1 King of Curses (2,000 ELO)</strong> to unlock <strong>Meguna</strong>, the exclusive #1 title, <strong>+1 Free Custom Fighter</strong> & <strong>+2,500 Coins</strong>.
                    </div>
                  </div>
                ) : mode === 'tag-2v2' ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-sky-300">
                      <span className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" />
                        Tag Partner / Assist Fighter
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        Press E to Swap · V for Assist
                      </span>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-1 max-h-36 overflow-y-auto pr-0.5">
                      {CHARACTER_LIST.filter((c) => isFighterUnlocked(economy, c.id)).map((partner) => (
                        <button
                          key={partner.id}
                          type="button"
                          onClick={() => onSelectPartner?.(partner.id)}
                          className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors truncate cursor-pointer ${
                            partnerChar === partner.id
                              ? 'border-emerald-400 bg-emerald-950/60 text-white'
                              : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-sky-400/60'
                          }`}
                        >
                          {partner.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <label className="text-xs font-semibold text-slate-400">
                      {mode === 'training'
                        ? 'Training Dummy Fighter'
                        : mode === 'local-2p'
                        ? 'Left Player (P2 · M J K L / 0 9 8 7)'
                        : 'Opponent Fighter'}
                    </label>
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-1 max-h-40 overflow-y-auto pr-0.5">
                      {customFighters.map((cf) => (
                        <button
                          key={cf.id}
                          type="button"
                          onClick={() => onSelectCustomP2(cf.id)}
                          className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors truncate cursor-pointer ${
                            selectedCustomP2Id === cf.id
                              ? 'border-sky-400/90 bg-sky-950/60 text-white'
                              : 'border-slate-700 bg-slate-900 text-sky-300 hover:border-sky-500/60'
                          }`}
                        >
                          {cf.name}
                        </button>
                      ))}
                      {CHARACTER_LIST.filter((opp) => opp.id !== 'admin' || canSeeAdminFighter).map((opp) => (
                        <button
                          key={opp.id}
                          type="button"
                          onClick={() => onSelectP2(opp.id)}
                          className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors truncate cursor-pointer ${
                            !selectedCustomP2Id && selectedP2 === opp.id
                              ? 'border-rose-400/80 bg-rose-950/50 text-white'
                              : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          {opp.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Arena / Map Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 sm:col-span-12">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-sky-400" />
                  Arena Map:
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectMap(null)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      selectedMapId === null
                        ? 'border-sky-400 bg-slate-800 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                    }`}
                  >
                    Shibuya Night
                  </button>
                  {customMaps.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMap(m.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        selectedMapId === m.id
                          ? 'border-sky-400 bg-slate-800 text-white'
                          : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onOpenCreator('maps', null)}
                    className="rounded-md border border-dashed border-slate-700 px-2.5 py-1 text-xs font-semibold text-sky-300 hover:border-sky-400 cursor-pointer"
                  >
                    + New Map
                  </button>
                </div>
              </div>
            </div>

            {/* Keybinds Reference Strip */}
            {mode === 'local-2p' ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-xl border border-amber-500/35 bg-slate-950/80 px-4 py-2.5 text-xs text-slate-300">
                <div>
                  <strong className="text-rose-300">LEFT SIDE (P2):</strong>{' '}
                  <strong className="text-white">M J K L</strong> Move (K Jump) ·{' '}
                  <strong className="text-white">0 9 8 7</strong> Moves ·{' '}
                  <strong className="text-white">N</strong> Punch ·{' '}
                  <strong className="text-white">B</strong> Block ·{' '}
                  <strong className="text-white">,</strong> Special ·{' '}
                  <strong className="text-white">U</strong> Ult
                </div>
                <div>
                  <strong className="text-sky-300">RIGHT SIDE (P1):</strong>{' '}
                  <strong className="text-white">W A S D</strong> Move ·{' '}
                  <strong className="text-white">1 2 3 4</strong> Moves ·{' '}
                  <strong className="text-white">Z</strong> Punch ·{' '}
                  <strong className="text-white">X</strong> Block ·{' '}
                  <strong className="text-white">C</strong> Special ·{' '}
                  <strong className="text-white">G</strong> Ult
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/70 px-4 py-2.5 text-xs text-slate-300">
                <span>
                  <strong className="text-white">Move/Jump:</strong> WASD / Space
                </span>
                <span>
                  <strong className="text-white">Punch:</strong> Z / J / Click
                </span>
                <span>
                  <strong className="text-white">Block:</strong> X / F / Right-Click
                </span>
                <span>
                  <strong className="text-white">Skills:</strong> 1–4 · <strong className="text-white">Special:</strong> C / R ·{' '}
                  <strong className="text-white">Domain:</strong> G
                </span>
              </div>
            )}

            {/* 3D JJS Shibuya Map — Public & Private Servers */}
            <div className="rounded-xl border border-sky-500/35 bg-slate-900/90 p-4 shadow-[0_0_28px_-10px_rgba(56,189,248,0.45)]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
                    <Box className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-extrabold tracking-wide text-white leading-none">
                      3D SHIBUYA CROSSING (JJS OPEN MAP)
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Full 3D Shibuya Scramble, Train Car, Subway Roof, Destructible Props & 3D Domain Expansions
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-400">Name:</span>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => onChangePlayerName(e.target.value)}
                    maxLength={16}
                    placeholder="Sorcerer"
                    className="w-28 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-bold text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                {/* 3D Public Server Join Button */}
                <button
                  type="button"
                  onClick={() => onEnter3DPublic()}
                  className="sm:col-span-5 flex items-center justify-between rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-3 text-left text-slate-950 transition-transform hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-lg"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-display text-xl font-extrabold leading-none">
                      <Globe className="h-4 w-4" />
                      3D PUBLIC SERVER
                    </div>
                    <div className="mt-1 text-[11px] font-bold text-slate-900/80">
                      Play 3D Shibuya Live Multiplayer
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0" />
                </button>

                {/* Create 3D Private Server */}
                <button
                  type="button"
                  onClick={onCreate3DPrivate}
                  className="sm:col-span-3 flex flex-col justify-center rounded-xl border border-purple-400/50 bg-purple-950/50 px-3 py-2.5 text-left text-white transition-colors hover:bg-purple-900/60 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 font-display text-base font-extrabold text-purple-200 leading-none">
                    <Plus className="h-4 w-4" />
                    PRIVATE SERVER
                  </div>
                  <div className="mt-1 text-[10px] text-purple-300/85">Host w/ PS+ Admin</div>
                </button>

                {/* Join Private or Public Server by Code / Invite Link */}
                <form
                  onSubmit={handleJoinByCode}
                  className={`sm:col-span-4 flex items-center gap-1.5 rounded-xl border bg-slate-950/90 p-1.5 ${
                    joinError ? 'border-rose-500/70' : 'border-slate-800'
                  }`}
                >
                  <Lock className="ml-1.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    value={privateCodeInput}
                    onChange={(e) => {
                      setPrivateCodeInput(e.target.value);
                      if (joinError) setJoinError(null);
                    }}
                    placeholder="Code or Invite URL"
                    className="min-w-0 flex-1 bg-transparent px-1 text-xs font-bold text-white outline-none placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={joiningRoom}
                    className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                  >
                    {joiningRoom ? '...' : 'Join'}
                  </button>
                </form>
              </div>

              {joinError && (
                <div className="mt-2 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-1.5 text-[11px] font-semibold text-rose-200">
                  {joinError}
                </div>
              )}

              {/* Active Public Servers Strip */}
              {servers.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-400">Live Servers:</span>
                  {servers.slice(0, 4).map((srv) => (
                    <button
                      key={srv.roomId}
                      type="button"
                      onClick={() =>
                        srv.kind === 'public' ? onEnter3DPublic(srv.code) : onJoin3DPrivate(srv.code)
                      }
                      className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-950/85 px-2 py-1 text-slate-200 hover:border-sky-400/60 cursor-pointer"
                    >
                      <span className="font-bold text-sky-300">{srv.name}</span>
                      <span className="font-mono-tabular text-slate-400">
                        {srv.playerCount}/{srv.maxPlayers}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Selected Fighter Kit & Domain Preview */}
          <div
            className={`flex flex-col justify-between gap-4 rounded-xl border p-5 lg:col-span-5 ${
              christmasOn
                ? 'border-emerald-700/50 bg-[#0b1714]/88 shadow-[0_12px_36px_-18px_rgba(220,38,38,0.35)]'
                : 'border-slate-800/90 bg-slate-900/85'
            }`}
          >
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
                  <FighterPortrait character={activeChar} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2.5">
                    <h3 className="font-display text-3xl font-extrabold leading-none text-white">
                      {activeChar.name.toUpperCase()}
                    </h3>
                    <span className="font-mono-tabular text-xs font-semibold text-slate-400">
                      1000 HP · {activeChar.barLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Special (R): <span className="text-slate-200 font-semibold">{activeChar.specialName}</span> —{' '}
                    {activeChar.specialSummary}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => setInspectTab('base')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 px-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    inspectTab === 'base' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Swords className="h-3.5 w-3.5 shrink-0" />
                  Base (1-4)
                </button>
                <button
                  type="button"
                  onClick={() => setInspectTab('awakening')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 px-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    inspectTab === 'awakening' ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5 shrink-0" />
                  {activeChar.hasDomain ? 'Domain' : 'Awaken'} (G)
                </button>
                <button
                  type="button"
                  onClick={() => setInspectTab('super')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 px-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    inspectTab === 'super' ? 'bg-slate-800 text-fuchsia-300' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  Super Ult (G×2)
                </button>
              </div>

              {inspectTab === 'super' && (
                <div
                  className="rounded-lg border p-3 text-xs"
                  style={{
                    borderColor: `${superUlt.color}88`,
                    backgroundColor: `${superUlt.color}18`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-extrabold text-white">
                      {superUlt.title}
                    </span>
                    <span className="font-mono-tabular text-[11px] font-bold text-amber-300 whitespace-nowrap">
                      {superUlt.damage} DMG · UNBLOCKABLE
                    </span>
                  </div>
                  <div className="mt-0.5 font-semibold text-slate-200">
                    Activation Burst (Press G again at 100% Super): {superUlt.castName}
                  </div>
                  <p className="mt-1 text-slate-300">{superUlt.summary}</p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2">
                {inspectedMoves.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start gap-3 rounded-lg border border-slate-800/80 bg-slate-950/75 p-2.5"
                  >
                    <span
                      className="font-mono-tabular mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-bold text-slate-950"
                      style={{ backgroundColor: m.color }}
                    >
                      {m.key}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold text-white">
                          {m.name}
                          {m.tag ? <span className="ml-2 text-[11px] font-bold text-sky-300">{m.tag}</span> : null}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-400 whitespace-nowrap">
                          {m.damage} DMG · {m.cooldown}s
                          {m.unblockable ? ' · UNBLOCKABLE' : m.guardBreak ? ' · GB' : ''}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{m.summary}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Combo Route:
                </span>{' '}
                <span className="text-slate-300">{activeChar.comboExample}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartMatch}
              className="font-display flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-2xl font-extrabold tracking-wide text-slate-950 transition-transform hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
              style={
                christmasOn
                  ? {
                      background: 'linear-gradient(90deg, #dc2626 0%, #ef4444 45%, #f59e0b 100%)',
                      color: '#ffffff',
                      boxShadow: '0 12px 32px -8px rgba(220, 38, 38, 0.55)',
                    }
                  : {
                      backgroundColor: activeChar.primaryColor,
                      boxShadow: `0 12px 30px -8px ${activeChar.glowColor}`,
                    }
              }
            >
              {mode === 'boss-rush'
                ? 'START 8-WAVE BOSS RUSH'
                : mode === 'local-2p'
                ? 'START 2-PLAYER FIGHT'
                : mode === 'tag-2v2'
                ? 'START 2v2 TAG-TEAM BATTLE'
                : mode === 'ranked'
                ? 'START RANKED 2D MATCH'
                : 'ENTER 2D SHIBUYA ARENA'}
            </button>
          </div>
        </div>
      </div>
      {showAdvent && isChristmasWeek && (
        <AdventCalendarModal
          economy={economy}
          claimedDays={claimedAdventDays}
          onClaimDay={(reward, nextEconomy) => {
            if (!isChristmasWeekActive()) {
              setShowAdvent(false);
              return;
            }
            const nextDays = markAdventDayClaimed(reward.day);
            setClaimedAdventDays(nextDays);
            onUpdateEconomy?.(nextEconomy);
          }}
          onClose={() => setShowAdvent(false)}
        />
      )}
    </div>
  );
}
