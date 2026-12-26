export type CharacterId =
  | 'gojo'
  | 'yuji'
  | 'hakari'
  | 'sukuna'
  | 'mahito'
  | 'megumi'
  | 'choso'
  | 'todo'
  | 'naoya'
  | 'nanami'
  | 'mechamaru'
  | 'yuta'
  | 'higuruma'
  | 'hanami'
  | 'ryu'
  | 'meimei'
  | 'haruta'
  | 'charles'
  | 'locust'
  | 'toji'
  | 'uro'
  | 'kuro'
  | 'inumaki'
  | 'jogo'
  | 'kenjaku'
  | 'kashimo'
  | 'nobara'
  | 'maki'
  | 'dagon'
  | 'uraume'
  | 'takaba'
  | 'yuki'
  | 'geto'
  | 'yorozu'
  | 'kusakabe'
  | 'goku'
  | 'naruto'
  | 'luffy'
  | 'ichigo'
  | 'tanjiro'
  | 'deku'
  | 'sonic'
  | 'zoro'
  | 'vegeta'
  | 'sasuke'
  | 'saitama'
  | 'asta'
  | 'denji'
  | 'bakugo'
  | 'todoroki'
  | 'aizen'
  | 'madara'
  | 'itachi'
  | 'broly'
  | 'frieza'
  | 'jinwoo'
  | 'rengoku'
  | 'killua'
  | 'gon'
  | 'meliodas'
  | 'levi'
  | 'shadow'
  | 'meguna'
  | 'heian_sukuna'
  | 'admin';

export type GameMode = 'vs-ai' | 'training' | 'local-2p' | 'boss-rush' | 'tag-2v2' | 'ranked';
export type AIDifficulty = 'casual' | 'sorcerer' | 'special-grade' | 'extreme';
export type GameScreenState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER'
  | 'PLAYING_3D'
  | 'PLAYING_BLOX_FRUITS'
  | 'PLAYING_DRAGON_BALL'
  | 'PLAYING_SOLO_LEVELING'
  | 'PLAYING_DEMON_SLAYER'
  | 'PLAYING_TOWER_DEFENSE'
  | 'PLAYING_SHINOBI'
  | 'PLAYING_BLEACH'
  | 'PLAYING_GRAND_LINE'
  | 'PLAYING_MY_HERO'
  | 'PLAYING_MINIGAMES';

export type MoveTag = 'USE TWICE' | 'USE THRICE' | 'USE 4X' | 'TARGET' | 'HOLD' | 'SPECIAL' | 'DIRECTION' | 'HIT' | 'DOMAIN';

export type MoveKind =
  | 'pull-orb'
  | 'repel-blast'
  | 'rapid-rush'
  | 'launcher-kick'
  | 'combo-rush'
  | 'ground-slam'
  | 'divergent-hit'
  | 'counter'
  | 'volley'
  | 'crush-doors'
  | 'uppercut-surge'
  | 'dive-kick'
  | 'slash-wave'
  | 'cleave-grab'
  | 'blitz-tackle'
  | 'radial-slashes'
  | 'beam'
  | 'world-slash'
  | 'fuga-arrow'
  | 'target-swarm'
  | 'target-pull'
  | 'target-slash'
  | 'hold-beam'
  | 'hold-slash'
  | 'direction-kick'
  | 'multi-strike'
  | 'buff-surge'
  | 'supernova-burst'
  | 'meteor-drop'
  | 'speech-freeze'
  | 'sky-break'
  | 'swarm-bite'
  | 'domain-cast';

export interface MoveDefinition {
  key: '1' | '2' | '3' | '4';
  id: string;
  name: string;
  cooldown: number;
  damage: number;
  guardBreak: boolean;
  unblockable?: boolean;
  useTwice?: boolean;
  maxUses?: number;
  holdable?: boolean;
  targetHoming?: boolean;
  directional?: boolean;
  tag?: MoveTag;
  hitstun: number;
  knockbackX: number;
  knockbackY: number;
  windup: number;
  duration: number;
  range: number;
  kind: MoveKind;
  color: string;
  accentColor: string;
  summary: string;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  title: string;
  barLabel: string;
  universe?: string;
  portrait?: string;
  portraitPosition?: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  hairColor: string;
  outfitColor: string;
  accentOutfitColor: string;
  skinColor: string;
  maxHp: number;
  moveSpeed: number;
  jumpForce: number;
  m1Damage: number;
  specialName: string;
  specialCooldown: number;
  specialSummary: string;
  hasDomain: boolean;
  awakeningName: string;
  awakeningTitle: string;
  awakeningDuration: number;
  awakeningColor: string;
  comboExample: string;
  baseMoves: [MoveDefinition, MoveDefinition, MoveDefinition, MoveDefinition];
  awakenedMoves: [MoveDefinition, MoveDefinition, MoveDefinition, MoveDefinition];
  superAwakenedMoves?: [MoveDefinition, MoveDefinition, MoveDefinition, MoveDefinition];
}

export interface FighterState {
  slot: 'p1' | 'p2';
  characterId: CharacterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  ult: number;
  awakened: boolean;
  awakenedTimer: number;
  awakenedMaxTimer: number;
  grounded: boolean;
  blocking: boolean;
  guardBrokenTimer: number;
  hitstunTimer: number;
  ragdollTimer: number;
  invulnTimer: number;
  airHangTimer: number;
  airComboHits: number;
  buffTimer: number;
  critMarkedTimer: number;
  critSource?: 'nanami' | 'nobara' | 'charles';
  framedTimer: number;
  frozenBy?: 'naoya' | 'uraume' | 'inumaki';
  poisonTimer: number;
  projectionMeter: number;
  bloodOrbs: number;
  miracles: number;
  shellHp: number;
  passiveCharge: number;
  mahitoForm: 'blade' | 'club';
  shadowPoolTimer: number;
  rikaTimer: number;
  jackpotSpinTimer: number;
  mahoragaActive?: boolean;
  agitoTimer?: number;
  agitoX?: number;
  agitoY?: number;
  agitoFacing?: 1 | -1;
  agitoAtkCd?: number;
  agitoHealTick?: number;
  heianChantStep?: number;
  heianChantTimer?: number;
  tojiWeapon?: 'katana' | 'spear' | 'playful';
  parthenogenesisUsed?: boolean;
  burnTimer?: number;
  superAwakened?: boolean;
  superUlt?: number;
  blackHoleCharge?: number;
  blackHoleUsed?: boolean;
  hInvulnActive?: boolean;
  dashCooldown: number;
  dashCharges?: number;
  maxDashCharges?: number;
  evasiveCooldown: number;
  evasiveCharges?: number;
  maxEvasiveCharges?: number;
  specialCooldown: number;
  cooldowns: [number, number, number, number];
  m1Step: number;
  m1ResetTimer: number;
  m1Cooldown: number;
  activeAction: {
    type: 'm1' | 'uppercut' | 'downslam' | 'dash' | 'special' | 'move' | 'awakening' | 'emote';
    moveId?: string;
    moveIndex?: number;
    moveKind?: MoveKind;
    elapsed: number;
    windup: number;
    duration: number;
    hasHit: boolean;
    multiHitCount: number;
    counterActive?: boolean;
    isHoldCharging?: boolean;
    holdTime?: number;
  } | null;
  multiUseSlot: {
    index: 0 | 1 | 2 | 3;
    remaining: number;
    timer: number;
    moveId: string;
    label: string;
  } | null;
  comboHitsTaken: number;
  comboResetTimer: number;
  comboDamageTaken: number;
  animTime: number;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; color: string }>;
  pendingDivergent?: {
    timer: number;
    damage: number;
    x: number;
    y: number;
    color: string;
    canBlackFlash: boolean;
    slotIndex?: 0 | 1 | 2 | 3;
    chainCount?: number;
    chainMax?: number;
  } | null;
  activeFormId?: string | null;
  cloneCooldown?: number;
}

export interface ShadowClone {
  id: number;
  ownerSlot: 'p1' | 'p2';
  characterId: CharacterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  life: number;
  maxLife: number;
  attackCd: number;
  animTime: number;
  kurama: boolean;
}

export interface Projectile {
  id: number;
  ownerSlot: 'p1' | 'p2';
  moveId?: string;
  kind:
    | 'pull-orb'
    | 'repel-blast'
    | 'volley'
    | 'slash-wave'
    | 'beam'
    | 'beam-ray'
    | 'world-slash'
    | 'fuga-arrow'
    | 'crush-doors'
    | 'target-swarm'
    | 'target-pull'
    | 'supernova-orb'
    | 'homing-blast'
    | 'bird-flock'
    | 'nue-swoop'
    | 'meteor-drop';
  x: number;
  y: number;
  vx: number;
  vy: number;
  originX?: number;
  originY?: number;
  beamDir?: 1 | -1;
  beamLength?: number;
  beamVertical?: boolean;
  homing?: boolean;
  radius: number;
  damage: number;
  guardBreak: boolean;
  unblockable?: boolean;
  hitstun: number;
  knockbackX: number;
  knockbackY: number;
  life: number;
  maxLife: number;
  color: string;
  accentColor: string;
  multiHitTick: number;
  hitTargets: Set<string>;
  customMeta?: {
    shape: string;
    status: string;
    hitsRemaining: number;
    hitInterval: number;
    callout?: string;
    isZone?: boolean;
    isBeam?: boolean;
    isSkyDrop?: boolean;
    shake?: number;
    hitstop?: boolean;
  };
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  endX?: number;
  endY?: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape:
    | 'circle'
    | 'spark'
    | 'shard'
    | 'slash'
    | 'cross-slash'
    | 'ring'
    | 'text'
    | 'kanji-stamp'
    | 'lightning'
    | 'pillar'
    | 'cut-line'
    | 'glass-crack'
    | 'manga-frame'
    | 'ratio-line'
    | 'ice-crystal'
    | 'feather';
  angle?: number;
  text?: string;
  gravity?: number;
}

export interface HudSnapshot {
  p1: {
    hp: number;
    maxHp: number;
    ult: number;
    awakened: boolean;
    awakenedTimer: number;
    awakenedMaxTimer: number;
    cooldowns: [number, number, number, number];
    specialCooldown: number;
    dashCooldown: number;
    dashCharges?: number;
    maxDashCharges?: number;
    evasiveCooldown: number;
    evasiveCharges?: number;
    maxEvasiveCharges?: number;
    specialMeter: number;
    specialLabel: string;
    blocking: boolean;
    guardBroken: boolean;
    comboDealt: number;
    comboDamageDealt: number;
    useTwiceReady: boolean;
    multiUseSlot: {
      index: 0 | 1 | 2 | 3;
      remaining: number;
      label: string;
    } | null;
    buffActive: boolean;
    airComboHits: number;
    mahoragaActive?: boolean;
    heianChantStep?: number;
    heianChantReady?: boolean;
    superAwakened?: boolean;
    superUlt?: number;
    blackHoleCharge?: number;
    blackHoleUsed?: boolean;
    activeFormId?: string | null;
    cloneCooldown?: number;
    activeClones?: number;
  };
  p2: {
    hp: number;
    maxHp: number;
    ult: number;
    awakened: boolean;
    awakenedTimer: number;
    awakenedMaxTimer: number;
    blocking: boolean;
    guardBroken: boolean;
    framed: boolean;
    cooldowns?: [number, number, number, number];
    mahoragaActive?: boolean;
    superAwakened?: boolean;
  };
  domainActive: {
    owner: 'p1' | 'p2';
    title: string;
    color: string;
    timer: number;
    maxTimer: number;
    hasBarrier: boolean;
    characterId: CharacterId;
    untilKo?: boolean;
  } | null;
  domainClash: {
    p1Title: string;
    p1Color: string;
    p1Char: CharacterId;
    p2Title: string;
    p2Color: string;
    p2Char: CharacterId;
    ratio: number;
    timer: number;
  } | null;
  calloutText: string | null;
  calloutColor: string;
  superUltEvent?: {
    id: number;
    slot: 'p1' | 'p2';
    title: string;
    castName: string;
    voiceLine: string;
    style: string;
    color: string;
    accentColor: string;
  } | null;
  matchTimer: number;
  winner: 'p1' | 'p2' | null;
  bestCombo: number;
}
