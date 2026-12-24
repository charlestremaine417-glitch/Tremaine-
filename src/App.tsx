import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Pause, Play, RotateCcw, Users, BookOpen, Zap, X, Gamepad2, Swords } from 'lucide-react';
import { CharacterSelect } from './components/CharacterSelect';
import { CreatorStudioModal } from './components/CreatorStudioModal';
import { FighterPortrait } from './components/FighterPortrait';
import { HotbarHUD } from './components/HotbarHUD';
import { DynamicJoystick, JoystickVector } from './components/DynamicJoystick';
import { soundEngine } from './game/audio';
import { ARENA_BG_PATH, CHARACTERS, MAHORAGA_MOVES } from './game/characters';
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
import { MiniGamesView } from './components/MiniGamesView';
import { MiniGameId } from './components/minigames/scores';
import { GameWorldsModal } from './components/GameWorldsModal';
import { setArcadeMuted } from './game/synthSfx';
import { JoinRoomMode } from './game3d/netTypes';
import { AIDifficulty, CharacterId, GameMode, GameScreenState, HudSnapshot } from './game/types';

const STORAGE_KEY_STATS = 'shibuya_shenanigans_stats_v1';

interface SavedStats {
  bestCombo: number;
  winsCount: number;
}

function loadStats(): SavedStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATS);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bestCombo: Number(parsed.bestCombo) || 0,
        winsCount: Number(parsed.winsCount) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { bestCombo: 0, winsCount: 0 };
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
  const [p1Char, setP1Char] = useState<CharacterId>('gojo');
  const [p2Char, setP2Char] = useState<CharacterId>('sukuna');
  const [mode, setMode] = useState<GameMode>('vs-ai');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('casual');
  const [muted, setMuted] = useState(false);
  const [showMoveList, setShowMoveList] = useState(false);
  const [showWorlds, setShowWorlds] = useState(false);
  const [aiState, setAiState] = useState<{ open: boolean; mode: 'build' | 'coach' }>({ open: false, mode: 'build' });
  const [initialMiniGame, setInitialMiniGame] = useState<MiniGameId | null>(null);
  const [showTouchControls, setShowTouchControls] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900 : false
  );
  const [stats, setStats] = useState<SavedStats>(() => loadStats());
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
      if (room) {
        return { kind: 'auto', roomCode: room.toUpperCase(), createPrivate: false };
      }
    }
    return null;
  });

  useEffect(() => {
    if (server3D && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('room')) {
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

  useEffect(() => {
    const img = new Image();
    img.src = ARENA_BG_PATH;
    bgImageRef.current = img;
  }, []);

  const saveStats = useCallback((next: SavedStats) => {
    setStats(next);
    try {
      localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const startMatch = useCallback(
    (
      char1 = p1Char,
      char2 = p2Char,
      gMode = mode,
      diff = difficulty,
      overrideCustomP1?: CustomCharacterDef | null,
      overrideCustomMap?: CustomMapDef | null
    ) => {
      const customP1 =
        overrideCustomP1 !== undefined
          ? overrideCustomP1
          : selectedCustomP1Id
          ? customFighters.find((f) => f.id === selectedCustomP1Id) ?? null
          : null;
      const customP2 = selectedCustomP2Id
        ? customFighters.find((f) => f.id === selectedCustomP2Id) ?? null
        : null;
      const customMap =
        overrideCustomMap !== undefined
          ? overrideCustomMap
          : selectedMapId
          ? customMaps.find((m) => m.id === selectedMapId) ?? null
          : null;
      const effChar1 = customP1 ? customP1.baseTemplateId : char1;
      const effChar2 = customP2 ? customP2.baseTemplateId : char2;
      if (customP1) {
        setSelectedCustomP1Id(customP1.id);
        setP1Char(customP1.baseTemplateId);
      }
      if (customMap) {
        setSelectedMapId(customMap.id);
      }
      const engine = new GameEngine(effChar1, effChar2, gMode, diff, {
        customP1,
        customP2,
        customMap,
      });
      engineRef.current = engine;
      winRecordedRef.current = false;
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
    [p1Char, p2Char, mode, difficulty, customFighters, customMaps, selectedCustomP1Id, selectedCustomP2Id, selectedMapId]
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
      if (code === 'KeyH') {
        p1HGuardUntilRef.current = performance.now() + 450;
      }

      if (!isRepeat) {
        const q1 = p1QueuedRef.current;
        const q2 = p2QueuedRef.current;

        if (code === 'KeyW' || code === 'Space') q1.jumpPressed = true;
        if (code === 'KeyJ' || code === 'KeyZ') q1.m1Pressed = true;
        if (code === 'KeyQ') q1.dashPressed = true;
        if (code === 'KeyR') q1.specialPressed = true;
        if (code === 'KeyG') q1.awakenPressed = true;
        if (code === 'KeyT') q1.emotePressed = true;
        if (code === 'KeyC') engineRef.current?.spawnNarutoClones('p1');
        if (code === 'KeyV') engineRef.current?.cycleForm('p1');
        if (code === 'Digit1') q1.movePressed[0] = true;
        if (code === 'Digit2') q1.movePressed[1] = true;
        if (code === 'Digit3') q1.movePressed[2] = true;
        if (code === 'Digit4') q1.movePressed[3] = true;

        if (code === 'ArrowUp') {
          if (mode !== 'local-2p') {
            q1.jumpPressed = true;
          } else {
            q2.jumpPressed = true;
          }
        }
        if (code === 'Enter' || code === 'Numpad0') q2.m1Pressed = true;
        if (code === 'Slash' || code === 'NumpadDecimal') q2.dashPressed = true;
        if (code === 'Numpad5' || code === 'BracketRight') q2.specialPressed = true;
        if (code === 'Numpad6' || code === 'Backslash') q2.awakenPressed = true;
        if (code === 'NumpadAdd') q2.emotePressed = true;
        if (code === 'Numpad1' || code === 'Digit7') q2.movePressed[0] = true;
        if (code === 'Numpad2' || code === 'Digit8') q2.movePressed[1] = true;
        if (code === 'Numpad3' || code === 'Digit9') q2.movePressed[2] = true;
        if (code === 'Numpad4' || code === 'Digit0') q2.movePressed[3] = true;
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
  }, [screen, mode]);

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
            block: keys.has('KeyF') || keys.has('ShiftLeft') || p1BlockHeldRef.current,
            blackHoleHeld: keys.has('KeyH') || p1BlackHoleHeldRef.current,
            hInvuln:
              keys.has('KeyH') ||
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
            left: keys.has('ArrowLeft'),
            right: keys.has('ArrowRight'),
            up: keys.has('ArrowUp'),
            down: keys.has('ArrowDown'),
            block: keys.has('ShiftRight') || keys.has('Period'),
            jumpPressed: q2.jumpPressed,
            m1Pressed: q2.m1Pressed,
            dashPressed: q2.dashPressed,
            specialPressed: q2.specialPressed,
            awakenPressed: q2.awakenPressed,
            emotePressed: q2.emotePressed,
            movePressed: [...q2.movePressed] as [boolean, boolean, boolean, boolean],
            moveHeld: [
              keys.has('Numpad1') || keys.has('Digit7'),
              keys.has('Numpad2') || keys.has('Digit8'),
              keys.has('Numpad3') || keys.has('Digit9'),
              keys.has('Numpad4') || keys.has('Digit0'),
            ],
          };

          p1QueuedRef.current = emptyInput();
          p2QueuedRef.current = emptyInput();

          engine.update(dt, p1Input, p2Input);

          if (engine.winner && !winRecordedRef.current) {
            winRecordedRef.current = true;
            const nextStats = {
              bestCombo: Math.max(stats.bestCombo, engine.bestCombo),
              winsCount: engine.winner === 'p1' ? stats.winsCount + 1 : stats.winsCount,
            };
            saveStats(nextStats);
            setTimeout(() => {
              setScreen('GAME_OVER');
            }, 950);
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
          setHud(engine.getHudSnapshot());
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, mode, stats, saveStats]);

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
        onExit={() => {
          setInitialMiniGame(null);
          setScreen('TITLE_MENU');
        }}
      />
    );
  }

  if (screen === 'PLAYING_3D' && server3D) {
    return (
      <Arena3DView
        initialCharacter={p1Char}
        initialCustomId={selectedCustomP1Id}
        customFighters={customFighters}
        playerName={playerName.trim() || 'Sorcerer'}
        serverKind={server3D.kind}
        roomCode={server3D.roomCode}
        createPrivate={server3D.createPrivate}
        onOpenCreator={() => {
          setServer3D(null);
          setScreen('TITLE_MENU');
          setCreatorState({ open: true, tab: 'moves', fighterId: selectedCustomP1Id });
        }}
        onExit={() => {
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
        />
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

  return (
    <div className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#05070b] select-none">
      {hud && (
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto flex max-w-[1400px] items-start justify-between gap-2 sm:gap-4 px-2.5 pt-2.5 sm:px-6 sm:pt-3">
          {/* P1 Health Header */}
          <div className="flex w-[36%] max-w-[420px] items-center gap-2 sm:gap-3">
            <div className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
              <FighterPortrait character={char1Cfg} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-1">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="font-display text-base sm:text-xl font-extrabold leading-none text-white truncate">
                    {char1Cfg.name.toUpperCase()}
                  </span>
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold ${
                      hud.p1.guardBroken ? 'text-rose-400' : hud.p1.blocking ? 'text-sky-300' : 'text-slate-400'
                    }`}
                  >
                    {hud.p1.guardBroken ? 'BROKEN' : hud.p1.blocking ? 'BLOCK' : 'P1'}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-slate-200 whitespace-nowrap">
                  {Math.ceil(hud.p1.hp)}/{hud.p1.maxHp}
                </span>
              </div>
              <div className="h-3 sm:h-3.5 w-full overflow-hidden rounded-sm bg-slate-900/95 ring-1 ring-slate-700/80">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(0, (hud.p1.hp / hud.p1.maxHp) * 100)}%`,
                    backgroundColor: hud.p1.hp < hud.p1.maxHp * 0.25 ? '#EF4444' : char1Cfg.primaryColor,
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

          {/* P2 Health Header */}
          <div className="flex w-[36%] max-w-[420px] flex-row-reverse items-center gap-2 sm:gap-3">
            <div className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
              <FighterPortrait character={char2Cfg} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-row-reverse items-baseline justify-between gap-1">
                <div className="flex flex-row-reverse items-baseline gap-1.5 min-w-0">
                  <span className="font-display text-base sm:text-xl font-extrabold leading-none text-white truncate">
                    {char2Cfg.name.toUpperCase()}
                  </span>
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold ${
                      hud.p2.framed
                        ? 'text-amber-300'
                        : hud.p2.guardBroken
                        ? 'text-rose-400'
                        : hud.p2.blocking
                        ? 'text-sky-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {hud.p2.framed
                      ? 'FRAMED'
                      : hud.p2.guardBroken
                      ? 'BROKEN'
                      : hud.p2.blocking
                      ? 'BLOCK'
                      : mode === 'training'
                      ? 'DUMMY'
                      : mode === 'local-2p'
                      ? 'P2'
                      : 'AI'}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-slate-200 whitespace-nowrap">
                  {Math.ceil(hud.p2.hp)}/{hud.p2.maxHp}
                </span>
              </div>
              <div className="h-3 sm:h-3.5 w-full overflow-hidden rounded-sm bg-slate-900/95 ring-1 ring-slate-700/80">
                <div
                  className="ml-auto h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(0, (hud.p2.hp / hud.p2.maxHp) * 100)}%`,
                    backgroundColor: hud.p2.hp < hud.p2.maxHp * 0.25 ? '#EF4444' : char2Cfg.primaryColor,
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

      {hud && (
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
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="flex w-full max-w-sm flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold text-white">MATCH PAUSED</h2>
            <p className="text-xs text-slate-400">
              {char1Cfg.name} vs {char2Cfg.name}
            </p>
            <div className="mt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setScreen('PLAYING')}
                className="flex items-center justify-center gap-2 rounded-lg bg-sky-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                Resume Fight
              </button>
              <button
                type="button"
                onClick={() => startMatch()}
                className="flex items-center justify-center gap-2 rounded-lg bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Match
              </button>
              <button
                type="button"
                onClick={() => setScreen('TITLE_MENU')}
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <Users className="h-4 w-4" />
                Change Fighter
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'GAME_OVER' && hud && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">Match Complete</div>
              <h2
                className="font-display mt-1 text-4xl font-extrabold"
                style={{
                  color: hud.winner === 'p1' ? char1Cfg.primaryColor : char2Cfg.primaryColor,
                }}
              >
                {hud.winner === 'p1' ? `${char1Cfg.name.toUpperCase()} WINS!` : `${char2Cfg.name.toUpperCase()} WINS!`}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-950/80 p-3 text-xs">
              <div>
                <div className="text-slate-400">Match Time</div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
                  {hud.matchTimer.toFixed(1)}s
                </div>
              </div>
              <div>
                <div className="text-slate-400">Best Combo</div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold text-amber-300">
                  {hud.bestCombo} Hits
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => startMatch()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => setScreen('TITLE_MENU')}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-700 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <Users className="h-4 w-4" />
                Change Fighter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
