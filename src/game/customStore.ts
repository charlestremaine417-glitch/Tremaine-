import { CHARACTERS } from './characters';
import { SuperUltConfig, SuperUltStyle } from './superUltimates';
import { CharacterConfig, CharacterId, MoveDefinition, MoveKind } from './types';

// --- From-Scratch Custom Move Builder Types ---
export type CustomMoveDelivery =
  | 'projectile'
  | 'beam'
  | 'dash-strike'
  | 'nova'
  | 'sky-drop'
  | 'trap-zone'
  | 'self-aura'
  | 'teleport-ambush';

export type CustomMoveShape =
  | 'orb'
  | 'crescent'
  | 'beam'
  | 'lightning'
  | 'pillar'
  | 'cross-slash'
  | 'vortex'
  | 'spike'
  | 'ring'
  | 'shards'
  | 'star';

export type CustomMoveStatus =
  | 'none'
  | 'burn'
  | 'poison'
  | 'freeze'
  | 'blind-invert'
  | 'heal-caster'
  | 'guard-shatter'
  | 'pull-in'
  | 'black-flash-chain'
  | 'speed-buff';

export interface CustomMoveRecipe {
  enabled: boolean;
  delivery: CustomMoveDelivery;
  shape: CustomMoveShape;
  hitCount: number; // 1..8
  speed: number; // 200..1400
  size: number; // 18..145
  homing: boolean;
  knockbackX: number; // -450 (pull) .. 750 (push)
  knockbackY: number; // -650 (launch) .. 500 (slam)
  status: CustomMoveStatus;
  shake: number; // 0..30
  hitstop: boolean;
  callout: string;
}

// --- From-Scratch Custom Domain World & Sure-Hit Types ---
export type CustomDomainPattern =
  | 'rings'
  | 'grid'
  | 'pillars'
  | 'chains'
  | 'clockwork'
  | 'stars'
  | 'flames'
  | 'swords'
  | 'eye';

export type CustomDomainAmbient =
  | 'none'
  | 'embers'
  | 'rain'
  | 'petals'
  | 'snow'
  | 'lightning'
  | 'runes'
  | 'orbs';

export type CustomDomainBarrier = 'closed-dome' | 'open-domain' | 'hex-cage' | 'ring-wall';

export type CustomSureHitForm =
  | 'slashes'
  | 'bolts'
  | 'beams'
  | 'pillars'
  | 'orbs'
  | 'rings'
  | 'spikes'
  | 'bursts'
  | 'drain-tether';

export type CustomSureHitStatus =
  | 'freeze'
  | 'burn'
  | 'poison'
  | 'pull'
  | 'gravity'
  | 'lift'
  | 'drain'
  | 'invert'
  | 'guard-break'
  | 'auto-heal-caster';

export interface CustomDomainWorld {
  skyTop: string;
  skyBottom: string;
  horizonGlow: string;
  floorColor: string;
  accentColor: string;
  pattern: CustomDomainPattern;
  ambient: CustomDomainAmbient;
  barrierStyle: CustomDomainBarrier;
  speedBuff: number; // 1.0..1.6
  damageBuff: number; // 1.0..1.8
  cooldownBuff: number; // 1.0..2.0
}

export interface CustomSureHitRecipe {
  form: CustomSureHitForm;
  hitsPerTick: number; // 1..5
  size: number; // 30..150
  color: string;
  accentColor: string;
  statuses: CustomSureHitStatus[];
  callout: string;
}

// Legacy union names kept for backwards compatibility with saved presets
export type CustomSureHitType =
  | 'slash-barrage'
  | 'void-freeze'
  | 'meteor-rain'
  | 'lightning-strike'
  | 'soul-drain'
  | 'gravity-crush'
  | 'poison-bloom'
  | 'heal-aura';

export type CustomDomainVisual =
  | 'shrine'
  | 'void'
  | 'ocean'
  | 'volcano'
  | 'forest'
  | 'eclipse'
  | 'katanas'
  | 'courtroom';

export type CustomMapPropStyle =
  | 'skyline'
  | 'torii'
  | 'ruins'
  | 'crystals'
  | 'dojo'
  | 'volcano'
  | 'subway'
  | 'floating';

export type CustomMapWeather =
  | 'none'
  | 'rain'
  | 'embers'
  | 'snow'
  | 'petals'
  | 'sparks'
  | 'stars';

export type CustomMapPropShape = 'pillar' | 'building' | 'torii' | 'rock' | 'crystal';

export interface CustomMapProp {
  id: string;
  x: number;
  w: number;
  h: number;
  shape: CustomMapPropShape;
}

export interface CustomMoveDef {
  name: string;
  kind: MoveKind;
  damage: number;
  cooldown: number;
  range: number;
  guardBreak: boolean;
  unblockable: boolean;
  holdable?: boolean;
  color: string;
  accentColor: string;
  summary: string;
  recipe?: CustomMoveRecipe;
}

export interface CustomDomainDef {
  enabled: boolean;
  name: string;
  color: string;
  hasBarrier: boolean;
  visual: CustomDomainVisual;
  sureHitType: CustomSureHitType;
  sureHitDamage: number;
  sureHitInterval: number;
  sureHitCallout: string;
  world?: CustomDomainWorld;
  sureHit?: CustomSureHitRecipe;
}

export interface CustomSuperUltDef {
  title: string;
  castName: string;
  style: SuperUltStyle;
  damage: number;
  color: string;
  accentColor: string;
  summary: string;
}

export interface CustomCharacterDef {
  id: string;
  name: string;
  title: string;
  baseTemplateId: CharacterId;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  hairColor: string;
  outfitColor: string;
  accentOutfitColor: string;
  skinColor: string;
  maxHp: number;
  moveSpeed: number;
  m1Damage: number;
  specialName: string;
  specialCooldown: number;
  specialSummary: string;
  specialKind?: 'blink-ambush' | 'energy-blast' | 'heal-burst' | 'speed-surge';
  awakeningName: string;
  awakeningTitle: string;
  awakeningDuration: number;
  awakeningColor: string;
  baseMoves: [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
  awakenedMoves: [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
  superAwakenedMoves: [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
  superUlt: CustomSuperUltDef;
  domain: CustomDomainDef;
  updatedAt: number;
}

export interface CustomMapDef {
  id: string;
  name: string;
  skyTop: string;
  skyBottom: string;
  horizonGlow: string;
  floorTop: string;
  floorBottom: string;
  trimColor: string;
  propColor: string;
  propStyle: CustomMapPropStyle;
  weather: CustomMapWeather;
  props: CustomMapProp[];
  updatedAt: number;
}

export const STORAGE_CUSTOM_FIGHTERS = 'shibuya_custom_fighters_v1';
export const STORAGE_CUSTOM_MAPS = 'shibuya_custom_maps_v1';

// --- Builder Option Lists ---
export const MOVE_DELIVERY_OPTIONS: Array<{ value: CustomMoveDelivery; label: string; desc: string }> = [
  { value: 'projectile', label: 'Launched Projectile', desc: 'Flies forward toward the enemy' },
  { value: 'beam', label: 'Piercing Beam', desc: 'Instant laser spanning your range' },
  { value: 'dash-strike', label: 'Dash Strike', desc: 'Surges straight through the target' },
  { value: 'nova', label: 'Radial Nova', desc: 'Explodes outward around your body' },
  { value: 'sky-drop', label: 'Sky Strike', desc: 'Drops directly from the sky onto foe' },
  { value: 'trap-zone', label: 'Lingering Zone', desc: 'Stays on the enemy hitting repeatedly' },
  { value: 'teleport-ambush', label: 'Blink Ambush', desc: 'Teleports behind foe and strikes' },
  { value: 'self-aura', label: 'Aura Burst', desc: 'Buffs you and blasts nearby enemies' },
];

export const MOVE_SHAPE_OPTIONS: Array<{ value: CustomMoveShape; label: string }> = [
  { value: 'orb', label: 'Energy Orb' },
  { value: 'crescent', label: 'Blade Crescent' },
  { value: 'beam', label: 'Laser Ray' },
  { value: 'lightning', label: 'Lightning Bolt' },
  { value: 'pillar', label: 'Energy Pillar' },
  { value: 'cross-slash', label: 'Cross Slash' },
  { value: 'vortex', label: 'Gravity Vortex' },
  { value: 'spike', label: 'Impaling Spike' },
  { value: 'ring', label: 'Shockwave Ring' },
  { value: 'shards', label: 'Crystal Shards' },
  { value: 'star', label: 'Radiant Star' },
];

export const MOVE_STATUS_OPTIONS: Array<{ value: CustomMoveStatus; label: string }> = [
  { value: 'none', label: 'No Extra Effect' },
  { value: 'burn', label: 'Burn Over Time' },
  { value: 'poison', label: 'Venom Over Time' },
  { value: 'freeze', label: 'Freeze Target' },
  { value: 'blind-invert', label: 'Impact Flash Invert' },
  { value: 'heal-caster', label: 'Lifesteal (Heal You)' },
  { value: 'guard-shatter', label: 'Heavy Guard Shatter' },
  { value: 'pull-in', label: 'Pull Target Toward You' },
  { value: 'black-flash-chain', label: 'Black Flash Chain (Press Again)' },
  { value: 'speed-buff', label: 'Speed Surge Buff' },
];

export const DOMAIN_PATTERN_OPTIONS: Array<{ value: CustomDomainPattern; label: string }> = [
  { value: 'rings', label: 'Sacred Rings' },
  { value: 'grid', label: 'Dimension Grid' },
  { value: 'pillars', label: 'Monolith Pillars' },
  { value: 'chains', label: 'Binding Chains' },
  { value: 'clockwork', label: 'Celestial Clock' },
  { value: 'stars', label: 'Cosmic Nebula' },
  { value: 'flames', label: 'Rising Flames' },
  { value: 'swords', label: 'Orbiting Blades' },
  { value: 'eye', label: 'Eclipse Eye' },
];

export const DOMAIN_AMBIENT_OPTIONS: Array<{ value: CustomDomainAmbient; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'embers', label: 'Embers' },
  { value: 'rain', label: 'Rain' },
  { value: 'petals', label: 'Petals' },
  { value: 'snow', label: 'Snow' },
  { value: 'lightning', label: 'Sky Lightning' },
  { value: 'runes', label: 'Floating Runes' },
  { value: 'orbs', label: 'Glowing Orbs' },
];

export const DOMAIN_BARRIER_OPTIONS: Array<{ value: CustomDomainBarrier; label: string }> = [
  { value: 'closed-dome', label: 'Closed Dome' },
  { value: 'open-domain', label: 'Open (No Barrier)' },
  { value: 'hex-cage', label: 'Energy Hex Cage' },
  { value: 'ring-wall', label: 'Vertical Ring Walls' },
];

export const SURE_HIT_FORM_OPTIONS: Array<{ value: CustomSureHitForm; label: string }> = [
  { value: 'slashes', label: 'Multi Slashes' },
  { value: 'bolts', label: 'Sky Bolts' },
  { value: 'beams', label: 'Cross Beams' },
  { value: 'pillars', label: 'Erupting Pillars' },
  { value: 'orbs', label: 'Bursting Orbs' },
  { value: 'rings', label: 'Crushing Rings' },
  { value: 'spikes', label: 'Impaling Spikes' },
  { value: 'bursts', label: 'Point-Blank Blasts' },
  { value: 'drain-tether', label: 'Soul Tether Beam' },
];

export const SURE_HIT_STATUS_OPTIONS: Array<{ value: CustomSureHitStatus; label: string }> = [
  { value: 'freeze', label: 'Freeze' },
  { value: 'burn', label: 'Burn DoT' },
  { value: 'poison', label: 'Poison DoT' },
  { value: 'pull', label: 'Pull In' },
  { value: 'gravity', label: 'Pin Down' },
  { value: 'lift', label: 'Knock Up' },
  { value: 'drain', label: 'Drain HP' },
  { value: 'invert', label: 'Flash Invert' },
  { value: 'guard-break', label: 'Guard Break' },
  { value: 'auto-heal-caster', label: 'Heal You' },
];

export const MOVE_KIND_OPTIONS: Array<{ value: MoveKind; label: string; desc: string }> = [
  { value: 'beam', label: 'Energy Beam', desc: 'High-speed piercing ray' },
  { value: 'slash-wave', label: 'Slash Wave', desc: 'Flying crescent blade' },
  { value: 'world-slash', label: 'World Slash', desc: 'Unblockable spatial cut' },
  { value: 'divergent-hit', label: 'Black Flash Strike', desc: 'Chained Black Flash' },
  { value: 'pull-orb', label: 'Gravity Pull Orb', desc: 'Vortex pull' },
  { value: 'repel-blast', label: 'Shockwave Blast', desc: 'Knockback burst' },
  { value: 'combo-rush', label: 'Combo Rush', desc: 'Multi-hit barrage' },
  { value: 'launcher-kick', label: 'Launcher Kick', desc: 'Air launcher' },
  { value: 'meteor-drop', label: 'Meteor Drop', desc: 'Sky meteor' },
  { value: 'supernova-burst', label: 'Supernova Burst', desc: 'Radial explosion' },
];

export const SUPER_ULT_STYLE_OPTIONS: Array<{ value: SuperUltStyle; label: string }> = [
  { value: 'purple-nuke', label: 'Giant Energy Nuke' },
  { value: 'slash-storm', label: 'Slash Storm Ambush' },
  { value: 'black-flash-chain', label: 'Black Flash Overdrive' },
  { value: 'horizontal-beam', label: 'Full-Stage Laser Beam' },
  { value: 'sky-beam', label: 'Sky Pillar Beam' },
  { value: 'meteor-hell', label: 'Meteor Rain Apocalypse' },
  { value: 'ice-age', label: 'Frozen Cataclysm' },
  { value: 'comedy-nuke', label: 'Encore Fever Drop' },
];

export const SURE_HIT_OPTIONS: Array<{ value: CustomSureHitType; label: string; desc: string }> = [
  { value: 'slash-barrage', label: 'Slash Barrage', desc: 'Rapid cuts' },
  { value: 'void-freeze', label: 'Void Freeze', desc: 'Lock & damage' },
  { value: 'meteor-rain', label: 'Meteor Rain', desc: 'Exploding meteors' },
  { value: 'lightning-strike', label: 'Lightning Strike', desc: 'Stun bolts' },
  { value: 'soul-drain', label: 'Soul Drain', desc: 'Steal HP' },
  { value: 'gravity-crush', label: 'Gravity Crush', desc: 'Pin down' },
  { value: 'poison-bloom', label: 'Venom Bloom', desc: 'Poison DoT' },
  { value: 'heal-aura', label: 'Healing Sanctuary', desc: 'Heal caster' },
];

export const DOMAIN_VISUAL_OPTIONS: Array<{ value: CustomDomainVisual; label: string }> = [
  { value: 'shrine', label: 'Shrine' },
  { value: 'void', label: 'Infinite Void' },
  { value: 'ocean', label: 'Endless Ocean' },
  { value: 'volcano', label: 'Volcano' },
  { value: 'forest', label: 'Spirit Forest' },
  { value: 'eclipse', label: 'Eclipse' },
  { value: 'katanas', label: 'Blade Field' },
  { value: 'courtroom', label: 'Courtroom' },
];

export const MAP_PROP_STYLE_OPTIONS: Array<{ value: CustomMapPropStyle; label: string }> = [
  { value: 'skyline', label: 'City Skyline' },
  { value: 'torii', label: 'Torii Gates' },
  { value: 'ruins', label: 'Ancient Ruins' },
  { value: 'crystals', label: 'Crystal Cavern' },
  { value: 'dojo', label: 'Training Dojo' },
  { value: 'volcano', label: 'Volcanic Ridge' },
  { value: 'subway', label: 'Underground Subway' },
  { value: 'floating', label: 'Floating Isles' },
];

export const MAP_WEATHER_OPTIONS: Array<{ value: CustomMapWeather; label: string }> = [
  { value: 'none', label: 'Clear' },
  { value: 'rain', label: 'Rain' },
  { value: 'embers', label: 'Embers' },
  { value: 'snow', label: 'Snow' },
  { value: 'petals', label: 'Sakura Petals' },
  { value: 'sparks', label: 'Lightning Sparks' },
  { value: 'stars', label: 'Cosmic Stars' },
];

export const BASE_TEMPLATE_OPTIONS: Array<{ id: CharacterId; label: string }> = [
  { id: 'gojo', label: 'Gojo (Agile)' },
  { id: 'yuji', label: 'Yuji (Brawler)' },
  { id: 'sukuna', label: 'Sukuna (Slasher)' },
  { id: 'yuta', label: 'Yuta (Blade)' },
  { id: 'megumi', label: 'Megumi (Shadow)' },
  { id: 'kashimo', label: 'Kashimo (Lightning)' },
  { id: 'hakari', label: 'Hakari (Heavy)' },
  { id: 'toji', label: 'Toji (Speed)' },
  { id: 'goku', label: 'Goku (Dragon Ball)' },
  { id: 'naruto', label: 'Naruto (Ninja)' },
  { id: 'luffy', label: 'Luffy (One Piece)' },
  { id: 'ichigo', label: 'Ichigo (Bleach)' },
  { id: 'tanjiro', label: 'Tanjiro (Demon Slayer)' },
  { id: 'deku', label: 'Deku (My Hero)' },
  { id: 'sonic', label: 'Sonic (Speed)' },
];

export function defaultMoveRecipe(partial?: Partial<CustomMoveRecipe>): CustomMoveRecipe {
  return {
    enabled: true,
    delivery: 'projectile',
    shape: 'crescent',
    hitCount: 1,
    speed: 780,
    size: 46,
    homing: false,
    knockbackX: 320,
    knockbackY: -220,
    status: 'none',
    shake: 10,
    hitstop: false,
    callout: '',
    ...partial,
  };
}

export function makeBlankCustomMove(num: number): CustomMoveDef {
  return {
    name: `My Move ${num}`,
    kind: 'slash-wave',
    damage: 28,
    cooldown: 5.5,
    range: 420,
    guardBreak: false,
    unblockable: false,
    color: '#38BDF8',
    accentColor: '#FFFFFF',
    summary: 'Built completely from scratch.',
    recipe: defaultMoveRecipe({
      enabled: true,
      delivery: 'projectile',
      shape: 'orb',
      hitCount: 1,
      speed: 820,
      size: 48,
      callout: `MY MOVE ${num}!`,
    }),
  };
}

export function defaultDomainWorld(color = '#38BDF8'): CustomDomainWorld {
  return {
    skyTop: '#040510',
    skyBottom: '#161133',
    horizonGlow: color,
    floorColor: '#0e1324',
    accentColor: '#FFFFFF',
    pattern: 'clockwork',
    ambient: 'runes',
    barrierStyle: 'closed-dome',
    speedBuff: 1.18,
    damageBuff: 1.25,
    cooldownBuff: 1.35,
  };
}

export function defaultSureHitRecipe(color = '#38BDF8'): CustomSureHitRecipe {
  return {
    form: 'bolts',
    hitsPerTick: 1,
    size: 68,
    color,
    accentColor: '#FFFFFF',
    statuses: ['guard-break'],
    callout: 'CHRONO VERDICT!',
  };
}

export function makeDefaultCustomCharacter(name = 'New Sorcerer'): CustomCharacterDef {
  const uid = `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  return {
    id: uid,
    name,
    title: 'Original Technique',
    baseTemplateId: 'yuji',
    primaryColor: '#38BDF8',
    secondaryColor: '#6366F1',
    glowColor: '#0EA5E9',
    hairColor: '#E2E8F0',
    outfitColor: '#0F172A',
    accentOutfitColor: '#38BDF8',
    skinColor: '#F3D2B8',
    maxHp: 260,
    moveSpeed: 355,
    m1Damage: 12,
    specialName: 'Phase Blink',
    specialCooldown: 7,
    specialSummary: 'Your custom quick-dash special technique.',
    awakeningName: 'Overdrive',
    awakeningTitle: 'DOMAIN EXPANSION: ZERO HOUR',
    awakeningDuration: 22,
    awakeningColor: '#38BDF8',
    baseMoves: [
      {
        name: 'Starlight Arc',
        kind: 'slash-wave',
        damage: 24,
        cooldown: 6,
        range: 380,
        guardBreak: false,
        unblockable: false,
        color: '#38BDF8',
        accentColor: '#FFFFFF',
        summary: 'Launches a custom glowing crescent arc.',
        recipe: defaultMoveRecipe({
          delivery: 'projectile',
          shape: 'crescent',
          hitCount: 1,
          speed: 860,
          size: 48,
          callout: 'STARLIGHT ARC!',
        }),
      },
      {
        name: 'Gravity Singularity',
        kind: 'pull-orb',
        damage: 10,
        cooldown: 8,
        range: 340,
        guardBreak: false,
        unblockable: false,
        color: '#818CF8',
        accentColor: '#E0E7FF',
        summary: 'A hovering vortex that pulls and hits 3 times.',
        recipe: defaultMoveRecipe({
          delivery: 'trap-zone',
          shape: 'vortex',
          hitCount: 3,
          speed: 450,
          size: 62,
          knockbackX: -180,
          knockbackY: -100,
          status: 'pull-in',
          callout: 'SINGULARITY!',
        }),
      },
      {
        name: 'Voltage Blink',
        kind: 'blitz-tackle',
        damage: 28,
        cooldown: 8,
        range: 280,
        guardBreak: true,
        unblockable: false,
        color: '#F43F5E',
        accentColor: '#FDE047',
        summary: 'Teleports behind the enemy with an impact flash strike.',
        recipe: defaultMoveRecipe({
          delivery: 'teleport-ambush',
          shape: 'cross-slash',
          hitCount: 2,
          size: 56,
          status: 'blind-invert',
          shake: 18,
          hitstop: true,
          callout: 'VOLTAGE BLINK!',
        }),
      },
      {
        name: 'Sky Fang',
        kind: 'meteor-drop',
        damage: 26,
        cooldown: 9,
        range: 420,
        guardBreak: false,
        unblockable: false,
        color: '#F59E0B',
        accentColor: '#FEF08A',
        summary: 'Calls a piercing spike from the sky that launches the foe.',
        recipe: defaultMoveRecipe({
          delivery: 'sky-drop',
          shape: 'lightning',
          hitCount: 1,
          size: 58,
          knockbackX: 120,
          knockbackY: -520,
          status: 'burn',
          shake: 16,
          callout: 'SKY FANG!',
        }),
      },
    ],
    awakenedMoves: [
      {
        name: 'Hyper Railgun',
        kind: 'beam',
        damage: 44,
        cooldown: 9,
        range: 700,
        guardBreak: true,
        unblockable: true,
        color: '#38BDF8',
        accentColor: '#FFFFFF',
        summary: 'Sustained full-arena energy beam.',
        recipe: defaultMoveRecipe({
          delivery: 'beam',
          shape: 'beam',
          hitCount: 3,
          size: 42,
          status: 'guard-shatter',
          shake: 20,
          hitstop: true,
          callout: 'HYPER RAILGUN!',
        }),
      },
      {
        name: 'Chrono Cage',
        kind: 'speech-freeze',
        damage: 20,
        cooldown: 10,
        range: 460,
        guardBreak: true,
        unblockable: true,
        color: '#22D3EE',
        accentColor: '#ECFEFF',
        summary: 'Freezes enemy inside a multi-hit shard zone.',
        recipe: defaultMoveRecipe({
          delivery: 'trap-zone',
          shape: 'shards',
          hitCount: 4,
          size: 74,
          status: 'freeze',
          callout: 'CHRONO CAGE!',
        }),
      },
      {
        name: 'Supernova Pulse',
        kind: 'supernova-burst',
        damage: 48,
        cooldown: 11,
        range: 340,
        guardBreak: true,
        unblockable: false,
        color: '#A855F7',
        accentColor: '#FDE047',
        summary: 'Massive star burst radiating outward.',
        recipe: defaultMoveRecipe({
          delivery: 'nova',
          shape: 'star',
          hitCount: 2,
          size: 110,
          status: 'blind-invert',
          shake: 24,
          hitstop: true,
          callout: 'SUPERNOVA!',
        }),
      },
      {
        name: 'Twin Comet',
        kind: 'volley',
        damage: 24,
        cooldown: 8,
        range: 600,
        guardBreak: false,
        unblockable: false,
        color: '#F43F5E',
        accentColor: '#FFFFFF',
        summary: 'Launches homing stars straight at the enemy.',
        recipe: defaultMoveRecipe({
          delivery: 'projectile',
          shape: 'star',
          hitCount: 3,
          speed: 920,
          size: 40,
          homing: true,
          status: 'burn',
          callout: 'TWIN COMET!',
        }),
      },
    ],
    superAwakenedMoves: [
      {
        name: 'Genesis Pillar',
        kind: 'sky-break',
        damage: 64,
        cooldown: 10,
        range: 680,
        guardBreak: true,
        unblockable: true,
        color: '#A855F7',
        accentColor: '#38BDF8',
        summary: 'Calls down an unblockable radiant pillar.',
        recipe: defaultMoveRecipe({
          delivery: 'sky-drop',
          shape: 'pillar',
          hitCount: 3,
          size: 98,
          status: 'blind-invert',
          shake: 26,
          hitstop: true,
          callout: 'GENESIS PILLAR!',
        }),
      },
      {
        name: 'Siphon Rift',
        kind: 'target-swarm',
        damage: 34,
        cooldown: 10,
        range: 520,
        guardBreak: true,
        unblockable: true,
        color: '#EC4899',
        accentColor: '#FDE047',
        summary: 'Drains enemy health and heals you on every hit.',
        recipe: defaultMoveRecipe({
          delivery: 'trap-zone',
          shape: 'vortex',
          hitCount: 4,
          size: 86,
          status: 'heal-caster',
          callout: 'SIPHON RIFT!',
        }),
      },
      {
        name: 'Phantom Sever',
        kind: 'world-slash',
        damage: 70,
        cooldown: 11,
        range: 680,
        guardBreak: true,
        unblockable: true,
        color: '#EF4444',
        accentColor: '#FFFFFF',
        summary: 'Blinks behind enemy with a full-screen bisect.',
        recipe: defaultMoveRecipe({
          delivery: 'teleport-ambush',
          shape: 'cross-slash',
          hitCount: 2,
          size: 82,
          status: 'guard-shatter',
          shake: 28,
          hitstop: true,
          callout: 'PHANTOM SEVER!',
        }),
      },
      {
        name: 'Omega Ring',
        kind: 'supernova-burst',
        damage: 62,
        cooldown: 10,
        range: 420,
        guardBreak: true,
        unblockable: true,
        color: '#22D3EE',
        accentColor: '#FFFFFF',
        summary: 'Expanding ring blast that speeds you up.',
        recipe: defaultMoveRecipe({
          delivery: 'self-aura',
          shape: 'ring',
          hitCount: 3,
          size: 120,
          status: 'speed-buff',
          shake: 24,
          hitstop: true,
          callout: 'OMEGA RING!',
        }),
      },
    ],
    superUlt: {
      title: 'ZERO HOUR OVERDRIVE',
      castName: 'Chrono Erasure',
      style: 'purple-nuke',
      damage: 155,
      color: '#A855F7',
      accentColor: '#38BDF8',
      summary: 'Shatters time with a massive custom overdrive blast.',
    },
    domain: {
      enabled: true,
      name: 'ZERO HOUR',
      color: '#38BDF8',
      hasBarrier: true,
      visual: 'void',
      sureHitType: 'lightning-strike',
      sureHitDamage: 6,
      sureHitInterval: 0.75,
      sureHitCallout: 'CHRONO VERDICT!',
      world: defaultDomainWorld('#38BDF8'),
      sureHit: defaultSureHitRecipe('#38BDF8'),
    },
    updatedAt: Date.now(),
  };
}

export function makeDefaultCustomMap(name = 'Crimson Shrine'): CustomMapDef {
  return {
    id: `map-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name,
    skyTop: '#090714',
    skyBottom: '#2d112b',
    horizonGlow: '#f43f5e',
    floorTop: '#241521',
    floorBottom: '#0a070d',
    trimColor: '#fb7185',
    propColor: '#1a0e1d',
    propStyle: 'torii',
    weather: 'petals',
    props: [
      { id: 'p-1', x: 240, w: 68, h: 170, shape: 'torii' },
      { id: 'p-2', x: 1040, w: 68, h: 170, shape: 'torii' },
      { id: 'p-3', x: 640, w: 46, h: 110, shape: 'pillar' },
    ],
    updatedAt: Date.now(),
  };
}

export function getPresetCharacters(): CustomCharacterDef[] {
  const chrono = makeDefaultCustomCharacter('Chrono Blade');
  chrono.id = 'preset-chrono-blade';
  chrono.title = 'Time Sovereign';

  const abyss = makeDefaultCustomCharacter('Abyssal King');
  abyss.id = 'preset-abyssal-king';
  abyss.title = 'Void Monarch';
  abyss.baseTemplateId = 'sukuna';
  abyss.primaryColor = '#EF4444';
  abyss.secondaryColor = '#7C3AED';
  abyss.glowColor = '#F43F5E';
  abyss.hairColor = '#09090B';
  abyss.outfitColor = '#18181B';
  abyss.accentOutfitColor = '#EF4444';
  abyss.domain = {
    enabled: true,
    name: 'HALL OF THE ECLIPSE EYE',
    color: '#EF4444',
    hasBarrier: false,
    visual: 'eclipse',
    sureHitType: 'slash-barrage',
    sureHitDamage: 6,
    sureHitInterval: 0.55,
    sureHitCallout: 'ECLIPSE GAZE!',
    world: {
      skyTop: '#080205',
      skyBottom: '#2d0611',
      horizonGlow: '#EF4444',
      floorColor: '#160408',
      accentColor: '#FDE047',
      pattern: 'eye',
      ambient: 'embers',
      barrierStyle: 'open-domain',
      speedBuff: 1.25,
      damageBuff: 1.35,
      cooldownBuff: 1.45,
    },
    sureHit: {
      form: 'drain-tether',
      hitsPerTick: 2,
      size: 74,
      color: '#EF4444',
      accentColor: '#FFFFFF',
      statuses: ['drain', 'burn', 'guard-break'],
      callout: 'ECLIPSE GAZE!',
    },
  };

  return [chrono, abyss];
}

export function getPresetMaps(): CustomMapDef[] {
  const moonlight = makeDefaultCustomMap('Moonlit Torii');
  moonlight.id = 'preset-moonlit-torii';

  const glacier: CustomMapDef = {
    id: 'preset-crystal-glacier',
    name: 'Crystal Glacier',
    skyTop: '#030d1d',
    skyBottom: '#0f2f4d',
    horizonGlow: '#38bdf8',
    floorTop: '#163249',
    floorBottom: '#061320',
    trimColor: '#7dd3fc',
    propColor: '#0c2238',
    propStyle: 'crystals',
    weather: 'snow',
    props: [
      { id: 'c-1', x: 180, w: 54, h: 190, shape: 'crystal' },
      { id: 'c-2', x: 1100, w: 60, h: 210, shape: 'crystal' },
    ],
    updatedAt: Date.now(),
  };

  const ash: CustomMapDef = {
    id: 'preset-ember-dojo',
    name: 'Ember Ruins',
    skyTop: '#160808',
    skyBottom: '#3c130e',
    horizonGlow: '#f97316',
    floorTop: '#291712',
    floorBottom: '#0d0605',
    trimColor: '#fb923c',
    propColor: '#1f0c09',
    propStyle: 'volcano',
    weather: 'embers',
    props: [
      { id: 'r-1', x: 260, w: 72, h: 140, shape: 'rock' },
      { id: 'r-2', x: 960, w: 84, h: 165, shape: 'rock' },
    ],
    updatedAt: Date.now(),
  };

  return [moonlight, glacier, ash];
}

function toMoveDef(key: '1' | '2' | '3' | '4', idPrefix: string, m: CustomMoveDef): MoveDefinition {
  const isBF = m.recipe?.enabled
    ? m.recipe.status === 'black-flash-chain'
    : m.kind === 'divergent-hit';
  return {
    key,
    id: `${idPrefix}-${key}`,
    name: m.name.trim() || `Skill ${key}`,
    cooldown: Math.max(1, Math.min(30, m.cooldown)),
    damage: Math.max(1, Math.min(180, m.damage)),
    guardBreak: m.guardBreak,
    unblockable: m.unblockable,
    holdable: m.holdable,
    useTwice: isBF ? true : undefined,
    maxUses: isBF ? 5 : undefined,
    tag: isBF ? 'USE 4X' : m.holdable ? 'HOLD' : undefined,
    hitstun: m.guardBreak ? 0.55 : 0.42,
    knockbackX: m.recipe ? m.recipe.knockbackX : m.kind === 'pull-orb' ? -220 : 320,
    knockbackY: m.recipe ? m.recipe.knockbackY : m.kind === 'launcher-kick' ? -520 : -220,
    windup: 0.08,
    duration: 0.48,
    range: Math.max(80, Math.min(760, m.range)),
    kind: m.kind,
    color: m.color,
    accentColor: m.accentColor,
    summary: m.summary.trim() || 'Original custom technique.',
  };
}

export function buildCustomCharacterConfig(def: CustomCharacterDef): CharacterConfig {
  const base = CHARACTERS[def.baseTemplateId];
  const keys: Array<'1' | '2' | '3' | '4'> = ['1', '2', '3', '4'];
  return {
    ...base,
    name: def.name.trim() || 'Custom Fighter',
    title: def.title.trim() || 'Custom Sorcerer',
    barLabel: 'CUSTOM',
    portrait: undefined,
    primaryColor: def.primaryColor,
    secondaryColor: def.secondaryColor,
    glowColor: def.glowColor,
    hairColor: def.hairColor,
    outfitColor: def.outfitColor,
    accentOutfitColor: def.accentOutfitColor,
    skinColor: def.skinColor,
    maxHp: Math.max(170, Math.min(360, def.maxHp)),
    moveSpeed: Math.max(240, Math.min(480, def.moveSpeed)),
    m1Damage: Math.max(5, Math.min(30, def.m1Damage)),
    specialName: def.specialName.trim() || base.specialName,
    specialCooldown: Math.max(2, Math.min(20, def.specialCooldown)),
    specialSummary: def.specialSummary.trim() || base.specialSummary,
    hasDomain: def.domain.enabled,
    awakeningName: def.awakeningName.trim() || 'Awakening',
    awakeningTitle: def.domain.enabled
      ? `DOMAIN EXPANSION: ${def.domain.name.trim().toUpperCase() || 'CUSTOM DOMAIN'}`
      : def.awakeningTitle.trim() || def.awakeningName.toUpperCase(),
    awakeningDuration: Math.max(8, Math.min(45, def.awakeningDuration)),
    awakeningColor: def.domain.enabled ? (def.domain.world?.horizonGlow || def.domain.color) : def.awakeningColor,
    comboExample: `M1 x3 → ${def.baseMoves[0].name} → ${def.baseMoves[2].name} → Press G (${def.domain.enabled ? def.domain.name : def.awakeningName})`,
    baseMoves: [
      toMoveDef(keys[0], `${def.id}-base`, def.baseMoves[0]),
      toMoveDef(keys[1], `${def.id}-base`, def.baseMoves[1]),
      toMoveDef(keys[2], `${def.id}-base`, def.baseMoves[2]),
      toMoveDef(keys[3], `${def.id}-base`, def.baseMoves[3]),
    ],
    awakenedMoves: [
      toMoveDef(keys[0], `${def.id}-ult`, def.awakenedMoves[0]),
      toMoveDef(keys[1], `${def.id}-ult`, def.awakenedMoves[1]),
      toMoveDef(keys[2], `${def.id}-ult`, def.awakenedMoves[2]),
      toMoveDef(keys[3], `${def.id}-ult`, def.awakenedMoves[3]),
    ],
    superAwakenedMoves: [
      toMoveDef(keys[0], `${def.id}-su`, def.superAwakenedMoves[0]),
      toMoveDef(keys[1], `${def.id}-su`, def.superAwakenedMoves[1]),
      toMoveDef(keys[2], `${def.id}-su`, def.superAwakenedMoves[2]),
      toMoveDef(keys[3], `${def.id}-su`, def.superAwakenedMoves[3]),
    ],
  };
}

export function buildCustomSuperUltConfig(def: CustomCharacterDef): SuperUltConfig {
  return {
    title: def.superUlt.title.trim().toUpperCase() || 'CUSTOM SUPER ULT',
    castName: def.superUlt.castName.trim() || 'Ultimate Cataclysm',
    voiceLine: `${def.superUlt.castName || 'Super Ultimate'}!`,
    damage: Math.max(40, Math.min(280, def.superUlt.damage)),
    style: def.superUlt.style,
    color: def.superUlt.color,
    accentColor: def.superUlt.accentColor,
    summary: def.superUlt.summary.trim() || 'Custom Stage-2 Super Ultimate finisher.',
  };
}

function deriveMoveRecipeFromKind(m: CustomMoveDef): CustomMoveRecipe {
  if (m.recipe) {
    return defaultMoveRecipe({ ...m.recipe, enabled: true });
  }
  const byKind: Partial<Record<MoveKind, Partial<CustomMoveRecipe>>> = {
    beam: { delivery: 'beam', shape: 'beam', hitCount: 3, size: 42, status: 'guard-shatter', shake: 18, hitstop: true },
    'hold-beam': { delivery: 'beam', shape: 'beam', hitCount: 4, size: 48, status: 'burn', shake: 20, hitstop: true },
    'slash-wave': { delivery: 'projectile', shape: 'crescent', hitCount: 1, speed: 880, size: 50 },
    'world-slash': { delivery: 'beam', shape: 'cross-slash', hitCount: 2, size: 78, status: 'guard-shatter', shake: 24, hitstop: true },
    'divergent-hit': { delivery: 'dash-strike', shape: 'cross-slash', hitCount: 2, size: 56, status: 'black-flash-chain', shake: 18, hitstop: true },
    'pull-orb': { delivery: 'trap-zone', shape: 'vortex', hitCount: 3, size: 64, knockbackX: -220, knockbackY: -90, status: 'pull-in' },
    'target-pull': { delivery: 'trap-zone', shape: 'vortex', hitCount: 3, size: 66, knockbackX: -240, knockbackY: -90, status: 'pull-in' },
    'repel-blast': { delivery: 'nova', shape: 'ring', hitCount: 1, size: 96, knockbackX: 560, knockbackY: -280, shake: 18, hitstop: true },
    'combo-rush': { delivery: 'dash-strike', shape: 'cross-slash', hitCount: 4, size: 54, shake: 14 },
    'rapid-rush': { delivery: 'dash-strike', shape: 'shards', hitCount: 4, size: 50, shake: 12 },
    'launcher-kick': { delivery: 'dash-strike', shape: 'spike', hitCount: 1, size: 54, knockbackX: 140, knockbackY: -540, shake: 15, hitstop: true },
    'meteor-drop': { delivery: 'sky-drop', shape: 'star', hitCount: 2, size: 78, status: 'burn', shake: 22, hitstop: true },
    'sky-break': { delivery: 'sky-drop', shape: 'pillar', hitCount: 3, size: 92, status: 'blind-invert', shake: 24, hitstop: true },
    'supernova-burst': { delivery: 'nova', shape: 'star', hitCount: 2, size: 112, status: 'blind-invert', shake: 24, hitstop: true },
    'speech-freeze': { delivery: 'trap-zone', shape: 'shards', hitCount: 3, size: 72, status: 'freeze', shake: 14 },
    volley: { delivery: 'projectile', shape: 'star', hitCount: 3, speed: 920, size: 40, homing: true },
    'target-swarm': { delivery: 'projectile', shape: 'shards', hitCount: 4, speed: 940, size: 38, homing: true },
    'buff-surge': { delivery: 'self-aura', shape: 'ring', hitCount: 2, size: 96, status: 'speed-buff', shake: 12 },
    'blitz-tackle': { delivery: 'teleport-ambush', shape: 'cross-slash', hitCount: 2, size: 58, status: 'blind-invert', shake: 18, hitstop: true },
    'ground-slam': { delivery: 'nova', shape: 'pillar', hitCount: 1, size: 88, knockbackX: 280, knockbackY: -360, shake: 20, hitstop: true },
  };
  return defaultMoveRecipe({
    enabled: true,
    callout: m.name.toUpperCase(),
    ...(byKind[m.kind] ?? { delivery: 'projectile', shape: 'orb', hitCount: 1, size: 48 }),
  });
}

function normalizeMoveTuple(
  list: [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef]
): [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef] {
  return list.map((m) => ({
    ...m,
    recipe: deriveMoveRecipeFromKind(m),
  })) as [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
}

export function normalizeCustomCharacter(def: CustomCharacterDef): CustomCharacterDef {
  const domColor = def.domain?.world?.horizonGlow || def.domain?.color || def.primaryColor || '#38BDF8';
  return {
    ...def,
    baseMoves: normalizeMoveTuple(def.baseMoves),
    awakenedMoves: normalizeMoveTuple(def.awakenedMoves),
    superAwakenedMoves: normalizeMoveTuple(def.superAwakenedMoves),
    domain: {
      ...def.domain,
      world: def.domain.world ?? defaultDomainWorld(domColor),
      sureHit: def.domain.sureHit ?? defaultSureHitRecipe(domColor),
    },
  };
}

export function loadCustomFighters(): CustomCharacterDef[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_FIGHTERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => normalizeCustomCharacter(item as CustomCharacterDef));
  } catch {
    return [];
  }
}

export function saveCustomFighters(list: CustomCharacterDef[]): void {
  try {
    const normalized = list.map((item) => normalizeCustomCharacter(item));
    localStorage.setItem(STORAGE_CUSTOM_FIGHTERS, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCustomMaps(): CustomMapDef[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_MAPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomMaps(list: CustomMapDef[]): void {
  try {
    localStorage.setItem(STORAGE_CUSTOM_MAPS, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}
