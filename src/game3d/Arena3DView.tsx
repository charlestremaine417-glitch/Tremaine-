import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {
  Coins,
  Copy,
  Check,
  Crosshair,
  Crown,
  Dices,
  Gamepad2,
  Lock,
  LogOut,
  MessageSquare,
  Music,
  Pause,
  RefreshCw,
  Send,
  Shield,
  Sliders,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { HotbarHUD } from '../components/HotbarHUD';
import { DynamicJoystick, JoystickVector } from '../components/DynamicJoystick';
import { FighterPortrait } from '../components/FighterPortrait';
import { GachaSpinModal } from '../components/GachaSpinModal';
import { PauseMenuModal } from '../components/PauseMenuModal';
import { SuperUltCinematic, SuperUltCinematicData } from '../components/SuperUltCinematic';
import { BeatReactiveOverlay } from '../components/BeatReactiveOverlay';
import { soundEngine } from '../game/audio';
import { HypeTrackId, hypeMusic } from '../game/hypeMusic';
import { CHARACTER_LIST, CHARACTERS, MAHORAGA_MOVES } from '../game/characters';
import {
  CustomCharacterDef,
  buildCustomCharacterConfig,
  buildCustomSuperUltConfig,
  loadCustomFighters,
} from '../game/customStore';
import { SUPER_ULTIMATES, getSuperAwakenedMoves } from '../game/superUltimates';
import { CharacterConfig, CharacterId, HudSnapshot, MoveDefinition } from '../game/types';
import { createFighterRig3D, FighterRig3D, updateFighterRigAnimation } from './fighterMesh3d';
import {
  ChatMessage,
  JoinRoomMode,
  NetDomainState,
  NetPlayerState,
  NetVfxEvent,
  PrivateServerSettings,
  RoomStatePayload,
  ServerKind,
} from './netTypes';
import { buildShibuyaMap3D, PlatformBox, ShibuyaMapResult, SolidBox } from './shibuyaMap3d';
import {
  EconomyState,
  RARITY_META,
  getFighterPrice,
  getFighterRarity,
  isFighterUnlocked,
  loadEconomyState,
} from '../game/economy';
import { VfxManager3D } from './vfx3d';

interface Arena3DViewProps {
  initialCharacter: CharacterId;
  initialCustomId?: string | null;
  customFighters?: CustomCharacterDef[];
  playerName: string;
  serverKind: JoinRoomMode;
  roomCode?: string;
  createPrivate?: boolean;
  onExit: () => void;
  onOpenCreator?: () => void;
  isRanked3D?: boolean;
  onAwardCoins?: (amount: number, reason: string) => void;
  onRanked3DResult?: (won: boolean) => void;
  economy?: EconomyState;
  onChangeEconomy?: (next: EconomyState) => void;
  isOwnerMode?: boolean;
}

function getOrCreateClientId(): string {
  const key = 'shibuya_client_id_v1';
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{6,40}$/.test(existing)) return existing;
    const generated = `c_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    window.sessionStorage.setItem(key, generated);
    return generated;
  } catch {
    return `c_${Math.random().toString(36).slice(2, 10)}`;
  }
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback for sandboxed iframes
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _moveDir = new THREE.Vector3();

const ImpactChromaticShader = {
  uniforms: {
    tDiffuse: { value: null },
    amount: { value: 0.0 },
    flash: { value: 0.0 },
    shockRadius: { value: 0.0 },
    shockStrength: { value: 0.0 },
    time: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float amount;
    uniform float flash;
    uniform float shockRadius;
    uniform float shockStrength;
    uniform float time;
    varying vec2 vUv;

    void main() {
      vec2 dir = vUv - 0.5;
      float dist = length(dir);
      vec2 normDir = dist > 0.0001 ? dir / dist : vec2(0.0);

      // Expanding shockwave ring distortion on Domain Expansions & Black Flashes
      float waveOffset = 0.0;
      if (shockStrength > 0.0005) {
        float band = 1.0 - smoothstep(0.0, 0.14, abs(dist - shockRadius));
        waveOffset = band * shockStrength;
      }

      // Edge-weighted radial chromatic split + subtle organic pulse
      float wobble = 1.0 + sin(time * 28.0 + dist * 16.0) * 0.12;
      float spread = (amount * (0.35 + dist * 1.65) * wobble) + waveOffset * 0.85;
      vec2 uvBase = clamp(vUv - normDir * waveOffset, 0.001, 0.999);
      vec2 uvR = clamp(uvBase + normDir * spread, 0.001, 0.999);
      vec2 uvB = clamp(uvBase - normDir * spread, 0.001, 0.999);
      vec2 uvR2 = clamp(uvBase + normDir * spread * 1.55, 0.001, 0.999);
      vec2 uvB2 = clamp(uvBase - normDir * spread * 1.55, 0.001, 0.999);

      float r = mix(texture2D(tDiffuse, uvR).r, texture2D(tDiffuse, uvR2).r, 0.42);
      float g = texture2D(tDiffuse, uvBase).g;
      float b = mix(texture2D(tDiffuse, uvB).b, texture2D(tDiffuse, uvB2).b, 0.42);
      vec3 col = vec3(r, g, b);

      // Subtle dark radial vignette & prismatic flash on massive impacts
      if (amount > 0.002) {
        float vig = smoothstep(0.32, 0.95, dist) * min(0.38, amount * 7.5);
        col *= (1.0 - vig);
      }
      if (flash > 0.005) {
        vec3 inverted = 1.0 - col;
        col = mix(col, mix(inverted, vec3(0.95, 0.15, 0.35), 0.25), clamp(flash, 0.0, 0.78));
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function resolveGroundHeight(x: number, y: number, z: number, platforms: PlatformBox[]): number {
  let highest = 0;
  for (const p of platforms) {
    if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
      if (y >= p.topY - 0.85 && p.topY > highest) {
        highest = p.topY;
      }
    }
  }
  return highest;
}

function resolveHorizontalCollisions(
  x: number,
  y: number,
  z: number,
  radius: number,
  solids: SolidBox[],
  domain: NetDomainState | null,
  prevX: number,
  prevZ: number,
  destroyedProps?: Set<string>
): [number, number] {
  let px = THREE.MathUtils.clamp(x, -41.1, 41.1);
  let pz = THREE.MathUtils.clamp(z, -41.1, 41.1);

  for (const s of solids) {
    if (s.propId && destroyedProps?.has(s.propId)) continue;
    // Only collide horizontally if fighter's vertical body overlaps the building tier
    if (y + 1.85 <= s.minY || y >= s.maxY - 0.35) continue;
    const minX = s.minX - radius;
    const maxX = s.maxX + radius;
    const minZ = s.minZ - radius;
    const maxZ = s.maxZ + radius;
    if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
      const dLeft = px - minX;
      const dRight = maxX - px;
      const dFront = pz - minZ;
      const dBack = maxZ - pz;
      const minPen = Math.min(dLeft, dRight, dFront, dBack);
      if (minPen === dLeft) px = minX;
      else if (minPen === dRight) px = maxX;
      else if (minPen === dFront) pz = minZ;
      else pz = maxZ;
    }
  }

  // Closed-barrier Domain containment: fighters inside stay enclosed until domain breaks!
  if (domain && domain.hasBarrier && domain.radius > 1) {
    const prevDist = Math.hypot(prevX - domain.x, prevZ - domain.z);
    const curDist = Math.hypot(px - domain.x, pz - domain.z);
    const wallR = domain.radius - 0.75;
    if (prevDist <= domain.radius && curDist > wallR) {
      const s = wallR / Math.max(0.001, curDist);
      px = domain.x + (px - domain.x) * s;
      pz = domain.z + (pz - domain.z) * s;
    } else if (prevDist >= domain.radius && curDist < domain.radius + 0.55) {
      const s = (domain.radius + 0.55) / Math.max(0.001, curDist);
      px = domain.x + (px - domain.x) * s;
      pz = domain.z + (pz - domain.z) * s;
    }
  }

  return [px, pz];
}

function shortestAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = shortestAngleDiff(current, target);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function Arena3DView({
  initialCharacter,
  initialCustomId = null,
  customFighters: customFightersProp,
  playerName,
  serverKind,
  roomCode,
  createPrivate,
  onExit,
  onOpenCreator,
  isRanked3D = false,
  onAwardCoins,
  onRanked3DResult,
  economy: economyProp,
  onChangeEconomy,
  isOwnerMode = false,
}: Arena3DViewProps) {
  const [localEconomy, setLocalEconomy] = useState<EconomyState>(() => loadEconomyState());
  const activeEconomy = economyProp ?? localEconomy;
  const activeEconomyRef = useRef<EconomyState>(activeEconomy);
  activeEconomyRef.current = activeEconomy;
  const handleEconomyChange = useCallback(
    (next: EconomyState) => {
      setLocalEconomy(next);
      onChangeEconomy?.(next);
    },
    [onChangeEconomy]
  );
  const [showGacha, setShowGacha] = useState(false);
  const [gachaTab, setGachaTab] = useState<'spin' | 'shop' | 'locker'>('spin');

  const prevKillsRef = useRef(0);
  const onAwardCoinsRef = useRef(onAwardCoins);
  onAwardCoinsRef.current = onAwardCoins;
  const onRanked3DResultRef = useRef(onRanked3DResult);
  onRanked3DResultRef.current = onRanked3DResult;
  const isRanked3DRef = useRef(isRanked3D);
  isRanked3DRef.current = isRanked3D;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [savedCustoms] = useState<CustomCharacterDef[]>(() =>
    customFightersProp && customFightersProp.length > 0 ? customFightersProp : loadCustomFighters()
  );
  const customList = customFightersProp ?? savedCustoms;
  const customListRef = useRef<CustomCharacterDef[]>(customList);
  customListRef.current = customList;

  const validInitialCustom = initialCustomId ? customList.find((c) => c.id === initialCustomId) ?? null : null;
  const rawInitialCharId: CharacterId = validInitialCustom ? validInitialCustom.baseTemplateId : initialCharacter;
  const resolvedInitialCharId: CharacterId =
    validInitialCustom || isFighterUnlocked(activeEconomy, rawInitialCharId) ? rawInitialCharId : 'yuji';

  const [charId, setCharId] = useState<CharacterId>(resolvedInitialCharId);
  const charIdRef = useRef<CharacterId>(resolvedInitialCharId);
  const [activeCustomId, setActiveCustomId] = useState<string | null>(validInitialCustom ? validInitialCustom.id : null);
  const activeCustomIdRef = useRef<string | null>(validInitialCustom ? validInitialCustom.id : null);

  const getActiveCustom = useCallback((): CustomCharacterDef | null => {
    const cid = activeCustomIdRef.current;
    if (!cid) return null;
    return customListRef.current.find((c) => c.id === cid) ?? null;
  }, []);

  const getActiveCfg = useCallback((): CharacterConfig => {
    const custom = getActiveCustom();
    if (custom) return buildCustomCharacterConfig(custom);
    return CHARACTERS[charIdRef.current];
  }, [getActiveCustom]);

  const getActiveSuperUlt = useCallback(() => {
    const custom = getActiveCustom();
    if (custom) return buildCustomSuperUltConfig(custom);
    return SUPER_ULTIMATES[charIdRef.current];
  }, [getActiveCustom]);

  const [connState, setConnState] = useState<'connecting' | 'connected' | 'reconnecting' | 'error'>('connecting');
  const [connError, setConnError] = useState<string | null>(null);
  const [activeRoomCode, setActiveRoomCode] = useState(roomCode || 'SHIBUYA-1');
  const [activeRoomKind, setActiveRoomKind] = useState<ServerKind>(serverKind === 'private' ? 'private' : 'public');
  const [isOwner, setIsOwner] = useState(false);
  const [reconnectTick, setReconnectTick] = useState(0);
  const clientIdRef = useRef<string>('');
  if (!clientIdRef.current && typeof window !== 'undefined') {
    clientIdRef.current = getOrCreateClientId();
  }
  const activeRoomRef = useRef<{
    roomType: JoinRoomMode;
    roomCode?: string;
    createPrivate?: boolean;
  }>({
    roomType: serverKind,
    roomCode,
    createPrivate,
  });
  const [psSettings, setPsSettings] = useState<PrivateServerSettings>({
    noCooldowns: false,
    infiniteUlt: false,
    lowGravity: false,
    destructibleMap: true,
    botsFight: true,
  });
  const psSettingsRef = useRef(psSettings);

  const [playerCount, setPlayerCount] = useState(1);
  const [kills, setKills] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedRoomId, setCopiedRoomId] = useState(false);
  const [shiftLock, setShiftLock] = useState(false);
  const shiftLockRef = useRef(false);
  const [lockedTargetName, setLockedTargetName] = useState<string | null>(null);
  const lockedTargetIdRef = useRef<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.55);
  const [musicTrack, setMusicTrack] = useState<HypeTrackId>('special-grade');
  const [showPauseMenu, setShowPauseMenu] = useState(false);
  const [superUltCine, setSuperUltCine] = useState<SuperUltCinematicData | null>(null);
  const handleSuperUltComplete = useCallback(() => setSuperUltCine(null), []);
  const [showPsPanel, setShowPsPanel] = useState(false);
  const [showCharSwitch, setShowCharSwitch] = useState(false);
  const [showChat, setShowChat] = useState(false);

  // Sync mute & volume without restarting the track
  useEffect(() => {
    hypeMusic.setMuted(musicMuted);
    hypeMusic.setVolume(musicVolume);
    if (!musicMuted) hypeMusic.unlock();
  }, [musicMuted, musicVolume]);

  // Sync hype music with 3D Shibuya arena
  useEffect(() => {
    hypeMusic.unlock();
    if (hypeMusic.getCustomAudioName()) {
      hypeMusic.startCustom();
    } else {
      hypeMusic.startSynth(musicTrack);
    }
    return () => {
      hypeMusic.stop();
    };
  }, [musicTrack]);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [callout, setCallout] = useState<{ text: string; color: string } | null>(null);
  const [cinematic, setCinematic] = useState<{
    id: number;
    kind: 'domain' | 'awaken' | 'super';
    eyebrow: string;
    title: string;
    casterName: string;
    characterId: CharacterId;
    color: string;
    accent: string;
    exiting: boolean;
  } | null>(null);
  const [showTouchControls, setShowTouchControls] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900 : false
  );

  // Local 3D fighter state ref (for silky 60fps local physics & combat)
  const localRef = useRef({
    id: '',
    x: 0,
    y: 0,
    z: 8,
    yaw: Math.PI,
    targetYaw: Math.PI,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    hp: 1000,
    maxHp: 1000,
    ult: 0,
    awakened: false,
    awakenedTimer: 0,
    awakenedMaxTimer: 20,
    mahoragaActive: false,
    superAwakened: false,
    superUlt: 0,
    blackHoleCharge: 0,
    blackHoleUsed: false,
    invulnerable: false,
    blocking: false,
    guardBrokenTimer: 0,
    hitstunTimer: 0,
    framedTimer: 0,
    dashCooldown: 0,
    dashCharges: 3,
    maxDashCharges: 3,
    pivotCooldown: 0,
    evasiveCooldown: 0,
    evasiveCharges: 3,
    maxEvasiveCharges: 3,
    evasiveInvulnTimer: 0,
    specialCooldown: 0,
    cooldowns: [0, 0, 0, 0] as [number, number, number, number],
    m1Step: 0,
    m1ResetTimer: 0,
    m1Cooldown: 0,
    actionType: null as string | null,
    actionMoveId: null as string | null,
    actionTimer: 0,
    actionElapsed: 0,
    animTime: 0,
    buffTimer: 0,
    airComboHits: 0,
    multiUseSlot: null as { index: 0 | 1 | 2 | 3; remaining: number; timer: number; moveId: string; label: string } | null,
    useTwiceReady: false,
    blackFlashChain: 0,
    blackFlashMax: 4,
    blackFlashSlot: 2 as 0 | 1 | 2 | 3,
    blackFlashWindow: 0,
    tojiWeapon: 'katana' as 'katana' | 'spear' | 'playful',
    camYaw: 0,
    camPitch: 0.34,
    camDist: 8.5,
  });

  const keysRef = useRef<Set<string>>(new Set());
  const blockHeldRef = useRef(false);
  const blackHoleHeldRef = useRef(false);
  const hGuardUntilRef = useRef(0);
  const touchMoveRef = useRef({ left: false, right: false });
  const joystickVecRef = useRef<JoystickVector>({ x: 0, y: 0 });
  const remotePlayersRef = useRef<Map<string, NetPlayerState>>(new Map());
  const dummiesRef = useRef<Map<string, NetPlayerState>>(new Map());
  const domainRef = useRef<NetDomainState | null>(null);
  const destroyedPropsRef = useRef<Set<string>>(new Set());
  const pebbleFlightRef = useRef<{
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    expiresAt: number;
  } | null>(null);
  const blueSingularityRef = useRef<{ x: number; y: number; z: number; expiresAt: number } | null>(null);

  const vfxMgrRef = useRef<VfxManager3D | null>(null);
  const mapRef = useRef<ShibuyaMapResult | null>(null);
  const shakeRef = useRef(0);
  const shakeKickRef = useRef<[number, number]>([0, 0]);
  const chromaRef = useRef(0);
  const flashRef = useRef(0);
  const shockwaveRef = useRef<{ radius: number; strength: number } | null>(null);
  const fovBoostRef = useRef(0);
  const calloutTimerRef = useRef(0);
  const cinematicCamRef = useRef<{ timer: number; maxTimer: number; mode: 'domain' | 'awaken' | 'super' } | null>(null);
  const cinematicIdRef = useRef(0);
  const cinematicTimeoutsRef = useRef<number[]>([]);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    p1: {
      hp: 1000,
      maxHp: 1000,
      ult: 0,
      awakened: false,
      awakenedTimer: 0,
      awakenedMaxTimer: 20,
      superAwakened: false,
      superUlt: 0,
      cooldowns: [0, 0, 0, 0],
      specialCooldown: 0,
      dashCooldown: 0,
      dashCharges: 3,
      maxDashCharges: 3,
      evasiveCooldown: 0,
      evasiveCharges: 3,
      maxEvasiveCharges: 3,
      specialMeter: 100,
      specialLabel: (validInitialCustom
        ? buildCustomCharacterConfig(validInitialCustom)
        : CHARACTERS[resolvedInitialCharId]
      ).specialName.toUpperCase(),
      blocking: false,
      guardBroken: false,
      comboDealt: 0,
      comboDamageDealt: 0,
      useTwiceReady: false,
      multiUseSlot: null,
      buffActive: false,
      airComboHits: 0,
      mahoragaActive: false,
    },
    p2: {
      hp: 1000,
      maxHp: 1000,
      ult: 0,
      awakened: false,
      awakenedTimer: 0,
      awakenedMaxTimer: 20,
      superAwakened: false,
      blocking: false,
      guardBroken: false,
      framed: false,
      mahoragaActive: false,
    },
    domainActive: null,
    domainClash: null,
    calloutText: null,
    calloutColor: '#38BDF8',
    matchTimer: 0,
    winner: null,
    bestCombo: 0,
  }));

  useEffect(() => {
    psSettingsRef.current = psSettings;
  }, [psSettings]);

  useEffect(() => {
    shiftLockRef.current = shiftLock;
  }, [shiftLock]);

  const showBanner = useCallback((text: string, color: string, dur = 1.6) => {
    setCallout({ text, color });
    calloutTimerRef.current = dur;
  }, []);

  const triggerCinematic = useCallback(
    (params: {
      kind: 'domain' | 'awaken' | 'super';
      eyebrow: string;
      title: string;
      casterName: string;
      characterId: CharacterId;
      color: string;
      accent?: string;
    }) => {
      for (const tid of cinematicTimeoutsRef.current) clearTimeout(tid);
      cinematicTimeoutsRef.current = [];
      const id = ++cinematicIdRef.current;
      const duration = params.kind === 'domain' ? 1.5 : params.kind === 'super' ? 1.4 : 1.25;
      cinematicCamRef.current = { timer: duration, maxTimer: duration, mode: params.kind };
      setCinematic({
        id,
        kind: params.kind,
        eyebrow: params.eyebrow,
        title: params.title,
        casterName: params.casterName,
        characterId: params.characterId,
        color: params.color,
        accent: params.accent || '#FFFFFF',
        exiting: false,
      });
      const tOut = window.setTimeout(() => {
        setCinematic((prev) => (prev && prev.id === id ? { ...prev, exiting: true } : prev));
      }, Math.round((duration - 0.32) * 1000));
      const tEnd = window.setTimeout(() => {
        setCinematic((prev) => (prev && prev.id === id ? null : prev));
      }, Math.round(duration * 1000));
      cinematicTimeoutsRef.current.push(tOut, tEnd);
    },
    []
  );

  useEffect(() => {
    return () => {
      for (const tid of cinematicTimeoutsRef.current) clearTimeout(tid);
      cinematicTimeoutsRef.current = [];
    };
  }, []);

  const getCurrentMoves = useCallback((): [MoveDefinition, MoveDefinition, MoveDefinition, MoveDefinition] => {
    const loc = localRef.current;
    const cfg = getActiveCfg();
    if (loc.mahoragaActive && !activeCustomIdRef.current) return MAHORAGA_MOVES;
    if (loc.superAwakened) return getSuperAwakenedMoves(cfg);
    if (loc.awakened) return cfg.awakenedMoves;
    return cfg.baseMoves;
  }, [getActiveCfg]);

  const findEntityById = useCallback((id: string): NetPlayerState | null => {
    const p = remotePlayersRef.current.get(id);
    if (p && p.hp > 0) return p;
    const d = dummiesRef.current.get(id);
    if (d && d.hp > 0) return d;
    return null;
  }, []);

  const findNearestTarget = useCallback(
    (maxDist = 28): NetPlayerState | null => {
      const loc = localRef.current;
      if (lockedTargetIdRef.current) {
        const locked = findEntityById(lockedTargetIdRef.current);
        if (locked && Math.hypot(locked.x - loc.x, locked.z - loc.z) <= Math.max(maxDist, 48)) {
          return locked;
        }
      }
      let best: NetPlayerState | null = null;
      let bestD = maxDist;
      for (const p of remotePlayersRef.current.values()) {
        if (p.id === loc.id || p.hp <= 0) continue;
        const d = Math.hypot(p.x - loc.x, p.z - loc.z);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      for (const d of dummiesRef.current.values()) {
        if (d.hp <= 0) continue;
        const dist = Math.hypot(d.x - loc.x, d.z - loc.z);
        if (dist < bestD) {
          bestD = dist;
          best = d;
        }
      }
      return best;
    },
    [findEntityById]
  );

  const toggleLockOn = useCallback(() => {
    if (lockedTargetIdRef.current) {
      lockedTargetIdRef.current = null;
      setLockedTargetName(null);
      showBanner('LOCK-ON RELEASED', '#94A3B8', 0.9);
      return;
    }
    const loc = localRef.current;
    let best: NetPlayerState | null = null;
    let bestD = 48;
    const consider = (p: NetPlayerState) => {
      if (p.id === loc.id || p.hp <= 0) return;
      const d = Math.hypot(p.x - loc.x, p.z - loc.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    };
    remotePlayersRef.current.forEach(consider);
    dummiesRef.current.forEach(consider);
    if (best !== null) {
      const target = best as NetPlayerState;
      lockedTargetIdRef.current = target.id;
      setLockedTargetName(target.name);
      showBanner(`LOCKED ON: ${target.name.toUpperCase()}`, '#38BDF8', 1.1);
    } else {
      showBanner('NO TARGET IN RANGE', '#64748B', 0.8);
    }
  }, [showBanner]);

  const sendCastMove = useCallback(
    (payload: {
      moveId: string;
      moveKind: string;
      moveName: string;
      damage: number;
      range: number;
      radius: number;
      guardBreak: boolean;
      unblockable?: boolean;
      color: string;
      accentColor: string;
      origin: [number, number, number];
      dir: [number, number, number];
      isBeam?: boolean;
      isVerticalBeam?: boolean;
      isDomain?: boolean;
      isBlackFlash?: boolean;
      duration?: number;
    }) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'cast_move', ...payload }));
      }
    },
    []
  );

  // Trigger M1 Combo / Uppercut / Downslam
  const triggerM1 = useCallback((forceDownslam = false) => {
    const loc = localRef.current;
    if (loc.m1Cooldown > 0 || loc.hitstunTimer > 0 || loc.framedTimer > 0 || loc.guardBrokenTimer > 0) return;

    const cfg = getActiveCfg();
    const target = findNearestTarget(8.5);
    if (target) {
      loc.targetYaw = Math.atan2(target.x - loc.x, target.z - loc.z);
      loc.yaw = dampAngle(loc.yaw, loc.targetYaw, 35, 0.04);
    }

    const keys = keysRef.current;
    const isUppercut =
      !forceDownslam && loc.grounded && (keys.has('Space') || (loc.m1Step === 3 && keys.has('KeyW')));
    const isDownslam =
      forceDownslam ||
      (!loc.grounded && (loc.m1Step >= 1 || keys.has('KeyS') || keys.has('ArrowDown'))) ||
      (loc.grounded && loc.m1Step === 3 && (keys.has('KeyS') || keys.has('ArrowDown')));
    const isFinal = loc.m1Step >= 3 || isDownslam || isUppercut;

    loc.m1Step = (loc.m1Step + 1) % 4;
    loc.m1ResetTimer = 1.1;
    loc.m1Cooldown = isFinal ? 0.38 : 0.22;
    loc.actionType = isUppercut ? 'uppercut' : isDownslam ? 'downslam' : 'm1';
    loc.actionMoveId = loc.actionType;
    loc.actionTimer = isDownslam ? 0.34 : 0.28;
    loc.actionElapsed = 0;

    if (isDownslam) {
      // Real JJS Air/Hop Downslam: slam downward into the ground & crater shockwave!
      if (loc.grounded) {
        loc.y += 1.65;
        loc.grounded = false;
      }
      loc.vy = -26;
      loc.vx += Math.sin(loc.yaw) * 8.5;
      loc.vz += Math.cos(loc.yaw) * 8.5;
      shakeRef.current = Math.max(shakeRef.current, 0.55);
      chromaRef.current = Math.max(chromaRef.current, 0.34);
      shakeKickRef.current = [Math.sin(loc.yaw) * 0.45, -0.55];
    } else if (isUppercut) {
      loc.vy = 11.5;
      loc.grounded = false;
      loc.vx += Math.sin(loc.yaw) * 5.5;
      loc.vz += Math.cos(loc.yaw) * 5.5;
    } else {
      // Slight forward step like JJS M1s
      loc.vx += Math.sin(loc.yaw) * 6.5;
      loc.vz += Math.cos(loc.yaw) * 6.5;
    }

    soundEngine.playHit(isFinal || isUppercut || isDownslam);

    if (loc.awakened && !loc.superAwakened) {
      loc.superUlt = Math.min(100, loc.superUlt + 12);
    }

    const dx = Math.sin(loc.yaw);
    const dz = Math.cos(loc.yaw);
    const superBonus = loc.superAwakened ? 1.2 : 1.0;
    const cid = charIdRef.current;
    const isWeaponUser =
      cid === 'yuta' ||
      cid === 'toji' ||
      cid === 'maki' ||
      cid === 'nanami' ||
      cid === 'higuruma' ||
      cid === 'kuro' ||
      cid === 'haruta' ||
      cid === 'meimei' ||
      cid === 'kashimo' ||
      cid === 'charles' ||
      cid === 'nobara' ||
      cid === 'geto' ||
      cid === 'kusakabe' ||
      cid === 'yorozu';
    const tojiBonus =
      cid === 'toji'
        ? loc.tojiWeapon === 'playful'
          ? 10
          : loc.tojiWeapon === 'katana'
          ? 6
          : 4
        : 0;
    const tojiGuardBreak = cid === 'toji' && loc.tojiWeapon === 'spear' && (loc.m1Step === 2 || isFinal);
    const higuExecBonus = cid === 'higuruma' && (loc.awakened || loc.superAwakened) ? 8 : 0;
    const baseRange = isDownslam
      ? 4.6
      : loc.mahoragaActive
      ? 5.2
      : cid === 'toji' && loc.tojiWeapon === 'spear'
      ? 4.95
      : isWeaponUser
      ? 4.7
      : 3.85;
    sendCastMove({
      moveId: loc.actionType,
      moveKind: loc.actionType,
      moveName: isUppercut ? 'Uppercut' : isDownslam ? 'Downslam' : `M1 #${loc.m1Step}`,
      damage: Math.round(
        (cfg.m1Damage + (isDownslam ? 9 : isFinal ? 5 : 0) + (loc.mahoragaActive ? 6 : 0) + tojiBonus + higuExecBonus) * superBonus
      ),
      range: baseRange,
      radius: isDownslam || (cid === 'toji' && loc.tojiWeapon === 'playful') ? 2.9 : isWeaponUser ? 2.45 : 2.2,
      guardBreak: isDownslam || tojiGuardBreak,
      color: cid === 'higuruma' && (loc.awakened || loc.superAwakened) ? '#FDE047' : cfg.primaryColor,
      accentColor: '#FFFFFF',
      origin: [loc.x, loc.y + 1.35, loc.z],
      dir: [dx, 0, dz],
      duration: 0.25,
    });
  }, [findNearestTarget, sendCastMove]);

  // Trigger Skill 1-4
  const triggerSkill = useCallback(
    (index: 0 | 1 | 2 | 3) => {
      const loc = localRef.current;
      if (loc.hitstunTimer > 0 || loc.framedTimer > 0 || loc.guardBrokenTimer > 0) return;

      const moves = getCurrentMoves();
      const move = moves[index];
      const noCd = psSettingsRef.current.noCooldowns;

      // Yuji 4x Black Flash Chain & Yuta Black Flash follow-up!
      if (loc.useTwiceReady && index === loc.blackFlashSlot) {
        const nextChain = loc.blackFlashChain + 1;
        const maxChain = loc.blackFlashMax;
        const isYutaBF = charIdRef.current === 'yuta';
        loc.blackFlashChain = nextChain;
        const target = findNearestTarget(11.5);
        if (target) {
          loc.yaw = Math.atan2(target.x - loc.x, target.z - loc.z);
          loc.x += Math.sin(loc.yaw) * Math.min(5.5, Math.hypot(target.x - loc.x, target.z - loc.z) - 1.5);
          loc.z += Math.cos(loc.yaw) * Math.min(5.5, Math.hypot(target.x - loc.x, target.z - loc.z) - 1.5);
        }
        soundEngine.playBlackFlash();
        shakeRef.current = Math.max(shakeRef.current, Math.min(1.25, 0.9 + nextChain * 0.08));
        chromaRef.current = Math.max(chromaRef.current, Math.min(1.38, 1.05 + nextChain * 0.08));
        flashRef.current = Math.max(flashRef.current, 0.32);
        shockwaveRef.current = { radius: 0.04, strength: 0.036 + nextChain * 0.004 };
        fovBoostRef.current = Math.max(fovBoostRef.current, 7.2 + nextChain * 0.8);
        loc.actionType = 'move';
        loc.actionMoveId = 'black-flash';
        loc.actionTimer = 0.42;
        loc.actionElapsed = 0;
        const bannerText = isYutaBF
          ? 'YUTA BLACK FLASH!'
          : nextChain >= maxChain
          ? `BLACK FLASH x${nextChain} · FINISHER!`
          : `BLACK FLASH x${nextChain}! (${maxChain - nextChain} LEFT)`;
        showBanner(bannerText, isYutaBF ? '#EC4899' : '#EF4444', 1.35);
        sendCastMove({
          moveId: 'black-flash',
          moveKind: 'ground-slam',
          moveName: isYutaBF ? 'Yuta Black Flash' : `Black Flash x${nextChain}`,
          damage: move.damage * (isYutaBF ? 1.55 : 1.05 + nextChain * 0.2),
          range: 5.8,
          radius: 3.5 + nextChain * 0.2,
          guardBreak: true,
          unblockable: true,
          color: isYutaBF ? '#EC4899' : '#EF4444',
          accentColor: '#09090B',
          origin: [loc.x, loc.y + 1.35, loc.z],
          dir: [Math.sin(loc.yaw), 0, Math.cos(loc.yaw)],
          isBlackFlash: true,
          duration: 0.5,
        });
        if (nextChain >= maxChain) {
          loc.useTwiceReady = false;
          loc.blackFlashChain = 0;
          loc.multiUseSlot = null;
          loc.cooldowns[index] = noCd ? 0 : move.cooldown;
        } else {
          loc.multiUseSlot = {
            index,
            remaining: maxChain - nextChain,
            timer: 2.2,
            moveId: move.id,
            label: `BF ${nextChain + 1}/${maxChain}`,
          };
        }
        return;
      }

      if (!noCd && loc.cooldowns[index] > 0.05 && !(loc.multiUseSlot?.index === index && loc.multiUseSlot.remaining > 0)) {
        return;
      }

      if (move.useTwice && (!loc.multiUseSlot || loc.multiUseSlot.index !== index)) {
        loc.multiUseSlot = {
          index,
          remaining: (move.maxUses ?? 2) - 1,
          timer: 4.5,
          moveId: move.id,
          label: move.name,
        };
      } else if (loc.multiUseSlot && loc.multiUseSlot.index === index) {
        loc.multiUseSlot.remaining -= 1;
        if (loc.multiUseSlot.remaining <= 0) {
          loc.multiUseSlot = null;
          loc.cooldowns[index] = noCd ? 0 : move.cooldown;
        }
      } else {
        loc.cooldowns[index] = noCd ? 0 : move.cooldown;
      }

      if (move.id === 'divergent-fist') {
        loc.useTwiceReady = true;
        loc.blackFlashSlot = 2;
        loc.blackFlashChain = 0;
        loc.blackFlashMax = 4;
      } else if (move.id === 'elbow-rush' || move.id === 'su-yuta-black-flash') {
        loc.useTwiceReady = true;
        loc.blackFlashSlot = 0;
        loc.blackFlashChain = 0;
        loc.blackFlashMax = 1;
      }

      let target = findNearestTarget(move.targetHoming ? 34 : 24);
      let aimYaw = target
        ? Math.atan2(target.x - loc.x, target.z - loc.z)
        : loc.yaw;
      let dirVecY = 0;

      // Gojo Ult: Shoot Reversal Red at active Blue Singularity -> Unlimited Hollow 200% Purple!
      const activeBlue =
        charIdRef.current === 'gojo' &&
        (move.id === 'twin-red' || move.id === 'reversal-red' || move.id === 'super-gojo') &&
        blueSingularityRef.current &&
        Date.now() <= blueSingularityRef.current.expiresAt
          ? blueSingularityRef.current
          : null;

      if (activeBlue) {
        const bx = activeBlue.x - loc.x;
        const by = activeBlue.y - (loc.y + 1.45);
        const bz = activeBlue.z - loc.z;
        const bDist = Math.hypot(bx, bz) || 1;
        const camFwdX = -Math.sin(loc.camYaw);
        const camFwdZ = -Math.cos(loc.camYaw);
        const charFwdX = Math.sin(loc.yaw);
        const charFwdZ = Math.cos(loc.yaw);
        const dotCam = (bx / bDist) * camFwdX + (bz / bDist) * camFwdZ;
        const dotChar = (bx / bDist) * charFwdX + (bz / bDist) * charFwdZ;
        if (bDist <= 42 && (dotCam >= 0.1 || dotChar >= 0.1 || bDist <= 10)) {
          aimYaw = Math.atan2(bx, bz);
          loc.targetYaw = aimYaw;
          dirVecY = by / (Math.hypot(bx, by, bz) || 1);
          target = null;
        }
      }

      if (target && (lockedTargetIdRef.current === target.id || move.targetHoming || move.kind === 'beam' || move.kind === 'hold-beam' || move.kind === 'repel-blast' || move.kind === 'pull-orb' || move.kind === 'fuga-arrow' || move.kind === 'world-slash')) {
        loc.targetYaw = aimYaw;
      }

      const dx = Math.sin(aimYaw);
      const dz = Math.cos(aimYaw);

      loc.actionType = 'move';
      loc.actionMoveId = move.id;
      loc.actionTimer = Math.max(0.35, move.duration);
      loc.actionElapsed = 0;

      // Dash/lunge/dive movement for all kinetic skills
      if (move.kind === 'rapid-rush' || move.kind === 'combo-rush' || move.kind === 'blitz-tackle' || move.kind === 'cleave-grab' || move.kind === 'direction-kick') {
        loc.vx = dx * 22;
        loc.vz = dz * 22;
        fovBoostRef.current = Math.max(fovBoostRef.current, 4.5);
      } else if (move.kind === 'dive-kick') {
        if (loc.grounded) {
          loc.y += 2.2;
          loc.grounded = false;
        }
        loc.vx = dx * 20;
        loc.vz = dz * 20;
        loc.vy = -18;
      } else if (move.kind === 'target-slash' && target) {
        loc.x = target.x - dx * 2.2;
        loc.z = target.z - dz * 2.2;
        fovBoostRef.current = Math.max(fovBoostRef.current, 5.5);
      } else if (move.kind === 'launcher-kick' || move.kind === 'uppercut-surge') {
        loc.vy = Math.max(loc.vy, 11);
        loc.vx = dx * 7;
        loc.vz = dz * 7;
        loc.grounded = false;
      } else if (move.kind === 'buff-surge') {
        loc.buffTimer = 6.0;
        loc.hp = Math.min(loc.maxHp, loc.hp + 35);
      }

      if (move.id === 'pebble-throw' && charIdRef.current === 'todo') {
        pebbleFlightRef.current = {
          x: loc.x + dx * 1.2,
          y: loc.y + 1.4,
          z: loc.z + dz * 1.2,
          vx: dx * 24,
          vy: 0,
          vz: dz * 24,
          expiresAt: performance.now() + 820,
        };
      }

      // Megumi Mahoraga transformation!
      if (move.id === 'summon-mahoraga' && charIdRef.current === 'megumi') {
        loc.mahoragaActive = true;
        loc.awakened = true;
        loc.awakenedTimer = Math.max(loc.awakenedTimer, 22);
        loc.awakenedMaxTimer = 22;
        loc.hp = Math.min(loc.maxHp, loc.hp + 110);
        showBanner('WITH THIS TREASURE, I SUMMON... MAHORAGA!', '#F59E0B', 2.2);
      }

      const activeCustomForMove = getActiveCustom();
      const customMoveRecipe = activeCustomForMove
        ? (loc.superAwakened
            ? activeCustomForMove.superAwakenedMoves
            : loc.awakened
            ? activeCustomForMove.awakenedMoves
            : activeCustomForMove.baseMoves)[index]?.recipe
        : undefined;
      const customSteps = customMoveRecipe?.steps ?? [];

      const isVerticalBeam =
        move.id === 'cannon-barrage' ||
        move.id === 'sky-lightning-bolt' ||
        move.id === 'soul-resonance' ||
        move.id === 'subzero-pillar' ||
        move.id === 'sketchbook-drop' ||
        customMoveRecipe?.delivery === 'sky-drop' ||
        customSteps.some((s) => s.action === 'sky-bolt');
      const isBeam =
        move.kind === 'beam' ||
        move.kind === 'hold-beam' ||
        customMoveRecipe?.delivery === 'beam' ||
        customSteps.some((s) => s.action === 'beam');
      const isDomain = move.kind === 'domain-cast';
      const isBlackFlash =
        move.id === 'final-black-flash' ||
        move.id === 'ratio-black-flash' ||
        move.id === 'brothers' ||
        move.id === 'resonance-black-flash' ||
        customMoveRecipe?.status === 'black-flash-chain' ||
        customSteps.some((s) => s.status === 'black-flash-chain');

      if (isBeam || isVerticalBeam || isDomain || isBlackFlash) {
        soundEngine.playBlackFlash();
        shakeRef.current = Math.max(shakeRef.current, isDomain ? 1.15 : 0.88);
        chromaRef.current = Math.max(chromaRef.current, isDomain ? 1.25 : 0.95);
        fovBoostRef.current = Math.max(fovBoostRef.current, isDomain ? 10.5 : 8.2);
        if (isDomain || isBlackFlash) {
          flashRef.current = Math.max(flashRef.current, isDomain ? 0.28 : 0.34);
          shockwaveRef.current = { radius: 0.03, strength: isDomain ? 0.048 : 0.036 };
        }
      } else {
        soundEngine.playSlash();
        if (
          move.kind === 'ground-slam' ||
          move.kind === 'radial-slashes' ||
          move.kind === 'world-slash' ||
          move.kind === 'meteor-drop' ||
          move.kind === 'repel-blast'
        ) {
          shakeRef.current = Math.max(shakeRef.current, 0.52);
          chromaRef.current = Math.max(chromaRef.current, 0.45);
          fovBoostRef.current = Math.max(fovBoostRef.current, 4.8);
        }
      }
      soundEngine.playVoiceLine(charIdRef.current, move.name, isDomain || isBlackFlash ? 'high' : 'normal');

      if (isDomain) {
        triggerCinematic({
          kind: 'domain',
          eyebrow: '領域展開 · DOMAIN EXPANSION',
          title: move.name.toUpperCase(),
          casterName: playerName,
          characterId: charIdRef.current,
          color: move.color,
          accent: move.accentColor,
        });
      } else if (move.id === 'die-speech') {
        showBanner('"...DIE!"', '#A855F7', 1.8);
      } else if (move.id === 'summon-mahoraga') {
        triggerCinematic({
          kind: 'awaken',
          eyebrow: 'TEN SHADOWS RITUAL',
          title: 'DIVINE GENERAL MAHORAGA',
          casterName: playerName,
          characterId: charIdRef.current,
          color: '#F59E0B',
          accent: '#FFFFFF',
        });
      } else if (
        move.id === 'bajrang-gun' ||
        move.id === 'su-luffy-bajrang-max' ||
        (move.kind === 'meteor-drop' && charIdRef.current === 'luffy')
      ) {
        triggerCinematic({
          kind: 'awaken',
          eyebrow: "GEAR 5 · CONQUEROR'S HAKI",
          title: 'GOMU GOMU NO... BAJRANG GUN!',
          casterName: playerName,
          characterId: charIdRef.current,
          color: '#EF4444',
          accent: '#FDE047',
        });
      }

      const targetOrigin: [number, number, number] =
        (isVerticalBeam || move.kind === 'target-swarm' || move.kind === 'target-pull' || move.kind === 'target-slash' || move.kind === 'swarm-bite' || move.kind === 'meteor-drop' || move.kind === 'crush-doors') && target
          ? [target.x, target.y + 1.4, target.z]
          : [loc.x, loc.y + 1.45, loc.z];

      const rangeMeters = Math.max(4, Math.min(34, move.range / 28));
      const beamDuration =
        move.id === 'max-granite-blast'
          ? 2.3
          : charIdRef.current === 'ryu' && isBeam
          ? 1.75
          : isVerticalBeam
          ? 1.65
          : isBeam
          ? 1.3
          : move.duration;

      if (loc.awakened && !loc.superAwakened) {
        loc.superUlt = Math.min(100, loc.superUlt + 22);
      }

      sendCastMove({
        moveId: move.id,
        moveKind: move.kind,
        moveName: move.name,
        damage: Math.round(move.damage * (loc.superAwakened ? 1.2 : 1.0)),
        range: rangeMeters,
        radius: isDomain ? 19 : isBeam || isVerticalBeam ? 3.8 : move.kind === 'ground-slam' || move.kind === 'radial-slashes' ? 5.5 : 2.8,
        guardBreak: move.guardBreak,
        unblockable: move.unblockable,
        color: move.color,
        accentColor: move.accentColor,
        origin: targetOrigin,
        dir: [dx, dirVecY, dz],
        isBeam,
        isVerticalBeam,
        isDomain,
        isBlackFlash,
        duration: beamDuration,
      });
    },
    [findNearestTarget, getCurrentMoves, playerName, sendCastMove, showBanner, triggerCinematic]
  );

  // Trigger R Special
  const triggerSpecial = useCallback(() => {
    const loc = localRef.current;
    const cfg = getActiveCfg();
    const noCd = psSettingsRef.current.noCooldowns;
    const todoInfSwap = charIdRef.current === 'todo' && (loc.awakened || loc.superAwakened);
    if (!noCd && !todoInfSwap && loc.specialCooldown > 0.05) return;

    loc.specialCooldown = noCd || todoInfSwap ? 0 : cfg.specialCooldown;
    loc.actionType = 'special';
    loc.actionMoveId = charIdRef.current === 'todo' ? 'boogie-woogie' : 'special';
    loc.actionTimer = 0.35;
    loc.actionElapsed = 0;

    if (charIdRef.current === 'todo') {
      const activePebble =
        pebbleFlightRef.current && performance.now() <= pebbleFlightRef.current.expiresAt
          ? pebbleFlightRef.current
          : null;

      if (activePebble) {
        const oldX = loc.x;
        const oldY = loc.y;
        const oldZ = loc.z;
        const destX = THREE.MathUtils.clamp(activePebble.x, -40.5, 40.5);
        const destZ = THREE.MathUtils.clamp(activePebble.z, -40.5, 40.5);
        pebbleFlightRef.current = null;
        loc.x = destX;
        loc.z = destZ;
        loc.vx = 0;
        loc.vy = 0;
        loc.vz = 0;
        const near = findNearestTarget(28);
        if (near) {
          loc.yaw = Math.atan2(near.x - loc.x, near.z - loc.z);
          loc.targetYaw = loc.yaw;
        }
        loc.buffTimer = Math.max(loc.buffTimer, 2.5);
        soundEngine.playDash();
        soundEngine.playVoiceLine('todo', 'Boogie Woogie!', 'high');
        showBanner('BOOGIE WOOGIE (PEBBLE)!', '#38BDF8', 1.2);
        vfxMgrRef.current?.spawnFromEvent({
          actorId: loc.id,
          actorName: playerName,
          characterId: 'todo',
          moveId: 'boogie-woogie',
          moveKind: 'special',
          moveName: 'Boogie Woogie',
          color: '#38BDF8',
          accentColor: '#FBBF24',
          origin: [oldX, oldY + 1.4, oldZ],
          dir: [Math.sin(loc.yaw), 0, Math.cos(loc.yaw)],
          radius: 3.0,
          range: 3.0,
          duration: 0.45,
          hits: [],
        });
        sendCastMove({
          moveId: 'boogie-woogie',
          moveKind: 'special',
          moveName: 'Boogie Woogie',
          damage: 0,
          range: 3,
          radius: 3,
          guardBreak: false,
          color: '#38BDF8',
          accentColor: '#FBBF24',
          origin: [loc.x, loc.y + 1.4, loc.z],
          dir: [Math.sin(loc.yaw), 0, Math.cos(loc.yaw)],
          duration: 0.45,
        });
        return;
      }

      const target = findNearestTarget(30);
      if (target) {
        const oldX = loc.x;
        const oldZ = loc.z;
        loc.x = target.x;
        loc.y = target.y;
        loc.z = target.z;
        loc.vx = 0;
        loc.vy = 0;
        loc.vz = 0;
        loc.grounded = loc.y <= 0.15;
        loc.yaw = Math.atan2(oldX - target.x, oldZ - target.z);
        loc.targetYaw = loc.yaw;
        loc.buffTimer = Math.max(loc.buffTimer, 2.5);
        soundEngine.playDash();
        soundEngine.playVoiceLine('todo', 'Boogie Woogie!', 'high');
        shakeRef.current = Math.max(shakeRef.current, 0.28);
        showBanner('BOOGIE WOOGIE!', '#38BDF8', 1.1);
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'boogie_swap', targetId: target.id }));
        }
        return;
      }

      soundEngine.playDash();
      showBanner('BOOGIE WOOGIE (NO TARGET)', '#94A3B8', 0.9);
      sendCastMove({
        moveId: 'boogie-woogie',
        moveKind: 'special',
        moveName: 'Boogie Woogie',
        damage: 0,
        range: 3,
        radius: 3,
        guardBreak: false,
        color: '#38BDF8',
        accentColor: '#FBBF24',
        origin: [loc.x, loc.y + 1.4, loc.z],
        dir: [Math.sin(loc.yaw), 0, Math.cos(loc.yaw)],
        duration: 0.45,
      });
      return;
    }

    const target = findNearestTarget(24);
    if (charIdRef.current === 'toji') {
      loc.tojiWeapon = loc.tojiWeapon === 'katana' ? 'spear' : loc.tojiWeapon === 'spear' ? 'playful' : 'katana';
      const wName =
        loc.tojiWeapon === 'katana'
          ? 'SPLIT SOUL KATANA'
          : loc.tojiWeapon === 'spear'
          ? 'INVERTED SPEAR OF HEAVEN'
          : 'PLAYFUL CLOUD';
      loc.vx = Math.sin(loc.yaw) * 18;
      loc.vz = Math.cos(loc.yaw) * 18;
      loc.buffTimer = Math.max(loc.buffTimer, 3.0);
      soundEngine.playDash();
      soundEngine.playVoiceLine('toji', wName, 'high');
      showBanner(`TOOL SWAP: ${wName}!`, '#A855F7', 1.2);
      sendCastMove({
        moveId: 'special',
        moveKind: 'special',
        moveName: wName,
        damage: 0,
        range: 4,
        radius: 3,
        guardBreak: false,
        color: '#A855F7',
        accentColor: '#FDE047',
        origin: [loc.x, loc.y + 1.4, loc.z],
        dir: [Math.sin(loc.yaw), 0, Math.cos(loc.yaw)],
        duration: 0.35,
      });
      return;
    }

    if (charIdRef.current === 'gojo') {
      if (target) {
        const tx = target.x - Math.sin(target.yaw) * 2.4;
        const tz = target.z - Math.cos(target.yaw) * 2.4;
        loc.x = tx;
        loc.z = tz;
        loc.yaw = Math.atan2(target.x - loc.x, target.z - loc.z);
        loc.targetYaw = loc.yaw;
        showBanner('LIMITLESS BLINK!', cfg.primaryColor, 1.0);
      }
    } else if (charIdRef.current === 'maki' || charIdRef.current === 'uro' || charIdRef.current === 'uraume' || charIdRef.current === 'yorozu') {
      loc.vy = 13;
      loc.vx = Math.sin(loc.yaw) * 16;
      loc.vz = Math.cos(loc.yaw) * 16;
      loc.grounded = false;
    } else if (charIdRef.current === 'kusakabe') {
      loc.buffTimer = Math.max(loc.buffTimer, 2.2);
      showBanner('SIMPLE DOMAIN PARRY!', cfg.primaryColor, 1.0);
    } else if (charIdRef.current === 'yuki') {
      showBanner('GARUDA MASS LAUNCH!', cfg.primaryColor, 1.0);
    } else if (charIdRef.current === 'geto') {
      showBanner('CURSE MANIPULATION SWARM!', cfg.primaryColor, 1.0);
    }

    soundEngine.playDash();
    sendCastMove({
      moveId: 'special',
      moveKind: 'special',
      moveName: cfg.specialName,
      damage:
        charIdRef.current === 'nobara' ||
        charIdRef.current === 'kashimo' ||
        charIdRef.current === 'yuki' ||
        charIdRef.current === 'geto'
          ? 28
          : 0,
      range: 14,
      radius: 3.4,
      guardBreak: charIdRef.current === 'yuki',
      color: cfg.primaryColor,
      accentColor: cfg.secondaryColor,
      origin: [loc.x, loc.y + 1.4, loc.z],
      dir: [Math.sin(loc.yaw), 0, Math.cos(loc.yaw)],
      duration: 0.4,
    });
  }, [findNearestTarget, playerName, sendCastMove, showBanner]);

  // Trigger Q Multi-Dash / Side-Step / Combo Escape Evasive (3 charges each!)
  const triggerDash = useCallback(() => {
    const loc = localRef.current;
    const isTrapped = loc.hitstunTimer > 0.05 || loc.guardBrokenTimer > 0.05 || loc.framedTimer > 0.05;
    if (isTrapped && loc.evasiveCharges > 0) {
      loc.hitstunTimer = 0;
      loc.guardBrokenTimer = 0;
      loc.framedTimer = 0;
      loc.actionType = null;
      loc.actionTimer = 0;
      loc.evasiveCharges = Math.max(0, loc.evasiveCharges - 1);
      if (loc.evasiveCooldown <= 0) {
        loc.evasiveCooldown = psSettingsRef.current.noCooldowns ? 1.0 : 4.5;
      }
      loc.evasiveInvulnTimer = 0.55;
      loc.invulnerable = true;
      showBanner(`EVASIVE ESCAPE! (${loc.evasiveCharges}/${loc.maxEvasiveCharges})`, '#38BDF8', 0.9);
    } else if (loc.dashCharges <= 0) {
      return;
    } else {
      loc.dashCharges = Math.max(0, loc.dashCharges - 1);
      if (loc.dashCooldown <= 0) {
        loc.dashCooldown = psSettingsRef.current.noCooldowns ? 0.2 : 0.95;
      }
    }

    const keys = keysRef.current;
    let inX = 0;
    let inZ = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft') || touchMoveRef.current.left) inX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight') || touchMoveRef.current.right) inX += 1;
    if (Math.abs(joystickVecRef.current.x) > 0.05 || Math.abs(joystickVecRef.current.y) > 0.05) {
      inX += joystickVecRef.current.x;
      inZ += joystickVecRef.current.y;
    }

    let dx = Math.sin(loc.yaw);
    let dz = Math.cos(loc.yaw);
    if (inX !== 0 || inZ !== 0) {
      const sinY = Math.sin(loc.camYaw);
      const cosY = Math.cos(loc.camYaw);
      _moveDir.set(inX * cosY + inZ * sinY, 0, -inX * sinY + inZ * cosY).normalize();
      dx = _moveDir.x;
      dz = _moveDir.z;
    } else if (isTrapped) {
      // Back-dash away from threat on combo escape when no direction is held
      dx = -dx;
      dz = -dz;
    }

    const burstSpeed = isTrapped ? 31 : 27;
    loc.vx = dx * burstSpeed;
    loc.vz = dz * burstSpeed;
    if (isTrapped) {
      loc.vy = Math.max(loc.vy, 6.0);
      loc.grounded = false;
    }
    fovBoostRef.current = Math.max(fovBoostRef.current, isTrapped ? 6.5 : 4.2);
    // Pivot toward nearest target within close dash range if side-dashing around them!
    const near = findNearestTarget(7.5);
    if (near && (inX !== 0 || inZ === 0)) {
      loc.targetYaw = Math.atan2(near.x - loc.x, near.z - loc.z);
    }
    soundEngine.playDash();
  }, [findNearestTarget, showBanner]);

  // Trigger E / X Quick Pivot (Lock-On Flank Step OR 180° Quick Turn Pivot!)
  const triggerPivot = useCallback(() => {
    const loc = localRef.current;
    if (loc.hitstunTimer > 0 || loc.framedTimer > 0) return;
    if (loc.pivotCooldown > 0.05) return;
    loc.pivotCooldown = psSettingsRef.current.noCooldowns ? 0.15 : 0.65;

    const locked = lockedTargetIdRef.current ? findEntityById(lockedTargetIdRef.current) : findNearestTarget(9.5);
    if (locked) {
      // Flank pivot step around target to catch their back!
      const sideSign = keysRef.current.has('KeyA') ? -1 : 1;
      const toX = locked.x - loc.x;
      const toZ = locked.z - loc.z;
      const dist = Math.hypot(toX, toZ) || 1;
      const nx = toX / dist;
      const nz = toZ / dist;
      const perpX = -nz * sideSign;
      const perpZ = nx * sideSign;
      loc.vx = (nx * 0.65 + perpX * 0.95) * 23;
      loc.vz = (nz * 0.65 + perpZ * 0.95) * 23;
      loc.targetYaw = Math.atan2(locked.x - loc.x, locked.z - loc.z);
      loc.yaw = loc.targetYaw;
      showBanner('PIVOT STEP!', '#38BDF8', 0.75);
    } else {
      // Instant 180-degree turnaround pivot!
      loc.targetYaw = loc.yaw + Math.PI;
      loc.yaw = loc.targetYaw;
      loc.camYaw = loc.camYaw + Math.PI;
      showBanner('180° PIVOT!', '#FBBF24', 0.65);
    }
    soundEngine.playDash();
  }, [findEntityById, findNearestTarget, showBanner]);

  // Trigger G Awakening / Domain OR Stage-2 Super Ultimate!
  const triggerAwaken = useCallback(() => {
    const loc = localRef.current;
    const cfg = getActiveCfg();
    const activeCustom = getActiveCustom();

    // Stage 2 Super Ultimate for ALL fighters + Custom Fighters!
    if (loc.awakened && !loc.superAwakened && (loc.superUlt >= 100 || psSettingsRef.current.infiniteUlt)) {
      const su = getActiveSuperUlt();
      const target = findNearestTarget(36);
      if (target) {
        loc.yaw = Math.atan2(target.x - loc.x, target.z - loc.z);
      }
      const dx = Math.sin(loc.yaw);
      const dz = Math.cos(loc.yaw);

      loc.superUlt = 0;
      loc.superAwakened = true;
      loc.awakenedTimer = Math.max(loc.awakenedTimer, 18);
      loc.awakenedMaxTimer = 18;
      loc.hp = Math.min(loc.maxHp, loc.hp + (cfg.id === 'hakari' || cfg.id === 'takaba' ? 160 : 110));
      loc.cooldowns = [0, 0, 0, 0];
      loc.specialCooldown = 0;
      loc.actionType = 'awakening';
      loc.actionMoveId = `super-${cfg.id}`;
      loc.actionTimer = 0.85;
      loc.actionElapsed = 0;

      soundEngine.playBlackFlash();
      soundEngine.playAwaken(cfg.id === 'hakari');
      soundEngine.playVoiceLine(cfg.id, su.voiceLine, 'high');
      shakeRef.current = Math.max(shakeRef.current, 1.2);
      chromaRef.current = Math.max(chromaRef.current, 1.3);
      flashRef.current = Math.max(flashRef.current, 0.34);
      shockwaveRef.current = { radius: 0.03, strength: 0.045 };
      fovBoostRef.current = 10.5;
      setSuperUltCine({
        id: Date.now(),
        character: cfg,
        title: su.title,
        castName: su.castName,
        voiceLine: su.voiceLine,
        style: su.style,
        color: su.color,
        accentColor: su.accentColor,
      });
      triggerCinematic({
        kind: 'super',
        eyebrow: 'STAGE 2 · SUPER ULTIMATE',
        title: su.title.toUpperCase(),
        casterName: playerName,
        characterId: cfg.id,
        color: su.color,
        accent: su.accentColor,
      });

      if (cfg.id === 'yuki') {
        loc.blackHoleCharge = 0;
        loc.blackHoleUsed = false;
        showBanner('HOLD THE BLACK HOLE BUTTON (OR H) TO UNLEASH!', '#EC4899', 2.8);
        sendCastMove({
          moveId: `super-${cfg.id}`,
          moveKind: 'awaken',
          moveName: su.title,
          damage: 36,
          range: 10,
          radius: 8,
          guardBreak: true,
          unblockable: true,
          color: su.color,
          accentColor: su.accentColor,
          origin: [loc.x, loc.y + 1.4, loc.z],
          dir: [dx, 0, dz],
          duration: 0.9,
        });
        return;
      }

      const isBeam = su.style === 'purple-nuke' || su.style === 'horizontal-beam';
      const isVerticalBeam = su.style === 'sky-beam' || su.style === 'ice-age';
      const isMeteor = su.style === 'meteor-hell';
      const isComedy = su.style === 'comedy-nuke';
      const isBlackFlash = su.style === 'black-flash-chain';

      if ((isBlackFlash || su.style === 'slash-storm') && target) {
        loc.x = target.x - dx * 2.4;
        loc.z = target.z - dz * 2.4;
      }

      const targetOrigin: [number, number, number] =
        (isVerticalBeam || isMeteor || isComedy) && target
          ? [target.x, target.y + 1.4, target.z]
          : (isVerticalBeam || isMeteor || isComedy)
          ? [loc.x + dx * 8, loc.y + 1.4, loc.z + dz * 8]
          : [loc.x, loc.y + 1.5, loc.z];

      if (isMeteor && cfg.id === 'luffy') {
        triggerCinematic({
          kind: 'awaken',
          eyebrow: "GEAR 5 · CONQUEROR'S HAKI",
          title: 'GOMU GOMU NO... BAJRANG GUN!',
          casterName: playerName,
          characterId: cfg.id,
          color: '#EF4444',
          accent: '#FDE047',
        });
      }

      sendCastMove({
        moveId: `super-${cfg.id}`,
        moveKind: isMeteor
          ? 'meteor-drop'
          : isComedy
          ? 'target-swarm'
          : isBlackFlash
          ? 'ground-slam'
          : su.style === 'slash-storm'
          ? 'radial-slashes'
          : 'beam',
        moveName: su.castName,
        damage: su.damage,
        range: isBeam ? 38 : isVerticalBeam || isMeteor || isComedy ? 14 : 13,
        radius: isBeam ? 7.5 : isVerticalBeam || isMeteor || isComedy ? 10 : 8.5,
        guardBreak: true,
        unblockable: true,
        color: su.color,
        accentColor: su.accentColor,
        origin: targetOrigin,
        dir: [dx, 0, dz],
        isBeam,
        isVerticalBeam,
        isBlackFlash,
        duration: isBeam ? 2.2 : isVerticalBeam ? 1.9 : 1.5,
      });
      return;
    }

    if (loc.ult < 100 && !psSettingsRef.current.infiniteUlt) return;
    if (loc.awakened) return;

    loc.ult = 0;
    loc.superUlt = 0;
    loc.awakened = true;
    loc.awakenedTimer = cfg.awakeningDuration;
    loc.awakenedMaxTimer = cfg.awakeningDuration;
    loc.hp = Math.min(loc.maxHp, loc.hp + 110);
    loc.cooldowns = [0, 0, 0, 0];
    loc.specialCooldown = 0;
    loc.actionType = 'awakening';
    loc.actionMoveId = `awaken-${cfg.id}`;
    loc.actionTimer = 0.65;
    loc.actionElapsed = 0;

    soundEngine.playAwaken(cfg.id === 'hakari');
    soundEngine.playVoiceLine(charIdRef.current, cfg.awakeningTitle, 'high');
    shakeRef.current = Math.max(shakeRef.current, cfg.hasDomain ? 1.1 : 0.9);
    chromaRef.current = Math.max(chromaRef.current, cfg.hasDomain ? 1.18 : 0.85);
    flashRef.current = Math.max(flashRef.current, cfg.hasDomain ? 0.45 : 0.28);
    shockwaveRef.current = { radius: 0.04, strength: cfg.hasDomain ? 0.044 : 0.03 };
    fovBoostRef.current = cfg.hasDomain ? 9.5 : 7.8;

    const move4DomainChars = new Set(['gojo', 'sukuna', 'yuji', 'mahito', 'yuta', 'naoya']);
    const customHasDomainMove = activeCustom
      ? cfg.awakenedMoves.some((m) => m.kind === 'domain-cast')
      : false;
    const autoDomain = activeCustom
      ? Boolean(activeCustom.domain.enabled && !customHasDomainMove)
      : cfg.hasDomain && !move4DomainChars.has(cfg.id);

    if (autoDomain) {
      triggerCinematic({
        kind: 'domain',
        eyebrow: '領域展開 · DOMAIN EXPANSION',
        title: cfg.awakeningName.toUpperCase(),
        casterName: playerName,
        characterId: cfg.id,
        color: cfg.awakeningColor,
        accent: '#FFFFFF',
      });
    } else {
      triggerCinematic({
        kind: 'awaken',
        eyebrow: move4DomainChars.has(cfg.id) ? 'AWAKENING · [4/B] DOMAIN READY' : 'MAXIMUM OUTPUT · AWAKENING',
        title: cfg.awakeningTitle.toUpperCase(),
        casterName: playerName,
        characterId: cfg.id,
        color: cfg.awakeningColor,
        accent: '#FFFFFF',
      });
    }

    sendCastMove({
      moveId: `awaken-${cfg.id}`,
      moveKind: autoDomain ? 'domain-cast' : 'awaken',
      moveName: autoDomain ? cfg.awakeningName : cfg.awakeningTitle,
      damage: autoDomain ? 36 : 28,
      range: autoDomain ? 19 : 9,
      radius: autoDomain ? 19 : 7.5,
      guardBreak: true,
      unblockable: autoDomain,
      color: cfg.awakeningColor,
      accentColor: '#FFFFFF',
      origin: [loc.x, loc.y + 1.4, loc.z],
      dir: [Math.sin(loc.yaw), 0, Math.cos(loc.yaw)],
      isDomain: autoDomain,
      duration: 1.0,
    });
  }, [findNearestTarget, getActiveCfg, getActiveCustom, getActiveSuperUlt, playerName, sendCastMove, triggerCinematic]);

  const triggerEmote = useCallback(() => {
    const loc = localRef.current;
    loc.actionType = 'emote';
    loc.actionMoveId = 'emote';
    loc.actionTimer = 1.6;
    loc.actionElapsed = 0;
    const cfg = getActiveCfg();
    soundEngine.playVoiceLine(charIdRef.current, cfg.title, 'normal');
    showBanner(`${cfg.name.toUpperCase()} — ${cfg.title.toUpperCase()}`, cfg.primaryColor, 1.3);
  }, [getActiveCfg, showBanner]);

  // Connect to Real-Time WebSocket Server (with keepalive & automatic reconnect)
  useEffect(() => {
    let disposed = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let attempts = 0;
    let fatalRoomError = false;
    const maxAttempts = 5;
    let hasJoinedOnce = false;

    activeRoomRef.current = {
      roomType: serverKind,
      roomCode,
      createPrivate,
    };

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        attempts = 0;
        const target = activeRoomRef.current;
        ws.send(
          JSON.stringify({
            type: 'join',
            roomType: target.roomType,
            roomCode: target.roomCode,
            createPrivate: target.createPrivate,
            clientId: clientIdRef.current,
            playerName,
            characterId: charIdRef.current,
          })
        );
        if (pingTimer !== null) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 15000);
      };

      ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'pong') return;
      if (type === 'joined') {
        hasJoinedOnce = true;
        fatalRoomError = false;
        const pid = String(msg.playerId || '');
        const joinedCode = String(msg.roomCode || 'SHIBUYA-1');
        const joinedKind: ServerKind = msg.roomKind === 'private' ? 'private' : 'public';
        localRef.current.id = pid;
        setActiveRoomCode(joinedCode);
        setActiveRoomKind(joinedKind);
        setIsOwner(Boolean(msg.isOwner));
        setConnError(null);
        // Lock reconnect target to this exact room so drops rejoin the same lobby instead of creating a new one
        activeRoomRef.current = {
          roomType: 'auto',
          roomCode: joinedCode,
          createPrivate: false,
        };
        if (typeof window !== 'undefined') {
          const nextUrl = `${window.location.pathname}?room=${encodeURIComponent(joinedCode)}`;
          window.history.replaceState({}, '', nextUrl);
        }
        if (msg.psSettings) {
          setPsSettings(msg.psSettings as PrivateServerSettings);
        }
        if (msg.snapshot) {
          const snap = msg.snapshot as RoomStatePayload;
          applySnapshot(snap);
        }
        setConnState('connected');
      } else if (type === 'room_state') {
        applySnapshot(msg as unknown as RoomStatePayload);
      } else if (type === 'boogie_swapped') {
        const nx = Number(msg.x) || 0;
        const ny = Number(msg.y) || 0;
        const nz = Number(msg.z) || 0;
        const nyaw = Number(msg.yaw) || 0;
        localRef.current.x = nx;
        localRef.current.y = ny;
        localRef.current.z = nz;
        localRef.current.yaw = nyaw;
        localRef.current.targetYaw = nyaw;
        localRef.current.vx = 0;
        localRef.current.vy = 0;
        localRef.current.vz = 0;
        localRef.current.grounded = ny <= 0.15;
        if (Boolean(msg.swappedWithTarget)) {
          soundEngine.playDash();
          shakeRef.current = Math.max(shakeRef.current, 0.34);
          showBanner('SWAPPED BY BOOGIE WOOGIE!', '#38BDF8', 1.1);
        }
      } else if (type === 'blue_singularity') {
        const actorId = String(msg.actorId || '');
        if (Boolean(msg.active)) {
          if (actorId === localRef.current.id) {
            blueSingularityRef.current = {
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 2.6,
              z: Number(msg.z) || 0,
              expiresAt: Number(msg.expiresAt) || Date.now() + 12000,
            };
            showBanner('LAPSE BLUE KILL! SHOOT RED [2] AT THE BLUE ORB → 200% PURPLE!', '#38BDF8', 3.0);
          }
        } else {
          if (actorId === localRef.current.id) {
            blueSingularityRef.current = null;
          }
          vfxMgrRef.current?.clearBlueSingularity(actorId);
        }
      } else if (type === 'vfx_event') {
        const ev = msg as unknown as NetVfxEvent;
        vfxMgrRef.current?.spawnFromEvent(ev);
        if (ev.moveId === 'unlimited-purple-200') {
          shakeRef.current = Math.max(shakeRef.current, 1.35);
          chromaRef.current = Math.max(chromaRef.current, 1.45);
          flashRef.current = Math.max(flashRef.current, 0.85);
          shockwaveRef.current = { radius: 0.02, strength: 0.055 };
          fovBoostRef.current = Math.max(fovBoostRef.current, 13.0);
          soundEngine.playBlackFlash();
          soundEngine.playVoiceLine('gojo', 'Nine ropes, polarized light! Unlimited Hollow: 200% Purple!', 'high');
          triggerCinematic({
            kind: 'super',
            eyebrow: 'UNLIMITED HOLLOW TECHNIQUE',
            title: '200% HOLLOW PURPLE',
            casterName: ev.actorName,
            characterId: 'gojo',
            color: '#E879F9',
            accent: '#38BDF8',
          });
        } else if (ev.actorId !== localRef.current.id && (ev.isDomain || ev.moveKind === 'domain-cast')) {
          shakeRef.current = Math.max(shakeRef.current, 1.15);
          chromaRef.current = Math.max(chromaRef.current, 1.25);
          flashRef.current = Math.max(flashRef.current, 0.5);
          shockwaveRef.current = { radius: 0.03, strength: 0.048 };
          fovBoostRef.current = Math.max(fovBoostRef.current, 10.5);
          triggerCinematic({
            kind: 'domain',
            eyebrow: '領域展開 · DOMAIN EXPANSION',
            title: ev.moveName.toUpperCase(),
            casterName: ev.actorName,
            characterId: ev.characterId,
            color: ev.color,
            accent: ev.accentColor,
          });
        } else if (ev.actorId !== localRef.current.id && ev.moveId.startsWith('super-')) {
          shakeRef.current = Math.max(shakeRef.current, 1.05);
          chromaRef.current = Math.max(chromaRef.current, 1.15);
          shockwaveRef.current = { radius: 0.04, strength: 0.04 };
          triggerCinematic({
            kind: 'super',
            eyebrow: 'STAGE 2 · SUPER ULTIMATE',
            title: ev.moveName.toUpperCase(),
            casterName: ev.actorName,
            characterId: ev.characterId,
            color: ev.color,
            accent: ev.accentColor,
          });
        }
        if (ev.actorId === localRef.current.id && ev.hits.length > 0) {
          let dealt = 0;
          let anyGuardBreak = false;
          for (const h of ev.hits) {
            dealt += h.damage;
            if (h.guardBroken) anyGuardBreak = true;
          }
          const heavyHit = dealt >= 24 || anyGuardBreak || Boolean(ev.isBlackFlash);
          const isFinisher = ev.moveKind === 'uppercut' || ev.moveKind === 'downslam' || ev.moveId === 'm1';
          shakeRef.current = Math.max(
            shakeRef.current,
            ev.isBlackFlash ? 1.12 : heavyHit ? 0.72 : isFinisher ? 0.34 : 0.24
          );
          chromaRef.current = Math.max(
            chromaRef.current,
            ev.isBlackFlash ? 1.25 : heavyHit ? 0.68 : 0.26
          );
          if (ev.isBlackFlash) {
            flashRef.current = Math.max(flashRef.current, 0.72);
            shockwaveRef.current = { radius: 0.04, strength: 0.036 };
          }
          shakeKickRef.current = [ev.dir[0] * (heavyHit ? 0.48 : 0.2), -ev.dir[2] * (heavyHit ? 0.48 : 0.2)];
          fovBoostRef.current = Math.max(fovBoostRef.current, ev.isBlackFlash ? 8.0 : heavyHit ? 4.4 : 2.0);
          if (ev.moveKind !== 'm1' && ev.moveKind !== 'uppercut' && ev.moveKind !== 'downslam' && !ev.isBlackFlash) {
            soundEngine.playHit(heavyHit);
          }
          if (!localRef.current.awakened) {
            localRef.current.ult = Math.min(100, localRef.current.ult + dealt * 1.45);
          } else if (!localRef.current.superAwakened) {
            localRef.current.superUlt = Math.min(100, localRef.current.superUlt + dealt * 2.5);
          }
        }
        for (const h of ev.hits) {
          if (h.targetId === localRef.current.id && !localRef.current.invulnerable) {
            localRef.current.hp = h.newHp;
            localRef.current.hitstunTimer = 0.45;
            localRef.current.vx += h.kb[0];
            localRef.current.vy = Math.max(localRef.current.vy, h.kb[1]);
            localRef.current.vz += h.kb[2];
            if (h.kb[1] > 3) localRef.current.grounded = false;
            if (h.guardBroken) {
              localRef.current.blocking = false;
              localRef.current.guardBrokenTimer = 1.2;
            }
            const hurtHeavy = h.damage >= 28 || h.guardBroken || Boolean(ev.isBlackFlash);
            shakeRef.current = Math.max(shakeRef.current, hurtHeavy ? 0.85 : 0.48);
            chromaRef.current = Math.max(chromaRef.current, hurtHeavy ? 0.88 : 0.42);
            shakeKickRef.current = [
              Math.sign(h.kb[0] || 0.1) * (hurtHeavy ? 0.45 : 0.22),
              hurtHeavy ? -0.35 : -0.15,
            ];
          }
        }
      } else if (type === 'domain_shatter') {
        const dx = Number(msg.x) || 0;
        const dz = Number(msg.z) || 0;
        const rad = Number(msg.radius) || 19;
        const col = String(msg.color || '#EF4444');
        const reason = String(msg.reason || 'DOMAIN SHATTERED!');
        vfxMgrRef.current?.syncDomain(null, 0);
        vfxMgrRef.current?.spawnDomainShatter3D(dx, dz, rad, col, reason);
        shakeRef.current = Math.max(shakeRef.current, 1.25);
        chromaRef.current = Math.max(chromaRef.current, 1.35);
        flashRef.current = Math.max(flashRef.current, 0.58);
        shockwaveRef.current = { radius: 0.03, strength: 0.05 };
        fovBoostRef.current = Math.max(fovBoostRef.current, 9.0);
        soundEngine.playBlackFlash();
        showBanner(reason, col, 1.8);
      } else if (type === 'prop_destroy') {
        const ids = Array.isArray(msg.propIds) ? (msg.propIds as string[]) : [];
        let heavyHit = false;
        for (const id of ids) {
          destroyedPropsRef.current.add(id);
          const prop = mapRef.current?.destructibles.get(id);
          if (prop && !prop.destroyed) {
            prop.destroyed = true;
            prop.group.visible = false;
            if (prop.ruinsGroup) prop.ruinsGroup.visible = true;
            vfxMgrRef.current?.spawnPropDebris(prop.x, prop.z, prop.color, prop.y ?? 1.1, prop.kind ?? 'prop');
            if (prop.kind && prop.kind !== 'prop') {
              heavyHit = true;
            }
          }
        }
        if (heavyHit) {
          shakeRef.current = Math.max(shakeRef.current, 0.72);
          chromaRef.current = Math.max(chromaRef.current, 0.42);
        }
      } else if (type === 'prop_restore') {
        const ids = Array.isArray(msg.propIds) ? (msg.propIds as string[]) : [];
        for (const id of ids) {
          destroyedPropsRef.current.delete(id);
          const prop = mapRef.current?.destructibles.get(id);
          if (prop) {
            prop.destroyed = false;
            prop.group.visible = true;
            if (prop.ruinsGroup) prop.ruinsGroup.visible = false;
          }
        }
      } else if (type === 'chat_msg') {
        setChatMessages((prev) => [...prev.slice(-24), msg as unknown as ChatMessage]);
      } else if (type === 'error_msg') {
        const message = String(msg.message || 'Server error');
        // Room-level errors (not found, full, expired) should show right away without retrying infinitely
        if (/not found|expired|full|valid room/i.test(message)) {
          fatalRoomError = true;
          setConnError(message);
          setConnState('error');
        } else {
          showBanner(message, '#F43F5E', 2.2);
        }
      }
      };

      ws.onerror = () => {
        if (!hasJoinedOnce && attempts >= maxAttempts) {
          setConnError('Unable to reach Shibuya 3D Server.');
          setConnState('error');
        }
      };

      ws.onclose = (ev) => {
        if (pingTimer !== null) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (disposed || fatalRoomError || ev.code === 4000) return;
        if (attempts < maxAttempts) {
          attempts += 1;
          const delayMs = Math.min(5000, attempts * 1000);
          setConnState(hasJoinedOnce ? 'reconnecting' : 'connecting');
          setConnError(
            hasJoinedOnce
              ? `Connection lost. Rejoining ${activeRoomRef.current.roomCode || 'server'} (${attempts}/${maxAttempts})...`
              : `Connecting to server (attempt ${attempts}/${maxAttempts})...`
          );
          reconnectTimer = window.setTimeout(connect, delayMs);
        } else {
          setConnError('Lost connection to the Shibuya 3D server.');
          setConnState('error');
        }
      };
    };

    connect();

    function applySnapshot(snap: RoomStatePayload) {
      if ('ownerId' in snap && localRef.current.id) {
        setIsOwner(Boolean(snap.ownerId && snap.ownerId === localRef.current.id));
      }
      const nextPlayers = new Map<string, NetPlayerState>();
      for (const p of snap.players) {
        if (p.id === localRef.current.id) {
          const prevHp = localRef.current.hp;
          localRef.current.hp = p.hp;
          localRef.current.maxHp = p.maxHp;
          if (!localRef.current.awakened && !psSettingsRef.current.infiniteUlt) {
            localRef.current.ult = Math.max(localRef.current.ult, p.ult);
          }
          setKills(p.kills);
          if (p.kills > prevKillsRef.current) {
            const delta = p.kills - prevKillsRef.current;
            prevKillsRef.current = p.kills;
            onAwardCoinsRef.current?.(delta * 120, '3D Shibuya K.O.');
            if (isRanked3DRef.current) {
              for (let i = 0; i < delta; i += 1) {
                onRanked3DResultRef.current?.(true);
              }
              showBanner(`RANKED 3D K.O.! +ELO & COINS`, '#FACC15', 2.2);
            } else {
              showBanner(`K.O.! +${delta * 120} COINS`, '#FACC15', 1.8);
            }
          }
          if (p.hp <= 0 && prevHp > 0) {
            if (isRanked3DRef.current) {
              onRanked3DResultRef.current?.(false);
              showBanner('RANKED 3D KO! -ELO · RESPAWNING...', '#EF4444', 2.2);
            } else {
              showBanner('KO! RESPAWNING IN SHIBUYA...', '#EF4444', 2.0);
            }
          } else if (prevHp <= 0 && p.hp > 0) {
            // Respawned cleanly on server — adopt spawn position & reset ult forms
            localRef.current.x = p.x;
            localRef.current.y = p.y;
            localRef.current.z = p.z;
            localRef.current.vx = 0;
            localRef.current.vy = 0;
            localRef.current.vz = 0;
            localRef.current.awakened = false;
            localRef.current.mahoragaActive = false;
            localRef.current.superAwakened = false;
            localRef.current.superUlt = 0;
            localRef.current.blackHoleCharge = 0;
            localRef.current.blackHoleUsed = false;
            localRef.current.invulnerable = false;
            hGuardUntilRef.current = 0;
          }
        } else {
          nextPlayers.set(p.id, p);
        }
      }
      remotePlayersRef.current = nextPlayers;
      setPlayerCount(snap.players.length);

      const nextDummies = new Map<string, NetPlayerState>();
      for (const d of snap.dummies) nextDummies.set(d.id, d);
      dummiesRef.current = nextDummies;

      domainRef.current = snap.domainActive;
      setPsSettings(snap.psSettings);

      if (mapRef.current) {
        const brokenSet = new Set(snap.destroyedProps || []);
        destroyedPropsRef.current = brokenSet;
        for (const [id, prop] of mapRef.current.destructibles.entries()) {
          const shouldHide = brokenSet.has(id);
          if (prop.destroyed !== shouldHide) {
            prop.destroyed = shouldHide;
            prop.group.visible = !shouldHide;
            if (prop.ruinsGroup) prop.ruinsGroup.visible = shouldHide;
          }
        }
      }
    }

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (pingTimer !== null) window.clearInterval(pingTimer);
      const ws = wsRef.current;
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
      wsRef.current = null;
    };
  }, [createPrivate, playerName, reconnectTick, roomCode, serverKind, showBanner, triggerCinematic]);

  // Keyboard & Mouse Camera Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      const code = e.code;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      const isRepeat = keysRef.current.has(code);
      keysRef.current.add(code);

      if (code === 'KeyH') {
        hGuardUntilRef.current = performance.now() + 450;
        if (localRef.current.hp > 0) {
          localRef.current.invulnerable = true;
          localRef.current.hitstunTimer = 0;
          localRef.current.guardBrokenTimer = 0;
          localRef.current.framedTimer = 0;
          const ws = wsRef.current;
          if (ws && ws.readyState === WebSocket.OPEN) {
            const loc = localRef.current;
            ws.send(
              JSON.stringify({
                type: 'player_input',
                x: loc.x,
                y: loc.y,
                z: loc.z,
                yaw: loc.yaw,
                vx: loc.vx,
                vy: loc.vy,
                vz: loc.vz,
                blocking: false,
                invulnerable: true,
                awakened: loc.awakened,
                mahoragaActive: loc.mahoragaActive,
                superAwakened: loc.superAwakened,
                ult: loc.ult,
                actionType: loc.actionType,
                actionMoveId: loc.actionMoveId,
                m1Step: loc.m1Step,
                actionElapsed: loc.actionElapsed,
                animTime: loc.animTime,
                tojiWeapon: loc.tojiWeapon,
              })
            );
          }
        }
      }

      if (!isRepeat) {
        if (code === 'KeyJ' || code === 'KeyZ') triggerM1(false);
        if (code === 'KeyC') triggerM1(true);
        if (code === 'KeyE' || code === 'KeyX') triggerPivot();
        if (code === 'KeyQ') triggerDash();
        if (code === 'KeyR') triggerSpecial();
        if (code === 'KeyG') triggerAwaken();
        if (code === 'KeyB') {
          if (localRef.current.awakened) triggerSkill(3);
          else triggerAwaken();
        }
        if (code === 'KeyT') triggerEmote();
        if (code === 'Tab' || code === 'KeyV') toggleLockOn();
        if (code === 'Digit1') triggerSkill(0);
        if (code === 'Digit2') triggerSkill(1);
        if (code === 'Digit3') triggerSkill(2);
        if (code === 'Digit4') triggerSkill(3);
        if (code === 'ShiftLeft' || code === 'AltLeft') setShiftLock((s) => !s);
        if (code === 'Space') {
          const loc = localRef.current;
          const canAirStep = charIdRef.current === 'maki' || charIdRef.current === 'uro' || loc.mahoragaActive;
          if (loc.grounded || (canAirStep && loc.vy < 4)) {
            loc.vy = 13.5;
            loc.grounded = false;
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      blockHeldRef.current = false;
      blackHoleHeldRef.current = false;
      hGuardUntilRef.current = 0;
      localRef.current.invulnerable = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [toggleLockOn, triggerAwaken, triggerDash, triggerEmote, triggerM1, triggerPivot, triggerSkill, triggerSpecial]);

  // Isolated Three.js Lifecycle (never re-creates on React UI updates!)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    const basePixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.25);
    let lastDomainPixelState = false;
    renderer.setPixelRatio(basePixelRatio);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141d38);
    scene.fog = new THREE.FogExp2(0x182240, 0.0052);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      260
    );

    // 3-Point Shibuya Dusk Lighting Rig + 4 Non-Shadow Neon Corner Fill Lights
    const hemi = new THREE.HemisphereLight(0xa5d8ff, 0x263248, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe4b5, 1.85);
    keyLight.position.set(28, 46, 24);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 115;
    keyLight.shadow.camera.left = -42;
    keyLight.shadow.camera.right = 42;
    keyLight.shadow.camera.top = 42;
    keyLight.shadow.camera.bottom = -42;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.98);
    rimLight.position.set(-30, 20, -32);
    scene.add(rimLight);

    const cornerGlows: Array<[number, number, number]> = [
      [-16, -16, 0x38bdf8],
      [16, -16, 0xf43f5e],
      [-16, 16, 0xfbbf24],
      [16, 16, 0x38bdf8],
    ];
    for (const [gx, gz, col] of cornerGlows) {
      const pt = new THREE.PointLight(col, 3.2, 28, 2);
      pt.position.set(gx, 4.8, gz);
      scene.add(pt);
    }

    // Build 3D Shibuya Map & VFX Manager
    const map = buildShibuyaMap3D(renderer);
    mapRef.current = map;
    scene.add(map.root);

    const vfxMgr = new VfxManager3D(scene);
    vfxMgrRef.current = vfxMgr;

    // Actor Rigs Cache (local + remote players + dummies)
    const rigs = new Map<string, FighterRig3D>();
    let localRig = createFighterRig3D(charIdRef.current, playerName, true);
    scene.add(localRig.root);

    // 3D Target Lock-On Reticle
    const lockReticle = new THREE.Group();
    const lockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.06, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, depthTest: false })
    );
    const lockDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95, depthTest: false })
    );
    lockReticle.add(lockRing, lockDiamond);
    lockReticle.visible = false;
    lockReticle.renderOrder = 20;
    scene.add(lockReticle);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let composer: EffectComposer | null = null;
    let chromaPass: ShaderPass | null = null;
    if (!isSoftwareGl) {
      const initW = container.clientWidth || window.innerWidth;
      const initH = container.clientHeight || window.innerHeight;
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(basePixelRatio);
      composer.setSize(initW, initH);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new OutputPass());
      chromaPass = new ShaderPass(ImpactChromaticShader);
      composer.addPass(chromaPass);
    }

    // Camera orbit pointer handling
    let draggingCam = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    const onPointerDown = (e: MouseEvent) => {
      if (e.button === 2) {
        draggingCam = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      } else if (e.button === 1) {
        e.preventDefault();
        toggleLockOn();
      } else if (e.button === 0) {
        triggerM1();
      }
    };
    const onPointerMove = (e: MouseEvent) => {
      if (draggingCam || shiftLockRef.current) {
        const dx = draggingCam ? e.clientX - lastMouseX : e.movementX || 0;
        const dy = draggingCam ? e.clientY - lastMouseY : e.movementY || 0;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        localRef.current.camYaw -= dx * 0.0065;
        localRef.current.camPitch = THREE.MathUtils.clamp(localRef.current.camPitch + dy * 0.005, 0.08, 1.15);
      }
    };
    const onPointerUp = (e: MouseEvent) => {
      if (e.button === 2) draggingCam = false;
    };
    const onWheel = (e: WheelEvent) => {
      localRef.current.camDist = THREE.MathUtils.clamp(localRef.current.camDist + e.deltaY * 0.006, 4.5, 16);
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const domEl = renderer.domElement;
    domEl.style.touchAction = 'none';
    domEl.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: true });
    domEl.addEventListener('contextmenu', onContextMenu);

    // Mobile touch camera orbit, 2-finger pinch zoom & quick-tap M1
    let activeTouchCamId: number | null = null;
    let touchLastX = 0;
    let touchLastY = 0;
    let touchDownTime = 0;
    let touchMovedDist = 0;
    let pinchStartDist = 0;
    let pinchStartCamDist = 8.5;

    const getTouchDist = (a: Touch, b: Touch) =>
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        activeTouchCamId = null;
        pinchStartDist = Math.max(10, getTouchDist(e.touches[0], e.touches[1]));
        pinchStartCamDist = localRef.current.camDist;
        return;
      }
      if (e.touches.length === 1) {
        const t = e.touches[0];
        activeTouchCamId = t.identifier;
        touchLastX = t.clientX;
        touchLastY = t.clientY;
        touchDownTime = performance.now();
        touchMovedDist = 0;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        e.preventDefault();
        const curr = getTouchDist(e.touches[0], e.touches[1]);
        const ratio = pinchStartDist / Math.max(10, curr);
        localRef.current.camDist = THREE.MathUtils.clamp(pinchStartCamDist * ratio, 4.5, 16);
        return;
      }
      if (activeTouchCamId === null) return;
      const t = Array.from(e.touches).find((item) => item.identifier === activeTouchCamId);
      if (!t) return;
      e.preventDefault();
      const dx = t.clientX - touchLastX;
      const dy = t.clientY - touchLastY;
      touchLastX = t.clientX;
      touchLastY = t.clientY;
      touchMovedDist += Math.hypot(dx, dy);
      localRef.current.camYaw -= dx * 0.0085;
      localRef.current.camPitch = THREE.MathUtils.clamp(localRef.current.camPitch + dy * 0.0065, 0.08, 1.15);
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinchStartDist = 0;
      if (activeTouchCamId !== null) {
        const stillThere = Array.from(e.touches).some((item) => item.identifier === activeTouchCamId);
        if (!stillThere) {
          const dtMs = performance.now() - touchDownTime;
          if (touchMovedDist < 12 && dtMs < 240) {
            triggerM1();
          }
          activeTouchCamId = null;
        }
      }
    };

    domEl.addEventListener('touchstart', onTouchStart, { passive: false });
    domEl.addEventListener('touchmove', onTouchMove, { passive: false });
    domEl.addEventListener('touchend', onTouchEnd);
    domEl.addEventListener('touchcancel', onTouchEnd);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Main 3D Simulation + Render Loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let netSyncAccum = 0;
    let hudSyncAccum = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const loc = localRef.current;

      // Rebuild local rig if player switched character in-game!
      if (localRig.characterId !== charIdRef.current) {
        scene.remove(localRig.root);
        localRig.dispose();
        localRig = createFighterRig3D(charIdRef.current, playerName, true);
        scene.add(localRig.root);
      }

      const cfg = getActiveCfg();
      const keys = keysRef.current;
      const ps = psSettingsRef.current;

      // Cooldowns & status timers
      loc.m1Cooldown = Math.max(0, loc.m1Cooldown - dt);
      loc.pivotCooldown = Math.max(0, loc.pivotCooldown - dt);
      if (loc.dashCharges < loc.maxDashCharges) {
        loc.dashCooldown = Math.max(0, loc.dashCooldown - dt);
        if (loc.dashCooldown <= 0) {
          loc.dashCharges = Math.min(loc.maxDashCharges, loc.dashCharges + 1);
          loc.dashCooldown = loc.dashCharges < loc.maxDashCharges ? (ps.noCooldowns ? 0.2 : 0.95) : 0;
        }
      } else {
        loc.dashCooldown = 0;
      }
      if (loc.evasiveCharges < loc.maxEvasiveCharges) {
        loc.evasiveCooldown = Math.max(0, loc.evasiveCooldown - dt);
        if (loc.evasiveCooldown <= 0) {
          loc.evasiveCharges = Math.min(loc.maxEvasiveCharges, loc.evasiveCharges + 1);
          loc.evasiveCooldown = loc.evasiveCharges < loc.maxEvasiveCharges ? (ps.noCooldowns ? 1.0 : 4.5) : 0;
        }
      } else {
        loc.evasiveCooldown = 0;
      }
      if (loc.evasiveInvulnTimer > 0) {
        loc.evasiveInvulnTimer = Math.max(0, loc.evasiveInvulnTimer - dt);
        if (loc.evasiveInvulnTimer <= 0 && !blackHoleHeldRef.current && performance.now() >= hGuardUntilRef.current) {
          loc.invulnerable = false;
        }
      }
      loc.specialCooldown =
        charIdRef.current === 'todo' && (loc.awakened || loc.superAwakened)
          ? 0
          : Math.max(0, loc.specialCooldown - dt);
      for (let i = 0; i < 4; i++) loc.cooldowns[i] = Math.max(0, loc.cooldowns[i] - dt);
      if (loc.m1ResetTimer > 0) {
        loc.m1ResetTimer -= dt;
        if (loc.m1ResetTimer <= 0) loc.m1Step = 0;
      }
      if (loc.hitstunTimer > 0) loc.hitstunTimer = Math.max(0, loc.hitstunTimer - dt);
      if (loc.guardBrokenTimer > 0) loc.guardBrokenTimer = Math.max(0, loc.guardBrokenTimer - dt);
      if (loc.framedTimer > 0) loc.framedTimer = Math.max(0, loc.framedTimer - dt);
      if (loc.actionTimer > 0) {
        loc.actionTimer -= dt;
        loc.actionElapsed += dt;
        if (loc.actionTimer <= 0) {
          loc.actionType = null;
          loc.actionMoveId = null;
        }
      }
      if (loc.awakened) {
        if (!(charIdRef.current === 'yuki' && loc.superAwakened && loc.blackHoleCharge > 0)) {
          loc.awakenedTimer -= dt;
        }
        if (!loc.superAwakened) {
          loc.superUlt = ps.infiniteUlt ? 100 : Math.min(100, loc.superUlt + dt * 7.0);
        }
        if (loc.awakenedTimer <= 0) {
          loc.awakened = false;
          loc.mahoragaActive = false;
          loc.superAwakened = false;
          loc.superUlt = 0;
          loc.blackHoleCharge = 0;
          loc.blackHoleUsed = false;
        }
      }
      if (ps.infiniteUlt && !loc.awakened) {
        loc.ult = 100;
      } else if (!loc.awakened && loc.hp > 0) {
        loc.ult = Math.min(100, loc.ult + dt * 1.5);
      }

      if (loc.buffTimer > 0) loc.buffTimer = Math.max(0, loc.buffTimer - dt);
      if (pebbleFlightRef.current) {
        if (performance.now() > pebbleFlightRef.current.expiresAt) {
          pebbleFlightRef.current = null;
        } else {
          pebbleFlightRef.current.x = THREE.MathUtils.clamp(pebbleFlightRef.current.x + pebbleFlightRef.current.vx * dt, -41, 41);
          pebbleFlightRef.current.z = THREE.MathUtils.clamp(pebbleFlightRef.current.z + pebbleFlightRef.current.vz * dt, -41, 41);
        }
      }

      const bhHeld = keys.has('KeyH') || blackHoleHeldRef.current;
      const hShield =
        loc.hp > 0 &&
        (bhHeld || loc.blackHoleCharge > 0 || performance.now() < hGuardUntilRef.current);
      loc.invulnerable = hShield;
      if (hShield) {
        loc.hitstunTimer = 0;
        loc.guardBrokenTimer = 0;
        loc.framedTimer = 0;
      }

      // Blocking
      loc.blocking =
        (keys.has('KeyF') || blockHeldRef.current) &&
        loc.hitstunTimer <= 0 &&
        loc.guardBrokenTimer <= 0 &&
        loc.framedTimer <= 0;

      // Yuki Super Super Ult: Hold BIG BLACK HOLE button (or H) to charge & consume all HP!
      if (charIdRef.current === 'yuki' && loc.superAwakened && !loc.blackHoleUsed && loc.hp > 0) {
        if (bhHeld) {
          loc.blocking = false;
          loc.vx *= Math.pow(0.05, dt);
          loc.vz *= Math.pow(0.05, dt);
          loc.blackHoleCharge = Math.min(100, loc.blackHoleCharge + dt * 78);
          shakeRef.current = Math.max(shakeRef.current, 0.4 + (loc.blackHoleCharge / 100) * 0.72);
          chromaRef.current = Math.max(chromaRef.current, 0.25 + (loc.blackHoleCharge / 100) * 0.85);
          if (loc.blackHoleCharge >= 100) {
            const usedHp = Math.max(1, Math.round(loc.hp));
            loc.blackHoleUsed = true;
            loc.blackHoleCharge = 0;
            loc.hp = 0;
            loc.awakened = false;
            loc.superAwakened = false;
            loc.ult = 0;
            loc.superUlt = 0;
            soundEngine.playBlackFlash();
            soundEngine.playVoiceLine('yuki', 'Virtual mass beyond every limit — Maximum: Black Hole!', 'high');
            shakeRef.current = 1.4;
            chromaRef.current = 1.45;
            flashRef.current = 0.85;
            shockwaveRef.current = { radius: 0.02, strength: 0.058 };
            fovBoostRef.current = 14;
            showBanner(`MAXIMUM: BLACK HOLE!! (-${usedHp} ALL HP)`, '#EC4899', 2.6);
            triggerCinematic({
              kind: 'super',
              eyebrow: 'STAR RAGE · VIRTUAL MASS LIMITLESS',
              title: 'MAXIMUM: BLACK HOLE',
              casterName: playerName,
              characterId: 'yuki',
              color: '#EC4899',
              accent: '#F59E0B',
            });
            sendCastMove({
              moveId: 'yuki-super-black-hole',
              moveKind: 'target-swarm',
              moveName: 'Maximum: Black Hole',
              damage: Math.max(999, Math.round(loc.maxHp)),
              range: 22,
              radius: 22,
              guardBreak: true,
              unblockable: true,
              color: '#EC4899',
              accentColor: '#F59E0B',
              origin: [loc.x, loc.y + 1.5, loc.z],
              dir: [Math.sin(loc.yaw), 0, Math.cos(loc.yaw)],
              isBlackFlash: true,
              duration: 2.35,
            });
          }
        } else if (loc.blackHoleCharge > 0) {
          loc.blackHoleCharge = Math.max(0, loc.blackHoleCharge - dt * 240);
        }
      } else if (loc.blackHoleCharge > 0) {
        loc.blackHoleCharge = 0;
      }

      // Resolve Locked-On Target (clear cleanly if KO'd or > 56m away)
      let lockedTarget: NetPlayerState | null = null;
      if (lockedTargetIdRef.current) {
        const cand =
          remotePlayersRef.current.get(lockedTargetIdRef.current) ||
          dummiesRef.current.get(lockedTargetIdRef.current) ||
          null;
        if (cand && cand.hp > 0 && Math.hypot(cand.x - loc.x, cand.z - loc.z) <= 56) {
          lockedTarget = cand;
        } else {
          lockedTargetIdRef.current = null;
          setLockedTargetName(null);
        }
      }

      // Camera-relative WASD Movement (authentic JJS feel + smooth turning!)
      if (loc.framedTimer <= 0 && loc.hitstunTimer <= 0 && loc.hp > 0) {
        let inX = 0;
        let inZ = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft') || touchMoveRef.current.left) inX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight') || touchMoveRef.current.right) inX += 1;
        if (Math.abs(joystickVecRef.current.x) > 0.05 || Math.abs(joystickVecRef.current.y) > 0.05) {
          inX += joystickVecRef.current.x;
          inZ += joystickVecRef.current.y;
        }

        const moveSpeed = (cfg.moveSpeed / 30) * (loc.blocking ? 0.45 : loc.superAwakened ? 1.28 : loc.awakened ? 1.15 : 1.0);
        if (inX !== 0 || inZ !== 0) {
          const sinY = Math.sin(loc.camYaw);
          const cosY = Math.cos(loc.camYaw);
          _moveDir.set(inX * cosY + inZ * sinY, 0, -inX * sinY + inZ * cosY).normalize();
          loc.vx = THREE.MathUtils.damp(loc.vx, _moveDir.x * moveSpeed, 14, dt);
          loc.vz = THREE.MathUtils.damp(loc.vz, _moveDir.z * moveSpeed, 14, dt);
          if (!lockedTarget && !shiftLockRef.current) {
            loc.targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
          }
        } else {
          loc.vx = THREE.MathUtils.damp(loc.vx, 0, 12, dt);
          loc.vz = THREE.MathUtils.damp(loc.vz, 0, 12, dt);
        }
      } else {
        loc.vx *= Math.pow(0.1, dt);
        loc.vz *= Math.pow(0.1, dt);
      }

      if (lockedTarget) {
        const toTargetYaw = Math.atan2(lockedTarget.x - loc.x, lockedTarget.z - loc.z);
        loc.targetYaw = toTargetYaw;
        const desiredCamYaw = Math.atan2(loc.x - lockedTarget.x, loc.z - lockedTarget.z);
        if (!draggingCam) {
          loc.camYaw = dampAngle(loc.camYaw, desiredCamYaw, 7.5, dt);
        }
        lockReticle.visible = true;
        lockReticle.position.set(lockedTarget.x, lockedTarget.y + 1.45, lockedTarget.z);
        lockReticle.lookAt(camera.position);
        lockRing.rotation.z = elapsed * 2.8;
        lockDiamond.rotation.y = elapsed * 4.2;
      } else {
        lockReticle.visible = false;
        if (shiftLockRef.current) {
          loc.targetYaw = loc.camYaw + Math.PI;
        }
      }

      // Smooth shortest-arc character turning (no jerky snapping!)
      loc.yaw = dampAngle(loc.yaw, loc.targetYaw, shiftLockRef.current ? 20 : 14, dt);

      // Gravity, Building Walls & Platform Collision
      const gravity = ps.lowGravity ? 15 : 32;
      if (loc.framedTimer <= 0) {
        const prevX = loc.x;
        const prevZ = loc.z;
        loc.vy -= gravity * dt;
        const nextX = loc.x + loc.vx * dt;
        const nextZ = loc.z + loc.vz * dt;
        loc.y += loc.vy * dt;

        const [resolvedX, resolvedZ] = resolveHorizontalCollisions(
          nextX,
          loc.y,
          nextZ,
          loc.mahoragaActive ? 1.15 : 0.72,
          map.solids,
          domainRef.current,
          prevX,
          prevZ,
          destroyedPropsRef.current
        );
        loc.x = resolvedX;
        loc.z = resolvedZ;

        const floorY = resolveGroundHeight(loc.x, loc.y, loc.z, map.platforms);
        if (loc.y <= floorY) {
          if (!loc.grounded && loc.actionType === 'downslam') {
            shakeRef.current = Math.max(shakeRef.current, 0.45);
            fovBoostRef.current = Math.max(fovBoostRef.current, 3.2);
          }
          loc.y = floorY;
          loc.vy = 0;
          loc.grounded = true;
          loc.airComboHits = 0;
        } else {
          loc.grounded = false;
        }
      }
      loc.animTime += dt;

      // Update Local Rig Transform & Animation
      localRig.root.position.set(loc.x, loc.y, loc.z);
      localRig.root.rotation.y = dampAngle(localRig.root.rotation.y, loc.yaw, 22, dt);
      updateFighterRigAnimation(localRig, {
        name: playerName,
        hp: loc.hp,
        maxHp: loc.maxHp,
        vx: loc.vx,
        vy: loc.vy,
        vz: loc.vz,
        grounded: loc.grounded,
        blocking: loc.blocking,
        awakened: loc.awakened,
        mahoragaActive: loc.mahoragaActive,
        superAwakened: loc.superAwakened,
        framed: loc.framedTimer > 0,
        hitstun: loc.hitstunTimer > 0,
        actionType: loc.actionType,
        actionMoveId: loc.actionMoveId,
        m1Step: loc.m1Step,
        actionElapsed: loc.actionElapsed,
        animTime: loc.animTime,
        invulnerable: loc.invulnerable,
        tojiWeapon: loc.tojiWeapon,
      });

      // Smooth Over-The-Shoulder Camera Follow + Cinematic Domain/Awakening Framing + Wall Clamp + Shake
      let cineDistOffset = 0;
      let cinePitchOffset = 0;
      let cineFovOffset = 0;
      if (cinematicCamRef.current) {
        cinematicCamRef.current.timer -= dt;
        const c = cinematicCamRef.current;
        if (c.timer <= 0) {
          cinematicCamRef.current = null;
        } else {
          const p = 1 - c.timer / c.maxTimer;
          if (p < 0.28) {
            const easeIn = Math.sin((p / 0.28) * (Math.PI * 0.5));
            cineDistOffset = -2.1 * easeIn;
            cinePitchOffset = -0.09 * easeIn;
            cineFovOffset = -7.0 * easeIn;
          } else {
            const burst = Math.sin(((p - 0.28) / 0.72) * Math.PI);
            cineDistOffset = (c.mode === 'domain' ? 2.6 : 1.7) * burst;
            cinePitchOffset = 0.06 * burst;
            cineFovOffset = (c.mode === 'domain' ? 11.5 : 8.5) * burst;
          }
        }
      }

      const lookY = loc.y + (loc.mahoragaActive ? 2.5 : 1.7);
      if (lockedTarget) {
        _camTarget.set(
          THREE.MathUtils.lerp(loc.x, lockedTarget.x, 0.32),
          THREE.MathUtils.lerp(lookY, lockedTarget.y + 1.5, 0.32),
          THREE.MathUtils.lerp(loc.z, lockedTarget.z, 0.32)
        );
      } else {
        _camTarget.set(loc.x, lookY, loc.z);
      }
      const effDist = THREE.MathUtils.clamp(loc.camDist + cineDistOffset, 3.8, 17.5);
      const effPitch = THREE.MathUtils.clamp(loc.camPitch + cinePitchOffset, 0.06, 1.15);
      const horizDist = Math.cos(effPitch) * effDist;
      const vertDist = Math.sin(effPitch) * effDist;
      const shoulderOffsetX = shiftLockRef.current || lockedTarget ? Math.cos(loc.camYaw) * 0.95 : 0;
      const shoulderOffsetZ = shiftLockRef.current || lockedTarget ? -Math.sin(loc.camYaw) * 0.95 : 0;

      _camDesired.set(
        loc.x + Math.sin(loc.camYaw) * horizDist + shoulderOffsetX,
        lookY + vertDist,
        loc.z + Math.cos(loc.camYaw) * horizDist + shoulderOffsetZ
      );

      // Keep camera from clipping inside corner buildings or out of arena fences
      const [safeCamX, safeCamZ] = resolveHorizontalCollisions(
        _camDesired.x,
        _camDesired.y,
        _camDesired.z,
        0.5,
        map.solids,
        null,
        loc.x,
        loc.z,
        destroyedPropsRef.current
      );
      _camDesired.x = safeCamX;
      _camDesired.z = safeCamZ;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 12, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, 12, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 12, dt);

      // Post-damp Dynamic Squared-Trauma Camera Shake + Directional Kick + Rotational Roll
      let shakeRoll = 0;
      if (shakeRef.current > 0.005) {
        const trauma = Math.min(1.45, shakeRef.current);
        const sq = trauma * trauma;
        const oscX = Math.sin(elapsed * 58) * 0.55 + Math.cos(elapsed * 91) * 0.45 + (Math.random() - 0.5) * 0.45;
        const oscY = Math.cos(elapsed * 64) * 0.55 + Math.sin(elapsed * 83) * 0.45 + (Math.random() - 0.5) * 0.45;
        const kickX = shakeKickRef.current[0] * trauma;
        const kickY = shakeKickRef.current[1] * trauma;
        camera.position.x += oscX * sq * 0.68 + kickX * 0.35;
        camera.position.y += oscY * sq * 0.54 + kickY * 0.35;
        camera.position.z += (Math.sin(elapsed * 47) * sq * 0.32);
        _camTarget.x += oscX * sq * 0.24;
        _camTarget.y += oscY * sq * 0.2;
        shakeRoll = Math.sin(elapsed * 52) * sq * 0.048;
        shakeRef.current = Math.max(0, shakeRef.current - dt * 2.55);
        shakeKickRef.current[0] = THREE.MathUtils.damp(shakeKickRef.current[0], 0, 12, dt);
        shakeKickRef.current[1] = THREE.MathUtils.damp(shakeKickRef.current[1], 0, 12, dt);
      }

      fovBoostRef.current = THREE.MathUtils.damp(fovBoostRef.current, 0, 6.5, dt);
      const targetFov = 62 + fovBoostRef.current + cineFovOffset;
      if (Math.abs(camera.fov - targetFov) > 0.03) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(_camTarget);
      if (shakeRoll !== 0) {
        camera.rotateZ(shakeRoll);
      }

      // Sync Remote Players & Dummies Rigs (zero per-frame array spread)
      const activeIds = new Set<string>();
      const syncRemoteEnt = (ent: NetPlayerState) => {
        activeIds.add(ent.id);
        let rig = rigs.get(ent.id);
        if (!rig || rig.characterId !== ent.characterId) {
          if (rig) {
            scene.remove(rig.root);
            rig.dispose();
          }
          rig = createFighterRig3D(ent.characterId, ent.name, false);
          scene.add(rig.root);
          rigs.set(ent.id, rig);
        }
        rig.root.visible = ent.hp > 0;
        rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, ent.x, 18, dt);
        rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, ent.y, 18, dt);
        rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, ent.z, 18, dt);
        rig.root.rotation.y = dampAngle(rig.root.rotation.y, ent.yaw, 14, dt);
        const entFloor = resolveGroundHeight(ent.x, ent.y + 0.1, ent.z, map.platforms);
        updateFighterRigAnimation(rig, {
          name: ent.name,
          hp: ent.hp,
          maxHp: ent.maxHp,
          vx: ent.vx,
          vy: ent.vy,
          vz: ent.vz,
          grounded: Math.abs(ent.vy) < 0.8 && ent.y <= entFloor + 0.25,
          blocking: ent.blocking,
          awakened: ent.awakened,
          mahoragaActive: ent.mahoragaActive,
          superAwakened: ent.superAwakened,
          framed: ent.framedTimer > 0,
          hitstun: ent.hitstunTimer > 0,
          actionType: ent.actionType,
          actionMoveId: ent.actionMoveId,
          m1Step: ent.m1Step ?? 0,
          actionElapsed: ent.actionElapsed,
          animTime: elapsed + ent.animTime,
          isBot: ent.isBot,
          invulnerable: ent.invulnerable,
          tojiWeapon: ent.tojiWeapon,
        });
      };
      remotePlayersRef.current.forEach(syncRemoteEnt);
      dummiesRef.current.forEach(syncRemoteEnt);

      for (const [id, rig] of rigs.entries()) {
        if (!activeIds.has(id)) {
          scene.remove(rig.root);
          rig.dispose();
          rigs.delete(id);
        }
      }

      // Sync Active Domain & Dynamically scale pixelRatio under Domain Clash load
      const hasDomain = domainRef.current !== null;
      if (!isSoftwareGl && hasDomain !== lastDomainPixelState) {
        lastDomainPixelState = hasDomain;
        const nextPr = hasDomain ? Math.min(basePixelRatio, 1.1) : basePixelRatio;
        renderer.setPixelRatio(nextPr);
        composer?.setPixelRatio(nextPr);
      }
      vfxMgr.syncDomain(domainRef.current, elapsed);
      vfxMgr.update(dt);

      // Subtle Neon Billboard Pulse
      map.billboardMat.emissiveIntensity = 1.05 + Math.sin(elapsed * 2.5) * 0.2;

      // Send 25Hz player_input to Server
      netSyncAccum += dt;
      if (netSyncAccum >= 0.04) {
        netSyncAccum = 0;
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'player_input',
              x: loc.x,
              y: loc.y,
              z: loc.z,
              yaw: loc.yaw,
              vx: loc.vx,
              vy: loc.vy,
              vz: loc.vz,
              blocking: loc.blocking,
              invulnerable: loc.invulnerable,
              awakened: loc.awakened,
              mahoragaActive: loc.mahoragaActive,
              superAwakened: loc.superAwakened,
              ult: loc.ult,
              actionType: loc.actionType,
              actionMoveId: loc.actionMoveId,
              m1Step: loc.m1Step,
              actionElapsed: loc.actionElapsed,
              animTime: loc.animTime,
              tojiWeapon: loc.tojiWeapon,
            })
          );
        }
      }

      // Sync React HUD at ~20Hz
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.05) {
        hudSyncAccum = 0;
        if (calloutTimerRef.current > 0) {
          calloutTimerRef.current -= 0.05;
          if (calloutTimerRef.current <= 0) setCallout(null);
        }
        setHud({
          p1: {
            hp: loc.hp,
            maxHp: loc.maxHp,
            ult: loc.ult,
            awakened: loc.awakened,
            awakenedTimer: loc.awakenedTimer,
            awakenedMaxTimer: loc.awakenedMaxTimer,
            superAwakened: loc.superAwakened,
            superUlt: loc.superUlt,
            blackHoleCharge: loc.blackHoleCharge,
            blackHoleUsed: loc.blackHoleUsed,
            cooldowns: [...loc.cooldowns] as [number, number, number, number],
            specialCooldown: loc.specialCooldown,
            dashCooldown: loc.dashCooldown,
            dashCharges: loc.dashCharges,
            maxDashCharges: loc.maxDashCharges,
            evasiveCooldown: loc.evasiveCooldown,
            evasiveCharges: loc.evasiveCharges,
            maxEvasiveCharges: loc.maxEvasiveCharges,
            specialMeter:
              charIdRef.current === 'todo' && (loc.awakened || loc.superAwakened)
                ? 100
                : Math.max(0, 1 - loc.specialCooldown / Math.max(1, cfg.specialCooldown)) * 100,
            specialLabel:
              charIdRef.current === 'todo' && (loc.awakened || loc.superAwakened)
                ? 'INF SWAP (VIBRASLAP)'
                : charIdRef.current === 'toji'
                ? `TOOL: ${loc.tojiWeapon === 'katana' ? 'SPLIT SOUL' : loc.tojiWeapon === 'spear' ? 'INVERTED SPEAR' : 'PLAYFUL CLOUD'}`
                : cfg.specialName.toUpperCase(),
            blocking: loc.blocking,
            guardBroken: loc.guardBrokenTimer > 0,
            comboDealt: 0,
            comboDamageDealt: 0,
            useTwiceReady: loc.useTwiceReady,
            multiUseSlot: loc.multiUseSlot,
            buffActive: loc.buffTimer > 0,
            airComboHits: loc.airComboHits,
            mahoragaActive: loc.mahoragaActive,
          },
          p2: {
            hp: 1000,
            maxHp: 1000,
            ult: 0,
            awakened: false,
            awakenedTimer: 0,
            awakenedMaxTimer: 20,
            superAwakened: false,
            blocking: false,
            guardBroken: false,
            framed: false,
            mahoragaActive: false,
          },
          domainActive: domainRef.current
            ? {
                owner: 'p1',
                title: domainRef.current.title,
                color: domainRef.current.color,
                timer: domainRef.current.timer,
                maxTimer: domainRef.current.maxTimer,
                hasBarrier: domainRef.current.hasBarrier,
                characterId: domainRef.current.characterId,
              }
            : null,
          domainClash: null,
          calloutText: null,
          calloutColor: '#38BDF8',
          matchTimer: elapsed,
          winner: null,
          bestCombo: 0,
        });
      }

      chromaRef.current = THREE.MathUtils.damp(chromaRef.current, 0, 5.4, dt);
      flashRef.current = THREE.MathUtils.damp(flashRef.current, 0, 14, dt);
      let shockRadius = 0;
      let shockStrength = 0;
      if (shockwaveRef.current) {
        shockwaveRef.current.radius += dt * 2.25;
        shockwaveRef.current.strength = Math.max(0, shockwaveRef.current.strength - dt * 0.085);
        shockRadius = shockwaveRef.current.radius;
        shockStrength = shockwaveRef.current.strength;
        if (shockwaveRef.current.radius > 1.35 || shockwaveRef.current.strength <= 0.0005) {
          shockwaveRef.current = null;
        }
      }
      const domainAmbientChroma = hasDomain ? 0.0052 + Math.sin(elapsed * 7.5) * 0.0022 : 0;
      if (hasDomain && shakeRef.current < 0.09) {
        shakeRef.current = 0.09;
      }
      const effChroma = Math.min(0.056, chromaRef.current * 0.03 + domainAmbientChroma);

      if (!isSoftwareGl && composer && chromaPass && (effChroma > 0.0003 || flashRef.current > 0.01 || shockStrength > 0.0005)) {
        chromaPass.uniforms.amount.value = effChroma;
        chromaPass.uniforms.flash.value = flashRef.current;
        chromaPass.uniforms.shockRadius.value = shockRadius;
        chromaPass.uniforms.shockStrength.value = shockStrength;
        chromaPass.uniforms.time.value = elapsed;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      domEl.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('contextmenu', onContextMenu);
      domEl.removeEventListener('touchstart', onTouchStart);
      domEl.removeEventListener('touchmove', onTouchMove);
      domEl.removeEventListener('touchend', onTouchEnd);
      domEl.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('resize', onResize);

      localRig.dispose();
      for (const r of rigs.values()) r.dispose();
      scene.remove(lockReticle);
      lockRing.geometry.dispose();
      (lockRing.material as THREE.Material).dispose();
      lockDiamond.geometry.dispose();
      (lockDiamond.material as THREE.Material).dispose();
      map.dispose();
      composer?.dispose();
      renderer.dispose();
      if (domEl.parentNode === container) container.removeChild(domEl);
    };
  }, [playerName, toggleLockOn, triggerM1]);

  const handleSwitchCharacter = (nextId: CharacterId) => {
    if (!isFighterUnlocked(activeEconomyRef.current, nextId)) {
      setGachaTab('spin');
      setShowGacha(true);
      showBanner(`ROLL TO UNLOCK ${CHARACTERS[nextId].name.toUpperCase()}`, '#facc15', 1.4);
      return;
    }
    setActiveCustomId(null);
    activeCustomIdRef.current = null;
    setCharId(nextId);
    charIdRef.current = nextId;
    const nextCfg = CHARACTERS[nextId];
    const scaledHp = 1000;
    localRef.current.maxHp = scaledHp;
    localRef.current.hp = scaledHp;
    localRef.current.awakened = false;
    localRef.current.mahoragaActive = false;
    localRef.current.superAwakened = false;
    localRef.current.superUlt = 0;
    localRef.current.blackHoleCharge = 0;
    localRef.current.blackHoleUsed = false;
    localRef.current.cooldowns = [0, 0, 0, 0];
    setShowCharSwitch(false);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'switch_character', characterId: nextId }));
    }
    showBanner(`EQUIPPED ${nextCfg.name.toUpperCase()}`, nextCfg.primaryColor, 1.3);
  };

  const handleSwitchCustomFighter = (def: CustomCharacterDef) => {
    const nextCfg = buildCustomCharacterConfig(def);
    setActiveCustomId(def.id);
    activeCustomIdRef.current = def.id;
    setCharId(def.baseTemplateId);
    charIdRef.current = def.baseTemplateId;
    const scaledHp = 1000;
    localRef.current.maxHp = scaledHp;
    localRef.current.hp = scaledHp;
    localRef.current.awakened = false;
    localRef.current.mahoragaActive = false;
    localRef.current.superAwakened = false;
    localRef.current.superUlt = 0;
    localRef.current.blackHoleCharge = 0;
    localRef.current.blackHoleUsed = false;
    localRef.current.cooldowns = [0, 0, 0, 0];
    localRef.current.specialCooldown = 0;
    setShowCharSwitch(false);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'switch_character', characterId: def.baseTemplateId }));
    }
    showBanner(`EQUIPPED CUSTOM: ${nextCfg.name.toUpperCase()}`, nextCfg.primaryColor, 1.5);
  };

  const sendPsCommand = (command: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'ps_command', command }));
    }
  };

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(activeRoomCode)}`;
    const ok = await copyTextWithFallback(inviteUrl);
    if (ok) {
      setCopiedCode(true);
      showBanner(`INVITE LINK COPIED — ROOM ${activeRoomCode}`, '#38BDF8', 1.8);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } else {
      showBanner(`SHARE CODE: ${activeRoomCode}`, '#FBBF24', 2.8);
    }
  };

  const handleCopyRoomCode = async () => {
    const ok = await copyTextWithFallback(activeRoomCode);
    if (ok) {
      setCopiedRoomId(true);
      showBanner(`ROOM CODE COPIED: ${activeRoomCode}`, '#A855F7', 1.5);
      window.setTimeout(() => setCopiedRoomId(false), 1500);
    } else {
      showBanner(`ROOM CODE: ${activeRoomCode}`, '#FBBF24', 2.4);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'chat', text: txt }));
      setChatInput('');
    } else {
      showBanner('Reconnecting to server chat...', '#FBBF24', 1.2);
    }
  };

  const activeCustomObj = activeCustomId ? customList.find((c) => c.id === activeCustomId) ?? null : null;
  const activeCfg = activeCustomObj ? buildCustomCharacterConfig(activeCustomObj) : CHARACTERS[charId];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#070b14] select-none">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Top Compact Header (No backdrop-blur over WebGL!) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 px-3 pt-2.5 sm:px-5">
        {/* Local Fighter Health + Stats */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-2 shadow-xl">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
            <FighterPortrait character={activeCfg} />
          </div>
          <div className="min-w-[145px] sm:min-w-[190px]">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="font-display text-base font-extrabold leading-none text-white flex items-center gap-1.5">
                {activeCfg.name.toUpperCase()}
                {isRanked3D && (
                  <span className="rounded bg-rose-500/90 px-1.5 py-0.5 font-sans text-[9px] font-black tracking-wider text-white">
                    RANKED 3D
                  </span>
                )}
              </span>
              <span className="font-mono-tabular text-[11px] font-bold text-slate-300">
                {Math.ceil(hud.p1.hp)}/{hud.p1.maxHp} · {kills} KO
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-900 ring-1 ring-slate-700">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.max(0, (hud.p1.hp / hud.p1.maxHp) * 100)}%`,
                  backgroundColor: hud.p1.hp < hud.p1.maxHp * 0.25 ? '#EF4444' : activeCfg.primaryColor,
                }}
              />
            </div>
          </div>
        </div>

        {/* Center Server Info + Domain Banner */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/90 px-2.5 py-1.5 text-xs shadow-xl">
            <button
              type="button"
              onClick={handleCopyRoomCode}
              className="flex items-center gap-1 font-bold text-white hover:text-sky-300 cursor-pointer"
              title="Click to copy room code"
            >
              {activeRoomKind === 'private' ? (
                <Lock className="h-3.5 w-3.5 text-purple-400" />
              ) : (
                <Users className="h-3.5 w-3.5 text-sky-400" />
              )}
              {copiedRoomId ? 'Copied!' : activeRoomCode}
            </button>
            <span className="text-slate-600">|</span>
            <span className="font-mono-tabular text-slate-300">{playerCount} Online</span>

            <button
              type="button"
              onClick={handleCopyInvite}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                activeRoomKind === 'private'
                  ? 'bg-purple-500/20 text-purple-300 hover:bg-purple-500/30'
                  : 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
              }`}
              title={`Copy Invite Link for ${activeRoomCode}`}
            >
              {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedCode ? 'Copied!' : 'Invite'}
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => setShowPsPanel((v) => !v)}
                className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                  showPsPanel ? 'bg-amber-400 text-slate-950' : 'bg-amber-400/20 text-amber-300 hover:bg-amber-400/30'
                }`}
                title="Private Server Host Commands (PS+)"
              >
                <Crown className="h-3 w-3" />
                PS+
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCharSwitch((v) => !v)}
              className="flex items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-300 hover:bg-sky-500/30 cursor-pointer"
            >
              <Sparkles className="h-3 w-3" />
              Character
            </button>

            <button
              type="button"
              onClick={toggleLockOn}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                lockedTargetName ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Lock Onto Nearest Enemy (Tab or Middle-Click)"
            >
              <Crosshair className="h-3 w-3" />
              {lockedTargetName ? `Locked: ${lockedTargetName}` : 'Lock-On (Tab)'}
            </button>

            <button
              type="button"
              onClick={triggerPivot}
              className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-amber-300 hover:bg-slate-700 cursor-pointer"
              title="Pivot Step / 180° Quick Turn (E or X)"
            >
              Pivot (E)
            </button>

            <button
              type="button"
              onClick={() => triggerM1(true)}
              className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-rose-300 hover:bg-slate-700 cursor-pointer"
              title="Air / Ground Downslam (C or Air M1)"
            >
              Slam (C)
            </button>

            <button
              type="button"
              onClick={() => setShiftLock((v) => !v)}
              className={`rounded px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                shiftLock ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Toggle JJS Shift-Lock Camera (Shift)"
            >
              Shift: {shiftLock ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => {
                const ws = wsRef.current;
                if (ws && ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ type: 'toggle_bots_fight' }));
                }
              }}
              className={`rounded px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                psSettings.botsFight !== false
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Toggle AI Sorcerers between active fighting and passive practice"
            >
              AI: {psSettings.botsFight !== false ? 'FIGHT' : 'PASSIVE'}
            </button>

            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className={`rounded p-1 cursor-pointer ${
                showChat ? 'bg-sky-500/25 text-sky-300' : 'text-slate-300 hover:bg-slate-800'
              }`}
              title="Server Chat"
            >
              <MessageSquare className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowTouchControls((v) => !v)}
              className={`rounded p-1 cursor-pointer ${
                showTouchControls ? 'bg-sky-500/25 text-sky-300' : 'text-slate-300 hover:bg-slate-800'
              }`}
              title="Toggle Touch Controls"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMusicMuted((v) => !v)}
              className={`rounded p-1 cursor-pointer ${
                musicMuted ? 'text-slate-500 hover:bg-slate-800' : 'text-sky-300 hover:bg-slate-800'
              }`}
              title={musicMuted ? 'Turn Music On' : 'Mute Arena Music'}
            >
              <Music className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !muted;
                soundEngine.muted = next;
                setMuted(next);
              }}
              className="rounded p-1 text-slate-300 hover:bg-slate-800 cursor-pointer"
              title="Toggle Sound"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowPauseMenu((v) => !v)}
              className="rounded p-1 text-slate-300 hover:bg-slate-800 cursor-pointer"
              title="Menu & Music Settings"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              Leave
            </button>
          </div>

          {hud.domainActive && (
            <div
              className="font-display flex items-center gap-2 rounded bg-slate-950/95 px-3 py-0.5 text-xs sm:text-sm font-extrabold tracking-wider text-white ring-1"
              style={{ borderColor: hud.domainActive.color }}
            >
              <span>
                {hud.domainActive.title} · {hud.domainActive.timer.toFixed(1)}s
              </span>
              {domainRef.current && domainRef.current.hasBarrier && (
                <span className="font-mono-tabular text-[11px] text-amber-300">
                  · BARRIER {Math.round((domainRef.current.barrierHp / Math.max(1, domainRef.current.maxBarrierHp)) * 100)}%
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Camera & Combat Controls Tip */}
        <div className="hidden xl:flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-1.5 text-[11px] text-slate-300">
          <span><strong className="text-white">WASD</strong> Move</span>
          <span>·</span>
          <span><strong className="text-white">C</strong> Downslam</span>
          <span>·</span>
          <span><strong className="text-white">E</strong> Pivot</span>
          <span>·</span>
          <span><strong className="text-white">Tab</strong> Lock</span>
          <span>·</span>
          <span><strong className="text-white">G / B</strong> Ult/Domain</span>
        </div>
      </header>

      {/* Sleek Non-Blocking Domain Expansion / Awakening / Super Ult Cut-In Cinematic */}
      {cinematic && (
        <div
          key={cinematic.id}
          className={`pointer-events-none absolute inset-0 z-25 overflow-hidden transition-opacity duration-300 ${
            cinematic.exiting ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* Brief Anime Flash Vignette */}
          <div
            className="jjs-impact-flash absolute inset-0"
            style={{
              background: `radial-gradient(circle at center, transparent 30%, ${cinematic.color}66 100%)`,
            }}
          />

          {/* Top & Bottom Obsidian Widescreen Letterbox Bars */}
          <div
            className={`absolute inset-x-0 top-0 h-9 sm:h-11 bg-black border-b-2 transition-transform duration-300 ease-out ${
              cinematic.exiting ? '-translate-y-full' : 'translate-y-0'
            }`}
            style={{ borderColor: cinematic.color }}
          />
          <div
            className={`absolute inset-x-0 bottom-0 h-9 sm:h-11 bg-black border-t-2 transition-transform duration-300 ease-out ${
              cinematic.exiting ? 'translate-y-full' : 'translate-y-0'
            }`}
            style={{ borderColor: cinematic.color }}
          />

          {/* Crisp Diagonal Anime Cut-In Strip (Zero Pills!) */}
          <div className="jjs-cutin-enter absolute inset-x-0 top-16 sm:top-20 flex justify-center px-3">
            <div
              className="relative flex w-full max-w-2xl -skew-x-12 items-center gap-3.5 border-y-2 border-l-8 border-r-2 bg-[#060913]/92 px-4 py-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.85)]"
              style={{
                borderColor: cinematic.color,
                boxShadow: `0 0 28px ${cinematic.color}55, 0 14px 40px rgba(0,0,0,0.85)`,
              }}
            >
              <div
                className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 skew-x-12 overflow-hidden border-2 bg-slate-950"
                style={{ borderColor: cinematic.color }}
              >
                <FighterPortrait
                  character={
                    activeCustomObj && cinematic.casterName === playerName
                      ? activeCfg
                      : CHARACTERS[cinematic.characterId]
                  }
                />
              </div>
              <div className="min-w-0 flex-1 skew-x-12">
                <div className="flex items-center gap-2 text-[10px] sm:text-xs font-extrabold tracking-[0.22em] text-slate-300 uppercase">
                  <span
                    className="inline-block h-2 w-2 shrink-0"
                    style={{ backgroundColor: cinematic.color }}
                  />
                  <span>{cinematic.eyebrow}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-white truncate">{cinematic.casterName.toUpperCase()}</span>
                </div>
                <div
                  className="font-display mt-0.5 text-2xl sm:text-4xl font-extrabold italic leading-none tracking-wider uppercase truncate"
                  style={{ color: cinematic.color }}
                >
                  {cinematic.title}
                </div>
              </div>
              <div
                className="hidden sm:block h-12 w-1.5 shrink-0"
                style={{ backgroundColor: cinematic.accent }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Center Dramatic JJS Callout */}
      {callout && !cinematic && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center px-4">
          <div
            className="font-display text-2xl sm:text-4xl font-extrabold italic tracking-wider text-center drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]"
            style={{ color: callout.color }}
          >
            {callout.text}
          </div>
        </div>
      )}

      {/* Subtle non-blocking badge during quick background reconnect */}
      {connState === 'reconnecting' && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-lg border border-amber-400/50 bg-slate-950/95 px-3 py-1.5 text-xs font-bold text-amber-300 shadow-lg flex items-center gap-2">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span>{connError || 'Reconnecting...'}</span>
        </div>
      )}

      {/* Connection Banner / Error Modal */}
      {(connState === 'connecting' || connState === 'error') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-white">
              {connState === 'connecting' ? 'ENTERING 3D SHIBUYA SERVER...' : 'SERVER CONNECTION FAILED'}
            </h2>
            <p className="mt-2 text-xs text-slate-300">
              {connError ||
                `Connecting to ${
                  serverKind === 'private' ? 'Private Arena' : roomCode ? `Room ${roomCode}` : 'Public Shibuya Server'
                }...`}
            </p>
            {connState === 'error' && (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConnError(null);
                    setConnState('connecting');
                    setReconnectTick((n) => n + 1);
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-500 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  Retry
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-800 py-2 text-sm font-bold text-white hover:bg-slate-700 cursor-pointer"
                >
                  Back to Lobby
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PS+ Private Server Admin Drawer */}
      {showPsPanel && isOwner && (
        <div className="pointer-events-auto absolute top-16 left-1/2 z-30 w-full max-w-md -translate-x-1/2 rounded-xl border border-amber-400/50 bg-slate-950/95 p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2 font-display text-lg font-extrabold text-amber-300">
              <Sliders className="h-4 w-4" />
              PRIVATE SERVER PS+ COMMANDS
            </div>
            <button
              type="button"
              onClick={() => setShowPsPanel(false)}
              className="text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
            >
              CLOSE
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => sendPsCommand('toggle_no_cd')}
              className={`rounded-lg border px-3 py-2 font-bold cursor-pointer ${
                psSettings.noCooldowns ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300' : 'border-slate-800 bg-slate-900 text-slate-300'
              }`}
            >
              No Cooldowns: {psSettings.noCooldowns ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => sendPsCommand('toggle_inf_ult')}
              className={`rounded-lg border px-3 py-2 font-bold cursor-pointer ${
                psSettings.infiniteUlt ? 'border-sky-400 bg-sky-500/20 text-sky-300' : 'border-slate-800 bg-slate-900 text-slate-300'
              }`}
            >
              Infinite Ult: {psSettings.infiniteUlt ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => sendPsCommand('toggle_low_grav')}
              className={`rounded-lg border px-3 py-2 font-bold cursor-pointer ${
                psSettings.lowGravity ? 'border-purple-400 bg-purple-500/20 text-purple-300' : 'border-slate-800 bg-slate-900 text-slate-300'
              }`}
            >
              Low Gravity: {psSettings.lowGravity ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => sendPsCommand('spawn_dummy')}
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 font-bold text-amber-300 hover:bg-slate-800 cursor-pointer"
            >
              + Spawn AI Sorcerer
            </button>
            <button
              type="button"
              onClick={() => sendPsCommand('toggle_bots_fight')}
              className={`rounded-lg border px-3 py-2 font-bold cursor-pointer ${
                psSettings.botsFight !== false
                  ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                  : 'border-slate-800 bg-slate-900 text-slate-300'
              }`}
            >
              AI Combat: {psSettings.botsFight !== false ? 'FIGHT' : 'PASSIVE'}
            </button>
            <button
              type="button"
              onClick={() => sendPsCommand('heal_all')}
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 font-bold text-white hover:bg-slate-800 cursor-pointer"
            >
              Heal All Fighters
            </button>
            <button
              type="button"
              onClick={() => sendPsCommand('cycle_domain_time')}
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 font-bold text-cyan-300 hover:bg-slate-800 cursor-pointer"
            >
              Domain Time Set: {psSettings.domainDuration || 14}s
            </button>
            <button
              type="button"
              onClick={() => sendPsCommand('break_domain')}
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 font-bold text-rose-300 hover:bg-slate-800 cursor-pointer"
            >
              Shatter Active Domain
            </button>
            <button
              type="button"
              onClick={() => sendPsCommand('reset_map')}
              className="col-span-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 font-bold text-sky-300 hover:bg-slate-800 cursor-pointer"
            >
              Repair Shibuya Map
            </button>
          </div>
        </div>
      )}

      {/* Character Switcher Modal (Custom Movesets + All Fighters!) */}
      {showCharSwitch && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-3xl rounded-xl border border-slate-700 bg-slate-950 p-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-white">
                  SWITCH SORCERER ({CHARACTER_LIST.filter((c) => isFighterUnlocked(activeEconomy, c.id)).length}/{CHARACTER_LIST.length} Unlocked)
                </h2>
                <p className="text-[11px] text-slate-400">
                  Only Yuji starts unlocked — roll Coins to unlock Gojo, Sukuna, Meguna, Heian Sukuna &amp; more.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-xs font-black text-amber-300 font-mono-tabular">
                  <Coins className="h-3.5 w-3.5" />
                  {activeEconomy.coins.toLocaleString()}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGachaTab('spin');
                    setShowGacha(true);
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 px-3 py-1.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Roll Characters
                </button>
                <button
                  type="button"
                  onClick={() => setShowCharSwitch(false)}
                  className="rounded bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Custom Movesets Section */}
            <div className="mb-4 rounded-xl border border-sky-500/35 bg-slate-900/70 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-sky-400" />
                  <h3 className="text-xs font-black tracking-wider text-sky-300 uppercase">
                    Your Custom Movesets ({customList.length})
                  </h3>
                </div>
                {onOpenCreator && (
                  <button
                    type="button"
                    onClick={onOpenCreator}
                    className="rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
                  >
                    + Create / Edit
                  </button>
                )}
              </div>

              {customList.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No custom movesets yet. Open <strong className="text-sky-300">Create</strong> in the lobby to build your own fighter, moves, Ultimate & Domain, then equip it right here!
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {customList.map((def) => {
                    const cfg = buildCustomCharacterConfig(def);
                    const isSelected = activeCustomId === def.id;
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => handleSwitchCustomFighter(def)}
                        className={`flex flex-col overflow-hidden rounded-lg border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-sky-300 bg-sky-950/60 ring-1 ring-sky-400/60'
                            : 'border-slate-700 bg-slate-950 hover:border-sky-500/70'
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-950">
                          <FighterPortrait character={cfg} />
                          <span
                            className="absolute left-1 top-1 rounded px-1 py-0.5 text-[9px] font-black text-slate-950"
                            style={{ backgroundColor: def.primaryColor || '#38bdf8' }}
                          >
                            CUSTOM
                          </span>
                        </div>
                        <div className="px-1.5 py-1">
                          <div className="font-display text-xs font-extrabold text-white truncate">
                            {cfg.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {def.baseMoves.map((m) => m.name).slice(0, 2).join(' · ')}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
              {CHARACTER_LIST.filter((c) => c.id !== 'admin' || isFighterUnlocked(activeEconomy, 'admin') || isOwnerMode).map((c) => {
                const unlocked = isFighterUnlocked(activeEconomy, c.id);
                const price = getFighterPrice(c.id);
                const rarity = RARITY_META[getFighterRarity(c.id)];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSwitchCharacter(c.id)}
                    className={`group relative flex flex-col overflow-hidden rounded-lg border text-left transition-colors cursor-pointer ${
                      !unlocked
                        ? 'border-slate-800/90 bg-slate-950/90 hover:border-amber-400/70'
                        : !activeCustomId && c.id === charId
                        ? 'border-white bg-slate-800'
                        : 'border-slate-800 bg-slate-900 hover:border-slate-600'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-950">
                      <FighterPortrait
                        character={c}
                        className={unlocked ? '' : 'brightness-50 grayscale-[55%] transition-all group-hover:brightness-75'}
                      />
                      <span
                        className="absolute left-1 top-1 rounded px-1 py-0.5 text-[8px] font-black uppercase text-slate-950"
                        style={{ backgroundColor: rarity.color }}
                      >
                        {c.id === 'yuji' ? 'Starter' : rarity.label}
                      </span>
                      {!unlocked && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-center">
                          <Lock className="h-4 w-4 text-amber-300" />
                          <span className="mt-1 rounded bg-amber-400 px-1.5 py-0.5 text-[8px] font-black uppercase text-slate-950">
                            {price === 'owner-exclusive'
                              ? 'Owner'
                              : price === 'ranked-exclusive'
                              ? 'Roll · #1'
                              : `Roll · ${price}c`}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="px-1.5 py-1">
                      <div className="font-display text-xs font-extrabold text-white truncate">{c.name}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showGacha && (
        <div className="pointer-events-auto">
          <GachaSpinModal
            economy={activeEconomy}
            initialTab={gachaTab}
            onChangeEconomy={handleEconomyChange}
            onSelectFighter={(id) => {
              setShowGacha(false);
              handleSwitchCharacter(id);
            }}
            onClose={() => setShowGacha(false)}
          />
        </div>
      )}

      {/* Optional Compact Live Chat Drawer (Bottom-Left) */}
      {showChat && (
        <div className="pointer-events-auto absolute bottom-32 left-3 z-20 flex w-72 flex-col rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 shadow-xl">
          <div className="mb-2 flex max-h-36 flex-col gap-1 overflow-y-auto text-[11px]">
            {chatMessages.length === 0 && (
              <div className="text-slate-500">Welcome to 3D Shibuya! Say hello or challenge players.</div>
            )}
            {chatMessages.map((m) => (
              <div key={m.id} className="leading-snug">
                <span className="font-bold" style={{ color: m.color }}>
                  {m.sender}:{' '}
                </span>
                <span className="text-slate-200">{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-1">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Chat..."
              className="min-w-0 flex-1 rounded bg-slate-900 px-2 py-1 text-xs text-white outline-none ring-1 ring-slate-700 focus:ring-sky-400"
            />
            <button
              type="submit"
              className="rounded bg-sky-500 px-2 py-1 text-slate-950 hover:bg-sky-400 cursor-pointer"
              aria-label="Send chat"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Auto-Hiding Mobile Touch Joystick (Left Screen — invisible when idle!) */}
      {showTouchControls && (
        <DynamicJoystick
          onChange={(vec) => {
            joystickVecRef.current = vec;
          }}
          accentColor={activeCfg.primaryColor}
          className="left-0 bottom-44 sm:bottom-36 h-[46vh] max-h-[340px] w-[42vw] max-w-[320px]"
        />
      )}

      {/* Shared JJS Bottom Hotbar HUD */}
      <HotbarHUD
        character={activeCfg}
        hud={hud}
        showTouchControls={showTouchControls}
        useJoystick={showTouchControls}
        onMoveDown={(idx) => triggerSkill(idx)}
        onMoveUp={() => {}}
        onTriggerSpecial={triggerSpecial}
        onTriggerAwaken={triggerAwaken}
        onTriggerM1={() => triggerM1(false)}
        onTriggerDash={triggerDash}
        onTriggerEmote={triggerEmote}
        onBlockHoldChange={(held) => {
          blockHeldRef.current = held;
        }}
        onTouchLeftChange={(held) => {
          touchMoveRef.current.left = held;
        }}
        onTouchRightChange={(held) => {
          touchMoveRef.current.right = held;
        }}
        onTouchJump={() => {
          const loc = localRef.current;
          if (loc.grounded) {
            loc.vy = 13.5;
            loc.grounded = false;
          }
        }}
        onPushClash={() => {}}
        onBlackHoleHoldChange={(held) => {
          blackHoleHeldRef.current = held;
          if (held && localRef.current.hp > 0) {
            hGuardUntilRef.current = performance.now() + 450;
            localRef.current.invulnerable = true;
            localRef.current.hitstunTimer = 0;
            localRef.current.guardBrokenTimer = 0;
            localRef.current.framedTimer = 0;
            const ws = wsRef.current;
            if (ws && ws.readyState === WebSocket.OPEN) {
              const loc = localRef.current;
              ws.send(
                JSON.stringify({
                  type: 'player_input',
                  x: loc.x,
                  y: loc.y,
                  z: loc.z,
                  yaw: loc.yaw,
                  vx: loc.vx,
                  vy: loc.vy,
                  vz: loc.vz,
                  blocking: false,
                  invulnerable: true,
                  awakened: loc.awakened,
                  mahoragaActive: loc.mahoragaActive,
                  superAwakened: loc.superAwakened,
                  ult: loc.ult,
                  actionType: loc.actionType,
                  actionMoveId: loc.actionMoveId,
                  m1Step: loc.m1Step,
                  actionElapsed: loc.actionElapsed,
                  animTime: loc.animTime,
                  tojiWeapon: loc.tojiWeapon,
                })
              );
            }
          }
        }}
      />

      <BeatReactiveOverlay
        accentColor="#38bdf8"
        secondaryColor="#a855f7"
      />

      {superUltCine && (
        <SuperUltCinematic
          key={superUltCine.id}
          data={superUltCine}
          onComplete={handleSuperUltComplete}
        />
      )}

      {showPauseMenu && (
        <PauseMenuModal
          title="3D ARENA MENU"
          subtitle={`3D Shibuya · ${activeCfg.name}`}
          activeFighter={activeCfg}
          is3D
          sfxMuted={muted}
          onToggleSfxMute={() => {
            const next = !muted;
            soundEngine.muted = next;
            setMuted(next);
          }}
          musicMuted={musicMuted}
          onToggleMusicMute={() => setMusicMuted((v) => !v)}
          musicVolume={musicVolume}
          onChangeMusicVolume={setMusicVolume}
          musicTrack={musicTrack}
          onSelectTrack={setMusicTrack}
          onResume={() => setShowPauseMenu(false)}
          onChangeFighter={onExit}
        />
      )}
    </div>
  );
}
