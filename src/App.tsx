import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Volume2, VolumeX, Pause, Play, RotateCcw, Users, BookOpen, Zap, X, Gamepad2, Swords, Music, Crown } from 'lucide-react';
import { AdminGiftModal } from './components/AdminGiftModal';
import { CharacterSelect } from './components/CharacterSelect';
import { CreatorStudioModal } from './components/CreatorStudioModal';
import { FighterPortrait } from './components/FighterPortrait';
import { GachaSpinModal } from './components/GachaSpinModal';
import { HotbarHUD } from './components/HotbarHUD';
import { InGameSignInModal, SignInTab } from './components/InGameSignInModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PauseMenuModal } from './components/PauseMenuModal';
import { RankedModal } from './components/RankedModal';
import { SuperUltCinematic, SuperUltCinematicData } from './components/SuperUltCinematic';
import { BeatReactiveOverlay } from './components/BeatReactiveOverlay';
import { DynamicJoystick, JoystickVector } from './components/DynamicJoystick';
import { auth } from './firebase';
import { soundEngine } from './game/audio';
import {
  deleteCustomFighterFromCloud,
  resolveRedirectSignIn,
  saveCustomFighterToCloud,
  saveProgressToCloud,
  signOutAccount,
  syncProgressOnSignIn,
} from './game/cloudSync';
import {
  EconomyState,
  applyGiftedAdmin,
  applyOwnerPrivilege,
  applyRankedOutcome,
  getCosmeticById,
  getRankTier,
  isFighterUnlocked,
  isOwnerEmail,
  loadEconomyState,
  saveEconomyState,
} from './game/economy';
import { HypeTrackId, hypeMusic } from './game/hypeMusic';
import {
  BOSS_RUSH_LADDER,
  DEFAULT_PROGRESS_STATS,
  PlayerProgressStats,
  getActiveTitle,
  getUnlockedTitles,
} from './game/progression';
import { SuperUltStyle } from './game/superUltimates';
import { ARENA_BG_PATH, CHARACTER_LIST, CHARACTERS, MAHORAGA_MOVES } from './game/characters';
import {
  CustomCharacterDef,
  CustomMapDef,
  buildCustomCharacterConfig,
  buildCustomSuperUltConfig,
  loadCustomFighters,
  loadCustomMaps,
  saveCustomFighters,
  saveCustomMaps,
} from './game/customStore';
import { SUPER_ULTIMATES, getSuperAwakenedMoves } from './game/superUltimates';
import { ARENA_HEIGHT, ARENA_WIDTH, GameEngine, InputFlags } from './game/engine';
import { renderArena } from './game/renderer';
import { Arena3DView } from './game3d/Arena3DView';
import { BloxFruitsView } from './game3d/BloxFruitsView';
import { DragonBallKiView } from './game3d/DragonBallKiView';
import { SoloLevelingView } from './components/SoloLevelingView';
import { DemonSlayerView } from './components/DemonSlayerView';
import { TowerDefenseView } from './components/TowerDefenseView';
import { ShinobiVillageView } from './components/ShinobiVillageView';
import { BleachSoulView } from './components/BleachSoulView';
import { GrandLineView } from './components/GrandLineView';
import { MyHeroGauntletView } from './components/MyHeroGauntletView';
import { AIAssistantModal } from './components/AIAssistantModal';
import { StoryModeModal } from './components/StoryModeModal';
import { WatchJjkModal } from './components/WatchJjkModal';
import {
  STORY_CHAPTERS,
  StoryChapter,
  StoryProgress,
  loadStoryProgress,
  saveStoryProgress,
} from './game/storyData';
import { MiniGamesView } from './components/MiniGamesView';
import { MiniGameId } from './components/minigames/scores';
import { GameWorldsModal } from './components/GameWorldsModal';
import { setArcadeMuted } from './game/synthSfx';
import { JoinRoomMode } from './game3d/netTypes';
import { AIDifficulty, CharacterId, GameMode, GameScreenState, HudSnapshot } from './game/types';

const STORAGE_KEY_STATS = 'shibuya_shenanigans_stats_v1';

function loadStats(): PlayerProgressStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATS);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bestCombo: Number(parsed.bestCombo) || 0,
        winsCount: Number(parsed.winsCount) || 0,
        winStreak: Number(parsed.winStreak) || 0,
        bestStreak: Number(parsed.bestStreak) || 0,
        bossRushBestWave: Number(parsed.bossRushBestWave) || 0,
        bossRushClears: Number(parsed.bossRushClears) || 0,
        activeTitleId: typeof parsed.activeTitleId === 'string' ? parsed.activeTitleId : 'rookie',
        rankedChampionUnlocked: Boolean(parsed.rankedChampionUnlocked),
        ownerAdmin: Boolean(parsed.ownerAdmin),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_PROGRESS_STATS };
}

function emptyInput(): InputFlags {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    block: false,
    jumpPressed: false,
    m1Pressed: false,
    dashPressed: false,
    specialPressed: false,
    awakenPressed: false,
    movePressed: [false, false, false, false],
    moveHeld: [false, false, false, false],
  };
}

export default function App() {
  const [screen, setScreen] = useState<GameScreenState>('TITLE_MENU');
  const [p1Char, setP1Char] = useState<CharacterId>('yuji');
  const [p2Char, setP2Char] = useState<CharacterId>('sukuna');
  const [mode, setMode] = useState<GameMode>('vs-ai');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('casual');
  const [muted, setMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.55);
  const [musicTrack, setMusicTrack] = useState<HypeTrackId>('shibuya');
  const [bossRushWave, setBossRushWave] = useState(1);
  const [koBanner, setKoBanner] = useState<{ text: string; sub?: string; color: string } | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [economy, setEconomy] = useState<EconomyState>(() => loadEconomyState());
  const economyRef = useRef<EconomyState>(economy);
  economyRef.current = economy;
  const [showGacha, setShowGacha] = useState(false);
  const [gachaTab, setGachaTab] = useState<'spin' | 'shop' | 'locker'>('spin');
  const [showRanked, setShowRanked] = useState(false);
  const [isRanked3D, setIsRanked3D] = useState(false);
  const [partnerChar, setPartnerChar] = useState<CharacterId>('yuji');
  const [tagActiveSlot, setTagActiveSlot] = useState<'lead' | 'partner'>('lead');
  const [partnerHpUi, setPartnerHpUi] = useState(1000);
  const [swapCdUi, setSwapCdUi] = useState(0);
  const [assistCdUi, setAssistCdUi] = useState(0);
  const [lastReward, setLastReward] = useState<{
    coins: number;
    eloDelta?: number;
    unlockedChampion?: boolean;
    reason?: string;
  } | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [authError, setAuthError] = useState<string | null>(null);
  const [showSignIn, setShowSignIn] = useState(false);
  const [signInInitialTab, setSignInInitialTab] = useState<SignInTab>('account');
  const [showOwnerTab, setShowOwnerTab] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [showAdminGifts, setShowAdminGifts] = useState(false);
  const [superUltCine, setSuperUltCine] = useState<SuperUltCinematicData | null>(null);
  const handleSuperUltComplete = useCallback(() => setSuperUltCine(null), []);
  const lastSuperUltIdRef = useRef(0);
  const [showMoveList, setShowMoveList] = useState(false);
  const [showWorlds, setShowWorlds] = useState(false);
  const [showWatchJjk, setShowWatchJjk] = useState(false);
  const [showStory, setShowStory] = useState(false);
  const [storyInitialChapterId, setStoryInitialChapterId] = useState<string | null>(null);
  const [storyProgress, setStoryProgress] = useState<StoryProgress>(() => loadStoryProgress());
  const [activeStoryChapter, setActiveStoryChapter] = useState<StoryChapter | null>(null);
  const activeStoryChapterRef = useRef<StoryChapter | null>(null);
  const storyProgressRef = useRef<StoryProgress>(storyProgress);
  useEffect(() => {
    storyProgressRef.current = storyProgress;
  }, [storyProgress]);
  const [aiState, setAiState] = useState<{ open: boolean; mode: 'build' | 'coach' }>({ open: false, mode: 'build' });
  const [initialMiniGame, setInitialMiniGame] = useState<MiniGameId | null>(null);
  const [initialMiniRoom, setInitialMiniRoom] = useState<string | null>(null);
  const [showTouchControls, setShowTouchControls] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900 : false
  );
  const [stats, setStats] = useState<PlayerProgressStats>(() => loadStats());
  const [customFighters, setCustomFighters] = useState<CustomCharacterDef[]>(() => loadCustomFighters());
  const [customMaps, setCustomMaps] = useState<CustomMapDef[]>(() => loadCustomMaps());
  const [selectedCustomP1Id, setSelectedCustomP1Id] = useState<string | null>(null);
  const [selectedCustomP2Id, setSelectedCustomP2Id] = useState<string | null>(null);
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [creatorState, setCreatorState] = useState<{
    open: boolean;
    tab: 'character' | 'moves' | 'ult' | 'domain' | 'maps';
    fighterId: string | null;
  }>({ open: false, tab: 'character', fighterId: null });
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('shibuya_player_name') || `Sorcerer${Math.floor(10 + Math.random() * 89)}`;
    } catch {
      return 'Sorcerer';
    }
  });
  const [server3D, setServer3D] = useState<{
    kind: JoinRoomMode;
    roomCode?: string;
    createPrivate?: boolean;
  } | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const room = params.get('room')?.trim();
      const mg = params.get('minigame')?.trim();
      if (room && !mg) {
        return { kind: 'auto', roomCode: room.toUpperCase(), createPrivate: false };
      }
    }
    return null;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const mg = params.get('minigame')?.trim();
    const room = params.get('room')?.trim();
    if (mg && (mg === 'shubua_shooting' || mg === 'bey_reyvles' || mg === 'blue_lock')) {
      setInitialMiniGame(mg as MiniGameId);
      if (room) setInitialMiniRoom(room.toUpperCase());
      setScreen('PLAYING_MINIGAMES');
      return;
    }
    if (server3D && room) {
      setScreen('PLAYING_3D');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChangePlayerName = useCallback((name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem('shibuya_player_name', name);
    } catch {
      // ignore
    }
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const keysDownRef = useRef<Set<string>>(new Set());
  const p1QueuedRef = useRef<InputFlags>(emptyInput());
  const p2QueuedRef = useRef<InputFlags>(emptyInput());
  const p1BlockHeldRef = useRef(false);
  const p1BlackHoleHeldRef = useRef(false);
  const p1HGuardUntilRef = useRef(0);
  const p1MoveHeldRef = useRef<[boolean, boolean, boolean, boolean]>([false, false, false, false]);
  const p1TouchLeftRef = useRef(false);
  const p1TouchRightRef = useRef(false);
  const p1JoystickRef = useRef<JoystickVector>({ x: 0, y: 0 });
  const p1JoyJumpLatchedRef = useRef(false);
  const winRecordedRef = useRef(false);
  const tagLeadCharRef = useRef<CharacterId>('yuji');
  const tagPartnerCharRef = useRef<CharacterId>('yuji');
  const tagSlotRef = useRef<'lead' | 'partner'>('lead');
  const partnerHpRef = useRef(1000);
  const swapCooldownRef = useRef(0);
  const assistCooldownRef = useRef(0);

  const updateEconomy = useCallback((next: EconomyState) => {
    economyRef.current = next;
    setEconomy(next);
    saveEconomyState(next);
  }, []);

  const awardCoins = useCallback(
    (amount: number) => {
      const cur = economyRef.current;
      const next: EconomyState = { ...cur, coins: Math.max(0, cur.coins + Math.round(amount)) };
      updateEconomy(next);
    },
    [updateEconomy]
  );

  const triggerTagSwap = useCallback(
    (autoRescue = false) => {
      if (mode !== 'tag-2v2') return;
      const engine = engineRef.current;
      if (!engine || engine.winner) return;
      if (!autoRescue && swapCooldownRef.current > 0) return;
      if (partnerHpRef.current <= 0) return;
      const outgoingHp = autoRescue ? 0 : Math.max(1, Math.round(engine.p1.hp));
      const nextSlot = tagSlotRef.current === 'lead' ? 'partner' : 'lead';
      const nextChar = nextSlot === 'lead' ? tagLeadCharRef.current : tagPartnerCharRef.current;
      const incomingHp = partnerHpRef.current;
      partnerHpRef.current = outgoingHp;
      tagSlotRef.current = nextSlot;
      setTagActiveSlot(nextSlot);
      setPartnerHpUi(outgoingHp);
      swapCooldownRef.current = autoRescue ? 4.0 : 2.5;
      setSwapCdUi(swapCooldownRef.current);
      setP1Char(nextChar);
      engine.tagSwapP1(nextChar, incomingHp, autoRescue);
    },
    [mode]
  );

  const triggerTagAssist = useCallback(() => {
    if (mode !== 'tag-2v2') return;
    const engine = engineRef.current;
    if (!engine || engine.winner) return;
    if (assistCooldownRef.current > 0 || partnerHpRef.current <= 0) return;
    const benchChar = tagSlotRef.current === 'lead' ? tagPartnerCharRef.current : tagLeadCharRef.current;
    assistCooldownRef.current = 5.5;
    setAssistCdUi(5.5);
    engine.triggerTagAssistP1(benchChar);
  }, [mode]);

  useEffect(() => {
    const img = new Image();
    img.src = ARENA_BG_PATH;
    bgImageRef.current = img;
  }, []);

  const saveStats = useCallback(
    (next: PlayerProgressStats) => {
      setStats(next);
      try {
        localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(next));
      } catch {
        // ignore
      }
      if (cloudUser) {
        setSyncStatus('syncing');
        void saveProgressToCloud(cloudUser, next, playerName, p1Char)
          .then(() => setSyncStatus('synced'))
          .catch(() => setSyncStatus('error'));
      }
    },
    [cloudUser, playerName, p1Char]
  );

  // Firebase Auth listener & automatic initial cross-device merge
  useEffect(() => {
    void resolveRedirectSignIn();
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isOwnerDevPreview =
      host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1';
    if (isOwnerDevPreview) {
      const elevated = applyOwnerPrivilege(
        economyRef.current,
        CHARACTER_LIST.map((c) => c.id)
      );
      updateEconomy(elevated);
      setStats((prev) => {
        const next: PlayerProgressStats = {
          ...prev,
          ownerAdmin: true,
          rankedChampionUnlocked: true,
          activeTitleId: 'owner-admin',
        };
        try {
          localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }

    const unsub = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      if (!user) {
        setSyncStatus('idle');
        return;
      }
      const ownerSignedIn = isOwnerEmail(user.email) || isOwnerDevPreview;
      if (ownerSignedIn) {
        const elevated = applyOwnerPrivilege(
          economyRef.current,
          CHARACTER_LIST.map((c) => c.id)
        );
        updateEconomy(elevated);
      }
      setSyncStatus('syncing');
      void syncProgressOnSignIn(user, loadStats(), loadCustomFighters(), playerName, p1Char)
        .then(({ stats: merged, customFighters: mergedFighters }) => {
          const finalStats: PlayerProgressStats = ownerSignedIn
            ? {
                ...merged,
                ownerAdmin: true,
                rankedChampionUnlocked: true,
                activeTitleId: 'owner-admin',
              }
            : merged;
          setStats(finalStats);
          setCustomFighters(mergedFighters);
          try {
            localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(finalStats));
          } catch {
            // ignore
          }
          saveCustomFighters(mergedFighters);
          setSyncStatus('synced');
        })
        .catch(() => setSyncStatus('error'));
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isOwnerDevPreview =
    typeof window !== 'undefined' &&
    (window.location.hostname.startsWith('ais-dev-') ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');
  const isOwnerMode = Boolean(adminToken) || isOwnerEmail(cloudUser?.email) || isOwnerDevPreview;

  const openSignInModal = useCallback((initialTab: SignInTab = 'account', revealOwner = false) => {
    setAuthError(null);
    setShowOwnerTab(revealOwner);
    setSignInInitialTab(revealOwner ? initialTab : initialTab === 'owner' ? 'account' : initialTab);
    setShowSignIn(true);
  }, []);

  // Discreet owner-only access: Ctrl+Shift+O or ?owner=1 URL param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('owner') === '1') {
      params.delete('owner');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      openSignInModal('owner', true);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        openSignInModal('owner', true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openSignInModal]);

  const handleOwnerAuthenticated = useCallback((token: string) => {
    setAdminToken(token);
    setAuthError(null);
    const elevated = applyOwnerPrivilege(
      economyRef.current,
      CHARACTER_LIST.map((c) => c.id)
    );
    updateEconomy(elevated);
    setStats((prev) => {
      const next: PlayerProgressStats = {
        ...prev,
        ownerAdmin: true,
        rankedChampionUnlocked: true,
        activeTitleId: 'owner-admin',
      };
      try {
        localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setSelectedCustomP1Id(null);
    setP1Char('admin');
  }, [updateEconomy]);

  const handleGiftRedeemed = useCallback((bonusCoins: number) => {
    const nextEcon = applyGiftedAdmin(economyRef.current, bonusCoins);
    updateEconomy(nextEcon);
    setStats((prev) => {
      const next: PlayerProgressStats = {
        ...prev,
        giftedAdmin: true,
        activeTitleId: prev.ownerAdmin ? prev.activeTitleId : 'gifted-admin',
      };
      try {
        localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setSelectedCustomP1Id(null);
    setP1Char('admin');
  }, [updateEconomy]);

  const handleCloudSignOut = useCallback(async () => {
    try {
      await signOutAccount();
      setCloudUser(null);
      setSyncStatus('idle');
    } catch {
      setSyncStatus('error');
    }
  }, []);

  const handleManualSync = useCallback(() => {
    if (!cloudUser) return;
    setSyncStatus('syncing');
    void syncProgressOnSignIn(cloudUser, stats, customFighters, playerName, p1Char)
      .then(({ stats: merged, customFighters: mergedFighters }) => {
        setStats(merged);
        setCustomFighters(mergedFighters);
        saveCustomFighters(mergedFighters);
        try {
          localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(merged));
        } catch {
          // ignore
        }
        setSyncStatus('synced');
      })
      .catch(() => setSyncStatus('error'));
  }, [cloudUser, stats, customFighters, playerName, p1Char]);

  const cycleTitle = useCallback(() => {
    const unlocked = getUnlockedTitles(stats);
    if (unlocked.length <= 1) return;
    const curIdx = unlocked.findIndex((t) => t.id === (stats.activeTitleId ?? unlocked[0].id));
    const nextTitle = unlocked[(curIdx + 1) % unlocked.length];
    saveStats({ ...stats, activeTitleId: nextTitle.id });
  }, [stats, saveStats]);

  // Sync hypeMusic mute & volume without restarting the active song
  useEffect(() => {
    hypeMusic.setMuted(musicMuted);
    hypeMusic.setVolume(musicVolume);
    if (!musicMuted) hypeMusic.unlock();
  }, [musicMuted, musicVolume]);

  // Sync hypeMusic with 2D arena lifecycle
  useEffect(() => {
    if (screen === 'PLAYING' || screen === 'PAUSED') {
      hypeMusic.unlock();
      if (hypeMusic.getCustomAudioName()) {
        hypeMusic.startCustom();
      } else {
        hypeMusic.startSynth(musicTrack);
      }
    } else if (screen !== 'PLAYING_3D' && screen !== 'PLAYING_MINIGAMES') {
      hypeMusic.stop();
    }
  }, [screen, musicTrack]);

  const startMatch = useCallback(
    (
      char1 = p1Char,
      char2 = p2Char,
      gMode = mode,
      diff = difficulty,
      overrideCustomP1?: CustomCharacterDef | null,
      overrideCustomMap?: CustomMapDef | null,
      waveOverride?: number,
      storyChapter?: StoryChapter | null
    ) => {
      activeStoryChapterRef.current = storyChapter ?? null;
      setActiveStoryChapter(storyChapter ?? null);
      const isStory = Boolean(storyChapter);
      const targetWave = gMode === 'boss-rush' && !isStory ? waveOverride ?? 1 : 1;
      const rushStage =
        gMode === 'boss-rush' && !isStory
          ? BOSS_RUSH_LADDER[Math.min(BOSS_RUSH_LADDER.length - 1, targetWave - 1)]
          : null;
      if (gMode === 'boss-rush' && !isStory) {
        setBossRushWave(targetWave);
      }
      const customP1 = isStory
        ? null
        : overrideCustomP1 !== undefined
        ? overrideCustomP1
        : selectedCustomP1Id
        ? customFighters.find((f) => f.id === selectedCustomP1Id) ?? null
        : null;
      const safeChar1: CharacterId = storyChapter
        ? storyChapter.playerChar
        : customP1
        ? customP1.baseTemplateId
        : isFighterUnlocked(economyRef.current, char1)
        ? char1
        : 'yuji';
      if (!isStory && !customP1 && safeChar1 !== char1) {
        setP1Char(safeChar1);
      }
      const rankTier = !isStory && gMode === 'ranked' ? getRankTier(economyRef.current.rankedElo2d) : null;
      const rankedOpponents: CharacterId[] = ['sukuna', 'gojo', 'toji', 'yuta', 'goku', 'naruto', 'ichigo', 'kashimo', 'mahito', 'megumi'];
      const rankedOpp = rankedOpponents[Math.floor(Math.random() * rankedOpponents.length)];
      const customP2 =
        isStory || gMode === 'boss-rush' || gMode === 'ranked'
          ? null
          : selectedCustomP2Id
          ? customFighters.find((f) => f.id === selectedCustomP2Id) ?? null
          : null;
      const customMap =
        isStory
          ? null
          : overrideCustomMap !== undefined
          ? overrideCustomMap
          : selectedMapId
          ? customMaps.find((m) => m.id === selectedMapId) ?? null
          : null;
      const effChar1 = safeChar1;
      const effChar2 = storyChapter
        ? storyChapter.opponentChar
        : rushStage
        ? rushStage.opponent
        : gMode === 'ranked'
        ? rankedOpp
        : customP2
        ? customP2.baseTemplateId
        : char2;
      const effDiff = storyChapter
        ? storyChapter.difficulty
        : rushStage
        ? rushStage.difficulty
        : rankTier
        ? rankTier.aiDiff
        : diff;
      if (storyChapter) {
        setP1Char(storyChapter.playerChar);
        setP2Char(storyChapter.opponentChar);
        setSelectedCustomP1Id(null);
        setSelectedCustomP2Id(null);
        setMode('vs-ai');
      } else if (rushStage) {
        setP2Char(rushStage.opponent);
        setSelectedCustomP2Id(null);
      } else if (gMode === 'ranked') {
        setP2Char(rankedOpp);
        setSelectedCustomP2Id(null);
      }
      if (!isStory && customP1) {
        setSelectedCustomP1Id(customP1.id);
        setP1Char(customP1.baseTemplateId);
      }
      if (!isStory && customMap) {
        setSelectedMapId(customMap.id);
      }
      // Initialize Tag-Team 2v2 squad slots
      const safePartner: CharacterId =
        partnerChar !== effChar1 && isFighterUnlocked(economyRef.current, partnerChar)
          ? partnerChar
          : 'yuji';
      tagLeadCharRef.current = effChar1;
      tagPartnerCharRef.current = safePartner;
      tagSlotRef.current = 'lead';
      partnerHpRef.current = 1000;
      swapCooldownRef.current = 0;
      assistCooldownRef.current = 0;
      setTagActiveSlot('lead');
      setPartnerHpUi(1000);
      setSwapCdUi(0);
      setAssistCdUi(0);
      setLastReward(null);

      const engine = new GameEngine(effChar1, effChar2, gMode, effDiff, {
        customP1,
        customP2,
        customMap,
      });
      engineRef.current = engine;
      winRecordedRef.current = false;
      lastSuperUltIdRef.current = 0;
      setSuperUltCine(null);
      setKoBanner(null);
      p1QueuedRef.current = emptyInput();
      p2QueuedRef.current = emptyInput();
      p1BlockHeldRef.current = false;
      p1BlackHoleHeldRef.current = false;
      p1HGuardUntilRef.current = 0;
      p1MoveHeldRef.current = [false, false, false, false];
      p1TouchLeftRef.current = false;
      p1TouchRightRef.current = false;
      setHud(engine.getHudSnapshot());
      setShowMoveList(false);
      setCreatorState((s) => ({ ...s, open: false }));
      setScreen('PLAYING');
    },
    [p1Char, p2Char, partnerChar, mode, difficulty, customFighters, customMaps, selectedCustomP1Id, selectedCustomP2Id, selectedMapId]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) && screen === 'PLAYING') {
        e.preventDefault();
      }

      if (code === 'Escape' && (screen === 'PLAYING' || screen === 'PAUSED')) {
        setScreen((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
        return;
      }

      if (screen !== 'PLAYING') return;

      const isRepeat = keysDownRef.current.has(code);
      keysDownRef.current.add(code);
      if (code === 'KeyH' && mode !== 'local-2p') {
        p1HGuardUntilRef.current = performance.now() + 450;
      }

      if (!isRepeat) {
        const q1 = p1QueuedRef.current;
        const q2 = p2QueuedRef.current;

        // RIGHT SIDE (P1): W A S D move (W jump), 1 2 3 4 moves, Z punch, X block, C special, Q dash, G ult
        if (code === 'KeyW' || code === 'Space') q1.jumpPressed = true;
        if (code === 'KeyZ' || (mode !== 'local-2p' && code === 'KeyJ')) q1.m1Pressed = true;
        if (code === 'KeyQ') q1.dashPressed = true;
        if (code === 'KeyC' || code === 'KeyR') q1.specialPressed = true;
        if (code === 'KeyG') q1.awakenPressed = true;
        if (code === 'KeyT') q1.emotePressed = true;
        if (code === 'KeyE' && mode === 'tag-2v2') triggerTagSwap(false);
        if (code === 'KeyV') {
          if (mode === 'tag-2v2') triggerTagAssist();
          else engineRef.current?.cycleForm('p1');
        }
        if (code === 'Digit1') q1.movePressed[0] = true;
        if (code === 'Digit2') q1.movePressed[1] = true;
        if (code === 'Digit3') q1.movePressed[2] = true;
        if (code === 'Digit4') q1.movePressed[3] = true;

        if (code === 'ArrowUp' && mode !== 'local-2p') {
          q1.jumpPressed = true;
        }

        // LEFT SIDE (P2 in local-2p): M J K L move (K/I jump), 0 9 8 7 moves, N punch, B block, Comma special, U ult, H dash
        if (mode === 'local-2p') {
          if (code === 'KeyK' || code === 'KeyI' || code === 'ArrowUp') q2.jumpPressed = true;
          if (code === 'KeyN' || code === 'Enter' || code === 'Numpad0') q2.m1Pressed = true;
          if (code === 'KeyH' || code === 'Slash' || code === 'NumpadDecimal') q2.dashPressed = true;
          if (code === 'Comma' || code === 'BracketRight' || code === 'Numpad5') q2.specialPressed = true;
          if (code === 'KeyU' || code === 'Backslash' || code === 'Numpad6') q2.awakenPressed = true;
          if (code === 'NumpadAdd') q2.emotePressed = true;
          if (code === 'Digit0' || code === 'Numpad1') q2.movePressed[0] = true;
          if (code === 'Digit9' || code === 'Numpad2') q2.movePressed[1] = true;
          if (code === 'Digit8' || code === 'Numpad3') q2.movePressed[2] = true;
          if (code === 'Digit7' || code === 'Numpad4') q2.movePressed[3] = true;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysDownRef.current.clear();
      p1BlockHeldRef.current = false;
      p1BlackHoleHeldRef.current = false;
      p1MoveHeldRef.current = [false, false, false, false];
      p1TouchLeftRef.current = false;
      p1TouchRightRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen, mode, triggerTagSwap, triggerTagAssist]);

  useEffect(() => {
    if (screen !== 'PLAYING' && screen !== 'PAUSED' && screen !== 'GAME_OVER') return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const engine = engineRef.current;
      const canvas = canvasRef.current;
      if (engine && canvas) {
        if (screen === 'PLAYING') {
          const keys = keysDownRef.current;
          const q1 = p1QueuedRef.current;
          const p1Input: InputFlags = {
            left: keys.has('KeyA') || p1TouchLeftRef.current || p1JoystickRef.current.x < -0.22 || (mode !== 'local-2p' && keys.has('ArrowLeft')),
            right: keys.has('KeyD') || p1TouchRightRef.current || p1JoystickRef.current.x > 0.22 || (mode !== 'local-2p' && keys.has('ArrowRight')),
            up: keys.has('KeyW') || p1JoystickRef.current.y < -0.48 || (mode !== 'local-2p' && keys.has('ArrowUp')),
            down: keys.has('KeyS') || p1JoystickRef.current.y > 0.48 || (mode !== 'local-2p' && keys.has('ArrowDown')),
            block: keys.has('KeyX') || keys.has('KeyF') || keys.has('ShiftLeft') || p1BlockHeldRef.current,
            blackHoleHeld: (mode !== 'local-2p' && keys.has('KeyH')) || p1BlackHoleHeldRef.current,
            hInvuln:
              (mode !== 'local-2p' && keys.has('KeyH')) ||
              p1BlackHoleHeldRef.current ||
              performance.now() < p1HGuardUntilRef.current,
            jumpPressed: q1.jumpPressed,
            m1Pressed: q1.m1Pressed,
            dashPressed: q1.dashPressed,
            specialPressed: q1.specialPressed,
            awakenPressed: q1.awakenPressed,
            emotePressed: q1.emotePressed,
            movePressed: [...q1.movePressed] as [boolean, boolean, boolean, boolean],
            moveHeld: [
              keys.has('Digit1') || p1MoveHeldRef.current[0],
              keys.has('Digit2') || p1MoveHeldRef.current[1],
              keys.has('Digit3') || p1MoveHeldRef.current[2],
              keys.has('Digit4') || p1MoveHeldRef.current[3],
            ],
          };

          const q2 = p2QueuedRef.current;
          const p2Input: InputFlags = {
            left: keys.has('KeyJ') || keys.has('ArrowLeft'),
            right: keys.has('KeyL') || keys.has('ArrowRight'),
            up: keys.has('KeyK') || keys.has('KeyI') || keys.has('ArrowUp'),
            down: keys.has('KeyM') || keys.has('ArrowDown'),
            block: keys.has('KeyB') || keys.has('ShiftRight') || keys.has('Period'),
            jumpPressed: q2.jumpPressed,
            m1Pressed: q2.m1Pressed,
            dashPressed: q2.dashPressed,
            specialPressed: q2.specialPressed,
            awakenPressed: q2.awakenPressed,
            emotePressed: q2.emotePressed,
            movePressed: [...q2.movePressed] as [boolean, boolean, boolean, boolean],
            moveHeld: [
              keys.has('Digit0') || keys.has('Numpad1'),
              keys.has('Digit9') || keys.has('Numpad2'),
              keys.has('Digit8') || keys.has('Numpad3'),
              keys.has('Digit7') || keys.has('Numpad4'),
            ],
          };

          p1QueuedRef.current = emptyInput();
          p2QueuedRef.current = emptyInput();

          if (mode === 'tag-2v2') {
            if (swapCooldownRef.current > 0) swapCooldownRef.current = Math.max(0, swapCooldownRef.current - dt);
            if (assistCooldownRef.current > 0) assistCooldownRef.current = Math.max(0, assistCooldownRef.current - dt);
          }

          engine.update(dt, p1Input, p2Input);

          // Auto-tag in surviving partner if lead hits 0 HP in Tag-Team 2v2!
          if (mode === 'tag-2v2' && engine.winner === 'p2' && engine.p1.hp <= 0 && partnerHpRef.current > 0) {
            engine.winner = null;
            triggerTagSwap(true);
          }

          if (engine.winner && !winRecordedRef.current) {
            winRecordedRef.current = true;
            const p1Won = engine.winner === 'p1';
            const storyChap = activeStoryChapterRef.current;
            const isRush = !storyChap && mode === 'boss-rush';
            const isRanked = !storyChap && mode === 'ranked';
            const clearedAll = isRush && p1Won && bossRushWave >= BOSS_RUSH_LADDER.length;
            const nextStreak = p1Won ? stats.winStreak + 1 : 0;

            let coinsEarned = 0;
            let eloDelta: number | undefined;
            let unlockedChampionNow = false;
            let storyFirstClear = false;

            if (storyChap) {
              if (p1Won) {
                const cur = storyProgressRef.current;
                storyFirstClear = !cur.clearedIds.includes(storyChap.id);
                if (storyFirstClear) {
                  const nextStory: StoryProgress = {
                    ...cur,
                    clearedIds: [...cur.clearedIds, storyChap.id],
                  };
                  storyProgressRef.current = nextStory;
                  setStoryProgress(nextStory);
                  saveStoryProgress(nextStory);
                }
                coinsEarned = storyFirstClear ? storyChap.rewardCoins : Math.round(storyChap.rewardCoins * 0.35);
              } else {
                coinsEarned = 45;
              }
              awardCoins(coinsEarned);
            } else if (isRanked) {
              const out = applyRankedOutcome(economyRef.current, '2d', p1Won, nextStreak);
              updateEconomy(out.next);
              coinsEarned = out.coinsEarned;
              eloDelta = out.eloDelta;
              unlockedChampionNow = out.unlockedChampionNow;
            } else if (mode !== 'training') {
              coinsEarned = clearedAll
                ? 550
                : p1Won
                ? (isRush ? 150 + bossRushWave * 25 : 130) + Math.min(120, nextStreak * 20)
                : 45;
              awardCoins(coinsEarned);
            }

            setLastReward({
              coins: coinsEarned,
              eloDelta,
              unlockedChampion: unlockedChampionNow,
              reason: storyChap
                ? `Story CH ${storyChap.number}${storyFirstClear ? ' Cleared!' : ''}`
                : isRanked
                ? 'Ranked 2D'
                : isRush
                ? `Boss Rush W${bossRushWave}`
                : mode === 'tag-2v2'
                ? 'Tag 2v2'
                : 'Battle',
            });

            const nextStats: PlayerProgressStats = {
              ...stats,
              bestCombo: Math.max(stats.bestCombo, engine.bestCombo),
              winsCount: p1Won ? stats.winsCount + 1 : stats.winsCount,
              winStreak: nextStreak,
              bestStreak: Math.max(stats.bestStreak, nextStreak),
              bossRushBestWave: isRush && p1Won ? Math.max(stats.bossRushBestWave, bossRushWave) : stats.bossRushBestWave,
              bossRushClears: clearedAll ? stats.bossRushClears + 1 : stats.bossRushClears,
              rankedChampionUnlocked: stats.rankedChampionUnlocked || unlockedChampionNow,
            };
            saveStats(nextStats);
            const bannerText = unlockedChampionNow
              ? '#1 KING OF CURSES!'
              : storyChap && p1Won
              ? `CH ${storyChap.number} CLEARED!`
              : clearedAll
              ? 'CHAMPION!'
              : isRush && p1Won
              ? `WAVE ${bossRushWave} CLEARED!`
              : 'K.O.!';
            const bannerSub = unlockedChampionNow
              ? 'HEIAN SUKUNA + MEGUNA + TITLE + CUSTOM FIGHTER + 2,500 COINS!'
              : engine.winner === 'p1'
              ? `${CHARACTERS[engine.p1.characterId]?.name.toUpperCase() || 'P1'} WINS`
              : `${CHARACTERS[engine.p2.characterId]?.name.toUpperCase() || 'P2'} WINS`;
            setKoBanner({
              text: bannerText,
              sub: bannerSub,
              color: unlockedChampionNow ? '#f43f5e' : clearedAll ? '#facc15' : p1Won ? '#38bdf8' : '#f43f5e',
            });
            setTimeout(() => {
              setKoBanner(null);
              setScreen('GAME_OVER');
            }, 1350);
          } else if (engine.bestCombo > stats.bestCombo) {
            saveStats({ ...stats, bestCombo: engine.bestCombo });
          }
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderArena(ctx, engine, bgImageRef.current);
        }

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.075) {
          hudSyncAccum = 0;
          const snap = engine.getHudSnapshot();
          setHud(snap);
          if (mode === 'tag-2v2') {
            setSwapCdUi(swapCooldownRef.current);
            setAssistCdUi(assistCooldownRef.current);
          }
          if (snap.superUltEvent && snap.superUltEvent.id > lastSuperUltIdRef.current) {
            lastSuperUltIdRef.current = snap.superUltEvent.id;
            const ev = snap.superUltEvent;
            const c =
              ev.slot === 'p1'
                ? engine.getFighterConfig(engine.p1)
                : engine.getFighterConfig(engine.p2);
            setSuperUltCine({
              id: ev.id,
              character: c,
              title: ev.title,
              castName: ev.castName,
              voiceLine: ev.voiceLine,
              style: ev.style as SuperUltStyle,
              color: ev.color,
              accentColor: ev.accentColor,
            });
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, mode, bossRushWave, stats, saveStats, updateEconomy, awardCoins, triggerTagSwap]);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setArcadeMuted(next);
    setMuted(next);
  };

  if (screen === 'PLAYING_BLOX_FRUITS') {
    return (
      <BloxFruitsView
        onLeave={() => {
          setScreen('TITLE_MENU');
        }}
      />
    );
  }

  if (screen === 'PLAYING_DRAGON_BALL') {
    return <DragonBallKiView onExit={() => setScreen('TITLE_MENU')} />;
  }

  if (screen === 'PLAYING_SOLO_LEVELING') {
    return <SoloLevelingView onExit={() => setScreen('TITLE_MENU')} />;
  }

  if (screen === 'PLAYING_DEMON_SLAYER') {
    return <DemonSlayerView onExit={() => setScreen('TITLE_MENU')} />;
  }

  if (screen === 'PLAYING_TOWER_DEFENSE') {
    return (
      <TowerDefenseView
        customFighters={customFighters}
        onExit={() => setScreen('TITLE_MENU')}
      />
    );
  }

  if (screen === 'PLAYING_SHINOBI') {
    return <ShinobiVillageView onExit={() => setScreen('TITLE_MENU')} />;
  }

  if (screen === 'PLAYING_BLEACH') {
    return <BleachSoulView onExit={() => setScreen('TITLE_MENU')} />;
  }

  if (screen === 'PLAYING_GRAND_LINE') {
    return <GrandLineView onExit={() => setScreen('TITLE_MENU')} />;
  }

  if (screen === 'PLAYING_MY_HERO') {
    return <MyHeroGauntletView onExit={() => setScreen('TITLE_MENU')} />;
  }

  if (screen === 'PLAYING_MINIGAMES') {
    return (
      <MiniGamesView
        initialGame={initialMiniGame}
        initialRoomCode={initialMiniRoom}
        playerName={playerName.trim() || 'Player'}
        onExit={() => {
          setInitialMiniGame(null);
          setInitialMiniRoom(null);
          setScreen('TITLE_MENU');
        }}
      />
    );
  }

  if (screen === 'PLAYING_3D' && server3D) {
    return (
      <Arena3DView
        initialCharacter={isFighterUnlocked(economy, p1Char) ? p1Char : 'yuji'}
        initialCustomId={selectedCustomP1Id}
        customFighters={customFighters}
        playerName={playerName.trim() || 'Sorcerer'}
        serverKind={server3D.kind}
        roomCode={server3D.roomCode}
        createPrivate={server3D.createPrivate}
        isRanked3D={isRanked3D}
        economy={economy}
        onChangeEconomy={updateEconomy}
        isOwnerMode={isOwnerMode}
        onAwardCoins={(amount) => awardCoins(amount)}
        onRanked3DResult={(won) => {
          const out = applyRankedOutcome(economyRef.current, '3d', won, stats.winStreak);
          updateEconomy(out.next);
          if (out.unlockedChampionNow) {
            saveStats({ ...stats, rankedChampionUnlocked: true });
          }
        }}
        onOpenCreator={() => {
          setIsRanked3D(false);
          setServer3D(null);
          setScreen('TITLE_MENU');
          setCreatorState({ open: true, tab: 'moves', fighterId: selectedCustomP1Id });
        }}
        onExit={() => {
          setIsRanked3D(false);
          setServer3D(null);
          setScreen('TITLE_MENU');
          if (typeof window !== 'undefined' && window.location.search) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }}
      />
    );
  }

  const handleSaveCustomFighter = (def: CustomCharacterDef, equipP1 = false) => {
    const exists = customFighters.some((f) => f.id === def.id);
    const next = exists ? customFighters.map((f) => (f.id === def.id ? def : f)) : [def, ...customFighters];
    setCustomFighters(next);
    saveCustomFighters(next);
    if (cloudUser) {
      void saveCustomFighterToCloud(cloudUser, def).catch(() => {});
    }
    if (equipP1) {
      setSelectedCustomP1Id(def.id);
      setP1Char(def.baseTemplateId);
    }
    return next;
  };

  const handleDeleteCustomFighter = (id: string) => {
    const next = customFighters.filter((f) => f.id !== id);
    setCustomFighters(next);
    saveCustomFighters(next);
    if (cloudUser) {
      void deleteCustomFighterFromCloud(cloudUser, id).catch(() => {});
    }
    if (selectedCustomP1Id === id) setSelectedCustomP1Id(null);
    if (selectedCustomP2Id === id) setSelectedCustomP2Id(null);
  };

  const handleSaveCustomMap = (map: CustomMapDef, equip = false) => {
    const exists = customMaps.some((m) => m.id === map.id);
    const next = exists ? customMaps.map((m) => (m.id === map.id ? map : m)) : [map, ...customMaps];
    setCustomMaps(next);
    saveCustomMaps(next);
    if (equip) setSelectedMapId(map.id);
    return next;
  };

  const handleDeleteCustomMap = (id: string) => {
    const next = customMaps.filter((m) => m.id !== id);
    setCustomMaps(next);
    saveCustomMaps(next);
    if (selectedMapId === id) setSelectedMapId(null);
  };

  if (screen === 'TITLE_MENU') {
    return (
      <>
        <CharacterSelect
          selectedP1={p1Char}
          selectedP2={p2Char}
          customFighters={customFighters}
          customMaps={customMaps}
          selectedCustomP1Id={selectedCustomP1Id}
          selectedCustomP2Id={selectedCustomP2Id}
          selectedMapId={selectedMapId}
          mode={mode}
          difficulty={difficulty}
          bestCombo={stats.bestCombo}
          winsCount={stats.winsCount}
          winStreak={stats.winStreak}
          bossRushBestWave={stats.bossRushBestWave}
          bossRushClears={stats.bossRushClears}
          activeTitle={getActiveTitle(stats)}
          onCycleTitle={cycleTitle}
          playerName={playerName}
          onChangePlayerName={handleChangePlayerName}
          onSelectP1={(id) => {
            setSelectedCustomP1Id(null);
            setP1Char(id);
          }}
          onSelectP2={(id) => {
            setSelectedCustomP2Id(null);
            setP2Char(id);
          }}
          onSelectCustomP1={(id) => {
            setSelectedCustomP1Id(id);
            const found = customFighters.find((f) => f.id === id);
            if (found) setP1Char(found.baseTemplateId);
          }}
          onSelectCustomP2={(id) => {
            setSelectedCustomP2Id(id);
            const found = customFighters.find((f) => f.id === id);
            if (found) setP2Char(found.baseTemplateId);
          }}
          onSelectMap={setSelectedMapId}
          onOpenCreator={(tab = 'character', fighterId = null) =>
            setCreatorState({ open: true, tab, fighterId })
          }
          onChangeMode={setMode}
          onChangeDifficulty={setDifficulty}
          onStartMatch={() => startMatch()}
          onEnter3DPublic={(code) => {
            setServer3D({ kind: 'public', roomCode: code });
            setScreen('PLAYING_3D');
          }}
          onCreate3DPrivate={() => {
            setServer3D({ kind: 'private', createPrivate: true });
            setScreen('PLAYING_3D');
          }}
          onJoin3DPrivate={(code) => {
            setServer3D({ kind: 'auto', roomCode: code.trim().toUpperCase(), createPrivate: false });
            setScreen('PLAYING_3D');
          }}
          onEnterBloxFruits={() => setScreen('PLAYING_BLOX_FRUITS')}
          onOpenWorlds={() => setShowWorlds(true)}
          onEnterWorld={(nextScreen) => setScreen(nextScreen)}
          onOpenMiniGames={() => {
            setInitialMiniGame(null);
            setScreen('PLAYING_MINIGAMES');
          }}
          onOpenAI={(m = 'build') => setAiState({ open: true, mode: m })}
          onOpenStoryMode={() => {
            setStoryInitialChapterId(null);
            setShowStory(true);
          }}
          onOpenWatchJjk={() => setShowWatchJjk(true)}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenSignIn={() => openSignInModal('account', isOwnerMode)}
          onOpenGiftRedeem={() => openSignInModal('gift', false)}
          onOpenAdminGifts={() => setShowAdminGifts(true)}
          onSecretOwnerUnlock={() => openSignInModal('owner', true)}
          isOwnerMode={isOwnerMode}
          isCloudSignedIn={Boolean(cloudUser)}
          economy={economy}
          partnerChar={partnerChar}
          onSelectPartner={setPartnerChar}
          onOpenGacha={(tab = 'spin') => {
            setGachaTab(tab);
            setShowGacha(true);
          }}
          onOpenRanked={() => setShowRanked(true)}
          onClaimHolidayGift={(coins) => awardCoins(coins)}
          onUpdateEconomy={updateEconomy}
        />
        {showGacha && (
          <GachaSpinModal
            economy={economy}
            initialTab={gachaTab}
            onChangeEconomy={updateEconomy}
            onSelectFighter={(id) => {
              setSelectedCustomP1Id(null);
              setP1Char(id);
            }}
            onClose={() => setShowGacha(false)}
          />
        )}
        {showRanked && (
          <RankedModal
            economy={economy}
            playerName={playerName}
            onPlayRanked2D={() => {
              setShowRanked(false);
              setMode('ranked');
              startMatch(p1Char, p2Char, 'ranked', difficulty);
            }}
            onPlayRanked3D={() => {
              setShowRanked(false);
              setIsRanked3D(true);
              setServer3D({ kind: 'public' });
              setScreen('PLAYING_3D');
            }}
            onClaimCustomVoucher={() => {
              if (economyRef.current.customVouchers > 0) {
                updateEconomy({
                  ...economyRef.current,
                  customVouchers: economyRef.current.customVouchers - 1,
                });
              }
              setShowRanked(false);
              setCreatorState({ open: true, tab: 'character', fighterId: null });
            }}
            onOwnerSignIn={isOwnerMode ? () => openSignInModal('owner', true) : undefined}
            authError={authError}
            onClose={() => setShowRanked(false)}
          />
        )}
        {showLeaderboard && (
          <LeaderboardModal
            user={cloudUser}
            syncStatus={syncStatus}
            authError={authError}
            onSignIn={() => openSignInModal('account', isOwnerMode)}
            onSignOut={() => void handleCloudSignOut()}
            onSyncNow={handleManualSync}
            onClose={() => setShowLeaderboard(false)}
          />
        )}
        {showAdminGifts && (
          <AdminGiftModal
            adminToken={adminToken}
            onRequestOwnerSignIn={() => {
              setShowAdminGifts(false);
              openSignInModal('owner', true);
            }}
            onClose={() => setShowAdminGifts(false)}
          />
        )}
        {showSignIn && (
          <InGameSignInModal
            defaultPlayerName={playerName}
            initialTab={signInInitialTab}
            showOwnerTab={showOwnerTab || isOwnerMode}
            initialError={authError}
            adminToken={adminToken}
            onOwnerAuthenticated={handleOwnerAuthenticated}
            onGiftRedeemed={handleGiftRedeemed}
            onSuccess={(displayName) => {
              setAuthError(null);
              if (displayName && displayName.trim()) {
                handleChangePlayerName(displayName.trim().slice(0, 16));
              }
            }}
            onClose={() => setShowSignIn(false)}
          />
        )}
        {aiState.open && (
          <AIAssistantModal
            activeFighterName={
              selectedCustomP1Id
                ? (customFighters.find((f) => f.id === selectedCustomP1Id)?.name || 'Custom Fighter')
                : CHARACTERS[p1Char].name
            }
            activeFighterSummary={
              selectedCustomP1Id
                ? `Custom fighter based on ${CHARACTERS[p1Char].name}`
                : `${CHARACTERS[p1Char].title}. Moves: ${CHARACTERS[p1Char].baseMoves.map((mv) => mv.name).join(', ')}. Special: ${CHARACTERS[p1Char].specialName}.`
            }
            initialMode={aiState.mode}
            onSaveAndEquipFighter={(def) => {
              handleSaveCustomFighter(def, true);
            }}
            onClose={() => setAiState({ open: false, mode: 'build' })}
          />
        )}
        {showStory && (
          <StoryModeModal
            progress={storyProgress}
            initialChapterId={storyInitialChapterId}
            isOwnerMode={isOwnerMode}
            onChoiceBonusCoins={(chapterId, choiceId, coins) => {
              const cur = storyProgressRef.current;
              if (cur.choicesMade[chapterId]) return;
              const nextStory: StoryProgress = {
                ...cur,
                choicesMade: { ...cur.choicesMade, [chapterId]: choiceId },
              };
              storyProgressRef.current = nextStory;
              setStoryProgress(nextStory);
              saveStoryProgress(nextStory);
              awardCoins(coins);
            }}
            onStartChapterFight={(chapter) => {
              setShowStory(false);
              setStoryInitialChapterId(chapter.id);
              startMatch(
                chapter.playerChar,
                chapter.opponentChar,
                'vs-ai',
                chapter.difficulty,
                null,
                null,
                1,
                chapter
              );
            }}
            onClose={() => setShowStory(false)}
          />
        )}
        {showWatchJjk && (
          <WatchJjkModal
            onOpenAIBuilder={() => setAiState({ open: true, mode: 'build' })}
            onClose={() => setShowWatchJjk(false)}
          />
        )}
        {showWorlds && (
          <GameWorldsModal
            onSelect={(nextScreen) => {
              setShowWorlds(false);
              setScreen(nextScreen);
            }}
            onSelectMiniGame={(id) => {
              setShowWorlds(false);
              setInitialMiniGame(id);
              setScreen('PLAYING_MINIGAMES');
            }}
            onClose={() => setShowWorlds(false)}
          />
        )}
        {creatorState.open && (
          <CreatorStudioModal
            customFighters={customFighters}
            customMaps={customMaps}
            selectedCustomP1Id={selectedCustomP1Id}
            selectedMapId={selectedMapId}
            initialTab={creatorState.tab}
            editingFighterId={creatorState.fighterId}
            onOpenAI={() => {
              setCreatorState((prev) => ({ ...prev, open: false }));
              setAiState({ open: true, mode: 'build' });
            }}
            onSaveFighter={(def, equipP1) => handleSaveCustomFighter(def, equipP1)}
            onDeleteFighter={handleDeleteCustomFighter}
            onEquipFighterP1={(id) => {
              setSelectedCustomP1Id(id);
              const found = customFighters.find((f) => f.id === id);
              if (found) setP1Char(found.baseTemplateId);
            }}
            onEquipFighterP2={(id) => {
              setSelectedCustomP2Id(id);
              const found = customFighters.find((f) => f.id === id);
              if (found) setP2Char(found.baseTemplateId);
            }}
            onSaveMap={(map, equip) => handleSaveCustomMap(map, equip)}
            onDeleteMap={handleDeleteCustomMap}
            onEquipMap={setSelectedMapId}
            onPlayNow={(savedFighter, savedMap) => {
              if (savedFighter) {
                setCustomFighters((prev) => {
                  const exists = prev.some((f) => f.id === savedFighter.id);
                  const next = exists
                    ? prev.map((f) => (f.id === savedFighter.id ? savedFighter : f))
                    : [savedFighter, ...prev];
                  saveCustomFighters(next);
                  return next;
                });
              }
              if (savedMap) {
                setCustomMaps((prev) => {
                  const exists = prev.some((m) => m.id === savedMap.id);
                  const next = exists
                    ? prev.map((m) => (m.id === savedMap.id ? savedMap : m))
                    : [savedMap, ...prev];
                  saveCustomMaps(next);
                  return next;
                });
              }
              startMatch(
                savedFighter ? savedFighter.baseTemplateId : p1Char,
                p2Char,
                mode,
                difficulty,
                savedFighter ?? undefined,
                savedMap ?? undefined
              );
            }}
            onClose={() => setCreatorState((s) => ({ ...s, open: false }))}
          />
        )}
      </>
    );
  }

  const activeCustomP1 = selectedCustomP1Id
    ? customFighters.find((f) => f.id === selectedCustomP1Id) ?? null
    : null;
  const activeCustomP2 = selectedCustomP2Id
    ? customFighters.find((f) => f.id === selectedCustomP2Id) ?? null
    : null;
  const char1Cfg = activeCustomP1 ? buildCustomCharacterConfig(activeCustomP1) : CHARACTERS[p1Char];
  const char2Cfg = activeCustomP2 ? buildCustomCharacterConfig(activeCustomP2) : CHARACTERS[p2Char];
  const char1SuperUlt = activeCustomP1 ? buildCustomSuperUltConfig(activeCustomP1) : SUPER_ULTIMATES[p1Char];
  const p1Moves = hud?.p1.mahoragaActive
    ? MAHORAGA_MOVES
    : hud?.p1.superAwakened
    ? getSuperAwakenedMoves(char1Cfg)
    : hud?.p1.awakened
    ? char1Cfg.awakenedMoves
    : char1Cfg.baseMoves;

  const isLocal2P = mode === 'local-2p';
  const leftFighter = isLocal2P ? { cfg: char2Cfg, hudSide: hud?.p2, label: 'P2 · LEFT' } : { cfg: char1Cfg, hudSide: hud?.p1, label: 'P1' };
  const rightFighter = isLocal2P ? { cfg: char1Cfg, hudSide: hud?.p1, label: 'P1 · RIGHT' } : { cfg: char2Cfg, hudSide: hud?.p2, label: mode === 'training' ? 'DUMMY' : mode === 'boss-rush' ? `BOSS W${bossRushWave}` : 'AI' };
  const activeTitle = getActiveTitle(stats);

  return (
    <div className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#05070b] select-none">
      {hud && (
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto flex max-w-[1400px] items-start justify-between gap-2 sm:gap-4 px-2.5 pt-2.5 sm:px-6 sm:pt-3">
          {/* Left Health Header (P1 solo, P2 in local-2p) */}
          <div className="flex w-[36%] max-w-[420px] items-center gap-2 sm:gap-3">
            <div className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
              <FighterPortrait character={leftFighter.cfg} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-1">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="font-display text-base sm:text-xl font-extrabold leading-none text-white truncate">
                    {leftFighter.cfg.name.toUpperCase()}
                  </span>
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold ${
                      leftFighter.hudSide?.guardBroken ? 'text-rose-400' : leftFighter.hudSide?.blocking ? 'text-sky-300' : 'text-slate-400'
                    }`}
                  >
                    {leftFighter.hudSide?.guardBroken ? 'BROKEN' : leftFighter.hudSide?.blocking ? 'BLOCK' : leftFighter.label}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-slate-200 whitespace-nowrap">
                  {Math.ceil(leftFighter.hudSide?.hp ?? 0)}/{leftFighter.hudSide?.maxHp ?? 1000}
                </span>
              </div>
              <div className="h-3 sm:h-3.5 w-full overflow-hidden rounded-sm bg-slate-900/95 ring-1 ring-slate-700/80">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(0, ((leftFighter.hudSide?.hp ?? 0) / Math.max(1, leftFighter.hudSide?.maxHp ?? 1000)) * 100)}%`,
                    backgroundColor:
                      (leftFighter.hudSide?.hp ?? 0) < (leftFighter.hudSide?.maxHp ?? 1000) * 0.25
                        ? '#EF4444'
                        : leftFighter.cfg.primaryColor,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Center Match Controls & Domain Banner */}
          <div className="pointer-events-auto flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1 sm:gap-2 rounded-lg border border-slate-800/90 bg-slate-950/90 px-2 sm:px-3 py-1">
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-slate-100">
                {Math.floor(hud.matchTimer / 60)}:
                {String(Math.floor(hud.matchTimer % 60)).padStart(2, '0')}
              </span>
              <span className="text-slate-600">|</span>
              {mode === 'training' && (
                <>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.grantTrainingUlt()}
                    className="flex items-center gap-1 rounded bg-amber-400/15 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-amber-300 hover:bg-amber-400/25 cursor-pointer whitespace-nowrap"
                    title="Fill Awakening / Domain Meter instantly"
                  >
                    <Zap className="h-3 w-3" />
                    Max Ult
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerTrainingClash()}
                    className="flex items-center gap-1 rounded bg-sky-400/15 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-sky-300 hover:bg-sky-400/25 cursor-pointer whitespace-nowrap"
                    title="Trigger a Domain Clash right now"
                  >
                    <Swords className="h-3 w-3" />
                    Clash
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowTouchControls((v) => !v)}
                className={`rounded p-1 cursor-pointer ${
                  showTouchControls ? 'bg-sky-500/20 text-sky-300' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
                title="Toggle On-Screen Move & Jump Pad"
              >
                <Gamepad2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowMoveList((v) => !v)}
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                title="Moves & Combo Guide"
              >
                <BookOpen className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMusicMuted((v) => !v)}
                className={`rounded p-1 cursor-pointer ${
                  musicMuted ? 'text-slate-500 hover:bg-slate-800' : 'text-sky-300 hover:bg-slate-800'
                }`}
                title={musicMuted ? 'Turn Music On' : 'Mute Arena Music'}
              >
                <Music className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                title={muted ? 'Unmute Sound' : 'Mute Sound'}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setScreen((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                title="Pause (Esc)"
              >
                {screen === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            </div>
            {mode === 'boss-rush' && (
              <div className="flex items-center gap-1 rounded bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-amber-300 ring-1 ring-amber-400/50">
                <Crown className="h-3 w-3" />
                BOSS RUSH · WAVE {bossRushWave}/{BOSS_RUSH_LADDER.length}
              </div>
            )}
            {mode === 'ranked' && (
              <div className="flex items-center gap-1 rounded bg-rose-500/25 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-rose-200 ring-1 ring-rose-400/60">
                <Crown className="h-3 w-3" />
                RANKED 2D · {getRankTier(economy.rankedElo2d).label} ({economy.rankedElo2d} ELO)
              </div>
            )}
            {mode === 'tag-2v2' && (
              <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-slate-950/90 px-2 py-1 text-[10px] font-bold text-slate-100">
                <span className="text-sky-300">
                  BENCH: {CHARACTERS[tagActiveSlot === 'lead' ? tagPartnerCharRef.current : tagLeadCharRef.current]?.name} ({Math.ceil(partnerHpUi)} HP)
                </span>
                <button
                  type="button"
                  onClick={() => triggerTagSwap(false)}
                  disabled={swapCdUi > 0.05 || partnerHpUi <= 0}
                  className="rounded bg-sky-500 px-1.5 py-0.5 font-black text-slate-950 disabled:opacity-40 cursor-pointer"
                >
                  {swapCdUi > 0.05 ? `E ${swapCdUi.toFixed(1)}s` : '[E] SWAP'}
                </button>
                <button
                  type="button"
                  onClick={() => triggerTagAssist()}
                  disabled={assistCdUi > 0.05 || partnerHpUi <= 0}
                  className="rounded bg-emerald-400 px-1.5 py-0.5 font-black text-slate-950 disabled:opacity-40 cursor-pointer"
                >
                  {assistCdUi > 0.05 ? `V ${assistCdUi.toFixed(1)}s` : '[V] ASSIST'}
                </button>
              </div>
            )}

            {hud.domainActive && !hud.domainClash && (
              <div
                className="font-display rounded bg-slate-950/90 px-3 py-0.5 text-xs sm:text-sm font-extrabold tracking-wider text-white ring-1"
                style={{ borderColor: hud.domainActive.color, boxShadow: `0 0 18px ${hud.domainActive.color}66` }}
              >
                {hud.domainActive.title} ·{' '}
                {hud.domainActive.untilKo
                  ? '∞ UNTIL KO'
                  : `${hud.domainActive.timer.toFixed(1)}s`}
              </div>
            )}
          </div>

          {/* Right Health Header (P2 solo/AI, P1 in local-2p) */}
          <div className="flex w-[36%] max-w-[420px] flex-row-reverse items-center gap-2 sm:gap-3">
            <div className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
              <FighterPortrait character={rightFighter.cfg} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-row-reverse items-baseline justify-between gap-1">
                <div className="flex flex-row-reverse items-baseline gap-1.5 min-w-0">
                  <span className="font-display text-base sm:text-xl font-extrabold leading-none text-white truncate">
                    {rightFighter.cfg.name.toUpperCase()}
                  </span>
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold ${
                      rightFighter.hudSide && 'framed' in rightFighter.hudSide && rightFighter.hudSide.framed
                        ? 'text-amber-300'
                        : rightFighter.hudSide?.guardBroken
                        ? 'text-rose-400'
                        : rightFighter.hudSide?.blocking
                        ? 'text-sky-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {rightFighter.hudSide && 'framed' in rightFighter.hudSide && rightFighter.hudSide.framed
                      ? 'FRAMED'
                      : rightFighter.hudSide?.guardBroken
                      ? 'BROKEN'
                      : rightFighter.hudSide?.blocking
                      ? 'BLOCK'
                      : rightFighter.label}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-slate-200 whitespace-nowrap">
                  {Math.ceil(rightFighter.hudSide?.hp ?? 0)}/{rightFighter.hudSide?.maxHp ?? 1000}
                </span>
              </div>
              <div className="h-3 sm:h-3.5 w-full overflow-hidden rounded-sm bg-slate-900/95 ring-1 ring-slate-700/80">
                <div
                  className="ml-auto h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(0, ((rightFighter.hudSide?.hp ?? 0) / Math.max(1, rightFighter.hudSide?.maxHp ?? 1000)) * 100)}%`,
                    backgroundColor:
                      (rightFighter.hudSide?.hp ?? 0) < (rightFighter.hudSide?.maxHp ?? 1000) * 0.25
                        ? '#EF4444'
                        : rightFighter.cfg.primaryColor,
                  }}
                />
              </div>
            </div>
          </div>
        </header>
      )}

      {hud && hud.p1.comboDealt >= 2 && (
        <div className="pointer-events-none absolute left-4 sm:left-6 top-20 sm:top-24 z-20 flex flex-col items-start">
          <div
            className="font-display text-4xl sm:text-5xl font-extrabold italic leading-none tracking-tight drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]"
            style={{ color: char1Cfg.primaryColor }}
          >
            {hud.p1.comboDealt} HITS
          </div>
          <div className="font-mono-tabular text-xs font-bold text-slate-200 drop-shadow">
            {Math.round(hud.p1.comboDamageDealt)} TOTAL DAMAGE
          </div>
        </div>
      )}

      {hud?.calloutText && (
        <div className="pointer-events-none absolute inset-x-0 top-20 sm:top-24 z-20 flex justify-center px-4">
          <div
            className="font-display text-2xl sm:text-4xl font-extrabold italic tracking-wider text-center drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]"
            style={{ color: hud.calloutColor }}
          >
            {hud.calloutText}
          </div>
        </div>
      )}

      <div className="relative flex h-full w-full items-center justify-center">
        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          onMouseDown={(e) => {
            if (screen === 'PLAYING') {
              if (e.button === 0) {
                p1QueuedRef.current.m1Pressed = true;
              } else if (e.button === 2) {
                p1BlockHeldRef.current = true;
              }
            }
          }}
          onMouseUp={(e) => {
            if (e.button === 2) p1BlockHeldRef.current = false;
          }}
          onMouseLeave={() => {
            p1BlockHeldRef.current = false;
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="max-h-full max-w-full cursor-crosshair object-contain shadow-2xl"
        />
      </div>

      {showTouchControls && (
        <DynamicJoystick
          onChange={(vec) => {
            p1JoystickRef.current = vec;
            if (vec.y < -0.58 && !p1JoyJumpLatchedRef.current) {
              p1JoyJumpLatchedRef.current = true;
              p1QueuedRef.current.jumpPressed = true;
            } else if (vec.y > -0.3) {
              p1JoyJumpLatchedRef.current = false;
            }
          }}
          accentColor={char1Cfg.primaryColor}
          className="left-0 bottom-44 sm:bottom-36 h-[46vh] max-h-[340px] w-[42vw] max-w-[320px]"
        />
      )}

      {screen === 'PLAYING' && (
        <BeatReactiveOverlay
          accentColor={getCosmeticById(economy.equippedAura)?.color ?? char1Cfg.primaryColor}
          secondaryColor={getCosmeticById(economy.equippedDomain)?.color ?? char2Cfg.primaryColor}
        />
      )}

      {superUltCine && (
        <SuperUltCinematic
          key={superUltCine.id}
          data={superUltCine}
          onComplete={handleSuperUltComplete}
        />
      )}

      {koBanner && (
        <div className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/35">
          <div
            className="font-display text-7xl sm:text-9xl font-black italic tracking-tighter drop-shadow-[0_10px_40px_rgba(0,0,0,0.95)] animate-pulse"
            style={{ color: koBanner.color }}
          >
            {koBanner.text}
          </div>
          {koBanner.sub && (
            <div className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-widest text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]">
              {koBanner.sub}
            </div>
          )}
        </div>
      )}

      {hud && isLocal2P ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 mx-auto flex max-w-[1360px] flex-col gap-2 px-3 sm:flex-row sm:items-end sm:justify-between">
          {/* LEFT PLAYER (P2) MINI HOTBAR */}
          <div className="rounded-xl border border-rose-500/45 bg-slate-950/88 p-2 backdrop-blur-sm">
            <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-black uppercase tracking-wider">
              <span className="text-rose-300">LEFT (P2) · {char2Cfg.name}</span>
              <span className="font-mono-tabular text-amber-300">ULT {Math.floor(hud.p2.ult)}% [U]</span>
            </div>
            <div className="flex items-center gap-1">
              {(['0', '9', '8', '7'] as const).map((k, idx) => {
                const mv = (hud.p2.awakened ? char2Cfg.awakenedMoves : char2Cfg.baseMoves)[idx];
                const cd = hud.p2.cooldowns?.[idx] ?? 0;
                return (
                  <div
                    key={k}
                    className={`relative flex w-[76px] flex-col rounded border px-1.5 py-1 text-[10px] ${
                      cd > 0.05 ? 'border-slate-800 bg-slate-900/70 opacity-60' : 'border-rose-400/50 bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between font-black">
                      <span className="text-rose-300">{k}</span>
                      {cd > 0.05 && <span className="font-mono-tabular text-slate-300">{cd.toFixed(1)}s</span>}
                    </div>
                    <span className="truncate font-bold text-white">{mv?.name}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-1 text-[9px] font-semibold text-slate-400">
              M J K L Move (K Jump) · N Punch · B Block · , Special · H Dash
            </div>
          </div>

          {/* RIGHT PLAYER (P1) MINI HOTBAR */}
          <div className="rounded-xl border border-sky-500/45 bg-slate-950/88 p-2 backdrop-blur-sm">
            <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-black uppercase tracking-wider">
              <span className="text-sky-300">RIGHT (P1) · {char1Cfg.name}</span>
              <span className="font-mono-tabular text-amber-300">ULT {Math.floor(hud.p1.ult)}% [G]</span>
            </div>
            <div className="flex items-center gap-1">
              {(['1', '2', '3', '4'] as const).map((k, idx) => {
                const mv = (hud.p1.awakened ? char1Cfg.awakenedMoves : char1Cfg.baseMoves)[idx];
                const cd = hud.p1.cooldowns[idx] ?? 0;
                return (
                  <div
                    key={k}
                    className={`relative flex w-[76px] flex-col rounded border px-1.5 py-1 text-[10px] ${
                      cd > 0.05 ? 'border-slate-800 bg-slate-900/70 opacity-60' : 'border-sky-400/50 bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between font-black">
                      <span className="text-sky-300">{k}</span>
                      {cd > 0.05 && <span className="font-mono-tabular text-slate-300">{cd.toFixed(1)}s</span>}
                    </div>
                    <span className="truncate font-bold text-white">{mv?.name}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-1 text-[9px] font-semibold text-slate-400">
              W A S D Move · Z Punch · X Block · C Special · Q Dash
            </div>
          </div>
        </div>
      ) : hud && (
        <HotbarHUD
          character={char1Cfg}
          superUltOverride={char1SuperUlt}
          hud={hud}
          showTouchControls={showTouchControls}
          useJoystick={showTouchControls}
          onMoveDown={(idx) => {
            p1QueuedRef.current.movePressed[idx] = true;
            p1MoveHeldRef.current[idx] = true;
          }}
          onMoveUp={(idx) => {
            p1MoveHeldRef.current[idx] = false;
          }}
          onTriggerSpecial={() => {
            p1QueuedRef.current.specialPressed = true;
          }}
          onTriggerAwaken={() => {
            p1QueuedRef.current.awakenPressed = true;
          }}
          onTriggerM1={() => {
            p1QueuedRef.current.m1Pressed = true;
          }}
          onTriggerDash={() => {
            p1QueuedRef.current.dashPressed = true;
          }}
          onTriggerEmote={() => {
            p1QueuedRef.current.emotePressed = true;
          }}
          onBlockHoldChange={(held) => {
            p1BlockHeldRef.current = held;
          }}
          onTouchLeftChange={(held) => {
            p1TouchLeftRef.current = held;
          }}
          onTouchRightChange={(held) => {
            p1TouchRightRef.current = held;
          }}
          onTouchJump={() => {
            p1QueuedRef.current.jumpPressed = true;
          }}
          onPushClash={() => {
            engineRef.current?.pushDomainClash('p1');
          }}
          onBlackHoleHoldChange={(held) => {
            p1BlackHoleHeldRef.current = held;
            if (held) p1HGuardUntilRef.current = performance.now() + 450;
          }}
          isCustom={Boolean(activeCustomP1)}
          onSelectForm={(formId) => engineRef.current?.selectForm('p1', formId)}
          onSpawnClones={() => engineRef.current?.spawnNarutoClones('p1')}
        />
      )}

      {showMoveList && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {char1Cfg.name.toUpperCase()} — MOVES & COMBOS
                </h2>
                <p className="text-xs text-slate-400">
                  {hud?.p1.mahoragaActive
                    ? 'Divine General Mahoraga'
                    : hud?.p1.superAwakened
                    ? `Super Ultimate · ${char1SuperUlt.title}`
                    : hud?.p1.awakened
                    ? `Awakened / Ult: ${char1Cfg.awakeningName}`
                    : `Base Moveset · ${char1Cfg.barLabel}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMoveList(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {p1Moves.map((m) => (
                <div key={m.id} className="flex items-start gap-3 rounded-lg bg-slate-950/80 p-2.5 text-xs">
                  <span
                    className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded font-bold text-slate-950"
                    style={{ backgroundColor: m.color }}
                  >
                    {m.key}
                  </span>
                  <div>
                    <div className="font-bold text-white">
                      {m.name} · <span className="text-slate-400">{m.damage} DMG</span>
                      {m.guardBreak ? ' · Guard Break' : ''}
                      {m.tag ? ` · ${m.tag}` : ''}
                    </div>
                    <div className="text-slate-400">{m.summary}</div>
                  </div>
                </div>
              ))}
              <div className="mt-1 rounded-lg bg-slate-950/80 p-3 text-xs text-slate-300 space-y-1">
                <div>
                  <strong className="text-white">Air Combos:</strong> Uppercut (<strong className="text-white">W+M1</strong>) or launch skill →{' '}
                  <strong className="text-white">Jump</strong> → tap <strong className="text-white">M1 x3</strong> in mid-air to juggle → 4th hit triggers{' '}
                  <strong className="text-white">Air Downslam!</strong>
                </div>
                <div>
                  <strong className="text-white">Blocking, Poses & Domain Clashes:</strong> Hold <strong className="text-white">F / Right-Click / Block Button</strong>. Press <strong className="text-sky-300">T</strong> anytime for this character’s signature animation, and pop <strong className="text-white">G</strong> inside an enemy Domain to start a <strong className="text-amber-300">Domain Clash!</strong>
                </div>
                <div className="text-amber-300">Route: {char1Cfg.comboExample}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {screen === 'PAUSED' && (
        <PauseMenuModal
          subtitle={
            activeStoryChapter
              ? `Story CH ${activeStoryChapter.number}: ${activeStoryChapter.title} · ${char1Cfg.name} vs ${char2Cfg.name}`
              : mode === 'boss-rush'
              ? `Boss Rush Wave ${bossRushWave}/${BOSS_RUSH_LADDER.length} · ${char1Cfg.name} vs ${char2Cfg.name}`
              : `${char1Cfg.name} vs ${char2Cfg.name}`
          }
          activeFighter={char1Cfg}
          activeTitle={activeTitle}
          winStreak={stats.winStreak}
          isLocal2P={isLocal2P}
          sfxMuted={muted}
          onToggleSfxMute={toggleMute}
          musicMuted={musicMuted}
          onToggleMusicMute={() => setMusicMuted((v) => !v)}
          musicVolume={musicVolume}
          onChangeMusicVolume={setMusicVolume}
          musicTrack={musicTrack}
          onSelectTrack={setMusicTrack}
          onResume={() => setScreen('PLAYING')}
          onRestart={() =>
            startMatch(p1Char, p2Char, mode, difficulty, undefined, undefined, bossRushWave, activeStoryChapter)
          }
          onChangeFighter={() => {
            if (activeStoryChapter) {
              setStoryInitialChapterId(activeStoryChapter.id);
              setShowStory(true);
            }
            activeStoryChapterRef.current = null;
            setActiveStoryChapter(null);
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {screen === 'GAME_OVER' && hud && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                {activeStoryChapter
                  ? hud.winner === 'p1'
                    ? `Story CH ${activeStoryChapter.number} Cleared · ${activeStoryChapter.arcTitle}`
                    : `Story CH ${activeStoryChapter.number}: ${activeStoryChapter.title}`
                  : mode === 'boss-rush'
                  ? hud.winner === 'p1' && bossRushWave >= BOSS_RUSH_LADDER.length
                    ? 'Boss Rush Complete!'
                    : `Boss Rush · Wave ${bossRushWave}/${BOSS_RUSH_LADDER.length}`
                  : 'Match Complete'}
              </div>
              <h2
                className="font-display mt-1 text-4xl font-extrabold"
                style={{
                  color: hud.winner === 'p1' ? char1Cfg.primaryColor : char2Cfg.primaryColor,
                }}
              >
                {hud.winner === 'p1' ? `${char1Cfg.name.toUpperCase()} WINS!` : `${char2Cfg.name.toUpperCase()} WINS!`}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-950/80 p-3 text-xs">
              <div>
                <div className="text-slate-400">Time</div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
                  {hud.matchTimer.toFixed(1)}s
                </div>
              </div>
              <div>
                <div className="text-slate-400">Best Combo</div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold text-amber-300">
                  {hud.bestCombo}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Win Streak</div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold text-orange-300">
                  {stats.winStreak}
                </div>
              </div>
            </div>

            {lastReward && (
              <div className="flex flex-col gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/25 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-center gap-3 font-black">
                  <span className="text-amber-300 font-mono-tabular">+{lastReward.coins} Coins</span>
                  {typeof lastReward.eloDelta === 'number' && (
                    <span className={lastReward.eloDelta >= 0 ? 'text-emerald-300 font-mono-tabular' : 'text-rose-400 font-mono-tabular'}>
                      {lastReward.eloDelta >= 0 ? `+${lastReward.eloDelta}` : lastReward.eloDelta} ELO
                    </span>
                  )}
                </div>
                {lastReward.unlockedChampion && (
                  <div className="rounded bg-rose-500/20 px-2 py-1 text-[11px] font-black text-rose-200">
                    #1 KING OF CURSES UNLOCKED! Heian Era Sukuna + Meguna + Exclusive Title + 1 Free Custom Fighter + 2,500 Coins!
                  </div>
                )}
              </div>
            )}

            {hud.winner === 'p1' && economy.equippedPose && getCosmeticById(economy.equippedPose) && (
              <div
                className="rounded-lg border px-3 py-1.5 text-[11px] font-black uppercase tracking-wider"
                style={{
                  borderColor: `${getCosmeticById(economy.equippedPose)!.color}88`,
                  color: getCosmeticById(economy.equippedPose)!.color,
                  backgroundColor: `${getCosmeticById(economy.equippedPose)!.color}18`,
                }}
              >
                Victory Pose: {getCosmeticById(economy.equippedPose)!.name}
              </div>
            )}

            <div className="flex gap-2">
              {activeStoryChapter && hud.winner === 'p1' ? (() => {
                const nextChap = STORY_CHAPTERS.find((c) => c.number === activeStoryChapter.number + 1);
                return nextChap ? (
                  <button
                    type="button"
                    onClick={() => {
                      setStoryInitialChapterId(nextChap.id);
                      setShowStory(true);
                      activeStoryChapterRef.current = null;
                      setActiveStoryChapter(null);
                      setScreen('TITLE_MENU');
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 py-2.5 text-sm font-black text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    <BookOpen className="h-4 w-4" />
                    Next Chapter (CH {nextChap.number})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setStoryInitialChapterId(activeStoryChapter.id);
                      setShowStory(true);
                      activeStoryChapterRef.current = null;
                      setActiveStoryChapter(null);
                      setScreen('TITLE_MENU');
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 py-2.5 text-sm font-black text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    <Crown className="h-4 w-4" />
                    Story Complete!
                  </button>
                );
              })() : mode === 'boss-rush' && hud.winner === 'p1' && bossRushWave < BOSS_RUSH_LADDER.length ? (
                <button
                  type="button"
                  onClick={() => startMatch(p1Char, p2Char, 'boss-rush', difficulty, undefined, undefined, bossRushWave + 1)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 py-2.5 text-sm font-black text-slate-950 hover:brightness-110 cursor-pointer"
                >
                  <Crown className="h-4 w-4" />
                  Next Wave ({bossRushWave + 1}/8)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    startMatch(
                      p1Char,
                      p2Char,
                      mode,
                      difficulty,
                      undefined,
                      undefined,
                      1,
                      activeStoryChapter
                    )
                  }
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  {activeStoryChapter ? 'Retry Chapter' : mode === 'boss-rush' ? 'Restart Rush' : 'Play Again'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (activeStoryChapter) {
                    setStoryInitialChapterId(activeStoryChapter.id);
                    setShowStory(true);
                  }
                  activeStoryChapterRef.current = null;
                  setActiveStoryChapter(null);
                  setScreen('TITLE_MENU');
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-700 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {activeStoryChapter ? <BookOpen className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                {activeStoryChapter ? 'Story Map' : 'Change Fighter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
